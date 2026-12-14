#!/usr/bin/env node
/**
 * gen-content-lastmod — the per-URL `lastmod` the sitemap reports.
 *
 * The sitemap used to stamp every URL with `new Date()`, so all 18 entries carried
 * the same build timestamp and it changed on every deploy. A lastmod that moves
 * when nothing changed is a lastmod crawlers learn to ignore, which costs the
 * signal on the pages that genuinely did change.
 *
 * Truth for a static page is "when was this file last committed". `mtime` cannot
 * answer that — a CI checkout stamps every file with the checkout time, which is
 * the build-timestamp bug again with extra steps. Git history can.
 *
 * One `git log` walk over the whole history, newest commit first; the first time a
 * path appears is its last-modified date. Output is committed as
 * lib/content-lastmod.json so the sitemap has real dates even where history is not
 * available at build time.
 *
 * Vercel checks out with limited depth, so on that build the walk sees only recent
 * commits. Paths it cannot date KEEP the committed value rather than being reset —
 * and the run prints how many of each, because a fallback nobody can see is how a
 * stale sitemap goes unnoticed for a year.
 *
 * SHALLOW CLONES LIE, NOT JUST OMIT (measured 2026-12-12). The oldest commit in a
 * shallow checkout has no parent in the clone, so `git log` shows it ADDING every
 * file that existed at that point. On the deploy Action's default depth-1 checkout
 * that commit is HEAD, so every static page was "last modified" at the deploy
 * commit — and the Vercel-side fallback build, which has no .git, kept that
 * rewritten manifest from the upload: 114 of 180 sitemap lastmod values were one
 * timestamp (deploy run 48911902190). Dates that come
 * only from a shallow-boundary commit are therefore ignored and the committed
 * value is kept. The deploy workflow now checks out full history as well
 * (.github/workflows/deploy.yml, fetch-depth: 0); this guard is for every other
 * place a build runs.
 */

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..')
const OUT = join(ROOT, 'lib', 'content-lastmod.json')
const PREFIX = '[content-lastmod]'

/** Everything the sitemap can cite as a source of truth for a URL's content. */
function trackedFiles() {
  const files = []
  const walk = (dir) => {
    if (!existsSync(dir)) return
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name === 'page.tsx' || entry.name.endsWith('.md')) files.push(relative(ROOT, full))
    }
  }
  walk(join(ROOT, 'app'))
  walk(join(ROOT, 'content', 'guides'))
  for (const f of ['lib/marketplace-data.ts', 'lib/compare-data.ts', 'lib/guides/registry.ts']) {
    if (existsSync(join(ROOT, f))) files.push(f)
  }
  return files
}

/**
 * The commits at the cut of a shallow clone. Their diff is against nothing, so any
 * date read from them is the cut, not the content. Empty for a full clone.
 */
function shallowBoundaries() {
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
  try {
    if (git('rev-parse', '--is-shallow-repository') !== 'true') return new Set()
    const file = git('rev-parse', '--git-path', 'shallow')
    const path = isAbsolute(file) ? file : join(ROOT, file)
    const hashes = existsSync(path) ? readFileSync(path, 'utf8').split('\n').map(h => h.trim()).filter(Boolean) : []
    console.log(PREFIX, `shallow clone: ignoring dates from ${hashes.length} boundary commit(s)`)
    return new Set(hashes)
  } catch (err) {
    console.warn(PREFIX, 'could not tell whether this clone is shallow —', err.message.split('\n')[0])
    return new Set()
  }
}

/** path -> ISO date of the newest commit that touched it, from one history walk. */
function gitLastModified() {
  const dates = new Map()
  let out
  try {
    out = execFileSync(
      'git',
      ['log', '--pretty=format:@%H %cI', '--name-only', '--diff-filter=ACMRT', '--', 'app', 'content', 'lib'],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
    )
  } catch (err) {
    // The platform's own words, not a generic "git failed".
    console.warn(PREFIX, 'git log unavailable —', err.message.split('\n')[0])
    return dates
  }

  const boundaries = shallowBoundaries()
  let current = null
  for (const line of out.split('\n')) {
    if (line.startsWith('@')) {
      const [hash, date] = line.slice(1).split(' ')
      current = boundaries.has(hash) ? null : date
      continue
    }
    const path = line.trim()
    if (!path || !current) continue
    if (!dates.has(path)) dates.set(path, current) // newest commit wins; history is newest-first
  }
  return dates
}

const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}
const fromGit = gitLastModified()

const manifest = {}
let dated = 0
let kept = 0
let missing = []

for (const file of trackedFiles().sort()) {
  const git = fromGit.get(file)
  if (git) { manifest[file] = new Date(git).toISOString(); dated++ }
  else if (previous[file]) { manifest[file] = previous[file]; kept++ }
  else missing.push(file)
}

writeFileSync(OUT, JSON.stringify(manifest, null, 2) + '\n')

console.log(PREFIX, `${dated} dated from git, ${kept} kept from the committed manifest, ${missing.length} undated`)
if (kept > 0) console.log(PREFIX, 'kept values mean this checkout lacks the history for those paths (shallow clone).')
if (missing.length > 0) {
  console.log(PREFIX, 'undated (sitemap will fall back to the build date):')
  for (const f of missing.slice(0, 20)) console.log(PREFIX, '  -', f)
  if (missing.length > 20) console.log(PREFIX, `  … and ${missing.length - 20} more`)
}
