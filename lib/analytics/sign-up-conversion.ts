/**
 * THE sign_up CONVERSION — fired once per account, server-side, at the moment
 * the account becomes real: the email-confirmation click, or the first OAuth
 * sign-in. Server code only (it reads SUPABASE_SERVICE_ROLE_KEY and
 * GA4_MP_API_SECRET).
 *
 * WHY HERE AND NOT AT THE FORM. Until 2026-12-12 the only "signup conversion"
 * was a row written when the account was CREATED, before anyone clicked the
 * link, and 340 of its 357 rows were the E2E smoke test signing up on
 * production on every push. The confirmation click is the first point at which
 * a real person provably owns the address.
 *
 * WHAT IS SENT, AND WHAT IS NOT:
 *   cro9.com  POST /api/track/conversion — public site api key, reason
 *             "sign_up", the CRO9 visitor/session ids captured at sign-up, ad
 *             click ids, and a context of method + touches + account uuid.
 *   GA4       Measurement Protocol `sign_up` (a key event on property
 *             531151758) with the GA client id captured at sign-up.
 *   Never the email address, to either. A visitor who had Global Privacy
 *   Control on (or declined CRO9) gets a CRO9 count with no ids or context and
 *   no GA4 hit at all.
 *
 * ONCE PER USER. A row in onboarding_events (step 'sign_up_conversion') is the
 * claim; a partial unique index (supabase/migrations/20261212091036_onboarding_sign_up_once.sql) makes a
 * second insert for the same user fail with 23505, so a second confirmation
 * link, a re-run of the callback or a race between two lambdas cannot send it
 * twice. The claim is taken BEFORE anything is sent: a lost conversion is
 * logged loudly, a duplicated one would be invisible.
 */

import crypto from 'crypto'
import { createClient } from '@supabase/supabase-js'
import { isSyntheticSignupEmail } from '@/lib/test-accounts'
import { CRO9_CONVERSION_ENDPOINT, CRO9_SITE_API_KEY, GA4_MEASUREMENT_ID } from './config'
import { sanitizeAttribution, type SignupAttribution } from './attribution'

export const SIGN_UP_CONVERSION_STEP = 'sign_up_conversion'
/** The audit row postSignupProvision writes at account creation, carrying the attribution. */
export const SIGNUP_AUDIT_STEP = 'signup_complete'

/** How recent a confirmation / account creation must be to count as new. */
const FRESH_MS = 15 * 60 * 1000

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

/** One JSON line per outcome, searchable in Vercel's runtime logs. */
function log(level: 'log' | 'error', fields: Record<string, unknown>) {
  try {
    console[level]('[sign_up] ' + JSON.stringify(fields))
  } catch {
    console[level]('[sign_up] (unserialisable)', fields)
  }
}

/** PostgrestError keeps the cause in details/hint; keep all four. */
function dbWords(e: { code?: string; message?: string; details?: string; hint?: string } | null | undefined) {
  return e ? { code: e.code ?? null, message: e.message ?? null, details: e.details ?? null, hint: e.hint ?? null } : null
}

function recent(ts: string | null | undefined, now: number): boolean {
  if (!ts) return false
  const t = Date.parse(ts)
  return Number.isFinite(t) && now - t >= -60_000 && now - t <= FRESH_MS
}

/**
 * True when verifyOtp has JUST confirmed this address — not a later magic-link
 * sign-in of an account confirmed long ago (same token_hash branch).
 */
export function isFreshEmailConfirmation(
  user: { email_confirmed_at?: string | null; confirmed_at?: string | null },
  now = Date.now(),
): boolean {
  return recent(user.email_confirmed_at ?? user.confirmed_at ?? null, now)
}

/** True when an OAuth exchange has just created this account. */
export function isNewOAuthAccount(user: { created_at?: string | null }, now = Date.now()): boolean {
  return recent(user.created_at ?? null, now)
}

/** GA4 needs a client id; without the browser's, use a stable one per account. */
function derivedClientId(userId: string): string {
  const h = crypto.createHash('sha256').update(`0ncore:${userId}`).digest()
  return `${h.readUInt32BE(0)}.${h.readUInt32BE(4) % 2_000_000_000}`
}

export interface SignUpConversionInput {
  userId: string
  email: string | null | undefined
  /** 'email' for the confirmation link; the provider for OAuth ('linkedin', 'google', …). */
  method: string
  /** Pass it when the caller has it (OAuth, same browser). Otherwise it is read from the audit row. */
  attribution?: SignupAttribution | null
}

export type SignUpConversionResult =
  | { status: 'skipped_synthetic' }
  | { status: 'already_sent' }
  | { status: 'claim_failed'; error: unknown }
  | { status: 'sent'; cro9: Record<string, unknown>; ga4: Record<string, unknown> }

export async function recordSignUpConversion(input: SignUpConversionInput): Promise<SignUpConversionResult> {
  const base = { user_id: input.userId, method: input.method }

  // The E2E suite signs up on production on every push. Its accounts are not
  // customers and were 95% of every past conversion count.
  if (isSyntheticSignupEmail(input.email)) {
    log('log', { ...base, outcome: 'skipped_synthetic' })
    return { status: 'skipped_synthetic' }
  }

  const sb = admin()

  // Cheap pre-check, then the real claim (the unique index decides races).
  const { data: prior, error: priorErr } = await sb
    .from('onboarding_events')
    .select('id')
    .eq('user_id', input.userId)
    .eq('step', SIGN_UP_CONVERSION_STEP)
    .limit(1)
  if (priorErr) {
    log('error', { ...base, outcome: 'claim_failed', stage: 'precheck', db: dbWords(priorErr) })
    return { status: 'claim_failed', error: dbWords(priorErr) }
  }
  if (prior && prior.length) {
    log('log', { ...base, outcome: 'already_sent' })
    return { status: 'already_sent' }
  }

  // Attribution: the caller's, else what the sign-up form stored on the audit row.
  let attribution = input.attribution ?? null
  let attributionFrom = attribution ? 'caller' : 'none'
  if (!attribution) {
    const { data: audit, error: auditErr } = await sb
      .from('onboarding_events')
      .select('metadata')
      .eq('user_id', input.userId)
      .eq('step', SIGNUP_AUDIT_STEP)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()
    if (auditErr) log('error', { ...base, stage: 'read_audit_row', db: dbWords(auditErr) })
    const meta = (audit?.metadata || null) as { attribution?: unknown } | null
    attribution = sanitizeAttribution(meta?.attribution)
    if (attribution) attributionFrom = 'audit_row'
  }
  const optOut = attribution?.opt_out === true

  const claimedAt = new Date().toISOString()
  const { data: claim, error: claimErr } = await sb
    .from('onboarding_events')
    .insert({
      user_id: input.userId,
      step: SIGN_UP_CONVERSION_STEP,
      event_type: 'complete',
      metadata: { method: input.method, claimed_at: claimedAt, attribution_from: attributionFrom, opt_out: optOut },
    })
    .select('id')
    .single()
  if (claimErr) {
    if (claimErr.code === '23505') {
      log('log', { ...base, outcome: 'already_sent', via: 'unique_index' })
      return { status: 'already_sent' }
    }
    log('error', { ...base, outcome: 'claim_failed', stage: 'insert', db: dbWords(claimErr) })
    return { status: 'claim_failed', error: dbWords(claimErr) }
  }

  const touch = attribution?.last_touch || attribution?.first_touch || null
  const [cro9, ga4] = await Promise.all([
    sendCro9(input, attribution, optOut),
    sendGa4(input, attribution, optOut),
  ])

  const { error: updErr } = await sb
    .from('onboarding_events')
    .update({
      metadata: {
        method: input.method,
        claimed_at: claimedAt,
        attribution_from: attributionFrom,
        opt_out: optOut,
        landing_page: optOut ? null : touch?.landing_page ?? null,
        referrer: optOut ? null : touch?.referrer ?? null,
        utm: optOut ? {} : touch?.utm ?? {},
        cro9,
        ga4,
      },
    })
    .eq('id', claim.id)
  if (updErr) log('error', { ...base, stage: 'record_results', db: dbWords(updErr) })

  log(cro9.ok && (ga4.ok || ga4.skipped) ? 'log' : 'error', { ...base, outcome: 'sent', attribution_from: attributionFrom, opt_out: optOut, cro9, ga4 })
  return { status: 'sent', cro9, ga4 }
}

async function sendCro9(
  input: SignUpConversionInput,
  a: SignupAttribution | null,
  optOut: boolean,
): Promise<Record<string, unknown>> {
  const touch = a?.last_touch || a?.first_touch || null
  const body = optOut
    ? { apiKey: CRO9_SITE_API_KEY, polarity: 'positive', reason: 'sign_up', context: { event: 'sign_up', method: input.method, opt_out: true } }
    : {
        apiKey: CRO9_SITE_API_KEY,
        polarity: 'positive',
        reason: 'sign_up',
        visitorId: a?.cro9_visitor_id || null,
        sessionId: a?.cro9_session_id || null,
        clickIds: { ...(a?.first_touch?.click_ids || {}), ...(touch?.click_ids || {}) },
        context: {
          event: 'sign_up',
          method: input.method,
          account_id: input.userId,
          landing_page: touch?.landing_page ?? null,
          referrer: touch?.referrer ?? null,
          utm: touch?.utm ?? {},
          first_touch: a?.first_touch ?? null,
          signup_page: a?.signup_page ?? null,
          ga_client_id: a?.ga_client_id ?? null,
          captured_by: a?.captured_by ?? null,
        },
      }
  try {
    const res = await fetch(CRO9_CONVERSION_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
    const text = await res.text().catch(() => '')
    let parsed: Record<string, unknown> = {}
    try {
      parsed = JSON.parse(text)
    } catch {
      /* keep the raw words below */
    }
    // 200 is not proof. CRO9's recordAndDispatch answers 200 even when its own
    // insert into cro9_conversions failed — the only tell is a missing id. A
    // conversion with no id was not recorded, so it is not ok.
    const recorded = res.ok && typeof parsed.id === 'string' && parsed.id.length > 0
    return {
      ok: recorded,
      status: res.status,
      id: parsed.id ?? null,
      signal_status: parsed.status ?? null,
      ...(recorded
        ? {}
        : { error: (parsed.error as string) || (res.ok ? 'CRO9 answered 200 with no conversion id (not recorded)' : text.slice(0, 300)) }),
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }
  }
}

async function sendGa4(
  input: SignUpConversionInput,
  a: SignupAttribution | null,
  optOut: boolean,
): Promise<Record<string, unknown>> {
  if (optOut) return { skipped: 'opt_out' }
  const secret = (process.env.GA4_MP_API_SECRET || '').trim()
  if (!secret) {
    // Loud on purpose: an unset secret means GA4 never learns of a sign-up.
    log('error', { user_id: input.userId, outcome: 'ga4_not_sent', reason: 'GA4_MP_API_SECRET is not set on this deployment' })
    return { skipped: 'GA4_MP_API_SECRET unset' }
  }
  if (secret.startsWith('eyJ2Ijoidj')) {
    log('error', { user_id: input.userId, outcome: 'ga4_not_sent', reason: 'GA4_MP_API_SECRET holds a Vercel encryption envelope, not a secret' })
    return { skipped: 'GA4_MP_API_SECRET is a Vercel envelope' }
  }
  const measurementId = (process.env.GA4_MEASUREMENT_ID || '').trim() || GA4_MEASUREMENT_ID
  const clientId = a?.ga_client_id || derivedClientId(input.userId)
  const params: Record<string, string | number> = { method: input.method, engagement_time_msec: 1 }
  if (a?.ga_session_id) params.session_id = a.ga_session_id
  const body = {
    client_id: clientId,
    timestamp_micros: Date.now() * 1000,
    events: [{ name: 'sign_up', params }],
  }
  try {
    // The URL carries the secret: it is never logged.
    const res = await fetch(
      `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(secret)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) },
    )
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      measurement_id: measurementId,
      client_id_source: a?.ga_client_id ? 'browser' : 'derived',
      session_id: a?.ga_session_id ? 'browser' : null,
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) }
  }
}
