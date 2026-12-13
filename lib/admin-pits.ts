/**
 * Admin PIT resolution — SERVER ONLY.
 *
 * Split out of lib/admin-locations.ts on 2026-08-04: that file holds the public
 * location list and is imported by app/admin/page.tsx, a 'use client'
 * component. This module throws if it is ever evaluated in a browser, so a
 * future client import is a crash in development, not a token in a bundle.
 *
 * Values come from the deployment environment only — never from source.
 * Rotating a location's PIT is an env-var change on Vercel and a redeploy;
 * no code edit. Each location lists the env vars it reads, in order.
 */

if (typeof window !== 'undefined') {
  throw new Error('admin-pits is server-only and must never reach the browser.')
}

/**
 * Static property reads (not process.env[name]) so the bundler can see every
 * variable this module depends on.
 */
function pitCandidates(locationId: string): Array<string | undefined> {
  switch (locationId) {
    case 'F76MNKOMQCMruMrumtdf': // Spa Ligonier
      return [process.env.CRM_PIT_SPA, process.env.CRM_PIT_SPA_LIGONIER]
    case '6MSqx0trfxgLxeHBJE1k': // RocketOpp
      return [process.env.CRM_PIT_ROCKETOPP]
    case 'nphConTwfHcVE1oA0uep': // 0nCore
      return [process.env.CRM_PIT_ONCORE, process.env.CRM_PIT_RAW]
    default:
      return []
  }
}

/**
 * Resolve a PIT for the given admin location. Server-only — never call from a
 * client component. Returns null for an unknown location or when no env var
 * holds a well-formed PIT.
 */
export function getAdminPit(locationId: string): string | null {
  for (const value of pitCandidates(locationId)) {
    const v = value?.trim()
    if (v && v.startsWith('pit-')) return v
  }
  return null
}
