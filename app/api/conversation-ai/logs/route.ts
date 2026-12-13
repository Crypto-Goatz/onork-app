/**
 * GET /api/conversation-ai/logs — recent Jaxx interactions for the user's location.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { canUseLocation } from '@/lib/crm/owned-locations'
import { resolveUserLocation } from '@/lib/crm/user-location'

export async function GET(req: NextRequest) {
  const supabase = await createServerClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // A named location must be one this person owns (2026-12-12: any
  // ?locationId= read that location's inbound messages and AI replies).
  const named = (req.nextUrl.searchParams.get('locationId') || '').trim()
  let locationId = ''
  if (named) {
    if (!(await canUseLocation(user.id, named))) {
      return NextResponse.json({ error: 'That CRM account is not connected to your 0nCore account.' }, { status: 403 })
    }
    locationId = named
  } else {
    const loc = await resolveUserLocation({ supabase, userId: user.id })
    if ('error' in loc) return NextResponse.json({ logs: [] })
    locationId = loc.locationId
  }

  const limit = Math.min(parseInt(req.nextUrl.searchParams.get('limit') || '50'), 200)

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data } = await admin
    .from('conversation_ai_logs')
    .select(
      'id, conversation_id, contact_id, surface, trust_score, iky_triggered, iky_outcome, inbound_message, ai_response_redacted, tool_calls, required_confirmation, latency_ms, status, responded_at'
    )
    .eq('location_id', locationId)
    .order('responded_at', { ascending: false })
    .limit(limit)

  return NextResponse.json({ logs: data ?? [] })
}
