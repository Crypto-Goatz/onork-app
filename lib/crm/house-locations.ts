/**
 * THE PLATFORM'S OWN CRM SUB-ACCOUNTS ("house" locations).
 *
 * Code that acts for a customer must never bind that customer to one of these,
 * link one to their account, or mint a token for one on their behalf. Only the
 * owner (lib/owner.ts) may be handed one.
 *
 * Ids are trimmed before they are compared: profiles already carry a house id
 * with a trailing newline (see lib/addons/entitlements.ts), and an untrimmed
 * compare would wave it through.
 *
 * Extra house ids can be added without a code change through
 * CRM_HOUSE_LOCATION_IDS (comma-separated).
 *
 * Also the ownership rule (2026-12-12): a house location is never a
 * non-admin's, even when it sits on their profile — lib/crm/user-location.ts,
 * lib/crm/owned-locations.ts and lib/auth-context.ts all ask isHouseLocation.
 */
import { FAMILY_LOCATIONS } from '@/lib/family-locations'

const HOUSE_LOCATION_ID = 'nphConTwfHcVE1oA0uep'

export function houseLocationIds(): Set<string> {
  const ids = [
    HOUSE_LOCATION_ID,
    process.env.CRM_LOCATION_ID,
    process.env.CRM_COMMUNITY_LOCATION_ID,
    process.env.CRM_AGENT_STUDIO_LOCATION_ID,
    ...(process.env.CRM_HOUSE_LOCATION_IDS || '').split(','),
    // The company's other own accounts (RocketOpp, 0nMCP), marked `house` in
    // the family list so the two lists cannot drift (2026-12-12).
    ...FAMILY_LOCATIONS.filter((f) => f.house).map((f) => f.locationId),
  ]
  return new Set(ids.map((v) => (v || '').trim()).filter(Boolean))
}

export function isHouseLocation(id: string | null | undefined): boolean {
  const v = (id || '').trim()
  return !!v && houseLocationIds().has(v)
}
