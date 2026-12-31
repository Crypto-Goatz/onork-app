/**
 * Auto-Provision CRM Sub-Location
 *
 * When a user completes onboarding, this:
 * 1. Creates a new CRM sub-location under the 0nCore agency
 * 2. Deploys the master snapshot (pipeline, custom fields, tags, KBs, workflows)
 * 3. Saves the location ID to their profile
 *
 * This is THE key function. Without a sub-location, nothing CRM-related works.
 */

import { createClient } from '@supabase/supabase-js'
import { deploySnapshot, MASTER_SNAPSHOT } from './snapshot'
import { ensureLocationInstall } from './crm/location-token'
import { writeStripeIdsToCrmContact } from './crm-billing-link'
import { isSyntheticSignupEmail } from './test-accounts'
import { crmAccountIncluded } from './provision/crm-account-gate'
import { on3SnapshotId, NO_ON3_SNAPSHOT } from '@/lib/crm/on3-snapshot'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export interface ProvisionResult {
  success: boolean
  locationId: string | null
  locationName: string
  snapshotDeployed: boolean
  errors: string[]
  /**
   * True when nothing was attempted: the account is synthetic, or its plan
   * does not include its own CRM account (lib/provision/crm-account-gate.ts;
   * errors[0] says which). Distinct from `success: false`, which means we
   * tried and could not — a skip must not be written to
   * profiles.provisioning_error or the smoke suite starts reporting a failure
   * it deliberately caused.
   */
  skipped?: boolean
}

/**
 * Provision a new CRM sub-location for a user.
 * Called automatically when onboarding completes.
 */
export async function provisionSubLocation(userId: string): Promise<ProvisionResult> {
  const errors: string[] = []

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('email, full_name, business_name, crm_location_id, crm_contact_id, stripe_customer_id, stripe_subscription_id, website, website_scan, plan, plan_status, is_admin')
    .eq('id', userId)
    .single()

  if (!profile) {
    return { success: false, locationId: null, locationName: '', snapshotDeployed: false, errors: ['Profile not found'] }
  }

  // THE SMOKE SUITE MUST NOT BILL US. See lib/test-accounts.ts for the receipt.
  //
  // Every push runs tests/e2e/signup-chain.spec.ts, which POSTs a real signup to
  // production. That ran this function, which creates a real snapshot-deployed
  // sub-account under the agency — and the suite's cleanup only ever deleted the
  // Supabase side. 37 of 103 sub-accounts were test artifacts by 2026-08-20, and
  // six of them had reached the customer-facing publish picker.
  //
  // Guarding HERE and not at the signup call site is deliberate: this is the one
  // funnel all four callers pass through (signup, /api/provision/location,
  // /api/workspace/claim, and the provision-repair cron — which would otherwise
  // have re-provisioned every account the signup path skipped).
  if (isSyntheticSignupEmail(profile.email)) {
    console.log(`[provision] SKIPPED synthetic e2e account ${profile.email} — no sub-account created`)
    return {
      success: false,
      skipped: true,
      locationId: null,
      locationName: '',
      snapshotDeployed: false,
      errors: ['Synthetic e2e account — sub-location provisioning skipped by design'],
    }
  }

  // Already has a location — don't create another, but make sure the completion
  // flag is stamped (older rows never got provisioned_at written).
  if (profile.crm_location_id) {
    console.log(`[provision] User ${profile.email} already has location ${profile.crm_location_id}`)
    await supabase
      .from('profiles')
      .update({ provisioned_at: new Date().toISOString() })
      .eq('id', userId)
      .is('provisioned_at', null)
    return { success: true, locationId: profile.crm_location_id, locationName: 'existing', snapshotDeployed: false, errors: [] }
  }

  // FREE APP, PAID CRM (owner ruling 2026-12-12). A billed sub-account is made
  // only for a live CRM plan of $97/mo and up, or an admin. Every
  // caller of this funnel — the confirmation click, the repair cron, the claim
  // button, /api/provision/location — gets the same answer from the one gate.
  const crmAccount = crmAccountIncluded(profile)
  if (!crmAccount.included) {
    console.log(`[provision] SKIPPED ${userId}: plan '${profile.plan ?? 'none'}' (${profile.plan_status ?? 'no status'}) does not include a CRM account`)
    return { success: false, skipped: true, locationId: null, locationName: '', snapshotDeployed: false, errors: [crmAccount.reason] }
  }

  // Use agency PIT to create sub-location
  const agencyPit = process.env.CRM_AGENCY_PIT_NEW || process.env.CRM_AGENCY_PIT || ''
  if (!agencyPit || !agencyPit.startsWith('pit-')) {
    return { success: false, locationId: null, locationName: '', snapshotDeployed: false, errors: ['Agency PIT not configured or invalid'] }
  }

  // Build location name from business or email
  const businessName = profile.business_name
    || (profile.website_scan as Record<string, unknown>)?.business_name as string
    || profile.email?.split('@')[0]
    || 'New Business'
  const locationName = `${businessName} — 0nCore`

  try {
    // Create the sub-location via CRM Agency API.
    // NOTE: trailing slash is REQUIRED — `/locations` returns 404, `/locations/` is the canonical endpoint.
    /**
     * THE SNAPSHOT RIDES ON CREATION OR NOT AT ALL.
     *
     * `POST /locations/` with `snapshotId` is the only moment the platform will
     * apply a snapshot — there is no re-push API. This call previously sent no
     * snapshotId, so provisioned clients got the hand-built asset bundle below
     * and NONE of the snapshot's workflows, triggers, actions or widget embeds.
     * That is the difference between a client arriving wired and arriving bare.
     *
     * NO DEFAULT SNAPSHOT (2026-12-12). The snapshot comes ONLY from
     * CRM_MASTER_SNAPSHOT_ID. There used to be a hardcoded fallback id here, so
     * an empty setting still attached it; the old default was not a clean
     * client template. With the setting unset, a client account is created with
     * NO snapshot and the log says so. Attaching a template snapshot later is a
     * setting change, not a code change (the host applies env changes on the
     * next deploy).
     */
    // (2026-12-14) No snapshot = no sub-account (lib/crm/on3-snapshot.ts).
    const masterSnapshotId = on3SnapshotId()
    if (!masterSnapshotId) {
      console.error(`[provision] REFUSED for ${profile.email}: ${NO_ON3_SNAPSHOT}`)
      return { success: false, locationId: null, locationName: '', snapshotDeployed: false, errors: [NO_ON3_SNAPSHOT] }
    }
    console.log(`[provision] 0n3 snapshot ${masterSnapshotId} rides on the new sub-account for ${profile.email}`)

    const createBody = JSON.stringify({
      companyId: process.env.CRM_COMPANY_ID || '',
      ...(masterSnapshotId ? { snapshotId: masterSnapshotId } : {}),
      name: locationName,
      email: profile.email,
      phone: '',
      address: '',
      city: '',
      state: '',
      country: 'US',
      postalCode: '',
      website: (profile.website_scan as Record<string, unknown>)?.site_url || '',
      timezone: 'America/New_York',
      settings: {
        allowDuplicateContact: false,
        allowDuplicateOpportunity: false,
      },
    })

    // Retry transient failures (network errors + 5xx); 4xx are returned as-is.
    let createRes: Response | null = null
    let lastErr = ''
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        createRes = await fetch(`${CRM_API}/locations/`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${agencyPit}`, Version: CRM_VERSION, 'Content-Type': 'application/json' },
          body: createBody,
        })
        if (createRes.ok || createRes.status < 500) break // success or a non-retryable 4xx
        lastErr = `HTTP ${createRes.status}`
      } catch (e) {
        lastErr = e instanceof Error ? e.message : String(e)
        createRes = null
      }
      if (attempt < 3) await new Promise((r) => setTimeout(r, 800 * attempt))
    }

    if (!createRes) {
      console.error(`[provision] Location creation network error after retries:`, lastErr)
      errors.push(`Location creation: network error after retries — ${lastErr}`)
      return { success: false, locationId: null, locationName, snapshotDeployed: false, errors }
    }
    if (!createRes.ok) {
      const errText = await createRes.text()
      console.error(`[provision] Location creation failed: ${createRes.status}`, errText)
      errors.push(`Location creation: ${createRes.status} — ${errText.slice(0, 200)}`)
      return { success: false, locationId: null, locationName, snapshotDeployed: false, errors }
    }

    const createData = await createRes.json()
    const newLocationId = createData.location?.id || createData.id || createData.locationId

    if (!newLocationId) {
      errors.push('Location created but no ID returned')
      return { success: false, locationId: null, locationName, snapshotDeployed: false, errors }
    }

    console.log(`[provision] Location created: ${newLocationId} for ${profile.email}`)

    // Save location ID to profile IMMEDIATELY
    await supabase
      .from('profiles')
      .update({ crm_location_id: newLocationId })
      .eq('id', userId)

    // Auto-mint a marketplace location-token via the agency app. This is
    // what unlocks writes (tags, conversations, opportunities) on the new
    // sub-location WITHOUT manual PIT generation. Best-effort: if it fails
    // (agency token expired, app uninstalled), continue with snapshot deploy
    // — the verify wizard will surface and let admin fix it.
    try {
      const minted = await ensureLocationInstall(newLocationId)
      if (minted.token) {
        console.log(`[provision] Location-token minted (${minted.source}) for ${newLocationId}`)
      } else {
        console.warn(`[provision] Location-token mint failed for ${newLocationId}: ${minted.error}`)
        errors.push(`Location-token mint: ${minted.error}`)
      }
    } catch (mintErr) {
      console.error(`[provision] Location-token mint threw:`, mintErr)
      errors.push(`Location-token mint: ${mintErr instanceof Error ? mintErr.message : 'unknown'}`)
    }

    // Deploy master snapshot (pipeline, fields, tags, KBs, workflows)
    let snapshotDeployed = false
    try {
      const snapResult = await deploySnapshot(newLocationId, MASTER_SNAPSHOT, agencyPit)
      snapshotDeployed = snapResult.success
      if (snapResult.errors.length > 0) {
        console.warn(`[provision] Snapshot partial deploy:`, snapResult.errors)
        errors.push(...snapResult.errors.map(e => `Snapshot: ${e}`))
      }
      console.log(`[provision] Snapshot deployed: ${snapResult.deployed.length} items`)
    } catch (snapErr) {
      console.error(`[provision] Snapshot deploy failed:`, snapErr)
      errors.push(`Snapshot deploy: ${snapErr instanceof Error ? snapErr.message : 'unknown'}`)
    }

    /**
     * Stamp the managed Custom Value contract.
     *
     * THIS IS THE ONLY MOMENT IT CAN BE DONE PROGRAMMATICALLY. A snapshot push
     * never edits or deletes Custom Values — which is what makes per-location
     * config survive every release, and equally means the snapshot cannot stamp
     * these itself. Provisioning writes them or nothing does.
     *
     * Create-if-missing, so re-running provisioning on an existing location is
     * safe and never overwrites a value somebody set deliberately.
     */
    try {
      const { backfillLocation } = await import('./snapshot/backfill')
      const stamped = await backfillLocation(newLocationId, {
        '0ncore_location_id': newLocationId,
        '0ncore_brand_name': businessName,
        '0ncore_brand_sender_name': businessName,
        '0ncore_brand_reply_email': String(profile.email ?? '').trim().toLowerCase(),
      })
      if (stamped.ok) {
        console.log(`[provision] managed values: ${stamped.result.created.length} created, ${stamped.result.corrected.length} corrected, ${stamped.result.skipped.length} already present`)
        if (stamped.result.failed.length) {
          errors.push(...stamped.result.failed.map((f) => `Managed value ${f.name}: ${f.error}`))
        }
      } else {
        errors.push(`Managed values: ${stamped.error}`)
      }
    } catch (cvErr) {
      // Best-effort: a location without the stamp still works, it simply is not
      // yet on the managed contract and the backfill endpoint will catch it.
      console.error('[provision] managed-value stamp failed:', cvErr)
      errors.push(`Managed values: ${cvErr instanceof Error ? cvErr.message : 'unknown'}`)
    }

    // Bidirectional link: push Stripe IDs to the master-location CRM contact
    // so CRM-side workflows can react to billing state. Best-effort — webhook
    // handler will catch up later if the user hasn't checked out yet.
    // Every sub-location gets its CRO9 Google Sheet (Mike, 2026-09-14). Never
    // fatal: the outcome lands on profiles.provisioning_state.cro9_sheet.
    try {
      const { ensureCro9Sheet } = await import('./cro9/sheet')
      const sheet = await ensureCro9Sheet({
        userId,
        email: profile.email!,
        fullName: profile.full_name,
        locationId: newLocationId,
        website: (profile.website as string | null) || ((profile.website_scan as Record<string, unknown>)?.site_url as string | undefined) || null,
        source: 'oncore-provision',
      })
      if (sheet.status === 'failed') errors.push(`CRO9 sheet: ${sheet.reason}`)
      else if (sheet.status === 'partial') errors.push(...(sheet.failures || []).map((f) => `CRO9 sheet: ${f}`))
      else if (sheet.status === 'skipped') console.log(`[provision] CRO9 sheet skipped for ${newLocationId}: ${sheet.reason}`)
    } catch (sheetErr) {
      console.error('[provision] CRO9 sheet threw:', sheetErr)
      errors.push(`CRO9 sheet: ${sheetErr instanceof Error ? sheetErr.message : 'unknown'}`)
    }

    try {
      if (profile.crm_contact_id && profile.stripe_customer_id) {
        const ok = await writeStripeIdsToCrmContact({
          contactId: profile.crm_contact_id,
          stripeCustomerId: profile.stripe_customer_id,
          stripeSubscriptionId: profile.stripe_subscription_id || null,
        })
        if (ok) {
          console.log(`[provision] Stripe IDs synced to CRM contact ${profile.crm_contact_id}`)
        } else {
          errors.push('Stripe→CRM link: write failed (see logs)')
        }
      } else if (!profile.crm_contact_id) {
        console.log(`[provision] No crm_contact_id yet for ${profile.email} — skipping Stripe→CRM link`)
      } else {
        console.log(`[provision] No stripe_customer_id yet for ${profile.email} — webhook will catch up`)
      }
    } catch (linkErr) {
      console.error('[provision] Stripe→CRM link threw:', linkErr)
      errors.push(`Stripe→CRM link: ${linkErr instanceof Error ? linkErr.message : 'unknown'}`)
    }

    // Stamp the completion flag now that the location exists + snapshot ran.
    await supabase
      .from('profiles')
      .update({ provisioned_at: new Date().toISOString() })
      .eq('id', userId)

    // Log provisioning event
    await supabase.from('dashboard_notifications').insert({
      user_id: userId,
      type: 'success',
      title: 'CRM Provisioned',
      message: `Your CRM location "${locationName}" is ready. Pipeline, fields, tags, and workflows deployed.`,
      metadata: JSON.stringify({ locationId: newLocationId, snapshotDeployed }),
    })

    return { success: true, locationId: newLocationId, locationName, snapshotDeployed, errors }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error(`[provision] Fatal error:`, msg)
    errors.push(msg)
    return { success: false, locationId: null, locationName, snapshotDeployed: false, errors }
  }
}
