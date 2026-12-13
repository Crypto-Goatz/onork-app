/**
 * Who is calling — verified, from any of the credentials this app issues
 * (2026-12-13). For routes the browser, the Chrome extension and the CRM
 * iframe all call.
 *
 *   1. the 0nCore session cookie (verified with the auth server)
 *   2. `Authorization: Bearer 0n_…` — a 0nCore api/profile token, or a 0n3
 *      access token (matched by sha256 hash, active, not revoked, not expired)
 *   3. `Authorization: Bearer <app JWT>` — the CRM iframe session
 *   4. `Authorization: Bearer <Supabase access token>` — verified with getUser
 *
 * A bearer that matches none of these is NOT a caller. (The extension AI
 * routes accepted "any Bearer value" until today.)
 */
import crypto from 'node:crypto'
import { createClient as createSupabase } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/connect/service-client'
import { resolveToken } from '@/lib/0n-token'
import { verifyAppJwt } from '@/lib/auth/app-jwt'

export interface RequestUser {
  /** A 0n account id, or `app:<companyId>:<crm user id>` for an iframe caller. */
  id: string
  /** Set when `id` is a 0n account id. */
  userId: string | null
  email: string | null
  via: 'session' | 'token' | 'on3' | 'app-jwt' | 'supabase-jwt'
}

type HeaderReq = { headers: { get(name: string): string | null } }

export async function requestUser(req: HeaderReq): Promise<RequestUser | null> {
  try {
    const supabase = await createClient()
    const u = (await supabase.auth.getSession()).data.session?.user
    if (u) return { id: u.id, userId: u.id, email: u.email ?? null, via: 'session' }
  } catch { /* fall through to a bearer */ }

  const auth = req.headers.get('authorization') || ''
  const raw = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!raw) return null

  if (raw.startsWith('0n_')) {
    const r = await resolveToken(raw).catch(() => null)
    if (r?.valid && r.userId) return { id: r.userId, userId: r.userId, email: null, via: 'token' }
    const db = createServiceClient()
    if (db) {
      const hash = crypto.createHash('sha256').update(raw).digest('hex')
      const { data } = await db.from('access_tokens').select('user_id, expires_at')
        .eq('token_hash', hash).eq('is_active', true).is('revoked_at', null).maybeSingle()
      if (data?.user_id && (!data.expires_at || new Date(data.expires_at).getTime() > Date.now())) {
        return { id: data.user_id, userId: data.user_id, email: null, via: 'on3' }
      }
    }
    return null
  }

  const app = verifyAppJwt(raw)
  if (app.ok) return { id: `app:${app.claims.companyId}:${app.claims.sub}`, userId: null, email: null, via: 'app-jwt' }

  if (raw.split('.').length === 3 && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    const sb = createSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } })
    const { data } = await sb.auth.getUser(raw)
    if (data.user) return { id: data.user.id, userId: data.user.id, email: data.user.email ?? null, via: 'supabase-jwt' }
  }
  return null
}
