/**
 * POST /api/bridge/token — Generate a new 0n token
 * GET  /api/bridge/token — List user's tokens
 *
 * Auth: Supabase session (dashboard) or existing 0n token
 * The raw token is returned ONCE at creation. It cannot be retrieved again.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { generateToken, listUserTokens, revokeToken, validateToken, extractToken } from '@/lib/0n-token'
import { canUseLocation } from '@/lib/crm/owned-locations'
import { resolveUserLocation, noCrmConnectedResponse } from '@/lib/crm/user-location'

async function resolveUserId(req: NextRequest): Promise<string | null> {
  const token = extractToken(req)
  if (token) {
    const ctx = await validateToken(token)
    if (ctx) return ctx.userId
  }
  const supabase = await createServerClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  return user?.id || null
}

export async function POST(req: NextRequest) {
  const userId = await resolveUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await req.json()
    const channel = body.channel || 'dashboard'
    const scopes = body.scopes || ['read', 'write', 'execute']
    const metadata = body.metadata || {}
    const name: string | undefined = body.name

    // The location this token is bound to. A named location must be one this
    // person owns (2026-12-12: it was taken from the body unchecked, so a
    // token could be minted for the house account); otherwise their own.
    const named = typeof body.locationId === 'string' ? body.locationId.trim() : ''
    let locationId: string
    if (named) {
      if (!(await canUseLocation(userId, named))) {
        return NextResponse.json(
          { error: 'That CRM account is not connected to your 0nCore account.' },
          { status: 403 }
        )
      }
      locationId = named
    } else {
      const loc = await resolveUserLocation({ userId })
      if ('error' in loc) return noCrmConnectedResponse()
      locationId = loc.locationId
    }

    const token = await generateToken({
      userId,
      locationId,
      name,
      channel,
      scopes,
      metadata,
    })

    return NextResponse.json({
      token,
      locationId,
      warning: 'This token is shown only once. Store it securely. Use it as: Authorization: Bearer <token>, X-Location-Id: <locationId>.',
      channel,
      scopes,
    })
  } catch (err) {
    console.error('[bridge/token] Error:', err)
    return NextResponse.json({ error: 'Token generation failed' }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  const userId = await resolveUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const tokens = await listUserTokens(userId)
  return NextResponse.json({
    tokens: tokens.map(t => ({
      id: t.id,
      name: t.name,
      prefix: t.token_prefix,
      channel: t.channel,
      scopes: t.scopes,
      lastUsed: t.last_used_at,
      created: t.created_at,
      active: !t.revoked,
    })),
  })
}

export async function DELETE(req: NextRequest) {
  const userId = await resolveUserId(req)
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const tokenId: string | undefined = body.tokenId || body.id
  if (!tokenId) return NextResponse.json({ error: 'Missing tokenId' }, { status: 400 })

  const ok = await revokeToken(tokenId, userId)
  if (!ok) return NextResponse.json({ error: 'Revoke failed' }, { status: 500 })

  return NextResponse.json({ revoked: true, tokenId })
}
