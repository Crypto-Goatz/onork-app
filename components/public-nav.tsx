'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import ProductMegaMenu from './ProductMegaMenu'
import { FxPill } from './fx/FxPill'
import { SIGNUP_CTA, SIGNUP_HREF } from '@/lib/offer'

const NAV_LINKS: Array<{ href: string; label: string }> = [
  { href: '/agencies', label: 'Agency Command' },
  // The keyword guide. Label deliberately carries no vendor name: the nav ships
  // on every page, and the vendor's name may appear only on the guide itself.
  // NOTE (measured 2026-12-12): with 7 links, some labels wrapped to two lines
  // at 1440 px and the sign-up pill collapsed to one letter per line at 800 to
  // 1280 px. Fixed in styling, not labels: the links are whitespace-nowrap,
  // the pill is shrink-0 (so it keeps its max-content width; a utility cannot
  // override .fx-pill's white-space, which is unlayered), and the desktop bar
  // starts at xl (1280 px) with the menu button below that.
  { href: '/ghl-agency-dashboard', label: 'Dashboard guide' },
  { href: '/platform', label: 'Platform' },
  { href: '/possibilities', label: 'Possibilities' },
  { href: '/marketplace', label: 'Marketplace' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/contact', label: 'Contact' },
]

/**
 * The marketing header, in the 0n3 look (2026-12-12).
 *
 * NO backdrop-filter. The header used `backdrop-blur-xl` on every public page:
 * a fixed element re-blurring whatever scrolls under it on every frame — the
 * same class of cost that froze rocketopp.com (98 backdrop-filters took that
 * page to 10.9 fps). A 95%-opaque black reads the same on a black page and
 * costs nothing. The blurred gradient hover glows on the links went with it.
 *
 * The sign-up button reads its label and href from lib/offer.ts — never type
 * them here.
 */
export function PublicNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname?.startsWith(href)

  return (
    <header className="fixed top-0 left-0 right-0 z-[100] border-b border-white/[0.09] bg-black/95">
      <nav className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-8 2xl:px-16">
        {/* Logo */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5 no-underline" aria-label="0nCore home">
          <img src="/brand/0ncore-logo-dark.png" alt="0nCore" className="h-8 object-contain" />
        </Link>

        {/* Center nav — desktop */}
        <div className="hidden min-w-0 items-center gap-0.5 xl:flex">
          <ProductMegaMenu />
          {NAV_LINKS.map((link) => {
            const active = isActive(link.href)
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`relative whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150 2xl:px-3.5 ${
                  active ? 'text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                {link.label}
                {/* Active marker: a short neon rule under the label. Static. */}
                <span
                  aria-hidden
                  className={`pointer-events-none absolute inset-x-3.5 -bottom-px h-0.5 rounded-full bg-[#7ed957] shadow-[0_0_10px_#7ed957] transition-opacity duration-150 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </Link>
            )
          })}
        </div>

        {/* Right side — desktop */}
        <div className="hidden shrink-0 items-center gap-2 xl:flex">
          <Link
            href="/login"
            className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-medium text-white/65 transition-colors duration-150 hover:text-white"
          >
            Sign in
          </Link>
          <FxPill href={SIGNUP_HREF} size="sm" arrow cro9Label="nav_cta_signup" className="shrink-0">
            {SIGNUP_CTA}
          </FxPill>
        </div>

        {/* Mobile toggle */}
        <button
          type="button"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white xl:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>

      {/* Mobile menu — opaque, no blur */}
      {open && (
        <div className="border-t border-white/[0.09] bg-black xl:hidden">
          <div className="w-full px-4 py-3 sm:px-8">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => {
                const active = isActive(link.href)
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-white/[0.06] text-white shadow-[inset_2px_0_0_#7ed957]'
                        : 'text-white/65 hover:bg-white/[0.04] hover:text-white'
                    }`}
                  >
                    {link.label}
                  </Link>
                )
              })}
            </div>
            <div className="mt-3 flex items-stretch gap-2 border-t border-white/[0.09] pt-3">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-white/[0.24] px-3.5 py-2.5 text-center text-sm font-semibold text-white/80 transition-colors hover:border-[#7ed957] hover:text-white"
              >
                Sign in
              </Link>
              <FxPill
                href={SIGNUP_HREF}
                cro9Label="nav_cta_signup_mobile"
                onClick={() => setOpen(false)}
                className="flex-1"
              >
                {SIGNUP_CTA}
              </FxPill>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
