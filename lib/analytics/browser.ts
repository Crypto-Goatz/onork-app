/**
 * Browser side of 0ncore.com measurement. Imported only from client
 * components; every function is a no-op on the server and none of them throws.
 *
 * Two destinations, one call: the cro9.com product tracker (window.CRO9, loaded
 * by the layout on marketing pages) and GA4 (window.gtag, on every page). Both
 * load async and either may be blocked, so a call waits up to 10 seconds for
 * its destination and is then dropped. A lost event is worth far less than a
 * working page.
 */

import { ATTRIBUTION_COOKIE, GA4_SESSION_COOKIE, OAUTH_SIGNUP_COOKIE } from './config'
import {
  CLICK_ID_KEYS,
  UTM_KEYS,
  parseAttributionCookie,
  parseGaClientId,
  parseGaSessionId,
  type ClickIds,
  type SignupAttribution,
  type Touch,
  type Utm,
} from './attribution'

export type EventParams = Record<string, string | number | boolean | null | undefined>

/** The slice of the cro9.com tracker's public API (public/cro9-tracker.js v1.2.0) used here. */
type Cro9Api = {
  track?: (name: string, data?: Record<string, unknown>) => void
  getVisitorId?: () => string | null
  getSessionId?: () => string | null
  getConsentStatus?: () => string | null
}

function cro9(): Cro9Api | null {
  if (typeof window === 'undefined') return null
  const c = (window as unknown as { CRO9?: Cro9Api }).CRO9
  return c && typeof c === 'object' ? c : null
}

function gtag(): ((...args: unknown[]) => void) | null {
  if (typeof window === 'undefined') return null
  const g = (window as unknown as { gtag?: unknown }).gtag
  return typeof g === 'function' ? (g as (...args: unknown[]) => void) : null
}

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&') + '=([^;]*)'))
  return m ? m[1] : null
}

// ─── events ──────────────────────────────────────────────────────────────────

const WAIT_MS = 10_000
const TICK_MS = 250

/** Run `fn` now, or retry every 250 ms until it returns true or 10 s pass. */
function whenReady(fn: () => boolean): void {
  try {
    if (fn()) return
  } catch {
    return
  }
  const deadline = Date.now() + WAIT_MS
  const t = window.setInterval(() => {
    let done = false
    try {
      done = fn()
    } catch {
      done = true
    }
    if (done || Date.now() > deadline) window.clearInterval(t)
  }, TICK_MS)
}

function clean(p: EventParams): Record<string, string | number | boolean> {
  const o: Record<string, string | number | boolean> = {}
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== null) o[k] = v
  return o
}

/**
 * One named event to CRO9 (as a custom event) and to GA4, same name, same
 * parameters. Never pass an email address or anything typed into a form.
 */
export function sendEvent(name: string, params: EventParams = {}): void {
  if (typeof window === 'undefined') return
  const p = clean(params)
  whenReady(() => {
    const g = gtag()
    if (!g) return false
    g('event', name, p)
    return true
  })
  whenReady(() => {
    const c = cro9()
    if (!c?.track) return false
    c.track(name, p)
    return true
  })
}

// ─── sign-up attribution ─────────────────────────────────────────────────────

function optedOut(): boolean {
  try {
    if ((navigator as unknown as { globalPrivacyControl?: boolean }).globalPrivacyControl === true) return true
    return cro9()?.getConsentStatus?.() === 'denied'
  } catch {
    return false
  }
}

/** A touch built from this page load, for when the layout's cookie is absent. */
function touchFromHere(): Touch | null {
  try {
    const q = new URLSearchParams(window.location.search)
    const utm: Utm = {}
    for (const k of UTM_KEYS) {
      const v = q.get(k)
      if (v) utm[k] = v.slice(0, 150)
    }
    const click: ClickIds = {}
    for (const k of CLICK_ID_KEYS) {
      const v = q.get(k)
      if (v) click[k] = v.slice(0, 300)
    }
    let ref: string | null = null
    if (document.referrer) {
      const r = new URL(document.referrer)
      if (r.hostname !== window.location.hostname) ref = (r.origin + r.pathname).slice(0, 300)
    }
    return { landing_page: window.location.pathname, referrer: ref, utm, click_ids: click, at: new Date().toISOString() }
  } catch {
    return null
  }
}

function cro9Id(get: (() => string | null) | undefined): string | null {
  try {
    const v = get?.()
    return typeof v === 'string' && !v.startsWith('anon_') ? v : null
  } catch {
    return null
  }
}

/**
 * Everything the sign-up request should carry so the later confirmation can be
 * attributed. The server re-validates all of it (lib/analytics/attribution.ts).
 */
export function collectSignupAttribution(capturedBy: 'form' | 'oauth'): SignupAttribution | null {
  if (typeof window === 'undefined') return null
  try {
    const optOut = optedOut()
    const { first, last } = parseAttributionCookie(readCookie(ATTRIBUTION_COOKIE))
    const here = first || last ? null : touchFromHere()
    const c = cro9()
    return {
      first_touch: first || here,
      last_touch: last || first || here,
      signup_page: window.location.pathname,
      ga_client_id: optOut ? null : parseGaClientId(readCookie('_ga')),
      ga_session_id: optOut ? null : parseGaSessionId(readCookie(GA4_SESSION_COOKIE)),
      cro9_visitor_id: optOut ? null : cro9Id(c?.getVisitorId?.bind(c)),
      cro9_session_id: optOut ? null : cro9Id(c?.getSessionId?.bind(c)),
      opt_out: optOut,
      captured_by: capturedBy,
      captured_at: new Date().toISOString(),
    }
  } catch {
    return null
  }
}

/**
 * Before an OAuth hand-off: park the attribution in a 30-minute first-party
 * cookie so /auth/callback, in this same browser seconds later, can read it.
 */
export function stashOAuthSignupAttribution(): void {
  try {
    const a = collectSignupAttribution('oauth')
    if (!a) return
    const host = window.location.hostname
    const domain = /(^|\.)0ncore\.com$/.test(host) ? '; domain=.0ncore.com' : ''
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie =
      `${OAUTH_SIGNUP_COOKIE}=${encodeURIComponent(JSON.stringify(a))}; path=/; max-age=1800; SameSite=Lax${domain}${secure}`
  } catch {
    /* measurement never blocks a sign-in */
  }
}
