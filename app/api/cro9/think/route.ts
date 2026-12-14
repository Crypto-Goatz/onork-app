/**
 * CRO9 SEO — brain entry. handleThink owns the think + record loop.
 */

import { NextRequest } from 'next/server'
import { handleThink } from '@/lib/brain/think-route'
import { callAsCaller, uuidParam } from '@/lib/brain/caller'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 90

const SLUG = 'cro9_engine'

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(req: NextRequest) {
  return handleThink(req, {
    slug: SLUG,
    async execute(decision, _body, userId, caller) {
      // Every downstream call goes out as the caller (their own token), so the
      // CRO9 routes apply their own ownership, trial and entitlement checks to
      // this person. Never a house secret; ids are checked first (2026-12-13).
      const tool = decision.tool

      if (tool === 'analyze_site') {
        const url = typeof decision.params.url === 'string' ? decision.params.url.trim() : ''
        if (!url) return { output: { error: 'url required' }, success: false }
        // Add the site the normal way (its trial and entitlement rules), or
        // find the caller's existing one, then run the analysis on it.
        const added = await callAsCaller(caller, '/api/cro9/sites', { body: { site_url: url } })
        const site = added.output.site as { id?: string } | undefined
        if (added.success && site?.id) {
          return { output: { site_id: site.id, note: 'Site added; its first analysis is running.' }, success: true }
        }
        const siteId = uuidParam(added.output.siteId)
        if (added.output.error !== 'site_exists' || !siteId) return added
        const r = await callAsCaller(caller, `/api/cro9/sites/${siteId}/analyze`, { body: {} })
        return { output: { site_id: siteId, ...r.output }, success: r.success }
      }

      if (tool === 'track_keywords') {
        const siteId = uuidParam(decision.params.site_id)
        if (!siteId) return { output: { error: 'site_id must be a site id' }, success: false }
        const sb = admin()
        const { data: site } = await sb.from('cro9_sites').select('id')
          .eq('id', siteId).eq('user_id', userId).maybeSingle()
        if (!site) return { output: { error: 'site not found' }, success: false }
        const keywords = (Array.isArray(decision.params.keywords) ? decision.params.keywords : [])
          .filter((kw): kw is string => typeof kw === 'string' && kw.trim().length > 0)
          .slice(0, 100)
        const { error } = await sb.from('cro9_keywords').insert(
          keywords.map((kw) => ({ site_id: siteId, keyword: kw.trim(), user_id: userId }))
        )
        if (error) return { output: { error: error.message }, success: false }
        return { output: { tracked: keywords.length }, success: true }
      }

      if (tool === 'suggest_fixes') {
        const siteId = uuidParam(decision.params.site_id)
        if (!siteId) return { output: { error: 'site_id must be a site id' }, success: false }
        return callAsCaller(caller, `/api/cro9/sites/${siteId}/tasks`, { method: 'GET' })
      }

      if (tool === 'ask_clarification') {
        return { output: { question: decision.params.question ?? 'Which site should I analyze?' }, success: true }
      }

      return { output: { error: `unknown tool: ${tool}` }, success: false }
    },
  })
}
