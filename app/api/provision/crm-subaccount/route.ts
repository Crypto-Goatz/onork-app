import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { getAuthContext } from '@/lib/auth-context'
import { createClient } from '@supabase/supabase-js'
import { crmAccountIncluded } from '@/lib/provision/crm-account-gate'
import { on3SnapshotId, NO_ON3_SNAPSHOT } from '@/lib/crm/on3-snapshot'

export const dynamic = 'force-dynamic'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'
const CRM_AGENCY_PIT = process.env.CRM_AGENCY_PIT || ''
const CRM_COMPANY_ID = 'bknfhTkdDLapbwfZqQNi'

function getAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

/**
 * POST /api/provision/crm-subaccount
 * Creates a CRM sub-account (location) for a user using the Agency PIT token.
 * Saves crm_location_id on the user's profile.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const userId = body.user_id as string
  const email = body.email as string
  const name = body.name as string
  // Optional override — used by admin reset flow + tests.
  // If absent, falls back to profile.business_name, then to "{name}'s Account".
  const subaccountNameOverride = (body.subaccount_name as string | undefined) || ''

  if (!userId || !email) {
    return NextResponse.json({ error: 'user_id and email required' }, { status: 400 })
  }
  // Same rule as /api/provision: the signed-in user for themselves, or the
  // internal hop carrying the dispatch secret. This step creates a BILLED
  // sub-account, so it is the one that most needed a door.
  {
    const secret = process.env.INTERNAL_DISPATCH_SECRET || ''
    const presented = request.headers.get('x-internal-secret') || ''
    const internal = !!secret && !!presented && presented.length === secret.length && timingSafeEqual(Buffer.from(presented), Buffer.from(secret))
    if (!internal) {
      const ctx = await getAuthContext(request)
      if (!ctx || ctx.userId !== userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  if (!CRM_AGENCY_PIT) {
    return NextResponse.json({ error: 'CRM_AGENCY_PIT not configured' }, { status: 500 })
  }

  const admin = getAdmin()

  // Check if user already has a crm_location_id
  const { data: profile } = await admin
    .from('profiles')
    .select('crm_location_id, plan, plan_status, is_admin')
    .eq('id', userId)
    .single()

  if (profile?.crm_location_id) {
    return NextResponse.json({
      status: 'existing',
      crm_location_id: profile.crm_location_id,
    })
  }

  // FREE APP, PAID CRM (owner ruling 2026-12-12). The internal secret proves
  // WHO is calling, not that this person's plan includes a CRM account — the
  // /dashboard layout reaches this through /api/provision for every signed-in
  // user without a location. Same gate as lib/provision.ts provisionSubLocation.
  const crmAccount = crmAccountIncluded(profile)
  if (!crmAccount.included) {
    return NextResponse.json({ status: 'not_included', error: crmAccount.reason }, { status: 403 })
  }

  // Resolve the sub-account name: explicit override > profile.business_name > person's name + "'s Account"
  const { data: profileNames } = await admin
    .from('profiles')
    .select('business_name, full_name')
    .eq('id', userId)
    .single()

  const resolvedName =
    subaccountNameOverride ||
    profileNames?.business_name ||
    (name ? `${name}'s Account` : 'New Account')

  // Create CRM sub-account (location) — never without the 0n3 snapshot (2026-12-14)
  const on3Snap = on3SnapshotId()
  if (!on3Snap) return NextResponse.json({ error: NO_ON3_SNAPSHOT }, { status: 503 })
  try {
    const res = await fetch(`${CRM_API}/locations/`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${CRM_AGENCY_PIT}`,
        'Content-Type': 'application/json',
        'Version': CRM_VERSION,
      },
      body: JSON.stringify({
        companyId: CRM_COMPANY_ID,
        snapshotId: on3Snap,
        name: resolvedName,
        email,
        phone: '',
        address: '',
        city: '',
        state: '',
        country: 'US',
        postalCode: '',
        website: '',
        timezone: 'America/New_York',
        settings: {
          allowDuplicateContact: false,
          allowDuplicateOpportunity: false,
          disableContactNotifications: true,
        },
        // Empty prospect info = no invite email sent
        prospectInfo: {
          firstName: '',
          lastName: '',
          email: '',
        },
      }),
    })

    const data = await res.json()

    if (!res.ok) {
      return NextResponse.json({
        error: 'CRM sub-account creation failed',
        detail: data.message || data.error || JSON.stringify(data),
      }, { status: res.status })
    }

    const locationId = data.location?.id || data.id
    if (!locationId) {
      return NextResponse.json({
        error: 'CRM response missing location ID',
        detail: JSON.stringify(data),
      }, { status: 500 })
    }

    // Save location ID to profile
    await admin.from('profiles').update({
      crm_location_id: locationId,
    }).eq('id', userId)

    return NextResponse.json({
      status: 'created',
      crm_location_id: locationId,
    })
  } catch (err) {
    return NextResponse.json({
      error: 'CRM sub-account creation failed',
      detail: (err as Error).message,
    }, { status: 500 })
  }
}
