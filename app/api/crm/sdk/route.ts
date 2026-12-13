/**
 * GET /api/crm/sdk?module=contacts&action=search&query=Sarah
 *
 * Universal CRM SDK proxy — routes any SDK method call.
 * Uses @gohighlevel/api-client with proper token management.
 */

import { NextRequest, NextResponse } from 'next/server'
import { noCrmConnectedResponse } from '@/lib/crm/user-location'
import { createClient } from '@/lib/supabase/server'
import { getCrmClientForUser } from '@/lib/crm-sdk'

/**
 * Agency- and platform-level modules. This proxy acts on the caller's OWN
 * location only; these modules address other accounts (locations, SaaS
 * billing, companies, OAuth token exchange) and have no business here.
 */
const BLOCKED_MODULES = new Set(['locations', 'saas', 'companies', 'oauth'])

function blockedModule(module: string): boolean {
  return BLOCKED_MODULES.has(module) || module.startsWith('_') || module === 'constructor'
}

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const module = searchParams.get('module')
  const action = searchParams.get('action')

  if (!module || !action) {
    return NextResponse.json({ error: 'module and action required' }, { status: 400 })
  }
  if (blockedModule(module)) {
    return NextResponse.json({ error: `CRM module not available here: ${module}` }, { status: 403 })
  }

  const result = await getCrmClientForUser(user.id)
  if (!result) {
    return noCrmConnectedResponse()
  }

  const { client, locationId } = result

  try {
    // Build params from search params
    const params: Record<string, unknown> = {}
    searchParams.forEach((val, key) => {
      if (key !== 'module' && key !== 'action') params[key] = val
    })
    // The caller's own location, always — a query-string locationId used to
    // overwrite it (2026-12-12).
    params.locationId = locationId

    // Route to SDK module
    const mod = (client as unknown as Record<string, unknown>)[module]
    if (!mod || typeof mod !== 'object') {
      return NextResponse.json({ error: `Unknown CRM module: ${module}` }, { status: 400 })
    }

    const fn = (mod as Record<string, unknown>)[action]
    if (typeof fn !== 'function') {
      return NextResponse.json({ error: `Unknown action: ${module}.${action}` }, { status: 400 })
    }

    const data = await fn.call(mod, params)
    return NextResponse.json({ data, module, action, locationId })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'CRM request failed'
    console.error(`[crm/sdk] ${module}.${action} error:`, message)
    return NextResponse.json({ error: message, module, action }, { status: 502 })
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { module, action, params: bodyParams } = body

  if (!module || !action) {
    return NextResponse.json({ error: 'module and action required' }, { status: 400 })
  }
  if (typeof module !== 'string' || blockedModule(module)) {
    return NextResponse.json({ error: `CRM module not available here: ${String(module)}` }, { status: 403 })
  }

  const result = await getCrmClientForUser(user.id)
  if (!result) {
    return NextResponse.json({ error: 'CRM not connected' }, { status: 400 })
  }

  const { client, locationId } = result

  try {
    // The caller's own location wins over anything in the body (2026-12-12:
    // `{ locationId, ...bodyParams }` let bodyParams.locationId win).
    const params = { ...(bodyParams || {}), locationId }

    const mod = (client as unknown as Record<string, unknown>)[module]
    if (!mod || typeof mod !== 'object') {
      return NextResponse.json({ error: `Unknown CRM module: ${module}` }, { status: 400 })
    }

    const fn = (mod as Record<string, unknown>)[action]
    if (typeof fn !== 'function') {
      return NextResponse.json({ error: `Unknown action: ${module}.${action}` }, { status: 400 })
    }

    const data = await fn.call(mod, params)
    return NextResponse.json({ data, module, action, locationId })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'CRM request failed'
    console.error(`[crm/sdk] ${module}.${action} error:`, message)
    return NextResponse.json({ error: message, module, action }, { status: 502 })
  }
}
