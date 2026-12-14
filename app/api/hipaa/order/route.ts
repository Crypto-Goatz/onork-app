/**
 * POST /api/hipaa/order — convert a public HIPAA scan into a full-report order.
 *
 * Auth: webhook secret (x-hipaa-webhook-secret) so external sites like
 * rocketopp.com can create orders server-side without bundling secrets
 * into the browser.
 *
 * Flow:
 *   1. Look up the assessment row created by /api/hipaa/scan
 *   2. Create a hipaa_orders row
 *   3. Render the "laymen findings" PDF
 *   4. Upload to Supabase Storage (bucket: hipaa-reports)
 *   5. Email the customer (with the PDF link)
 *   6. Email Mike with the notification
 *   7. Return the order id + pdf url
 */

import { safeEqual } from '@/lib/security/guards'
import { NextRequest, NextResponse, after } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { buildHipaaPdf } from '@/lib/hipaa/pdf'
import {
  sendCustomerConfirmation,
  sendMikeNotification,
  sendReportReady,
  upsertHipaaContact,
} from '@/lib/hipaa/email'
import { generateReport } from '@/lib/hipaa/ai-generate'
import { TIER_META, type Tier } from '@/lib/hipaa/report-types'
import { randomBytes } from 'node:crypto'

export const runtime = 'nodejs'
export const maxDuration = 300

const WEBHOOK_SECRET = process.env.HIPAA_WEBHOOK_SECRET || ''
const BUCKET = 'hipaa-reports'

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

export async function POST(req: NextRequest) {
  const wh = req.headers.get('x-hipaa-webhook-secret') || ''
  if (!WEBHOOK_SECRET || !safeEqual(wh, WEBHOOK_SECRET)) {
    return NextResponse.json({ error: 'unauthorised' }, { status: 401 })
  }

  const body = await req.json().catch(() => ({}))
  const assessmentId = String(body?.assessmentId || '')
  const customerEmail = String(body?.customerEmail || '').toLowerCase().trim()
  const customerName = body?.customerName ? String(body.customerName) : null
  const sourceSite   = body?.sourceSite ? String(body.sourceSite) : null
  const referralCode = body?.referralCode ? String(body.referralCode) : null
  const creditHidden = Boolean(body?.creditHidden)
  const tierNum = Math.max(1, Math.min(4, Number(body?.tier) || 1)) as Tier
  const tierMeta = TIER_META[tierNum]
  const priceCents = Number.isFinite(body?.priceCents) ? Number(body.priceCents) : tierMeta.priceCents
  const isFreeTest = Boolean(body?.freeTest) || priceCents === 0

  if (!assessmentId || !customerEmail) {
    return NextResponse.json({ error: 'assessmentId + customerEmail required' }, { status: 400 })
  }

  const sb = admin()

  // 1) load the assessment
  const { data: a, error: aErr } = await sb
    .from('hipaa_assessments')
    .select('*')
    .eq('id', assessmentId)
    .maybeSingle()

  if (aErr || !a) {
    return NextResponse.json({ error: 'assessment_not_found' }, { status: 404 })
  }

  // 2) insert order row — with tier + support-call expiry for tier 4
  const supportCallExpiresAt = tierMeta.includesSupportCall
    ? new Date(Date.now() + 60 * 86400 * 1000).toISOString()
    : null

  const { data: order, error: oErr } = await sb
    .from('hipaa_orders')
    .insert({
      assessment_id: a.id,
      customer_email: customerEmail,
      customer_name: customerName,
      company_name: a.company_name,
      source_site: sourceSite,
      referral_code: referralCode,
      credit_hidden: creditHidden,
      price_cents: isFreeTest ? 0 : priceCents,
      status: 'processing',
      tier: tierNum,
      report_status: 'queued',
      report_view_token: randomBytes(24).toString('base64url'),
      support_call_expires_at: supportCallExpiresAt,
    })
    .select()
    .single()

  if (oErr || !order) {
    return NextResponse.json({ error: 'order_insert_failed', detail: oErr?.message }, { status: 500 })
  }

  // 3) top findings for the PDF (laymen-terms)
  const results = (a.results || {}) as {
    publicChecks?: { name: string; severity: string; status: string; detail: string }[]
    dashboardChecks?: { name: string; severity: string; status: string; detail: string }[]
    universalChecks?: { name: string; severity: string; status: string; detail: string }[]
  }
  const allChecks = [
    ...(results.publicChecks || []),
    ...(results.dashboardChecks || []),
    ...(results.universalChecks || []),
  ]
  const topFindings = allChecks
    .filter((c) => c.status === 'fail')
    .sort((x, y) => {
      const rank: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 }
      return (rank[y.severity] || 0) - (rank[x.severity] || 0)
    })
    .slice(0, 8)
    .map((c) => ({ name: c.name, severity: c.severity, detail: c.detail }))

  // 4) render + upload PDF
  let pdfUrl: string | null = null
  try {
    const pdfBuf = await buildHipaaPdf({
      companyName: a.company_name,
      publicUrl: a.public_url,
      dashboardUrl: a.dashboard_url,
      currentGrade: a.current_grade || 'F',
      currentRuleScore: a.current_rule_score || 0,
      nprmGrade: a.nprm_grade || 'F',
      nprm2026Score: a.nprm_2026_score || 0,
      criticalFindings: countBy(allChecks, 'critical'),
      highFindings: countBy(allChecks, 'high'),
      topFindings,
      scanDate: a.created_at,
      contactEmail: customerEmail,
      creditHidden,
    })

    // Ensure bucket exists (idempotent)
    await ensureBucket(sb)

    const path = `orders/${order.id}/initial-findings.pdf`
    const up = await sb.storage.from(BUCKET).upload(path, pdfBuf, {
      contentType: 'application/pdf',
      upsert: true,
    })
    if (up.error) throw up.error

    // Signed URL, 7-day window (laymen's interim; full report follows)
    const signed = await sb.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 7)
    if (signed.error || !signed.data?.signedUrl) throw signed.error || new Error('signed_url_missing')
    pdfUrl = signed.data.signedUrl

    await sb.from('hipaa_orders').update({ pdf_url: pdfUrl }).eq('id', order.id)
  } catch (e) {
    console.error('[HIPAA] PDF generation failed:', e)
    // Non-fatal: continue to send email without attachment link
  }

  // 5) upsert the customer into the CRM so every downstream email has a
  //    real contactId to attach to, and Mike can segment on the tag.
  const customerContactId = await upsertHipaaContact({
    email: customerEmail,
    name: customerName,
    companyName: a.company_name,
    orderId: order.id,
    tier: tierNum,
    sourceSite,
  })
  if (customerContactId) {
    await sb.from('hipaa_orders').update({ contact_id: customerContactId }).eq('id', order.id)
  }

  // 6) customer confirmation email (initial findings + promise of full report)
  if (customerContactId) {
    try {
      await sendCustomerConfirmation({
        contactId: customerContactId,
        toName: customerName,
        companyName: a.company_name,
        orderId: order.id,
        pdfUrl: pdfUrl || 'https://0ncore.com/dashboard/hipaa',
        currentGrade: a.current_grade || 'F',
        currentRuleScore: a.current_rule_score || 0,
        criticalFindings: countBy(allChecks, 'critical'),
        highFindings: countBy(allChecks, 'high'),
        creditHidden,
        tier: tierNum,
        tierName: tierMeta.name,
      })
      await sb.from('hipaa_orders').update({ initial_email_sent_at: new Date().toISOString() }).eq('id', order.id)
    } catch (e) {
      console.error('[HIPAA] customer email failed:', e)
    }
  } else {
    console.warn('[HIPAA] no contactId for customer — confirmation email skipped')
  }

  // 7) Mike notification
  try {
    await sendMikeNotification({
      orderId: order.id,
      customerEmail,
      customerName,
      companyName: a.company_name,
      sourceSite,
      currentGrade: a.current_grade || 'F',
      criticalFindings: countBy(allChecks, 'critical'),
      highFindings: countBy(allChecks, 'high'),
      tier: tierNum,
      tierName: tierMeta.name,
    })
  } catch (e) {
    console.error('[HIPAA] Mike notification failed:', e)
  }

  // 8) background AI-generate the tier-specific full report — `after()` keeps
  // the serverless function alive past the response until generation finishes.
  after(async () => {
    try {
      await generateAndPersist(sb, {
        orderId: order.id,
        tier: tierNum,
        customerEmail,
        customerName,
        supportCallUrl: tierMeta.includesSupportCall
          ? `https://rocketopp.com/hipaa/book-call?order=${order.id}`
          : undefined,
        supportCallExpiresAt: supportCallExpiresAt || undefined,
        assessment: a,
        viewToken: order.report_view_token,
        contactId: customerContactId || undefined,
        creditHidden,
      })
    } catch (e) {
      console.error('[HIPAA] background report generation failed:', e)
    }
  })

  const viewUrl = `https://rocketopp.com/hipaa/reports/${order.id}?t=${order.report_view_token}`

  return NextResponse.json({
    ok: true,
    orderId: order.id,
    tier: tierNum,
    pdfUrl,                         // initial-findings laymen PDF
    reportViewUrl: viewUrl,         // full AI-written report (usable as soon as generation completes)
    reportStatus: 'queued',
    supportCall: tierMeta.includesSupportCall ? {
      url: `https://rocketopp.com/hipaa/book-call?order=${order.id}`,
      expiresAt: supportCallExpiresAt,
    } : null,
    message: tierMeta.includesSupportCall
      ? 'Order received. Full report within 15 minutes. Support call available for 60 days.'
      : 'Order received. Full report within 15 minutes.',
  })
}

/** Background generator: writes hipaa_reports + flips hipaa_orders.report_status. */
async function generateAndPersist(sb: SupabaseClient, args: {
  orderId: string
  tier: Tier
  customerEmail: string
  customerName?: string | null
  supportCallUrl?: string
  supportCallExpiresAt?: string
  assessment: Record<string, unknown>
  viewToken?: string
  contactId?: string | null
  creditHidden?: boolean
}) {
  await sb.from('hipaa_orders').update({ report_status: 'generating' }).eq('id', args.orderId)
  try {
    const report = await generateReport(args as unknown as Parameters<typeof generateReport>[0])
    await sb.from('hipaa_reports').insert({
      order_id: args.orderId,
      tier: args.tier,
      executive_summary: report.executiveSummary,
      findings: report.findings,
      attestation_items: report.attestationItems,
      nprm_delta: TIER_META[args.tier].includesNprmOverlay ? report.findings.filter((f) => f.nprmAnalysis).map((f) => ({ checkId: f.checkId, nprmAnalysis: f.nprmAnalysis })) : null,
      remediation_plan: report.remediationPlan,
      support_call_url: report.supportCallUrl,
      generated_by: report.meta.generatedBy,
      tokens_used: report.meta.tokensUsed,
      duration_ms: report.meta.durationMs,
    })
    await sb.from('hipaa_orders').update({
      report_status: 'ready',
      report_generated_at: new Date().toISOString(),
      status: 'delivered',
      full_report_sent_at: new Date().toISOString(),
    }).eq('id', args.orderId)

    // Send the "your report is ready" email via CRM.
    if (args.contactId && args.viewToken) {
      try {
        await sendReportReady({
          contactId: args.contactId,
          toName: args.customerName,
          companyName: report.companyName,
          orderId: args.orderId,
          reportViewUrl: `https://rocketopp.com/hipaa/reports/${args.orderId}?t=${args.viewToken}`,
          supportCallUrl: args.supportCallUrl || null,
          supportCallExpiresAt: args.supportCallExpiresAt || null,
          tier: args.tier,
          tierName: TIER_META[args.tier].name,
          currentGrade: report.currentGrade,
          nprmGrade: report.nprmGrade,
          criticalFindings: report.findings.filter((f) => f.severity === 'critical').length,
          findingsCount: report.findings.length,
          creditHidden: args.creditHidden,
        })
      } catch (e) {
        console.warn('[HIPAA] report-ready email failed:', (e as Error).message)
      }
    }
  } catch (e) {
    console.error('[HIPAA] generation failure', e)
    await sb.from('hipaa_orders').update({ report_status: 'failed' }).eq('id', args.orderId)
  }
}

function countBy(checks: { severity: string; status: string }[], sev: string): number {
  return checks.filter((c) => c.status === 'fail' && c.severity.toLowerCase() === sev).length
}

async function ensureBucket(sb: ReturnType<typeof admin>) {
  const { data } = await sb.storage.listBuckets()
  const exists = (data || []).some((b) => b.name === BUCKET)
  if (!exists) {
    await sb.storage.createBucket(BUCKET, { public: false })
  }
}
