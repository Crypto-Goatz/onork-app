/**
 * AI FOR A PERSON GOES THROUGH 0n3 (Mike 2026-12-14: "they should have NO CAPABILITY to use anything that could even
 * potentially cost me money with AI, that includes in 0ntask, 0ncore and 0n3 - conversation bot ONLY" … "0ncore and 0ntask
 * are part of the 0n organization" … "through the free AI?").
 *
 * 0nCore never spends a paid house key (OpenAI, Anthropic, Gemini) on a person. It asks 0n3 first-party, by email (RULE
 * 0-SSO): 0n3 answers with that person's OWN AI line-up, and when they have none, with the 0n3 house conversation agent
 * (unlimited Conversation AI, so free). 0n3 never uses the house account's keys for it. The door is the one 0nTask
 * already uses: 0n3 POST /api/ai/lookup/complete { email, system, user, task }.
 */
import { on3Url } from '@/lib/on3'
import { createServiceClient } from '@/lib/connect/service-client'

export interface On3Ask {
  email?: string | null
  /** used to find the email when the caller only knows the 0nCore user id */
  userId?: string | null
  request: string
  context?: string
  rules?: string
  format?: 'json'
  kind?: 'json' | 'chat' | 'write' | 'logic'
}
export type On3Answer = { ok: true; text: string; provider: string; house: boolean } | { ok: false; error: string }

/** The person's email, normalised; from the 0nCore profile when only an id is known. */
export async function emailFor(email?: string | null, userId?: string | null): Promise<string> {
  const e = String(email || '').trim().toLowerCase()
  if (e) return e
  if (!userId) return ''
  const db = createServiceClient()
  if (!db) return ''
  const { data } = await db.from('profiles').select('email').eq('id', userId).maybeSingle()
  return String((data as { email?: string } | null)?.email || '').trim().toLowerCase()
}

export async function askOn3(a: On3Ask): Promise<On3Answer> {
  const secret = process.env.ON3_INTERNAL_SECRET
  if (!secret) return { ok: false, error: 'This server cannot reach 0n3 AI (ON3_INTERNAL_SECRET is not set).' }
  const email = await emailFor(a.email, a.userId)
  try {
    const r = await fetch(`${on3Url()}/api/ai/lookup/complete`, {
      method: 'POST',
      headers: { 'x-0n3-internal': secret, 'x-0n3-app': '0nCore', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        system: a.rules || '',
        user: [a.context ? `${a.context}\n\n` : '', a.request, a.format === 'json' ? '\n\nReply with the JSON only.' : ''].join(''),
        task: a.format === 'json' || a.kind === 'json' ? 'json' : 'logic',
      }),
      signal: AbortSignal.timeout(120000),
      cache: 'no-store',
    })
    const d = (await r.json().catch(() => ({}))) as { ok?: boolean; text?: string; provider?: string; house?: boolean; error?: string }
    if (!r.ok || !d.ok || !d.text) return { ok: false, error: d.error || `0n3 AI answered ${r.status}` }
    return { ok: true, text: d.text, provider: d.provider || '0n3', house: !!d.house }
  } catch (e) {
    return { ok: false, error: `0n3 AI did not answer (${(e as Error).message})` }
  }
}

/** JSON out of an answer that may carry code fences or words around it. */
export function jsonOf<T = unknown>(text: string): T | null {
  const s = String(text || '').replace(/```(?:json)?/gi, '')
  const a = s.indexOf('{'), b = s.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try { return JSON.parse(s.slice(a, b + 1)) as T } catch { return null }
}
