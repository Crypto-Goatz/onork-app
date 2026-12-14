import { NextRequest, NextResponse } from 'next/server'
import { scoreContact } from '@/lib/exec/formula-runtime'
import { requestUser } from '@/lib/auth/request-user'
import { ownsContact } from '@/lib/exec/owned'

// Re-score one contact. Signed-in owner of the contact only (2026-12-13).
export async function POST(req: NextRequest) {
  const user = await requestUser(req)
  if (!user?.userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { contactId } = await req.json().catch(() => ({}))
  if (!contactId) return NextResponse.json({ error: 'contactId required' }, { status: 400 })
  if (!(await ownsContact(user.userId, contactId))) {
    return NextResponse.json({ error: 'contact not found' }, { status: 404 })
  }
  await scoreContact(contactId)
  return NextResponse.json({ success: true })
}
