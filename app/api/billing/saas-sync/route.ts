/**
 * POST /api/billing/saas-sync — after paying for a 0nCore plan, read it back from the CRM and apply it to this account.
 * Safe to call any time: it only ever writes what the CRM says this email is subscribed to.
 */
import { NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { syncSaasPlan } from '@/lib/billing/saas-plan'

export async function POST() {
  const supabase = await createServerClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user?.email) return NextResponse.json({ ok: false, error: 'Sign in first.' }, { status: 401 })
  const r = await syncSaasPlan(user.id, user.email)
  return NextResponse.json(r, { status: r.ok ? 200 : 502 })
}
