import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createSessionClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const orderId = url.searchParams.get('order_id')
  const sessionId = url.searchParams.get('session_id')
  const buyerEmail = url.searchParams.get('buyer_email')
  const buyerUserId = url.searchParams.get('buyer_user_id')

  if (!orderId && !sessionId && !buyerEmail && !buyerUserId) {
    return NextResponse.json({
      error: 'order_id, session_id, buyer_email, or buyer_user_id required',
    }, { status: 400 })
  }

  const supabase = getSupabase()
  // What a holder of an order or checkout id may see: its status and what was
  // delivered. Never the buyer's email, name, Stripe ids or metadata (2026-12-13).
  const PUBLIC_FIELDS = 'id, status, amount_cents, currency, deliverable, created_at, fulfilled_at, ucp_products(slug, name, fulfillment_type)'

  if (orderId || sessionId) {
    const q = supabase.from('ucp_orders').select(PUBLIC_FIELDS)
    const { data, error } = orderId
      ? await q.eq('id', orderId).maybeSingle()
      : await q.eq('stripe_session_id', sessionId as string).maybeSingle()
    if (error || !data) return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    return NextResponse.json({ order: data })
  }

  // A list of orders is the signed-in buyer's own, matched on their account id
  // or their verified email — never on an id or address someone typed.
  const sb = await createSessionClient()
  const user = (await sb.auth.getSession()).data.session?.user ?? null
  if (!user) return NextResponse.json({ error: 'Sign in to see your orders.' }, { status: 401 })
  const email = (user.email || '').trim().toLowerCase()

  const cols = 'id, product_id, buyer_email, buyer_name, amount_cents, currency, status, deliverable, created_at, fulfilled_at, ucp_products(slug, name, fulfillment_type)'
  const [byId, byEmail] = await Promise.all([
    supabase.from('ucp_orders').select(cols).eq('buyer_user_id', user.id).order('created_at', { ascending: false }).limit(50),
    email ? supabase.from('ucp_orders').select(cols).eq('buyer_email', email).order('created_at', { ascending: false }).limit(50) : Promise.resolve({ data: [], error: null }),
  ])
  if (byId.error) return NextResponse.json({ error: byId.error.message }, { status: 500 })
  const seen = new Set<string>()
  const data = [...(byId.data || []), ...((byEmail.data as typeof byId.data) || [])]
    .filter((o) => (seen.has(o.id as string) ? false : (seen.add(o.id as string), true)))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))

  return NextResponse.json({
    orders: data,
    count: data.length,
  })
}

export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}
