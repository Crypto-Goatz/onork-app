import { NextRequest, NextResponse } from 'next/server'
import { verifyCrmRequest, describeRefusal } from '@/lib/crm/webhook-signature'

/**
 * CRM Marketplace Install Endpoint
 *
 * When an agency installs 0nCore from the marketplace, CRM sends
 * a POST to this endpoint with the installation details.
 * We verify the signature, store the tokens, and redirect to onboarding.
 *
 * VERIFICATION: the CRM's own scheme — Ed25519 over the raw body in
 * the signature header (CRM_SIGNATURE_HEADER), checked against the CRM's published public keys in
 * lib/crm/webhook-signature.ts (the one key list; both keys accepted across
 * the 2026-12-21 rotation).
 *
 * This used to compute an HMAC-SHA256 under CRM_MARKETPLACE_SHARED_SECRET and
 * compare it to that header — a scheme the CRM does not use. With the secret
 * set, every genuine event was refused; with it unset ("skip in dev"), every
 * request was accepted unverified, in production too.
 */

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const rawBytes = Buffer.from(await req.arrayBuffer())

  const sig = verifyCrmRequest(req.headers, rawBytes)
  if (!sig.ok) {
    console.error(`[marketplace/install] refused (${sig.reason}: ${sig.detail}) | ${describeRefusal(req.headers, rawBytes.length)}`)
    return NextResponse.json({ error: 'Invalid signature', reason: sig.reason }, { status: 401 })
  }
  const body = rawBytes.toString('utf8')

  try {
    const data = JSON.parse(body)

    // CRM sends: { type, appId, companyId, locationId, userId, planId, trial }
    const {
      type,       // 'INSTALL' or 'UNINSTALL'
      appId,
      companyId,
      locationId,
      userId,
    } = data

    console.log(`[crm-signature] verified marketplace/install ${type} app=${appId} key=${sig.keyId}`)
    console.log(`[marketplace] ${type}: company=${companyId} location=${locationId}`)

    if (type === 'INSTALL') {
      // Trigger the provisioning flow for this location
      // The OAuth token exchange will happen when the user opens 0nCore
      // For now, log the installation

      // TODO: Create KB + Agent for this location using OAuth token
      // This happens in the OAuth callback when they first open 0nCore

      return NextResponse.json({
        success: true,
        message: 'Installation received. User will be provisioned on first login.',
        redirectUrl: 'https://0ncore.com/dashboard/onboarding',
      })
    }

    if (type === 'UNINSTALL') {
      // Handle uninstall — suspend the location
      console.log(`[marketplace] Uninstall: location=${locationId}`)

      return NextResponse.json({
        success: true,
        message: 'Uninstall acknowledged.',
      })
    }

    return NextResponse.json({ received: true })
  } catch (err: any) {
    console.error('[marketplace] Error:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
