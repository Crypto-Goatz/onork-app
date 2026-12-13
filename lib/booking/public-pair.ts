/**
 * Which (location, calendar) pairs a public booking element may use (2026-12-13).
 *
 * /api/booking/slots and /api/booking/create are public and CORS-open by
 * design (a booking element runs on the client's own domain). They used to
 * take ANY locationId and calendarId from the caller: list any location's
 * calendars, read slots of a calendar from another location, put an
 * unencoded calendarId into the CRM path, and book onto the platform's own
 * accounts with the agency's credentials.
 *
 * A pair is bookable when:
 *   - both ids have the CRM's id shape (letters and digits only),
 *   - the location is not a house location (lib/crm/house-locations), unless
 *     the calendar is listed in BOOKING_HOUSE_CALENDAR_IDS,
 *   - the CRM itself says the calendar belongs to that location and is active
 *     — the calendar a business published is the only key, as before.
 */
import { crmGetRaw } from '@/lib/crm'
import { isHouseLocation } from '@/lib/crm/house-locations'

const ID_RE = /^[A-Za-z0-9]{8,40}$/
const TTL_MS = 10 * 60 * 1000
const cache = new Map<string, { ok: boolean; at: number }>()

export type PairCheck = { ok: true } | { ok: false; status: number; error: string }

export function isCrmId(v: string): boolean {
  return ID_RE.test(v)
}

function houseCalendarAllowed(calendarId: string): boolean {
  return (process.env.BOOKING_HOUSE_CALENDAR_IDS || '')
    .split(',').map((s) => s.trim()).filter(Boolean).includes(calendarId)
}

export async function checkPublicPair(locationId: string, calendarId: string): Promise<PairCheck> {
  if (!isCrmId(locationId) || !isCrmId(calendarId)) {
    return { ok: false, status: 400, error: 'That booking calendar is not valid.' }
  }
  if (isHouseLocation(locationId) && !houseCalendarAllowed(calendarId)) {
    return { ok: false, status: 403, error: 'This calendar does not take online bookings.' }
  }

  const key = `${locationId}|${calendarId}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) {
    return hit.ok ? { ok: true } : { ok: false, status: 404, error: 'That booking calendar was not found.' }
  }

  let ok = false
  try {
    const res = await crmGetRaw(`/calendars/${calendarId}`, locationId)
    if (res.status >= 500 || res.status === 429) {
      return { ok: false, status: 502, error: 'Could not check that calendar right now. Try again shortly.' }
    }
    if (res.ok) {
      const d = (await res.json().catch(() => ({}))) as Record<string, unknown>
      const cal = ((d.calendar as Record<string, unknown> | undefined) ?? d) as Record<string, unknown>
      ok = String(cal.locationId || '') === locationId && cal.isActive !== false
    }
  } catch {
    // Could not ask the CRM: say so (not cached), never wave it through.
    return { ok: false, status: 502, error: 'Could not check that calendar right now. Try again shortly.' }
  }
  cache.set(key, { ok, at: Date.now() })
  return ok ? { ok: true } : { ok: false, status: 404, error: 'That booking calendar was not found.' }
}
