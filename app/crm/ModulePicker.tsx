'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, ArrowRight, Check, Info, Loader2, Lock, Minus, Plus, RotateCcw, Sparkles, Zap,
  AtSign, Bot, CalendarClock, ClipboardList, Globe, GraduationCap, Handshake, LayoutGrid, Mail, MapPin, Megaphone,
  MessageSquareText, MessagesSquare, Newspaper, PhoneMissed, QrCode, Receipt, SquareKanban, Star, Users, Workflow,
  type LucideIcon,
} from 'lucide-react'
import { useSso, authHeaders } from './useSso'
import { normalizeSelection, withoutModule, diffSelection, priceSelection, applyPriceOverrides, reachesTier, type TierOffer } from '@/lib/saas/crm-modules'
import { track } from '@/lib/track'

/**
 * Pick your CRM, one module at a time.
 *
 * The account's current modules are the starting point, not an empty cart: what someone is changing is their plan, so
 * the page shows what they have, what they are adding, what they are dropping, and what the month costs before and
 * after. Repricing happens here in the browser from the same catalogue the server prices with, so the total never
 * lags the click.
 *
 * A downgrade hides parts of the CRM the account may already use (a funnel, a workflow, a course). That is the one
 * thing that can cost a customer work, so it is named product by product and has to be confirmed before it applies.
 */

interface Mod {
  key: string; name: string; icon: string; blurb: string; category: string; priceCents: number
  requires: string[]; base: boolean; usageBilled: boolean; enforcedBy: 'products' | 'ceiling_plan'; products: string[]
}
interface Account { locationId: string; canChange: boolean; modules: string[]; source: string; monthlyCents: number; readError?: string }

const money = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`
/** What the tiers carry that modules never do, in the words a customer would use. */
const TIER_EXTRAS = ['client portal', 'custom objects and reports', 'documents and contracts', 'webinars', 'online stores', 'loyalty', 'your branded mobile app']
/** Module icons by the name the catalogue gives (lib/saas/crm-modules.ts). Imported one by one so the bundle stays small. */
const ICONS: Record<string, LucideIcon> = {
  AtSign, Bot, CalendarClock, ClipboardList, Globe, GraduationCap, Handshake, LayoutGrid, Mail, MapPin, Megaphone,
  MessageSquareText, MessagesSquare, Newspaper, PhoneMissed, QrCode, Receipt, SquareKanban, Star, Users, Workflow,
}

/** The module's branded tile: its icon on 0nCore green, solid when the module is on. */
function ModuleIcon({ name, on }: { name: string; on: boolean }) {
  const Icon = ICONS[name] ?? LayoutGrid
  return (
    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${on ? 'bg-[color:var(--oc-green-d)] text-white' : 'bg-[color:var(--oc-green)]/12 text-[color:var(--oc-green-d)]'}`}>
      <Icon className="h-[18px] w-[18px]" aria-hidden />
    </span>
  )
}

const ORDER = ['Base', 'Conversations', 'Marketing', 'Sales', 'Payments', 'Sites', 'Automation', 'Content', 'Growth', 'AI']

export default function ModulePicker() {
  const sso = useSso()
  const [catalogue, setCatalogue] = useState<Mod[] | null>(null)
  const [account, setAccount] = useState<Account | null>(null)
  const [live, setLive] = useState(false)
  const [runs, setRuns] = useState(100)
  const [tier, setTier] = useState<TierOffer | null>(null)
  const [picked, setPicked] = useState<string[]>(normalizeSelection([]))
  const [reviewing, setReviewing] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null)

  useEffect(() => {
    if (sso.state === 'pending') return
    let on = true
    fetch('/api/crm/modules', { headers: authHeaders(sso.token), cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (!on) return
        setCatalogue(j.catalogue); setLive(!!j.live); setAccount(j.account)
        if (j.runsIncluded) setRuns(j.runsIncluded)
        if (j.tier) setTier(j.tier)
        if (j.account?.modules) setPicked(normalizeSelection(j.account.modules))
        track('modules_view', { authed: !!j.account, modules: j.account?.modules?.length ?? 0 })
      })
      .catch(() => on && setMsg({ tone: 'err', text: 'The module list did not load. Reload the page to try again.' }))
    return () => { on = false }
  }, [sso.state, sso.token])

  // Back from Stripe Checkout: switch the paid modules on.
  useEffect(() => {
    if (sso.state !== 'authed') return
    const sp = new URLSearchParams(window.location.search)
    const sessionId = sp.get('session_id')
    if (sp.get('canceled')) setMsg({ tone: 'warn', text: 'Checkout was closed, so nothing changed.' })
    if (!sessionId) return
    setBusy(true)
    fetch('/api/crm/modules/confirm', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders(sso.token) }, body: JSON.stringify({ sessionId }) })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error); return j })
      .then((j) => { setPicked(j.modules); setAccount((a) => (a ? { ...a, modules: j.modules } : a)); setMsg({ tone: 'ok', text: 'Paid. Your new modules are switched on in the CRM.' }) })
      .catch((e) => setMsg({ tone: 'err', text: e.message }))
      .finally(() => setBusy(false))
  }, [sso.state, sso.token])

  const prices = useMemo(() => applyPriceOverrides(Object.fromEntries((catalogue ?? []).map((m) => [m.key, m.priceCents]))), [catalogue])
  const current = useMemo(() => normalizeSelection(account?.modules ?? []), [account])
  const diff = useMemo(() => diffSelection(current, picked), [current, picked])
  const before = useMemo(() => priceSelection(current, prices).monthlyCents, [current, prices])
  const after = useMemo(() => priceSelection(picked, prices).monthlyCents, [picked, prices])
  const changed = diff.adding.length + diff.removing.length > 0
  // Past the tier's price the pick is offered the tier instead: modules never add up to a cheaper Pro.
  const overTier = !!tier && reachesTier(after, tier)
  const byKey = useMemo(() => new Map((catalogue ?? []).map((m) => [m.key, m])), [catalogue])
  const groups = useMemo(() => ORDER.map((c) => [c, (catalogue ?? []).filter((m) => m.category === c)] as const).filter(([, l]) => l.length), [catalogue])

  const toggle = (m: Mod) => {
    if (m.base) return
    setReviewing(false); setConfirmOff(false); setMsg(null)
    setPicked((p) => (p.includes(m.key) ? withoutModule(m.key, p) : normalizeSelection([...p, m.key])))
  }

  async function apply() {
    if (!account) return
    setBusy(true); setMsg(null)
    try {
      const r = await fetch('/api/crm/modules', { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders(sso.token) }, body: JSON.stringify({ modules: picked, action: 'apply', confirmRemovals: confirmOff }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || 'The change did not go through.')
      track('modules_change', { mode: j.mode, adding: diff.adding.length, removing: diff.removing.length, monthly_cents: after })
      if (j.mode === 'checkout') { window.open(j.url, '_blank', 'noopener'); setMsg({ tone: 'ok', text: 'Checkout opened in a new tab. Your modules switch on as soon as the payment goes through.' }); return }
      if (j.mode === 'dry_run') { setMsg({ tone: 'warn', text: `Preview mode: nothing was charged and nothing in the CRM changed. Live, this would bill ${money(after)} a month and switch ${diff.productsOn.length} CRM features on and ${diff.productsOff.length} off.` }); return }
      setAccount((a) => (a ? { ...a, modules: j.next, monthlyCents: after } : a)); setReviewing(false); setConfirmOff(false)
      setMsg(j.refused?.length
        ? { tone: 'warn', text: `Your plan is updated. The CRM did not accept ${j.refused.join(', ')}, so those stay off until it is fixed.` }
        : { tone: 'ok', text: `Done. You now pay ${money(after)} a month, and the CRM shows exactly what you picked.` })
    } catch (e) {
      setMsg({ tone: 'err', text: (e as Error).message })
    } finally { setBusy(false) }
  }

  const standalone = sso.state !== 'pending' && !account

  return (
    <div className="oncore-app min-h-screen">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[color:var(--oc-border)] bg-[color:var(--oc-card)]/90 px-4 py-3 backdrop-blur-md sm:px-6">
        <img src="/brand/0ncore-logo-light.png" alt="0nCORE" className="h-[26px] w-auto shrink-0 object-contain" />
        <div className="truncate text-[12px] font-medium text-[color:var(--oc-text)]/75">Your CRM modules</div>
        {!live && <span className="oc-chip ml-auto border border-[color:var(--oc-amber)]/40 bg-[color:var(--oc-amber)]/10 px-2.5 py-1 text-[10.5px] font-semibold text-[color:var(--oc-amber)]">Preview mode</span>}
      </header>

      <main className="mx-auto max-w-4xl p-4 pb-40 sm:p-6 sm:pb-40">
        <h1 className="text-[20px] font-bold text-[color:var(--oc-ink)]">Pay only for the parts of the CRM you use</h1>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-[color:var(--oc-text)]/70">
          Every CRM feature is a module. Add one or drop one at any time, and the change shows up in your CRM right away. Upgrades are prorated to the day.
          Every module plan includes {runs.toLocaleString('en-US')} runs a month{tier ? `; ${tier.name} and up include more` : ''}.
        </p>

        {standalone && (
          <p className="mt-4 flex gap-2 rounded-lg bg-[color:var(--oc-amber)]/10 px-3 py-2 text-[12px] leading-relaxed text-[color:var(--oc-text)]/80">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--oc-amber)]" />
            Open this page from the menu inside your CRM to change your own account. Here you can price any combination.
          </p>
        )}
        {account?.readError && (
          <p className="mt-4 flex gap-2 rounded-lg bg-[color:var(--oc-amber)]/10 px-3 py-2 text-[12px] leading-relaxed text-[color:var(--oc-text)]/80">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--oc-amber)]" />
            Your current modules could not be read from the CRM ({account.readError}), so the list starts from the base.
          </p>
        )}
        {account && !account.canChange && (
          <p className="mt-4 flex gap-2 rounded-lg bg-[color:var(--oc-text)]/5 px-3 py-2 text-[12px] text-[color:var(--oc-text)]/75">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> An admin of this account can change its modules. You can still price a change here.
          </p>
        )}

        {!catalogue && !msg && (
          <div className="mt-10 flex items-center justify-center gap-2 text-[12.5px] text-[color:var(--oc-text)]/60"><Loader2 className="h-4 w-4 animate-spin" /> Loading your modules…</div>
        )}

        {groups.map(([cat, list]) => (
          <section key={cat} className="mt-5">
            <h2 className="oc-mono mb-1.5 text-[10px] font-bold uppercase tracking-[.14em] text-[color:var(--oc-text)]/45">{cat}</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {list.map((m) => {
                const on = picked.includes(m.key)
                const had = current.includes(m.key)
                const tag = on && !had ? 'Adding' : !on && had ? 'Removing' : null
                const needs = m.requires.map((r) => byKey.get(r)?.name).filter(Boolean)
                return (
                  <button key={m.key} onClick={() => toggle(m)} disabled={m.base}
                    className={`rounded-xl border p-3.5 text-left transition-all disabled:cursor-default ${on ? 'border-[color:var(--oc-green-d)] bg-[color:var(--oc-green)]/[0.07]' : 'border-[color:var(--oc-border)] bg-[color:var(--oc-card)] hover:border-[color:var(--oc-text)]/30'}`}>
                    <div className="flex items-start gap-3">
                      <ModuleIcon name={m.icon} on={on} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="text-[12.5px] font-semibold text-[color:var(--oc-ink)]">{m.name}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="oc-mono text-[11px] text-[color:var(--oc-text)]/60">{money(m.priceCents)}/mo</span>
                            <span className={`flex h-4 w-4 items-center justify-center rounded-[5px] border ${on ? 'border-transparent bg-[color:var(--oc-green-d)] text-white' : 'border-[color:var(--oc-border)]'}`}>
                              {on ? <Check className="h-3 w-3" /> : <Plus className="h-2.5 w-2.5 text-[color:var(--oc-text)]/40" />}
                            </span>
                          </span>
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-[color:var(--oc-text)]/60">{m.blurb}</span>
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          {m.base && <span className="oc-chip bg-[color:var(--oc-text)]/5 px-2 py-0.5 text-[10px] text-[color:var(--oc-text)]/60">Always included</span>}
                          {tag && <span className={`oc-chip px-2 py-0.5 text-[10px] font-semibold ${tag === 'Adding' ? 'bg-[color:var(--oc-green)]/15 text-[color:var(--oc-green-d)]' : 'bg-[color:var(--oc-red)]/10 text-[color:var(--oc-red)]'}`}>{tag}</span>}
                          {needs.length > 0 && <span className="oc-chip bg-[color:var(--oc-text)]/5 px-2 py-0.5 text-[10px] text-[color:var(--oc-text)]/60">Needs {needs.join(', ')}</span>}
                          {m.usageBilled && <span className="oc-chip bg-[color:var(--oc-text)]/5 px-2 py-0.5 text-[10px] text-[color:var(--oc-text)]/60">Texts, emails, calls or AI billed per use</span>}
                          {m.enforcedBy === 'ceiling_plan' && <span className="oc-chip bg-[color:var(--oc-text)]/5 px-2 py-0.5 text-[10px] text-[color:var(--oc-text)]/60">Switched on by your agency within a day</span>}
                        </span>
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        ))}

        {overTier && tier && (
          <section className="oc-card mt-6 border-l-4 border-l-[color:var(--oc-green-d)] p-4 sm:p-5">
            <h2 className="flex items-center gap-1.5 text-[13px] font-bold text-[color:var(--oc-ink)]">
              <Sparkles className="h-3.5 w-3.5 text-[color:var(--oc-green-d)]" /> {tier.name} costs less than this pick
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[color:var(--oc-text)]/80">
              These modules come to {money(after)} a month. {tier.name} is {money(tier.priceCents)} a month and includes every module here, plus{' '}
              {tier.runs.toLocaleString('en-US')} runs instead of {runs.toLocaleString('en-US')}, and {TIER_EXTRAS.join(', ')}.
            </p>
            <a href={tier.href} target="_blank" rel="noopener" onClick={() => track('modules_change', { mode: 'tier_offer', monthly_cents: after })}
              className="oc-btn mt-3 inline-flex items-center gap-2 px-4 py-2.5 text-[13px]">
              Get {tier.name} for {money(tier.priceCents)}/mo <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </section>
        )}

        {reviewing && changed && !overTier && (
          <section className="oc-card mt-6 p-4 sm:p-5">
            <h2 className="text-[13px] font-bold text-[color:var(--oc-ink)]">Your change</h2>
            <ul className="mt-2 space-y-1 text-[12.5px] text-[color:var(--oc-text)]/80">
              {diff.adding.map((k) => <li key={k} className="flex items-center gap-1.5"><Plus className="h-3 w-3 text-[color:var(--oc-green-d)]" /> {byKey.get(k)?.name} <span className="oc-mono ml-auto text-[11px]">+{money(prices.get(k) ?? 0)}</span></li>)}
              {diff.removing.map((k) => <li key={k} className="flex items-center gap-1.5"><Minus className="h-3 w-3 text-[color:var(--oc-red)]" /> {byKey.get(k)?.name} <span className="oc-mono ml-auto text-[11px]">-{money(prices.get(k) ?? 0)}</span></li>)}
            </ul>
            <p className="mt-3 text-[12px] text-[color:var(--oc-text)]/70">
              {account?.modules && current.length > 1 ? `Your monthly bill goes from ${money(before)} to ${money(after)}. Stripe prorates the difference on your next invoice.` : `You'll pay ${money(after)} a month, starting today.`}
            </p>
            {diff.productsOff.length > 0 && (
              <div className="mt-3 rounded-lg border border-[color:var(--oc-red)]/30 bg-[color:var(--oc-red)]/5 p-3">
                <p className="flex gap-1.5 text-[12px] font-semibold text-[color:var(--oc-ink)]"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--oc-red)]" /> These parts of your CRM will be hidden</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[color:var(--oc-text)]/75">
                  {diff.productsOff.join(', ')}. Anything you built there stays saved and comes back if you add the module again, but nobody can open it in the meantime.
                </p>
                <label className="mt-2 flex items-center gap-2 text-[12px] text-[color:var(--oc-ink)]">
                  <input type="checkbox" checked={confirmOff} onChange={(e) => setConfirmOff(e.target.checked)} /> Hide these parts of my CRM
                </label>
              </div>
            )}
          </section>
        )}

        {msg && (
          <p className={`mt-4 rounded-lg px-3 py-2 text-[12.5px] leading-relaxed ${msg.tone === 'ok' ? 'bg-[color:var(--oc-green)]/10 text-[color:var(--oc-green-d)]' : msg.tone === 'warn' ? 'bg-[color:var(--oc-amber)]/10 text-[color:var(--oc-text)]/85' : 'bg-[color:var(--oc-red)]/10 text-[color:var(--oc-red)]'}`}>{msg.text}</p>
        )}
      </main>

      {catalogue && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[color:var(--oc-border)] bg-[color:var(--oc-card)]/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3">
            <div>
              <p className="text-[11px] text-[color:var(--oc-text)]/55">{picked.length} module{picked.length === 1 ? '' : 's'}{changed ? ` · ${diff.adding.length} adding, ${diff.removing.length} removing` : ''}</p>
              <p className="text-[19px] font-bold leading-tight text-[color:var(--oc-ink)]">
                {money(after)}<span className="text-[12px] font-medium text-[color:var(--oc-text)]/55">/mo</span>
                {changed && account && <span className="ml-2 text-[11.5px] font-medium text-[color:var(--oc-text)]/55">now {money(before)}</span>}
              </p>
            </div>
            {changed && (
              <button onClick={() => { setPicked(current); setReviewing(false); setMsg(null) }} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[color:var(--oc-text)]/55 hover:text-[color:var(--oc-ink)]">
                <RotateCcw className="h-3 w-3" /> Undo changes
              </button>
            )}
            {overTier && tier ? (
              <a href={tier.href} target="_blank" rel="noopener" className="oc-btn ml-auto inline-flex items-center gap-2 px-4 py-2.5 text-[13px]">
                Get {tier.name} for {money(tier.priceCents)}/mo <ArrowRight className="h-3.5 w-3.5" />
              </a>
            ) : !reviewing ? (
              <button onClick={() => setReviewing(true)} disabled={!changed || !account} className="oc-btn ml-auto inline-flex items-center gap-2 px-4 py-2.5 text-[13px] disabled:opacity-40">
                Review change <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button onClick={apply} disabled={busy || !account?.canChange || (diff.productsOff.length > 0 && !confirmOff)} className="oc-btn ml-auto inline-flex items-center gap-2 px-4 py-2.5 text-[13px] disabled:opacity-40">
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                {current.length > 1 || !live ? 'Apply change' : 'Go to checkout'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
