/**
 * HIPAA Scanner — brain entry. handleThink owns the think + record loop.
 */

import { NextRequest } from 'next/server'
import { handleThink } from '@/lib/brain/think-route'
import { callAsCaller, uuidParam } from '@/lib/brain/caller'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 90

const SLUG = 'hipaa_scanner'

export async function POST(req: NextRequest) {
  return handleThink(req, {
    slug: SLUG,
    async execute(decision, _body, _userId, caller) {
      // Downstream calls carry the caller's own token, never a house secret:
      // /api/hipaa/scan and /api/hipaa/report are admin-only and check that
      // against THIS person (lib/brain/caller.ts, 2026-12-13).
      const tool = decision.tool

      if (tool === 'scan_organization') {
        const url = decision.params.url ?? decision.params.org_url
        return callAsCaller(caller, '/api/hipaa/scan', {
          body: {
            publicUrl: url,
            dashboardUrl: decision.params.dashboard_url ?? url,
            companyName: decision.params.company_name ?? decision.params.org_name,
          },
        })
      }

      if (tool === 'generate_report') {
        const scanId = uuidParam(decision.params.scan_id)
        if (!scanId) return { output: { error: 'scan_id must be an assessment id' }, success: false }
        return callAsCaller(caller, `/api/hipaa/report?assessmentId=${scanId}`, { method: 'GET' })
      }

      if (tool === 'explain_finding') {
        // Lightweight inline — the existing scan output already has explanations.
        return {
          output: {
            finding_id: decision.params.finding_id,
            note: 'Open the scan detail for the full explanation. Each finding row carries its own remediation.',
          },
          success: true,
        }
      }

      if (tool === 'ask_clarification') {
        return { output: { question: decision.params.question ?? 'Which org should I scan?' }, success: true }
      }

      return { output: { error: `unknown tool: ${tool}` }, success: false }
    },
  })
}
