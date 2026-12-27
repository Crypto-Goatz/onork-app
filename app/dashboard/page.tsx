'use client'

/**
 * 0nCore home — the face. Everything on this screen comes from 0n3 through
 * /api/dashboard/on3 with the signed-in person's own token. Nothing here is a
 * sample: a section with no data says so.
 */
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowUpRight, Bot, Boxes, CornerDownLeft, FolderKanban, History, LayoutGrid, Loader2,
  LogOut, Monitor, Plug, Plus, RefreshCw, ShieldCheck, Sparkles,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface Project { name: string; slug: string; updated: string; sessions: number }
interface LeftOff { name: string; updated: string; by: string }
interface Recent { who: string; project: string; last: string; when: string; active: boolean }
interface Desk { machine: string; online: boolean; lastSeen: string }
interface Hub {
  connected: boolean; reason?: string; at?: string; name?: string; say?: string
  apps?: string[]; crm?: { name: string }[]; projects?: Project[]; leftOff?: LeftOff[]
  memoryCount?: number; sessionsSay?: string; recent?: Recent[]; desks?: Desk[]
}
interface Answer { ok: boolean; answer?: string; by?: string; cost?: string; ms?: number | null; error?: string }

const ON3 = 'https://0n3.app'
const CARD = 'bg-core-card border border-core-border rounded-xl p-5'
const BTN_PRIMARY = 'inline-flex items-center gap-2 bg-core-green text-core-bg text-sm font-medium rounded-lg px-4 py-2 hover:bg-core-green-dim transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100'
const BTN_GHOST = 'inline-flex items-center gap-1.5 text-core-text-dim hover:text-core-text hover:bg-core-card-hover rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-150'

function ago(iso: string): string {
  const t = Date.parse(iso)
  if (!t) return ''
  const m = Math.max(0, Math.floor((Date.now() - t) / 60000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  if (m < 1440) return `${Math.floor(m / 60)} hr ago`
  return `${Math.floor(m / 1440)} d ago`
}
const pretty = (s: string) => s.replace(/_/g, ' ')

export default function DashboardHome() {
  const [hub, setHub] = useState<Hub | null>(null)
  const [loading, setLoading] = useState(true)
  const [ask, setAsk] = useState('')
  const [asking, setAsking] = useState(false)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [allApps, setAllApps] = useState(false)
  const router = useRouter()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await fetch('/api/dashboard/on3', { cache: 'no-store' })
      setHub(r.ok ? await r.json() : { connected: false, reason: r.status === 401 ? 'Your sign-in ended. Sign in again.' : `0nCore answered ${r.status}.` })
    } catch {
      setHub({ connected: false, reason: 'Could not reach 0nCore.' })
    }
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function send() {
    const q = ask.trim()
    if (!q || asking) return
    setAsking(true); setAnswer(null)
    try {
      const r = await fetch('/api/dashboard/on3', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ask: q }) })
      setAnswer(await r.json())
    } catch {
      setAnswer({ ok: false, error: 'Could not reach 0nCore.' })
    }
    setAsking(false)
  }

  async function signOut() {
    await createClient().auth.signOut()
    router.push('/login')
  }

  const apps = hub?.apps ?? []
  const projects = hub?.projects ?? []
  const desks = hub?.desks ?? []
  const recent = hub?.recent ?? []
  const leftOff = hub?.leftOff ?? []
  const first = (hub?.name || '').trim().split(/\s+/)[0]
  const shownApps = allApps ? apps : apps.slice(0, 18)

  return (
    <div className="min-h-screen bg-core-bg text-core-text">
      <header className="sticky top-0 z-20 border-b border-core-border bg-core-bg">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-14 flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-2 no-underline">
            <span className="w-7 h-7 rounded-lg bg-core-green text-core-bg text-xs font-bold flex items-center justify-center">0n</span>
            <span className="text-base font-semibold text-core-text">0nCore</span>
          </Link>
          <span className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full ${hub?.connected ? 'bg-core-green/10 text-core-green' : 'bg-[#fbbf24]/10 text-[#fbbf24]'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${hub?.connected ? 'bg-core-green' : 'bg-[#fbbf24]'}`} />
            {loading ? 'Reaching 0n3' : hub?.connected ? `0n3 connected · ${apps.length} apps` : '0n3 not connected'}
          </span>
          <nav className="ml-auto flex items-center gap-1">
            <Link href="/dashboard/classic" className={BTN_GHOST}><LayoutGrid className="w-4 h-4" /><span className="hidden md:inline">All tools</span></Link>
            <a href={`${ON3}/ai`} target="_blank" rel="noopener noreferrer" className={BTN_GHOST}><Bot className="w-4 h-4" /><span className="hidden md:inline">AI settings</span></a>
            <button type="button" onClick={load} aria-label="Refresh" className={BTN_GHOST}><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button>
            <button type="button" onClick={signOut} aria-label="Sign out" className={BTN_GHOST}><LogOut className="w-4 h-4" /></button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8 space-y-8">
        {/* Ask + pick up */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className={`${CARD} lg:col-span-2 space-y-4`}>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-core-text">{first ? `Welcome back, ${first}` : 'Welcome back'}</h1>
              <p className="mt-2 text-sm text-core-text-dim leading-relaxed">
                {loading ? 'Reading your account from 0n3.' : hub?.connected ? hub.say : hub?.reason}
              </p>
            </div>
            <div className="rounded-lg border border-core-border bg-core-bg focus-within:border-core-green/40 transition-all duration-150">
              <textarea
                value={ask}
                onChange={(e) => setAsk(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
                rows={3}
                placeholder="Ask 0n3 anything, or describe what you want built."
                aria-label="Ask 0n3"
                className="w-full resize-none bg-transparent px-4 pt-3 text-sm text-core-text placeholder:text-core-text-muted focus:outline-none"
              />
              <div className="flex items-center justify-between gap-3 px-3 pb-3">
                <span className="text-xs text-core-text-muted">0n3 picks the best AI you have for each request.</span>
                <button type="button" onClick={send} disabled={asking || !ask.trim() || !hub?.connected} className={BTN_PRIMARY}>
                  {asking ? <Loader2 className="w-4 h-4 animate-spin" /> : <CornerDownLeft className="w-4 h-4" />}
                  {asking ? 'Working' : 'Ask'}
                </button>
              </div>
            </div>
            {answer && (
              <div className={`rounded-lg border p-4 ${answer.ok ? 'border-core-border bg-core-bg' : 'border-[#f87171]/20 bg-[#f87171]/10'}`}>
                {answer.ok ? (
                  <>
                    <p className="text-sm text-core-text whitespace-pre-wrap leading-relaxed">{answer.answer}</p>
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-core-text-muted">
                      <Sparkles className="w-3.5 h-3.5 text-core-green" />
                      {[answer.by && `Answered by ${answer.by}`, answer.cost, answer.ms ? `${(answer.ms / 1000).toFixed(1)} s` : ''].filter(Boolean).join(' · ')}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#f87171]">{answer.error || '0n3 could not answer that.'}</p>
                )}
              </div>
            )}
          </div>

          <div className={`${CARD} space-y-3`}>
            <h2 className="flex items-center gap-2 text-base font-medium text-core-text"><History className="w-4 h-4 text-core-green" />Pick up where you left off</h2>
            {leftOff.length === 0 && <p className="text-sm text-core-text-dim">{loading ? 'Loading.' : 'No saved pages yet. When an AI finishes work on a project, it writes where it stopped here.'}</p>}
            <ul className="space-y-2">
              {leftOff.map((p) => (
                <li key={p.name}>
                  <a href={`${ON3}/left-off`} target="_blank" rel="noopener noreferrer" className="group flex items-center justify-between gap-3 rounded-lg border border-core-border bg-core-bg px-3 py-2.5 no-underline hover:border-core-border-hi transition-all duration-150">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-core-text">{p.name}</span>
                      <span className="block text-xs text-core-text-muted">{[ago(p.updated), p.by && `by ${p.by}`].filter(Boolean).join(' · ')}</span>
                    </span>
                    <ArrowUpRight className="w-4 h-4 shrink-0 text-core-text-muted group-hover:text-core-green" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Counts */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Apps connected', value: apps.length, icon: Plug },
            { label: 'Projects', value: projects.length, icon: FolderKanban },
            { label: 'AIs active now', value: recent.filter((r) => r.active).length, icon: Bot },
            { label: 'Desks online', value: `${desks.filter((d) => d.online).length} of ${desks.length}`, icon: Monitor },
          ].map((s) => (
            <div key={s.label} className={CARD}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-core-text-muted">{s.label}</span>
                <s.icon className="w-4 h-4 text-core-text-muted" />
              </div>
              <div className="mt-2 text-3xl font-semibold tracking-tight text-core-text">{loading ? '–' : s.value}</div>
            </div>
          ))}
        </section>

        {/* Projects · AIs */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={`${CARD} space-y-3`}>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-medium text-core-text"><FolderKanban className="w-4 h-4 text-core-green" />Projects</h2>
              <a href={`${ON3}/projects`} target="_blank" rel="noopener noreferrer" className={BTN_GHOST}>Open all<ArrowUpRight className="w-3.5 h-3.5" /></a>
            </div>
            {projects.length === 0 && <p className="text-sm text-core-text-dim">{loading ? 'Loading.' : 'No projects yet.'}</p>}
            <ul className="divide-y divide-core-border">
              {projects.slice(0, 8).map((p) => (
                <li key={p.slug || p.name} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-core-text">{p.name}</span>
                    <span className="block text-xs text-core-text-muted">Updated {ago(p.updated)}</span>
                  </span>
                  {p.sessions > 0 && <span className="shrink-0 inline-flex items-center bg-core-green/10 text-core-green text-xs font-medium px-2.5 py-0.5 rounded-full">{p.sessions} {p.sessions === 1 ? 'AI' : 'AIs'}</span>}
                </li>
              ))}
            </ul>
          </div>

          <div className={`${CARD} space-y-3`}>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-medium text-core-text"><Bot className="w-4 h-4 text-core-green" />Your AIs</h2>
              <a href={`${ON3}/sessions`} target="_blank" rel="noopener noreferrer" className={BTN_GHOST}>Sessions<ArrowUpRight className="w-3.5 h-3.5" /></a>
            </div>
            {recent.length === 0 && <p className="text-sm text-core-text-dim">{loading ? 'Loading.' : 'No AI has used your account in the last day.'}</p>}
            <ul className="divide-y divide-core-border">
              {recent.slice(0, 6).map((r, i) => (
                <li key={`${r.who}-${i}`} className="flex items-start gap-3 py-2.5">
                  <span className={`mt-1.5 w-2 h-2 shrink-0 rounded-full ${r.active ? 'bg-core-green' : 'bg-core-border-hi'}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-core-text">{r.who}</span>
                    <span className="block truncate text-xs text-core-text-muted">{[r.project, r.last].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="shrink-0 text-xs text-core-text-muted">{ago(r.when)}</span>
                </li>
              ))}
            </ul>
            <a href={`${ON3}/install`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg border border-dashed border-core-border px-3 py-2.5 text-sm text-core-text-dim no-underline hover:border-core-green/40 hover:text-core-text transition-all duration-150">
              <Plus className="w-4 h-4 text-core-green" />Add 0n3 to another AI
            </a>
          </div>
        </section>

        {/* Desks · Apps */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className={`${CARD} space-y-3`}>
            <h2 className="flex items-center gap-2 text-base font-medium text-core-text"><Monitor className="w-4 h-4 text-core-green" />Desks</h2>
            {desks.length === 0 && <p className="text-sm text-core-text-dim">{loading ? 'Loading.' : 'No desk yet. A desk is a computer of yours that does the work you send it.'}</p>}
            <ul className="space-y-2">
              {desks.map((d) => (
                <li key={d.machine} className="flex items-center justify-between gap-3 rounded-lg border border-core-border bg-core-bg px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-core-text">{d.machine}</span>
                    <span className="block text-xs text-core-text-muted">{d.online ? 'Ready now' : `Last seen ${ago(d.lastSeen)}`}</span>
                  </span>
                  <span className={`shrink-0 inline-flex items-center text-xs font-medium px-2.5 py-0.5 rounded-full ${d.online ? 'bg-core-green/10 text-core-green' : 'bg-core-card-hover text-core-text-muted'}`}>{d.online ? 'Online' : 'Offline'}</span>
                </li>
              ))}
            </ul>
            <a href={`${ON3}/download`} target="_blank" rel="noopener noreferrer" className={BTN_GHOST}><Plus className="w-4 h-4" />Add a desk</a>
          </div>

          <div className={`${CARD} lg:col-span-2 space-y-3`}>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-medium text-core-text"><Boxes className="w-4 h-4 text-core-green" />Connected apps</h2>
              <a href={`${ON3}/connect`} target="_blank" rel="noopener noreferrer" className={BTN_GHOST}><Plus className="w-4 h-4" />Connect an app</a>
            </div>
            {apps.length === 0 && <p className="text-sm text-core-text-dim">{loading ? 'Loading.' : 'Nothing connected yet. Connect one app and every AI you use can work in it.'}</p>}
            <div className="flex flex-wrap gap-2">
              {shownApps.map((a) => (
                <span key={a} className="inline-flex items-center rounded-full border border-core-border bg-core-bg px-2.5 py-1 text-xs text-core-text-dim">{pretty(a)}</span>
              ))}
              {apps.length > 18 && (
                <button type="button" onClick={() => setAllApps((v) => !v)} className="inline-flex items-center rounded-full bg-core-green/10 px-2.5 py-1 text-xs font-medium text-core-green">
                  {allApps ? 'Show fewer' : `+${apps.length - 18} more`}
                </button>
              )}
            </div>
            {(hub?.crm?.length ?? 0) > 0 && (
              <p className="flex items-start gap-2 pt-1 text-xs text-core-text-muted">
                <ShieldCheck className="mt-0.5 w-3.5 h-3.5 shrink-0 text-core-green" />
                <span>CRM accounts: {hub!.crm!.map((c) => c.name).join(', ')}</span>
              </p>
            )}
          </div>
        </section>

        {hub?.at && <p className="text-xs text-core-text-muted">Read from 0n3 at {new Date(hub.at).toLocaleTimeString()}.</p>}
      </main>
    </div>
  )
}
