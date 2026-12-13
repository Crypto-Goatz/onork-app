import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAuthForLocation } from '@/lib/crm'
import { resolveUserLocation, noCrmConnectedResponse } from '@/lib/crm/user-location'

export const dynamic = 'force-dynamic'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'

// The caller's OWN location credential, from the one resolver — this used to
// send the house PIT on every request (see lib/crm/user-location).
async function crmFetch(locationId: string, path: string) {
  const auth = await getAuthForLocation(locationId)
  if (!auth.token) {
    return new Response(
      JSON.stringify({ message: auth.unresolved || `No CRM credential for location ${locationId}. Paste that account's key at /connect.` }),
      { status: 401, headers: { 'content-type': 'application/json' } },
    )
  }
  const res = await fetch(`${CRM_API}${path}`, {
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
      Version: CRM_VERSION,
    },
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

    // Get date range from params, default to current month
    const now = new Date()
    const startTime = searchParams.get('startTime') || new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    const endTime = searchParams.get('endTime') || new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString()

    // Fetch calendars
    const calendarsRes = await crmFetch(locationId, `/calendars/?locationId=${locationId}`)
    let calendars: unknown[] = []
    if (calendarsRes.ok) {
      const calendarsData = await calendarsRes.json()
      calendars = calendarsData.calendars || []
    }

    // Fetch events for the date range
    const eventsRes = await crmFetch(
      locationId,
      `/calendars/events?locationId=${locationId}&startTime=${encodeURIComponent(startTime)}&endTime=${encodeURIComponent(endTime)}`
    )
    let events: unknown[] = []
    if (eventsRes.ok) {
      const eventsData = await eventsRes.json()
      events = eventsData.events || []
    }

    return NextResponse.json({ calendars, events })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'CRM request failed'
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
