import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAuthForLocation } from '@/lib/crm'
import { resolveUserLocation, noCrmConnectedResponse } from '@/lib/crm/user-location'

export const dynamic = 'force-dynamic'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'

/**
 * Every call carries the credential for the caller's OWN location, from the one
 * resolver (lib/crm getAuthForLocation). This used to send the house PIT
 * (CRM_PIT_RAW / CRM_PIT) on every request, so the by-id calls below — a
 * conversation's messages, a message to a contactId, a move of an
 * opportunityId — reached the house account no matter whose location was
 * resolved. A location-scoped token cannot.
 */
async function crmFetch(locationId: string, path: string, method = 'GET', body?: unknown) {
  const auth = await getAuthForLocation(locationId)
  if (!auth.token) {
    return new Response(
      JSON.stringify({ message: auth.unresolved || `No CRM credential for location ${locationId}. Paste that account's key at /connect.` }),
      { status: 401, headers: { 'content-type': 'application/json' } },
    )
  }
  const res = await fetch(`${CRM_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
      Version: CRM_VERSION,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return res
}

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // The person's own location; the house default only for admins (lib/crm/user-location).
  const loc = await resolveUserLocation({ supabase, userId: user.id })
  if ('error' in loc) return noCrmConnectedResponse()
  const locationId = loc.locationId

  try {
    const { searchParams } = new URL(request.url)
    const limit = searchParams.get('limit') || '20'
    const status = searchParams.get('status') || ''

    let path = `/invoices/?locationId=${locationId}&limit=${limit}`
    if (status && status !== 'all') {
      path += `&status=${status}`
    }

    const res = await crmFetch(locationId, path)
    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json(
        { error: `CRM API error: ${res.status}`, details: text },
        { status: res.status }
      )
    }

    const data = await res.json()
    return NextResponse.json({ invoices: data.invoices || [] })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'CRM request failed'
    return NextResponse.json({ error: message }, { status: 502 })
  }
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // The person's own location; the house default only for admins (lib/crm/user-location).
  const loc = await resolveUserLocation({ supabase, userId: user.id })
  if ('error' in loc) return noCrmConnectedResponse()
  const locationId = loc.locationId

  try {
    const body = await request.json()
    const { contactId, name, items } = body

    if (!name || !items || !Array.isArray(items)) {
      return NextResponse.json({ error: 'name and items[] required' }, { status: 400 })
    }

    const res = await crmFetch(locationId, '/invoices/', 'POST', {
      altId: locationId,
      altType: 'location',
      contactId,
      name,
      items: items.map((item: { description: string; amount: number }) => ({
        name: item.description,
        amount: item.amount,
        qty: 1,
      })),
      currency: 'USD',
    })

    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json(
        { error: `CRM API error: ${res.status}`, details: text },
        { status: res.status }
      )
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'CRM request failed'
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
