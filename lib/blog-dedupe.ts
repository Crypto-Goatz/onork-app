/**
 * Blog duplicates — which post answers a topic, and where the others go.
 *
 * The blog cron wrote 39 posts from 5 topics (measured 2026-12-12). It picked
 * "unused" topics by comparing a slug made from the TOPIC with slugs made from
 * generated TITLES, which never match, so the first five topics stayed unused
 * forever and were rewritten under a new title every few days. The map in
 * lib/blog-dedupe.json records one keeper per topic; every other post on that
 * topic permanently redirects to it and is left out of the sitemap and the
 * listings. Rows are not deleted, so the redirect has somewhere to start from
 * and the content can be reviewed.
 *
 * The cron's own guard is `topic_key` on public.blog_posts (unique when set) —
 * see supabase/migrations/20261212120000_blog_posts_topic_key.sql. blogTopicKey()
 * below is the single normaliser for that key; the JSON's cron groups are
 * checked against it at load so the two cannot drift apart silently.
 */

import DEDUPE_JSON from '@/lib/blog-dedupe.json'

interface DedupePost {
  slug: string
  category: string
  words: number
  publishedAt: string
}

interface DedupeGroup {
  topicKey: string
  topic: string
  source: string
  keeper: DedupePost
  duplicates: DedupePost[]
}

interface DedupeFile {
  measuredAt: string
  groups: DedupeGroup[]
  coveredTopics: { topicKey: string; topic: string; coveredBy: string }[]
}

const DEDUPE = DEDUPE_JSON as DedupeFile

/**
 * The topic key the cron stores and compares. Lower-case ASCII words joined by
 * hyphens, so punctuation, accents and dash styles ("—", "‑", "-") cannot make
 * one topic look like two.
 */
export function blogTopicKey(topic: string): string {
  return topic
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}

/** duplicate slug → keeper slug. Built once; a malformed map fails loudly at build. */
const KEEPER_OF: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>()
  const keepers = new Set(DEDUPE.groups.map(g => g.keeper.slug))
  for (const g of DEDUPE.groups) {
    if (g.source === 'groq-cron' && blogTopicKey(g.topic) !== g.topicKey) {
      throw new Error(`[blog-dedupe] topicKey "${g.topicKey}" is not blogTopicKey("${g.topic}")`)
    }
    for (const d of g.duplicates) {
      if (keepers.has(d.slug)) throw new Error(`[blog-dedupe] "${d.slug}" is both a keeper and a duplicate`)
      if (map.has(d.slug)) throw new Error(`[blog-dedupe] "${d.slug}" is listed in two groups`)
      map.set(d.slug, g.keeper.slug)
    }
  }
  return map
})()

/** The keeper's slug when `slug` is a known duplicate, else null. */
export function keeperSlugOf(slug: string): string | null {
  return KEEPER_OF.get(slug) ?? null
}

/**
 * The keeper post for a duplicate, looked up in the live post list so the
 * redirect uses the keeper's real category. Null when `slug` is not a duplicate
 * or when the keeper is not published — then the duplicate is served as itself
 * rather than redirected to a 404.
 */
export function keeperFor<T extends { slug: string }>(slug: string, posts: readonly T[]): T | null {
  const keeper = KEEPER_OF.get(slug)
  if (!keeper) return null
  return posts.find(p => p.slug === keeper) ?? null
}

/** Posts minus every duplicate whose keeper is present in the same list. */
export function withoutDuplicates<T extends { slug: string }>(posts: readonly T[]): T[] {
  const present = new Set(posts.map(p => p.slug))
  return posts.filter(p => {
    const keeper = KEEPER_OF.get(p.slug)
    return !(keeper && present.has(keeper))
  })
}
