import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { clientAppsFor, CLIENT_APPS_WORDS } from '@/lib/client-apps'

/**
 * /build — AI-built client apps (Mike 2026-12-13: only on an active 0nCore subscription that offers them, the top tier).
 *
 * This was a local "App Builder" stub (module toggles and an alert() export) open to anyone. Client apps are built inside
 * the CRM by 0n3 (Builder → Build an app), and 0n3 refuses every build below 0nCore Enterprise on its own server. This page
 * only says which side of that line the signed-in person is on, asking 0n3 by email (lib/client-apps.ts).
 */
export const dynamic = 'force-dynamic'
export const metadata = { title: 'Client apps — 0nCORE', robots: { index: false, follow: false } }

export default async function Page() {
  let email: string | null = null
  try {
    const supabase = await createClient()
    email = (await supabase.auth.getUser()).data.user?.email ?? null
  } catch { /* signed out */ }
  const v = await clientAppsFor(email)

  return (
    <main className="min-h-screen bg-[#0a0a0f] px-4 py-16 text-white">
      <div className="mx-auto max-w-2xl space-y-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7ed957]">Client apps</p>
        <h1 className="text-3xl font-bold sm:text-4xl">Describe an app. It is built in your CRM.</h1>
        <p className="text-white/70">
          A branded app your customers sign in to: bookings, payments, courses, member areas. 0n3 builds it inside your CRM
          from a description, with a live preview before anything is published.
        </p>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          {v.clientApps ? (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Your account has client apps.</h2>
              <p className="text-sm text-white/70">
                Open your CRM, then 0n3 in the menu, then Builder → Build an app. Every build runs there, inside the sub-account
                the app belongs to.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">{CLIENT_APPS_WORDS}</h2>
              <p className="text-sm text-white/70">
                {email
                  ? v.verified
                    ? 'This account is not on it, so client apps cannot be built here. Apps your sub-accounts already have keep working.'
                    : v.reason
                  : 'Sign in to see whether your account has it.'}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/pricing" className="rounded-full bg-[#7ed957] px-5 py-2 text-sm font-semibold text-black">See the plans</Link>
                {!email && <Link href="/login?next=/build" className="rounded-full border border-white/20 px-5 py-2 text-sm font-semibold">Sign in</Link>}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
