import { createClient } from '@/lib/supabase/server'
import { getAuthForLocation } from '@/lib/crm'
import { resolveUserLocation, noCrmConnectedBody } from '@/lib/crm/user-location'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'

/**
 * 2026-12-12: this sent the HOUSE location key (CRM_PIT_RAW) to the
 * id-addressed /contacts/{id}/tags endpoint, so anyone with any profile
 * location could tag any house contact by id — and fire tag-triggered house
 * workflows. Now it uses the caller's own location's credential, which cannot
 * reach a contact in another account.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const { tags } = await req.json()

  const loc = await resolveUserLocation({ supabase, userId: user.id })
  if ('error' in loc) {
    return Response.json(noCrmConnectedBody(), { status: 409 })
  }
  const auth = await getAuthForLocation(loc.locationId)
  if (!auth.token) {
    return Response.json({ error: auth.unresolved || 'No CRM credential for your account.' }, { status: 409 })
  }

  const res = await fetch(`${CRM_API}/contacts/${encodeURIComponent(id)}/tags`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${auth.token}`,
      'Version': CRM_VERSION,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ tags, locationId: loc.locationId }),
  })

  return Response.json(await res.json())
}
