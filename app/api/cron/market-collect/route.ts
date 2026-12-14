/**
 * GET /api/cron/market-collect — runs every 6 hours.
 * Pulls freelance listings from Upwork RSS, Reddit r/forhire + r/freelance,
 * HackerNews Who is Hiring, and stub sources, into market_listings.
 */

import { isCronRequest, cronUnauthorized } from '@/lib/security/guards'
import { verifyAdmin } from '@/lib/admin-gate'
import { NextRequest, NextResponse } from 'next/server'
import { collectAll } from '@/lib/market-intel/collectors'

export const runtime = 'nodejs'
export const maxDuration = 300

function isAuthed(req: NextRequest): boolean {
  if (req.headers.get('x-vercel-cron') === '1') return true
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const auth = req.headers.get('authorization') || ''
  return auth === `Bearer ${secret}`
}

export async function GET(req: NextRequest) {
  // Vercel cron (Bearer CRON_SECRET) or a signed-in admin only (2026-12-13).
  if (!isCronRequest(req) && !(await verifyAdmin()).ok) return cronUnauthorized()
  if (!isAuthed(req)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  const startedAt = Date.now()
  const results = await collectAll()
  const totals = results.reduce(
    (acc, r) => ({ collected: acc.collected + r.collected, inserted: acc.inserted + r.inserted }),
    { collected: 0, inserted: 0 }
  )

  return NextResponse.json({
    ok: true,
    duration_ms: Date.now() - startedAt,
    totals,
    results,
  })
}
