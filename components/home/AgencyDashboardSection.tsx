import { Clock, ShieldCheck, Terminal } from 'lucide-react'
import { FxCard, FxPill, FxSection, FxSectionHead } from '@/components/fx'

/**
 * "One screen for every client account" — the homepage's short, vendor-neutral
 * agency section (rewritten 2026-12-12).
 *
 * WHAT IT REPLACED AND WHY. This used to be the keyword section: an H2 and
 * FAQs naming the CRM vendor, and an eight-row "native agency view vs 0nCore"
 * table. Three problems, each enough on its own:
 *   1. The vendor's reseller terms (June 2026, read 2026-12-12) forbid a
 *      white-label reseller from comparing its CRM to the vendor's, and the
 *      owner's ruling is "if ever in question, play it safe".
 *   2. Two of its claims were false by the vendor's own documents: "no
 *      cross-client reporting" (Agency Rolled-up Reporting exists) and "cannot
 *      act on several clients at once" (the vendor's MCP server switches
 *      sub-accounts within one chat).
 *   3. Its text used dark-theme colours on the white page, so the key phrase
 *      and the FAQ heading were effectively invisible.
 *
 * The keyword now has its own dated, sourced guide at /ghl-agency-dashboard,
 * and this section links to it with descriptive anchor text. The vendor's name
 * appears on that page only — never here, never in this file's output.
 *
 * It is a full-bleed black .fx band (FxSection carries .fx itself), so every
 * colour here sits on black. Copy is server HTML; nothing depends on a script.
 * No FAQ here, and no FAQPage contribution: the homepage's one FAQPage is its
 * own product questions.
 */

const CARDS = [
  {
    icon: <Clock className="h-6 w-6" />,
    title: 'The morning problem',
    body: 'Twenty or thirty logins before you have done anything. Every client is a context switch, and the work that matters gets whatever is left.',
  },
  {
    icon: <Terminal className="h-6 w-6" />,
    title: 'One command bar',
    body: 'Name the clients and the outcome in a sentence. It splits the work per account, prices it, and runs it once you approve.',
  },
  {
    icon: <ShieldCheck className="h-6 w-6" />,
    title: 'Why it stays honest',
    body: 'You see the plan before anything happens, every action leaves a receipt, and a step that fails is never billed.',
  },
]

export default function AgencyDashboardSection() {
  return (
    <FxSection id="agency-dashboard" tone="black" labelledBy="agency-dashboard-title">
      <FxSectionHead
        kicker="For agencies"
        line1="One screen for"
        line2="every client account."
        headingId="agency-dashboard-title"
        lead={
          <>
            <span className="fx-brand text-white">0nCore</span> works inside the CRM account you already have.
            Say what you want done across your clients in one sentence, and it plans the work per account,
            prices it, and runs it once you approve.
          </>
        }
      />

      <ul role="list" className="grid gap-4 md:grid-cols-3">
        {CARDS.map((c) => (
          <FxCard key={c.title} as="li" icon={c.icon} title={c.title} reveal>
            {c.body}
          </FxCard>
        ))}
      </ul>

      {/*
        The link to the keyword guide. The anchor text says what the reader
        gets (descriptive, not "click here") and leaves the vendor's name out —
        that name lives on the guide itself.
      */}
      <div className="mt-12 flex max-w-3xl flex-col gap-4">
        <p className="fx-lead">
          Want to know what the agency dashboard in your CRM already shows, what it leaves out, and the
          ways to get a view across every client? The guide covers all three, with dated sources.
        </p>
        <div className="fx-cta">
          <FxPill href="/ghl-agency-dashboard" variant="neon" arrow cro9Label="home_agency_guide">
            Read the agency dashboard guide
          </FxPill>
          <FxPill href="/agencies" variant="ghost" cro9Label="home_agency_capabilities">
            See what it can do
          </FxPill>
        </div>
      </div>
    </FxSection>
  )
}
