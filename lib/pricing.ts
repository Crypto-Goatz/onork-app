/**
 * 0nCore pricing tiers — single source of truth for 0ncore.com.
 *
 * THE ONE LADDER (owner ruling 2026-12-12), the same on 0n3.app (0n3 billing.js LADDER, /api/launch/plans):
 *
 *   Free        $0     the 0n3 app, its AI and 0nTask, on a CRM the person already has. NO CRM account.
 *   Pro         $97    the person's own CRM account with 0n3 in it; 2,500 actions a month
 *   Agency      $297   10,000 actions a month, 0nTask team seats                ($2,970/yr)
 *   Enterprise  $497   25,000 actions a month, AI-built client apps (Enterprise only) ($4,970/yr)
 *
 * The action allowances are the limits 0n3's gates enforce for each plan (0n3 billing.js LIMITS), so the numbers printed
 * here are the ones a customer actually meets. Feature lines are 0n3's priceList(), word for word.
 *
 * Starter ($47) is OFF SALE (`onSale: false`): it stays in TIERS only so tierRank and existing location_plans rows keep
 * their meaning. Nothing public lists it, links it or sells it; use PUBLIC_TIERS / PAID_SLUGS for anything a visitor sees.
 * Pro has no yearly price on sale (yearlyOnSale): ten months of Pro would work out under $97 a month.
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
  /** false = kept for rank and old rows only; never shown, linked or sold */
  onSale?: boolean
  /** actions a month included (the 0n3 gate enforces this number) */
  actions: number
  features: string[]
  limits: { tag: string; value: string }[]
}

const CRM_LINES = ['Your own CRM account, with 0n3 already installed', 'Every CRM feature (all but Labs)']
const SHARED = ['Any number of connected apps']
const PAID_TAIL = [
  'Desk Agent: your AI runs jobs on your computer and in your Chrome',
]
const APP_TAIL = ['Share your apps: anyone with the link can run them', 'White-label apps and pages (no 0n3 badge)', 'Sign in with 0n3 everywhere']

export const TIERS: Tier[] = [
  {
    slug: 'free',
    name: 'Free',
    price: '$0',
    priceCents: 0,
    cadence: '/ month', // never "forever" (lib/offer.ts): Free is the app, not a CRM
    tagline: 'The 0n3 app, its AI and 0nTask, on a CRM you already have. No CRM account included.',
    ctaLabel: 'Start free',
    ctaHref: '/signup',
    actions: 100,
    features: [
      'The 0n3 app, its AI and 0nTask',
      'Connect the CRM you already have',
      '100 actions a month included',
      '5 connected apps',
      '3 automated jobs',
      '1 workspace',
      'Apps run for you only',
      'Sign in with 0n3 everywhere',
      'Does not include a CRM account.',
    ],
    limits: [
      { tag: 'Actions', value: '100/mo' },
      { tag: 'CRM account', value: 'Bring your own' },
      { tag: 'Connected apps', value: '5' },
    ],
  },
  {
    slug: 'starter',
    name: 'Starter',
    price: '$47',
    priceCents: 4700,
    cadence: '/ month',
    tagline: 'No longer sold.',
    ctaLabel: 'See plans',
    ctaHref: '/pricing',
    onSale: false,
    actions: 0,
    features: [],
    limits: [],
  },
  {
    slug: 'pro',
    name: 'Pro',
    price: '$97',
    priceCents: 9700,
    cadence: '/ month',
    tagline: 'Your own CRM account, with 0n3 already in it.',
    ctaLabel: 'Get Pro',
    ctaHref: '/checkout?plan=pro',
    highlight: true,
    actions: 2500,
    features: [
      ...CRM_LINES,
      '2,500 actions a month included',
      ...SHARED,
      '100 automated jobs',
      '10 workspaces',
      '5 custom domains',
      ...PAID_TAIL,
      '5 developer apps (Sign in with 0n3)',
      ...APP_TAIL,
    ],
    limits: [
      { tag: 'Actions', value: '2,500/mo' },
      { tag: 'CRM account', value: 'Included' },
      { tag: 'Custom domains', value: '5' },
    ],
  },
  {
    slug: 'agency',
    name: 'Agency',
    price: '$297',
    priceCents: 29700,
    cadence: '/ month',
    tagline: 'More room to run: 10,000 actions a month and 0nTask team seats.',
    ctaLabel: 'Go Agency',
    ctaHref: '/checkout?plan=agency',
    actions: 10000,
    features: [
      ...CRM_LINES,
      '10,000 actions a month included',
      ...SHARED,
      '250 automated jobs',
      '15 workspaces',
      '10 custom domains',
      ...PAID_TAIL,
      '0nTask Command with 3 team seats',
      '10 developer apps (Sign in with 0n3)',
      ...APP_TAIL,
    ],
    limits: [
      { tag: 'Actions', value: '10,000/mo' },
      { tag: 'CRM account', value: 'Included' },
      { tag: '0nTask seats', value: '3' },
    ],
  },
  {
    slug: 'enterprise',
    name: 'Enterprise',
    price: '$497',
    priceCents: 49700,
    cadence: '/ month',
    tagline: 'The top plan: 25,000 actions a month and AI-built client apps.',
    ctaLabel: 'Get Enterprise',
    ctaHref: '/checkout?plan=enterprise',
    actions: 25000,
    features: [
      ...CRM_LINES,
      '25,000 actions a month included',
      ...SHARED,
      'Any number of automated jobs',
      'Any number of workspaces',
      '25 custom domains',
      ...PAID_TAIL,
      '0nTask Command with 3 team seats',
      '25 developer apps (Sign in with 0n3)',
      ...APP_TAIL,
      // AI-BUILT CLIENT APPS ARE ENTERPRISE ONLY (Mike 2026-12-13). The check itself lives in 0n3 (client-apps.js): the CRM
      // SaaS subscription on this plan, joined on email. lib/client-apps.ts asks it; nothing here grants it.
      'AI-built client apps: describe an app and 0n3 builds it in your CRM (Enterprise only)',
    ],
    limits: [
      { tag: 'Actions', value: '25,000/mo' },
      { tag: 'Client apps', value: 'Included' },
      { tag: '0nTask seats', value: '3' },
    ],
  },
]

/** What a visitor sees: the ladder, in order, without anything off sale. */
export const PUBLIC_TIERS: Tier[] = TIERS.filter((t) => t.onSale !== false)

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
/** The plans on sale, cheapest first. Starter ($47) is not one of them. */
export const PAID_SLUGS: TierSlug[] = ['pro', 'agency', 'enterprise']
export const TRIAL_DAYS = 7
export const SALE_LINKS: Record<Exclude<TierSlug, 'free'>, Record<BillingInterval, string>> = {
  starter: { month: 'https://buy.stripe.com/7sYfZg2FadWj3Cccpu2wU0G', year: 'https://buy.stripe.com/7sY3cugw0cSfc8IfBG2wU0I' },
  pro: { month: 'https://buy.stripe.com/bJedR8djOaK78WwfBG2wU0J', year: 'https://buy.stripe.com/fZufZg93y9G33CcgFK2wU0K' },
  agency: { month: 'https://buy.stripe.com/8x27sKdjO2dBa0A6162wU0L', year: 'https://buy.stripe.com/fZueVc4NibOb1u489e2wU0M' },
  enterprise: { month: 'https://buy.stripe.com/7sY00i7Zu19x4GgexC2wU0N', year: 'https://buy.stripe.com/3cIbJ0frW5pN2y80GM2wU0O' },
}
/**
 * Is a yearly price on sale for this plan? Only when ten months still works out at $97 a month or more, the same rule as
 * 0n3 launch.js yearlyOnSale, so the two sites offer the same yearly prices: Agency $2,970 and Enterprise $4,970; Pro is
 * monthly only.
 */
export function yearlyOnSale(slug: TierSlug): boolean {
  const t = getTier(slug)
  if (!t || !t.priceCents || t.onSale === false) return false
  return (t.priceCents * 10) / 12 >= 9700
}
/** The interval actually sold: a yearly request for a plan with no yearly price on sale is the monthly price. */
export function soldInterval(slug: TierSlug, interval: BillingInterval): BillingInterval {
  return interval === 'year' && yearlyOnSale(slug) ? 'year' : 'month'
}
/** What the buyer pays per period, in cents. Annual is ten months, where a yearly price is on sale. */
export function periodCents(slug: TierSlug, interval: BillingInterval): number | null {
  const t = getTier(slug)
  if (!t || t.priceCents == null || t.priceCents === 0) return null
  return soldInterval(slug, interval) === 'year' ? t.priceCents * 10 : t.priceCents
}
export function isPaidSlug(v: unknown): v is Exclude<TierSlug, 'free'> {
  return typeof v === 'string' && (PAID_SLUGS as string[]).includes(v)
}
