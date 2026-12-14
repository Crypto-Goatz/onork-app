/**
 * The short headline printed on a blog post's banner (Mike's look, 2026-12-13:
 * "RUN YOUR / BUSINESS / BY VOICE." — two or three short white lines, the last
 * one in 0n green).
 *
 * Stored as text in blog_posts.banner_headline, one line per "|":
 * "RUN YOUR|BUSINESS|BY VOICE." The last line is the green one.
 */

import { groqChat } from '@/lib/groq'

import { MAX_LINE, clean, fallbackHeadline } from './banner-lines'
export { fallbackHeadline, headlineLines } from './banner-lines'

export interface BannerCopy {
  /** "LINE|LINE|LINE" — see headlineLines */
  headline: string
  /** One sentence describing a real photographic scene for this post, or '' */
  scene: string
}

/** Ask Groq for a punchy 2–5 word banner line and a photo scene; falls back to the title on any failure. */
export async function writeBannerCopy(title: string, excerpt?: string | null): Promise<BannerCopy> {
  try {
    const { text } = await groqChat({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      reasoning_effort: 'low',
      temperature: 0.6,
      max_tokens: 400,
      json: true,
      user:
        `Write the banner headline for this blog post. It sits over a photo in huge capital letters.\n` +
        `Title: ${title}\n${excerpt ? `Summary: ${excerpt}\n` : ''}\n` +
        `Rules: 2 to 5 words, a plain promise to the reader (example: "Run your business by voice."), ` +
        `no brand names, no numbers, no claims of results, ends with a period. ` +
        `Split it into 2 or 3 lines of at most ${MAX_LINE} characters each; the last line is the punchline.\n` +
        `Also describe ONE realistic photograph that shows this topic in a real place where a small-business owner works ` +
        `(an office, a car, a shop, a desk at night, a phone in a hand). One sentence, no people's faces in close-up, no text or logos.\n` +
        `Answer as JSON: {"lines": ["RUN YOUR", "BUSINESS", "BY VOICE."], "scene": "..."}`,
    })
    const parsed = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] || '{}')
    const scene = typeof parsed.scene === 'string' ? parsed.scene.slice(0, 400) : ''
    const lines = (parsed.lines || [])
      .map((l: unknown) => clean(String(l)))
      .filter((l: string) => l && l.length <= MAX_LINE + 2)
    return { headline: lines.length >= 2 && lines.length <= 3 ? lines.join('|') : fallbackHeadline(title), scene }
  } catch (e) {
    console.error('[blog-banner] headline failed:', e instanceof Error ? e.message : e)
  }
  return { headline: fallbackHeadline(title), scene: '' }
}
