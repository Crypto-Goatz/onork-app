import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAuthForLocation } from '@/lib/crm'
import { resolveUserLocation, noCrmConnectedResponse } from '@/lib/crm/user-location'

export const dynamic = 'force-dynamic'

const CRM_API = 'https://services.leadconnectorhq.com'
const CRM_VERSION = '2021-07-28'

/**
 * Every call carries the credential for the caller's OWN location, from the one
 * resolver (lib/crm getAuthForLocation). This used to send the house PIT
 * (CRM_PIT_RAW / CRM_PIT) on every request, so the by-id calls below — a
 * conversation's messages, a message to a contactId, a move of an
 * opportunityId — reached the house account no matter whose location was
 * resolved. A location-scoped token cannot.
 */
async function crmFetch(locationId: string, path: string, method = 'GET', body?: unknown) {
  const auth = await getAuthForLocation(locationId)
  if (!auth.token) {
    return new Response(
      JSON.stringify({ message: auth.unresolved || `No CRM credential for location ${locationId}. Paste that account's key at /connect.` }),
      { status: 401, headers: { 'content-type': 'application/json' } },
    )
  }
  const res = await fetch(`${CRM_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
      Version: CRM_VERSION,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return res
}

export async function GET() {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // The person's own location; the house default only for admins (lib/crm/user-location).
  const loc = await resolveUserLocation({ supabase, userId: user.id })
  if ('error' in loc) return noCrmConnectedResponse()
  const locationId = loc.locationId

  try {
    // Fetch pipelines
    const pipelinesRes = await crmFetch(locationId, `/opportunities/pipelines?locationId=${locationId}`)
    if (!pipelinesRes.ok) {
      const text = await pipelinesRes.text()
      return NextResponse.json(
        { error: `CRM API error: ${pipelinesRes.status}`, details: text },
        { status: pipelinesRes.status }
      )
    }
    const pipelinesData = await pipelinesRes.json()
    const pipelines = pipelinesData.pipelines || []

    // For each pipeline, fetch opportunities
    const results = []
    for (const pipeline of pipelines) {
      const oppsRes = await crmFetch(
        locationId,
        `/opportunities/search?locationId=${locationId}&pipeline_id=${pipeline.id}`
      )
      let opportunities: unknown[] = []
      if (oppsRes.ok) {
        const oppsData = await oppsRes.json()
        opportunities = oppsData.opportunities || []
      }

      results.push({
        ...pipeline,
        opportunities,
      })
    }

    return NextResponse.json({ pipelines: results })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'CRM request failed'
    return NextResponse.json({ error: message }, { status: 502 })
  }
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const user = (await supabase.auth.getSession()).data.session?.user ?? null
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Resolved BEFORE any branch, so the update path below is gated too — it used
  // to move any opportunity id with the house PIT, for any signed-in account.
  const loc = await resolveUserLocation({ supabase, userId: user.id })
  if ('error' in loc) return noCrmConnectedResponse()
  const locationId = loc.locationId

  try {
    const body = await request.json()
    const { opportunityId, stageId, pipelineStageId, pipelineId, name, monetaryValue, status } = body
    const stage = pipelineStageId || stageId

    // ─── CREATE a new opportunity (no opportunityId provided) ───
    if (!opportunityId) {
      if (!name || !pipelineId || !stage) {
        return NextResponse.json(
          { error: 'name, pipelineId and stageId are required to create an opportunity' },
          { status: 400 }
        )
      }

      const res = await crmFetch(locationId, '/opportunities/', 'POST', {
        locationId,
        pipelineId,
        pipelineStageId: stage,
        name,
        status: status || 'open',
        monetaryValue: typeof monetaryValue === 'number' ? monetaryValue : 0,
      })

      if (!res.ok) {
        const text = await res.text()
        return NextResponse.json(
          { error: `CRM API error: ${res.status}`, details: text },
          { status: res.status }
        )
      }

      const data = await res.json()
      return NextResponse.json(data)
    }

    // ─── UPDATE an existing opportunity's stage (move) ───
    if (!stage) {
      return NextResponse.json({ error: 'stageId required' }, { status: 400 })
    }

    // CRM expects `pipelineStageId` (not `stageId`) on update.
    const res = await crmFetch(locationId, `/opportunities/${opportunityId}`, 'PUT', {
      pipelineStageId: stage,
      ...(pipelineId ? { pipelineId } : {}),
    })

    if (!res.ok) {
      const text = await res.text()
      return NextResponse.json(
        { error: `CRM API error: ${res.status}`, details: text },
        { status: res.status }
      )
    }

    const data = await res.json()
    return NextResponse.json(data)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'CRM request failed'
    return NextResponse.json({ error: message }, { status: 502 })
  }
}
