import { NextResponse } from 'next/server'
import { getScanStats, ROCKETOPP_LOCATION } from '@/lib/scan/stats'
import { verifyAdmin } from '@/lib/admin-gate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The house wall board's numbers, as JSON.
 *
 * 2026-12-12: this answered anyone, with no session, and took any
 * ?locationId= — a live probe returned the house account's 25 most recent
 * leads with their emails. It is the house board, so it is admins (or the
 * cron secret) only, and always the house location; the override is gone.
 */
export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET
  const bearer = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  const isCron = Boolean(cronSecret) && bearer === cronSecret
  if (!isCron) {
    const gate = await verifyAdmin()
    if (!gate.ok) return NextResponse.json({ error: 'Not authorized' }, { status: gate.userId ? 403 : 401 })
  }

  const locationId = ROCKETOPP_LOCATION
  try {
    return NextResponse.json(await getScanStats(locationId))
  } catch (err) {
    // Return the shape the page expects with the problem attached, so the board
    // renders and says what is wrong instead of showing a blank screen.
    return NextResponse.json(
      {
        ok: false, locationId, totalLeads: 0, today: 0, pipelineValue: 0,
        split: { emailable: 0, phoneOnly: 0, socialOnly: 0 },
        byDay: [], recent: [],
        problems: [err instanceof Error ? err.message : 'Could not reach the CRM.'],
      },
      { status: 200 },
    )
  }
}
