/**
 * GET  /api/crm/sdk?module=contacts&action=getContacts&query=Sarah
 * POST /api/crm/sdk  { module, action, params }
 *
 * Read-only CRM SDK proxy for the signed-in person's OWN location.
 *
 * AN ALLOW LIST, NOT A BLOCK LIST (2026-12-13). This used to call any property
 * of any SDK module that was not on a short block list. Every SDK module keeps
 * its HTTP client as `this.client`, which sends the location's Bearer token to
 * whatever URL it is given, and `client.config` (reachable through
 * Object.prototype methods) holds the raw credentials. A name being "a
 * function on the module" proves nothing. Only the read methods named below
 * run, and only when they are the SDK class's own methods.
 *
 * Cross-site browser requests are refused: a link on another site must not be
 * able to run a CRM call with the visitor's cookie.
 */

import { NextRequest, NextResponse } from 'next/server'
import { noCrmConnectedResponse } from '@/lib/crm/user-location'
import { createClient } from '@/lib/supabase/server'
import { getCrmClientForUser } from '@/lib/crm-sdk'
import { isCrossSiteBrowserRequest } from '@/lib/security/guards'

const ALLOWED: Record<string, readonly string[]> = {
  contacts: ['getContacts', 'getContact', 'searchContactsAdvanced', 'getAllNotes', 'getAllTasks', 'getAppointmentsForContact'],
  conversations: ['searchConversation', 'getConversation', 'getMessages'],
  opportunities: ['searchOpportunity', 'getPipelines', 'getOpportunity'],
  calendars: ['getCalendars', 'getCalendar', 'getCalendarEvents', 'getSlots'],
}

function allowed(module: unknown, action: unknown): module is string {
  return typeof module === 'string' && typeof action === 'string' &&
    Object.prototype.hasOwnProperty.call(ALLOWED, module) && ALLOWED[module].includes(action)
}

async function run(userId: string, module: string, action: string, input: Record<string, unknown>) {
  const result = await getCrmClientForUser(userId)
  if (!result) return noCrmConnectedResponse()
  const { client, locationId } = result

  const mod = (client as unknown as Record<string, unknown>)[module]
  if (!mod || typeof mod !== 'object') {
    return NextResponse.json({ error: `Unknown CRM module: ${module}` }, { status: 400 })
  }
  // The method must be defined by the SDK class itself, not inherited from
  // Object.prototype and not an instance field such as `client`.
  const proto = Object.getPrototypeOf(mod)
  const fn = proto && Object.prototype.hasOwnProperty.call(proto, action) ? (proto as Record<string, unknown>)[action] : null
  if (typeof fn !== 'function') {
    return NextResponse.json({ error: `Unknown action: ${module}.${action}` }, { status: 400 })
  }

  // Plain string/number/boolean params only; the caller's own location always wins.
  const params: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(input || {})) {
    if (k === 'locationId' || k === 'url' || k === 'baseURL' || k === 'headers') continue
    if (['string', 'number', 'boolean'].includes(typeof v)) params[k] = v
  }
  params.locationId = locationId

  try {
    const data = await (fn as (p: unknown) => Promise<unknown>).call(mod, params)
    return NextResponse.json({ data, module, action, locationId })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'CRM request failed'
    console.error(`[crm/sdk] ${module}.${action} error:`, message)
    return NextResponse.json({ error: 'CRM request failed', module, action }, { status: 502 })
  }
}

async function signedInUserId(): Promise<string | null> {
  const supabase = await createClient()
  return (await supabase.auth.getSession()).data.session?.user?.id ?? null
}

export async function GET(req: NextRequest) {
  if (isCrossSiteBrowserRequest(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const userId = await signedInUserId()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const module = searchParams.get('module')
  const action = searchParams.get('action')
  if (!module || !action) return NextResponse.json({ error: 'module and action required' }, { status: 400 })
  if (!allowed(module, action)) return NextResponse.json({ error: `Not available here: ${module}.${action}` }, { status: 403 })

  const input: Record<string, unknown> = {}
  searchParams.forEach((val, key) => { if (key !== 'module' && key !== 'action') input[key] = val })
  return run(userId, module, action, input)
}

export async function POST(req: NextRequest) {
  if (isCrossSiteBrowserRequest(req)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const userId = await signedInUserId()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const { module, action, params } = body || {}
  if (!module || !action) return NextResponse.json({ error: 'module and action required' }, { status: 400 })
  if (!allowed(module, action)) return NextResponse.json({ error: `Not available here: ${String(module)}.${String(action)}` }, { status: 403 })

  return run(userId, module, action as string, (params && typeof params === 'object') ? params : {})
}
