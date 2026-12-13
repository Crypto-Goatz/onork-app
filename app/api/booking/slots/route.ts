import { NextResponse } from 'next/server'
import { freeSlots, listCalendars } from '@/lib/booking'
import { checkPublicPair, isCrmId } from '@/lib/booking/public-pair'
import { limitByIp } from '@/lib/security/guards'
import { requestUser } from '@/lib/auth/request-user'
import { canUseLocation } from '@/lib/crm/owned-locations'

/**
 * Free slots for a published booking element.
 *
 * PUBLIC AND CORS-OPEN, deliberately — a booking element runs on the agency's
 * own domain, wherever they host it, so an origin allow-list would break the
 * feature the moment a client points a new domain at their page.
 *
 * Safe because it is READ-ONLY and returns nothing private: availability is
 * what the business publishes anyway. The calendarId is the only key, and
 * knowing one lets you see the same times a visitor would.
 *
 * 2026-12-13: the pair must be real (the CRM says that calendar belongs to
 * that location and is active), house locations are refused, ids must have
 * the CRM's shape, and each address gets 120 reads an hour. Listing a
 * location's calendars (no calendarId — the builder's picker) needs a signed-in
 * person who can use that location (lib/booking/public-pair.ts).
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
}
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }) }

export async function GET(req: Request) {
  const limited = await limitByIp(req, 'booking/slots', 120, 3600)
  if (limited) return NextResponse.json({ error: 'Too many requests. Try again later.' }, { status: 429, headers: CORS })

  const q = new URL(req.url).searchParams
  const locationId = (q.get('locationId') || '').trim()
  const calendarId = (q.get('calendarId') || '').trim()
  const timezone = q.get('timezone') || undefined
  const days = Math.min(30, Math.max(1, Number(q.get('days') || 14)))

  if (!locationId) {
    return NextResponse.json({ error: 'locationId is required.' }, { status: 400, headers: CORS })
  }

  // No calendarId: list what is available so the builder can offer a picker.
  // That is the agency's own view, so it needs the signed-in owner.
  if (!calendarId) {
    const user = await requestUser(req)
    if (!user?.userId) return NextResponse.json({ error: 'calendarId is required.' }, { status: 400, headers: CORS })
    if (!isCrmId(locationId) || !(await canUseLocation(user.userId, locationId))) {
      return NextResponse.json({ error: 'That location is not on your account.' }, { status: 403, headers: CORS })
    }
    const { calendars, error } = await listCalendars(locationId)
    return NextResponse.json({ calendars, error }, { headers: CORS })
  }

  const pair = await checkPublicPair(locationId, calendarId)
  if (!pair.ok) return NextResponse.json({ error: pair.error }, { status: pair.status, headers: CORS })

  const { slots, error } = await freeSlots(locationId, calendarId, new Date(), days, timezone)
  return NextResponse.json({ slots, error, days }, { headers: CORS })
}
