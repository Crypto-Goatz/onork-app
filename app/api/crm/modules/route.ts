import { NextRequest, NextResponse } from 'next/server'
import { verifyAppJwt, bearer } from '@/lib/auth/app-jwt'
import { applyChange, catalogueFor, currentModules, isLive, loadModulePrices, moduleRuns, planChange, proOffer } from '@/lib/saas/crm-modules-server'
import { priceSelection } from '@/lib/saas/crm-modules'

/**
 * /api/crm/modules — the pick-your-modules CRM plan for the account the CRM has open.
 *
 * GET   catalogue + prices for anyone (the page renders it standalone), plus this account's current modules when the
 *       request carries the in-CRM session.
 * POST  { modules: string[], action: 'preview' | 'apply', confirmRemovals?: boolean }
 *       preview: what changes, old and new monthly total, products switched on and off. Writes nothing.
 *       apply:   Stripe first, then the CRM. Until CRM_MODULES_LIVE=1 it answers with the dry run and writes nothing.
 *
 * Only an admin of the account (or an agency user) may change what the account pays for.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function who(req: NextRequest) {
  const s = verifyAppJwt(bearer(req))
  if (!s.ok) return null
  const c = s.claims
  if (!c.activeLocationId) return null
  return { locationId: c.activeLocationId, companyId: c.companyId, email: c.email ?? null, userId: c.sub, role: c.role ?? null }
}

export async function GET(req: NextRequest) {
  const prices = await loadModulePrices()
  const catalogue = catalogueFor(prices)
  const w = who(req)
  const plan = { runsIncluded: moduleRuns(), tier: proOffer() }
  if (!w) return NextResponse.json({ ok: true, live: isLive(), catalogue, ...plan, account: null })
  const cur = await currentModules(w.locationId, w.companyId)
  return NextResponse.json({
    ok: true, live: isLive(), catalogue, ...plan,
    account: { locationId: w.locationId, canChange: w.role !== 'user', modules: cur.modules, source: cur.source, monthlyCents: priceSelection(cur.modules, prices).monthlyCents, ...(cur.error ? { readError: cur.error } : {}) },
  })
}

export async function POST(req: NextRequest) {
  const w = who(req)
  if (!w) return NextResponse.json({ error: 'Open this page from inside your CRM to change your modules.' }, { status: 401 })
  let body: any
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body must be JSON.' }, { status: 400 }) }
  const modules = Array.isArray(body?.modules) ? body.modules.map(String).slice(0, 50) : null
  if (!modules) return NextResponse.json({ error: 'Which modules?' }, { status: 400 })

  if (body?.action !== 'apply') return NextResponse.json({ ok: true, ...(await planChange(w, modules)) })

  if (w.role === 'user') return NextResponse.json({ error: 'Only an admin of this account can change what it pays for.' }, { status: 403 })
  const returnUrl = `${new URL(req.url).origin}/crm/modules`
  try {
    const r = await applyChange(w, modules, { confirmRemovals: !!body?.confirmRemovals, returnUrl })
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
    return NextResponse.json(r)
  } catch (e) {
    console.error('[crm/modules] apply', e)
    return NextResponse.json({ error: `The change did not go through: ${(e as Error).message}` }, { status: 502 })
  }
}
