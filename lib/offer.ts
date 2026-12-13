/**
 * THE OFFER — one source for every sign-up call to action on 0ncore.com.
 *
 * Owner ruling 2026-12-12, "Free app, paid CRM":
 *   - A free 0nCore sign-up gets the 0nCore app, its AI command layer, 0n3 and
 *     0nTask, connected to a CRM the agency ALREADY has.
 *   - An agency's own CRM account comes only with a paid plan of $97/mo or more.
 *
 * And, in the owner's words: "Don't break the advertising terms. If ever in
 * question, play it safe." The CRM vendor's reseller terms (June 2026, read
 * 2026-12-12) forbid advertising a free CRM, a CRM price under $97, a free CRM
 * trial, or a lifetime deal that includes the CRM. So:
 *
 *   - Never write "free CRM", "free forever", "$0", or a CRM price under $97
 *     next to any of these constants. Price lives on /pricing (PRICING_HREF).
 *   - CRM_PLAN_NOTE is the ONLY CRM price sentence a marketing page may show
 *     next to a sign-up button, and it must be shown verbatim.
 *   - Never import a label from anywhere else. Two sources for one button is
 *     how the nav said "Get started", the banner "Start free" and the footer
 *     "Get your invite" on the same page.
 *
 * Plain data, no React: safe to import from server components, client
 * components, metadata and route handlers alike.
 */

/** Where every sign-up button goes. */
export const SIGNUP_HREF = '/signup'

/** The one sign-up button label. */
export const SIGNUP_CTA = 'Create your account'

/** Prices are shown only on the pricing page; link here instead of quoting one. */
export const PRICING_HREF = '/pricing'

/** What the free sign-up includes, and the one thing it does not. */
export const FREE_PLAN = {
  name: 'Free',
  includes: [
    'The 0nCore app inside the CRM you already use',
    'The AI command layer',
    '0n3 and 0nTask connected',
  ],
  excludes: 'Your own CRM account',
} as const

/** May sit next to a sign-up CTA. Never paraphrase it, never shorten it. */
export const CRM_PLAN_NOTE = 'Your own CRM account comes with Pro at $97/mo or higher.'

/**
 * The second button beside a sign-up CTA: the walkthrough, not a second sign-up.
 * It goes to the homepage's "how it works" steps (#how in app/page.tsx). It used
 * to point at /ghl-agency-dashboard, whose H1 is about the vendor's own
 * dashboard, so "See how it works" did not describe where it landed. That page
 * is linked by name instead ("Agency dashboard guide" / "Dashboard guide").
 */
export const SECONDARY_CTA = {
  label: 'See how it works',
  href: '/#how',
} as const

/** The primary CTA as a label + href pair, for components that take one object. */
export const PRIMARY_CTA = {
  label: SIGNUP_CTA,
  href: SIGNUP_HREF,
} as const

export type CtaKind = 'signup' | 'secondary'

/**
 * The label for a CTA kind. Use this rather than typing a string into a button,
 * so a future change to the offer is one edit here.
 */
export function ctaLabel(kind: CtaKind = 'signup'): string {
  return kind === 'secondary' ? SECONDARY_CTA.label : SIGNUP_CTA
}

/** The href for a CTA kind; the pair to ctaLabel(). */
export function ctaHref(kind: CtaKind = 'signup'): string {
  return kind === 'secondary' ? SECONDARY_CTA.href : SIGNUP_HREF
}
