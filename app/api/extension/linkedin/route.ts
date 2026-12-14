import { NextRequest, NextResponse } from 'next/server'
import { requestUser } from '@/lib/auth/request-user'
import { limitByUser } from '@/lib/security/guards'
import { askOn3, jsonOf } from '@/lib/ai/on3'

/**
 * POST /api/extension/linkedin
 * LinkedIn Snip & Reply. (2026-12-14) No paid house key: the post is read here (pasted text, or the page when LinkedIn
 * serves it without a login) and the reply is written by 0n3 AI for this person (lib/ai/on3.ts: their own AIs, then the
 * free 0n3 conversation agent).
 */
export async function POST(req: NextRequest) {
  // A verified caller only (any Bearer value was accepted until 2026-12-13).
  const caller = await requestUser(req)
  if (!caller) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const limited = await limitByUser(caller.id, 'extension/linkedin', 60, 86400)
  if (limited) return limited

  const { url, mode = 'comment', persona = '' } = await req.json()

  if (!url) {
    return NextResponse.json({ error: 'Missing URL or post text' }, { status: 400 })
  }

  const modeInstructions: Record<string, string> = {
    comment: `Write a SHORT public LinkedIn comment (2-3 punchy paragraphs max).
- Open with a genuine insight or empathetic observation — NEVER pitch
- Subtly signal authority through the way you frame the problem
- End with one open question or statement that invites a reply or DM
- Sound like a real human, not AI copy`,

    dm: `Write a LinkedIn DM (4-5 sentences MAX).
- Reference a specific detail from their post so they know you read it
- Connect their stated pain to a direction — without selling anything
- Sound warm, direct, peer-to-peer — not salesy
- End with ONE low-friction conversational question`,

    post: `Write MY OWN LinkedIn post (150-200 words) inspired by their post.
- Do NOT mention the original author or their post directly
- Take their observation and elevate it with a fresh angle or contrarian POV
- Strong opening hook (first line must stop the scroll)
- Short punchy paragraphs — no walls of text
- End with a thought-provoking question to drive engagement`,
  }

  const systemPrompt = `You are an expert LinkedIn ghostwriter and B2B consultant.

Your writing rules:
- Sounds like a sharp human, never like AI
- Never opens with "I" — hook first
- Never pitches or mentions services in opening
- Leads with insight, empathy, or a contrarian angle
- Concise and punchy — LinkedIn is not a blog
- Creates natural curiosity that invites conversation

Return ONLY valid JSON. No markdown. No preamble. No explanation.`

  // The post itself: pasted text as it is, or the public page's text when LinkedIn serves one.
  const given = String(url).trim()
  let post = given
  if (/^https?:\/\//i.test(given)) {
    try {
      const page = await fetch(given, { headers: { 'User-Agent': 'Mozilla/5.0 (0nCore)' }, signal: AbortSignal.timeout(12000) })
      const html = page.ok ? await page.text() : ''
      const meta = (n: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]+content=["']([^"']+)`, 'i'))?.[1] || ''
      post = [meta('og:title'), meta('og:description'), meta('description')].filter(Boolean).join('\n').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"')
    } catch { post = '' }
    if (!post.trim()) return NextResponse.json({ error: 'LinkedIn did not show this post without a login. Select the post text, then use Snip & Reply on the selection.' }, { status: 422 })
  }

  const request = `Here is a LinkedIn post:
"""
${post.slice(0, 6000)}
"""

1. Identify the author's name (if shown) and their core argument or pain point.
2. Write a response in this mode: ${(mode || 'comment').toUpperCase()}

Mode instructions:
${modeInstructions[mode] || modeInstructions.comment}

${persona ? `My consulting persona (use to inform positioning — do NOT pitch it directly):\n"${persona}"` : ''}

Return ONLY this JSON:
{
  "author": "author name from the post, or empty",
  "hook": "one sentence summary of their core point",
  "response": "the exact LinkedIn text ready to copy-paste"
}`

  try {
    const a = await askOn3({ email: caller.email, userId: caller.userId, request, rules: systemPrompt, format: 'json', kind: 'write' })
    if (!a.ok) return NextResponse.json({ error: a.error }, { status: 502 })
    const parsed = jsonOf<{ author?: string; hook?: string; response?: string }>(a.text)
    return NextResponse.json(parsed?.response ? parsed : { author: '', hook: '', response: a.text })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 502 })
  }
}
