/**
 * Agent Bridge API — POST /api/agent-bridge
 *
 * Accepts requests from:
 *   - CRM Agent Studio webhooks (x-webhook-secret header)
 *   - CRM PIT auth (x-crm-pit header)
 *   - Dashboard auth (Authorization: Bearer)
 *   - Internal calls (session cookie)
 */

import { safeEqual } from '@/lib/security/guards'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { executeBridge, type BridgeRequest, type BridgeResult } from '@/lib/agent-bridge'
import { canUseLocation } from '@/lib/crm/owned-locations'
import { resolveUserLocation } from '@/lib/crm/user-location'

// Its own secret only: the marketplace shared secret is a different credential (2026-12-13).
const WEBHOOK_SECRET = process.env.CRM_WEBHOOK_SECRET || ''

/**
 * The CRM keys that may drive this route by header. The same list
 * app/api/workflows/blog-to-social uses. 2026-12-12: ANY x-crm-pit value was
 * accepted unchecked, which made this unauthenticated execution against any
 * location by naming it in the body (live probe: a fake key got past auth).
 */
function knownPits(): string[] {
  return [
    process.env.CRM_PIT_RAW,
    process.env.CRM_PIT_ROCKETOPP,
    process.env.CRM_PIT,
    process.env.CRM_AGENCY_PIT_NEW,
  ].filter((v): v is string => typeof v === 'string' && v.length > 0)
}

/**
 * The location a signed-in person acts on: a named one only if they own it,
 * otherwise their own (house default for admins only).
 */
async function sessionLocation(userId: string, named: unknown): Promise<{ locationId: string } | { status: number; error: string }> {
  const want = typeof named === 'string' ? named.trim() : ''
  if (want) {
    if (await canUseLocation(userId, want)) return { locationId: want }
    return { status: 403, error: 'That CRM account is not connected to your 0nCore account.' }
  }
  const loc = await resolveUserLocation({ userId })
  if ('error' in loc) return { status: 409, error: loc.message }
  return { locationId: loc.locationId }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    // -----------------------------------------------------------------------
    // Auth: determine locationId and userId from headers or body
    // -----------------------------------------------------------------------
    let locationId: string | undefined
    let userId: string | undefined
    let conversationId: string | undefined
    let contactId: string | undefined
    let intent: string | undefined
    let action: string | undefined

    const webhookSecret = req.headers.get('x-webhook-secret')
    const crmPit = req.headers.get('x-crm-pit')
    const authHeader = req.headers.get('authorization')

    if (webhookSecret) {
      // CRM Agent Studio webhook format
      // Fail CLOSED: with no secret configured, any header value used to pass.
      if (!WEBHOOK_SECRET || !safeEqual(webhookSecret, WEBHOOK_SECRET)) {
        return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 })
      }

      // Handle CRM Agent Studio webhook body format
      if (body.type === 'webhook' && body.customData?.message) {
        locationId = body.locationId
        contactId = body.contactId
        conversationId = body.conversationId
        intent = body.customData.message
      } else {
        locationId = body.locationId
        contactId = body.contactId
        conversationId = body.conversationId
        intent = body.intent || body.customData?.message || body.message
        action = body.action
      }
    } else if (crmPit) {
      // PIT-based auth — only our own keys; locationId must be in body
      if (!knownPits().includes(crmPit)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      locationId = body.locationId
      intent = body.intent
      action = body.action
      contactId = body.contactId
      conversationId = body.conversationId
    } else if (authHeader?.startsWith('Bearer ')) {
      // Dashboard Bearer token auth
      const token = authHeader.slice(7)
      // Validate via Supabase
      const supabase = await createClient()
      const user = (await supabase.auth.getSession()).data.session?.user ?? null
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      userId = user.id

      const loc = await sessionLocation(user.id, body.locationId)
      if ('error' in loc) return NextResponse.json({ error: loc.error }, { status: loc.status })
      locationId = loc.locationId
      intent = body.intent
      action = body.action
      contactId = body.contactId
      conversationId = body.conversationId
    } else {
      // Session cookie auth (dashboard internal calls)
      const supabase = await createClient()
      const user = (await supabase.auth.getSession()).data.session?.user ?? null

      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
      userId = user.id
      const loc = await sessionLocation(user.id, body.locationId)
      if ('error' in loc) return NextResponse.json({ error: loc.error }, { status: loc.status })
      locationId = loc.locationId

      intent = body.intent
      action = body.action
      contactId = body.contactId
      conversationId = body.conversationId
    }

    // Validate required fields
    if (!intent) {
      return NextResponse.json(
        { error: 'Missing required field: intent' },
        { status: 400 }
      )
    }

    if (!locationId) {
      return NextResponse.json(
        { error: 'Missing required field: locationId. Provide it in the body or link your CRM account.' },
        { status: 400 }
      )
    }

    // Build the bridge request
    const bridgeRequest: BridgeRequest = {
      action,
      intent,
      locationId,
      conversationId,
      contactId,
      userId,
    }

    // Execute
    const result: BridgeResult = await executeBridge(bridgeRequest)

    return NextResponse.json(result, {
      status: result.success ? 200 : 422,
    })
  } catch (err) {
    console.error('[api/agent-bridge] error:', err)
    return NextResponse.json(
      {
        action: 'unknown',
        success: false,
        created: [],
        summary: 'Internal server error',
        errors: [err instanceof Error ? err.message : 'Unknown error'],
      },
      { status: 500 }
    )
  }
}
