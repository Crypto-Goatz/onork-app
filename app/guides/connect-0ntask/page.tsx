/**
 * /guides/connect-0ntask — sign in to 0nTask (app.0ntask.com) with a 0nCore
 * account through "Sign in with 0n3", make a 0nTask key, and add 0nTask to
 * Claude as a connector at https://app.0ntask.com/api/v1/mcp.
 *
 * A static route beside app/guides/[slug]: the "Build With 0n" registry there is
 * a markdown series with build times and revenue lines, not a setup walkthrough.
 * Content and its sources: lib/guides/connect.ts. Renderer: components/guides/ConnectGuide.tsx.
 */
import type { Metadata } from 'next'
import { ConnectGuide } from '@/components/guides/ConnectGuide'
import { CONNECT_0NTASK as guide } from '@/lib/guides/connect'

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

export default function ConnectOnTaskGuidePage() {
  return <ConnectGuide guide={guide} />
}
