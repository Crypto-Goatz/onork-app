/**
 * GET /api/cron/blog-images?limit=5
 *
 * Fills each post's banner words (blog_posts.banner_headline) and, when
 * BLOG_BANNER_PHOTOS=1, re-shoots its photo in the banner style
 * (lib/blog/featured-image.ts), stored in the blog-images bucket. Processes a small batch per call
 * (image gen is slow) and returns how many remain, so it can be looped.
 */

import { isCronRequest, cronUnauthorized } from '@/lib/security/guards'
import { verifyAdmin } from '@/lib/admin-gate'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { generateAndStoreFeaturedImage, BANNER_PREFIX } from '@/lib/blog/featured-image'
import { writeBannerCopy } from '@/lib/blog/banner-headline'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

// A post "needs" an image until it has a banner-style photo (2026-12-13: Mike's
// look — a real photo, headline drawn on the left). Old abstract images, local
// SVG placeholders and empty images are all redone. A post whose image already
// carries its own words (banner_has_text) is left alone.
function needsImage(p: { image: string | null; banner_has_text: boolean | null }): boolean {
  if (p.banner_has_text) return false
  return !p.image || !p.image.includes(`/blog-images/${BANNER_PREFIX}`)
}

// New photos are only made when BLOG_BANNER_PHOTOS=1 (2026-12-13). The free
// image source now returns small, watermarked pictures and Gemini's prepaid
// credits are spent, so re-shooting every post would make the blog look worse.
// Until a good source is switched on, this job only writes the banner words.
const photosOn = () => process.env.BLOG_BANNER_PHOTOS === '1'

export async function GET(req: NextRequest) {
  // Vercel cron (Bearer CRON_SECRET) or a signed-in admin only (2026-12-13).
  if (!isCronRequest(req) && !(await verifyAdmin()).ok) return cronUnauthorized()
  const limit = Math.min(Math.max(parseInt(req.nextUrl.searchParams.get('limit') || '5', 10), 1), 8)

  const { data: posts, error } = await admin
    .from('blog_posts')
    .select('id, slug, title, excerpt, category, image, banner_headline, banner_has_text')
    .order('published_at', { ascending: false })
    .limit(200)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const todo = (posts || []).filter((p) => !p.banner_headline || (photosOn() && needsImage(p)))
  const batch = todo.slice(0, limit)

  const results = await Promise.all(
    batch.map(async (p) => {
      const copy = await writeBannerCopy(p.title, p.excerpt)
      const update: { banner_headline: string; image?: string } = { banner_headline: p.banner_headline || copy.headline }
      if (photosOn() && needsImage(p)) {
        const url = await generateAndStoreFeaturedImage(p.slug, p.title, p.category || 'ai-automation', copy.scene)
        if (!url) return { slug: p.slug, ok: false }
        update.image = url
      }
      const { error: upErr } = await admin.from('blog_posts').update(update).eq('id', p.id)
      if (upErr) console.error('[blog-images] update failed:', p.slug, upErr.message)
      return { slug: p.slug, ok: !upErr, headline: update.banner_headline, photo: Boolean(update.image) }
    }),
  )

  const done = results.filter((r) => r.ok).length
  return NextResponse.json({
    processed: done,
    failed: results.length - done,
    remaining: Math.max(todo.length - done, 0),
    results,
  })
}
