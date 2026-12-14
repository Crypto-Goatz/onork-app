/**
 * How a /think executor reaches the app's own routes: AS THE CALLER (2026-12-13).
 *
 * The executors used to attach INTERNAL_DISPATCH_SECRET to every downstream
 * fetch. The secret is the app's own master key — routes that see it skip the
 * user check — and the ids in the paths came from the model's decision, which
 * any signed-in account steers with its prompt. One free account could aim the
 * secret at any path ("../../<route>?x=") and read the answer back.
 *
 * Now a downstream call carries only the caller's own verified access token
 * (handleThink got it from a session the auth server confirmed), so each
 * downstream route applies ITS OWN check to THIS person: admin-only stays
 * admin-only, a site must be theirs, and so on. Ids are checked for shape
 * before they go anywhere near a path, and the final URL must be the exact
 * same-origin path that was asked for.
 *
 * Never add INTERNAL_DISPATCH_SECRET (or any house secret) to these headers.
 */

export interface ThinkCaller {
  /** The verified 0n account id. */
  userId: string
  /** That account's Supabase access token, verified by handleThink. */
  accessToken: string
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The id if it is a UUID, else null. Model-chosen ids never reach a path or a query unchecked. */
export function uuidParam(v: unknown): string | null {
  return typeof v === 'string' && UUID_RE.test(v.trim()) ? v.trim() : null
}

function appBase(): URL {
  return new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://0ncore.com')
}

/**
 * Call one of this app's routes with the caller's own credential and nothing
 * else. `path` is a fixed '/api/...' path the executor built from checked ids.
 */
export async function callAsCaller(
  caller: ThinkCaller,
  path: string,
  init: { method?: 'GET' | 'POST'; body?: unknown } = {},
): Promise<{ output: Record<string, unknown>; success: boolean }> {
  const base = appBase()
  const url = new URL(path, base)
  const wanted = path.split('?')[0]
  if (!path.startsWith('/api/') || url.origin !== base.origin || url.pathname !== wanted) {
    return { output: { error: 'refused: not an app route' }, success: false }
  }
  const method = init.method ?? 'POST'
  const r = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${caller.accessToken}`,
    },
    body: method === 'GET' ? undefined : JSON.stringify(init.body ?? {}),
    cache: 'no-store',
  })
  const json = (await r.json().catch(() => ({}))) as Record<string, unknown>
  if (!r.ok && !json.error) json.error = `HTTP ${r.status}`
  return { output: json, success: r.ok }
}
