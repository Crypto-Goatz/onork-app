/**
 * Does this person get their OWN CRM account (a billed sub-account under our
 * agency)? — the ONE answer, for every 0nCore code path that creates one.
 *
 * Owner ruling 2026-12-12, "Free app, paid CRM" (lib/offer.ts): a free sign-up
 * gets the 0nCore app, the AI layer, 0n3 and 0nTask, connected to a CRM the
 * agency ALREADY has. Its own CRM account comes only with a CRM plan of $97/mo
 * or more, or to an admin.
 *
 * THE HOLE THIS CLOSES (measured 2026-12-12 on pwujhhmlrtxjmjzyttwn). Every
 * 0nCore path that creates a sub-account created one for anybody: the
 * confirmation click (kickOffBackgroundProvision), the provision-repair cron,
 * /welcome's claim button, /api/provision/location, and the /dashboard layout,
 * which POSTs /api/provision → /api/provision/crm-subaccount for any signed-in
 * user without a location. 33 profiles on plan 'free' hold a location.
 *
 * WHY THE PLAN NAME ALONE IS NOT ENOUGH. public.profiles is SHARED with 0n3.
 * 0n3's own app plans ($9–$79, 0n3/billing.js) write the same plan keys —
 * 'pro' among them — with a plain plan_status ('active', 'trialing',
 * 'past_due'). A CRM plan bought through the CRM's SaaS checkout is written as
 * plan_status 'crm_<status>' (0n3/launch.js, and lib/billing/saas-plan.ts here).
 * So "plan = pro" can mean a $29 0n3 subscription; only the crm_ status proves
 * a CRM plan. A gate on the plan key alone would hand a CRM account to a $29
 * buyer.
 *
 * ONE RULE ACROSS BOTH APPS. This is the same rule as crmCreateAllowed in
 * 0n3/crm-provision.js (commit 99097a9), which guards the bridge path 0n3 uses:
 * is_admin, or a crm_(active|trialing|past_due) status on a plan that reaches
 * Pro. The rung comparison is tierAtLeast from lib/pricing.ts (the add-on
 * gate's), after mapping 0n3's names for the same CRM plans (command = Agency,
 * business = Enterprise, 0n3/launch.js SAAS_TO_PLAN) onto the ladder. Legacy
 * hand-granted plans (operator, founder, penthouse, 'lifetime' gifts) never
 * qualify on their own — the owner's call, not this code's. Unreadable = no.
 */
import { isTierSlug, tierAtLeast, type TierSlug } from '@/lib/pricing'
import { CRM_PLAN_NOTE } from '@/lib/offer'

/** The lowest plan that includes the customer's own CRM account ($97/mo). */
export const CRM_ACCOUNT_MIN_TIER: TierSlug = 'pro'

/** A CRM plan that is live: written as crm_<CRM SaaS subscription status>. */
const CRM_PLAN_STATUS = /^crm_(active|trialing|past_due)$/

/** 0n3's names for the CRM's own plans (0n3/launch.js SAAS_TO_PLAN, inverted). */
const ON3_CRM_PLAN_NAMES: Record<string, TierSlug> = { command: 'agency', business: 'enterprise' }

/** What a refused caller is told. CRM_PLAN_NOTE verbatim, then what to do instead. */
export const CRM_ACCOUNT_NOT_INCLUDED = `${CRM_PLAN_NOTE} On your plan, connect the CRM you already use at /connect.`

export type CrmAccountVerdict =
  | { included: true; via: 'admin' | 'crm_plan' }
  | { included: false; reason: string }

/**
 * Decide from a profile row already in hand (plan, plan_status, is_admin).
 * Every caller reads the profile anyway, so this takes the row rather than
 * reading again. A missing row is "not included": the gate fails closed.
 */
export function crmAccountIncluded(
  profile: { plan?: unknown; plan_status?: unknown; is_admin?: unknown } | null | undefined,
): CrmAccountVerdict {
  if (profile?.is_admin === true) return { included: true, via: 'admin' }
  const status = typeof profile?.plan_status === 'string' ? profile.plan_status.trim().toLowerCase() : ''
  const raw = typeof profile?.plan === 'string' ? profile.plan.trim().toLowerCase() : ''
  const slug = ON3_CRM_PLAN_NAMES[raw] ?? raw
  if (CRM_PLAN_STATUS.test(status) && isTierSlug(slug) && tierAtLeast(slug, CRM_ACCOUNT_MIN_TIER)) {
    return { included: true, via: 'crm_plan' }
  }
  return { included: false, reason: CRM_ACCOUNT_NOT_INCLUDED }
}
