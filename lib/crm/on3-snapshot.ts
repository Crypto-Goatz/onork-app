/**
 * NO CRM SUB-ACCOUNT WITHOUT THE 0n3 SNAPSHOT (Mike 2026-12-14: "make sure that I AM NEVER using an account that doesnt
 * use the 0n3 snapshot included too!!!"). The 0n3 snapshot is taken from the template sub-account PS96ZP0Hx7zmFsm8lPI9
 * ("0n Template — DO NOT USE"). The platform applies a snapshot only at creation (`POST /locations/` with snapshotId),
 * so a sub-account made without it stays bare for good, while it is still billed.
 *
 * Every 0nCore route that creates a sub-account asks this one function. Unset or malformed → the route REFUSES to create
 * anything and says why; there is no "create it bare and log a warning" path any more.
 *
 * One setting: CRM_0N3_SNAPSHOT_ID. The older names are read only so a value already set keeps working.
 */
export const ON3_TEMPLATE_LOCATION = 'PS96ZP0Hx7zmFsm8lPI9'

export function on3SnapshotId(): string {
  const v = (process.env.CRM_0N3_SNAPSHOT_ID || process.env.CRM_MASTER_SNAPSHOT_ID || process.env.CRM_BASE_SNAPSHOT_ID || '').trim()
  return /^[A-Za-z0-9]{15,30}$/.test(v) ? v : ''
}

export const NO_ON3_SNAPSHOT =
  'Not created: no CRM sub-account is made without the 0n3 snapshot, and CRM_0N3_SNAPSHOT_ID is not set. ' +
  'Snapshot the 0n3 template sub-account in the CRM agency view, then set CRM_0N3_SNAPSHOT_ID to its id.'
