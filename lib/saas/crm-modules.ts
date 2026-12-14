/**
 * PICK-YOUR-MODULES CRM PLAN (Mike 2026-12-12: "a dynamic CRM plan SaaS … match all of the settings … they will select
 * them individually with the service they need … very inexpensive per module … literally the CRM backend").
 *
 * ONE LIST, EVERY CRM PRODUCT. The agency's SaaS plans switch 35 CRM products on or off per account. Every one of the
 * 35 appears below exactly once, inside the module that sells it, so "what can a customer pick" and "what the CRM can
 * switch" cannot drift apart: crm-modules.test.mjs fails the build if a product is missing, doubled, or invented.
 *
 * WHY MODULES AND NOT 35 CHECKBOXES. Some products only work together. Missed-call text back without two-way texting
 * sends nothing; email marketing without templates has nothing to send. Selling each flag alone would ship features
 * that half work, so a module is the smallest thing that works on its own, and `requires` says what it leans on.
 *
 * PRICES ARE DEFAULTS, NOT RULES (Critical Rule #1). `loadModulePrices()` reads the `crm_module_prices` table (one row
 * per module, cents a month) and only falls back to these numbers. Changing a price is a row edit, never a deploy.
 *
 * WHAT A MODULE COSTS US. The agency CRM plan is a flat monthly fee with unlimited accounts, so switching a product on
 * for one more account costs nothing extra. What does cost money is USE (texts, emails, calls, AI), and the CRM
 * charges that to the account's own wallet, rebilled at the agency's markup. `usageBilled` marks those modules so the
 * page can say so plainly. Stripe's fee is per invoice, not per module: one subscription carries every module.
 */

export type ModuleCategory = 'Base' | 'Conversations' | 'Marketing' | 'Sales' | 'Sites' | 'Automation' | 'Payments' | 'Content' | 'Growth' | 'AI'

/** The 35 products the CRM's SaaS plans switch per account. Read from the agency's plans on 2026-12-12. */
export const CRM_PRODUCTS = [
  '2-way-text-messaging', 'affiliate-manager', 'all-reports', 'blogs', 'calendar', 'campaigns', 'certificates',
  'communities', 'crm', 'email-marketing', 'facebook-messenger', 'form-builder', 'funnels', 'gmb-call-tracking',
  'gmb-messaging', 'gokollab', 'html-builder', 'invoice', 'launchpad', 'membership', 'missed-call-text-back',
  'opportunities', 'proposals-estimates', 'qr-codes', 'quizzes', 'reputation-management', 'sms-email-templates',
  'social-planner', 'survey-builder', 'text-to-pay', 'trigger-links', 'triggers', 'web-chat', 'websites', 'workflow',
] as const
export type CrmProduct = (typeof CRM_PRODUCTS)[number]

export interface CrmModule {
  key: string
  name: string
  /** One line, benefit first (SXO). */
  blurb: string
  /** Lucide icon name (design system: Lucide only), drawn on a 0nCore green tile. */
  icon: string
  category: ModuleCategory
  /** Default price in cents a month. A row in crm_module_prices overrides it. */
  priceCents: number
  /** The CRM products this module switches on. */
  products: CrmProduct[]
  /** Other modules this one needs to work. Picking it adds them; dropping them drops it. */
  requires?: string[]
  /** Always on, cannot be removed: the account is empty without it. */
  base?: boolean
  /** Sends texts, emails, calls or AI: that use is charged to the account's wallet on top of the module. */
  usageBilled?: boolean
  /**
   * How the CRM enforces it. 'products' = switched per account through the account's product list.
   * 'ceiling_plan' = the CRM has no per-account switch for it; the account moves between two SaaS plans instead.
   */
  enforcedBy: 'products' | 'ceiling_plan'
}

export const CRM_MODULES: CrmModule[] = [
  { key: 'core', icon: 'LayoutGrid', name: 'Core CRM', blurb: 'Contacts, calendar, reports and the setup guide every account starts with.', category: 'Base', priceCents: 900, products: ['crm', 'calendar', 'launchpad', 'all-reports'], base: true, enforcedBy: 'products' },

  { key: 'texting', icon: 'MessageSquareText', name: 'Two-way texting', blurb: 'Text customers from the CRM and keep every reply in one thread, with saved templates.', category: 'Conversations', priceCents: 700, products: ['2-way-text-messaging', 'sms-email-templates'], usageBilled: true, enforcedBy: 'products' },
  { key: 'missed-call', icon: 'PhoneMissed', name: 'Missed-call text back', blurb: 'Texts a caller back the moment a call is missed, so the lead stays yours.', category: 'Conversations', priceCents: 300, products: ['missed-call-text-back'], requires: ['texting'], usageBilled: true, enforcedBy: 'products' },
  { key: 'web-chat', icon: 'MessagesSquare', name: 'Website chat', blurb: 'A chat bubble on your site that lands in the same inbox.', category: 'Conversations', priceCents: 300, products: ['web-chat'], enforcedBy: 'products' },
  { key: 'social-inbox', icon: 'AtSign', name: 'Facebook and Instagram inbox', blurb: 'Answer Messenger and Instagram messages without leaving the CRM.', category: 'Conversations', priceCents: 300, products: ['facebook-messenger'], enforcedBy: 'products' },
  { key: 'google-business', icon: 'MapPin', name: 'Google Business messages and calls', blurb: 'Reply to Google Business Profile chats and track the calls it sends you.', category: 'Conversations', priceCents: 400, products: ['gmb-messaging', 'gmb-call-tracking'], usageBilled: true, enforcedBy: 'products' },

  { key: 'email-marketing', icon: 'Mail', name: 'Email marketing', blurb: 'Newsletters, campaigns and drip sequences with open and click stats.', category: 'Marketing', priceCents: 700, products: ['email-marketing', 'campaigns', 'sms-email-templates'], usageBilled: true, enforcedBy: 'products' },
  { key: 'social-planner', icon: 'CalendarClock', name: 'Social planner', blurb: 'Schedule posts to every social account from one calendar.', category: 'Marketing', priceCents: 500, products: ['social-planner'], enforcedBy: 'products' },
  { key: 'reputation', icon: 'Star', name: 'Reviews and reputation', blurb: 'Ask happy customers for reviews and answer every review in one place.', category: 'Marketing', priceCents: 500, products: ['reputation-management'], usageBilled: true, enforcedBy: 'products' },
  { key: 'links-qr', icon: 'QrCode', name: 'Trigger links and QR codes', blurb: 'Trackable links and QR codes that tag whoever uses them.', category: 'Marketing', priceCents: 200, products: ['trigger-links', 'qr-codes'], enforcedBy: 'products' },

  { key: 'pipelines', icon: 'SquareKanban', name: 'Sales pipelines', blurb: 'Drag deals through your stages and see what is about to close.', category: 'Sales', priceCents: 500, products: ['opportunities'], enforcedBy: 'products' },
  { key: 'forms', icon: 'ClipboardList', name: 'Forms, surveys and quizzes', blurb: 'Capture leads with forms, surveys and quizzes that write straight to contacts.', category: 'Sales', priceCents: 400, products: ['form-builder', 'survey-builder', 'quizzes'], enforcedBy: 'products' },
  { key: 'payments', icon: 'Receipt', name: 'Invoices, estimates and text-to-pay', blurb: 'Send invoices and estimates, and get paid from a text message.', category: 'Payments', priceCents: 600, products: ['invoice', 'proposals-estimates', 'text-to-pay'], enforcedBy: 'products' },

  { key: 'sites', icon: 'Globe', name: 'Websites and funnels', blurb: 'Build websites, landing pages and funnels with the drag-and-drop builder.', category: 'Sites', priceCents: 900, products: ['websites', 'funnels', 'html-builder'], enforcedBy: 'products' },
  { key: 'blogs', icon: 'Newspaper', name: 'Blog', blurb: 'Publish blog posts on your CRM-built site.', category: 'Sites', priceCents: 300, products: ['blogs'], requires: ['sites'], enforcedBy: 'products' },

  { key: 'automation', icon: 'Workflow', name: 'Workflows and automation', blurb: 'Follow up, tag, assign and remind automatically with the workflow builder.', category: 'Automation', priceCents: 900, products: ['workflow', 'triggers'], usageBilled: true, enforcedBy: 'products' },

  { key: 'courses', icon: 'GraduationCap', name: 'Courses and memberships', blurb: 'Sell courses and members-only areas, with certificates on completion.', category: 'Content', priceCents: 700, products: ['membership', 'certificates'], enforcedBy: 'products' },
  { key: 'communities', icon: 'Users', name: 'Communities', blurb: 'A private community space for your customers or members.', category: 'Content', priceCents: 500, products: ['communities'], enforcedBy: 'products' },

  { key: 'affiliates', icon: 'Handshake', name: 'Affiliate manager', blurb: 'Pay partners a commission for the customers they send you.', category: 'Growth', priceCents: 500, products: ['affiliate-manager'], enforcedBy: 'products' },
  { key: 'influencers', icon: 'Megaphone', name: 'Influencer collaborations', blurb: 'Find and work with creators from inside the CRM.', category: 'Growth', priceCents: 300, products: ['gokollab'], enforcedBy: 'products' },

  { key: 'ai', icon: 'Bot', name: 'AI tools', blurb: 'Voice AI, Conversation AI, Agent Studio and Content AI working inside your CRM.', category: 'AI', priceCents: 1500, products: [], usageBilled: true, enforcedBy: 'ceiling_plan' },
]


/**
 * WHAT MODULES NEVER ADD UP TO (Mike 2026-12-12: "selecting everything puts it below the second and third tier").
 * In the CRM, Pro, Agency and Enterprise carry identical permissions, so what makes a tier worth more is not CRM
 * products: it is runs, sub-clients, AI and the plan features below. Modules therefore get:
 *   - the Free run allowance, never a tier's (more runs = a tier);
 *   - a ceiling SaaS plan WITHOUT the tier-only features (client portal and the rest of this list);
 *   - a cap: a pick that reaches the Pro price is offered Pro instead, and the server refuses to sell it as modules.
 */
export const MODULE_RUNS_PER_MONTH = 100

/** Plan features (not products) kept for the tiers. Read from the agency's Pro/Agency/Enterprise plans on 2026-12-12. */
export const TIER_ONLY_FEATURES = [
  'client-portal', 'custom-objects', 'custom-reports', 'private-integrations', 'documents-contracts',
  'webinars', 'stores', 'loyalty', 'meeting-room', 'video-testimonials', 'mobile-app',
] as const

/** AI plan features: on only in the AI ceiling plan, which the AI tools module moves an account onto. */
export const AI_FEATURES = ['ai-studio', 'agent-studio', 'voice-ai', 'conversation-ai', 'content-ai', 'funnels-ai', 'reviews-ai', 'ask-ai'] as const

/** The Pro tier a pick is compared against. Price and link come from lib/pricing.ts so there is one Pro price. */
export interface TierOffer { slug: string; name: string; priceCents: number; href: string; runs: number }

/** True when the pick costs as much as the tier or more: the page offers the tier and the server will not sell the pick. */
export const reachesTier = (monthlyCents: number, tier: Pick<TierOffer, 'priceCents'>) => monthlyCents >= tier.priceCents

export const MODULES_BY_KEY = new Map(CRM_MODULES.map((m) => [m.key, m]))
export const BASE_KEYS = CRM_MODULES.filter((m) => m.base).map((m) => m.key)

/** Price overrides from the crm_module_prices table, already validated. Unknown keys and bad numbers are dropped, never guessed at. */
export function applyPriceOverrides(raw: unknown): Map<string, number> {
  const prices = new Map(CRM_MODULES.map((m) => [m.key, m.priceCents]))
  let o: unknown = raw
  if (typeof o === 'string') { try { o = JSON.parse(o) } catch { o = null } }
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      const n = Math.round(Number(v))
      if (MODULES_BY_KEY.has(k) && Number.isFinite(n) && n >= 0 && n <= 100_000) prices.set(k, n)
    }
  }
  return prices
}

/**
 * Close a selection over its requirements and the base, drop anything invented, and order it like the catalogue so
 * two identical picks always produce identical output (and an identical Stripe diff).
 */
export function normalizeSelection(keys: readonly string[]): string[] {
  const want = new Set<string>(BASE_KEYS)
  const stack = [...keys]
  while (stack.length) {
    const k = String(stack.pop())
    const m = MODULES_BY_KEY.get(k)
    if (!m || want.has(k)) continue
    want.add(k)
    for (const r of m.requires ?? []) stack.push(r)
  }
  return CRM_MODULES.filter((m) => want.has(m.key)).map((m) => m.key)
}

/** Which modules fall away when one is dropped (anything that requires it, transitively). */
export function dependentsOf(key: string, selected: readonly string[]): string[] {
  const out = new Set<string>()
  let grew = true
  while (grew) {
    grew = false
    for (const k of selected) {
      const m = MODULES_BY_KEY.get(k)
      if (!m || out.has(k)) continue
      if ((m.requires ?? []).some((r) => r === key || out.has(r))) { out.add(k); grew = true }
    }
  }
  return [...out]
}

/** Remove a module and everything that needs it; the base never leaves. */
export function withoutModule(key: string, selected: readonly string[]): string[] {
  if (BASE_KEYS.includes(key)) return normalizeSelection(selected)
  const drop = new Set([key, ...dependentsOf(key, selected)])
  return normalizeSelection(selected.filter((k) => !drop.has(k)))
}

/** The exact product list the CRM should hold for a selection, in canonical order. */
export function productsFor(keys: readonly string[]): CrmProduct[] {
  const set = new Set<CrmProduct>()
  for (const k of normalizeSelection(keys)) for (const p of MODULES_BY_KEY.get(k)!.products) set.add(p)
  return CRM_PRODUCTS.filter((p) => set.has(p))
}

/** Best reading of which modules an account has, from the products the CRM reports. A module counts only when all of its products are on. */
export function modulesFromProducts(products: readonly string[]): string[] {
  const have = new Set(products)
  return normalizeSelection(CRM_MODULES.filter((m) => m.enforcedBy === 'products' && m.products.length && m.products.every((p) => have.has(p))).map((m) => m.key))
}

export interface PricedSelection {
  modules: { key: string; name: string; priceCents: number }[]
  monthlyCents: number
  products: CrmProduct[]
}

export function priceSelection(keys: readonly string[], prices: Map<string, number> = applyPriceOverrides(null)): PricedSelection {
  const sel = normalizeSelection(keys)
  const modules = sel.map((k) => ({ key: k, name: MODULES_BY_KEY.get(k)!.name, priceCents: prices.get(k) ?? MODULES_BY_KEY.get(k)!.priceCents }))
  return { modules, monthlyCents: modules.reduce((s, m) => s + m.priceCents, 0), products: productsFor(sel) }
}

export interface SelectionDiff {
  adding: string[]
  removing: string[]
  /** Products the CRM will hide when this is applied: the part that can hide a customer's existing work. */
  productsOff: CrmProduct[]
  productsOn: CrmProduct[]
}

export function diffSelection(from: readonly string[], to: readonly string[]): SelectionDiff {
  const a = normalizeSelection(from); const b = normalizeSelection(to)
  const pa = new Set(productsFor(a)); const pb = new Set(productsFor(b))
  return {
    adding: b.filter((k) => !a.includes(k)),
    removing: a.filter((k) => !b.includes(k)),
    productsOn: CRM_PRODUCTS.filter((p) => pb.has(p) && !pa.has(p)),
    productsOff: CRM_PRODUCTS.filter((p) => pa.has(p) && !pb.has(p)),
  }
}

/** Stripe lookup key for one module at one price. A price change makes a new key, so old subscribers keep their price. */
export const lookupKeyFor = (key: string, cents: number) => `0ncore_module_${key.replace(/-/g, '_')}_v${cents}`
