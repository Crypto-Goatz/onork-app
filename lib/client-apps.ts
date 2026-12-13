/**
 * MAY THIS PERSON BUILD AI CLIENT APPS? (Mike 2026-12-13: "ONLY provided if they have an active 0ncore subscription that
 * offers it … at the highest tier".)
 *
 * The answer lives in ONE place, 0n3's client-apps.js: the CRM SaaS subscription on 0nCore Enterprise, active or trialing,
 * joined on the email (RULE 0-SSO), plus the owner/staff override. 0nCore keeps no copy of it and never decides it from
 * profiles.plan or location_plans. This asks 0n3 first-party, by email, exactly like lib/billing/saas-plan.ts does.
 * Anything unreadable is a no, with the reason said.
 */
import { on3Url } from '@/lib/on3'

export const CLIENT_APPS_WORDS = 'Client apps come with 0nCore Enterprise ($497/mo).'

export interface ClientAppsVerdict {
  clientApps: boolean
  /** true when 0n3 read the plan; false when the answer is a no only because nothing could be read */
  verified: boolean
  reason: string
  source?: string | null
}

export async function clientAppsFor(rawEmail: string | null | undefined): Promise<ClientAppsVerdict> {
  const email = String(rawEmail || '').trim().toLowerCase()
  if (!email) return { clientApps: false, verified: true, reason: `${CLIENT_APPS_WORDS} Sign in to see whether your account has it.` }
  const secret = process.env.ON3_INTERNAL_SECRET
  if (!secret) return { clientApps: false, verified: false, reason: `${CLIENT_APPS_WORDS} This server cannot ask 0n3 (ON3_INTERNAL_SECRET is not set).` }
  try {
    const r = await fetch(`${on3Url()}/api/client-apps/entitlement?email=${encodeURIComponent(email)}`, {
      headers: { 'x-0n3-internal': secret, 'x-0n3-app': '0nCore' }, signal: AbortSignal.timeout(15000), cache: 'no-store',
    })
    const d = (await r.json().catch(() => ({}))) as { ok?: boolean; clientApps?: boolean; verified?: boolean; reason?: string; source?: string | null; error?: string }
    if (!r.ok || !d.ok) {
      console.error('[0nCore client-apps] 0n3 answered', r.status, d.error || '')
      return { clientApps: false, verified: false, reason: `${CLIENT_APPS_WORDS} The plan could not be checked (${d.error || `0n3 answered ${r.status}`}).` }
    }
    return { clientApps: d.clientApps === true, verified: d.verified !== false, reason: d.reason || CLIENT_APPS_WORDS, source: d.source ?? null }
  } catch (e) {
    console.error('[0nCore client-apps] 0n3 did not answer:', (e as Error).message)
    return { clientApps: false, verified: false, reason: `${CLIENT_APPS_WORDS} The plan could not be checked (0n3 did not answer).` }
  }
}
