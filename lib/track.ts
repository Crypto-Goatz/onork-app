'use client'

/**
 * The 0nCore event map.
 *
 * The cro9.com tracker loads on marketing pages from layout.tsx (see
 * lib/analytics/boot-script.ts) and handles sessions, clicks and engagement on
 * its own. This is the layer above it: the named business events, so "how many
 * agencies clicked Install versus Start free" is a question with an answer.
 *
 * WHERE THEY GO (2026-12-12). One call sends the same event, same parameters,
 * to the cro9.com tracker (window.CRO9.track, a custom event on site row
 * fafb9882…) and to GA4 (gtag, G-BE81T6STW6). Before this, track() called
 * window.cro9.track(), a method the old embed never had, and a second path
 * behind NEXT_PUBLIC_ANALYTICS_ENDPOINT, which was not in the production
 * bundle: every event named here was lost.
 *
 * WHY A CLOSED UNION. An analytics call is fire-and-forget — a typo'd event
 * name fails silently and is only discovered weeks later when the funnel has a
 * hole in it. Naming the events in the type system means a mistake is a build
 * error instead of a missing row.
 *
 * NEVER THROWS, never blocks. If neither destination has loaded within 10
 * seconds (blocked, or a signed-in page where CRO9 is not loaded) the event is
 * dropped. A lost event is worth far less than a working CTA. Never put an
 * email address or anything typed into a form in `props`.
 *
 * sign_up itself is NOT sent from here: it is a server-side conversion at the
 * confirmation click (lib/analytics/sign-up-conversion.ts).
 */

import { sendEvent } from '@/lib/analytics/browser'

export type TrackEvent =
  | 'cta_install_crm'      // → the marketplace listing
  | 'cta_signup_direct'    // → Door B signup
  | 'sign_up_started'      // sign-up form accepted; the confirmation email is on its way (not a conversion)
  | 'pricing_view'
  | 'capability_expand'
  | 'doc_read'
  | 'section_depth'        // scroll milestones
  | 'video_play'
  | 'modules_view'         // /crm/modules opened
  | 'modules_change'       // a module pick was applied (or dry-run)

type Props = Record<string, string | number | boolean | null | undefined>

export function track(event: TrackEvent, props: Props = {}): void {
  if (typeof window === 'undefined') return
  try {
    sendEvent(event, { ...props, path: window.location.pathname })
  } catch {
    /* the scoreboard is not allowed to break the page it is scoring */
  }
}

/**
 * Scroll depth, reported once per milestone.
 *
 * Returns a cleanup function. Deliberately coarse (25/50/75/100) — finer
 * buckets produce more rows and no more insight, and on a long marketing page
 * the useful question is only "did they reach the pricing band".
 */
export function trackScrollDepth(): () => void {
  if (typeof window === 'undefined') return () => {}
  const hit = new Set<number>()

  const onScroll = () => {
    const doc = document.documentElement
    const max = doc.scrollHeight - window.innerHeight
    if (max <= 0) return
    const pct = Math.round((window.scrollY / max) * 100)
    for (const mark of [25, 50, 75, 100]) {
      if (pct >= mark && !hit.has(mark)) {
        hit.add(mark)
        track('section_depth', { depth: mark })
      }
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true })
  return () => window.removeEventListener('scroll', onScroll)
}
