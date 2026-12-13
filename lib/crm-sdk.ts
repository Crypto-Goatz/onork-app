/**
 * CRM SDK Wrapper — uses @gohighlevel/api-client for reliable API access.
 *
 * This replaces raw fetch() calls with the official SDK.
 * The SDK handles:
 * - Token management (PIT + OAuth)
 * - Auto-refresh on expiry
 * - Rate limiting
 * - Proper error handling
 * - Type safety
 *
 * Usage:
 *   const client = await getCrmClient(locationId)
 *   const contacts = await client.contacts.search({ locationId, query: 'Sarah' })
 */

import { HighLevel, MemorySessionStorage } from '@gohighlevel/api-client'
import { createClient } from '@supabase/supabase-js'
import { getAuthForLocation } from '@/lib/crm'
import { resolveUserLocation } from '@/lib/crm/user-location'

function getAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )
}

// Legacy per-location env keys. EXACT MATCH ONLY.
//
// 2026-12-12: this ended in `|| CRM_AGENCY_PIT_NEW || <house PIT> || ...`, so
// every location without an active install — 31 of 38 profiles with a location
// — was handed the agency or house key, and /api/crm/sdk lets the caller pick
// any module and action. A credential for a different account is not a
// fallback; it is a write into the wrong account.
function getPitForLocation(locationId: string): string {
  const onCorePit = process.env.CRM_PIT_ONCORE || process.env.CRM_PIT_RAW
  const pits: Record<string, string | undefined> = {
    '6MSqx0trfxgLxeHBJE1k': process.env.CRM_PIT_ROCKETOPP,
    'nphConTwfHcVE1oA0uep': onCorePit,
    'AZLSL7r6X2tDV1A48Yrb': process.env.CRM_PIT_FAIRICE,
  }
  return pits[locationId] || ''
}

/**
 * The credential for THIS location, from the one resolver (pasted key →
 * location install, refreshed → minted location token → exact legacy env key),
 * then this file's exact-match legacy map. Never another account's key.
 */
async function resolveLocationToken(locationId: string): Promise<string> {
  const auth = await getAuthForLocation(locationId)
  if (auth.token) return auth.token
  return getPitForLocation(locationId)
}

// Cache clients per location to avoid re-init
const clientCache = new Map<string, { client: HighLevel; createdAt: number }>()
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

/**
 * Get a configured CRM SDK client for a location, holding THAT location's
 * credential (see resolveLocationToken). With none, the client has no token
 * and every call fails — closed, never on someone else's key.
 */
export async function getCrmClient(locationId: string): Promise<HighLevel> {
  // Check cache
  const cached = clientCache.get(locationId)
  if (cached && Date.now() - cached.createdAt < CACHE_TTL) {
    return cached.client
  }

  const clientId = process.env.CRM_MARKETPLACE_APP_CLIENT_ID || process.env.CRM_MARKETPLACE_CLIENT_ID || ''
  const clientSecret = process.env.CRM_MARKETPLACE_CLIENT_SECRET || ''

  const client = new HighLevel({
    clientId,
    clientSecret,
    apiVersion: '2021-07-28',
    sessionStorage: new MemorySessionStorage(),
  })

  const token = await resolveLocationToken(locationId)
  if (token) await client.setPrivateIntegrationToken(token)

  clientCache.set(locationId, { client, createdAt: Date.now() })
  return client
}

/**
 * Get the CRM client for a user (resolves their location automatically).
 */
export async function getCrmClientForUser(userId: string): Promise<{ client: HighLevel; locationId: string } | null> {
  // The one location rule (lib/crm/user-location.ts): the person's own
  // location, never the house account for a non-admin even when it sits on
  // their profile, and the house default for admins only.
  const loc = await resolveUserLocation({ supabase: getAdmin(), userId })
  if ('error' in loc) return null

  const client = await getCrmClient(loc.locationId)
  return { client, locationId: loc.locationId }
}

/**
 * Quick helper — get contacts for a location.
 */
export async function searchContacts(locationId: string, query?: string, limit = 20) {
  const client = await getCrmClient(locationId)
  try {
    // SDK method: getContacts (not 'search')
    const res = await (client.contacts as any).getContacts({
      locationId,
      query: query || '',
      limit,
    })
    return res
  } catch (err) {
    console.error('[crm-sdk] searchContacts error:', err)
    throw err
  }
}

/**
 * Quick helper — get pipelines for a location.
 */
export async function getPipelines(locationId: string) {
  const client = await getCrmClient(locationId)
  try {
    const res = await (client.opportunities as any).getPipelines({ locationId })
    return res
  } catch (err) {
    console.error('[crm-sdk] getPipelines error:', err)
    throw err
  }
}

/**
 * Quick helper — get conversations.
 */
export async function getConversations(locationId: string, limit = 20) {
  const client = await getCrmClient(locationId)
  try {
    const res = await (client.conversations as any).searchConversation({ locationId, limit })
    return res
  } catch (err) {
    console.error('[crm-sdk] getConversations error:', err)
    throw err
  }
}
