import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { getPost, getPostContent, getPublishedPosts, getCategory } from '@/lib/blog/data'
import { keeperFor, withoutDuplicates } from '@/lib/blog-dedupe'
import { CRM_PLAN_NOTE, SIGNUP_CTA, SIGNUP_HREF } from '@/lib/offer'
import CATALOG from '@/lib/catalog-count.json'

// The banner is cached for a week at the edge; the version is the photo's file
// name plus when the post last changed, so a new photo or headline is a new URL.
function bannerUrl(post: { slug: string; image: string | null; lastModified?: string | null }, origin = 'https://www.0ncore.com'): string {
  const v = `${(post.image || '').split('/').pop() || '0'}-${post.lastModified || ''}`
  return `${origin}/api/og/blog/${post.slug}?v=${encodeURIComponent(v).slice(0, 80)}`
}

/**
 * The counts in the closing CTA are DERIVED (lib/catalog-count.json, measured
 * on every build, rounded down), never typed: this line used to say "1,554
 * tools. 96 services." while the footer measured 1,319 across 106.
 */
const CTA_COUNTS = CATALOG.ok
  ? `${CATALOG.capabilitiesDisplay!.toLocaleString()}+ capabilities across ${CATALOG.servicesDisplay}+ services. One AI brain.`
  : 'One AI brain for every service you connect.'

export const revalidate = 3600

// Duplicates are not pre-rendered: they render on first request only to 308 to
// their keeper (lib/blog-dedupe.json), so the redirect is a real HTTP redirect.
export async function generateStaticParams() {
  const posts = withoutDuplicates(await getPublishedPosts())
  return posts.map(p => ({ category: p.categorySlug, slug: p.slug }))
}

/**
 * A post the cron wrote again under a new title permanently redirects to the
 * one post kept for that topic. Called from both generateMetadata and the page
 * so neither renders the duplicate's own title or canonical.
 */
async function redirectIfDuplicate(slug: string): Promise<void> {
  const keeper = keeperFor(slug, await getPublishedPosts())
  if (keeper) permanentRedirect(`/blog/${keeper.categorySlug}/${keeper.slug}`)
}

export async function generateMetadata({ params }: { params: Promise<{ category: string; slug: string }> }): Promise<Metadata> {
  const { category, slug } = await params
  await redirectIfDuplicate(slug)
  const post = await getPost(category, slug)
  if (!post) return { title: 'Post Not Found' }
  const description = post.metaDescription || post.excerpt || undefined
  const url = `https://www.0ncore.com/blog/${post.categorySlug}/${post.slug}`
  return {
    // The root layout appends " · 0nCore". A title that already names the
    // brand is used as-is so the brand never appears twice.
    title: /0ncore/i.test(post.title) ? { absolute: post.title } : post.title,
    description,
    openGraph: {
      title: post.title, description: description || '',
      url, type: 'article',
      publishedTime: post.publishedAt, modifiedTime: post.lastModified,
      images: [{ url: bannerUrl(post), width: 1200, height: 675, alt: post.title }],
    },
    alternates: { canonical: url },
  }
}

// Simple markdown-ish renderer (handles ## headers, | tables, **bold**, *italic*, `code`, [links], ---, lists)
// Post bodies are stored text (some written by models from outside input), so
// they are escaped before the markdown is turned into HTML (2026-12-13).
function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

function renderContent(md: string): string {
  return escapeHtml(md || '')
    .split('\n\n')
    .map(block => {
      block = block.trim()
      if (!block) return ''

      // Headers
      if (block.startsWith('## ')) return `<h2 style="font-size:24px;font-weight:800;margin:32px 0 12px;letter-spacing:-0.02em;">${block.slice(3)}</h2>`
      if (block.startsWith('### ')) return `<h3 style="font-size:18px;font-weight:700;margin:24px 0 8px;">${block.slice(4)}</h3>`

      // HR
      if (block === '---') return '<hr style="border:none;border-top:1px solid rgba(255,255,255,0.06);margin:32px 0;" />'

      // Table
      if (block.includes('|') && block.includes('---')) {
        const rows = block.split('\n').filter(r => r.trim() && !r.includes('---'))
        const header = rows[0]?.split('|').map(c => c.trim()).filter(Boolean)
        const body = rows.slice(1).map(r => r.split('|').map(c => c.trim()).filter(Boolean))
        return `<div style="overflow-x:auto;margin:16px 0;"><table style="width:100%;border-collapse:collapse;font-size:13px;"><thead><tr>${(header || []).map(h => `<th style="text-align:left;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.08);color:rgba(255,255,255,0.5);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;">${h}</th>`).join('')}</tr></thead><tbody>${body.map(row => `<tr>${row.map(cell => `<td style="padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.04);color:rgba(255,255,255,0.7);">${inline(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      }

      // Ordered list
      if (/^\d+\.\s/.test(block)) {
        const items = block.split('\n').map(l => l.replace(/^\d+\.\s*/, ''))
        return `<ol style="padding-left:20px;margin:12px 0;display:flex;flex-direction:column;gap:8px;">${items.map(i => `<li style="font-size:15px;color:rgba(255,255,255,0.65);line-height:1.7;">${inline(i)}</li>`).join('')}</ol>`
      }

      // Unordered list
      if (block.startsWith('- ')) {
        const items = block.split('\n').map(l => l.replace(/^-\s*/, ''))
        return `<ul style="padding-left:20px;margin:12px 0;display:flex;flex-direction:column;gap:6px;">${items.map(i => `<li style="font-size:15px;color:rgba(255,255,255,0.65);line-height:1.7;">${inline(i)}</li>`).join('')}</ul>`
      }

      // Paragraph
      return `<p style="font-size:15px;color:rgba(255,255,255,0.65);line-height:1.8;margin:12px 0;">${inline(block)}</p>`
    })
    .join('')
}

function inline(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:#f0f4f8;font-weight:600;">$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code style="background:rgba(126,217,87,0.08);padding:1px 5px;border-radius:4px;font-size:13px;color:#7ed957;">$1</code>')
    .replace(/\[(.+?)\]\((.+?)\)/g, (_m, label: string, href: string) =>
      /^(https?:\/\/|\/(?!\/)|#|mailto:)/i.test(href)
        ? `<a href="${href}" style="color:#7ed957;text-decoration:underline;">${label}</a>`
        : label)
}

export default async function BlogPostPage({ params }: { params: Promise<{ category: string; slug: string }> }) {
  const { category, slug } = await params
  await redirectIfDuplicate(slug)
  const post = await getPost(category, slug)
  if (!post) notFound()

  const cat = await getCategory(category)
  const content = await getPostContent(slug)

  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'BlogPosting',
    headline: post.title, description: post.metaDescription || post.excerpt,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `https://www.0ncore.com/blog/${category}/${slug}` },
    url: `https://www.0ncore.com/blog/${category}/${slug}`,
    datePublished: post.publishedAt, dateModified: post.lastModified,
    author: { '@type': 'Person', name: post.authorName },
    publisher: { '@type': 'Organization', name: '0nCore', url: 'https://www.0ncore.com', logo: { '@type': 'ImageObject', url: 'https://www.0ncore.com/brand/0ncore-logo-light.png' } },
    image: bannerUrl(post),
    articleSection: post.categoryName,
    wordCount: post.wordCount,
    timeRequired: `PT${post.readingTime}M`,
  }

  return (
    <div style={{ background: '#020810', color: '#fff', minHeight: '100vh' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <nav style={{ position: 'sticky', top: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'clamp(10px, 2vw, 14px) clamp(16px, 4vw, 32px)', background: 'rgba(2,8,16,0.96)', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
        <Link href="/" style={{ textDecoration: 'none' }}><img src="/brand/0ncore-logo-dark.png" alt="0nCore" style={{ height: 28, objectFit: 'contain' }} /></Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <Link href="/blog" style={{ fontSize: 13, color: '#7ed957', textDecoration: 'none', fontWeight: 600 }}>Blog</Link>
          <Link href="/login" style={{ fontSize: 13, fontWeight: 600, color: '#020810', background: '#7ed957', padding: '7px 18px', borderRadius: 8, textDecoration: 'none' }}>Get Started</Link>
        </div>
      </nav>

      {/* Hero Image */}
      <div style={{ maxWidth: 900, margin: '0 auto', padding: 'clamp(16px, 3vw, 24px) clamp(16px, 4vw, 24px) 0' }}>
        <img
          src={bannerUrl(post, '')}
          alt={post.title}
          width={1200}
          height={675}
          style={{ width: '100%', height: 'auto', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 16, border: '1px solid rgba(255,255,255,0.06)', background: '#05080c' }}
        />
      </div>

      <article style={{ maxWidth: 720, margin: '0 auto', padding: 'clamp(24px, 4vw, 40px) clamp(16px, 4vw, 24px) 80px' }}>
        {/* Breadcrumb */}
        <div style={{ display: 'flex', gap: 6, fontSize: 12, color: 'rgba(255,255,255,0.3)', marginBottom: 24 }}>
          <Link href="/" style={{ color: 'inherit', textDecoration: 'none' }}>Home</Link><span>/</span>
          <Link href="/blog" style={{ color: 'inherit', textDecoration: 'none' }}>Blog</Link><span>/</span>
          <Link href={`/blog/${category}`} style={{ color: 'inherit', textDecoration: 'none' }}>{cat?.name || category}</Link><span>/</span>
          <span style={{ color: 'rgba(255,255,255,0.5)' }}>{post.title.slice(0, 40)}...</span>
        </div>

        {/* Meta */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: cat?.color || '#7ed957', background: `${cat?.color || '#7ed957'}15`, padding: '3px 10px', borderRadius: 10, border: `1px solid ${cat?.color || '#7ed957'}30`, textTransform: 'uppercase' }}>
            {cat?.name || category}
          </span>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>{new Date(post.publishedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>{post.readingTime} min read</span>
        </div>

        {/* Title */}
        <h1 style={{ fontSize: 'clamp(28px, 5vw, 40px)', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.15, margin: '0 0 12px' }}>
          {post.title}
        </h1>
        {post.excerpt && <p style={{ fontSize: 18, color: 'rgba(255,255,255,0.5)', lineHeight: 1.6, margin: '0 0 32px' }}>{post.excerpt}</p>}

        {/* Author */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32, paddingBottom: 24, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(126,217,87,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#7ed957' }}>
            {post.authorName.charAt(0)}
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{post.authorName}</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>{post.authorTitle || '0nCore'}</div>
          </div>
        </div>

        {/* Content */}
        <div dangerouslySetInnerHTML={{ __html: renderContent(content) }} />

        {/* CTA */}
        {/* Label, href and note from lib/offer.ts; counts from the catalog. */}
        <div className="mt-12 rounded-[20px] border border-[#7ed957]/25 bg-[#7ed957]/[0.05] p-8 text-center">
          <h3 className="mb-2 text-xl font-black">Ready to try 0nCore?</h3>
          <p className="mb-4 text-sm text-white/70">{CTA_COUNTS}</p>
          <Link
            href={SIGNUP_HREF}
            className="inline-flex min-h-[44px] max-w-full items-center justify-center text-balance rounded-xl bg-[#7ed957] px-7 py-3 text-center text-[15px] font-extrabold text-[#020810] no-underline"
          >
            {SIGNUP_CTA}
          </Link>
          <p className="mt-3 text-xs text-white/70">{CRM_PLAN_NOTE}</p>
        </div>
      </article>

      <footer style={{ padding: '16px clamp(16px, 4vw, 32px)', borderTop: '1px solid rgba(255,255,255,0.04)', textAlign: 'center' }}>
        <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)' }}>© 2026 RocketOpp LLC. Powered by 0nMCP.</span>
      </footer>
    </div>
  )
}
