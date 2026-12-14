/**
 * SIGN-UP ATTRIBUTION — the shape, the parsers and the sanitiser.
 *
 * Isomorphic on purpose: the browser builds one of these at the moment of
 * sign-up, the server re-validates whatever arrives (it is user input), and
 * /auth/callback reads one back out of the onboarding_events row when the
 * confirmation click comes in — often on another device, hours later, which is
 * why the ids are STORED at sign-up and never re-read at confirmation.
 *
 * WHAT IS NEVER IN HERE: the email address, a full query string, a full
 * referrer URL (other sites put tokens and search terms in theirs), anything
 * typed into a form. Paths, referrer origin+path, utm_*, ad click ids, and the
 * two analytics ids (GA4 client/session, CRO9 visitor/session).
 */

import { ATTRIBUTION_COOKIE, GA4_SESSION_COOKIE, OAUTH_SIGNUP_COOKIE } from './config'

export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const
export const CLICK_ID_KEYS = ['gclid', 'gbraid', 'wbraid', 'msclkid', 'fbclid', 'li_fat_id', 'ttclid', 'twclid'] as const

export type UtmKey = (typeof UTM_KEYS)[number]
export type ClickIdKey = (typeof CLICK_ID_KEYS)[number]
export type Utm = Partial<Record<UtmKey, string>>
export type ClickIds = Partial<Record<ClickIdKey, string>>

export interface Touch {
  /** Path only, no query string. */
  landing_page: string | null
  /** Outside referrer, origin + path only. Null for direct and same-site. */
  referrer: string | null
  utm: Utm
  click_ids: ClickIds
  at: string | null
}

export interface SignupAttribution {
  /** Latest touch that carried an outside referrer or a campaign tag; else the first. */
  last_touch: Touch | null
  /** The first page this browser ever landed on (write-once cookie). */
  first_touch: Touch | null
  /** The page the sign-up happened on. */
  signup_page: string | null
  ga_client_id: string | null
  ga_session_id: string | null
  cro9_visitor_id: string | null
  cro9_session_id: string | null
  /**
   * Global Privacy Control was on, or the visitor declined CRO9 tracking. The
   * ids are dropped, GA4 is not sent, and CRO9 gets a count with no context.
   */
  opt_out: boolean
  captured_by: 'form' | 'oauth' | 'server_cookie'
  captured_at: string
}

// ─── primitives ──────────────────────────────────────────────────────────────

function str(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t ? t.slice(0, max) : null
}

function path(v: unknown): string | null {
  const s = str(v, 400)
  if (!s || !s.startsWith('/') || s.startsWith('//')) return null
  return s.split(/[?#]/)[0].slice(0, 200) || null
}

function referrer(v: unknown): string | null {
  const s = str(v, 2000)
  if (!s) return null
  try {
    const u = new URL(s)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    return (u.origin + u.pathname).slice(0, 300)
  } catch {
    return null
  }
}

function pick<K extends string>(raw: unknown, keys: readonly K[], max: number, re?: RegExp): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {}
  if (!raw || typeof raw !== 'object') return out
  const o = raw as Record<string, unknown>
  for (const k of keys) {
    const v = str(o[k], max)
    if (v && (!re || re.test(v))) out[k] = v
  }
  return out
}

function iso(v: unknown): string | null {
  const s = str(v, 40)
  if (!s) return null
  const t = Date.parse(s)
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

const GA_CLIENT_ID_RE = /^\d{1,20}\.\d{1,20}$/
const GA_SESSION_ID_RE = /^\d{6,20}$/
// The tracker mints `v_<uuid>` / `s_<uuid>`. Its `anon_…` ids (no consent) are
// per-page throwaways and join to nothing, so they are not worth storing.
const CRO9_VISITOR_RE = /^v_[0-9a-f-]{8,64}$/i
const CRO9_SESSION_RE = /^s_[0-9a-f-]{8,64}$/i
const CLICK_ID_RE = /^[\w.\-~]{1,300}$/

function match(v: unknown, re: RegExp, max = 80): string | null {
  const s = str(v, max)
  return s && re.test(s) ? s : null
}

// ─── touches ─────────────────────────────────────────────────────────────────

export function sanitizeTouch(raw: unknown): Touch | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  // Accept both the long shape and the compact cookie shape (l, r, u, c, t).
  const t: Touch = {
    landing_page: path(o.landing_page ?? o.l),
    referrer: referrer(o.referrer ?? o.r),
    utm: pick(o.utm ?? o.u, UTM_KEYS, 150),
    click_ids: pick(o.click_ids ?? o.c, CLICK_ID_KEYS, 300, CLICK_ID_RE),
    at: iso(o.at ?? o.t),
  }
  const empty = !t.landing_page && !t.referrer && !Object.keys(t.utm).length && !Object.keys(t.click_ids).length
  return empty ? null : t
}

/** The `0nc_attr` cookie the layout writes: `{ ft: touch, lt: touch }`. */
export function parseAttributionCookie(value: string | null | undefined): { first: Touch | null; last: Touch | null } {
  if (!value) return { first: null, last: null }
  try {
    const o = JSON.parse(decodeURIComponent(value)) as Record<string, unknown>
    return { first: sanitizeTouch(o.ft), last: sanitizeTouch(o.lt) }
  } catch {
    return { first: null, last: null }
  }
}

// ─── GA4 cookies ─────────────────────────────────────────────────────────────

/** `_ga` = `GA1.1.1234567890.1700000000` → `1234567890.1700000000`. */
export function parseGaClientId(value: string | null | undefined): string | null {
  const m = (value || '').match(/^GA\d\.\d+\.(\d{1,20}\.\d{1,20})$/)
  return m ? m[1] : null
}

/**
 * `_ga_<stream>` → the GA4 session id. Two cookie formats are live:
 *   GS1.1.1702400000.5.1.1702400100.0.0.0      (older)
 *   GS2.1.s1702400000$o5$g1$t1702400100$j0$l0$h0 (2025+)
 */
export function parseGaSessionId(value: string | null | undefined): string | null {
  const m = (value || '').match(/^GS\d\.\d+\.s?(\d{6,20})/)
  return m ? m[1] : null
}

// ─── the whole record ────────────────────────────────────────────────────────

/** Server-side gate for anything that claims to be attribution. Never throws. */
export function sanitizeAttribution(
  raw: unknown,
  capturedBy?: SignupAttribution['captured_by'],
): SignupAttribution | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const optOut = o.opt_out === true
  const a: SignupAttribution = {
    last_touch: sanitizeTouch(o.last_touch),
    first_touch: sanitizeTouch(o.first_touch),
    signup_page: path(o.signup_page),
    ga_client_id: optOut ? null : match(o.ga_client_id, GA_CLIENT_ID_RE),
    ga_session_id: optOut ? null : match(o.ga_session_id, GA_SESSION_ID_RE),
    cro9_visitor_id: optOut ? null : match(o.cro9_visitor_id, CRO9_VISITOR_RE),
    cro9_session_id: optOut ? null : match(o.cro9_session_id, CRO9_SESSION_RE),
    opt_out: optOut,
    captured_by:
      capturedBy ||
      (o.captured_by === 'oauth' || o.captured_by === 'server_cookie' ? o.captured_by : 'form'),
    // Server time. The browser's clock is not evidence of anything.
    captured_at: new Date().toISOString(),
  }
  const nothing =
    !a.last_touch && !a.first_touch && !a.signup_page && !a.ga_client_id && !a.cro9_visitor_id && !a.opt_out
  return nothing ? null : a
}

/** `a; b=c` → `{ a: '', b: 'c' }`, first value wins. */
export function parseCookieHeader(header: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of (header || '').split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    const k = part.slice(0, i).trim()
    if (k && !(k in out)) out[k] = part.slice(i + 1).trim()
  }
  return out
}

/**
 * What the server can see for itself on a request from the sign-up browser:
 * the OAuth hand-off cookie if the sign-up page wrote one, else the layout's
 * touch cookie plus gtag's own cookies. No CRO9 ids in the second case — those
 * live in localStorage.
 */
export function attributionFromCookies(cookieHeader: string | null | undefined): SignupAttribution | null {
  const c = parseCookieHeader(cookieHeader)
  if (c[OAUTH_SIGNUP_COOKIE]) {
    try {
      const fromSu = sanitizeAttribution(JSON.parse(decodeURIComponent(c[OAUTH_SIGNUP_COOKIE])), 'oauth')
      if (fromSu) return fromSu
    } catch {
      /* fall through to the touch cookie */
    }
  }
  const { first, last } = parseAttributionCookie(c[ATTRIBUTION_COOKIE])
  return sanitizeAttribution(
    {
      first_touch: first,
      last_touch: last || first,
      ga_client_id: parseGaClientId(c._ga),
      ga_session_id: parseGaSessionId(c[GA4_SESSION_COOKIE]),
    },
    'server_cookie',
  )
}
