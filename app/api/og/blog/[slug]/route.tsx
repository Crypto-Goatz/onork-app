/**
 * Blog post banner — GET /api/og/blog/[slug] → 1200×675 PNG.
 *
 * Mike's look (2026-12-13, set by the CarPlay post): a real photograph, a dark
 * fade on the left, a two-or-three-line headline in heavy capitals with the last
 * line in 0n green, and the 0NCORE logo bottom-left. Used as the post's hero, its
 * og:image and its JSON-LD image.
 *
 * - The photo is blog_posts.image (made by lib/blog/featured-image.ts, no words in it).
 * - The words are blog_posts.banner_headline ("RUN YOUR|BUSINESS|BY VOICE."),
 *   or a cut of the title when that is empty.
 * - banner_has_text = the image is already a finished banner (words baked in):
 *   it is served as it is.
 */

import { ImageResponse } from 'next/og'
import { headlineLines } from '@/lib/blog/banner-lines'

export const runtime = 'edge'

const W = 1200
const H = 675
const GREEN = '#7ed957'

const fontData = fetch(new URL('./inter-800.ttf', import.meta.url)).then((r) => r.arrayBuffer())
const logoData = fetch(new URL('./logo.png', import.meta.url)).then((r) => r.arrayBuffer())

function toDataUrl(buf: ArrayBuffer, type: string): string {
  let bin = ''
  const bytes = new Uint8Array(buf)
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${type};base64,${btoa(bin)}`
}

type Row = { title: string; image: string | null; banner_headline: string | null; banner_has_text: boolean | null }

async function readPost(slug: string): Promise<Row | null> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!base || !key) return null
  const url = `${base}/rest/v1/blog_posts?slug=eq.${encodeURIComponent(slug)}&status=eq.published&select=title,image,banner_headline,banner_has_text&limit=1`
  const res = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
  if (!res.ok) {
    console.error('[og/blog] read failed', res.status, (await res.text()).slice(0, 200))
    return null
  }
  const rows = (await res.json()) as Row[]
  return rows[0] || null
}

const CACHE = 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await readPost(slug)
  if (!post) return new Response('Not found', { status: 404 })

  // A finished banner (words already in the picture): pass it through.
  if (post.banner_has_text && post.image) {
    const img = await fetch(post.image)
    if (img.ok) {
      return new Response(img.body, { headers: { 'Content-Type': img.headers.get('content-type') || 'image/jpeg', 'Cache-Control': CACHE } })
    }
  }

  const photo = post.image && /^https?:\/\//.test(post.image) && !post.image.endsWith('.svg')
    ? post.image
    : new URL('/brand/oncore-hero.jpg', req.url).toString()
  const lines = headlineLines(post.banner_headline, post.title)
  const longest = Math.max(...lines.map((l) => l.length))
  // 14 characters fill ~45% of the width at 76px; shrink for longer lines.
  const size = Math.round(Math.min(76, (W * 0.5) / Math.max(longest, 8) / 0.62))
  const [font, logo] = await Promise.all([fontData, logoData])

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: 'flex', position: 'relative', background: '#05080c' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} width={W} height={H} style={{ position: 'absolute', top: 0, left: 0, width: W, height: H, objectFit: 'cover' }} alt="" />
        <div
          style={{
            position: 'absolute', top: 0, left: 0, width: W, height: H, display: 'flex',
            backgroundImage: 'linear-gradient(90deg, rgba(3,5,8,0.97) 0%, rgba(3,5,8,0.9) 28%, rgba(3,5,8,0.55) 48%, rgba(3,5,8,0) 66%)',
          }}
        />
        <div
          style={{
            position: 'absolute', top: 0, left: 0, width: W, height: H, display: 'flex',
            backgroundImage: 'linear-gradient(0deg, rgba(3,5,8,0.55) 0%, rgba(3,5,8,0) 30%)',
          }}
        />
        <div style={{ position: 'absolute', left: 64, top: 0, height: H * 0.78, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          {lines.map((line, i) => (
            <div
              key={i}
              style={{
                fontFamily: 'Inter', fontWeight: 800, fontSize: size, lineHeight: 1.02, letterSpacing: '-0.01em',
                color: i === lines.length - 1 ? GREEN : '#ffffff', display: 'flex',
              }}
            >
              {line}
            </div>
          ))}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={toDataUrl(logo, 'image/png')} width={216} height={36} style={{ position: 'absolute', left: 64, bottom: 64 }} alt="" />
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [{ name: 'Inter', data: font, weight: 800, style: 'normal' }],
      headers: { 'Cache-Control': CACHE },
    },
  )
}
