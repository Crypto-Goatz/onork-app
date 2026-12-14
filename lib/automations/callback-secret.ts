/**
 * Per-automation callback secret (2026-12-13).
 *
 * The flow step that calls back into /api/flows/callback/run-capability
 * carries this value in its params, and flow step params are stored and shown
 * back to the automation's owner. It used to be the global secret (falling back
 * to INTERNAL_DISPATCH_SECRET, which unlocks internal routes). Now each
 * automation gets its own value, derived from the base secret and its id, so a
 * copy of one flow's params opens that one callback and nothing else.
 */
import crypto from 'node:crypto'
import { safeEqual } from '@/lib/security/guards'

function base(): string {
  return process.env.FLOW_CALLBACK_SECRET || process.env.INTERNAL_DISPATCH_SECRET || ''
}

export function callbackSecretFor(workflowId: string): string {
  const b = base()
  if (!b || !workflowId) return ''
  return crypto.createHmac('sha256', b).update(`flow-callback:${workflowId}`).digest('hex')
}

/** Accepts the per-automation value; the old shared value only for flows activated before today. */
export function callbackSecretValid(got: string, workflowId: string): boolean {
  if (!got) return false
  const derived = callbackSecretFor(workflowId)
  if (derived && safeEqual(got, derived)) return true
  const legacy = base()
  return Boolean(legacy) && safeEqual(got, legacy)
}
