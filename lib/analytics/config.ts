/**
 * ONE PLACE FOR THE MEASUREMENT IDS ON 0ncore.com (2026-12-12).
 *
 * Before this file the site loaded six tags, three of them home-grown trackers
 * that disagreed with each other and with GA4 (295 vs 699 vs 774 vs 272
 * sessions for the same 28 days). The clean install is two measurements:
 *
 *   - GA4 (G-BE81T6STW6, property 531151758), the independent check.
 *   - The cro9.com product tracker, site row fafb9882… in pwu schema `cro9`.
 *
 * The layout, the browser helpers and the server-side conversion all read these
 * constants, so the id in the page and the id the conversion is sent to cannot
 * drift apart. Every value here is public: the GA4 id and the CRO9 api key both
 * ship in the page HTML by design.
 */

/** GA4 web stream for 0ncore.com (property 531151758, stream 14304451836). */
export const GA4_MEASUREMENT_ID = 'G-BE81T6STW6'

/** The cookie gtag writes for this stream's session: `_ga_<id without G->`. */
export const GA4_SESSION_COOKIE = `_ga_${GA4_MEASUREMENT_ID.replace(/^G-/, '')}`

/** cro9.com site row for 0ncore.com (cro9.cro9_sites, domain 0ncore.com). */
export const CRO9_SITE_ID = 'fafb9882-c2f0-4a2f-8d8a-fa89d7aef65a'
export const CRO9_SITE_API_KEY = 'cro9_389d0de1fc0f605729a64fb8408cad3e57cbebc4a80492ce'
export const CRO9_TRACKER_SRC = 'https://www.cro9.com/cro9-tracker.js'
export const CRO9_COLLECT_ENDPOINT = 'https://www.cro9.com/api/track/collect'
export const CRO9_CONVERSION_ENDPOINT = 'https://www.cro9.com/api/track/conversion'
/** Same as the site row's consent_mode: track by default, honour GPC. */
export const CRO9_CONSENT_MODE = 'ccpa'

/**
 * Hosts the marketing tracker runs on. Everything else is excluded: the app
 * and vault hosts (product use, not marketing traffic) and Vercel previews,
 * which used to write into the same numbers.
 */
export const MARKETING_HOST_RE = /^(www\.)?0ncore\.com$/

/**
 * Signed-in pages that are served on the marketing host. Mirrors the protected
 * list in middleware.ts, plus the signed-in app surfaces www also serves
 * (/crm, /hub, /portal, /checkout, /account — middleware redirects bare app
 * paths on www into /crm and sends non-owners from /dashboard to /hub), plus
 * /onboarding, the first screen after sign-up. app/robots.ts disallows the
 * same surfaces. The tracker is not loaded on these. Middleware does not
 * import this yet; keep the lists in step until it does.
 */
export const SIGNED_IN_PATH_PREFIXES = [
  '/dashboard',
  '/console',
  '/canvas',
  '/welcome',
  '/profile',
  '/vip',
  '/admin',
  '/vault',
  '/onboarding',
  '/crm',
  '/hub',
  '/portal',
  '/checkout',
  '/account',
] as const

/**
 * First-party cookie the layout's inline script writes on marketing pages:
 * first touch (write-once) and the latest touch that had an outside referrer or
 * a campaign tag. Path, referrer origin+path, utm_* and click ids only; never a
 * full query string, never anything typed into a form.
 */
export const ATTRIBUTION_COOKIE = '0nc_attr'

/**
 * Short-lived cookie the sign-up page writes just before an OAuth hand-off, so
 * /auth/callback (same browser, seconds later) can carry the CRO9 visitor id,
 * which lives in localStorage and is otherwise invisible to the server.
 */
export const OAUTH_SIGNUP_COOKIE = '0nc_su'
