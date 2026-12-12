import Stripe from 'stripe'
import { createServiceClient } from '@/lib/connect/service-client'
import { getValidAgencyToken } from '@/lib/crm/agency-token'
import { vipDiscounts, isVipEmail } from '@/lib/billing/vip'
import { AGENCY_BILLING } from '@/lib/agency-billing'
import { getTier } from '@/lib/pricing'
import {
  CRM_MODULES, CRM_PRODUCTS, MODULES_BY_KEY, applyPriceOverrides, diffSelection, lookupKeyFor, modulesFromProducts,
  normalizeSelection, priceSelection, productsFor, reachesTier, MODULE_RUNS_PER_MONTH,
  type CrmProduct, type PricedSelection, type SelectionDiff, type TierOffer,
} from './crm-modules'

/**
 * The server half of the pick-your-modules plan: prices from settings, what an account has now, Stripe, and the CRM's
 * product switches. Read crm-modules.ts first; this file only moves its answers into the two systems that hold money
 * and access.
 *
 * NOTHING HERE WRITES UNTIL CRM_MODULES_LIVE=1. Without it every apply answers with exactly what it WOULD do (the
 * Stripe lines, the products switched on and off) and touches neither Stripe nor the CRM. That is how the page runs on
 * a preview deployment, and how it stays harmless until the owner turns it on.
 *
 * ORDER OF WRITES: Stripe first, then the CRM. A customer who was charged but whose products did not switch is fixed by
 * a retry; a customer who got products without a charge is lost revenue nobody notices. The CRM write is read back, and
 * any product the CRM refused to hold is reported rather than assumed.
 */

const CRM_API = 'https://services.leadconnectorhq.com'
const APP = '0ncore_modules'

export const isLive = () => process.env.CRM_MODULES_LIVE === '1'

function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error('STRIPE_SECRET_KEY is not set on this server.')
  return new Stripe(key, { apiVersion: '2024-06-20' as any })
}

// ── Prices ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function loadModulePrices(): Promise<Map<string, number>> {
  const db = createServiceClient()
  if (!db) return applyPriceOverrides(null)
  try {
    const { data } = await db.from('crm_module_prices').select('module_key, price_cents')
    return applyPriceOverrides(Object.fromEntries((data ?? []).map((r: { module_key: string; price_cents: number }) => [r.module_key, r.price_cents])))
  } catch {
    return applyPriceOverrides(null)
  }
}

export function catalogueFor(prices: Map<string, number>) {
  return CRM_MODULES.map((m) => ({
    key: m.key, name: m.name, blurb: m.blurb, category: m.category, priceCents: prices.get(m.key) ?? m.priceCents,
    requires: m.requires ?? [], base: !!m.base, usageBilled: !!m.usageBilled, enforcedBy: m.enforcedBy, products: m.products,
  }))
}

/**
 * The tier a big pick is offered instead. Price and checkout link come from lib/pricing.ts (one Pro price everywhere);
 * the run allowance is Mike's Pro profile (2026-12-12: "pro will be 97 / 5000").
 */
export function proOffer(): TierOffer {
  const t = getTier('pro')
  return { slug: 'pro', name: t?.name ?? 'Pro', priceCents: t?.priceCents ?? 9700, href: t?.ctaHref ?? '/checkout?plan=pro', runs: 5000 }
}

export const moduleRuns = () => MODULE_RUNS_PER_MONTH

// ── What the account has ──────────────────────────────────────────────────────────────────────────────────────────────
export interface LocationRecord {
  location_id: string
  company_id: string | null
  modules: string[]
  stripe_customer_id: string | null
  stripe_subscription_id: string | null
  status: string | null
}

async function readRecord(locationId: string): Promise<LocationRecord | null> {
  const db = createServiceClient(); if (!db) return null
  try {
    const { data } = await db.from('location_modules').select('*').eq('location_id', locationId).maybeSingle()
    return (data as LocationRecord) ?? null
  } catch { return null }
}

async function writeRecord(row: Partial<LocationRecord> & { location_id: string }, by: string) {
  const db = createServiceClient(); if (!db) return
  await db.from('location_modules').upsert({ ...row, updated_by: by, updated_at: new Date().toISOString() }, { onConflict: 'location_id' })
}

async function agencyHeaders(companyId: string) {
  const { token, error } = await getValidAgencyToken(companyId)
  if (!token) throw new Error(error || 'No agency connection for this account.')
  return { Authorization: `Bearer ${token}`, Version: '2021-07-28', Accept: 'application/json', 'Content-Type': 'application/json' }
}

/** The products the CRM has switched on for this account right now. Read with the AGENCY token (locations/write lives there). */
export async function readCrmProducts(locationId: string, companyId: string): Promise<{ products: CrmProduct[]; error?: string }> {
  try {
    const r = await fetch(`${CRM_API}/locations/${locationId}/permissions`, { headers: await agencyHeaders(companyId), cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    const d: any = await r.json().catch(() => ({}))
    if (!r.ok) return { products: [], error: `The CRM answered ${r.status}: ${d?.message || 'could not read this account'}` }
    const list: string[] = Array.isArray(d?.permissions) ? d.permissions : []
    return { products: CRM_PRODUCTS.filter((p) => list.includes(p)) }
  } catch (e) {
    return { products: [], error: (e as Error).message }
  }
}

/** The account's current modules: the saved record when there is one, otherwise read back from the CRM's products. */
export async function currentModules(locationId: string, companyId: string) {
  const rec = await readRecord(locationId)
  if (rec?.modules?.length) return { modules: normalizeSelection(rec.modules), source: 'record' as const, record: rec }
  const { products, error } = await readCrmProducts(locationId, companyId)
  if (error) return { modules: normalizeSelection([]), source: 'unknown' as const, record: rec, error }
  return { modules: modulesFromProducts(products), source: 'crm' as const, record: rec, products }
}

/** Switch the account's products to exactly this set (a REPLACE), then read it back. */
async function writeCrmProducts(locationId: string, companyId: string, products: CrmProduct[]) {
  const r = await fetch(`${CRM_API}/locations/${locationId}/permissions`, { method: 'PUT', headers: await agencyHeaders(companyId), body: JSON.stringify({ permissions: products, locationId }), signal: AbortSignal.timeout(15_000) })
  if (!r.ok) { const d: any = await r.json().catch(() => ({})); throw new Error(`The CRM refused the product change (${r.status}): ${d?.message || 'no reason given'}`) }
  const back = await readCrmProducts(locationId, companyId)
  const refused = back.error ? [] : products.filter((p) => !back.products.includes(p))
  return { applied: back.products, refused, readBackError: back.error }
}

// ── Stripe ────────────────────────────────────────────────────────────────────────────────────────────────────────────
async function priceIdFor(s: Stripe, key: string, cents: number): Promise<string> {
  const lk = lookupKeyFor(key, cents)
  const found = await s.prices.list({ lookup_keys: [lk], active: true, limit: 1 })
  if (found.data[0]) return found.data[0].id
  const m = MODULES_BY_KEY.get(key)!
  const product = await s.products.create({ name: `0nCore module: ${m.name}`, description: m.blurb, metadata: { app: APP, module: key } })
  const price = await s.prices.create({ product: product.id, currency: 'usd', unit_amount: cents, recurring: { interval: 'month' }, lookup_key: lk, metadata: { app: APP, module: key } })
  return price.id
}

async function liveSubscription(s: Stripe, locationId: string): Promise<Stripe.Subscription | null> {
  const r = await s.subscriptions.search({ query: `metadata['app']:'${APP}' AND metadata['location_id']:'${locationId}'`, limit: 10, expand: ['data.items.data.price'] })
  return r.data.find((x) => ['active', 'trialing', 'past_due'].includes(x.status)) ?? null
}

const moduleOfItem = (i: Stripe.SubscriptionItem) => (i.price?.metadata?.module as string | undefined) ?? null

export interface Who { locationId: string; companyId: string; email?: string | null; userId: string }

export interface ChangePlan {
  dryRun: boolean
  current: string[]
  next: string[]
  diff: SelectionDiff
  before: PricedSelection
  after: PricedSelection
  /** Modules the CRM cannot switch per account (they move between two SaaS plans instead). */
  manual: string[]
  /** Runs a month a module plan includes, whatever is picked. */
  runsIncluded: number
  /** The tier offered once the pick costs as much; when `reachesTier`, the pick cannot be bought as modules. */
  tier: TierOffer
  reachesTier: boolean
}

export async function planChange(who: Who, wanted: string[]): Promise<ChangePlan & { readError?: string }> {
  const prices = await loadModulePrices()
  const cur = await currentModules(who.locationId, who.companyId)
  const next = normalizeSelection(wanted)
  return {
    dryRun: !isLive(), current: cur.modules, next, diff: diffSelection(cur.modules, next),
    before: priceSelection(cur.modules, prices), after: priceSelection(next, prices),
    manual: next.filter((k) => MODULES_BY_KEY.get(k)?.enforcedBy === 'ceiling_plan'),
    runsIncluded: MODULE_RUNS_PER_MONTH, tier: proOffer(), reachesTier: reachesTier(priceSelection(next, prices).monthlyCents, proOffer()),
    ...(cur.error ? { readError: cur.error } : {}),
  }
}

export type ApplyResult =
  | ({ ok: true; mode: 'dry_run' } & ChangePlan)
  | ({ ok: true; mode: 'checkout'; url: string } & ChangePlan)
  | ({ ok: true; mode: 'updated'; refused: CrmProduct[]; readBackError?: string } & ChangePlan)
  | { ok: false; error: string; status: number }

/**
 * Apply a pick. First purchase → a Stripe Checkout page (the products switch on when it completes, in confirm()).
 * An existing subscription → its lines are added and removed in place, prorated by Stripe, then the CRM follows.
 */
export async function applyChange(who: Who, wanted: string[], opts: { confirmRemovals?: boolean; returnUrl: string }): Promise<ApplyResult> {
  const plan = await planChange(who, wanted)
  if (plan.reachesTier) {
    const t = plan.tier
    return { ok: false, status: 409, error: `This comes to $${(plan.after.monthlyCents / 100).toFixed(0)} a month. ${t.name} is $${(t.priceCents / 100).toFixed(0)} a month and includes all of it, plus ${t.runs.toLocaleString('en-US')} runs, so pick ${t.name} instead.` }
  }
  if (plan.diff.productsOff.length && !opts.confirmRemovals) {
    return { ok: false, status: 409, error: 'This change switches off parts of the CRM this account uses. Confirm the removals to go ahead.' }
  }
  if (!isLive()) return { ok: true, mode: 'dry_run', ...plan }

  const s = stripe()
  const prices = await loadModulePrices()
  const sub = await liveSubscription(s, who.locationId)
  const meta = { app: APP, location_id: who.locationId, company_id: who.companyId, modules: plan.next.join(',') }

  if (!sub) {
    const items = await Promise.all(plan.next.map(async (k) => ({ price: await priceIdFor(s, k, prices.get(k)!), quantity: 1 })))
    const vip = isVipEmail(who.email) || (AGENCY_BILLING.freeForeverCompanyIds as readonly string[]).includes(who.companyId)
    const discounts = await vipDiscounts(s, vip)
    const session = await s.checkout.sessions.create({
      mode: 'subscription', line_items: items, client_reference_id: who.locationId,
      ...(who.email ? { customer_email: who.email } : {}),
      ...(discounts ? { discounts } : { allow_promotion_codes: true }),
      metadata: meta, subscription_data: { metadata: meta },
      success_url: `${opts.returnUrl}?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${opts.returnUrl}?canceled=1`,
    })
    return { ok: true, mode: 'checkout', url: session.url!, ...plan }
  }

  const have = new Map<string, Stripe.SubscriptionItem>()
  for (const i of sub.items.data) { const k = moduleOfItem(i); if (k) have.set(k, i) }
  const items: Stripe.SubscriptionUpdateParams.Item[] = []
  for (const [k, i] of have) if (!plan.next.includes(k)) items.push({ id: i.id, deleted: true })
  for (const k of plan.next) if (!have.has(k)) items.push({ price: await priceIdFor(s, k, prices.get(k)!), quantity: 1 })
  if (items.length) await s.subscriptions.update(sub.id, { items, proration_behavior: 'create_prorations', metadata: meta })

  const w = await writeCrmProducts(who.locationId, who.companyId, productsFor(plan.next))
  await writeRecord({ location_id: who.locationId, company_id: who.companyId, modules: plan.next, stripe_customer_id: String(sub.customer), stripe_subscription_id: sub.id, status: sub.status }, `modules:${who.userId}`)
  return { ok: true, mode: 'updated', refused: w.refused, ...(w.readBackError ? { readBackError: w.readBackError } : {}), ...plan }
}

/** Back from Checkout: read the session from Stripe (never trust the browser), then switch the products on. */
export async function confirmCheckout(who: Who, sessionId: string) {
  if (!isLive()) return { ok: false as const, status: 409, error: 'Module billing is not switched on yet.' }
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sessionId)) return { ok: false as const, status: 400, error: 'No checkout session.' }
  const s = stripe()
  const cs = await s.checkout.sessions.retrieve(sessionId, { expand: ['subscription'] })
  if (cs.metadata?.app !== APP || cs.metadata?.location_id !== who.locationId) return { ok: false as const, status: 403, error: 'That checkout belongs to another account.' }
  if (cs.status !== 'complete') return { ok: false as const, status: 409, error: `The checkout is ${cs.status}.` }
  const sub = cs.subscription as Stripe.Subscription
  const modules = normalizeSelection(String(cs.metadata?.modules || '').split(',').filter(Boolean))
  const w = await writeCrmProducts(who.locationId, who.companyId, productsFor(modules))
  await writeRecord({ location_id: who.locationId, company_id: who.companyId, modules, stripe_customer_id: String(cs.customer), stripe_subscription_id: sub?.id ?? null, status: sub?.status ?? 'active' }, `checkout:${who.userId}`)
  return { ok: true as const, modules, refused: w.refused }
}

/** Stripe webhook: a cancelled or unpaid subscription drops the account to the base; anything else re-syncs its lines. */
export async function onSubscriptionEvent(sub: Stripe.Subscription) {
  if (sub.metadata?.app !== APP || !isLive()) return { ignored: true }
  const locationId = sub.metadata.location_id; const companyId = sub.metadata.company_id
  if (!locationId || !companyId) return { ignored: true }
  const live = ['active', 'trialing', 'past_due'].includes(sub.status)
  const fromLines = sub.items.data.map(moduleOfItem).filter(Boolean) as string[]
  const modules = normalizeSelection(live ? fromLines : [])
  const w = await writeCrmProducts(locationId, companyId, productsFor(modules))
  await writeRecord({ location_id: locationId, company_id: companyId, modules, stripe_customer_id: String(sub.customer), stripe_subscription_id: sub.id, status: sub.status }, 'stripe-webhook')
  return { locationId, modules, refused: w.refused }
}

export function verifyWebhook(raw: string, signature: string | null): Stripe.Event | null {
  const secret = process.env.STRIPE_CRM_MODULES_WEBHOOK_SECRET
  if (!secret || !signature) return null
  try { return stripe().webhooks.constructEvent(raw, signature, secret) } catch { return null }
}
