// @ts-nocheck
import Stripe from 'stripe'
import { createClient } from '@/lib/supabase/server'
import { isOwnerEmail } from '@/lib/owner'

function getStripe() {
  return new Stripe(process.env.STRIPE_SECRET_KEY || '')
}

// POST — Create a checkout session with marketplace split
// Charges the buyer, sends payment to the connected account, keeps application fee
export async function POST(req: Request) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  // Stripe Connect selling is not open to customers yet: nothing in the app
  // calls these routes, and each call creates platform-liable Stripe objects.
  // Owner only until the vendor flow exists (2026-12-13).
  if (!isOwnerEmail(user.email)) return Response.json({ error: 'Not found.' }, { status: 404 })

  const {
    connected_account_id,  // The seller's Stripe Connect account
    product_name,
    amount_cents,           // Total amount in cents
    application_fee_cents,  // Platform's cut in cents
    currency,
    success_url,
    cancel_url,
    metadata,
  } = await req.json()

  if (!connected_account_id || !amount_cents) {
    return Response.json({ error: 'connected_account_id and amount_cents required' }, { status: 400 })
  }

  const session = await getStripe().checkout.sessions.create({
      // ONE 0n ACCOUNT: client_reference_id is the durable link between this
      // payment and the 0n user, surfaced on the session, the dashboard row,
      // the webhook and every export. Only 8 of 659 historic sessions carried
      // one, which is why nothing sold so far can be attributed without
      // guessing from an email.
      client_reference_id: user.id,
    // Prefill the buyer's email. Every abandonment then arrives as a
    // recoverable lead instead of an anonymous ghost session — the cheapest
    // conversion fix available, and it costs one line. (Dex, seq 67.)
    customer_email: user.email ?? undefined,
    mode: 'payment',
    payment_method_types: ['card'],
    line_items: [{
      price_data: {
        currency: currency || 'usd',
        product_data: {
          name: product_name || 'Marketplace Purchase',
        },
        unit_amount: amount_cents,
      },
      quantity: 1,
    }],
    payment_intent_data: {
      application_fee_amount: application_fee_cents || Math.round(amount_cents * 0.10), // Default 10% platform fee
      transfer_data: {
        destination: connected_account_id,
      },
    },
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?purchase=success`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?purchase=cancelled`,
    metadata: {
      buyer_user_id: user.id,
      // Alias the webhook's resolver already understands, so attribution
      // survives even if client_reference_id is lost in a Stripe-side edit.
      buyer_id: user.id,
      seller_account_id: connected_account_id,
      // Server-built only. The Stripe webhook acts on metadata (wallet, plan,
      // entitlements), so a caller's keys must never reach it (2026-12-13).
      kind: 'marketplace_purchase',
    },
  })

  return Response.json({ url: session.url, session_id: session.id })
}
