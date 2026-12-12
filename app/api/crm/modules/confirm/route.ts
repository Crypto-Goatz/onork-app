import { NextRequest, NextResponse } from 'next/server'
import { verifyAppJwt, bearer } from '@/lib/auth/app-jwt'
import { confirmCheckout } from '@/lib/saas/crm-modules-server'

/** POST /api/crm/modules/confirm { sessionId } — back from Stripe Checkout: switch the paid modules on. */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const s = verifyAppJwt(bearer(req))
  if (!s.ok || !s.claims.activeLocationId) return NextResponse.json({ error: 'Open this page from inside your CRM.' }, { status: 401 })
  const { sessionId } = await req.json().catch(() => ({}))
  try {
    const r = await confirmCheckout({ locationId: s.claims.activeLocationId, companyId: s.claims.companyId, email: s.claims.email ?? null, userId: s.claims.sub }, String(sessionId || ''))
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
    return NextResponse.json(r)
  } catch (e) {
    console.error('[crm/modules] confirm', e)
    return NextResponse.json({ error: `Your payment went through, but the modules did not switch on yet: ${(e as Error).message}. Reload this page to try again.` }, { status: 502 })
  }
}
