/**
 * Inbound webhook signatures, one place (2026-12-13).
 *
 * Every chat channel below maps a sender id from the request body to a 0n
 * account. Without the platform's signature, anyone who can type that id can
 * speak as that account. Each check FAILS CLOSED: no configured secret means
 * no request is accepted, because "skip the check when unset" is how these
 * routes shipped.
 *
 * The schemes are the platforms' own published ones:
 *   Slack     v0 HMAC-SHA256 of `v0:{ts}:{body}` with SLACK_SIGNING_SECRET, 5-min window
 *   Telegram  X-Telegram-Bot-Api-Secret-Token equals TELEGRAM_WEBHOOK_SECRET (set via setWebhook)
 *   WhatsApp  X-Hub-Signature-256 = sha256 HMAC of the body with WHATSAPP_APP_SECRET
 *   Discord   Ed25519 over `{timestamp}{body}` with DISCORD_PUBLIC_KEY (hex)
 *   LinkedIn  X-LI-Signature = hex HMAC-SHA256 of the body with LINKEDIN_CLIENT_SECRET
 */
import crypto from 'node:crypto'
import { safeEqual } from '@/lib/security/guards'

type H = { get(name: string): string | null }

export function verifySlack(headers: H, rawBody: string): boolean {
  const secret = process.env.SLACK_SIGNING_SECRET || ''
  const ts = headers.get('x-slack-request-timestamp') || ''
  const sig = headers.get('x-slack-signature') || ''
  if (!secret || !ts || !sig) return false
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false
  const mac = 'v0=' + crypto.createHmac('sha256', secret).update(`v0:${ts}:${rawBody}`).digest('hex')
  return safeEqual(mac, sig)
}

export function verifyTelegram(headers: H): boolean {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET || ''
  return Boolean(secret) && safeEqual(headers.get('x-telegram-bot-api-secret-token') || '', secret)
}

export function verifyWhatsApp(headers: H, rawBody: string): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET || ''
  const sig = headers.get('x-hub-signature-256') || ''
  if (!secret || !sig) return false
  const mac = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  return safeEqual(mac, sig)
}

export function verifyDiscord(headers: H, rawBody: string): boolean {
  const pub = (process.env.DISCORD_PUBLIC_KEY || '').trim()
  const sig = headers.get('x-signature-ed25519') || ''
  const ts = headers.get('x-signature-timestamp') || ''
  if (!/^[0-9a-f]{64}$/i.test(pub) || !/^[0-9a-f]{128}$/i.test(sig) || !ts) return false
  try {
    // Raw 32-byte Ed25519 key wrapped as SPKI DER.
    const der = Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(pub, 'hex')])
    const key = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' })
    return crypto.verify(null, Buffer.from(ts + rawBody), key, Buffer.from(sig, 'hex'))
  } catch {
    return false
  }
}

export function verifyLinkedIn(headers: H, rawBody: string): boolean {
  const secret = process.env.LINKEDIN_CLIENT_SECRET || ''
  const sig = (headers.get('x-li-signature') || '').replace(/^hmacsha256=/i, '')
  if (!secret || !sig) return false
  const mac = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  return safeEqual(mac, sig)
}

export function refused(channel: string) {
  console.error(`[webhook/${channel}] refused: signature missing, wrong, or the channel secret is not configured`)
  return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } })
}
