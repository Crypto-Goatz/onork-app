import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/connect/service-client'
import { ownedLocations } from '@/lib/crm/owned-locations'
import { ADMIN_LOCATIONS } from '@/lib/admin-locations'

export const dynamic = 'force-dynamic'

/**
 * The CRM accounts the signed-in person may switch the dashboard to, and the switch itself.
 *
 * Until 2026-12-12 this route offered two of the agency's own accounts to every
 * signed-in customer by name, and the switch wrote whatever id the browser sent
 * into profiles.crm_location_id. That column is the key every server route uses
 * to decide whose CRM to act in, so naming an id was enough to be given it.
 *
 * Now: the list is lib/crm/owned-locations (the one answer to "which accounts
 * is this person allowed in"), plus the agency's own accounts for admins only.
 * The switch is refused for an id that is not on that list, and it is written
 * with the service client, because a customer session can no longer change that
 * column at all (2026-12-11 security review). A refusal or a failed write is
 * returned to the caller with the reason; it used to return ok either way.
 */
async function allowedFor(userId: string) {
  const { locations, isAdmin } = await ownedLocations(userId)
  const list = locations.map((l) => ({ id: l.id, name: l.name }))
  if (isAdmin) {
    for (const l of ADMIN_LOCATIONS) {
      const mine = list.find((x) => x.id === l.id)
      if (mine) mine.name = l.name // the agency's own name for it, not "Your account"
      else list.push({ id: l.id, name: l.name })
    }
  }
  const active = locations.find((l) => l.isDefault)?.id || ''
  return { list, active, isAdmin }
}

export async function GET() {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { list, active } = await allowedFor(user.id)
  return Response.json({ locations: list, activeLocationId: active })
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = (await req.json().catch(() => null)) as { locationId?: unknown } | null
  const locationId = typeof body?.locationId === 'string' ? body.locationId.trim() : ''
  if (!locationId) return Response.json({ error: 'locationId required' }, { status: 400 })

  const { list, isAdmin } = await allowedFor(user.id)
  if (!isAdmin && !list.some((l) => l.id === locationId)) {
    return Response.json(
      { error: 'That CRM account is not connected to your login, so the dashboard cannot switch to it.' },
      { status: 403 },
    )
  }

  const db = createServiceClient()
  if (!db) return Response.json({ error: 'The server is not set up to save this yet.' }, { status: 500 })

  const { error } = await db.from('profiles').update({ crm_location_id: locationId }).eq('id', user.id)
  if (error) {
    console.error('[console/locations] switch failed:', error.message)
    return Response.json({ error: `Could not switch accounts: ${error.message}` }, { status: 500 })
  }

  return Response.json({ ok: true, locationId })
}
