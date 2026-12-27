/**
 * The 0nCore dashboard's one data source: 0n3.
 *
 *   GET  → the signed-in person's 0n3 briefing (apps, projects, where they left
 *          off, their AIs and desks), trimmed to what the screen shows.
 *   POST → { ask } → 0n3 picks the best AI and answers; nothing in any app changes.
 *
 * Every call goes out with THAT person's own 0n token (lib/on3.ts). There is no
 * shared token here: no session, no data.
 */
import { NextRequest, NextResponse } from 'next/server'
import { getAuthContext } from '@/lib/auth-context'
import { on3Call, on3TokenFor } from '@/lib/on3'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

type Rec = Record<string, unknown>
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '')
const arr = (v: unknown): Rec[] => (Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as Rec[]) : [])

function shape(b: Rec, fullName: string) {
  const sessions = (b.sessions ?? {}) as Rec
  const left = (b.where_we_left_off ?? {}) as Rec
  const who = (b.you_are_working_for ?? {}) as Rec
  return {
    name: fullName || str(who.name, 80),
    say: str(b.say, 300),
    apps: Array.isArray(b.connected_apps) ? (b.connected_apps as unknown[]).filter((a) => typeof a === 'string').slice(0, 300) : [],
    crm: arr(b.crm_locations).map((l) => ({ name: str(l.name, 80) })).slice(0, 50),
    projects: arr(b.projects).slice(0, 60).map((p) => ({
      name: str(p.name, 80),
      slug: str(p.slug, 80),
      updated: str(p.updated, 40),
      sessions: Array.isArray(p.sessions) ? (p.sessions as unknown[]).length : 0,
    })),
    leftOff: arr(left.pages).slice(0, 12).map((p) => ({ name: str(p.name, 80), updated: str(p.updated, 40), by: str(p.by, 40) })),
    memoryCount: typeof b.memory_count === 'number' ? b.memory_count : 0,
    sessionsSay: str(sessions.say, 300),
    recent: arr(sessions.recent).slice(0, 12).map((s) => ({
      who: str(s.who, 80),
      project: str(s.project, 80),
      last: str(s.last_request, 120),
      when: str(s.when, 40),
      active: s.active_now === true,
    })),
    desks: arr(sessions.desks).slice(0, 12).map((d) => ({ machine: str(d.machine, 80), online: d.online === true, lastSeen: str(d.last_seen, 40) })),
  }
}

export async function GET(request: NextRequest) {
  const ctx = await getAuthContext(request)
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const token = await on3TokenFor(ctx.userId)
  if (!token) return NextResponse.json({ connected: false, reason: 'No 0n token could be made for this account.' })
  const r = await on3Call(token, 'briefing', { from: '0nCore dashboard' })
  if (!r.ok || !r.data || typeof r.data !== 'object') {
    return NextResponse.json({ connected: false, reason: r.error || '0n3 did not answer.' })
  }
  return NextResponse.json({ connected: true, at: new Date().toISOString(), ...shape(r.data as Rec, ctx.fullName) })
}

export async function POST(request: NextRequest) {
  const ctx = await getAuthContext(request)
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = (await request.json().catch(() => ({}))) as Rec
  const ask = str(body.ask, 4000).trim()
  if (!ask) return NextResponse.json({ error: 'Type what you want first.' }, { status: 400 })
  const token = await on3TokenFor(ctx.userId)
  if (!token) return NextResponse.json({ ok: false, error: 'No 0n token could be made for this account.' })
  const r = await on3Call(token, 'ask_best_ai', { request: ask, kind: 'chat' })
  const d = (r.data && typeof r.data === 'object' ? r.data : {}) as Rec
  if (!r.ok || d.ok === false) {
    return NextResponse.json({ ok: false, error: str(d.say, 400) || r.error || '0n3 could not answer that.' })
  }
  return NextResponse.json({
    ok: true,
    answer: str(d.answer, 12000) || r.text.slice(0, 12000),
    by: str(d.answered_by, 60),
    cost: str(d.cost, 40),
    ms: typeof d.ms === 'number' ? d.ms : null,
  })
}
