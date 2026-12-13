import { NextRequest, NextResponse } from 'next/server'
import { requestUser } from '@/lib/auth/request-user'
import { learnOwned } from '@/lib/exec/owned'

// Run the AI learner on a formula + orbit. Signed-in owner of both only (2026-12-13).
export async function POST(req: NextRequest) {
  const user = await requestUser(req)
  if (!user?.userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { formulaId, orbitId } = await req.json().catch(() => ({}))
  if (!formulaId) return NextResponse.json({ error: 'formulaId required' }, { status: 400 })
  const r = await learnOwned(user.userId, formulaId, orbitId)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  if (!r.patterns) return NextResponse.json({ patterns: 0, message: r.message })
  return NextResponse.json({ success: true })
}
