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
 */
const HOUSE_LOCATION_ID = 'nphConTwfHcVE1oA0uep'

export function houseLocationIds(): Set<string> {
  const ids = [
    HOUSE_LOCATION_ID,
    process.env.CRM_LOCATION_ID,
    process.env.CRM_COMMUNITY_LOCATION_ID,
    process.env.CRM_AGENT_STUDIO_LOCATION_ID,
    ...(process.env.CRM_HOUSE_LOCATION_IDS || '').split(','),
  ]
  return new Set(ids.map((v) => (v || '').trim()).filter(Boolean))
}

export function isHouseLocation(id: string | null | undefined): boolean {
  const v = (id || '').trim()
  return !!v && houseLocationIds().has(v)
}
