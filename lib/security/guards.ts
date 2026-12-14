/**
 * Small request guards shared by API routes (2026-12-13).
 *
 * ONE place for four checks that were each written a dozen different ways:
 *
 *   safeEqual        constant-time string compare (secrets, signatures)
 *   isCronRequest    Vercel cron: `Authorization: Bearer $CRON_SECRET`, nothing else.
 *                    No `x-vercel-cron` header, no User-Agent sniffing, no `?manual=1`
 *                    and no `?secret=` — every one of those is a header or URL any
 *                    caller can type. Fails closed when CRON_SECRET is unset.
 *   rateLimit        per-key counter in Postgres (api_rate_bump), shared by every
 *                    server instance — an in-memory Map only stops a loop that happens
 *                    to land on one lambda.
 *   assertPublicUrl  refuse a URL whose host is a literal private address or resolves
 *                    to one (loopback, link-local, RFC 1918, CGNAT, ULA), before the
 *                    server fetches it on a caller's behalf.
 */
import crypto from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/connect/service-client'

type HeaderReq = { headers: { get(name: string): string | null } }

export function safeEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false
  const ha = crypto.createHash('sha256').update(a).digest()
  const hb = crypto.createHash('sha256').update(b).digest()
  return crypto.timingSafeEqual(ha, hb) && a.length === b.length
}

/** True only for `Authorization: Bearer <CRON_SECRET>`. Fails closed when the secret is unset. */
export function isCronRequest(req: HeaderReq): boolean {
  const secret = (process.env.CRON_SECRET || '').trim()
  if (!secret) return false
  const auth = req.headers.get('authorization') || ''
  return safeEqual(auth, `Bearer ${secret}`)
}

/** The answer every cron route gives a caller that is not the scheduler. */
export function cronUnauthorized() {
  return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
}

/** Header `name` equals env `envName`, compared in constant time. Fails closed when the env var is unset. */
export function headerSecretMatches(req: HeaderReq, name: string, envName: string): boolean {
  const want = (process.env[envName] || '').trim()
  if (!want) return false
  return safeEqual((req.headers.get(name) || '').trim(), want)
}

export function clientIp(req: HeaderReq): string {
  const xf = req.headers.get('x-forwarded-for') || ''
  const first = xf.split(',')[0]?.trim()
  return first || req.headers.get('x-real-ip') || 'unknown'
}

/**
 * Count one hit for `key` in the current window. `ok:false` once the window holds
 * more than `limit` hits. A database error lets the request through and logs it —
 * a counter outage must not take a feature down — but says so loudly.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<{ ok: boolean; count: number }> {
  const db = createServiceClient()
  if (!db) {
    console.error('[rate-limit] no service client; request allowed without counting:', key)
    return { ok: true, count: 0 }
  }
  const bucket = crypto.createHash('sha256').update(key).digest('hex').slice(0, 40)
  const { data, error } = await db.rpc('api_rate_bump', { p_bucket: bucket, p_window_seconds: windowSeconds })
  if (error) {
    console.error('[rate-limit] counter failed; request allowed without counting:', error.message)
    return { ok: true, count: 0 }
  }
  const count = typeof data === 'number' ? data : Number(data) || 0
  return { ok: count <= limit, count }
}

export function tooManyRequests(message = 'Too many requests. Try again later.') {
  return NextResponse.json({ error: message }, { status: 429, headers: { 'Retry-After': '600' } })
}

/** Per-IP limit for a public route. Returns a 429 response, or null when allowed. */
export async function limitByIp(req: HeaderReq, route: string, limit: number, windowSeconds: number) {
  const r = await rateLimit(`ip:${route}:${clientIp(req)}`, limit, windowSeconds)
  return r.ok ? null : tooManyRequests()
}

/** Per-user limit for a signed-in route. Returns a 429 response, or null when allowed. */
export async function limitByUser(userId: string, route: string, limit: number, windowSeconds: number) {
  const r = await rateLimit(`user:${route}:${userId}`, limit, windowSeconds)
  return r.ok ? null : tooManyRequests('Daily limit reached for this feature. Try again later.')
}

// ── outbound URL guard ──────────────────────────────────────────────────────

function privateV4(ip: string): boolean {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
  const [a, b] = p
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  )
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) return privateV4(ip)
  const v = ip.toLowerCase()
  if (v === '::' || v === '::1') return true
  if (v.startsWith('::ffff:')) return privateV4(v.slice(7))
  return v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb') || v.startsWith('ff')
}

/**
 * Throws unless `raw` is an http(s) URL whose host is public. Resolves the name and
 * refuses when ANY address is private. Fetch with `redirect: 'manual'` (or re-check
 * each hop) — a public host can still redirect inward.
 */
export async function assertPublicUrl(raw: string, opts: { httpsOnly?: boolean } = {}): Promise<URL> {
  let u: URL
  try { u = new URL(raw) } catch { throw new Error('Invalid URL') }
  if (u.protocol !== 'https:' && (opts.httpsOnly || u.protocol !== 'http:')) throw new Error('Only public web addresses are allowed')
  if (u.username || u.password) throw new Error('Only public web addresses are allowed')
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) {
    throw new Error('Only public web addresses are allowed')
  }
  if (isIP(host)) {
    if (privateIp(host)) throw new Error('Only public web addresses are allowed')
    return u
  }
  let addrs: { address: string }[]
  try { addrs = await lookup(host, { all: true }) } catch { throw new Error('That address does not resolve') }
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error('Only public web addresses are allowed')
  return u
}

/** fetch() that checks every hop against assertPublicUrl (max 5 redirects). */
export async function fetchPublic(raw: string, init: RequestInit = {}, maxHops = 5): Promise<Response> {
  let url = raw
  for (let hop = 0; hop <= maxHops; hop++) {
    await assertPublicUrl(url)
    const res = await fetch(url, { ...init, redirect: 'manual' })
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = new URL(res.headers.get('location')!, url).toString()
      continue
    }
    return res
  }
  throw new Error('Too many redirects')
}

/** A browser request that came from another site (CSRF). Server-to-server calls send no Sec-Fetch-Site. */
export function isCrossSiteBrowserRequest(req: HeaderReq): boolean {
  const site = req.headers.get('sec-fetch-site')
  return !!site && site !== 'same-origin' && site !== 'none'
}

export function escapeHtml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"'`]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c] as string))
}
