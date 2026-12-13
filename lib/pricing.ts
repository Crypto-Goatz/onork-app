/**
 * 0nCore pricing tiers — single source of truth.
 *
 * Both the homepage pricing section and /pricing read from TIERS here, so the
 * two never drift. Stripe price IDs come from env; the four paid tiers map to:
 *
 *   STRIPE_PRICE_TIER_1 → Starter    ($47/mo)
 *   STRIPE_PRICE_TIER_2 → Pro        ($97/mo)
 *   STRIPE_PRICE_TIER_3 → Agency     ($297/mo)
 *   STRIPE_PRICE_TIER_4 → Enterprise ($497/mo — flat, "everything", no sales call)
 *
 * The displayed price MUST equal the real Stripe unit_amount for that env var.
 * If you change a price here, create a new Stripe price at the matching amount
 * and re-point the env var — Stripe prices are immutable.
 */

export type TierSlug = 'free' | 'starter' | 'pro' | 'agency' | 'enterprise'

export interface Tier {
  slug: TierSlug
  name: string
  price: string
  priceCents: number | null // null = free (no checkout)
  cadence: string
  tagline: string
  ctaLabel: string
  ctaHref: string
  highlight?: boolean
  features: string[]
  limits: { tag: string; value: string }[]
}

export const TIERS: Tier[] = [
  {
    slug: 'free',
    name: 'Free',
    price: '$0',
    priceCents: 0,
    cadence: 'forever',
    tagline: 'See it work in 60 seconds. No card.',
    ctaLabel: 'Start free',
    ctaHref: '/signup',
    features: [
      'Browse the full catalog — 1,640+ tools, 109 services',
      'Connect 1 service',
      '100 tool executions / month',
      'Jaxx AI in read-only mode',
      'Community support',
    ],
    limits: [
      { tag: 'Executions', value: '100/mo' },
      { tag: 'Services', value: '1' },
      { tag: 'Automations', value: '—' },
    ],
  },
  {
    slug: 'starter',
    name: 'Starter',
    price: '$47',
    priceCents: 4700,
    cadence: '/ month',
    tagline: 'For the solo operator ready to wire it up.',
    ctaLabel: 'Start with Starter',
    ctaHref: '/checkout?plan=starter',
    features: [
      'Everything in Free, plus —',
      'Unlimited connected services',
      '2,000 tool executions / month',
      '10 active automations',
      'Visual workflow builder',
      'Switches — save any run, replay anytime',
      'Jaxx executes your tools (not just read-only)',
      'Email support',
    ],
    limits: [
      { tag: 'Executions', value: '2,000/mo' },
      { tag: 'Services', value: 'Unlimited' },
      { tag: 'Automations', value: '10' },
    ],
  },
  {
    slug: 'pro',
    name: 'Pro',
    price: '$97',
    priceCents: 9700,
    cadence: '/ month',
    tagline: 'The full 0nCore stack. AI-built client apps are on Enterprise.',
    ctaLabel: 'Get Pro',
    ctaHref: '/checkout?plan=pro',
    highlight: true,
    features: [
      'Everything in Starter, plus —',
      '15,000 tool executions / month',
      'Unlimited automations',
      'Agentic Automation Generator — outcome → plan → run',
      'CRO9 conversion engine',
      'Course Builder + Lead Magnet Loop (included)',
      'CrewAI agent crews',
      'Commerce + Stripe checkout inside Jaxx chat',
      'Priority support',
    ],
    limits: [
      { tag: 'Executions', value: '15,000/mo' },
      { tag: 'Automations', value: 'Unlimited' },
      { tag: 'AI agents', value: 'Included' },
    ],
  },
  {
    slug: 'agency',
    name: 'Agency',
    price: '$297',
    priceCents: 29700,
    cadence: '/ month',
    tagline: 'Run 0nCore as your client-delivery layer.',
    ctaLabel: 'Go Agency',
    ctaHref: '/checkout?plan=agency',
    features: [
      'Everything in Pro, plus —',
      'Unlimited tool executions',
      'White-label dashboard — your brand on /dashboard',
      '10 sub-accounts with full client isolation',
      'SaaS Factory — spin up a SaaS per client in one shot',
      'Website Factory',
      'Bulk snapshot deploy across sub-accounts',
      'Client course management + revenue share',
      'Dedicated Slack channel + onboarding call',
    ],
    limits: [
      { tag: 'Executions', value: 'Unlimited' },
      { tag: 'Sub-accounts', value: '10' },
      { tag: 'White-label', value: 'Included' },
    ],
  },
  {
    slug: 'enterprise',
    name: 'Enterprise',
    price: '$497',
    priceCents: 49700,
    cadence: '/ month',
    tagline: 'Everything, unlimited — without the sales call.',
    ctaLabel: 'Get everything',
    ctaHref: '/checkout?plan=enterprise',
    features: [
      'Everything in Agency, plus —',
      // AI-BUILT CLIENT APPS ARE ENTERPRISE ONLY (Mike 2026-12-13). The check itself lives in 0n3 (client-apps.js): the CRM
      // SaaS subscription on this plan, joined on email. lib/client-apps.ts asks it; nothing here grants it.
      'AI-built client apps — describe an app, 0n3 builds it in your CRM (Enterprise only)',
      'App Factory',
      'Unlimited sub-accounts',
      'Custom MCP servers + private registry',
      'SSO / SAML',
      'Dedicated Supabase + Vercel option (single-tenant)',
      'Audit log export + SOC 2 path',
      '99.9% uptime SLA',
      'Named CSM + monthly architecture reviews',
      'Early access to every new capability',
    ],
    limits: [
      { tag: 'Sub-accounts', value: 'Unlimited' },
      { tag: 'SLA', value: '99.9%' },
      { tag: 'Support', value: 'Named CSM' },
    ],
  },
]

export const TIER_TO_PRICE_ENV: Record<TierSlug, string | null> = {
  free: null,
  starter: 'STRIPE_PRICE_TIER_1',
  pro: 'STRIPE_PRICE_TIER_2',
  agency: 'STRIPE_PRICE_TIER_3',
  enterprise: 'STRIPE_PRICE_TIER_4',
}

export function getTier(slug: TierSlug): Tier | undefined {
  return TIERS.find((t) => t.slug === slug)
}

export function getStripePriceId(slug: TierSlug): string | null {
  const envKey = TIER_TO_PRICE_ENV[slug]
  if (!envKey) return null
  return process.env[envKey] ?? null
}

/**
 * The ladder, in order. Index IS the rank — TIERS is already written
 * cheapest-first and the pricing page renders it in that order, so a second
 * hand-maintained ordering would be one more thing to keep in step.
 *
 * ENTERPRISE SITS ON TOP, WHICH IS THE RULE "enterprise includes every add-on".
 * It is not a special case in the gate; it falls out of being the highest rung,
 * so a new tier added above it would inherit the same behaviour without anyone
 * remembering to update a list of exceptions.
 */
export function tierRank(slug: TierSlug | null | undefined): number {
  if (!slug) return -1
  const i = TIERS.findIndex((t) => t.slug === slug)
  return i // -1 for an unrecognised slug, which never satisfies anything
}

/** Does `have` reach `need`? An unknown or absent tier never does. */
export function tierAtLeast(have: TierSlug | null | undefined, need: TierSlug): boolean {
  const h = tierRank(have)
  const n = tierRank(need)
  if (h < 0 || n < 0) return false
  return h >= n
}

/** Runtime guard for a tier slug read out of the database. */
export function isTierSlug(v: unknown): v is TierSlug {
  return typeof v === 'string' && TIERS.some((t) => t.slug === v)
}

/**
 * THE CHECKOUT (Mike 2026-12-03: "integrate a full checkout experience"). 0nCore is sold as the CRM's SaaS plans: paying
 * creates the customer's CRM account and installs 0n3 in it, which the older /api/billing/subscribe path never did. These
 * are the CRM's Stripe payment links for each plan (agency Stripe). Annual = 10 months (two free), as set in the CRM.
 * /checkout shows the plan; /api/billing/saas-start hands the buyer to the link with their email filled in; after paying,
 * /api/billing/saas-sync reads the plan back from the CRM (through 0n3) and records it in location_plans.
 */
export type BillingInterval = 'month' | 'year'
export const PAID_SLUGS: TierSlug[] = ['starter', 'pro', 'agency', 'enterprise']
export const TRIAL_DAYS = 7
export const SALE_LINKS: Record<Exclude<TierSlug, 'free'>, Record<BillingInterval, string>> = {
  starter: { month: 'https://buy.stripe.com/7sYfZg2FadWj3Cccpu2wU0G', year: 'https://buy.stripe.com/7sY3cugw0cSfc8IfBG2wU0I' },
  pro: { month: 'https://buy.stripe.com/bJedR8djOaK78WwfBG2wU0J', year: 'https://buy.stripe.com/fZufZg93y9G33CcgFK2wU0K' },
  agency: { month: 'https://buy.stripe.com/8x27sKdjO2dBa0A6162wU0L', year: 'https://buy.stripe.com/fZueVc4NibOb1u489e2wU0M' },
  enterprise: { month: 'https://buy.stripe.com/7sY00i7Zu19x4GgexC2wU0N', year: 'https://buy.stripe.com/3cIbJ0frW5pN2y80GM2wU0O' },
}
/** What the buyer pays per period, in cents. Annual is ten months. */
export function periodCents(slug: TierSlug, interval: BillingInterval): number | null {
  const t = getTier(slug)
  if (!t || t.priceCents == null || t.priceCents === 0) return null
  return interval === 'year' ? t.priceCents * 10 : t.priceCents
}
export function isPaidSlug(v: unknown): v is Exclude<TierSlug, 'free'> {
  return typeof v === 'string' && (PAID_SLUGS as string[]).includes(v)
}
