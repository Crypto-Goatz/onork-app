'use client'

import { Suspense, useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@supabase/supabase-js'
import Sidebar from './components/Sidebar'
import CompactSidebar from './components/CompactSidebar'
import HorizontalNav from './components/HorizontalNav'
import Header, { type LayoutMode } from './components/Header'
import { RoleContext, useRoleLoader } from '@/lib/use-role'
import { LocationProvider } from '@/lib/location-context'
import TourHost from '@/components/onboarding/TourHost'

const LAYOUT_KEY = '0ncore_layout'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-core-bg flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-core-green border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <LocationProvider>
        <DashboardLayoutInner>{children}</DashboardLayoutInner>
        {/* Mounted once here rather than inside each of the three layout modes,
            so the tour cannot drift between classic/compact/horizontal. */}
        <TourHost />
      </LocationProvider>
    </Suspense>
  )
}

function DashboardLayoutInner({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('classic')
  const [isAdmin, setIsAdmin] = useState(false)
  const roleState = useRoleLoader()
  const router = useRouter()
  const supabase = createClient()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  // Detect CRM iframe embed mode
  const isEmbed = searchParams.get('embed') === 'true'
  const embedLocationId = searchParams.get('locationId')

  // Embed mode effects
  useEffect(() => {
    if (!isEmbed) return
    // Disable right-click in embed mode
    const handler = (e: MouseEvent) => { e.preventDefault() }
    document.addEventListener('contextmenu', handler)
    // Store embed location for API calls
    if (embedLocationId) {
      sessionStorage.setItem('0ncore_embed_location', embedLocationId)
    }
    return () => document.removeEventListener('contextmenu', handler)
  }, [isEmbed, embedLocationId])

  useEffect(() => {
    // Load layout preference
    try {
      const saved = localStorage.getItem(LAYOUT_KEY) as LayoutMode | null
      if (saved && ['classic', 'compact', 'horizontal'].includes(saved)) {
        setLayoutMode(saved)
      }
    } catch {}

    // Trust middleware. If it let this request through, the user is authed.
    // Don't bounce to /login from the client — that creates a redirect loop
    // when the browser SDK and middleware momentarily disagree about cookies.
    // If getSession returns null here, just stop loading; data fetches in
    // child pages will fail gracefully.
    supabase.auth.getSession().then(({ data: { session } }) => {
      const u = session?.user ?? null
      setUser(u)
      setLoading(false)
      if (!u) return

      // Check admin status + provisioning
      supabase
        .from('profiles')
        .select('is_admin, crm_location_id, stripe_customer_id, provisioned_at')
        .eq('id', u.id)
        .single()
        .then(({ data }) => {
          if (data?.is_admin) setIsAdmin(true)

          // Auto-provision ONLY if crm_location_id is missing (not stripe)
          // Never overwrite an existing crm_location_id.
          // ONCE: not when provisioned_at is set. A free account never gets a
          // location (lib/provision/crm-account-gate.ts), so "no location" alone
          // re-ran /api/provision on every /dashboard load — and its seed steps
          // reset the onboarding K1 row and the tier (review 2026-12-12).
          if (!data?.crm_location_id && !data?.provisioned_at) {
            // Optional override from URL: ?subaccount_name=Full-Test-1
            // Persists in sessionStorage so it survives the OAuth redirect bounce
            let subaccountName = searchParams.get('subaccount_name') || ''
            try {
              if (subaccountName) sessionStorage.setItem('0ncore_provision_subaccount', subaccountName)
              else subaccountName = sessionStorage.getItem('0ncore_provision_subaccount') || ''
            } catch {}

            fetch('/api/provision', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                user_id: u.id,
                email: u.email || '',
                name: u.user_metadata?.full_name || '',
                subaccount_name: subaccountName,
              }),
            }).then(() => {
              try { sessionStorage.removeItem('0ncore_provision_subaccount') } catch {}
            }).catch(() => {})
          }
        })
    }).catch((err) => {
      // Don't bounce to /login on a fetch failure — middleware already let
      // us through, the session is valid server-side. Just log and continue
      // with no user (parts of the UI will show empty until session syncs).
      console.error('[dashboard.layout] getSession failed:', err)
      setLoading(false)
    })
  }, [router, supabase])

  function handleLayoutChange(mode: LayoutMode) {
    setLayoutMode(mode)
    setSidebarOpen(false)
    try {
      localStorage.setItem(LAYOUT_KEY, mode)
    } catch {}
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-core-bg flex items-center justify-center">
        <div className="w-9 h-9 border-2 border-core-border border-t-core-green rounded-full animate-spin" />
      </div>
    )
  }

  const headerProps = {
    userEmail: user?.email,
    userName: user?.user_metadata?.full_name,
    onMenuToggle: () => setSidebarOpen(true),
    onLogout: handleLogout,
    layoutMode,
    onLayoutChange: handleLayoutChange,
  }

  // Embed layout (CRM iframe) — no sidebar, minimal header
  if (isEmbed) {
    return (
      <RoleContext.Provider value={roleState}>
        <div className="min-h-screen bg-core-bg relative">
          {/* Background image with dark overlay */}
          <div className="fixed inset-0 z-0 pointer-events-none">
            <div className="absolute inset-0 bg-[url('/images/0ncore-bg.jpg')] bg-cover bg-center bg-no-repeat opacity-[0.08]" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0a0e17]/90 via-[#0a0e17]/95 to-[#0a0e17]" />
          </div>
          {/* Minimal embed header */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-core-border bg-core-card">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-core-green flex items-center justify-center text-[9px] font-black text-black">0n</div>
              <span className="text-[13px] font-bold text-core-text">
                <span className="text-core-green">0n</span>Core
              </span>
              {embedLocationId && (
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-core-green/10 text-core-green font-mono">
                  {embedLocationId.slice(0, 8)}...
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <a
                href="https://0ncore.com/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-core-green no-underline px-2.5 py-1 rounded bg-core-green/[0.08] border border-core-green/[0.15]"
              >
                Open Full Dashboard
              </a>
            </div>
          </div>
          <main className="p-4">
            {children}
          </main>
        </div>
      </RoleContext.Provider>
    )
  }

  // The home screen is the new face: it draws its own top bar, so no sidebar here.
  if (pathname === '/dashboard') {
    return <RoleContext.Provider value={roleState}>{children}</RoleContext.Provider>
  }

  // Horizontal layout
  if (layoutMode === 'horizontal') {
    return (
      <RoleContext.Provider value={roleState}>
        <div className="jp-wrapper jp-wrapper-horizontal">
          <div className="jp-main jp-main-horizontal">
            <Header {...headerProps} />
            <HorizontalNav isAdmin={isAdmin} />
            <main className="jp-content">
              {children}
            </main>
          </div>
        </div>
      </RoleContext.Provider>
    )
  }

  // Compact layout
  if (layoutMode === 'compact') {
    return (
      <RoleContext.Provider value={roleState}>
        <div className="jp-wrapper jp-wrapper-compact">
          <CompactSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} isAdmin={isAdmin} />
          <div className="jp-main jp-main-compact">
            <Header {...headerProps} />
            <main className="jp-content">
              {children}
            </main>
          </div>
        </div>
      </RoleContext.Provider>
    )
  }

  // Classic layout (default)
  return (
    <RoleContext.Provider value={roleState}>
      <div className="jp-wrapper relative">
        {/* Background image with dark overlay */}
        <div className="fixed inset-0 z-0 pointer-events-none">
          <div className="absolute inset-0 bg-[url('/images/0ncore-bg.jpg')] bg-cover bg-center bg-no-repeat opacity-[0.06]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0a0e17]/80 via-[#0a0e17]/95 to-[#0a0e17]" />
        </div>
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} isAdmin={isAdmin} />
        <div className="jp-main relative z-[1]">
          <Header {...headerProps} />
          <main className="jp-content">
            {children}
          </main>
        </div>
      </div>
    </RoleContext.Provider>
  )
}
