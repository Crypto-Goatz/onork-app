import type { MetadataRoute } from 'next'

const PRIVATE = [
  '/vip/',         // VIP client dashboards (live customer data)
  '/dashboard/',
  '/console/',
  '/canvas/',
  '/welcome/',
  '/api/',
  '/auth/',
  '/admin/',
  // Signed-in app surfaces and /checkout (2026-12-12). No trailing
  // slash on purpose: '/crm' blocks the bare path and everything under it,
  // where '/crm/' would leave '/crm' itself open. No public route starts with
  // any of these prefixes. /signup and /login stay crawlable.
  '/crm',
  '/hub',
  '/vault',
  '/portal',
  '/profile',
  '/checkout',
  '/onboarding',
]

export default function robots(): MetadataRoute.Robots {
  const rules = (ua: string) => ({
    userAgent: ua,
    allow: '/',
    disallow: PRIVATE,
  })
  return {
    rules: [
      rules('*'),
      rules('GPTBot'),
      rules('ChatGPT-User'),
      rules('Claude-Web'),
      rules('Anthropic-AI'),
      rules('PerplexityBot'),
    ],
    sitemap: 'https://www.0ncore.com/sitemap.xml',
  }
}
