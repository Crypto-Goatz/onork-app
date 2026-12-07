'use client'

/**
 * "Send the confirmation email again", with the human check it needs.
 *
 * 2026-12-07, measured on www.0ncore.com: POST /api/auth/signup {mode:'resend'}
 * without a token answers 400 "Please complete the human check and try again."
 * Both resend buttons (login, signup's check-your-email screen) sent none and
 * ignored the answer, so they said "Sent again" while nothing was sent.
 *
 * The token from the sign-in / sign-up form is already spent (single-use), so
 * this mounts a fresh widget; once it is ticked the resend goes out, and the
 * person sees what the server actually said.
 */

import { useState } from 'react'
import HCaptchaBox from '@/components/security/HCaptchaBox'

export default function ResendConfirmation({ email, label = 'Send the confirmation email again', className = '' }: { email: string; label?: string; className?: string }) {
  const [phase, setPhase] = useState<'idle' | 'captcha' | 'sending' | 'sent'>('idle')
  const [note, setNote] = useState<string | null>(null)
  const [round, setRound] = useState(0) // a new key = a new widget, since a used token cannot be ticked again

  async function send(captchaToken: string | null) {
    setPhase('sending'); setNote(null)
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'resend', email: email.trim().toLowerCase(), ...(captchaToken ? { captchaToken } : {}) }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) { setNote(body?.error || `Could not send (${res.status}).`); setPhase('idle'); setRound((r) => r + 1); return }
      setPhase('sent')
    } catch {
      setNote('Could not resend right now. Try again in a moment.'); setPhase('idle'); setRound((r) => r + 1)
    }
  }

  if (phase === 'sent') return <p className={className}>Sent again. Check spam if it is not there in a minute.</p>
  return (
    <div className={className}>
      {note && <p className="mb-2 text-sm text-amber-300">{note}</p>}
      {phase === 'idle' && <button type="button" onClick={() => setPhase('captcha')} className="underline">{label}</button>}
      {phase === 'captcha' && (
        <div className="flex flex-col items-center gap-2">
          <span className="text-sm text-white/70">Tick the box to send it.</span>
          <HCaptchaBox key={round} theme="dark" onToken={(t, meta) => { if (t) send(t); else if (!meta.configured) send(null) }} />
        </div>
      )}
      {phase === 'sending' && <span className="text-sm text-white/70">Sending…</span>}
    </div>
  )
}
