'use client'

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

interface LocationContextValue {
  locationId: string
  switchLocation: (id: string) => Promise<void>
  refreshKey: number
  loading: boolean
}

const LocationContext = createContext<LocationContextValue>({
  locationId: '',
  switchLocation: async () => {},
  refreshKey: 0,
  loading: true,
})

export function LocationProvider({ children }: { children: ReactNode }) {
  const [locationId, setLocationId] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(true)
  const searchParams = useSearchParams()
  const supabase = createClient()

  // URL param override (for embed mode)
  const urlLocationId = searchParams.get('locationId')

  useEffect(() => {
    async function load() {
      // If URL has ?locationId=, use that
      if (urlLocationId) {
        setLocationId(urlLocationId)
        setLoading(false)
        return
      }

      // Otherwise fetch from profile
      const user = (await supabase.auth.getSession()).data.session?.user ?? null
      if (!user) {
        setLoading(false)
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('crm_location_id')
        .eq('id', user.id)
        .single()

      if (profile?.crm_location_id) {
        setLocationId(profile.crm_location_id)
      }
      setLoading(false)
    }

    load()
  }, [urlLocationId, supabase])

  const switchLocation = useCallback(async (id: string) => {
    const previous = locationId
    setLocationId(id)
    setRefreshKey(prev => prev + 1)

    // The server checks that this login may use that account, then saves it.
    // A browser write to profiles.crm_location_id is refused by the database,
    // so the old direct update failed without a word.
    let ok = false
    let reason = ''
    try {
      const res = await fetch('/api/console/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locationId: id }),
      })
      ok = res.ok
      if (!ok) reason = ((await res.json().catch(() => null)) as { error?: string } | null)?.error || `status ${res.status}`
    } catch (e) {
      reason = e instanceof Error ? e.message : 'network error'
    }
    if (!ok) {
      setLocationId(previous)
      setRefreshKey(prev => prev + 1)
      throw new Error(`Could not switch accounts: ${reason}`)
    }
  }, [locationId])

  return (
    <LocationContext.Provider value={{ locationId, switchLocation, refreshKey, loading }}>
      {children}
    </LocationContext.Provider>
  )
}

export function useLocation() {
  return useContext(LocationContext)
}

/**
 * Helper: create fetch options that include the current location.
 * Use this in any component that calls an API needing locationId.
 *
 * Usage:
 *   const { locationId, fetchWithLocation } = useLocation()
 *   const data = await fetchWithLocation('/api/crm/data?type=contacts')
 */
export function useLocationFetch() {
  const { locationId } = useLocation()

  async function fetchWithLocation(url: string, options: RequestInit = {}): Promise<Response> {
    const headers = {
      ...(options.headers as Record<string, string> || {}),
      'x-location-id': locationId,
    }
    return fetch(url, { ...options, headers })
  }

  return { locationId, fetchWithLocation }
}
