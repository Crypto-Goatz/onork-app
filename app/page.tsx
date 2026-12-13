import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  Image as ImageIcon,
  Lock,
  Share2,
  Sparkles,
} from 'lucide-react'
import SiteFooter from '@/components/SiteFooter'
import Hero from '@/components/home/Hero'
import CommandCenterVideo from '@/components/CommandCenterVideo'
import AgencyDashboardSection from '@/components/home/AgencyDashboardSection'
import { SITE, siteNodes, orgRef, faqPage, breadcrumbList, graph, jsonLdScript } from '@/lib/seo/jsonld'
import { FREE_PLAN, PRICING_HREF } from '@/lib/offer'

/**
 * 0nCore homepage — repositioned to what this product actually is.
 *
 * IT WAS SELLING THE WRONG THING. The page led with "1,640+ tools, 109 services,
 * universal AI orchestration" — that is 0nMCP's pitch, not 0nCore's, and it is
 * abstract to anyone who is not already a developer. 0nCore's job is the profile:
 * one free, organised home for a company's brand.
 *
 * THE COPY IS A LADDER, deliberately, because the remarkable part is not
 * believable if you open with it:
 *   1. Store it    — obvious, immediately useful, free
 *   2. Share it    — solves a real daily annoyance
 *   3. Connect it  — the apps you use, encrypted, same place
 *   4. THE PAYOFF  — every new app is already yours before you touch it
 * Lead with 4 and it reads as marketing. Arrive at it after three things the
 * reader already agreed with, and it lands.
 *
 * DESIGN: built to docs/0n-design-system.md, which is authoritative. Notably it
 * BANS gradient text, glow halos, rounded-full cards and inline styles — an
 * earlier draft of this page used all four. Tokens only: page #0d1117, cards
 * #161b22, borders #30363d, primary #6EE05A, text #e6edf3 / #c9d1d9 / #8b949e.
 *
 * SXO checklist (docs/SXO-CRO9-Master-Playbook.md): BLUF, living-DOM marker,
 * comparison table in the first viewport, FAQPage + HowTo schema, internal link
 * cluster. CRO9 embed is already in app/layout.tsx.
 *
 * 2026-12-12 — PERFORMANCE, COMPLIANCE, SIGN-UPS.
 *   - <main> lost `grid-anim`. It animated background-position on the whole
 *     ~6,800 px page forever: 5.8 fps and ~99% main thread at rest, 60 fps with
 *     that one rule off (measured, headless Chromium, software renderer). The
 *     light grid below the hero is static now; the hero and the agency band use
 *     the static .fx-grid / black. Never put an animated background back here.
 *   - The CRM vendor's name is gone from this page and its JSON-LD: no keyword
 *     section, no keyword FAQs, no vendor keywords in metadata, no us-vs-them
 *     table against the vendor. The vendor's reseller terms forbid comparing a
 *     white-label CRM to theirs, and two of the old claims were contradicted by
 *     the vendor's own docs. The keyword lives on /ghl-agency-dashboard.
 *   - No "$0" offer or estimatedCost in the JSON-LD: prices live on /pricing,
 *     and the meta description no longer pairs "AI agency CRM" with "free to
 *     install" (owner ruling "free app, paid CRM": never advertise a free CRM).
 *   - The hero's primary button is the sign-up from lib/offer.ts.
 *   - No "free to install" / "pay only for what runs" anywhere on the page or in
 *     its JSON-LD: under an "AI agency CRM" title it read as a free CRM, and it
 *     was false beside a CRM plan that costs money. Cost questions point to
 *     /pricing; the free plan is described only with FREE_PLAN wording.
 *   - Steps run one at a time, in order (app/api/burst/run/route.ts), so no copy
 *     says they run "together".
 *   - Step 1 is "create your account", not "install it": there is no public
 *     install listing yet, so a visitor signs up and connects on Setup & Keys.
 */

const title = '0nCore — the AI agency CRM: run every client from one chat'
/**
 * The description used to end "free to install, pay only for what runs". Under
 * a title that says "AI agency CRM", a search snippet then reads as a free CRM,
 * which the CRM vendor's advertising terms forbid. The free part is the app, not
 * the CRM, so the snippet now says where the app runs instead of what it costs.
 */
const description =
  'Run every client account from one chat inside the CRM you already use. 0nCore plans the work, prices it, and runs it once you approve.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: SITE },
  // images restated here: Next merges metadata shallowly, so an openGraph object
  // without images drops the layout's og:image for the homepage.
  openGraph: {
    title,
    description,
    url: SITE,
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: '0nCore — AI That Runs Your Business' }],
  },
  keywords: [
    'AI agency CRM',
    'agency command center',
    'manage all client accounts one dashboard',
    'AI CRM for agencies',
    'agency automation software',
    '0nCore',
  ],
  other: {
    // Living DOM marker — tells the CRO9 mutation engine this page is
    // variant-eligible. Required on every family page.
    'cro9:living': '1',
  },
}

const FAQS = [
  { q: 'What is 0nCore?', a: '0nCore is an AI command centre for agencies. It works with the CRM you already use and lets you run work across every client account from one chat — send the campaign, book the calls, move the stalled deals, build the landing page, provision the new client.' },
  { q: 'Do I have to leave my CRM?', a: 'No. 0nCore works with the CRM account you already have: create your account, connect your agency on Setup & Keys, and it acts only in the client accounts you switch on.' },
  { q: 'What does it cost?', a: `Prices are on the 0nCore pricing page, and every plan shows each step’s cost before you approve it. A step that fails is never billed. The ${FREE_PLAN.name} plan includes: ${FREE_PLAN.includes.join('; ')}.` },
  { q: 'Can I mark it up and resell it?', a: 'Yes. Set your own markup on the usage prices and bill your clients through the platform you already use. Your margin, your invoice.' },
  { q: 'Can it act on several clients at once?', a: 'Yes, from one instruction. It becomes one step per client, run in order, with a receipt against each account.' },
  { q: 'Does it act without asking?', a: 'Never. You see the plan and the price first, nothing sends to a whole list without you confirming, and uninstalling ends access and billing the same day.' },
  { q: 'What is the one login worth?', a: 'The same account carries you into 0nTask, web0n, social0n and CRO9 — sign in once and every tool already knows who you are, which brand is yours and which clients you manage.' },
]

const JSON_LD = graph(
  ...siteNodes,
  {
    '@type': 'SoftwareApplication',
    '@id': `${SITE}/#software`,
    name: '0nCore',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: SITE,
    description,
    publisher: orgRef,
    // No Offer on purpose: no price is published from this page (prices live
    // on /pricing, and a "$0" offer beside "AI agency CRM" reads as a free CRM).
  },
  {
    '@type': 'HowTo',
    name: 'How to run every client account from one chat with 0nCore',
    description: 'Create your account, connect your agency, switch on the clients you manage, then say what you want done.',
    totalTime: 'PT5M',
    step: [
      { '@type': 'HowToStep', position: 1, name: 'Create your account', text: 'Create a 0nCore account, then connect your agency on Setup & Keys. It works with the CRM account you already have.' },
      { '@type': 'HowToStep', position: 2, name: 'Switch on your clients', text: 'Choose which sub-accounts 0nCore may act on. Nothing touches an account you have not switched on.' },
      { '@type': 'HowToStep', position: 3, name: 'Say what you want', text: 'Name the clients and the outcome in one sentence. It splits the work per account and prices it.' },
      { '@type': 'HowToStep', position: 4, name: 'Approve it', text: 'Read the plan and the cost, then approve. Every step leaves a receipt against the right client.' },
    ],
  },
  /**
   * ONE FAQPage for the page: the product questions rendered below. The agency
   * dashboard keyword FAQs that used to be concatenated in here were removed
   * with that section (they named the vendor and made claims about it).
   */
  faqPage(FAQS),
  /**
   * BreadcrumbList on the ROOT (sxo-s3-hero-spec guardrail 7 — W2 ships with
   * the hero, one deploy, one verification pass).
   *
   * A one-item trail looks pointless and is not: every other page's crumb
   * trail starts with this exact node, and a trail whose first item is only
   * ever declared elsewhere is a trail with an unverifiable root. Declaring it
   * here costs 90 bytes and makes the site's crumb graph close.
   */
  breadcrumbList([{ name: 'Home', path: '/' }]),
)

const LADDER = [
  { step: '01', icon: Lock, title: 'Create your account', body: 'Create your 0nCore account, then connect your agency on Setup & Keys. It works with the CRM account you already have.' },
  { step: '02', icon: Share2, title: 'Switch on your clients', body: 'Choose which sub-accounts it may act on. Nothing touches an account you have not switched on, and you can switch one off in a click.' },
  { step: '03', icon: Sparkles, title: 'Say what you want', body: 'Name the clients and the outcome in one sentence. It splits the work per account, prices it, and shows you the plan before anything happens.' },
  { step: '04', icon: ImageIcon, title: 'Approve, and it runs', body: 'Every step lands with a receipt against the right client. A step that fails is never billed, and nothing sends to a whole list without you confirming.' },
]

export default function HomePage() {
  return (
    // NO grid-anim. It animated the background of this whole <main> forever and
    // held the main thread at ~99% at rest (see the header comment). grid-bg is
    // the same grid, static.
    <main className="grid-bg min-h-screen text-neutral-800">
      <script {...jsonLdScript(JSON_LD)} />

      {/*
        The hero is a FULL-BLEED black .fx band, so it sits outside the page
        container rather than inside it. It ends in its own gradient hand-off
        band to the light page below.
      */}
      <Hero />

      <div className="mx-auto max-w-7xl px-6 py-8">
        {/* The walkthrough. Poster-first so the hero paints before 20 MB does.
            id="walkthrough" is beat 3's IntersectionObserver anchor
            (components/home/HeroMotion.tsx) — do not rename it. */}
        <section id="walkthrough" className="scroll-mt-24 py-8">
          <CommandCenterVideo caption="0nCORE running a real agency — the full walkthrough." />
        </section>
      </div>

      {/* Full-bleed black band: one screen for every client account, linking to
          the agency dashboard guide. Outside the container so the band is
          edge to edge; FxSection carries .fx itself. */}
      <AgencyDashboardSection />

      <div className="mx-auto max-w-7xl px-6 py-8 space-y-8">

        {/* ─── What is already set: one column, no us-vs-them (2026-12-12) ─── */}
        <section className="card-hover rounded-2xl border border-neutral-200/70 bg-white p-6 shadow-cascade-sm">
          <h2 className="text-xl font-semibold text-neutral-900">What is already set when you open it</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-neutral-200/70">
                  <th scope="col" className="pb-3 pr-4 font-medium text-neutral-500">Item</th>
                  <th scope="col" className="pb-3 font-medium text-neutral-500">With your 0nCore account</th>
                </tr>
              </thead>
              <tbody className="text-neutral-700">
                {[
                  ['Your logo', 'Already there'],
                  ['Your colours', 'Already set'],
                  ['Company details', 'Already filled in'],
                  ['Connected apps', 'Already connected'],
                ].map(([a, c]) => (
                  <tr key={a} className="border-b border-neutral-200/70 last:border-0">
                    <th scope="row" className="py-3 pr-4 font-medium text-neutral-900">{a}</th>
                    <td className="py-3">{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ─────────────── The ladder ─────────────── */}
        <section id="how" className="space-y-6 py-6">
          <div>
            <h2 className="text-xl font-semibold text-neutral-900">It starts boring. Stay with it.</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-700">
              The first two are just useful. The fourth is where it pays off.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {LADDER.map((s, i) => {
              const last = i === LADDER.length - 1
              return (
                <div
                  key={s.step}
                  className={`rounded-xl border bg-white p-5 transition-colors ${
                    last ? 'border-[color:var(--brand)]/40' : 'border-neutral-200/70 hover:border-[#484f58]'
                  }`}
                >
                  <span className={`font-mono text-xs ${last ? 'text-[color:var(--brand)]' : 'text-neutral-500'}`}>
                    {s.step}
                  </span>
                  <s.icon className={`mt-3 h-5 w-5 ${last ? 'text-[color:var(--brand)]' : 'text-neutral-500'}`} />
                  <h3 className="mt-3 text-base font-medium text-neutral-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-700">{s.body}</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* ─────────────── The payoff ─────────────── */}
        <section className="card-hover rounded-2xl border border-neutral-200/70 bg-white p-6 shadow-cascade-sm md:p-8">
          <p className="text-xs text-[color:var(--brand)]">The part that sounds made up</p>
          <h2 className="mt-3 max-w-3xl text-xl font-semibold text-neutral-900">
            One account. Every tool already knows you.
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-700">
            Not a second signup. Not another password. You open any tool in the stack and it is
            already yours — your clients, your brand, your connected apps — because it read them
            from your 0nCore account before the page rendered. Build a site, schedule a month of
            social, hand a task to an agent: same login, same clients, no re-setup anywhere.
          </p>
          <p className="mt-4 text-sm text-neutral-500">
            Works across{' '}
            <Link href="https://www.0ntask.com" className="text-[#0ea5e9] hover:underline">0nTask</Link>,{' '}
            <Link href="https://web0n.com" className="text-[#0ea5e9] hover:underline">web0n</Link>,{' '}
            <Link href="https://www.cro9.com" className="text-[#0ea5e9] hover:underline">CRO9</Link>,{' '}
            <Link href="https://www.0nmcp.com" className="text-[#0ea5e9] hover:underline">0nMCP</Link>{' '}
            and everything that follows.
          </p>
        </section>

        {/* ─────────────── FAQ ─────────────── */}
        <section className="space-y-4 py-6">
          <h2 className="text-xl font-semibold text-neutral-900">Questions</h2>
          <div className="space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-xl border border-neutral-200/70 bg-white p-5">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-base font-medium text-neutral-900">
                  {f.q}
                  <span className="shrink-0 text-[color:var(--brand)] group-open:hidden">+</span>
                  <span className="hidden shrink-0 text-[color:var(--brand)] group-open:block">&minus;</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-neutral-700">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ─────────────── Close ─────────────── */}
        <section className="rounded-xl border border-[color:var(--brand)]/40 bg-white p-8 text-center">
          <h2 className="text-xl font-semibold text-neutral-900">Stop opening thirty accounts a morning.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-neutral-700">
            Nothing runs until you approve the plan, and each step shows its cost before you do.
            Prices are on the{' '}
            <Link href={PRICING_HREF} className="font-medium text-neutral-900 underline underline-offset-2">
              pricing page
            </Link>
            .
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/agencies"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-brand px-6 py-3 text-sm font-bold text-neutral-950 transition-opacity hover:opacity-90"
            >
              See what it runs <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/0nagent"
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-200/70 px-6 py-3 text-sm font-semibold text-neutral-900 transition-colors hover:border-[color:var(--brand)]/40"
            >
              Watch the walkthrough
            </Link>
          </div>
        </section>
      </div>

      <SiteFooter />
    </main>
  )
}
