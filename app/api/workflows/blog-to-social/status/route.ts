import { requestUser } from '@/lib/auth/request-user'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

function getAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export async function GET(req: NextRequest) {
  const executionId = req.nextUrl.searchParams.get('executionId')
  if (!executionId) {
    return NextResponse.json({ error: 'executionId query param required' }, { status: 400 })
  }

  // The caller's own executions only (2026-12-13).
  const caller = await requestUser(req)
  if (!caller?.userId) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })

  const supabase = getAdmin()
  const { data, error } = await supabase
    .from('workflow_executions')
    .select('id, status, steps, result, started_at, completed_at, error, workflow_type, input, user_id')
    .eq('id', executionId)
    .eq('user_id', caller.userId)
    .single()

  if (error || !data) {
    return NextResponse.json({ error: 'Execution not found' }, { status: 404 })
  }

  return NextResponse.json({
    id: data.id,
    status: data.status,
    workflowType: data.workflow_type,
    steps: data.steps || [],
    result: data.result || null,
    input: data.input || null,
    startedAt: data.started_at,
    completedAt: data.completed_at,
    error: data.error,
  })
}
