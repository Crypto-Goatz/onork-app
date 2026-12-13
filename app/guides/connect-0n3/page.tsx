/**
 * /guides/connect-0n3 — connect a 0nCore account to 0n3 (0n3.app) and add 0n3
 * to Claude as a connector at https://0n3.app/mcp.
 *
 * A static route beside app/guides/[slug]: the "Build With 0n" registry there is
 * a markdown series with build times and revenue lines, not a setup walkthrough.
 * Content and its sources: lib/guides/connect.ts. Renderer: components/guides/ConnectGuide.tsx.
 */
import type { Metadata } from 'next'
import { ConnectGuide } from '@/components/guides/ConnectGuide'
import { CONNECT_0N3 as guide } from '@/lib/guides/connect'

export const dynamic = 'force-static'

const url = `https://www.0ncore.com/guides/${guide.slug}`

export const metadata: Metadata = {
  title: guide.title,
  description: guide.description,
  alternates: { canonical: url },
  openGraph: {
    title: guide.title,
    description: guide.description,
    url,
    type: 'article',
    images: [{ url: guide.art.src, width: guide.art.width, height: guide.art.height, alt: '' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: guide.title,
    description: guide.description,
    images: [guide.art.src],
  },
  other: { 'cro9:living': '1' },
}

export default function ConnectOn3GuidePage() {
  return <ConnectGuide guide={guide} />
}
