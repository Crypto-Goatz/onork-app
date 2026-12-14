import { NextRequest, NextResponse } from 'next/server'
import { drAdmin } from '@/lib/dr/admin'
import { verifyAdmin } from '@/lib/admin-gate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Admins only (2026-12-12): with no session, anyone could switch off any
  // site's tracking by row id. The only caller is the admin page.
  const gate = await verifyAdmin()
  if (!gate.ok) {
    return NextResponse.json(
      { ok: false, error: gate.userId ? 'Admins only.' : 'Please sign in first.' },
      { status: gate.userId ? 403 : 401 },
    )
  }

  const { id } = await params
  if (!id) {
    return NextResponse.json({ ok: false, error: 'id required' }, { status: 400 })
  }

  // Soft-deactivate so historical events keep their site_id reference. The
  // tracking script will start failing the domain-lock check once is_active
  // is false because /api/dr/script/[siteId].js refuses to serve.
  const { error } = await drAdmin()
    .from('dr_domains')
    .update({ is_active: false })
    .eq('id', id)

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
