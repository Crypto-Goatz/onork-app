import { createClient } from '@/lib/supabase/server'
import { getAuthForLocation } from '@/lib/crm'
import { canUseLocation } from '@/lib/crm/owned-locations'
import { resolveUserLocation, noCrmConnectedBody } from '@/lib/crm/user-location'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'

/**
 * The location + credential a knowledge-base call acts on.
 *
 * 2026-12-12: both handlers took ?locationId= / body.locationId unchecked and
 * called the CRM with the house key (CRM_PIT || CRM_AGENCY_PIT), so any
 * signed-in person could list or create knowledge bases in the house account.
 * A named location must now be one the person owns; otherwise their own
 * (house default for admins only). The key is THAT location's own.
 */
async function kbTarget(
  userId: string,
  named: unknown,
): Promise<{ locationId: string; token: string } | { status: number; body: Record<string, unknown> }> {
  const want = typeof named === 'string' ? named.trim() : ''
  let locationId = ''
  if (want) {
    if (!(await canUseLocation(userId, want))) {
      return { status: 403, body: { error: 'That CRM account is not connected to your 0nCore account.' } }
    }
    locationId = want
  } else {
    const loc = await resolveUserLocation({ userId })
    if ('error' in loc) return { status: 409, body: noCrmConnectedBody() }
    locationId = loc.locationId
  }
  const auth = await getAuthForLocation(locationId)
  if (!auth.token) {
    return { status: 409, body: { error: auth.unresolved || `No CRM credential for location ${locationId}. Paste that account's key at /connect.` } }
  }
  return { locationId, token: auth.token }
}

export async function GET(req: Request) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const target = await kbTarget(user.id, searchParams.get('locationId'))
  if ('status' in target) return Response.json(target.body, { status: target.status })
  const locId = target.locationId

  try {
    const res = await fetch(`${CRM_API}/knowledge-base/?locationId=${encodeURIComponent(locId)}`, {
      headers: {
        'Authorization': `Bearer ${target.token}`,
        'Version': CRM_VERSION,
      },
    })

    if (!res.ok) {
      const text = await res.text()
      return Response.json({ error: `CRM API error: ${res.status}`, detail: text }, { status: 502 })
    }

    const data = await res.json()
    return Response.json({ knowledgeBases: data.knowledgeBases || data.data || [] })
  } catch (err) {
    return Response.json({ error: 'Failed to fetch knowledge bases', detail: String(err) }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { name, description, locationId } = body

  const target = await kbTarget(user.id, locationId)
  if ('status' in target) return Response.json(target.body, { status: target.status })
  const locId = target.locationId

  try {
    const res = await fetch(`${CRM_API}/knowledge-base/`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${target.token}`,
        'Version': CRM_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: name || 'Untitled KB',
        description: description || '',
        locationId: locId,
      }),
    })

    if (!res.ok) {
      const text = await res.text()
      return Response.json({ error: `CRM API error: ${res.status}`, detail: text }, { status: 502 })
    }

    const data = await res.json()
    return Response.json({ knowledgeBase: data })
  } catch (err) {
    return Response.json({ error: 'Failed to create knowledge base', detail: String(err) }, { status: 500 })
  }
}
