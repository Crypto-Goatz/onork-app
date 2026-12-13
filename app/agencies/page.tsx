import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Users, MessageSquare, CalendarCheck, GitBranch, Workflow,
  Globe, Bot, Layers, ListChecks, Store, BarChart3,
  ShieldCheck, ArrowRight, Zap,
} from 'lucide-react'
import SiteFooter from '@/components/SiteFooter'
import { CRM_PLAN_NOTE, PRICING_HREF, SECONDARY_CTA, SIGNUP_CTA, SIGNUP_HREF } from '@/lib/offer'
import CapabilityMatrix from '@/components/agencies/CapabilityMatrix'
import { SITE, orgRef, siteNodes, faqPage, graph, jsonLdScript } from '@/lib/seo/jsonld'

/**
 * /agencies — the money page.
 *
 * Written from the capability catalog, and it keeps the catalog's honesty
 * system rather than flattening it into marketing. Each capability carries how
 * it is really delivered: native write API, cloned from a snapshot, or done by
 * our own products. Anything the catalog marks as not-yet-possible does not
 * appear here at all.
 *
 * That is a commercial decision as much as an ethical one. Agencies hand over
 * their clients' accounts; the first over-claim that fails live costs the
 * account and the referral. A page that says "cloned from your template" beats
 * one that says "AI-generated" and then cannot do it.
 */


/**
 * The questions agencies actually ask before handing over client accounts.
 *
 * These are the objections, answered straight — including the ones with an
 * uncomfortable answer. A FAQ that only asks itself easy questions reads as
 * marketing and converts like it.
 *
 * VISIBLE ON THE PAGE, not schema-only. FAQ markup that has no on-page
 * counterpart is a structured-data violation, and it is also just dishonest:
 * the point is to answer the reader, not the crawler.
 */
const AGENCY_FAQ: { q: string; a: string }[] = [
  {
    q: 'Can it change a client account without me approving it?',
    a: 'No. There is no automatic path to a live write. 0nCORE produces a plan with a price, and only your approval runs it. The plan you approve is cryptographically signed, so what executes is exactly what you saw — not a version edited in between.',
  },
  {
    q: 'What does it cost, and how do I make money on it?',
    // No prices here (2026-12-12): prices live on /pricing only, and a
    // per-sub-account price beside the word CRM is a CRM price under $97.
    a: 'Prices are on the 0nCORE pricing page, and every plan shows each step’s cost before you approve it. A step that fails is never billed. You can mark up usage and rebill your clients through the platform you already use.',
  },
  {
    q: 'Will you push your own automations into my accounts?',
    a: 'Never. 0nCORE deploys YOUR snapshots and YOUR templates. We do not ship our own workflows into your clients, and we do not need to see your build to run it.',
  },
  {
    q: 'Can it build a workflow from scratch in my CRM?',
    a: 'No, and neither can anything else — your CRM exposes no write API for native workflows. What 0nCORE does is deploy your existing templates into a client where they land natively and stay editable by you, or build the automation as a 0nCORE flow that drives your CRM. We say which one you are getting.',
  },
  {
    q: 'What happens if a step fails halfway through?',
    a: 'Each step is recorded before it runs and settled afterwards, so a failure is visible rather than silent. A step that fails is never billed, and the steps that succeeded are reported as what they are.',
  },
  {
    q: 'Is it safe to run a bulk action across every client?',
    a: 'Within limits it enforces. Tags trigger automations in your CRM, so a wide tag is a wide send — above a safe threshold 0nCORE refuses and tells you how many contacts matched, instead of guessing on your behalf.',
  },
  {
    q: 'Do my clients see 0nCORE?',
    a: 'Only if you want them to. It runs inside the CRM you already white-label, under your brand.',
  },
]

/**
 * The marketplace listing, when it is public. Until then there is no install
 * link at all — the old fallback was a waitlist ("Join the early group"), which
 * sat in the primary slot and turned the money page's main button into a form
 * that signs nobody up.
 */
const listingUrl = process.env.NEXT_PUBLIC_MARKETPLACE_LISTING_URL || ''
const listingIsLive = Boolean(listingUrl)

/**
 * CTA styles (2026-12-12). Labels and hrefs come ONLY from lib/offer.ts.
 * Buttons never overflow: min-height instead of a height, labels may wrap
 * (whitespace-normal + text-balance), and the button grows with them.
 */
const CTA_PRIMARY =
  'inline-flex min-h-[48px] max-w-full items-center justify-center gap-2 whitespace-normal text-balance rounded-xl bg-[#6EE05A] px-6 py-3 text-center font-semibold text-[#0d1117] transition-opacity hover:opacity-90'
const CTA_SECONDARY =
  'inline-flex min-h-[48px] max-w-full items-center justify-center gap-2 whitespace-normal text-balance rounded-xl border border-[#30363d] px-6 py-3 text-center font-semibold transition-colors hover:border-[#6EE05A]/40'

export const metadata: Metadata = {
  title: 'One command bar for every client account — 0nCORE for agencies',
  description:
    'Run every client account from one chat inside the CRM you already use. 0nCORE plans the work across clients, shows each step and its cost, and runs it once you approve.',
  openGraph: {
    title: 'One command bar for every client account — 0nCORE for agencies',
    description: 'Thirty logins in the morning becomes one sentence, planned and priced before anything runs.',
    url: 'https://www.0ncore.com/agencies',
    type: 'website',
  },
  alternates: { canonical: 'https://www.0ncore.com/agencies' },
}

/** How a capability is actually delivered. The catalog's tier key, kept intact. */
type How = 'native' | 'template' | 'ours'

const HOW_LABEL: Record<How, string> = {
  native: 'Direct',
  template: 'From your template',
  ours: 'Built by 0nCORE',
}
const HOW_STYLE: Record<How, string> = {
  native: 'border-[#6EE05A]/30 bg-[#6EE05A]/10 text-[#6EE05A]',
  template: 'border-[#d29922]/30 bg-[#d29922]/10 text-[#d29922]',
  ours: 'border-[#58a6ff]/30 bg-[#58a6ff]/10 text-[#58a6ff]',
}

/**
 * Rewritten 2026-12-12 from lib/crm/registry.ts and the HANDLERS that exist in
 * lib/burst/executor.ts. Removed: users & roles, invoices & payments and social
 * scheduling (registered, but no handler, so the run reports "unsupported");
 * new client accounts (the create button in app/clients/new is held); snapshot
 * pushes (snapshot.repush is blocked); bulk deal moves (opportunity.move moves
 * one deal). The cross-client report counts 0nCORE work only (report.rollup).
 */
const GROUPS: { group: string; items: { icon: typeof Users; name: string; what: string; how: How }[] }[] = [
  {
    group: 'Command',
    items: [
      { icon: Users, name: 'Contacts & leads', what: 'Create, find, tag and update contacts, add notes, and create custom fields in any connected client.', how: 'native' },
      { icon: MessageSquare, name: 'Messaging', what: 'Send an SMS or an email to a contact, and read and summarise a client’s conversations.', how: 'native' },
      { icon: CalendarCheck, name: 'Calendar', what: 'Book an appointment on a client’s calendar.', how: 'native' },
      { icon: GitBranch, name: 'Pipeline', what: 'Move a deal to a new stage, one deal per step.', how: 'native' },
    ],
  },
  {
    group: 'Set up',
    items: [
      { icon: Layers, name: 'Snapshots', what: 'See which snapshots your agency has. Pushing a snapshot update into existing clients stays a step in your CRM.', how: 'native' },
      { icon: Workflow, name: 'Automations', what: 'See what automations a client has, and start an existing workflow for a contact.', how: 'native' },
      { icon: Bot, name: 'AI agents', what: 'List, create and run a client’s own CRM AI agents.', how: 'native' },
    ],
  },
  {
    group: 'Build',
    items: [
      { icon: Globe, name: 'Landing pages', what: 'A landing page generated from one sentence and published as a page on the client’s blog.', how: 'ours' },
      { icon: Store, name: 'Stores', what: 'Add products and collections, or stock a store from a list of up to 50 products.', how: 'native' },
      { icon: ListChecks, name: 'Tasks', what: 'One list shared by your people, your automations and your agents.', how: 'ours' },
    ],
  },
  {
    group: 'Report',
    items: [
      { icon: BarChart3, name: 'Cross-client report', what: 'How many clients are connected, and how many 0nCORE actions ran and failed across them. It counts 0nCORE work, not your CRM’s own activity numbers.', how: 'ours' },
    ],
  },
]

export default function AgenciesPage() {
  return (
    <main className="min-h-screen bg-[#0d1117] text-[#e6edf3]">
      {/* Hero */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-12 pt-16 sm:px-8 sm:pt-24">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#6EE05A]/25 bg-[#6EE05A]/10 px-3.5 py-1.5">
          <Zap className="h-3.5 w-3.5 text-[#6EE05A]" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-wide text-[#6EE05A]">For agencies</span>
        </div>

        {/* Distinct from the homepage H1 ("Thirty client logins. Or one
            sentence.") on purpose: two pages, two H1s, no cannibalising. */}
        <h1 className="max-w-4xl text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
          Run every client account from inside the CRM you already use.
        </h1>

        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[#8b949e] sm:text-xl">
          0nCORE works with the CRM you already use and commands every client account from one
          chat. Say what you want across as many clients as you like — it plans the work, prices it,
          and runs it once you approve.{' '}
          <span className="text-[#e6edf3]">Nothing runs until you approve the plan.</span>
        </p>

        {/*
          Primary = the sign-up, secondary = "See how it works", both
          from lib/offer.ts. "Not on that CRM? Start free" is gone: beside a
          CRM it read as a free CRM, which the vendor's advertising terms forbid
          (owner ruling "free app, paid CRM", 2026-12-12). CRM_PLAN_NOTE is the
          one CRM price sentence allowed next to a sign-up, verbatim.
        */}
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href={SIGNUP_HREF} data-cro9-label="agencies_cta_signup" className={CTA_PRIMARY}>
            {SIGNUP_CTA}
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <Link href={SECONDARY_CTA.href} data-cro9-label="agencies_cta_secondary" className={CTA_SECONDARY}>
            {SECONDARY_CTA.label}
          </Link>
          {listingIsLive ? (
            <a href={listingUrl} data-cro9-label="agencies_cta_install" className={CTA_SECONDARY}>
              Install in your CRM
            </a>
          ) : null}
        </div>
        <p className="mt-4 text-sm text-[#8b949e]">{CRM_PLAN_NOTE}</p>
      </section>

      {/* The burst — the one paragraph that is the whole product */}
      <section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8">
        <div className="rounded-2xl border border-[#30363d] bg-[#161b22] p-7 sm:p-10">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8b949e]">One command</div>
          <p className="mt-4 text-lg leading-relaxed sm:text-xl">
            <span className="font-mono text-[#6EE05A]">&gt;</span>{' '}
            <span className="text-[#e6edf3]">
              Tag Client A&apos;s new leads for the promo, publish Client B a landing page for their
              new service, move Client C&apos;s Johnson deal to follow-up, book Client D&apos;s new
              lead in for a consult, and add Client E&apos;s onboarding to my task list.
            </span>
          </p>
          <p className="mt-5 max-w-3xl leading-relaxed text-[#8b949e]">
            That splits into one step per client, runs them one at a time in order, shows you the
            cost before anything happens, and leaves a receipt for every step. A failed step is never
            billed.
          </p>
        </div>
      </section>

      {/* Capabilities — honesty preserved */}
      <section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">What it can actually do</h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-[#8b949e]">
          Each item says how it is delivered — run directly against your CRM, cloned from a template
          you built once, or built by 0nCORE&apos;s own products. Nothing is listed that we cannot do
          today.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {(Object.keys(HOW_LABEL) as How[]).map((h) => (
            <span key={h} className={`rounded-full border px-3 py-1 text-xs font-semibold ${HOW_STYLE[h]}`}>
              {HOW_LABEL[h]}
            </span>
          ))}
        </div>

        <div className="mt-8 space-y-10">
          {GROUPS.map((g) => (
            <div key={g.group}>
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-[#8b949e]">{g.group}</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((it) => {
                  const Icon = it.icon
                  return (
                    <div key={it.name} className="rounded-2xl border border-[#30363d] bg-[#161b22] p-6">
                      <div className="flex items-start justify-between gap-3">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#6EE05A]/20 bg-[#6EE05A]/10">
                          <Icon className="h-5 w-5 text-[#6EE05A]" aria-hidden="true" />
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${HOW_STYLE[it.how]}`}>
                          {HOW_LABEL[it.how]}
                        </span>
                      </div>
                      <h4 className="mt-4 font-semibold">{it.name}</h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#8b949e]">{it.what}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* The matrix — the sceptic's section. */}
      <section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Where the walls actually are
        </h2>
        <p className="mb-7 mt-3 max-w-3xl leading-relaxed text-[#8b949e]">
          Three setups on the same agency plan. Search it, filter it, or press
          <span className="text-[#e6edf3]"> Only the gaps</span> — the point is the middle column,
          and you should be able to check it rather than take our word.
        </p>
        <CapabilityMatrix />
      </section>

      {/* Cost. No price table here (2026-12-12): prices live on /pricing only,
          and the old per-action table published a per-sub-account price on a
          page that sells a CRM. */}
      <section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">What it costs</h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-[#8b949e]">
          Prices are on one page, and each step&apos;s price also appears in the plan before you
          approve it. A step that fails is never billed.
        </p>
        <Link
          href={PRICING_HREF}
          data-cro9-label="agencies_pricing"
          className={`mt-6 ${CTA_SECONDARY}`}
        >
          See pricing
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </section>

      {/* Trust */}
      <section className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8">
        <div className="rounded-2xl border border-[#30363d] bg-[#161b22] p-7 sm:p-10">
          <div className="flex items-start gap-4">
            <span className="mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#6EE05A]/20 bg-[#6EE05A]/10">
              <ShieldCheck className="h-5 w-5 text-[#6EE05A]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">It asks before it acts</h2>
              <p className="mt-3 max-w-3xl leading-relaxed text-[#8b949e]">
                You see the plan and the price before anything runs. Nothing sends to a whole list
                without you confirming that is what you meant. Every action leaves a receipt against
                the client it belongs to, and uninstalling ends access and billing the same day.
              </p>
              <Link
                href="/security"
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#6EE05A] hover:underline"
              >
                How we handle your clients&apos; data
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Close */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
        <div className="rounded-2xl border border-[#6EE05A]/25 bg-gradient-to-br from-[#6EE05A]/10 to-transparent p-8 sm:p-12">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Run your agency from one line.</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-[#8b949e]">
            We run it on our own agency every day. Watch the walkthrough, then tell us about yours.
          </p>
          {/* The waitlist that sat here is now the sign-up (lib/offer.ts). */}
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={SIGNUP_HREF} data-cro9-label="agencies_close_cta_signup" className={CTA_PRIMARY}>
              {SIGNUP_CTA}
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link href="/0nagent" data-cro9-label="agencies_close_cta_walkthrough" className={CTA_SECONDARY}>
              Watch the walkthrough
            </Link>
            {listingIsLive ? (
              <a href={listingUrl} data-cro9-label="agencies_close_cta_install" className={CTA_SECONDARY}>
                Install in your CRM
              </a>
            ) : null}
          </div>
          <p className="mt-4 text-sm text-[#8b949e]">{CRM_PLAN_NOTE}</p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 pb-16 sm:px-8" aria-labelledby="agency-faq">
        <h2 id="agency-faq" className="text-2xl font-bold tracking-tight text-neutral-900">
          Before you hand over a client account
        </h2>
        <div className="mt-5 space-y-3">
          {AGENCY_FAQ.map((f) => (
            <details key={f.q} className="rounded-2xl border border-neutral-200/70 bg-white p-5 shadow-cascade-sm">
              <summary className="cursor-pointer list-none text-[15px] font-semibold text-neutral-900 marker:hidden">
                {f.q}
              </summary>
              <p className="mt-2.5 text-[15px] leading-relaxed text-neutral-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <SiteFooter />

      {/* BreadcrumbList comes from the root layout (SiteBreadcrumbJsonLd). */}
      <script
        {...jsonLdScript(
          graph(
            ...siteNodes,
            {
              '@type': 'Product',
              name: '0nCORE for agencies',
              description:
                'Command every client account from one chat inside your CRM: a plan and its cost before anything runs, and a receipt for every step.',
              brand: { '@type': 'Brand', name: '0nCORE' },
              url: `${SITE}/agencies`,
              // Same publisher node as every other page, by @id — two spellings
              // of one company read as two companies.
              manufacturer: orgRef,
              // No offers[]: prices live on /pricing only.
            },
            faqPage(AGENCY_FAQ),
          ),
        )}
      />
    </main>
  )
}
