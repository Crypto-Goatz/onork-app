/**
 * Site Footer — the black band of the 0n3 look (2026-12-12): closing CTA beside
 * the 0NCORE phone art, link columns, the ecosystem strip, the legal line.
 * Drop on any marketing page.
 *
 * Restyled from a green→teal→cyan gradient panel with two blur-[120px] orbs and
 * backdrop-blur chips. All of that is gone: no backdrop-filter, no blur filter,
 * nothing animating (docs/0n-design-system.md, "Marketing surface").
 *
 * The CTA row is <FxCtaRow />, so its label, href and the CRM plan note come
 * from lib/offer.ts — never typed here.
 */
import Link from 'next/link'
import { Github, Youtube, Mail } from 'lucide-react'
import CATALOG from '@/lib/catalog-count.json'
import { FxCtaRow } from '@/components/fx/FxCtaRow'
import { FxHeading } from '@/components/fx/FxHeading'
import { FxKicker } from '@/components/fx/FxKicker'
import { LogoBuild } from '@/components/fx/LogoBuild'

/**
 * The capability claim, DERIVED — never typed.
 *
 * This line read "2,000+ capabilities across 150+ services" for as long as
 * anyone can remember. Measured against the 0nmcp the app actually installs:
 * 1,319 catalog capabilities across 106 services. Both halves were inflated on
 * a public page. scripts/gen-catalog-count.mjs now re-measures on every build
 * and rounds DOWN; if it cannot read the catalog it writes ok:false and this
 * renders the sentence WITHOUT the numbers rather than with stale ones.
 */
const CAPABILITY_CLAIM = CATALOG.ok
  ? `${CATALOG.capabilitiesDisplay!.toLocaleString()}+ capabilities across ${CATALOG.servicesDisplay}+ services, one orchestrator, hardware-bound vault.`
  : 'One orchestrator, hardware-bound vault.'
// No cost wording here (2026-12-12). "Free to install — pay only when you
// scale" sat beside the CRM plan note on every page and read as a free CRM;
// the CTA row's note (CRM_PLAN_NOTE) and /pricing are the only cost lines.

const COLUMNS: Array<{ title: string; links: Array<{ label: string; href: string; external?: boolean }> }> = [
  {
    title: 'Product',
    links: [
      { label: 'Platform', href: '/platform' },
      // No vendor name in the label: the footer is on every page (see public-nav.tsx).
      { label: 'Agency dashboard guide', href: '/ghl-agency-dashboard' },
      { label: 'Connections', href: '/connections' },
      { label: 'Marketplace', href: '/marketplace' },
      { label: 'Bulk Stack Scan', href: '/stack-scan' },
      { label: 'Pricing', href: '/pricing' },
    ],
  },
  {
    title: 'Build',
    links: [
      { label: 'Automations', href: '/dashboard/automations' },
      { label: 'Registry', href: '/dashboard/registry' },
      { label: 'Stack Scanner', href: '/dashboard/scans' },
      { label: 'Run History', href: '/dashboard/automations/runs' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Launch Party', href: '/launch-party' },
      { label: 'Request Access', href: '/request' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    title: 'Network',
    links: [
      { label: '0nMCP', href: 'https://0nmcp.com', external: true },
      { label: 'YouTube', href: 'https://www.youtube.com/@0ncoreAI', external: true },
      { label: 'GitHub', href: 'https://github.com/0nork', external: true },
    ],
  },
]

export default function SiteFooter() {
  return (
    <footer className="fx relative mt-24 overflow-hidden border-t border-white/[0.09]">
      {/* Closing CTA — static grid + one green bloom, no animation */}
      <div className="fx-grid border-b border-white/[0.09]">
        <div className="fx-wrap grid items-center gap-12 py-20 sm:py-24 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
          <div className="flex flex-col items-start gap-6">
            <FxKicker>0nCore is live</FxKicker>
            <FxHeading line1="Ship the work." line2="Skip the wiring." />
            <p className="fx-lead">{CAPABILITY_CLAIM}</p>
            <FxCtaRow size="lg" note cro9Prefix="footer" />
          </div>
          {/* Art: decorative. Desktop only, lazy, so phones never download it. */}
          <div className="hidden justify-center lg:flex">
            <img
              src="/fx/phone.webp"
              width={900}
              height={1536}
              loading="lazy"
              decoding="async"
              alt=""
              className="aspect-[4/5] h-auto w-full max-w-[340px] rounded-[22px] border border-white/[0.09] object-cover object-top shadow-[0_40px_90px_rgba(0,0,0,.6),0_0_60px_rgba(126,217,87,.12)]"
            />
          </div>
        </div>
      </div>

      {/* Link columns + brand */}
      <div className="border-b border-white/[0.09] bg-black">
        <div className="fx-wrap grid grid-cols-2 gap-8 py-14 sm:grid-cols-4 lg:grid-cols-5">
          <div className="col-span-2 sm:col-span-4 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <LogoBuild size={28} animate={false} decorative />
              <span className="font-bold text-white">0nCore</span>
            </div>
            <p className="mt-3 max-w-[220px] text-xs leading-relaxed text-white/50">
              Universal AI orchestration. Connect anything, automate everything, ship the work.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <div className="mb-4 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7ed957]">
                {col.title}
              </div>
              <ul className="space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target={link.href.startsWith('mailto:') ? undefined : '_blank'}
                        rel="noopener noreferrer"
                        className="text-sm text-white/65 transition-colors duration-150 hover:text-[#7ed957]"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        className="text-sm text-white/65 transition-colors duration-150 hover:text-[#7ed957]"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Ecosystem strip */}
      <div className="border-b border-white/[0.09] bg-black">
        <div className="fx-wrap py-5">
          <div className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-white/60">The 0n ecosystem — by RocketOpp</div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-white/55">
            <a href="https://rocketopp.com" className="transition-colors duration-150 hover:text-[#7ed957]">RocketOpp — custom AI development</a>
            <a href="https://www.0nmcp.com" className="transition-colors duration-150 hover:text-[#7ed957]">0nMCP — AI orchestration</a>
            <a href="https://www.0ntask.com" className="transition-colors duration-150 hover:text-[#7ed957]">0nTask — AI task management</a>
            <a href="https://www.cro9.com" className="transition-colors duration-150 hover:text-[#7ed957]">CRO9 — conversion optimization</a>
            <a href="https://web0n.com" className="transition-colors duration-150 hover:text-[#7ed957]">web0n — AI website builder</a>
            <a href="https://social0n.com" className="transition-colors duration-150 hover:text-[#7ed957]">social0n — AI social content</a>
            <a href="https://sxowebsite.com" className="transition-colors duration-150 hover:text-[#7ed957]">SXO — search experience optimization</a>
            <a href="https://verifiedsxo.com" className="transition-colors duration-150 hover:text-[#7ed957]">VerifiedSXO — verified agencies</a>
          </div>
        </div>
      </div>
      <div className="bg-black">
        <div className="fx-wrap flex flex-col items-center justify-between gap-3 py-6 sm:flex-row">
          <div className="text-center font-mono text-[11px] uppercase tracking-widest text-white/60 sm:text-left">
            © 2026 RocketOpp LLC · Powered by 0nMCP · Patents pending US #63/990,046, #63/968,814
          </div>
          <div className="flex items-center gap-1">
            <a
              href="https://github.com/0nork"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-white/45 transition-colors duration-150 hover:text-[#7ed957]"
            >
              <Github className="h-4 w-4" />
            </a>
            <a
              href="https://www.youtube.com/@0ncoreAI"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-white/45 transition-colors duration-150 hover:text-[#7ed957]"
            >
              <Youtube className="h-4 w-4" />
            </a>
            <Link
              href="/contact"
              aria-label="Contact"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-white/45 transition-colors duration-150 hover:text-[#7ed957]"
            >
              <Mail className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
