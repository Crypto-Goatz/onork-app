/**
 * Structured data — single source of truth for the marketing site.
 *
 * Every JSON-LD block on www.0ncore.com resolves back to ONE Organization and
 * ONE WebSite node, addressed by @id. That is the whole point of putting them
 * here: a Product on /pricing and a SoftwareApplication on /platform that both
 * point at `${SITE}/#organization` are understood as the same publisher, where
 * two hand-written Organization blocks with slightly different names are two
 * companies as far as a crawler is concerned.
 *
 * HOST IS www, ALWAYS. The apex redirects and robots.txt now advertises www
 * (audit C2), so an @id or url written against https://0ncore.com describes a
 * URL that answers with a 308 — a different node from the one the canonical
 * tag points at. Use SITE; never hardcode the apex.
 */

export const SITE = 'https://www.0ncore.com'

export const ORG_ID = `${SITE}/#organization`
export const WEBSITE_ID = `${SITE}/#website`

/** The publisher node. Referenced by @id from every other page's graph. */
export const organization = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: '0nCore',
  legalName: 'RocketOpp LLC',
  url: SITE,
  logo: {
    '@type': 'ImageObject',
    url: `${SITE}/0ncore-logo-light.png`,
  },
  description:
    'Run every client account from one chat. 0nCore installs into the CRM you already use, plans the work, prices it, and runs it once you approve.',
} as const

export const website = {
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  url: SITE,
  name: '0nCore',
  publisher: { '@id': ORG_ID },
} as const

/** Reference the publisher without restating it. */
export const orgRef = { '@id': ORG_ID } as const

/**
 * The two nodes EVERY page repeats.
 *
 * An @id reference only resolves against a node the parser has actually seen,
 * and a parser sees one page at a time. Declaring Organization and WebSite on
 * the homepage alone left `publisher` and `isPartOf` on every other page
 * pointing at nothing — the schema.org validator types those dangling refs as
 * a bare CreativeWork, which is exactly what it looks like: an edge to a node
 * that is not there.
 *
 * So both nodes ship on every page, identical and @id-keyed. That is the same
 * thing Yoast and RankMath do, and it is not duplication: two nodes with one
 * @id are one entity, which is the entire reason @id exists.
 */
export const siteNodes = [organization, website]

export interface FaqItem {
  q: string
  a: string
}

/**
 * FAQPage from the SAME array the page renders.
 *
 * Google requires the answer text in the markup to match what a visitor sees;
 * schema written by hand alongside a rendered list drifts the first time
 * someone edits one and not the other. Pass the render array in, so it cannot.
 *
 * ONE FAQPage PER PAGE. If a page renders two FAQ sections, concatenate the
 * arrays into a single call rather than emitting a second FAQPage block.
 */
export function faqPage(items: readonly FaqItem[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }
}

export interface Crumb {
  name: string
  /** Absolute path, leading slash. `/` for home. */
  path: string
}

export function breadcrumbList(trail: readonly Crumb[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.path === '/' ? SITE : `${SITE}${c.path}`,
    })),
  }
}

/** Wrap nodes in the @graph envelope every page ships. */
export function graph(...nodes: object[]) {
  return { '@context': 'https://schema.org', '@graph': nodes }
}

/**
 * Spread onto a <script> tag:
 *   <script {...jsonLdScript(graph(organization, website))} />
 */
export function jsonLdScript(data: unknown) {
  return {
    type: 'application/ld+json',
    dangerouslySetInnerHTML: { __html: JSON.stringify(data) },
  } as const
}

/* ── Added 2026-12-12 for the keyword guide (/ghl-agency-dashboard) ──────── */

export interface HowToStepInput {
  /** The step's short title, as rendered. */
  name: string
  /** The step's body, as rendered (plain text). */
  text: string
}

/**
 * HowTo from the SAME array the page renders as steps.
 *
 * Same reason as faqPage(): schema typed out beside a rendered list drifts the
 * first time one is edited and the other is not. Build the visible <FxSteps>
 * and this node from one constant.
 */
export function howTo(input: {
  /** Absolute URL + fragment, e.g. `${SITE}/ghl-agency-dashboard#howto`. */
  id: string
  name: string
  description?: string
  steps: readonly HowToStepInput[]
}) {
  return {
    '@type': 'HowTo',
    '@id': input.id,
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    step: input.steps.map((s, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: s.name,
      text: s.text,
    })),
  }
}

/**
 * An Article node for a guide page, published by the one Organization.
 *
 * Dates are ABSOLUTE ISO dates passed in by the page, never `new Date()`: these
 * pages are statically rendered, so a computed date freezes at build time and
 * then lies for the life of the cache (CLAUDE.md, law 6).
 */
export function article(input: {
  /** Path with leading slash, e.g. '/ghl-agency-dashboard'. */
  path: string
  headline: string
  description: string
  /** ISO date, e.g. '2026-12-12'. */
  datePublished: string
  /** ISO date; the "last verified" date the page prints. */
  dateModified: string
  /** Path or absolute URL of the hero image. */
  image?: string
  /** Optional @id references to the page's other nodes (FAQPage, HowTo, …). */
  hasPart?: readonly string[]
}) {
  const url = `${SITE}${input.path}`
  return {
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: input.headline,
    description: input.description,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    inLanguage: 'en',
    url,
    mainEntityOfPage: url,
    isPartOf: { '@id': WEBSITE_ID },
    author: orgRef,
    publisher: orgRef,
    ...(input.image
      ? { image: input.image.startsWith('http') ? input.image : `${SITE}${input.image}` }
      : {}),
    ...(input.hasPart?.length ? { hasPart: input.hasPart.map((id) => ({ '@id': id })) } : {}),
  }
}
