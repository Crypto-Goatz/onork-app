/**
 * GET /api/billing/saas-start?plan=pro&interval=month|year — the "Continue to payment" step of /checkout.
 * Signed out → /login, back to the checkout afterwards. Signed in → the plan's Stripe payment link with the account's email
 * filled in (the CRM makes the sub-account from it, so it must be the email they sign in with) and the user id as reference.
 */
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { SALE_LINKS, isPaidSlug, soldInterval, type BillingInterval } from '@/lib/pricing'

export async function GET(req: NextRequest) {
  const plan = req.nextUrl.searchParams.get('plan')
  const asked: BillingInterval = req.nextUrl.searchParams.get('interval') === 'year' ? 'year' : 'month'
  // Only plans on sale (Pro, Agency, Enterprise); Starter and anything else go back to the price list.
  if (!isPaidSlug(plan)) return NextResponse.redirect(new URL('/pricing', req.url))
  const interval = soldInterval(plan, asked) // no yearly Pro: a yearly request is the monthly link
  const supabase = await createServerClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user?.email) {
    const back = `/checkout?plan=${plan}&interval=${interval}`
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(back)}`, req.url))
  }
  const link = new URL(SALE_LINKS[plan][interval])
  link.searchParams.set('prefilled_email', user.email.trim().toLowerCase())
  link.searchParams.set('client_reference_id', user.id)
  return NextResponse.redirect(link.toString())
}
