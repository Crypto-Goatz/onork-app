/**
 * GET /api/billing/subscribe?tier=pro|agency|enterprise
 *
 * An old subscribe link. Plans are sold one way now (2026-12-13): /checkout, which hands the buyer to the CRM's own
 * checkout for that plan and so creates their CRM account with 0n3 in it. This path used to open a separate Stripe
 * subscription that never created a CRM account, so it now forwards to /checkout for a plan on sale and to /pricing for
 * anything else (Starter included: it is off sale).
 */
import { NextRequest, NextResponse } from 'next/server'
import { PAID_SLUGS, type TierSlug } from '@/lib/pricing'

export async function GET(req: NextRequest) {
  const tier = req.nextUrl.searchParams.get('tier') as TierSlug | null
  if (tier === 'free') return NextResponse.redirect(new URL('/signup', req.url))
  if (tier && PAID_SLUGS.includes(tier)) return NextResponse.redirect(new URL(`/checkout?plan=${tier}`, req.url))
  return NextResponse.redirect(new URL('/pricing', req.url))
}
