/**
 * GET /api/crm/installation-status
 *
 * Reports CRM connection health for the current user's location. Powers the
 * reauth banner on /crm and elsewhere. Requires Supabase session.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { checkInstallationHealth } from '@/lib/crm-router'
import { canUseLocation } from '@/lib/crm/owned-locations'
import { resolveUserLocation } from '@/lib/crm/user-location'

export async function GET(req: NextRequest) {
  const supabase = await createServerClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Allow override via ?locationId= for users with multiple locations
  const overrideLocation = req.nextUrl.searchParams.get('locationId')

  // Only a location this person owns (2026-12-12: any id was accepted).
  if (overrideLocation && !(await canUseLocation(user.id, overrideLocation))) {
    return NextResponse.json({ error: 'That CRM account is not connected to your 0nCore account.' }, { status: 403 })
  }

  let locationId = overrideLocation
  if (!locationId) {
    // The one location rule (lib/crm/user-location.ts).
    const own = await resolveUserLocation({ supabase, userId: user.id })
    locationId = 'error' in own ? null : own.locationId
  }

  if (!locationId) {
    return NextResponse.json({
      locationId: null,
      status: 'no_install',
      needsReauth: true,
      message: 'No CRM location on file. Connect your CRM to continue.',
      reauthUrl: '/api/oauth/reauth',
    })
  }

  const health = await checkInstallationHealth(locationId)
  return NextResponse.json({
    ...health,
    reauthUrl: health.needsReauth ? '/api/oauth/reauth' : null,
  })
}
