/**
 * Course Builder — brain entry. handleThink owns the think + record loop.
 */

import { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { handleThink } from '@/lib/brain/think-route'
import { callAsCaller, uuidParam } from '@/lib/brain/caller'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 90

const SLUG = 'course_builder'

function admin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

/**
 * Downstream calls go out as the caller (their own token), never with a house
 * secret — 2026-12-13. The conversational builder at /api/course-builder/chat
 * is a CRM webhook (signed, per location): it is driven from the CRM
 * conversation, so this executor reports on the caller's OWN session there
 * instead of posting into it (those posts were unsigned and did nothing while
 * reporting success).
 */
export async function POST(req: NextRequest) {
  return handleThink(req, {
    slug: SLUG,
    async execute(decision, _body, userId, caller) {
      const tool = decision.tool

      if (tool === 'start_course') {
        // The same generator the dashboard uses, checked against this person.
        return callAsCaller(caller, '/api/courses/generate', {
          body: {
            topic: decision.params.topic,
            audience: decision.params.audience,
            moduleCount: decision.params.module_count,
          },
        })
      }

      if (tool === 'continue_chat' || tool === 'generate_lessons' || tool === 'publish_course') {
        const sessionId = uuidParam(decision.params.session_id)
        if (!sessionId) return { output: { error: 'session_id must be a course session id' }, success: false }
        const { data: session } = await admin()
          .from('course_builder_sessions')
          .select('id, conversation_state, updated_at')
          .eq('id', sessionId)
          .eq('user_id', userId)
          .maybeSingle()
        if (!session) return { output: { error: 'course session not found' }, success: false }
        return {
          output: {
            session_id: session.id,
            state: session.conversation_state,
            updated_at: session.updated_at,
            note: 'This course is being built in its CRM conversation. Reply there to continue, generate or publish it.',
          },
          success: false,
        }
      }

      if (tool === 'ask_clarification') {
        return { output: { question: decision.params.question ?? 'Tell me more.' }, success: true }
      }

      return { output: { error: `unknown tool: ${tool}` }, success: false }
    },
  })
}
