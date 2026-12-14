import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { getAuthContext } from '@/lib/auth-context'
import { createClient } from '@supabase/supabase-js'

export const dynamic = 'force-dynamic'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'
const CRM_AGENCY_PIT = process.env.CRM_AGENCY_PIT || ''
const CRM_LOCATION_ID = process.env.CRM_LOCATION_ID || ''
const CRM_PIT = process.env.CRM_PIT || ''

function getAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

async function crmRequest(path: string, method: string, token: string, body?: Record<string, unknown>) {
  const options: RequestInit = {
    method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Version': CRM_VERSION,
    },
  }
  if (body) options.body = JSON.stringify(body)
  const res = await fetch(`${CRM_API}${path}`, options)
  return res.json()
}

/**
 * WHO MAY PROVISION. Until 2026-09-12 this took user_id and email from the
 * body with no check at all: a loop of POSTs created a billed CRM sub-account
 * per call. A caller is now either the signed-in user provisioning THEMSELVES,
 * or an internal hop carrying the dispatch secret (the auth callback and the
 * sub-account step call this server-to-server).
 */
async function authorizeProvision(request: Request, userId: string): Promise<{ ok: boolean; sessionEmail?: string }> {
  const secret = process.env.INTERNAL_DISPATCH_SECRET || ''
  const presented = request.headers.get('x-internal-secret') || ''
  if (secret && presented && presented.length === secret.length && timingSafeEqual(Buffer.from(presented), Buffer.from(secret))) return { ok: true }
  const ctx = await getAuthContext(request)
  if (!ctx || ctx.userId !== userId) return { ok: false }
  return { ok: true, sessionEmail: (ctx.email || '').trim().toLowerCase() || undefined }
}

/**
 * POST /api/provision
 * Provisions a new user in the CRM + Stripe
 * Called after signup or when user first accesses dashboard
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const userId = body.user_id as string
  let email = body.email as string
  const name = body.name as string
  const subaccountName = (body.subaccount_name as string | undefined) || ''

  if (!userId || !email) {
    return NextResponse.json({ error: 'user_id and email required' }, { status: 400 })
  }
  const authz = await authorizeProvision(request, userId)
  if (!authz.ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  // A self-call provisions the SESSION's email, never one from the body.
  // Step 1 looks that email up in the house CRM and returns/stores the match,
  // so a body email let any account learn whether an address was a house
  // contact, get its id, and bind it to their own profile (2026-12-12).
  if (authz.sessionEmail) email = authz.sessionEmail

  const admin = getAdmin()
  const results: Record<string, unknown> = { user_id: userId }

  // ALREADY PROVISIONED → only the sub-account step may still be owed (a plan
  // that now includes one). Steps 1-2 and the seeds 4-6 ran the first time;
  // re-running them reset user_tiers to the lobby, overwrote the K1 business
  // profile onboarding wrote, and set tier_level back to 0 (review 2026-12-12).
  const { data: provisionedCheck } = await admin
    .from('profiles')
    .select('provisioned_at')
    .eq('id', userId)
    .maybeSingle()
  const alreadyProvisioned = !!provisionedCheck?.provisioned_at
  if (alreadyProvisioned) results.already_provisioned = true

  // ── 1. CRM Contact ────────────────────────────────────────
  if (CRM_PIT && !alreadyProvisioned) {
    try {
      // Check if contact already exists
      const searchResult = await crmRequest(
        `/contacts/search/duplicate?locationId=${CRM_LOCATION_ID}&email=${encodeURIComponent(email)}`,
        'GET',
        CRM_PIT
      )

      if (searchResult.contact) {
        results.crm_contact_id = searchResult.contact.id
        results.crm_status = 'existing'
      } else {
        // Create new contact
        const nameParts = (name || '').split(' ')
        const contact = await crmRequest('/contacts/', 'POST', CRM_PIT, {
          locationId: CRM_LOCATION_ID,
          email,
          firstName: nameParts[0] || '',
          lastName: nameParts.slice(1).join(' ') || '',
          source: '0ncore',
          tags: ['0ncore-user', 'auto-provisioned', 'needs-onboarding', 'free-tier'],
        })

        if (contact.contact?.id) {
          results.crm_contact_id = contact.contact.id
          results.crm_status = 'created'
        } else {
          results.crm_status = 'failed'
          results.crm_error = contact.message || 'Unknown error'
        }
      }

      // Save CRM contact ID to profile
      if (results.crm_contact_id) {
        await admin.from('profiles').update({
          crm_contact_id: results.crm_contact_id,
        }).eq('id', userId)
      }
    } catch (err) {
      results.crm_status = 'error'
      results.crm_error = (err as Error).message
    }
  } else if (!alreadyProvisioned) {
    results.crm_status = 'skipped'
    results.crm_note = 'CRM_PIT not configured'
  }

  // ── 2. Stripe Customer ────────────────────────────────────
  const STRIPE_SECRET = process.env.STRIPE_SECRET_KEY
  if (STRIPE_SECRET && !alreadyProvisioned) {
    try {
      const { data: profile } = await admin.from('profiles').select('stripe_customer_id').eq('id', userId).single()

      if (profile?.stripe_customer_id) {
        results.stripe_customer_id = profile.stripe_customer_id
        results.stripe_status = 'existing'
      } else {
        const stripeParams: Record<string, string> = {
          email,
          name: name || '',
          'metadata[user_id]': userId,
          'metadata[source]': '0ncore',
        }
        if (typeof results.crm_contact_id === 'string' && results.crm_contact_id) {
          stripeParams['metadata[crm_contact_id]'] = results.crm_contact_id
        }
        const res = await fetch('https://api.stripe.com/v1/customers', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${STRIPE_SECRET}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams(stripeParams),
        })
        const customer = await res.json()

        if (customer.id) {
          results.stripe_customer_id = customer.id
          results.stripe_status = 'created'
          await admin.from('profiles').update({ stripe_customer_id: customer.id }).eq('id', userId)
        } else {
          results.stripe_status = 'failed'
          results.stripe_error = customer.error?.message
        }
      }
    } catch (err) {
      results.stripe_status = 'error'
      results.stripe_error = (err as Error).message
    }
  } else if (!alreadyProvisioned) {
    results.stripe_status = 'skipped'
    results.stripe_note = 'STRIPE_SECRET_KEY not configured'
  }

  // ── 3. CRM Sub-Account (Location) ────────────────────────
  const CRM_AGENCY_PIT_TOKEN = process.env.CRM_AGENCY_PIT
  if (CRM_AGENCY_PIT_TOKEN) {
    try {
      const { data: profileCheck } = await admin
        .from('profiles')
        .select('crm_location_id')
        .eq('id', userId)
        .single()

      if (profileCheck?.crm_location_id) {
        results.crm_location_id = profileCheck.crm_location_id
        results.crm_subaccount_status = 'existing'
      } else {
        // Call the sub-account creation endpoint internally
        const subRes = await fetch(`${new URL(request.url).origin}/api/provision/crm-subaccount`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-internal-secret': process.env.INTERNAL_DISPATCH_SECRET || '' },
          body: JSON.stringify({ user_id: userId, email, name, subaccount_name: subaccountName }),
        })
        const subData = await subRes.json()

        if (subData.crm_location_id) {
          results.crm_location_id = subData.crm_location_id
          results.crm_subaccount_status = subData.status
        } else if (subData.status === 'not_included') {
          // Not a failure: this plan does not include a CRM account
          // (lib/provision/crm-account-gate.ts). The person connects their own.
          results.crm_subaccount_status = 'not_included'
          results.crm_subaccount_note = subData.error
        } else {
          results.crm_subaccount_status = 'failed'
          results.crm_subaccount_error = subData.error || subData.detail
        }
      }
    } catch (err) {
      results.crm_subaccount_status = 'error'
      results.crm_subaccount_error = (err as Error).message
    }
  } else {
    results.crm_subaccount_status = 'skipped'
    results.crm_subaccount_note = 'CRM_AGENCY_PIT not configured'
  }

  if (alreadyProvisioned) {
    results.provisioned = true
    return NextResponse.json(results)
  }

  // ── 4. Seed user_tiers at tier 0 (lobby) — seed only, never overwrite ──
  await admin.from('user_tiers').upsert({
    user_id: userId,
    tier_level: 0,
    tier_name: 'lobby',
  }, { onConflict: 'user_id', ignoreDuplicates: true })
  results.user_tier = 'lobby (0)'

  // ── 5. Seed K1 in kb_content_queue (pending — filled during onboarding) ──
  //    Seed only: onboarding writes this row with the real business profile.
  await admin.from('kb_content_queue').upsert({
    user_id: userId,
    layer: 'K1',
    content: { business_name: '', brand_tone: 'professional' },
    status: 'pending',
  }, { onConflict: 'user_id,layer', ignoreDuplicates: true })
  results.k1_seeded = true

  // ── 6. Mark the profile provisioned (but NOT onboarded yet) ──
  //    Only the first time (provisioned_at is null), so a tier set since is kept.
  await admin.from('profiles').update({
    provisioned_at: new Date().toISOString(),
    tier_level: 0,
  }).eq('id', userId).is('provisioned_at', null)

  results.provisioned = true

  return NextResponse.json(results)
}

/**
 * GET /api/provision?user_id=...
 * Check provision status for a user
 */
export async function GET(request: Request) {
  // Your own status only. The ?user_id= form let anyone read any account's
  // Stripe/CRM/onboarding presence by UUID.
  const ctx = await getAuthContext(request)
  const userId = ctx?.userId || ''
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = getAdmin()
  const { data: profile } = await admin.from('profiles')
    .select('stripe_customer_id, crm_contact_id, crm_location_id, onboarding_complete, plan')
    .eq('id', userId)
    .single()

  return NextResponse.json({
    provisioned: !!(profile?.stripe_customer_id || profile?.crm_contact_id),
    stripe: !!profile?.stripe_customer_id,
    crm: !!profile?.crm_contact_id,
    crm_location: !!profile?.crm_location_id,
    plan: profile?.plan || 'free',
    onboarding_complete: profile?.onboarding_complete || false,
  })
}
