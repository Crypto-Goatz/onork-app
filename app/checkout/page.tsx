'use client'

/**
 * /checkout — the full 0nCore checkout (Mike 2026-12-03: "integrate a full checkout experience").
 *
 * Pick a plan and monthly or yearly, see exactly what is due today and after the trial, then continue to Stripe with the
 * account's email filled in. Paying creates the customer's CRM account with 0n3 installed (the CRM's SaaS plans, see
 * lib/pricing.ts SALE_LINKS); /api/billing/saas-sync then records the plan on this 0nCore account. Signed-out visitors
 * sign in or create an account first and come straight back here.
 */
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Check, Lock, ShieldCheck, Sparkles, CreditCard, Building2, Mail, Loader2, RefreshCw } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { TIERS, PAID_SLUGS, TRIAL_DAYS, periodCents, isPaidSlug, soldInterval, yearlyOnSale, type BillingInterval, type TierSlug } from '@/lib/pricing'

const money = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0 })}`

export default function CheckoutPage() {
  const [plan, setPlan] = useState<TierSlug>('pro')
  const [interval, setInterval] = useState<BillingInterval>('month')
  const [email, setEmail] = useState<string | null | undefined>(undefined)
  const [going, setGoing] = useState(false)
  const [sync, setSync] = useState<{ busy: boolean; text: string }>({ busy: false, text: '' })

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const p = q.get('plan'); if (isPaidSlug(p)) setPlan(p)
    if (q.get('interval') === 'year') setInterval('year')
    createClient().auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? null)).catch(() => setEmail(null))
  }, [])

  const tier = useMemo(() => TIERS.find((t) => t.slug === plan)!, [plan])
  // Pro has no yearly price on sale (lib/pricing.ts yearlyOnSale): asking for yearly Pro shows and sells monthly Pro.
  const billed = soldInterval(plan, interval)
  const cents = periodCents(plan, billed) ?? 0
  const firstCharge = useMemo(() => {
    const d = new Date(Date.now() + TRIAL_DAYS * 86_400_000)
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  }, [])

  const choose = (slug: TierSlug) => {
    setPlan(slug)
    const u = new URL(window.location.href); u.searchParams.set('plan', slug); window.history.replaceState({}, '', u)
  }
  const flip = (i: BillingInterval) => {
    setInterval(i)
    const u = new URL(window.location.href); u.searchParams.set('interval', i); window.history.replaceState({}, '', u)
  }
  const checkPlan = async () => {
    setSync({ busy: true, text: '' })
    try {
      const r = await fetch('/api/billing/saas-sync', { method: 'POST' })
      const d = await r.json().catch(() => ({}))
      setSync({ busy: false, text: d.applied ? `You're on ${String(d.tier).replace(/^./, (c: string) => c.toUpperCase())}. It's live on your account now.` : d.reason || d.error || 'No 0nCore plan found on your email yet. Give it a minute after paying, then check again.' })
    } catch (e) { setSync({ busy: false, text: (e as Error).message }) }
  }

  return (
    <div className="min-h-screen bg-[#0d1117] text-white antialiased">
      <header className="border-b border-white/[0.06]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" aria-label="0nCore home" className="flex items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/0ncore-logo-dark.png" alt="0nCore" className="h-8 w-auto" />
          </Link>
          <span className="flex items-center gap-2 text-sm text-white/60"><Lock className="h-4 w-4 text-[#6EE05A]" aria-hidden /> Secure checkout</span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="min-w-0 space-y-8">
          <div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Choose your 0nCore plan</h1>
            <p className="mt-2 max-w-2xl text-white/60">Every plan starts with a {TRIAL_DAYS}-day free trial. Nothing is charged today. You get your own CRM account with 0n3 already installed.</p>
          </div>

          <div className="inline-flex rounded-full border border-white/10 bg-white/[0.03] p-1" role="radiogroup" aria-label="Billing">
            {(['month', 'year'] as BillingInterval[]).map((i) => (
              <button key={i} type="button" role="radio" aria-checked={interval === i} onClick={() => flip(i)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${interval === i ? 'bg-[#6EE05A] text-[#0d1117]' : 'text-white/70 hover:text-white'}`}>
                {i === 'month' ? 'Monthly' : 'Yearly · 2 months free (Agency, Enterprise)'}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Plan">
            {PAID_SLUGS.map((slug) => {
              const t = TIERS.find((x) => x.slug === slug)!
              const iv = soldInterval(slug, interval); const c = periodCents(slug, iv) ?? 0
              const on = plan === slug
              return (
                <button key={slug} type="button" role="radio" aria-checked={on} onClick={() => choose(slug)}
                  className={`relative rounded-2xl border p-5 text-left transition ${on ? 'border-[#6EE05A] bg-[#6EE05A]/[0.06] shadow-[0_0_0_3px_rgba(110,224,90,0.15)]' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}>
                  {t.highlight && <span className="absolute right-4 top-4 rounded-full bg-[#6EE05A]/15 px-2 py-0.5 text-xs font-semibold text-[#6EE05A]">Most popular</span>}
                  <div className="text-lg font-bold">{t.name}</div>
                  <div className="mt-1 text-2xl font-black">{money(c)}<span className="text-sm font-medium text-white/50"> / {iv === 'year' ? 'year' : 'month'}</span></div>{interval === 'year' && !yearlyOnSale(slug) && <div className="text-xs text-white/50">Monthly only</div>}
                  <p className="mt-2 text-sm text-white/60">{t.tagline}</p>
                </button>
              )
            })}
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Sparkles className="h-5 w-5 text-[#6EE05A]" aria-hidden /> What {tier.name} includes</h2>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {tier.features.map((f) => <li key={f} className="flex gap-2 text-sm text-white/80"><Check className="mt-0.5 h-4 w-4 flex-none text-[#6EE05A]" aria-hidden />{f}</li>)}
            </ul>
          </div>
        </section>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 shadow-2xl shadow-black/40">
            <h2 className="text-lg font-bold">Order summary</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-white/60">Plan</dt><dd className="font-semibold">0nCore {tier.name}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/60">Billing</dt><dd>{billed === 'year' ? 'Yearly' : 'Monthly'}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/60">Free trial</dt><dd>{TRIAL_DAYS} days</dd></div>
              <div className="flex justify-between gap-4 border-t border-white/10 pt-3"><dt className="font-semibold">Due today</dt><dd className="text-xl font-black text-[#6EE05A]">$0</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/60">Then</dt><dd className="text-right">{money(cents)} / {billed === 'year' ? 'year' : 'month'}<br /><span className="text-white/50">from {firstCharge}</span></dd></div>
            </dl>

            <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-3 text-sm">
              {email === undefined && <span className="flex items-center gap-2 text-white/50"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking your account…</span>}
              {email && <span className="flex items-center gap-2 text-white/80"><Mail className="h-4 w-4 text-[#6EE05A]" aria-hidden /> {email}</span>}
              {email === null && <span className="text-white/70">You&apos;ll sign in or create your free 0nCore account first, then come right back here.</span>}
            </div>

            <a href={`/api/billing/saas-start?plan=${plan}&interval=${billed}`} onClick={() => setGoing(true)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#6EE05A] px-4 py-3 text-center font-bold text-[#0d1117] transition hover:brightness-110">
              {going ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CreditCard className="h-4 w-4" aria-hidden />}
              {email === null ? 'Sign in and continue' : 'Start my free trial'}
            </a>
            <p className="mt-3 flex items-start gap-2 text-xs text-white/50"><ShieldCheck className="mt-0.5 h-4 w-4 flex-none" aria-hidden /> Card details are entered on Stripe&apos;s secure page. 0nCore never sees your card number.</p>

            <ol className="mt-6 space-y-3 border-t border-white/10 pt-5 text-sm text-white/70">
              <li className="flex gap-3"><span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#6EE05A]/15 text-xs font-bold text-[#6EE05A]">1</span>Start your trial on Stripe.</li>
              <li className="flex gap-3"><span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#6EE05A]/15 text-xs font-bold text-[#6EE05A]">2</span><span className="flex-1">Your CRM account is created with 0n3 installed, and your login arrives by email.</span><Building2 className="h-4 w-4 flex-none text-white/40" aria-hidden /></li>
              <li className="flex gap-3"><span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#6EE05A]/15 text-xs font-bold text-[#6EE05A]">3</span>Come back here and press &ldquo;I&apos;ve paid&rdquo; to switch on your plan in 0nCore.</li>
            </ol>
            {email && (
              <button type="button" onClick={checkPlan} disabled={sync.busy}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white/80 transition hover:border-[#6EE05A]/60 disabled:opacity-60">
                {sync.busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />} I&apos;ve paid, switch on my plan
              </button>
            )}
            {sync.text && <p className="mt-3 rounded-lg bg-white/[0.04] p-3 text-sm text-white/80" role="status">{sync.text}</p>}
          </div>
          <p className="mt-4 text-center text-xs text-white/40">Want to look around first? <Link href="/signup" className="text-[#6EE05A] hover:underline">Start free</Link> · <Link href="/pricing" className="hover:underline">Compare plans</Link></p>
        </aside>
      </main>
    </div>
  )
}
