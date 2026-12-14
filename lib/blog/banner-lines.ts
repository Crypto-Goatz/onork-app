/**
 * Pure helpers for the blog banner headline (no imports, safe on the edge).
 * Stored form: "RUN YOUR|BUSINESS|BY VOICE." — one line per "|", the last line green.
 */

export const MAX_LINE = 14

/** Split words into lines of at most MAX_LINE characters (a long word gets its own line). */
function toLines(text: string, max = MAX_LINE): string[] {
  const lines: string[] = []
  let cur = ''
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w } else cur = cur ? cur + ' ' + w : w
  }
  if (cur) lines.push(cur)
  return lines
}

export function clean(s: string): string {
  return s.replace(/[‐-―]/g, '-').replace(/["“”]/g, '').replace(/\s+/g, ' ').trim().toUpperCase()
}

/** Without an AI: the part of the title after a colon if it is short, else the title, cut to three lines. */
export function fallbackHeadline(title: string): string {
  const parts = title.split(/:\s+/)
  const tail = parts.length > 1 ? parts[parts.length - 1]! : ''
  const pick = tail && tail.length <= 36 ? tail : parts[0]!
  // Wider lines (the banner shrinks the type to fit) before ever cutting words off.
  let lines = toLines(clean(pick))
  for (const max of [18, 22, 26]) if (lines.length > 3) lines = toLines(clean(pick), max)
  lines = lines.slice(0, 3)
  if (!/[.!?]$/.test(lines[lines.length - 1] || '')) lines[lines.length - 1] = (lines[lines.length - 1] || '') + '.'
  return lines.join('|')
}

/** Parse a stored headline into lines; anything unusable falls back to the title. */
export function headlineLines(stored: string | null | undefined, title: string): string[] {
  const raw = (stored && stored.trim()) || fallbackHeadline(title)
  const lines = raw.split('|').map((l) => clean(l)).filter(Boolean).slice(0, 3)
  return lines.length ? lines : fallbackHeadline(title).split('|')
}
