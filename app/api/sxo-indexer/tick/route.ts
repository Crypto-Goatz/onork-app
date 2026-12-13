import { isCronRequest, cronUnauthorized } from '@/lib/security/guards'
/**
 * Cron tick — every 5 minutes (registered in vercel.json)
 *
 * Picks up to N domains where verified = true AND next_run_at < now()
 * and runs a submission for each. After a successful run, next_run_at
 * is reset to +24h. On failure, retried in 1 hour.
 */

import { NextRequest, NextResponse } from 'next/server'
import { getAdmin, runDomainSubmission } from '@/lib/sxo-indexer'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const BATCH_SIZE = 5
const PER_DOMAIN_TIMEOUT_MS = 8_000

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout ${ms}ms`)), ms)
    p.then((v) => { clearTimeout(t); resolve(v) }).catch((e) => { clearTimeout(t); reject(e) })
  })
}

export async function GET(req: NextRequest) {
  // Bearer CRON_SECRET only. x-vercel-cron and ?manual=1 are things anyone
  // can send (2026-12-13).
  if (!isCronRequest(req)) return cronUnauthorized()

  const admin = getAdmin()
  const now = new Date().toISOString()

  const { data: due } = await admin
    .from('sxo_indexer_domains')
    .select('id')
    .eq('verified', true)
    .eq('status', 'verified')
    .lt('next_run_at', now)
    .limit(BATCH_SIZE)

  const ids = (due || []).map(d => d.id)
  const results: Record<string, unknown>[] = []

  for (const id of ids) {
    try {
      const r = await runDomainSubmission(id)
      results.push({ domain_id: id, ...r })
    } catch (err) {
      results.push({
        domain_id: id,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }

  return NextResponse.json({
    tick_at: now,
    domains_processed: ids.length,
    results,
  })
}
