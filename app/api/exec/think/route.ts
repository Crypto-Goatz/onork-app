/**
 * 0nExec — brain entry. handleThink owns the think + record loop.
 */

import { NextRequest } from 'next/server'
import { handleThink } from '@/lib/brain/think-route'
import { createClient } from '@supabase/supabase-js'
import { uuidParam } from '@/lib/brain/caller'
import { scoreOwnedOrbit, learnOwned } from '@/lib/exec/owned'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const SLUG = '0nexec'

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(req: NextRequest) {
  return handleThink(req, {
    slug: SLUG,
    async execute(decision, _body, userId) {
      const tool = decision.tool
      const sb = admin()
      // In-process and scoped to the caller's own rows — never a house secret
      // to another route (2026-12-13).

      if (tool === 'create_formula') {
        const { data, error } = await sb.from('exec_formulas').insert({
          onmcp_user_id: userId,
          name: decision.params.name ?? 'Untitled formula',
          description: decision.params.description ?? '',
          category: decision.params.category ?? 'custom',
          icon: '⬡',
          formula_json: {
            numerator: decision.params.numerator ?? [],
            denominator: decision.params.denominator ?? [],
            normalize: true, clamp_min: 1, clamp_max: 100,
          },
        }).select('id, name').single()
        if (error) return { output: { error: error.message }, success: false }
        return { output: { formula: data }, success: true }
      }

      if (tool === 'create_orbit') {
        // The formula must be the caller's own, a template, or published.
        const formulaId = decision.params.formula_id == null ? null : uuidParam(decision.params.formula_id)
        if (decision.params.formula_id != null) {
          if (!formulaId) return { output: { error: 'formula_id must be a formula id' }, success: false }
          const { data: formula } = await sb.from('exec_formulas').select('id')
            .eq('id', formulaId)
            .or(`onmcp_user_id.eq.${userId},is_template.eq.true,is_published.eq.true`)
            .maybeSingle()
          if (!formula) return { output: { error: 'formula not found' }, success: false }
        }
        const { data, error } = await sb.from('exec_orbits').insert({
          onmcp_user_id: userId,
          name: decision.params.name ?? 'New orbit',
          formula_id: formulaId,
        }).select('id, name').single()
        if (error) return { output: { error: error.message }, success: false }
        return { output: { orbit: data }, success: true }
      }

      if (tool === 'score_contacts') {
        const r = await scoreOwnedOrbit(userId, uuidParam(decision.params.orbit_id))
        return r.ok ? { output: { scored: r.scored }, success: true } : { output: { error: r.error }, success: false }
      }

      if (tool === 'detect_patterns') {
        const r = await learnOwned(userId, uuidParam(decision.params.formula_id), uuidParam(decision.params.orbit_id))
        return r.ok
          ? { output: { patterns: r.patterns, ...(r.message ? { message: r.message } : {}) }, success: true }
          : { output: { error: r.error }, success: false }
      }

      if (tool === 'ask_clarification') {
        return { output: { question: decision.params.question ?? 'Tell me more.' }, success: true }
      }

      return { output: { error: `unknown tool: ${tool}` }, success: false }
    },
  })
}
