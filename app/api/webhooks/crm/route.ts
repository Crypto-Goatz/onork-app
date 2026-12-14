/**
 * POST /api/webhooks/crm
 *
 * Hard rule: NOTHING from a CRM customer's internal workflow should ever cost
 * us GB-Hours. If it's not on the HANDLED whitelist, we 200 it in <50ms with
 * no DB write, no fan-out, no logging beyond a counter — the receiver becomes
 * a thin null-router for everything we don't actively process.
 *
 * Why this exists:
 *   May 4: spa Mother's Day workflow tagged 3,412 contacts. Every tag-add
 *   fired a webhook to us (because the 0nCore marketplace app subscribed to
 *   contact.tag.added in the GHL Dev Portal). Our handler hung on a fan-out
 *   call → 504 → CRM retried → 5x amplification → ~278 GB-Hrs burned.
 *   Mike's hard rule afterwards: "if it's failing, we cannot be getting
 *   drilled with charges. Ever."
 *
 *   Subscription-side fix: trim the marketplace app's webhook events in the
 *   GHL Dev Portal so we don't even receive these. Belt-and-suspenders here:
 *   even if a future app accidentally subscribes to 50 events, this whitelist
 *   caps the cost.
 *
 * To enable an event: add it to HANDLED + write the actual handler that
 * dequeues from webhook_events_queue. No one-liners — explicit registration.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { verifyCrmRequest, describeRefusal } from '@/lib/crm/webhook-signature'
import { isOurCrmApp, ourCrmAppIds } from '@/lib/crm-apps'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 5

/**
 * The ONLY events we accept inbound. Anything else gets a fast 200 + drop.
 *
 * As of 2026-05-18: 3 LIFECYCLE events are wired for the public marketplace
 * launch. These are low-volume (one event per install/uninstall/rename per
 * user, not per-contact) so they can be handled inline without queuing.
 *
 * High-volume events (contact.*, conversation.*, opportunity.*) remain off
 * the whitelist — they require the queued drain pipeline first, and the
 * May 4 incident (278 GB-Hrs burned on tag-add fan-out) is the case-study
 * for why.
 *
 * Add events here ONLY when:
 *   1. There's a concrete handler that does something with it
 *   2. The event has been added to the marketplace app's webhook subscription
 *   3. We've confirmed the new event volume doesn't blow GB-Hrs at scale
 */
const HANDLED: ReadonlySet<string> = new Set<string>([
  // Lifecycle (low volume, handled inline below)
  'INSTALL',          // canonical marketplace install event
  'UNINSTALL',        // canonical marketplace uninstall event
  'LocationUpdate',   // sub-location renamed/branding changed
  // Lowercase / dot-notation variants — defensive, since the CRM marketplace
  // platform has used different conventions in different release notes
  'install',
  'uninstall',
  'app.installation',
  'app.uninstall',
  'location.update',
])

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export async function POST(req: NextRequest) {
  // Raw bytes first: the signature is over exactly what arrived, so the body
  // must not be parsed and re-serialised before it is verified.
  const rawBytes = Buffer.from(await req.arrayBuffer())

  let body: Record<string, unknown> = {}
  try {
    body = JSON.parse(rawBytes.toString('utf8'))
  } catch {
    // Malformed → accept-and-drop. The CRM should not retry on a 200.
    return NextResponse.json({ received: true, dropped: true, reason: 'invalid_json' })
  }

  const eventType = String(body.type || body.event || body.webhookEvent || 'unknown')

  // ── Whitelist gate ────────────────────────────────────────────────
  // If the event isn't actively wired, return 200 immediately. No DB write.
  // No log. The function exits in <50ms. CRM sees success and never retries.
  // (Not verified either: nothing is done with it, so who sent it is moot,
  // and a fast drop is the whole point of this gate.)
  if (!HANDLED.has(eventType)) {
    return NextResponse.json({ received: true, dropped: true, event: eventType })
  }

  // ── Signature gate — only for events we ACT on ───────────────────
  // Everything below writes: an UNINSTALL nulls a location's tokens and
  // detaches it from its owner's profile. Until 2026-12-12 this ran on any
  // unsigned POST that named a locationId. The CRM signs every webhook
  // (Ed25519, the signature header); the vendor's rule is to reject when no
  // published key verifies, and that is the rule here.
  //
  // Refused events are NOT queued, so after a deploy the proof that genuine
  // events still verify is simple: new rows keep landing in
  // webhook_events_queue WITH signature_key_id set (the key that verified
  // them), and no "[crm-webhook] refused" line appears.
  const sig = verifyCrmRequest(req.headers, rawBytes)
  if (!sig.ok) {
    console.error(`[crm-webhook] refused ${eventType} (${sig.reason}: ${sig.detail}) | ${describeRefusal(req.headers, rawBytes.length)}`)
    return NextResponse.json({ received: false, error: 'Invalid signature', reason: sig.reason }, { status: 401 })
  }

  // ── App gate — a valid signature is not "for us" ─────────────────
  // The CRM signs EVERY app's webhooks with one platform key, so the
  // signature proves the CRM sent these bytes, not that they were meant for
  // one of our apps. Another developer's app on the same location can re-POST
  // its own signed UNINSTALL here and it verifies. appId is inside the signed
  // body, so checking it is what binds the event to us. Foreign and retired
  // apps get a 200 drop (a non-2xx would only make the CRM retry it 12 times).
  const appId = String(body.appId || body.app_id || '')
  if (!isOurCrmApp(appId)) {
    console.warn(`[crm-webhook] dropped ${eventType} for app ${appId || '(none)'} — not one of ours (key=${sig.keyId})`)
    return NextResponse.json({ received: true, dropped: true, reason: 'foreign_app' })
  }

  // ── Replay gate — every genuine event carries a webhookId ─────────
  // The guide: "Store webhook IDs to prevent duplicate processing." All 174
  // genuine rows in webhook_events_queue (measured 2026-12-12) carry one, so a
  // signed body without it is not a shape the CRM sends. Refuse it loudly.
  const webhookId = String(body.webhookId || '')
  if (!webhookId) {
    console.error(`[crm-webhook] refused ${eventType} for app ${appId}: signed but no webhookId`)
    return NextResponse.json({ received: false, error: 'Missing webhookId', reason: 'no-webhook-id' }, { status: 400 })
  }

  console.log(`[crm-signature] verified webhooks/crm ${eventType} app=${appId} key=${sig.keyId}`)

  // ── Below here only runs for verified events we explicitly opted into ─
  const locationId = String(body.locationId || body.location_id || '')
  const companyId = String(body.companyId || body.company_id || '')

  // QUEUE FIRST, AND THE QUEUE IS THE DEDUPE. A partial unique index on
  // (appId, webhookId) for source='crm' (supabase/migrations/20261213000957_crm_webhook_dedupe_and_signature_key.sql)
  // makes a second delivery of the same event — a CRM retry, or a captured
  // body replayed later — fail the insert with 23505, and then NOTHING below
  // runs. Handlers only run when this row was written: an insert error we
  // cannot classify answers 503 so the CRM retries (safe now: the retry is
  // deduped), instead of acting on an event we have no record of.
  const { error: enqueueErr } = await admin.from('webhook_events_queue').insert({
    source: 'crm',
    event_type: eventType,
    location_id: locationId || null,
    payload: body,
    signature_key_id: sig.keyId,
  })
  if (enqueueErr) {
    if (enqueueErr.code === '23505') {
      return NextResponse.json({ received: true, duplicate: true, event: eventType })
    }
    console.error(`[crm-webhook] enqueue failed for ${eventType} ${webhookId}: ${enqueueErr.code || ''} ${enqueueErr.message}`)
    return NextResponse.json({ received: false, error: 'Could not record the event', reason: 'enqueue_failed' }, { status: 503 })
  }

  // ── Inline lifecycle handlers — low volume, no fan-out, safe to run sync ──
  // EVERY write is scoped to (location_id, app_id). crm_installations holds one
  // row per app per location, and the same location can have several of our
  // apps installed; an event for one app must never touch another app's row.
  try {
    const normalized = eventType.toLowerCase()
    if (normalized === 'install' || normalized === 'app.installation') {
      // OAuth callback is the canonical install path. This event is
      // belt-and-suspenders: mark the install as confirmed-by-CRM.
      if (locationId) {
        await admin.from('crm_installations')
          .update({ status: 'active', last_health_check: new Date().toISOString() })
          .eq('location_id', locationId)
          .eq('app_id', appId)
      }
    } else if (normalized === 'uninstall' || normalized === 'app.uninstall') {
      // Hard requirement for a public marketplace app — clean up when a
      // user removes us from their sub-location.
      if (locationId) {
        // Capture uninstall feedback (added 2026-04-30 by the CRM marketplace).
        // The payload may include feedback.reason and feedback.details on the
        // root, or nested under `body.feedback`, depending on the event shape.
        const feedback = (body.feedback || {}) as Record<string, unknown>
        const reason = String(feedback.reason || body.reason || '') || null
        const details = String(feedback.details || feedback.note || body.details || '') || null

        // Look up the user_id for this location before we null it out
        const { data: profileRow } = await admin
          .from('profiles')
          .select('id')
          .eq('crm_location_id', locationId)
          .maybeSingle()

        const { error: fbErr } = await admin.from('crm_uninstall_feedback').insert({
          location_id: locationId,
          company_id: companyId || null,
          user_id: profileRow?.id || null,
          app_id: appId,
          reason,
          details,
          feedback_payload: feedback,
          raw_event_payload: body,
        })
        if (fbErr) console.error('[crm-webhook] uninstall feedback insert failed:', fbErr.message)

        const { error: uninstallErr } = await admin.from('crm_installations')
          .update({
            status: 'uninstalled',
            access_token: null,
            refresh_token: null,
            last_health_check: new Date().toISOString(),
          })
          .eq('location_id', locationId)
          .eq('app_id', appId)
        if (uninstallErr) throw new Error(`uninstall update: ${uninstallErr.message}`)

        // Clear the user's crm_location_id pointer so the next /welcome render
        // shows them the claim-workspace banner instead of a stale dead link —
        // but ONLY when none of our apps is still active at this location. Any
        // of them sets the pointer on install (oauth/callback → ensureIdentity),
        // so removing one app while another stays must not detach the owner.
        // If that check cannot be answered, keep the pointer: a stale link is
        // recoverable, a detached owner is not.
        const { data: stillActive, error: activeErr } = await admin
          .from('crm_installations')
          .select('id')
          .eq('location_id', locationId)
          .eq('status', 'active')
          .in('app_id', [...ourCrmAppIds()])
          .limit(1)
        if (activeErr) {
          console.error(`[crm-webhook] kept crm_location_id for ${locationId}: could not check remaining installs (${activeErr.message})`)
        } else if (!stillActive || stillActive.length === 0) {
          await admin.from('profiles')
            .update({ crm_location_id: null })
            .eq('crm_location_id', locationId)
        }
      }
    } else if (normalized === 'locationupdate' || normalized === 'location.update') {
      // Sub-location renamed / branding changed. MERGE into the metadata cache.
      // This used to REPLACE metadata with { last_location_update_at,
      // ...body.location } — and real LocationUpdate payloads have no
      // `location` key (they carry id, locationId, name, email, …), so every
      // event wiped the row's metadata down to one timestamp, taking
      // archived_reason / unrecoverable_reason / can_refresh with it (13 rows
      // of app 69c76222 measured that way on 2026-12-12).
      if (locationId) {
        const { data: row, error: readErr } = await admin
          .from('crm_installations')
          .select('id, metadata')
          .eq('location_id', locationId)
          .eq('app_id', appId)
          .maybeSingle()
        if (readErr) throw new Error(`location update read: ${readErr.message}`)
        if (row) {
          const existing = (row.metadata && typeof row.metadata === 'object' ? row.metadata : {}) as Record<string, unknown>
          const name = typeof body.name === 'string' ? body.name : undefined
          await admin.from('crm_installations')
            .update({
              metadata: {
                ...existing,
                last_location_update_at: new Date().toISOString(),
                ...(name ? { location_name: name } : {}),
              },
            })
            .eq('id', row.id)
        }
      }
    }
  } catch (err) {
    console.error(`[crm-webhook] ${eventType} handler failed:`, err instanceof Error ? err.message : err)
    // Still return 200 — the event is queued (webhook_events_queue) for
    // inspection, and a retry would now be deduped anyway.
  }

  return NextResponse.json({ received: true, queued: true, event: eventType, companyId: companyId || undefined })
}
