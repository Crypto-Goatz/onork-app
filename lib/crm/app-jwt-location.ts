/**
 * May an app-JWT caller act on this CRM location? — the ONE answer for
 * marketplace / iframe callers, the app-JWT twin of canUseLocation.
 *
 * THE HOLE THIS CLOSES (2026-12-12). Several app-JWT routes took a
 * `locationId` from the request body and handed it straight to
 * getAuthForLocation, which mints a token for ANY sub-account of our agency.
 * So a CRM user from any agency that installed the app could name the house
 * location and write into it. A valid app JWT proves which COMPANY the caller
 * belongs to, nothing more.
 *
 * THE RULE. The location must be one of that company's own sub-accounts, read
 * from the platform with that company's own agency token (the same search
 * listAgencyLocations makes). `activeLocationId` is NOT trusted on its own:
 * /api/auth/device/exchange copies it from an api_tokens row, which is not
 * proof of anything.
 *
 * PAGED, NOT FIRST-PAGE-ONLY (2026-12-12). listAgencyLocations reads one page
 * of 200, so an agency with more than 200 sub-accounts was refused for every
 * client past the first page. This walks /locations/search with `skip` until
 * the id is found or an empty page says the list is done, and a matching row
 * that names a companyId must name this one (the search ignores a wrong
 * companyId and answers with the token's own accounts — see lib/connect/pit.ts).
 *
 * CACHED, POSITIVES ONLY. A confirmed (company, location) pair is remembered
 * for five minutes per server instance, so a busy iframe does not re-read the
 * client list on every call. A refusal is never cached: a sub-account created a
 * minute ago must not stay refused.
 */
import type { AppClaims } from '@/lib/auth/app-jwt'
import { getValidAgencyToken } from '@/lib/crm/agency-token'
import { createServiceClient } from '@/lib/connect/service-client'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'
const PAGE = 200
/** 50 pages x 200 = 10,000 sub-accounts; past that, refuse rather than loop. */
const MAX_PAGES = 50
const HIT_TTL_MS = 5 * 60 * 1000

const hits = new Map<string, number>()

export async function agencyCanUseLocation(claims: AppClaims, locationId: string): Promise<boolean> {
  const id = (locationId || '').trim()
  const companyId = claims?.companyId
  if (!id || !companyId) return false

  const key = `${companyId}:${id}`
  const until = hits.get(key)
  if (until && until > Date.now()) return true
  if (until) hits.delete(key)

  // A LOCATION-LEVEL INSTALL proves the pair on its own. A company that
  // installed the app on one sub-account has no agency row, so the search
  // below has no token to read with, and its users were refused on their own
  // SSO location (review 2026-12-12: company RtrOcj3FV19NGWqT1JwO). The row is
  // written by our install webhook from the platform's own payload, so an
  // active (location, company) row is the platform saying "this company
  // installed us here" — not a claim from the caller.
  const db = createServiceClient()
  if (db) {
    const { data: install, error } = await db
      .from('crm_installations')
      .select('id')
      .eq('location_id', id)
      .eq('company_id', companyId)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle()
    if (error) console.error('[crm/app-jwt-location] install read failed:', error.message)
    if (install) {
      hits.set(key, Date.now() + HIT_TTL_MS)
      return true
    }
  }

  const agency = await getValidAgencyToken(companyId)
  if (!agency.token) return false

  let skip = 0
  for (let page = 0; page < MAX_PAGES; page++) {
    let rows: { id?: string; _id?: string; companyId?: string }[]
    try {
      const res = await fetch(
        `${CRM_API}/locations/search?companyId=${encodeURIComponent(companyId)}&limit=${PAGE}&skip=${skip}`,
        {
          headers: { Authorization: `Bearer ${agency.token}`, Version: CRM_VERSION, Accept: 'application/json' },
          cache: 'no-store',
        },
      )
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        console.error(`[crm/app-jwt-location] search ${res.status}: ${body.slice(0, 200)}`)
        return false
      }
      const json = (await res.json()) as { locations?: { id?: string; _id?: string; companyId?: string }[] }
      rows = Array.isArray(json.locations) ? json.locations : []
    } catch (err) {
      console.error('[crm/app-jwt-location] search threw:', err)
      return false
    }

    const found = rows.some(
      (l) => String(l.id || l._id || '') === id && (!l.companyId || l.companyId === companyId),
    )
    if (found) {
      hits.set(key, Date.now() + HIT_TTL_MS)
      return true
    }
    // Advance by what came back, not by PAGE: if the API caps a page below
    // PAGE, stepping by PAGE would skip rows. An empty page ends the list.
    if (rows.length === 0) return false
    skip += rows.length
  }

  console.error(`[crm/app-jwt-location] gave up after ${MAX_PAGES} pages for company ${companyId}`)
  return false
}
