import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { onSubscriptionEvent, verifyWebhook } from '@/lib/saas/crm-modules-server'

/**
 * POST /api/crm/modules/webhook — Stripe tells us a module subscription changed (renewed, failed, cancelled, edited in
 * the dashboard). The account's CRM products follow the subscription's lines; a cancelled one drops to the base.
 * Signed with STRIPE_CRM_MODULES_WEBHOOK_SECRET. Events for other apps are acknowledged and ignored.
 */
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const raw = await req.text()
  const ev = verifyWebhook(raw, req.headers.get('stripe-signature'))
  if (!ev) return NextResponse.json({ error: 'bad signature' }, { status: 400 })
  if (!['customer.subscription.updated', 'customer.subscription.deleted'].includes(ev.type)) return NextResponse.json({ ignored: true })
  try {
    return NextResponse.json({ ok: true, ...(await onSubscriptionEvent(ev.data.object as Stripe.Subscription)) })
  } catch (e) {
    console.error('[crm/modules] webhook', e)
    // A 500 makes Stripe retry, which is what we want when the CRM was briefly unreachable.
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
