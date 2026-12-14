/**
 * Read the 0nCore plan an email bought in the CRM (0n3 asks the CRM: sub-accounts with this email → their SaaS
 * subscription → plan) and record it where 0nCore gates features: location_plans (per CRM account) and the profile.
 * RULE 0-SSO: the email is the join key, normalised at both ends.
 */
import { createClient } from '@supabase/supabase-js'
import { on3Url } from '@/lib/on3'
import { isTierSlug, tierRank, type TierSlug } from '@/lib/pricing'

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
}

export interface SaasPlanResult { ok: boolean; tier: TierSlug | null; status: string | null; locationId: string | null; applied: boolean; reason?: string }

export async function syncSaasPlan(userId: string, rawEmail: string): Promise<SaasPlanResult> {
  const email = String(rawEmail || '').trim().toLowerCase()
  const secret = process.env.ON3_INTERNAL_SECRET
  if (!secret) return { ok: false, tier: null, status: null, locationId: null, applied: false, reason: 'ON3_INTERNAL_SECRET is not set on this server.' }
  let d: { ok?: boolean; slug?: string | null; subscriptionStatus?: string | null; locationId?: string | null; error?: string }
  try {
    const r = await fetch(`${on3Url()}/api/crm/saas/plan?email=${encodeURIComponent(email)}`, { headers: { 'x-0n3-internal': secret, 'x-0n3-app': '0nCore' }, signal: AbortSignal.timeout(15000), cache: 'no-store' })
    d = await r.json().catch(() => ({}))
    if (!r.ok || !d.ok) return { ok: false, tier: null, status: null, locationId: null, applied: false, reason: d.error || `0n3 answered ${r.status}` }
  } catch (e) {
    return { ok: false, tier: null, status: null, locationId: null, applied: false, reason: `0n3 did not answer: ${(e as Error).message}` }
  }
  const tier = isTierSlug(d.slug) ? d.slug : null
  const status = d.subscriptionStatus || null
  const locationId = d.locationId || null
  const live = status === 'active' || status === 'trialing'
  if (!tier || !locationId || !live) return { ok: true, tier, status, locationId, applied: false, reason: tier ? `The subscription is ${status || 'not active'}.` : 'No 0nCore plan on this email yet.' }
  const db = admin()
  const { error: e1 } = await db.from('location_plans').upsert({ location_id: locationId, tier, source: 'stripe', note: `CRM SaaS plan (${status})`, updated_by: `saas-sync:${email}`, updated_at: new Date().toISOString() }, { onConflict: 'location_id' })
  if (e1) return { ok: false, tier, status, locationId, applied: false, reason: `location_plans: ${e1.message}` }
  const { data: prof } = await db.from('profiles').select('crm_location_id').eq('id', userId).maybeSingle()
  // plan_status crm_<status> marks this as a CRM plan on the profiles table 0n3 shares: 0n3's own app plans write the
  // same plan keys with a plain status, so the prefix is what lib/provision/crm-account-gate.ts and 0n3's
  // crmCreateAllowed read to tell a $97+ CRM plan from a $29 app plan (0n3/launch.js writes it the same way).
  const { error: e2 } = await db.from('profiles').update({ plan: tier, plan_status: `crm_${status}`, tier_level: tierRank(tier), ...(prof?.crm_location_id ? {} : { crm_location_id: locationId }) }).eq('id', userId)
  if (e2) return { ok: false, tier, status, locationId, applied: false, reason: `profiles: ${e2.message}` }
  return { ok: true, tier, status, locationId, applied: true }
}
