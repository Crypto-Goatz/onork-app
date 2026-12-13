/**
 * 0nExec actions scoped to the person who owns the rows (2026-12-13).
 *
 * /api/exec/score, /score/batch and /learn took any contact, orbit or formula
 * id from anyone, and the 0nExec /think executor reached them with the house
 * secret. Both now go through these helpers: the caller must own the orbit,
 * contact or formula (onmcp_user_id) before anything is scored or learned.
 */
import { createClient } from '@supabase/supabase-js'
import { scoreContact } from '@/lib/exec/formula-runtime'
import { runLearner } from '@/lib/exec/ai-learner'

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isId = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v)

async function owns(table: 'exec_orbits' | 'exec_contacts' | 'exec_formulas', id: unknown, userId: string): Promise<boolean> {
  if (!isId(id) || !userId) return false
  const { data } = await db().from(table).select('id').eq('id', id).eq('onmcp_user_id', userId).maybeSingle()
  return !!data
}

export const ownsOrbit = (userId: string, orbitId: unknown) => owns('exec_orbits', orbitId, userId)
export const ownsContact = (userId: string, contactId: unknown) => owns('exec_contacts', contactId, userId)
export const ownsFormula = (userId: string, formulaId: unknown) => owns('exec_formulas', formulaId, userId)

/** Score every contact in an orbit the caller owns. */
export async function scoreOwnedOrbit(userId: string, orbitId: unknown): Promise<
  { ok: true; scored: number } | { ok: false; status: number; error: string }
> {
  if (!(await ownsOrbit(userId, orbitId))) return { ok: false, status: 404, error: 'orbit not found' }
  const { data: contacts } = await db().from('exec_contacts').select('id').eq('orbit_id', orbitId as string)
  const ids = (contacts || []).map((c) => c.id as string)
  for (let i = 0; i < ids.length; i += 10) {
    await Promise.all(ids.slice(i, i + 10).map((id) => scoreContact(id)))
  }
  return { ok: true, scored: ids.length }
}

/** Run the learner on a formula and orbit the caller owns. */
export async function learnOwned(userId: string, formulaId: unknown, orbitId: unknown): Promise<
  { ok: true; patterns: number; message?: string } | { ok: false; status: number; error: string }
> {
  if (!(await ownsFormula(userId, formulaId))) return { ok: false, status: 404, error: 'Formula not found' }
  if (!(await ownsOrbit(userId, orbitId))) return { ok: false, status: 404, error: 'orbit not found' }
  const sb = db()
  const { data: outcomes } = await sb.from('exec_contacts').select('*')
    .eq('orbit_id', orbitId as string).not('outcome', 'is', null)
  if (!outcomes?.length) return { ok: true, patterns: 0, message: 'No outcomes recorded yet' }

  const { data: formula } = await sb.from('exec_formulas').select('*').eq('id', formulaId as string).single()
  if (!formula) return { ok: false, status: 404, error: 'Formula not found' }

  const fJson = formula.formula_json as { numerator?: { variable_key: string; weight: number }[]; denominator?: { variable_key: string; weight: number }[] }
  const weights: Record<string, number> = {}
  for (const v of [...(fJson?.numerator || []), ...(fJson?.denominator || [])]) {
    weights[v.variable_key] = v.weight
  }

  await runLearner({
    formulaId: formulaId as string, userId, orbitId: orbitId as string,
    contactCount: outcomes.length,
    outcomes: outcomes.map((c) => ({
      contact_id: c.id, outcome: c.outcome,
      final_score: c.current_score,
      variable_values: c.variable_values || {},
      days_in_orbit: Math.round((Date.now() - new Date(c.created_at).getTime()) / 86400000),
    })),
    currentWeights: weights,
  })
  return { ok: true, patterns: outcomes.length }
}
