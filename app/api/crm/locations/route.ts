import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { verifyAdmin } from '@/lib/admin-gate'
import { canUseLocation } from '@/lib/crm/owned-locations'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'

export async function GET() {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // The agency list is every client's name, email and phone — admins only.
  // It answered any signed-in account until 2026-12-12. A person's own
  // locations come from /api/crm/my-locations (lib/crm/owned-locations).
  const gate = await verifyAdmin()
  if (!gate.ok) return NextResponse.json({ error: 'Admins only.' }, { status: 403 })

  // Use agency PIT to list all locations
  const agencyPit = process.env.CRM_AGENCY_PIT
  const companyId = process.env.CRM_COMPANY_ID || 'bknfhTkdDLapbwfZqQNi'

  if (!agencyPit) {
    return NextResponse.json({ error: 'Agency PIT not configured' }, { status: 500 })
  }

  try {
    const res = await fetch(
      `${CRM_API}/locations/search?companyId=${companyId}&limit=50`,
      {
        headers: {
          Authorization: `Bearer ${agencyPit}`,
          Version: CRM_VERSION,
        },
      }
    )

    if (!res.ok) {
      return NextResponse.json({ error: `CRM ${res.status}` }, { status: res.status })
    }

    const data = await res.json()
    const locations = (data.locations || []).map((loc: any) => ({
      id: loc.id,
      name: loc.name,
      email: loc.email,
      phone: loc.phone,
    }))

    return NextResponse.json({ locations })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 502 })
  }
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { locationId } = await req.json()
  // Only a location this person owns (or any, for an admin) — this value is
  // read back as the "active" location by other routes.
  if (typeof locationId !== 'string' || !locationId.trim() || !(await canUseLocation(user.id, locationId.trim()))) {
    return NextResponse.json({ error: 'That CRM account is not connected to your 0nCore account.' }, { status: 403 })
  }

  // Store active location in user metadata
  await supabase.auth.updateUser({
    data: { active_location_id: locationId }
  })

  return NextResponse.json({ success: true, locationId })
}
