import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import {
  FxCtaRow,
  FxHeading,
  FxKicker,
  FxPill,
  FxSection,
  FxSectionHead,
  FxSteps,
  LogoBuild,
} from '@/components/fx'
import { FREE_PLAN, PRICING_HREF } from '@/lib/offer'
import {
  SITE,
  WEBSITE_ID,
  orgRef,
  siteNodes,
  article,
  breadcrumbList,
  faqPage,
  graph,
  howTo,
  jsonLdScript,
  type FaqItem,
  type HowToStepInput,
} from '@/lib/seo/jsonld'
import SiteFooter from '@/components/SiteFooter'
import s from './guide.module.css'

/**
 * /ghl-agency-dashboard — THE page built to rank for "ghl agency dashboard".
 *
 * Spec: the serp-research content brief of 2026-12-12 (intent: how the
 * vendor's own Agency Dashboard works, with a navigational slice; then ways to
 * get a cross-account view, 0nCore being one of them).
 *
 * NAMING. This is the one URL on 0ncore.com where the vendor's name may appear
 * (owner ruling, 2026-12-12). It appears in prose and metadata only — never in
 * a component name, class or variable. Everywhere else on the site it is "your
 * CRM".
 *
 * ADVERTISING TERMS. The vendor's reseller terms (June 2026) forbid comparing a
 * white-label CRM with the vendor, claiming superiority, soliciting its
 * customers to switch, and publicly advertising core CRM access below $97. So:
 * 0nCore is presented as an app inside the CRM account an agency already has;
 * the approaches table has no "better than" column; no CRM price, no "free"
 * and no CRM_PLAN_NOTE on this vendor-named page (the white-label CRM is not
 * sold here at all); the only price line links to /pricing.
 *
 * FACTS. Every vendor fact was re-read from the vendor's own documents on
 * 2026-12-12 (see SOURCES; dates are the vendor's own "Modified on"). Every
 * 0nCore fact is from this repo's code on the same date: app/crm/AppSidebar.tsx
 * (HIDDEN_NAV), app/crm/SetupPage.tsx, lib/connect/instructions.ts,
 * app/api/burst/{plan,run}, lib/burst/*, lib/crm/registry.ts and
 * app/api/webhooks/crm. The one run shown is a real row in public.burst_runs /
 * public.burst_receipts (run 91bd5cb6…, 2026-08-11). If any of those change,
 * this page is wrong until it is edited — re-check before re-dating it.
 *
 * STATIC. Absolute dates only (a relative date would freeze at build time).
 */

export const dynamic = 'force-static'
export const revalidate = 3600

const PATH = '/ghl-agency-dashboard'
const URL = `${SITE}${PATH}`
const PUBLISHED = '2026-12-12'
const VERIFIED = '2026-12-12'
const VERIFIED_LABEL = '12 Dec 2026'

const TITLE = 'GHL Agency Dashboard: What It Shows and What It Leaves Out'
const DESCRIPTION =
  'The GHL agency dashboard is the revenue report in Agency View: Summary, SaaS and Reselling tabs. What it shows, what it skips and how to see every client.'

const HERO_IMG = '/fx/fx-agency-dashboard.webp'
const HERO_ALT =
  'One glowing command screen with dozens of small client-account tiles sending lines of green light into it.'

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    siteName: '0nCore',
    type: 'article',
    publishedTime: `${PUBLISHED}T00:00:00Z`,
    modifiedTime: `${VERIFIED}T00:00:00Z`,
    images: [{ url: HERO_IMG, width: 1600, height: 900, alt: HERO_ALT }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: [HERO_IMG],
  },
}

/* ── Sources (vendor documents, re-read 2026-12-12) ───────────────────────── */

type SourceKey = 'overview' | 'rebilling' | 'rollup' | 'custom' | 'mcp' | 'ideas'

const SOURCES: Record<SourceKey, { title: string; url: string; meta: string }> = {
  overview: {
    title: 'Agency Dashboard Overview: Summary, SaaS, and Reselling Metrics',
    url: 'https://help.gohighlevel.com/support/solutions/articles/155000007327',
    meta: 'Vendor help article. Modified 8 Dec 2026. Checked 12 Dec 2026.',
  },
  rebilling: {
    title: 'Agency Dashboard for Rebilling',
    url: 'https://help.gohighlevel.com/support/solutions/articles/155000004173',
    meta: 'Vendor help article. Modified 8 Dec 2026. Checked 12 Dec 2026.',
  },
  rollup: {
    title: 'Agency Rolled-up Reporting',
    url: 'https://help.gohighlevel.com/support/solutions/articles/48001224166-agency-rolled-up-reporting',
    meta: 'Vendor help article. Modified 29 Jan 2026. Checked 12 Dec 2026.',
  },
  custom: {
    title: 'How To Create A Custom Dashboard',
    url: 'https://help.gohighlevel.com/support/solutions/articles/155000001531',
    meta: 'Vendor help article. Modified 25 Nov 2025. Checked 12 Dec 2026.',
  },
  mcp: {
    title: 'MCP server guide (vendor developer docs)',
    url: 'https://marketplace.gohighlevel.com/docs/other/mcp',
    meta: 'Vendor developer documentation. The page carries no date. Checked 12 Dec 2026.',
  },
  ideas: {
    title: 'Master Dashboard for all subaccount stats (vendor ideas board)',
    url: 'https://highlevel.canny.io/reporting/p/master-dashboard-for-all-subaccount-stats',
    meta: 'Posted 22 May 2020. 70 votes, latest comment 19 Nov 2026. Checked 12 Dec 2026.',
  },
}

const SOURCE_ORDER: SourceKey[] = ['overview', 'rebilling', 'rollup', 'custom', 'mcp', 'ideas']
const srcNum = (k: SourceKey) => SOURCE_ORDER.indexOf(k) + 1

function Cite({ k }: { k: SourceKey }) {
  return (
    <a href={`#source-${k}`} className={s.link} aria-label={`Source ${srcNum(k)}: ${SOURCES[k].title}`}>
      [{srcNum(k)}]
    </a>
  )
}

/* ── Content that is both rendered and emitted as JSON-LD ─────────────────── */

const OPEN_STEPS: HowToStepInput[] = [
  {
    name: 'Sign in at agency level',
    text: 'Log in with your agency login so you are in Agency View. If you are working inside one client’s sub-account, go back to Agency View first.',
  },
  {
    name: 'Open Agency Dashboard',
    text: 'Select Agency Dashboard from the left navigation.',
  },
  {
    name: 'Pick a tab',
    text: 'Choose Summary, SaaS or Reselling, depending on whether you want the whole agency’s revenue, your SaaS subscriptions or your resold services.',
  },
  {
    name: 'Filter the report',
    text: 'Narrow it with the sub-account, product and date-range filters. Date presets cover the last 7, 15, 30, 60, 90 or 180 days, or you can set a custom range.',
  },
]

const FAQ: FaqItem[] = [
  {
    q: 'What is the GHL agency dashboard?',
    a: 'It is the agency-level report in Agency View. Its three tabs, Summary, SaaS and Reselling, show revenue, monthly recurring revenue (MRR), customers and reselling profit across your sub-accounts.',
  },
  {
    q: 'How do I open the GHL agency dashboard?',
    a: 'Log in at agency level so you are in Agency View, select Agency Dashboard in the left navigation, then choose Summary, SaaS or Reselling and narrow it with the filters.',
  },
  {
    q: 'What is Agency View in GHL?',
    a: 'Agency View is the agency-level side of the account, as opposed to working inside one client’s sub-account. The vendor’s articles place the Agency Dashboard, the Sub-Accounts list and scheduled reports there.',
  },
  {
    q: 'Does the agency dashboard show leads or pipeline for all clients?',
    a: 'No. Its tabs cover money. Agency Rolled-up Reporting, on the vendor’s Pro plan and above, adds per-sub-account activity counts such as contacts, appointments, messages, calls and reviews, but no opportunity or pipeline column.',
  },
  {
    q: 'Why does my MRR not match my payment processor?',
    a: 'MRR counts only qualifying subscriptions created and managed inside the platform, so subscriptions created directly in a payment processor are left out. Rebilling totals also exclude Stripe fees, timing and external refunds.',
  },
  {
    q: 'What is the difference between the agency dashboard and a sub-account dashboard?',
    a: 'The agency dashboard is one fixed financial report across all sub-accounts. A sub-account dashboard lives inside one client account, where you build custom dashboards from widgets and can email scheduled reports, including to people who are not users.',
  },
  {
    q: 'Can I see every sub-account’s performance in one view?',
    a: 'Partly. Agency Rolled-up Reporting shows activity counts for every sub-account on one screen, but not pipeline or revenue. A request for a master dashboard of all sub-account stats was posted on the vendor’s ideas board on 22 May 2020.',
  },
  {
    q: 'Can I customise the GHL agency dashboard?',
    a: 'The vendor’s overview article documents filters for sub-account, product and date range, not layout changes. Custom widget dashboards are a sub-account feature, available on all plans per the vendor.',
  },
  {
    q: 'Can I act on several sub-accounts at once?',
    a: 'Natively, each action runs in one sub-account; the vendor’s official MCP server can switch sub-accounts in one chat, but each action still runs in one.',
  },
  {
    q: 'Is 0nCore affiliated with HighLevel?',
    a: 'No. 0nCore is an independent product of RocketOpp LLC and is not affiliated with or endorsed by HighLevel. It connects to the CRM account an agency already has.',
  },
]

/* ── Rendered-only content ─────────────────────────────────────────────────── */

const TOC: { id: string; label: string }[] = [
  { id: 'at-a-glance', label: 'The facts at a glance' },
  { id: 'how-to-open', label: 'How to open it' },
  { id: 'tabs', label: 'What each tab shows' },
  { id: 'agency-vs-sub-account', label: 'Agency vs sub-account dashboard' },
  { id: 'what-it-does-not-show', label: 'What it does not show' },
  { id: 'native-options', label: 'Native ways to go further' },
  { id: 'approaches', label: 'Four ways to get a cross-account view' },
  { id: 'oncore', label: 'How 0nCore works inside your agency' },
  { id: 'real-run', label: 'One real run, with numbers' },
  { id: 'permissions', label: 'Permissions and safety' },
  { id: 'cost', label: 'What 0nCore costs' },
  { id: 'faq', label: 'Questions agencies ask' },
  { id: 'sources', label: 'Sources' },
]

const FACTS: { label: string; value: string; src: SourceKey }[] = [
  { label: 'Where it is', value: 'Agency View, then Agency Dashboard in the left navigation.', src: 'overview' },
  { label: 'Tabs', value: 'Summary, SaaS and Reselling. Summary also holds a Pricing and reselling view.', src: 'overview' },
  {
    label: 'What it measures',
    value: 'Agency revenue, monthly recurring revenue (MRR), customer counts, SaaS subscription movement, and reselling revenue, cost, profit and margin.',
    src: 'overview',
  },
  {
    label: 'Filters',
    value: 'Sub-account, product and date range. Presets cover the last 7, 15, 30, 60, 90 or 180 days, plus a custom range.',
    src: 'overview',
  },
  {
    label: 'What MRR leaves out',
    value: 'Subscriptions created outside the platform, including ones made directly in a payment processor.',
    src: 'overview',
  },
  {
    label: 'Rebilling data window',
    value: 'The most recent six months. The vendor’s FAQ calls this a system limitation.',
    src: 'rebilling',
  },
  { label: 'Plan needed', value: 'The overview article does not name a plan for the dashboard itself.', src: 'overview' },
  {
    label: 'Leads, pipeline, appointments',
    value: 'Not on its tabs. Activity counts across sub-accounts come from Agency Rolled-up Reporting, on the vendor’s Pro plan and above.',
    src: 'rollup',
  },
]

const COMPARE_ROWS: { label: string; agency: string; sub: string }[] = [
  { label: 'Where it lives', agency: 'Agency View, then Agency Dashboard', sub: 'The Dashboard section inside each sub-account' },
  { label: 'Scope', agency: 'Every sub-account, filterable by sub-account', sub: 'One sub-account' },
  {
    label: 'What it measures',
    agency: 'Revenue, MRR, customers, SaaS and reselling',
    sub: 'Widgets for contacts, appointments, opportunities, calls, revenue and other areas',
  },
  {
    label: 'Layout',
    agency: 'Fixed tabs; the article documents filters, not layout editing',
    sub: 'Custom dashboards: add and remove widgets; duplicate a dashboard',
  },
  {
    label: 'Who can see it',
    agency: 'Reached from Agency View; the article names no roles',
    sub: 'A Private toggle, or access set for Agency User, Account Admin and Account User',
  },
  {
    label: 'Reports to clients',
    agency: 'Not described in the article',
    sub: 'Scheduled reports by email at any frequency, including to people who are not users',
  },
  { label: 'Plan', agency: 'Not named in the article', sub: 'All plans, per the vendor’s custom-dashboard article' },
]

const APPROACHES: { name: string; sees: string; acts: string; needs: string; fits: string }[] = [
  {
    name: 'Native Agency Dashboard',
    sees: 'Money: revenue, MRR, customers, SaaS and reselling, filterable by sub-account',
    acts: 'No. It is a report.',
    needs: 'Agency View access. The article names no plan.',
    fits: 'Reading the agency’s own finances in one place',
  },
  {
    name: 'Native Agency Rolled-up Reporting',
    sees: 'A summary card per sub-account with up to 8 activity columns from 13 metric families; no pipeline or revenue column',
    acts: 'Reports only. Scheduled reports can be paused and resumed.',
    needs: 'The vendor’s Pro plan or higher',
    fits: 'Spotting which clients are busy or quiet by activity',
  },
  {
    name: 'A BI or client-reporting tool',
    sees: 'Whatever its connector pulls into its own dashboards',
    acts: 'Built for reporting',
    needs: 'A separate tool, its own subscription and connector setup',
    fits: 'Reports that live outside the CRM',
  },
  {
    name: 'The vendor’s official MCP server in an AI chat',
    sees: 'Answers from any connected sub-account; with the multi-sub-account install, one chat can switch between them',
    acts: 'Yes: 717 actions, each run in one selected sub-account',
    needs: 'A supported AI client and your CRM login; no API key',
    fits: 'Ad hoc questions and one-off changes in chat',
  },
]

const ONCORE_FLOW = [
  {
    title: 'Connect your agency',
    body: 'On Setup & Keys, add your agency token and company ID. 0nCore reads your client list; nothing in your CRM is changed.',
  },
  {
    title: 'Switch on the clients it may act in',
    body: 'Choose the one included client account (the choice is final; it becomes the default for commands that name no client), then paste a private integration key for each client you want 0nCore to act in.',
  },
  {
    title: 'Say what you want',
    body: 'Name the clients and the outcome in one sentence. Client names are matched to your real sub-accounts on the server; a name that fits two clients comes back as a question.',
  },
  {
    title: 'Read the plan',
    body: 'Every step shows its client and its price before anything runs. A step 0nCore cannot do is marked before you approve, with what it can do instead.',
  },
  {
    title: 'Approve and run',
    body: 'Only the plan you were shown is signed and run. It expires after ten minutes and can run once.',
  },
  {
    title: 'Check the receipts',
    body: 'Each step gets a receipt written before it runs and settled after. A failed step is never billed.',
  },
]

const RUN_ROWS: { label: string; value: string }[] = [
  { label: 'Date', value: '11 Aug 2026' },
  { label: 'Accounts', value: 'Two of RocketOpp’s own sub-accounts (an internal acceptance test)' },
  { label: 'Instruction', value: 'One sentence asking for a test contact in each of the two accounts' },
  { label: 'Plan', value: '2 steps, one per sub-account, each “create a contact”' },
  { label: 'Result', value: '2 of 2 steps ok, 0 failed' },
  { label: 'Receipts', value: '2, each written before its step and settled after it' },
  { label: 'Time', value: 'About 1.1 seconds from opening the run to its last result' },
  { label: 'Billed', value: 'Nothing: creating a contact is not a metered step' },
]

const ACCESS_ROWS: { cred: string; can: string; remove: string }[] = [
  {
    cred: 'Agency token and company ID',
    can: 'Read your list of sub-accounts. Nothing in your CRM is changed.',
    remove: 'Delete the token where you created it in your CRM.',
  },
  {
    cred: 'A private integration key, one per sub-account',
    can: 'Act in that sub-account within the scopes you tick. Setup asks for contacts, conversations, messages and opportunities (read and write); calendars (read) and calendar events (write); workflows, users and location details (read); products and courses (write).',
    remove: 'Delete the integration in that sub-account under Settings, then Private Integrations.',
  },
  {
    cred: 'The marketplace app',
    can: 'Open 0nCore inside your CRM, signed in with your CRM session, within the permissions the CRM shows on its install screen.',
    remove: 'Uninstall the app in your CRM. When the CRM reports the uninstall, 0nCore marks that install removed and deletes the access tokens it stored for it.',
  },
  {
    cred: 'Browser extension device key',
    can: 'Connect the 0nCore browser extension in one browser. The key is shown once.',
    remove: 'Revoke it on Setup & Keys, one browser at a time.',
  },
]

const SAFETY: string[] = [
  'Planning cannot write. Only the run step can change a client account, and only for a signed-in session.',
  'The plan is signed: the run executes exactly the steps you were shown, for your agency only.',
  'An approval expires after ten minutes and runs once; a replayed request or a double click is refused.',
  'Steps run one at a time, in order.',
  'A tagging step that would touch more than 25 contacts is refused and reports the count, because tags can set off workflows in the client’s account. A store build is capped at 50 products.',
  'Names are never guessed. A person’s name that matches several contacts comes back as a question with up to six candidates.',
  'Prices are re-read from 0nCore’s own price list at run time, and a failed step is never billed.',
]

/* ── JSON-LD: one @graph ──────────────────────────────────────────────────── */

const jsonLd = graph(
  ...siteNodes,
  article({
    path: PATH,
    headline: TITLE,
    description: DESCRIPTION,
    datePublished: PUBLISHED,
    dateModified: VERIFIED,
    image: HERO_IMG,
  }),
  howTo({
    id: `${URL}#howto`,
    name: 'How to open the GHL agency dashboard',
    description: 'Open the agency-level revenue report in Agency View and narrow it with filters.',
    steps: OPEN_STEPS,
  }),
  { ...faqPage(FAQ), '@id': `${URL}#faq`, isPartOf: { '@id': WEBSITE_ID } },
  breadcrumbList([
    { name: 'Home', path: '/' },
    { name: 'GHL agency dashboard', path: PATH },
  ]),
  {
    // Same @id as the homepage's node, so crawlers see one product. No Offer
    // here on purpose: prices live on /pricing only.
    '@type': 'SoftwareApplication',
    '@id': `${SITE}/#software`,
    name: '0nCore',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: SITE,
    description:
      'An app that works inside the CRM account an agency already has: describe work across clients in a sentence, review a priced plan, approve it, and get a receipt for every step.',
    publisher: orgRef,
  },
)

/* ── Page ─────────────────────────────────────────────────────────────────── */

function TableWrap({ label, children }: { label: string; children: ReactNode }) {
  // Focusable so a keyboard user can scroll a wide table on a phone.
  return (
    <div className={`${s.tableWrap} fx-rv`} role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  )
}

export default function GhlAgencyDashboardPage() {
  return (
    <>
    <main className="fx" id="main">
      <script {...jsonLdScript(jsonLd)} />

      {/* ── Hero: H1, the first sentence, the short answer, one image ── */}
      <FxSection as="header" tone="grid" labelledBy="page-title" className={s.heroSec}>
        {/* Full-width art behind the copy, ghosted where the words sit (Mike, 2026-12-13). */}
        <figure className={s.heroArt}>
          <Image
            src={HERO_IMG}
            alt={HERO_ALT}
            width={1600}
            height={900}
            preload
            fetchPriority="high"
            sizes="100vw"
            className={s.heroImage}
          />
          <figcaption className={s.caption}>Illustration. Not a screenshot of any product.</figcaption>
        </figure>
        <div className={s.hero}>
          <div className={s.heroCopy}>
            <FxKicker>Agency dashboard guide</FxKicker>
            <FxHeading
              variant="hero"
              id="page-title"
              line1="GHL agency dashboard:"
              line2="what it shows, what it leaves out, and how to work across every sub-account"
            />
            <p className={s.intro}>
              The GHL agency dashboard is the revenue report in Agency View, with three tabs (Summary, SaaS
              and Reselling) that show money across all of your sub-accounts. This guide covers how to open
              it, what it leaves out, and the ways to get a cross-account view, including{' '}
              <span className="fx-brand">0nCore</span>, an app that works inside the CRM account you already
              have.
            </p>
            <p className={s.byline}>
              By <span className="fx-brand">0nCore</span> (RocketOpp LLC) · Published {VERIFIED_LABEL} · Last
              verified <time dateTime={VERIFIED}>{VERIFIED_LABEL}</time>
            </p>

            <div className={s.answer} id="short-answer">
              <p className={s.answerLabel}>Short answer</p>
              <p className={s.answerText}>
                The GHL agency dashboard is the agency-level report in Agency View. It has three tabs, Summary,
                SaaS and Reselling, covering revenue, MRR, customers and reselling margin across your
                sub-accounts. Its tabs report money, not leads, pipeline or appointments, and its MRR counts
                only subscriptions created and managed inside the platform.
              </p>
              <p className={s.verified}>
                Last verified <time dateTime={VERIFIED}>{VERIFIED}</time> against the vendor’s help article,
                modified <time dateTime="2026-12-08">2026-12-08</time> <Cite k="overview" />.
              </p>
            </div>
          </div>

          <nav className={s.toc} aria-labelledby="toc-title">
            <p className={s.tocTitle} id="toc-title">On this page</p>
            <ol className={s.tocList}>
              {TOC.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`}>{t.label}</a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </FxSection>

      {/* ── At a glance ── */}
      <FxSection id="at-a-glance" labelledBy="h-at-a-glance" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="At a glance"
          headingId="h-at-a-glance"
          size="sm"
          line1="What is the GHL agency dashboard, at a glance?"
          lead="The GHL agency dashboard is a fixed financial report for the whole agency, not a workspace you build. These are the facts that decide what it can do for you."
        />
        <dl className={s.facts}>
          {FACTS.map((f, i) => (
            <div key={f.label} className={`${s.fact} fx-rv`}>
              <span className={s.factNum} aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <dt className={s.factLabel}>{f.label}</dt>
              <dd className={s.factValue}>{f.value}</dd>
              <dd className={s.factSrc}>
                Source <Cite k={f.src} />
              </dd>
            </div>
          ))}
        </dl>
        <div className={`${s.prose} ${s.wide}`}>
          <p>
            Two of these vendor articles were edited on 8 Dec 2026. If your screen differs, trust your screen
            and the dated article.
          </p>
        </div>
      </FxSection>

      {/* ── How to open it ── */}
      <FxSection id="how-to-open" labelledBy="h-how-to-open" tone="alt" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="How to open it"
          headingId="h-how-to-open"
          size="sm"
          line1="How do you open the GHL agency dashboard?"
          lead="Opening the GHL agency dashboard takes four steps from an agency-level login."
        />
        <FxSteps
          reveal
          steps={OPEN_STEPS.map((st) => ({ key: st.name, title: st.name, body: st.text }))}
          columns={4}
          aria-label="How to open the GHL agency dashboard"
        />
        <div className={`${s.prose} ${s.wide}`}>
          <p>
            If you searched for the agency login: the dashboard sits behind your agency-level login, in Agency
            View, which is where the vendor’s access steps start <Cite k="overview" />. The rebilling view
            follows the same path, then the Rebilling tab <Cite k="rebilling" />.
          </p>
        </div>
      </FxSection>

      {/* ── What each tab shows ── */}
      <FxSection id="tabs" labelledBy="h-tabs" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="The tabs"
          headingId="h-tabs"
          size="sm"
          line1="What does each tab show?"
          lead="Each tab of the GHL agency dashboard answers one money question: how the agency earns, how SaaS subscriptions move, and what resold services return."
        />
        <div className={s.prose}>
          <h3>Summary</h3>
          <p>
            Overall agency revenue, MRR, customer counts and how revenue is distributed. It also holds a
            Pricing and reselling view for reviewing projections and managing pay-as-you-go markups; that view
            keeps a fixed 35-day projection window <Cite k="overview" />.
          </p>
          <h3>SaaS</h3>
          <p>
            SaaS subscription growth, MRR movement split into new, expansion, contraction, churned and
            reactivation, and customer trends. Its MRR can differ from the Summary tab: Summary shows a combined
            agency-level recurring revenue view, while SaaS counts only qualifying SaaS subscriptions{' '}
            <Cite k="overview" />.
          </p>
          <h3>Reselling</h3>
          <p>
            Revenue, cost, profit, margin and product performance for services you resell, with sub-account
            performance and distribution charts. The totals follow the filters: change the sub-account, product
            or date range and revenue, cost and profit change with it <Cite k="overview" />.
          </p>
          <h3>Rebilling</h3>
          <p>
            A second vendor article, also edited on 8 Dec 2026, describes a Rebilling tab: one view of
            rebilling revenue, vendor costs and overall financial performance, filtered by sub-account, product
            category and date range. It shows <strong>the most recent six months</strong>, which the vendor’s
            FAQ calls a system limitation. Profit is revenue minus cost, and the numbers will not match Stripe
            payouts because Stripe fees, timing and external refunds are not included <Cite k="rebilling" />.
            The two articles name the money tab differently (Reselling in one, Rebilling in the other), so
            check which label your account shows.
          </p>
        </div>
      </FxSection>

      {/* ── Agency vs sub-account ── */}
      <FxSection id="agency-vs-sub-account" labelledBy="h-vs" tone="alt" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="Two dashboards"
          headingId="h-vs"
          size="sm"
          line1="How is it different from a sub-account dashboard?"
          lead="The agency dashboard reports on every sub-account at once, while a sub-account dashboard is a custom report you build inside one client’s account."
        />
        <TableWrap label="Agency dashboard compared with a sub-account dashboard">
          <table className={`${s.table} ${s.tableMid}`}>
            <caption>
              Agency dashboard <Cite k="overview" /> and sub-account custom dashboards <Cite k="custom" />.
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Aspect</span>
                </th>
                <th scope="col">Agency dashboard</th>
                <th scope="col">Sub-account dashboard</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE_ROWS.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  <td>{r.agency}</td>
                  <td>{r.sub}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
        <div className={`${s.prose} ${s.wide}`}>
          <p>
            In practice agencies use both: the agency dashboard for the agency’s own money, and a custom
            dashboard inside each sub-account for that client’s leads and deals. Neither puts every client’s
            numbers on one screen.
          </p>
        </div>
      </FxSection>

      {/* ── What it does not show ── */}
      <FxSection id="what-it-does-not-show" labelledBy="h-gap" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="The gap"
          headingId="h-gap"
          size="sm"
          line1="What does the agency dashboard not show?"
          lead="The GHL agency dashboard does not show leads, opportunities, pipeline value, appointments or conversations across your clients; its tabs report money."
        />
        <div className={s.prose}>
          <p>
            Which clients got new leads this week, which deals stalled, who booked calls: for those you open
            each sub-account’s own dashboard in turn, or use one of the options below.
          </p>
          <p>
            Agencies have asked for this for years. A post on the vendor’s ideas board titled “Master Dashboard
            for all subaccount stats” asks for the agency-level account to see metrics such as form submissions
            and email opens for every client in one place. It was posted on 22 May 2020, had 70 votes when we
            checked on 12 Dec 2026, and has a latest comment dated 19 Nov 2026 <Cite k="ideas" />.
          </p>
          <p>
            Even the native roll-up described next has no opportunity, pipeline or revenue column{' '}
            <Cite k="rollup" />.
          </p>
        </div>
      </FxSection>

      {/* ── Native ways to go further ── */}
      <FxSection id="native-options" labelledBy="h-native" tone="alt" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="Native options"
          headingId="h-native"
          size="sm"
          line1="Which native features go further?"
          lead="The vendor offers three native ways past the agency dashboard: Agency Rolled-up Reporting, scheduled reports, and an official MCP server for AI assistants."
        />
        <div className={s.prose}>
          <h3>Agency Rolled-up Reporting</h3>
          <p>
            It adds activity columns to the summary card of every sub-account. You choose{' '}
            <strong>up to 8 columns</strong> from <strong>13 metric families</strong>: active users,
            appointments, contacts, email (inbound and outbound), text messages, calls (including talk time),
            submissions (forms, surveys and Facebook forms), WhatsApp, Google Business Profile messages,
            Instagram messages, Facebook messages, reviews (total, positive and negative) and sites created. You
            turn it on at Agency Account, then Sub-accounts, then the Columns button.
          </p>
          <p>
            The article says it is available only on the vendor’s <strong>Pro plan</strong>, and its FAQ
            says plans at that level and above; see the article for the current price. There is no
            opportunity, pipeline or revenue column <Cite k="rollup" />.
          </p>
          <h3>Scheduled reports</h3>
          <p>
            Agency-level scheduled reports are managed at Agency View, then Sub-Accounts, then View Scheduled
            Reports. You can filter them by status, pause or resume them in bulk, pause all of them at once, and
            switch on automatic creation for new sub-accounts <Cite k="rollup" />. Inside each sub-account,
            custom dashboards can be sent on a schedule to email recipients, including clients who are not users{' '}
            <Cite k="custom" />.
          </p>
          <h3>The official MCP server</h3>
          <p>
            It lets an AI assistant work in your account through sign-in rather than an API key. The vendor’s
            guide lists <strong>717 supported actions across 38 feature areas</strong> and documents it for
            ChatGPT, Codex, Claude, Muse, Grok Bot and Cursor. Agencies with the multi-sub-account installation
            option can switch between connected sub-accounts in the same chat, but{' '}
            <strong>each action runs in one selected sub-account</strong> <Cite k="mcp" />. A chat can visit
            many clients, one action and one sub-account at a time.
          </p>
        </div>
      </FxSection>

      {/* ── Approaches ── */}
      <FxSection id="approaches" labelledBy="h-approaches" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="Your options"
          headingId="h-approaches"
          size="sm"
          line1="What are the ways to get a cross-account view?"
          lead="There are four common ways to see or work across all your sub-accounts, and they differ in what they show, whether they can act, and what they need."
        />
        <TableWrap label="Four ways to get a cross-account view">
          <table className={`${s.table} ${s.tableWide}`}>
            <caption>
              Four approaches, described on their own terms. Vendor facts checked {VERIFIED_LABEL}; see Sources.
            </caption>
            <thead>
              <tr>
                <th scope="col">Approach</th>
                <th scope="col">What you see across sub-accounts</th>
                <th scope="col">Can it act?</th>
                <th scope="col">What it needs</th>
                <th scope="col">Fits when you want</th>
              </tr>
            </thead>
            <tbody>
              {APPROACHES.map((a) => (
                <tr key={a.name}>
                  <th scope="row">{a.name}</th>
                  <td>{a.sees}</td>
                  <td>{a.acts}</td>
                  <td>{a.needs}</td>
                  <td>{a.fits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
        <div className={`${s.prose} ${s.wide}`}>
          <p>
            The agency dashboard stays the place to read the agency’s own revenue. The other three answer a
            second job: seeing client activity (roll-up and reporting tools) or acting in client accounts from
            a chat (the MCP server). <span className="fx-brand">0nCore</span>, an app that works inside the
            account, is described on its own in the next section.
          </p>
        </div>
      </FxSection>

      {/* ── How 0nCore works ── */}
      <FxSection id="oncore" labelledBy="h-oncore" tone="alt" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="Inside your agency"
          headingId="h-oncore"
          size="sm"
          line1={
            <>
              How does <span className="fx-brand">0nCore</span> work inside your agency?
            </>
          }
          lead="0nCore is an app that works inside the CRM account your agency already has: you describe the work in a sentence, it plans the steps for each client, and nothing runs until you approve the plan."
        />
        <div className={s.prose}>
          <p>
            It works alongside the agency dashboard and needs no new CRM account. What follows is what a
            signed-in user gets today, described from the app’s own code as of {VERIFIED_LABEL}.
          </p>
          <h3>What you see when you sign in</h3>
          <p>
            The sidebar shows Contacts, Tasks, Calendar and Forms; CRM accounts (your connected sub-accounts);
            Setup &amp; Keys; Plan &amp; Usage; Your account; Settings; and links to 0n3, which uses the same
            sign-in, and 0nTask, which signs in with it through Sign in with 0n3. To turn one sentence into a
            plan across clients, press the Ask 0n pill or ⌘K (Ctrl+K on Windows) on any page of the app.
          </p>
        </div>
        <div className={s.wide}>
          <FxSteps
            reveal
            steps={ONCORE_FLOW.map((st) => ({ key: st.title, title: st.title, body: st.body }))}
            columns={3}
            aria-label="How 0nCore runs work across clients"
          />
        </div>
        <div className={`${s.prose} ${s.wide}`}>
          <h3>What it can do in a client account</h3>
          <p>
            Find, create and update contacts; add notes and tags; read and summarise conversations; send an SMS
            or an email to a contact; create tasks; start an existing workflow; move a deal to a stage; book an
            appointment; list, create and run the CRM’s own AI agents; create custom fields; add products and collections, or
            stock a store from a list; publish a generated page as a blog post; add a 0nCore link to a client’s
            CRM menu; turn a client’s CRM features on or off; list snapshots and workflows; and call other
            connected services through 0nMCP.
          </p>
          <h3>What it will not do</h3>
          <p>
            It will not write a new native workflow, edit a native funnel page, build a full multi-page site,
            create a storefront page, or push a snapshot update into existing sub-accounts. When you ask for one
            of those, the plan says so before you approve and offers the closest thing it can do.
          </p>
          <h3>The cross-client report</h3>
          <p>
            Ask for a report across every client and 0nCore returns how many sub-accounts are connected, how
            many 0nCore actions have run across them, and how many failed. It only reads, and it is not a billed
            step. It counts work done through 0nCore; it is not a copy of your CRM’s own activity numbers.
          </p>
          <h3>0n3 and 0nTask</h3>
          <p>
            The same account opens 0n3, which holds the logins for your other services and runs the jobs that
            use them, and 0nTask, the task list your team and AI share. Setup is in two short guides:{' '}
            <Link href="/guides/connect-0n3">connect 0n3 to your agency</Link> and{' '}
            <Link href="/guides/connect-0ntask">connect 0nTask to your agency</Link>. For the wider picture, see{' '}
            <Link href="/agencies">0nCore for agencies</Link>.
          </p>
        </div>
      </FxSection>

      {/* ── One real run ── */}
      <FxSection id="real-run" labelledBy="h-run" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="Evidence"
          headingId="h-run"
          size="sm"
          line1="What does a real run look like?"
          lead="A real run is one sentence, one plan, steps for each client, and one receipt per step. Here is one from our own accounts, with its numbers."
        />
        <TableWrap label="One real 0nCore run">
          <table className={`${s.table} ${s.tableMid}`}>
            <caption>One run, read from the stored run and receipt records.</caption>
            <tbody>
              {RUN_ROWS.map((r) => (
                <tr key={r.label}>
                  <th scope="row">{r.label}</th>
                  <td>{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
        <div className={`${s.prose} ${s.wide}`}>
          <p>
            This is an internal acceptance test on two of RocketOpp’s own sub-accounts, not a customer’s work.
            Every value above comes from the stored run and receipt records.
          </p>
        </div>
      </FxSection>

      {/* ── Permissions and safety ── */}
      <FxSection id="permissions" labelledBy="h-permissions" tone="alt" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="Permissions and safety"
          headingId="h-permissions"
          size="sm"
          line1="What does 0nCore get access to, and how do you remove it?"
          lead="0nCore can reach only the sub-accounts you connect, through credentials you create and can remove."
        />
        <TableWrap label="What 0nCore can access and how to remove it">
          <table className={`${s.table} ${s.tableWide}`}>
            <caption>Every credential 0nCore uses, what it allows, and how to take it away.</caption>
            <thead>
              <tr>
                <th scope="col">Credential</th>
                <th scope="col">What 0nCore can do with it</th>
                <th scope="col">How to remove it</th>
              </tr>
            </thead>
            <tbody>
              {ACCESS_ROWS.map((r) => (
                <tr key={r.cred}>
                  <th scope="row">{r.cred}</th>
                  <td>{r.can}</td>
                  <td>{r.remove}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
        <div className={`${s.prose} ${s.wide}`}>
          <h3>The rules the code enforces</h3>
          <ul>
            {SAFETY.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      </FxSection>

      {/* ── Cost ── */}
      <FxSection id="cost" labelledBy="h-cost" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="Price"
          headingId="h-cost"
          size="sm"
          line1={
            <>
              What does <span className="fx-brand">0nCore</span> cost?
            </>
          }
          lead="0nCore’s prices are on one page, and each step’s price also appears in the plan before you approve it."
        >
          <div className="fx-cta">
            <FxPill href={PRICING_HREF} variant="ghost" arrow cro9Label="ghl_dash_pricing">
              See pricing
            </FxPill>
          </div>
        </FxSectionHead>
      </FxSection>

      {/* ── FAQ ── */}
      <FxSection id="faq" labelledBy="h-faq" tone="alt" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="FAQ"
          headingId="h-faq"
          size="sm"
          line1="Questions agencies ask about the agency dashboard"
          lead="Short answers to the questions agencies search for most."
        />
        <dl className={s.faq}>
          {FAQ.map((f) => (
            <div key={f.q} className={`${s.faqItem} fx-rv`}>
              <dt className={s.faqQ}>{f.q}</dt>
              <dd className={s.faqA}>{f.a}</dd>
            </div>
          ))}
        </dl>
      </FxSection>

      {/* ── Sources ── */}
      <FxSection id="sources" labelledBy="h-sources" padding="tight">
        <FxSectionHead
          className="fx-rv"
          kicker="Sources"
          headingId="h-sources"
          size="sm"
          line1="Where do these facts come from?"
          lead={`Every vendor fact on this page comes from the vendor’s own documents, re-read on ${VERIFIED_LABEL}. Every 0nCore fact comes from the app’s source code and its run records on the same date.`}
        />
        <ol className={s.sources}>
          {SOURCE_ORDER.map((k) => (
            <li key={k} id={`source-${k}`}>
              <a href={SOURCES[k].url} className={s.link} rel="noopener" target="_blank">
                {SOURCES[k].title}
              </a>
              <span className={s.sourceMeta}>{SOURCES[k].meta}</span>
            </li>
          ))}
        </ol>
        <p className={s.disclaimer}>
          0nCore is an independent product of RocketOpp LLC and is not affiliated with or endorsed by
          HighLevel. HighLevel and GoHighLevel are trademarks of their owner.
        </p>
      </FxSection>

      {/* ── Call to action ── */}
      <FxSection tone="grid" border={false} labelledBy="h-cta">
        <div className={s.ctaGrid}>
          <div>
            <LogoBuild size={72} loop={false} decorative className="mb-6" />
            <FxSectionHead
              className="fx-rv"
              kicker="Try it in your agency"
              headingId="h-cta"
              line1="Plan it in one sentence."
              line2="Run it when you approve."
              lead="Create a 0nCore account, connect the CRM account you already have, and switch on the clients you want it to work in."
            >
              <FxCtaRow secondary={false} size="lg" cro9Prefix="ghl_dash" />
            </FxSectionHead>
          </div>
          <div>
            <p className={s.tocTitle}>What a new account includes</p>
            <ul className={s.includes}>
              {FREE_PLAN.includes.map((item) => (
                <li key={item}>
                  <Check aria-hidden="true" className="h-4 w-4" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className={s.related}>
              <FxPill href="/guides/connect-0n3" variant="ghost" size="sm" cro9Label="ghl_dash_guide_0n3">
                Connect 0n3
              </FxPill>
              <FxPill href="/guides/connect-0ntask" variant="ghost" size="sm" cro9Label="ghl_dash_guide_0ntask">
                Connect 0nTask
              </FxPill>
              <FxPill href="/agencies" variant="ghost" size="sm" cro9Label="ghl_dash_agencies">
                0nCore for agencies
              </FxPill>
            </div>
          </div>
        </div>
      </FxSection>
    </main>
    {/* After </main>, so the footer is the page's contentinfo landmark. */}
    <SiteFooter />
    </>
  )
}
