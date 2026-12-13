import { NextRequest, NextResponse } from 'next/server'
import { requestUser } from '@/lib/auth/request-user'
import { scoreOwnedOrbit } from '@/lib/exec/owned'

// Re-score every contact in one orbit. Signed-in owner of the orbit only (2026-12-13).
export async function POST(req: NextRequest) {
  const user = await requestUser(req)
  if (!user?.userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { orbitId } = await req.json().catch(() => ({}))
  if (!orbitId) return NextResponse.json({ error: 'orbitId required' }, { status: 400 })
  const r = await scoreOwnedOrbit(user.userId, orbitId)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  if (!r.scored) return NextResponse.json({ scored: 0 })
  return NextResponse.json({ success: true, scored: r.scored })
}
