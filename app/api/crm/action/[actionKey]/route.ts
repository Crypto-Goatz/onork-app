import { NextRequest, NextResponse } from 'next/server'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { workflowAction } from '@/lib/crm/actions'
import { executeLeg } from '@/lib/burst/executor'
import { legPriceCents } from '@/lib/crm/registry'
import { draftMessage, scoreAndRoute, noteOnContact } from '@/lib/burst/ai-actions'
import { fireTrigger } from '@/lib/crm/triggers'
import { mintMemberLink } from '@/lib/member/token'
import { verifyCrmRequest, describeRefusal } from '@/lib/crm/webhook-signature'
import { ourCrmAppIds } from '@/lib/crm-apps'

/**
 * POST /api/crm/action/:actionKey — a native workflow step calling 0nCORE.
 *
 * This is the flagship: the agency drops a "0nCORE: …" step into their own
 * workflow builder, and when a contact reaches it the platform calls here with
 * the contact and the step's config. We do the work and hand back fields the
 * rest of their workflow continues on.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * EVERY CALL IS VERIFIED AS COMING FROM THE CRM, OR REFUSED.
 *
 * The CRM signs the raw body with ITS private key (Ed25519, in CRM_SIGNATURE_HEADER)
 * and publishes the public key. Verification lives in ONE helper,
 * lib/crm/webhook-signature.ts, which holds the ONE list of published keys.
 * This route used to inline its own copy of a single key — the one the CRM
 * stops using on 2026-12-21 07:30 UTC — so after the rotation it would have
 * refused every genuine call as a bad signature.
 *
 * NOT YET PROVEN: that the CRM signs custom-action calls at all. Its Webhook
 * Integration Guide documents the signature header for webhooks; the Custom Actions
 * guide documents the body and "Headers: add required header data" and says
 * nothing about a signature. The first test run of a placed step settles it —
 * a 401 "unsigned" in the logs means it does not.
 *
 * An unauthenticated, internet-facing endpoint that writes to customer CRM
 * accounts is the mistake this repo has already shipped once
 * (/api/admin/linkedin-queue). A 401 costs a workflow branch; an open write
 * endpoint costs customer trust that does not come back.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  )
}

/**
 * What the CRM actually POSTs when a workflow reaches a marketplace action —
 * the shape in its Custom Actions guide ("Action Execution → Sample Payload"):
 *
 *   { data:   { <field reference key>: value, … },
 *     extras: { locationId, contactId, workflowId },
 *     meta:   { key: <the action's key>, version } }
 *
 * There is no top-level locationId and no companyId anywhere. This route used
 * to read both from the top level, so every genuine call — signed or not —
 * would have answered 400 "Missing location or company."
 */
interface ActionPayload {
  data?: Record<string, unknown>
  extras?: { locationId?: string; contactId?: string; workflowId?: string }
  meta?: { key?: string; version?: string }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ actionKey: string }> }) {
  const { actionKey } = await ctx.params
  const action = workflowAction(actionKey)
  if (!action) {
    return NextResponse.json({ success: false, error: 'Unknown action.' }, { status: 404 })
  }

  // Byte-exact: the signature is over the bytes that arrived, not over a
  // re-decoded string.
  const rawBytes = Buffer.from(await req.arrayBuffer())
  const sig = verifyCrmRequest(req.headers, rawBytes)
  if (!sig.ok) {
    // Names and lengths only, never values — the signature and the payload
    // both belong to the agency, not to our logs.
    console.error(
      `[crm/action] refused ${actionKey} (${sig.reason}: ${sig.detail}) | ${describeRefusal(req.headers, rawBytes.length)}`,
    )
    return NextResponse.json(
      { success: false, error: 'Could not verify this request came from the CRM.', reason: sig.reason },
      { status: 401 },
    )
  }
  const rawBody = rawBytes.toString('utf8')

  let payload: ActionPayload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ success: false, error: 'Could not read the request.' }, { status: 400 })
  }

  // THE SIGNATURE COVERS THE BODY, NOT THE URL. Without this check, a signed
  // body captured for one action (say oncore_ai_draft) could be POSTed to
  // another path (oncore_member_link) and still verify — and that one answers
  // with a bearer portal link for the contact. meta.key is inside the signed
  // body and is the key the portal shell was registered under (lib/crm/actions
  // registers each shell against the same key this path uses).
  if (payload?.meta?.key !== actionKey) {
    console.error(`[crm/action] refused ${actionKey}: signed body is for action '${String(payload?.meta?.key ?? '(none)')}'`)
    return NextResponse.json(
      { success: false, error: 'This request was signed for a different action.', reason: 'wrong-action' },
      { status: 401 },
    )
  }
  console.log(`[crm-signature] verified crm/action ${actionKey} key=${sig.keyId}`)

  const locationId = typeof payload.extras?.locationId === 'string' ? payload.extras.locationId : ''
  const contactId = typeof payload.extras?.contactId === 'string' ? payload.extras.contactId : undefined
  if (!locationId) {
    return NextResponse.json({ success: false, error: 'Missing location.' }, { status: 400 })
  }

  const sb = admin()

  // THE COMPANY COMES FROM OUR RECORDS, NEVER FROM THE BODY. The CRM does not
  // send one, and a body-supplied companyId would let one agency's location
  // spend another agency's switched-on action and billing. The location must
  // be an ACTIVE install of one of our apps; that row says whose it is.
  const { data: installs, error: installErr } = await sb
    .from('crm_installations')
    .select('company_id')
    .eq('location_id', locationId)
    .eq('status', 'active')
    .in('app_id', [...ourCrmAppIds()])
  const companies = [...new Set((installs ?? []).map((r) => r.company_id).filter((c): c is string => !!c))]
  if (installErr || companies.length !== 1) {
    if (installErr) console.error(`[crm/action] install lookup failed for ${locationId}: ${installErr.message}`)
    else if (companies.length > 1) console.error(`[crm/action] ${locationId} has active installs under ${companies.length} companies — refusing to guess`)
    return NextResponse.json({
      success: false,
      result: 'requires_setup',
      message: `${action.name} needs 0nCORE installed on this sub-account.`,
    })
  }
  const companyId = companies[0]

  // The agency must have switched this action on. A shell placed in a workflow
  // is the agency's intent to USE it; the toggle is their intent to PAY for it
  // and to let it write. Those are different consents.
  const { data: cfg } = await sb
    .from('workflow_action_config')
    .select('enabled')
    .eq('company_id', companyId)
    .eq('action_key', actionKey)
    .maybeSingle()

  if (!cfg?.enabled) {
    // Structured, not a hard failure — the workflow branches on it rather than
    // erroring out in the middle of a live customer journey.
    return NextResponse.json({
      success: false,
      result: 'requires_setup',
      message: `${action.name} is switched off in 0nCORE.`,
    })
  }

  // Billing gate. Same shape: a branchable result, never a 500 inside a
  // customer's workflow.
  const price = action.meter ? legPriceCents(`__action.${actionKey}`) || 0 : 0
  if (action.meter && !action.live) {
    return NextResponse.json({
      success: false,
      result: 'requires_plan',
      message: `${action.name} needs a plan that includes it.`,
    })
  }

  const { data: run } = await sb
    .from('burst_runs')
    .insert({
      company_id: companyId,
      command: `[workflow action] ${action.name}`,
      plan_id: `wfa_${crypto.randomUUID()}`,
      leg_count: 1,
      status: 'running',
    })
    .select('id')
    .single()

  const { data: receipt } = await sb
    .from('burst_receipts')
    .insert({
      run_id: run?.id,
      company_id: companyId,
      location_id: locationId,
      capability: actionKey,
      intent: action.name,
      status: 'pending',
      source: 'workflow_action',
    })
    .select('id')
    .single()

  // The step's field values, keyed by each field's reference key. Flattened to
  // strings: a Numerical field arrives as a number, and `.trim()` on it would
  // throw in the middle of a customer's workflow.
  const data = payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data) ? payload.data : {}
  const cfg2: Record<string, string> = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, typeof v === 'string' ? v : v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)]),
  )
  const contact = contactId

  /**
   * The AI actions answer directly; everything else goes through the burst
   * executor. Reusing that engine matters — two executors would mean two sets
   * of safety rules, and the second copy always drifts from the first.
   *
   * The returned `output` is what later workflow steps read, which is the whole
   * reason an agency places one of these: the value has to come BACK.
   */
  let result: Awaited<ReturnType<typeof executeLeg>>
  let output: Record<string, string | number> = {}

  if (actionKey === 'oncore_member_link') {
    if (!contact) {
      result = { status: 'refused', detail: 'This step needs a contact to make a portal link for.', targets: 0, priceCents: 0, billed: false }
    } else {
      const days = Math.min(90, Math.max(1, Number(cfg2.expiryDays) || 14))
      const link = mintMemberLink(contact, locationId, days * 24 * 3600)
      const portalUrl = `${cfg2.portalUrl || 'https://app.0ncore.com/portal'}?k=${encodeURIComponent(link)}`
      output = { portalUrl }
      result = { status: 'ok', detail: `Portal link created, valid ${days} days.`, targets: 1, priceCents: 0, billed: false }
    }
  } else if (actionKey === 'oncore_ai_draft') {
    const { draft, note } = await draftMessage({
      locationId, contactId: contact,
      purpose: cfg2.purpose || 'follow up with this contact',
      tone: cfg2.tone,
    })
    if (draft && contact) await noteOnContact(locationId, contact, `0nCORE drafted:\n\n${draft}`)
    output = { draft }
    result = draft
      ? { status: 'ok', detail: note, targets: 1, priceCents: 0, billed: false }
      : { status: 'failed', detail: note, targets: 0, priceCents: 0, billed: false }
  } else if (actionKey === 'oncore_score_route') {
    const { score, branch, reason } = await scoreAndRoute({
      locationId, contactId: contact,
      criteria: cfg2.criteria || 'likelihood to buy soon',
    })
    if (contact) await noteOnContact(locationId, contact, `0nCORE scored ${score}/100 (${branch}) — ${reason}`)
    output = { score, branch, reason }
    result = { status: 'ok', detail: `Scored ${score}/100 — ${branch}.`, targets: 1, priceCents: 0, billed: false }

    // A score is exactly the kind of event an agency wants their OWN automation
    // to react to, so it starts one rather than ending here.
    void fireTrigger({ trigger: 'oncore_lead_scored', locationId, companyId, contactId: contact, data: { score, branch } })
  } else if (actionKey === 'oncore_enroll_student') {
    const courseId = (cfg2.course_id || '').trim()
    if (!contact) {
      result = { status: 'refused', detail: 'This step needs a contact to enrol.', targets: 0, priceCents: 0, billed: false }
    } else if (!courseId) {
      result = { status: 'refused', detail: 'This step needs a course to enrol them in.', targets: 0, priceCents: 0, billed: false }
    } else {
      /**
       * UPSERT, NOT INSERT. A workflow can legitimately reach its enrol step
       * twice — a contact re-entering the automation, a retry after a timeout —
       * and the honest answer to "enrol them again" is that they are already
       * enrolled. Erroring there would break a live customer journey over
       * something that is not a problem.
       *
       * The existing row's progress is deliberately NOT reset: someone who
       * re-enters the workflow half way through a course has not un-learned it.
       */
      const { data: existing } = await sb
        .from('crm_course_enrollments')
        .select('id, status, enrolled_at')
        .eq('location_id', locationId)
        .eq('contact_id', contact)
        .eq('course_id', courseId)
        .maybeSingle()

      if (existing) {
        await sb
          .from('crm_course_enrollments')
          .update({ last_activity_at: new Date().toISOString(), stalled_fired_at: null, updated_at: new Date().toISOString() })
          .eq('id', existing.id)
        output = { enrollment_id: existing.id, status: 'already_enrolled' }
        result = { status: 'ok', detail: 'Already enrolled — progress left as it was.', targets: 1, priceCents: 0, billed: false }
      } else {
        const { data: row, error } = await sb
          .from('crm_course_enrollments')
          .insert({ company_id: companyId, location_id: locationId, contact_id: contact, course_id: courseId })
          .select('id')
          .single()

        if (error || !row) {
          result = { status: 'failed', detail: 'Could not record the enrolment.', targets: 0, priceCents: 0, billed: false }
        } else {
          output = { enrollment_id: row.id, status: 'enrolled' }
          result = { status: 'ok', detail: 'Enrolled and progress tracking started.', targets: 1, priceCents: 0, billed: false }
        }
      }
    }
  } else if (actionKey === 'oncore_mark_complete') {
    const courseId = (cfg2.course_id || '').trim()
    const moduleId = (cfg2.module_id || '').trim()
    if (!contact || !courseId) {
      result = { status: 'refused', detail: 'This step needs a contact and a course.', targets: 0, priceCents: 0, billed: false }
    } else {
      const { data: row } = await sb
        .from('crm_course_enrollments')
        .select('id, modules_completed, status')
        .eq('location_id', locationId)
        .eq('contact_id', contact)
        .eq('course_id', courseId)
        .maybeSingle()

      if (!row) {
        // Branchable, not an error. Marking an un-enrolled contact complete is
        // a workflow the agency built in the wrong order, and they need to see
        // that rather than have us invent an enrolment to hide it.
        output = { status: 'not_enrolled' }
        result = { status: 'refused', detail: 'That contact is not enrolled in this course.', targets: 0, priceCents: 0, billed: false }
      } else {
        const now = new Date().toISOString()

        if (moduleId) {
          // ONE MODULE. The course stays open — only a step without a module id
          // completes the whole thing, because the CRM has no notion of how many
          // modules a course has and guessing "that was the last one" would end
          // courses early.
          const modules = Array.from(new Set([...(row.modules_completed ?? []), moduleId]))
          await sb
            .from('crm_course_enrollments')
            .update({ modules_completed: modules, last_activity_at: now, stalled_fired_at: null, updated_at: now })
            .eq('id', row.id)
          output = { status: 'module_complete', completed_at: now }
          result = { status: 'ok', detail: `Module recorded — ${modules.length} done.`, targets: 1, priceCents: 0, billed: false }
          void fireTrigger({ trigger: 'oncore_module_completed', locationId, companyId, contactId: contact, data: { course_id: courseId, module_id: moduleId } })
        } else {
          await sb
            .from('crm_course_enrollments')
            .update({ status: 'completed', completed_at: now, last_activity_at: now, stalled_fired_at: null, updated_at: now })
            .eq('id', row.id)
          output = { status: 'completed', completed_at: now }
          result = { status: 'ok', detail: 'Course marked complete.', targets: 1, priceCents: 0, billed: false }
          void fireTrigger({ trigger: 'oncore_course_completed', locationId, companyId, contactId: contact, data: { course_id: courseId } })
        }
      }
    }
  } else {
    result = await executeLeg({
      capability: mapActionToCapability(actionKey),
      locationId,
      params: { ...cfg2, contactId: contact },
      companyId,
      receiptId: receipt?.id,
    })
  }

  if (receipt?.id) {
    await sb.from('burst_receipts').update({
      status: result.status,
      detail: result.detail?.slice(0, 1000) ?? null,
      error: result.error?.slice(0, 500) ?? null,
      targets: result.targets,
      price_cents: result.priceCents,
      billed: result.billed,
      settled_at: new Date().toISOString(),
    }).eq('id', receipt.id)
  }
  if (run?.id) {
    await sb.from('burst_runs').update({
      status: result.status === 'ok' ? 'complete' : 'failed',
      ok_count: result.status === 'ok' ? 1 : 0,
      failed_count: result.status === 'ok' ? 0 : 1,
      billed_cents: result.billed ? result.priceCents : 0,
      completed_at: new Date().toISOString(),
    }).eq('id', run.id)
  }

  return NextResponse.json({
    success: result.status === 'ok',
    receiptId: receipt?.id,
    status: result.status,
    message: result.detail,
    priceCents: price,
    // Flat keys: workflow fields cannot read a nested object.
    ...output,
  })
}

/** Action keys are the agency's vocabulary; capability ids are the executor's. */
function mapActionToCapability(actionKey: string): string {
  switch (actionKey) {
    case 'oncore_enrich': return 'contact.update'
    case 'oncore_build_site': return 'site.build'
    case 'oncore_post_social': return 'social.schedule'
    // The AI-side actions have no CRM capability of their own; they are answered
    // by the planner path and land as a note on the contact.
    default: return 'contact.note'
  }
}
