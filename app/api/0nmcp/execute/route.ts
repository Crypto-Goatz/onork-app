import { NextRequest, NextResponse } from 'next/server'
import { verifyAdmin } from '@/lib/admin-gate'
import { execute } from '@/lib/0nmcp-client'

export async function POST(request: NextRequest) {
  // HOUSE ACCOUNT ONLY (2026-12-12). The 0nMCP server runs every task on its
  // own (house) connections, whoever asks — the same reason /api/0nmcp/mcp
  // tools/call is admin-gated. A person's own account is served by /api/mcp.
  const gate = await verifyAdmin()
  if (!gate.ok) {
    return NextResponse.json({ error: gate.userId ? 'Admins only.' : 'Unauthorized' }, { status: gate.userId ? 403 : 401 })
  }

  try {
    const { task } = await request.json()
    if (!task || typeof task !== 'string') {
      return NextResponse.json({ error: 'task is required' }, { status: 400 })
    }

    const result = await execute(task)
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Execution failed'
    return NextResponse.json({ status: 'failed', message }, { status: 502 })
  }
}
