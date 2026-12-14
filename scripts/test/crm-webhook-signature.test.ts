/**
 * CRM webhook signatures — Ed25519 over the raw body, both keys across the
 * 2026-12-21 07:30 UTC rotation.
 *
 * We cannot sign with the CRM's private keys, so acceptance is proven with
 * generated keypairs standing in for "current" and "new", injected through the
 * same code path the published keys use. The published list itself is pinned
 * by hash to what the CRM's Webhook Integration Guide printed on 2026-12-12.
 *
 * The route section runs each handler against a FAKE PostgREST on 127.0.0.1
 * (never a real database), with generated keys swapped in through the helper's
 * test-only seam — so it proves requests that SHOULD be accepted are, not only
 * that forged ones are refused.
 *
 * Run: npm run test:crm-webhook   (sets NODE_ENV=test; the seam refuses otherwise)
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import {
  CRM_WEBHOOK_SIGNING_KEYS,
  CRM_SIGNATURE_HEADER,
  verifyCrmSignature,
  verifyCrmRequest,
  verifyKeysFrom,
  describeRefusal,
  spkiToPem,
  __useCrmKeysForTest,
} from '../../lib/crm/webhook-signature'
import { isOurCrmApp } from '../../lib/crm-apps'

let pass = 0, fail = 0
const t = (name: string, ok: boolean, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`) }

const sha8 = (s: string) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8)

// ── 1. The published list ────────────────────────────────────────────────────

t('one or two published keys (new, plus the retiring one until it is removed)', CRM_WEBHOOK_SIGNING_KEYS.length >= 1 && CRM_WEBHOOK_SIGNING_KEYS.length <= 2)
for (const k of CRM_WEBHOOK_SIGNING_KEYS) {
  let type = ''
  try { type = crypto.createPublicKey(spkiToPem(k.spkiBase64)).asymmetricKeyType ?? '' } catch { type = 'unparseable' }
  t(`published key ${k.id} parses as ed25519`, type === 'ed25519', type)
}
// Pinned to the guide (hash prefixes only — the keys are public, but a test
// that names them by hash cannot be "fixed" by pasting a different key).
const byId = Object.fromEntries(CRM_WEBHOOK_SIGNING_KEYS.map((k) => [k.id, sha8(k.spkiBase64)]))
t('new key matches the guide (sha256 7809e7a9…)', byId['signs-from-2026-12-21'] === '7809e7a9', byId['signs-from-2026-12-21'])
t('retiring key, while listed, matches the guide (sha256 d81a4b82…)',
  !('signs-until-2026-12-21' in byId) || byId['signs-until-2026-12-21'] === 'd81a4b82', byId['signs-until-2026-12-21'] ?? 'removed')

// The retiring key is removed by a person, on evidence (the proof query in
// lib/crm/webhook-signature.ts), never by a date check in the request path.
// This is the reminder that cannot be forgotten: red after 2026-12-28 while
// it is still listed. The deploy workflow sets CRM_KEY_RETIREMENT_GUARD=warn so
// a calendar date never blocks an unrelated deploy; everywhere else it fails.
{
  const stillListed = 'signs-until-2026-12-21' in byId
  const overdue = stillListed && Date.now() > Date.parse('2026-12-28T00:00:00Z')
  const msg = 'retiring CRM key (signs-until-2026-12-21) is still accepted after 2026-12-28 — run the proof query in lib/crm/webhook-signature.ts and delete it'
  if (overdue && process.env.CRM_KEY_RETIREMENT_GUARD === 'warn') console.log(`::warning::${msg}`)
  else t('retiring key removed by 2026-12-28', !overdue, overdue ? msg : stillListed ? 'listed, not yet due' : 'removed')
}

// Law #4: one key list. No route may carry its own copy of a CRM key again.
{
  const root = path.resolve(__dirname, '../..')
  const helper = path.join(root, 'lib/crm/webhook-signature.ts')
  const offenders: string[] = []
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) walk(p); continue }
      if (!/\.(ts|tsx|js|mjs)$/.test(e.name) || p === helper) continue
      const src = fs.readFileSync(p, 'utf8')
      if (CRM_WEBHOOK_SIGNING_KEYS.some((k) => src.includes(k.spkiBase64))) offenders.push(path.relative(root, p))
    }
  }
  walk(path.join(root, 'app'))
  walk(path.join(root, 'lib'))
  t('no file outside the helper holds a copy of a CRM signing key', offenders.length === 0, offenders.join(', '))
}

// ── 2. Behaviour, with generated stand-ins for the two CRM keys ──────────────

const spki = (k: crypto.KeyObject) => k.export({ type: 'spki', format: 'der' }).toString('base64')
const current = crypto.generateKeyPairSync('ed25519')
const next = crypto.generateKeyPairSync('ed25519')
const stranger = crypto.generateKeyPairSync('ed25519')

const BOTH = verifyKeysFrom([
  { id: 'new', spkiBase64: spki(next.publicKey), note: '' },
  { id: 'current', spkiBase64: spki(current.publicKey), note: '' },
])
const ONLY_CURRENT = verifyKeysFrom([{ id: 'current', spkiBase64: spki(current.publicKey), note: '' }])

const body = '{"type":"LocationUpdate","locationId":"loc_123","companyId":"co_9","name":"Café ☕"}'
const sign = (k: crypto.KeyObject, b: string | Buffer) => crypto.sign(null, Buffer.isBuffer(b) ? b : Buffer.from(b, 'utf8'), k).toString('base64')

const sigCurrent = sign(current.privateKey, body)
const sigNew = sign(next.privateKey, body)

const r1 = verifyCrmSignature(body, sigCurrent, BOTH)
t('valid signature from the CURRENT key passes', r1.ok && r1.keyId === 'current', JSON.stringify(r1))

const r2 = verifyCrmSignature(body, sigNew, BOTH)
t('valid signature from the NEW key passes', r2.ok && r2.keyId === 'new', JSON.stringify(r2))

const r3 = verifyCrmSignature(body, sigNew, ONLY_CURRENT)
t('the old single-key verifier would REJECT a new-key signature (the bug this fixes)', !r3.ok && r3.reason === 'bad-signature')

// One changed byte in the body.
const tampered = Buffer.from(body, 'utf8')
tampered[tampered.indexOf('1'.charCodeAt(0))] = '2'.charCodeAt(0) // loc_123 → loc_223
const r4 = verifyCrmSignature(tampered, sigCurrent, BOTH)
t('one changed body byte fails', !r4.ok)
t('…with reason bad-signature', !r4.ok && r4.reason === 'bad-signature', !r4.ok ? r4.reason : '')
t('…and a detail a human can act on', !r4.ok && /does not verify against any of the 2 published CRM keys/.test(r4.detail), !r4.ok ? r4.detail : '')

const r4b = verifyCrmSignature(tampered, sigNew, BOTH)
t('one changed body byte fails for a new-key signature too', !r4b.ok && r4b.reason === 'bad-signature')

// One changed byte in the signature.
const sigBytes = Buffer.from(sigCurrent, 'base64'); sigBytes[10] ^= 0x01
const r5 = verifyCrmSignature(body, sigBytes.toString('base64'), BOTH)
t('one changed signature byte fails (bad-signature)', !r5.ok && r5.reason === 'bad-signature')

t('a key the CRM never published is refused', !verifyCrmSignature(body, sign(stranger.privateKey, body), BOTH).ok)

// Raw body, not a re-serialisation.
const reserialised = JSON.stringify(JSON.parse(body), null, 1)
t('re-serialised JSON fails — verify the bytes that arrived', !verifyCrmSignature(reserialised, sigCurrent, BOTH).ok)
t('string body and byte body verify identically', verifyCrmSignature(Buffer.from(body, 'utf8'), sigCurrent, BOTH).ok)

// Header shapes.
const u1 = verifyCrmSignature(body, null, BOTH)
t('missing header → unsigned', !u1.ok && u1.reason === 'unsigned')
const u2 = verifyCrmSignature(body, 'N/A', BOTH)
t("'N/A' (the CRM's own 'not signed') → unsigned", !u2.ok && u2.reason === 'unsigned')
const m1 = verifyCrmSignature(body, 'sha256=deadbeef', BOTH)
t('an HMAC-shaped header → malformed-signature', !m1.ok && m1.reason === 'malformed-signature')
const m2 = verifyCrmSignature(body, Buffer.alloc(32, 7).toString('base64'), BOTH)
t('32-byte base64 (not 64) → malformed-signature', !m2.ok && m2.reason === 'malformed-signature', !m2.ok ? m2.detail : '')
const hmacHex = crypto.createHmac('sha256', 'whatever').update(body).digest('hex')
const m3 = verifyCrmSignature(body, hmacHex, BOTH)
t('the old shared-secret HMAC (hex) is not accepted', !m3.ok)

// Request-shaped entry point.
const h = new Headers({ 'X-GHL-Signature': sigNew, 'content-type': 'application/json' })
const rq = verifyCrmRequest(h, body, BOTH)
t('verifyCrmRequest reads the header case-insensitively', rq.ok && rq.keyId === 'new')
t(`header constant is ${CRM_SIGNATURE_HEADER}`, CRM_SIGNATURE_HEADER === 'x-ghl-signature')

// Against the REAL published keys, we cannot forge — the default path refuses.
const real = verifyCrmSignature(body, sigCurrent)
t('a self-made signature is refused by the published keys', !real.ok && real.reason === 'bad-signature')

// Refusal logs never carry a value.
const desc = describeRefusal(h, body.length)
t('describeRefusal logs names and lengths, never the signature', !desc.includes(sigNew) && desc.includes(`x-ghl-signature:len=${sigNew.length}`), desc)

// ── 3. The routes, end to end through their handlers ─────────────────────────

/**
 * A fake PostgREST: enough of the protocol for supabase-js insert / select /
 * update with eq / in / is.null filters, plus the one constraint that matters
 * here — the (appId, webhookId) unique index on CRM rows of the queue, which
 * answers 409 / 23505 exactly as the real index does.
 */
type Row = Record<string, any>
interface Call { method: string; table: string; query: URLSearchParams; body: any }

function fakeDb() {
  const tables: Record<string, Row[]> = {}
  const calls: Call[] = []
  let failNextQueueInsert = false

  const matches = (row: Row, q: URLSearchParams) => {
    for (const [k, v] of q) {
      if (['select', 'limit', 'order', 'offset', 'columns'].includes(k)) continue
      const val = row[k]
      if (v.startsWith('eq.')) { if (val == null || String(val) !== v.slice(3)) return false }
      else if (v.startsWith('in.(')) {
        const set = v.slice(4, -1).split(',').map((x) => x.replace(/^"|"$/g, ''))
        if (val == null || !set.includes(String(val))) return false
      } else if (v === 'is.null') { if (val != null) return false }
      else throw new Error(`fake db: unsupported filter ${k}=${v}`)
    }
    return true
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://fake')
    const table = url.pathname.replace(/^\/rest\/v1\//, '')
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : undefined
    calls.push({ method: req.method || '', table, query: url.searchParams, body })
    const rows = (tables[table] ??= [])
    const wantsObject = String(req.headers.accept || '').includes('vnd.pgrst.object')
    const send = (status: number, data?: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(data === undefined ? '' : JSON.stringify(data))
    }

    if (req.method === 'GET') {
      let out = rows.filter((r) => matches(r, url.searchParams))
      const limit = url.searchParams.get('limit')
      if (limit) out = out.slice(0, Number(limit))
      if (wantsObject) return out.length === 1 ? send(200, out[0]) : send(406, { code: 'PGRST116', message: 'not one row' })
      return send(200, out)
    }
    if (req.method === 'POST') {
      const items: Row[] = Array.isArray(body) ? body : [body]
      const inserted: Row[] = []
      for (const it of items) {
        if (table === 'webhook_events_queue' && failNextQueueInsert) {
          failNextQueueInsert = false
          return send(500, { code: '57P01', message: 'terminating connection due to administrator command' })
        }
        if (table === 'webhook_events_queue' && it.source === 'crm' && it.payload?.webhookId != null) {
          const dup = rows.some((r) => r.source === 'crm' && r.payload?.appId === it.payload.appId && r.payload?.webhookId === it.payload.webhookId)
          if (dup) return send(409, { code: '23505', message: 'duplicate key value violates unique constraint "webhook_events_queue_crm_app_webhook_id"', details: null, hint: null })
        }
        const row = { id: crypto.randomUUID(), ...it }
        rows.push(row)
        inserted.push(row)
      }
      if (String(req.headers.prefer || '').includes('return=representation')) {
        return send(201, wantsObject ? inserted[0] : inserted)
      }
      return send(201)
    }
    if (req.method === 'PATCH') {
      for (const r of rows) if (matches(r, url.searchParams)) Object.assign(r, body)
      return send(204)
    }
    return send(405, { message: `fake db: ${req.method}` })
  })

  return {
    tables,
    calls,
    failNextQueueInsert: () => { failNextQueueInsert = true },
    reset(seed: Record<string, Row[]>) {
      for (const k of Object.keys(tables)) delete tables[k]
      for (const [k, v] of Object.entries(seed)) tables[k] = JSON.parse(JSON.stringify(v))
      calls.length = 0
    },
    listen: () => new Promise<string>((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`))),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

const APP_A = '69c762225a31e1cd2f28dd4c' // legacy marketplace app — ours
const APP_B = '6a7178a4e8d7c3c038c593b3' // live sub-account app — ours
const FOREIGN = 'ffffffffffffffffffffffff' // someone else's app on the same location
const RETIRED = '6a7ea3e803672cba97505c5c'

t('allowlist: both sub-account apps are ours', isOurCrmApp(APP_A) && isOurCrmApp(APP_B))
t('allowlist: a foreign app, a retired app and an empty id are not', !isOurCrmApp(FOREIGN) && !isOurCrmApp(RETIRED) && !isOurCrmApp(''))

async function routes() {
  const db = fakeDb()
  const dbUrl = await db.listen()
  // Module-level Supabase clients read these at import. FORCED to the fake on
  // 127.0.0.1, never inherited: nothing in this file can reach a real database.
  process.env.NEXT_PUBLIC_SUPABASE_URL = dbUrl
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-not-a-key'
  process.env.APP_JWT_SECRET = 'test-only-member-link-secret-0123456789'
  const { NextRequest } = await import('next/server')

  const post = (url: string, b: string | Buffer, sig?: string) =>
    new NextRequest(url, {
      method: 'POST',
      body: typeof b === 'string' ? b : new Uint8Array(b),
      headers: { 'content-type': 'application/json', ...(sig ? { 'x-ghl-signature': sig } : {}) },
    })

  const install = await import('../../app/api/marketplace/install/route')
  const hook = await import('../../app/api/webhooks/crm/route')
  const action = await import('../../app/api/crm/action/[actionKey]/route')
  const act = (key: string, b: string | Buffer, sig?: string) =>
    action.POST(post(`http://x/api/crm/action/${key}`, b, sig), { params: Promise.resolve({ actionKey: key }) })

  try {
    // ── 3a. PUBLISHED keys: anything we can sign is a forgery ────────────────
    db.reset({})
    const installBody = '{"type":"INSTALL","appId":"a","companyId":"c","locationId":"l"}'
    const i1 = await install.POST(post('http://x/api/marketplace/install', installBody, sign(current.privateKey, installBody)))
    const i1j = await i1.json()
    t('published keys — install: self-signed → 401 bad-signature', i1.status === 401 && i1j.reason === 'bad-signature', JSON.stringify(i1j))
    const i2 = await install.POST(post('http://x/api/marketplace/install', installBody))
    t('published keys — install: unsigned → 401 unsigned (no more "skip if no secret")', i2.status === 401 && (await i2.json()).reason === 'unsigned')

    const forgedUninstall = `{"type":"UNINSTALL","appId":"${APP_A}","locationId":"loc_victim","companyId":"co","webhookId":"wh_f"}`
    const w1 = await hook.POST(post('http://x/api/webhooks/crm', forgedUninstall))
    const w1j = await w1.json()
    t('published keys — webhook: unsigned UNINSTALL → 401 unsigned', w1.status === 401 && w1j.reason === 'unsigned', JSON.stringify(w1j))
    const w2 = await hook.POST(post('http://x/api/webhooks/crm', forgedUninstall, sign(current.privateKey, forgedUninstall)))
    t('published keys — webhook: self-signed UNINSTALL → 401 bad-signature', w2.status === 401 && (await w2.json()).reason === 'bad-signature')
    const w3 = await hook.POST(post('http://x/api/webhooks/crm', '{"type":"ContactTagUpdate","locationId":"x"}'))
    const w3j = await w3.json()
    t('webhook: unhandled event still fast-200 dropped (no verify, no work)', w3.status === 200 && w3j.dropped === true, JSON.stringify(w3j))
    t('published keys — nothing reached the database', db.calls.length === 0, `${db.calls.length} calls`)

    // ── 3b. Generated stand-ins for the CRM keys, through the same code path ─
    __useCrmKeysForTest(BOTH)

    const SEED = () => ({
      crm_installations: [
        { id: 'inst_a', location_id: 'loc_1', app_id: APP_A, company_id: 'co_1', status: 'active', access_token: 'tok_a', refresh_token: 'ref_a',
          metadata: { archived_reason: 'kept', can_refresh: true } },
        { id: 'inst_b', location_id: 'loc_1', app_id: APP_B, company_id: 'co_1', status: 'active', access_token: 'tok_b', refresh_token: 'ref_b', metadata: {} },
      ],
      profiles: [{ id: 'user_1', crm_location_id: 'loc_1' }],
      webhook_events_queue: [],
      crm_uninstall_feedback: [],
      workflow_action_config: [],
    })
    const inst = (id: string) => db.tables.crm_installations.find((r) => r.id === id)!
    const writes = () => db.calls.filter((c) => c.method !== 'GET')

    // Bodies are NOT compact JSON: a route that re-serialised before verifying
    // would change these bytes and fail, so these tests catch it.
    const lu = `{"type": "LocationUpdate", "appId": "${APP_A}", "companyId": "co_1", "id": "loc_1", "locationId": "loc_1", "name": "Café Renamed", "webhookId": "wh_lu_1"}`

    db.reset(SEED())
    const p1 = await hook.POST(post('http://x/api/webhooks/crm', lu, sign(current.privateKey, lu)))
    const p1j = await p1.json()
    t('webhook: signed LocationUpdate (current key) → 200 queued', p1.status === 200 && p1j.queued === true, `${p1.status} ${JSON.stringify(p1j)}`)
    const q1 = db.tables.webhook_events_queue[0]
    t('webhook: the queue row records which key verified it', q1?.signature_key_id === 'current', String(q1?.signature_key_id))
    const ma = inst('inst_a').metadata
    t('LocationUpdate MERGES metadata (archived_reason survives, name + timestamp added)',
      ma.archived_reason === 'kept' && ma.can_refresh === true && ma.location_name === 'Café Renamed' && typeof ma.last_location_update_at === 'string', JSON.stringify(ma))
    t('LocationUpdate for app A leaves app B untouched', JSON.stringify(inst('inst_b').metadata) === '{}')

    const before = writes().length
    const p2 = await hook.POST(post('http://x/api/webhooks/crm', lu, sign(next.privateKey, lu)))
    const p2j = await p2.json()
    t('webhook: the same webhookId again (a replay or retry) → 200 duplicate', p2.status === 200 && p2j.duplicate === true, JSON.stringify(p2j))
    t('…and runs no handler: only the refused queue insert was attempted', writes().length === before + 1 && writes().at(-1)!.table === 'webhook_events_queue', `${writes().length - before} writes`)

    const p3 = await hook.POST(post('http://x/api/webhooks/crm', lu.replace('Renamed', 'Renamex'), sign(current.privateKey, lu)))
    const p3j = await p3.json()
    t('webhook: same signature, one changed byte → 401 bad-signature', p3.status === 401 && p3j.reason === 'bad-signature', JSON.stringify(p3j))

    // UNINSTALL of app B must not touch app A's row or detach the owner.
    db.reset(SEED())
    const unB = `{"type": "UNINSTALL", "appId": "${APP_B}", "companyId": "co_1", "locationId": "loc_1", "webhookId": "wh_un_b"}`
    const u1 = await hook.POST(post('http://x/api/webhooks/crm', unB, sign(next.privateKey, unB)))
    const u1j = await u1.json()
    t('webhook: signed UNINSTALL (new key) for app B → 200', u1.status === 200 && u1j.queued === true, JSON.stringify(u1j))
    t('…app B row uninstalled, tokens cleared', inst('inst_b').status === 'uninstalled' && inst('inst_b').access_token === null && inst('inst_b').refresh_token === null)
    t('…app A row untouched (still active, tokens intact)', inst('inst_a').status === 'active' && inst('inst_a').access_token === 'tok_a' && inst('inst_a').refresh_token === 'ref_a')
    t('…owner keeps crm_location_id while app A is still active', db.tables.profiles[0].crm_location_id === 'loc_1')
    t('…queue row records the NEW key', db.tables.webhook_events_queue[0]?.signature_key_id === 'new')

    const unA = `{"type": "UNINSTALL", "appId": "${APP_A}", "companyId": "co_1", "locationId": "loc_1", "webhookId": "wh_un_a"}`
    const u2 = await hook.POST(post('http://x/api/webhooks/crm', unA, sign(current.privateKey, unA)))
    t('webhook: then UNINSTALL of app A → 200', u2.status === 200)
    t('…and with nothing of ours left active, the owner pointer is cleared', db.tables.profiles[0].crm_location_id === null)

    // Someone else's app, same platform key, same location.
    for (const [label, id] of [['a foreign app', FOREIGN], ['a retired app', RETIRED], ['no appId at all', '']] as const) {
      db.reset(SEED())
      const b = id
        ? `{"type": "UNINSTALL", "appId": "${id}", "companyId": "co_1", "locationId": "loc_1", "webhookId": "wh_x"}`
        : '{"type": "UNINSTALL", "companyId": "co_1", "locationId": "loc_1", "webhookId": "wh_x"}'
      const r = await hook.POST(post('http://x/api/webhooks/crm', b, sign(current.privateKey, b)))
      const rj = await r.json()
      t(`webhook: validly signed UNINSTALL from ${label} → 200 dropped foreign_app`, r.status === 200 && rj.reason === 'foreign_app', JSON.stringify(rj))
      t(`…writes nothing (${label})`, db.calls.length === 0 && inst('inst_a').access_token === 'tok_a' && inst('inst_b').access_token === 'tok_b', `${db.calls.length} calls`)
    }

    db.reset(SEED())
    const noWh = `{"type": "UNINSTALL", "appId": "${APP_A}", "companyId": "co_1", "locationId": "loc_1"}`
    const n1 = await hook.POST(post('http://x/api/webhooks/crm', noWh, sign(current.privateKey, noWh)))
    const n1j = await n1.json()
    t('webhook: signed, ours, but no webhookId → 400 no-webhook-id, nothing written', n1.status === 400 && n1j.reason === 'no-webhook-id' && db.calls.length === 0, JSON.stringify(n1j))

    db.reset(SEED())
    db.failNextQueueInsert()
    const e1 = await hook.POST(post('http://x/api/webhooks/crm', unA, sign(current.privateKey, unA)))
    const e1j = await e1.json()
    t('webhook: queue insert fails (not a duplicate) → 503 so the CRM retries', e1.status === 503 && e1j.reason === 'enqueue_failed', JSON.stringify(e1j))
    t('…and no handler ran on an event we have no record of', inst('inst_a').status === 'active' && writes().length === 1)

    // Install route accepts a genuinely signed INSTALL.
    db.reset({})
    const ib = `{"type": "INSTALL", "appId": "${APP_B}", "companyId": "co_1", "locationId": "loc_1", "webhookId": "wh_i"}`
    const i3 = await install.POST(post('http://x/api/marketplace/install', ib, sign(next.privateKey, ib)))
    t('install route: signed INSTALL → 200', i3.status === 200 && (await i3.json()).success === true)
    const i4 = await install.POST(post('http://x/api/marketplace/install', ib.replace('loc_1', 'loc_2'), sign(next.privateKey, ib)))
    t('install route: one changed byte → 401 bad-signature', i4.status === 401 && (await i4.json()).reason === 'bad-signature')

    // ── Custom workflow actions: the documented { data, extras, meta } shape ─
    const actionBody = (key: string, loc: string, data: Record<string, unknown> = {}) =>
      `{"data": ${JSON.stringify(data)}, "extras": {"locationId": "${loc}", "contactId": "con_1", "workflowId": "wf_1"}, "meta": {"key": "${key}", "version": "1.0"}, "companyId": "co_evil"}`

    db.reset(SEED())
    const draft = actionBody('oncore_ai_draft', 'loc_1', { purpose: 'follow up' })
    const a1 = await act('oncore_ai_draft', draft, sign(current.privateKey, draft))
    const a1j = await a1.json()
    t('action: signed, switched off → 200 requires_setup (passes the gate)', a1.status === 200 && a1j.result === 'requires_setup', `${a1.status} ${JSON.stringify(a1j)}`)
    const cfgQuery = db.calls.find((c) => c.table === 'workflow_action_config')
    t('action: the enable gate uses the company FROM OUR INSTALL ROW, not the body', cfgQuery?.query.get('company_id') === 'eq.co_1', cfgQuery?.query.get('company_id') ?? 'no query')

    const a2 = await act('oncore_member_link', draft, sign(current.privateKey, draft))
    const a2j = await a2.json()
    t('action: a body signed for oncore_ai_draft POSTed to oncore_member_link → 401 wrong-action', a2.status === 401 && a2j.reason === 'wrong-action', JSON.stringify(a2j))

    const a3 = await act('oncore_ai_draft', draft.replace('follow up', 'follow uq'), sign(current.privateKey, draft))
    t('action: one changed byte → 401 bad-signature', a3.status === 401 && (await a3.json()).reason === 'bad-signature')

    const oldShape = '{"locationId": "loc_1", "companyId": "co_1", "contactId": "con_1"}'
    const a4 = await act('oncore_ai_draft', oldShape, sign(current.privateKey, oldShape))
    t('action: the old undocumented top-level shape (no meta.key) → 401 wrong-action', a4.status === 401 && (await a4.json()).reason === 'wrong-action')

    db.reset(SEED())
    const stranger = actionBody('oncore_ai_draft', 'loc_nobody')
    const a5 = await act('oncore_ai_draft', stranger, sign(current.privateKey, stranger))
    const a5j = await a5.json()
    t('action: a location with no active install of ours → requires_setup, no config read', a5j.result === 'requires_setup' && !db.calls.some((c) => c.table === 'workflow_action_config'), JSON.stringify(a5j))

    // Switched on: field values come from `data` (a Numerical field arrives as a number).
    db.reset({ ...SEED(), workflow_action_config: [{ company_id: 'co_1', action_key: 'oncore_member_link', enabled: true }] })
    const link = actionBody('oncore_member_link', 'loc_1', { expiryDays: 3, portalUrl: 'https://portal.test/p' })
    const a6 = await act('oncore_member_link', link, sign(next.privateKey, link))
    const a6j = await a6.json()
    const token = typeof a6j.portalUrl === 'string' ? decodeURIComponent(a6j.portalUrl.split('?k=')[1] || '') : ''
    let claims: Record<string, any> = {}
    try { claims = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8')) } catch { /* left empty → fails below */ }
    const days = (Number(claims.exp) - Date.now() / 1000) / 86400
    t('action: switched on → 200 with a portal link built from data.* (url, 3 days)',
      a6.status === 200 && a6j.success === true && a6j.portalUrl?.startsWith('https://portal.test/p?k=') && days > 2.9 && days <= 3, `${a6.status} days=${days.toFixed(3)}`)
    t('…for the contact and location in extras', claims.contactId === 'con_1' && claims.locationId === 'loc_1', JSON.stringify(claims))
    const run = db.tables.burst_runs?.[0]
    t('…and the run is billed to the install row\'s company, not the body\'s', run?.company_id === 'co_1', String(run?.company_id))
  } finally {
    __useCrmKeysForTest(null)
    await db.close()
  }
}

routes()
  .catch((e) => { fail++; console.log(`FAIL  route tests threw — ${e instanceof Error ? e.stack : e}`) })
  .finally(() => {
    console.log(`\n${pass} passed, ${fail} failed`)
    process.exit(fail ? 1 : 0)
  })
