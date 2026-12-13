/**
 * Which CRM location a signed-in person's request acts on — the ONE answer for
 * user-scoped routes.
 *
 * THE HOLE THIS CLOSES (found 2026-12-12). About fifty call sites read
 *
 *     profile?.crm_location_id || process.env.CRM_LOCATION_ID
 *
 * For anyone whose profile has no CRM location — every new sign-up while
 * provisioning runs, every sign-up whose provisioning failed, and every free
 * account by the owner's ruling — that `||` silently swapped in the house
 * account: the company's own CRM, with every lead in it. Measured the same day
 * on pwujhhmlrtxjmjzyttwn: 146 of 184 profiles had no crm_location_id, and 81
 * of those held an 0n_ token.
 *
 * THE RULE. A person acts on the location on their own profile. The house
 * default is a convenience for admins only (profiles.is_admin — the same flag
 * lib/admin-gate.ts verifyAdmin and lib/crm/owned-locations.ts read; no second
 * owner list). Anyone else with no location gets `no_crm_connected`, which
 * routes answer with 409 and a pointer to /connect. A missing location is an
 * error to report, never a gap to paper over with someone else's account.
 */
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/connect/service-client'
import { isHouseLocation } from '@/lib/crm/house-locations'

export const NO_CRM_CONNECTED = {
  error: 'no_crm_connected',
  message: 'Connect your CRM first at /connect.',
} as const

export type UserLocation =
  | { locationId: string; isAdmin: boolean; source: 'profile' | 'admin_default' }
  | { error: 'no_crm_connected'; message: string }

/** Anything with a Supabase-style `.from()` — the session client or the service client. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ProfileReader = { from: (table: string) => any }

/**
 * Resolve the location for `userId`. `supabase` is only a fallback reader for a
 * deploy without the service key; the service client is preferred so the
 * is_admin read never depends on column grants for the session role.
 *
 * Fails closed: a profile read that errors is treated as "no location".
 */
export async function resolveUserLocation({
  supabase,
  userId,
}: {
  supabase?: ProfileReader | null
  userId: string
}): Promise<UserLocation> {
  if (!userId) return { ...NO_CRM_CONNECTED }
  const db: ProfileReader | null = createServiceClient() ?? supabase ?? null
  if (!db) return { ...NO_CRM_CONNECTED }

  const { data: profile, error } = await db
    .from('profiles')
    .select('crm_location_id, is_admin')
    .eq('id', userId)
    .maybeSingle()
  if (error) {
    console.error('[crm/user-location] profile read failed:', error.message)
    return { ...NO_CRM_CONNECTED }
  }

  const own = typeof profile?.crm_location_id === 'string' ? profile.crm_location_id.trim() : ''
  const isAdmin = profile?.is_admin === true
  // The house account is never a non-admin's, even when it sits on their
  // profile: the old /api/crm/proxy VIP path WROTE it onto profiles, and three
  // confirmed free accounts still carried it on 2026-12-12 (security review).
  if (own && isHouseLocation(own) && !isAdmin) return { ...NO_CRM_CONNECTED }
  if (own) return { locationId: own, isAdmin, source: 'profile' }

  if (isAdmin) {
    const house = (process.env.CRM_LOCATION_ID || '').trim()
    if (house) return { locationId: house, isAdmin, source: 'admin_default' }
  }
  return { ...NO_CRM_CONNECTED }
}

/**
 * The body every no-CRM refusal carries. `error` is the SENTENCE, because the
 * dashboard pages render `data.error` as-is (contacts, invoices, campaigns,
 * products, users, objects, calendar, funnels, blog, brand, phone, email);
 * `code` is what a program tests.
 */
export function noCrmConnectedBody(extra?: Record<string, unknown>) {
  return {
    error: NO_CRM_CONNECTED.message,
    code: NO_CRM_CONNECTED.error,
    message: NO_CRM_CONNECTED.message,
    ...extra,
  }
}

/** The 409 every user-scoped route answers when the person has no CRM location. */
export function noCrmConnectedResponse(extra?: Record<string, unknown>) {
  return NextResponse.json(noCrmConnectedBody(extra), { status: 409 })
}
