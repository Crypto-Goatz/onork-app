import { createClient } from '@/lib/supabase/server'
import { getAuthForLocation } from '@/lib/crm'
import { resolveUserLocation, noCrmConnectedBody } from '@/lib/crm/user-location'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'

export async function GET(req: Request) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const loc = await resolveUserLocation({ supabase, userId: user.id })
  if ('error' in loc) {
    return Response.json(noCrmConnectedBody({ contacts: [] }), { status: 409 })
  }

  // The caller's own location's credential — not the house key (2026-12-12).
  const auth = await getAuthForLocation(loc.locationId)
  if (!auth.token) {
    return Response.json({ contacts: [], error: auth.unresolved || 'No CRM credential for your account.' })
  }

  const { searchParams } = new URL(req.url)
  const query = searchParams.get('query') || ''
  const params = new URLSearchParams({
    locationId: loc.locationId,
    limit: '20',
  })
  if (query) params.set('query', query)

  const res = await fetch(`${CRM_API}/contacts/?${params}`, {
    headers: {
      'Authorization': `Bearer ${auth.token}`,
      'Version': CRM_VERSION,
    },
    cache: 'no-store',
  })

  const data = await res.json()
  return Response.json({ contacts: data.contacts || [], total: data.total || 0 })
}
