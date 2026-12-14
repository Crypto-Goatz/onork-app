/**
 * Server-side auth + location resolver.
 *
 * EVERY API route that needs a user or location should call this.
 * It resolves the user from the Supabase session and their CRM location
 * from the profiles table. One function, never loses context.
 *
 * Usage in any API route:
 *   const ctx = await getAuthContext()
 *   if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
 *   // ctx.userId, ctx.locationId, ctx.email, ctx.tierLevel are all available
 */

import { createClient } from '@/lib/supabase/server'
import { createClient as createAdmin } from '@supabase/supabase-js'
import { canUseLocation } from '@/lib/crm/owned-locations'
import { isHouseLocation } from '@/lib/crm/house-locations'

const admin = createAdmin(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export interface AuthContext {
  userId: string
  email: string
  locationId: string
  tierLevel: number
  businessName: string
  fullName: string
  hasLocation: boolean
  /**
   * Set when the request named a location (x-location-id) this person does
   * not own. Routes that would otherwise serve the profile's own account under
   * the named account's label must refuse with 403 instead.
   */
  refusedLocationId?: string
}

/**
 * Get authenticated user + their CRM location from session.
 * Returns null if not authenticated.
 *
 * Location resolution order:
 * 1. x-location-id header (client explicitly sends it)
 * 2. profiles.crm_location_id (stored on the user's profile)
 *
 * This ensures the location is NEVER lost, regardless of how the page calls the API.
 */
export async function getAuthContext(request?: Request): Promise<AuthContext | null> {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return null

  const { data: profile } = await admin
    .from('profiles')
    .select('crm_location_id, tier_level, business_name, full_name, email, is_admin')
    .eq('id', user.id)
    .single()

  // Location: header override (only one this person owns) > profile > empty.
  //
  // 2026-12-12: the header used to be trusted as sent, so any signed-in
  // account could read another sub-account — the house account included —
  // through /api/crm/data, /api/recap and /api/dashboard/stats by naming its
  // id. Same class as the /api/crm/proxy hole closed 2026-11-24; same check.
  //
  // The house account is never a non-admin's, even when it sits on their
  // profile (security review 2026-12-12; lib/crm/user-location.ts).
  const headerLocation = (request?.headers?.get('x-location-id') || '').trim()
  const rawProfileLocation = (profile?.crm_location_id || '').trim()
  const profileLocation =
    rawProfileLocation && isHouseLocation(rawProfileLocation) && profile?.is_admin !== true ? '' : rawProfileLocation
  let resolvedLocation = profileLocation
  let refusedLocationId: string | undefined
  if (headerLocation && headerLocation !== profileLocation) {
    if (await canUseLocation(user.id, headerLocation)) resolvedLocation = headerLocation
    else {
      refusedLocationId = headerLocation
      console.warn(`[auth-context] refused x-location-id ${headerLocation}: not connected to user ${user.id}`)
    }
  }

  return {
    userId: user.id,
    email: profile?.email || user.email || '',
    locationId: resolvedLocation,
    tierLevel: profile?.tier_level || 0,
    businessName: profile?.business_name || '',
    fullName: profile?.full_name || '',
    hasLocation: !!resolvedLocation,
    ...(refusedLocationId ? { refusedLocationId } : {}),
  }
}

/**
 * Get auth context OR return an unauthorized response.
 * Shorthand for the most common pattern in API routes.
 */
export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext()
  if (!ctx) throw new AuthError('Unauthorized', 401)
  return ctx
}

/**
 * Get auth context with CRM location required.
 * Returns helpful error message if location is missing.
 */
export async function requireLocation(): Promise<AuthContext> {
  const ctx = await requireAuth()
  if (!ctx.hasLocation) {
    throw new AuthError('CRM not connected. Go to Settings to connect your CRM location.', 400)
  }
  return ctx
}

export class AuthError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}
