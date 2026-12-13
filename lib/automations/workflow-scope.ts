/**
 * What a user_workflows row may point at, checked when the row is USED
 * (2026-12-13).
 *
 * The row's owner can edit location_id and flow_slug, so neither is trusted
 * because it is on the row:
 *
 *   - flow_slug: the automation's own companion (`automation-<id>`, written at
 *     activation), or a flow whose owner_email is the owner's email (RULE
 *     0-SSO: email is the join key). Anything else names someone else's flow,
 *     and enrolling into it would run their steps on our contact data with the
 *     house flow token.
 *   - location_id: only a location the owner can use (lib/crm/owned-locations),
 *     else nothing.
 */
import { createClient } from '@supabase/supabase-js'
import { canUseLocation } from '@/lib/crm/owned-locations'

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function flowBelongsToWorkflow(wf: { id: string; user_id: string | null; flow_slug: string | null }): Promise<boolean> {
  const slug = (wf.flow_slug || '').trim()
  if (!slug) return false
  if (slug === `automation-${wf.id}`) return true
  if (!wf.user_id) return false
  const sb = db()
  const [{ data: flow }, { data: profile }] = await Promise.all([
    sb.from('flows').select('owner_email').eq('slug', slug).maybeSingle(),
    sb.from('profiles').select('email').eq('id', wf.user_id).maybeSingle(),
  ])
  const a = String(flow?.owner_email || '').trim().toLowerCase()
  const b = String(profile?.email || '').trim().toLowerCase()
  return !!a && a === b
}

/** The row's location if its owner may use it, else null. */
export async function usableWorkflowLocation(wf: { user_id: string | null; location_id: string | null }): Promise<string | null> {
  const loc = String(wf.location_id || '').trim()
  if (!loc || !wf.user_id) return null
  return (await canUseLocation(wf.user_id, loc)) ? loc : null
}
