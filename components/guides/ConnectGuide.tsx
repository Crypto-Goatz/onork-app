import Link from 'next/link'
import type { ReactNode } from 'react'
import { CheckCircle2, CircleHelp, KeyRound, ListChecks, Terminal, TriangleAlert, Users } from 'lucide-react'
import { FxCard, FxCtaRow, FxHeading, FxKicker, FxPill, FxSection, FxSectionHead, FxSteps } from '@/components/fx'
import SiteFooter from '@/components/SiteFooter'
import { CONNECT_GUIDES_CHECKED, type ConnectGuideData } from '@/lib/guides/connect'
import { SITE, WEBSITE_ID, faqPage, graph, jsonLdScript, orgRef, siteNodes } from '@/lib/seo/jsonld'

/**
 * One "connect" walkthrough (/guides/connect-0n3, /guides/connect-0ntask),
 * rendered from lib/guides/connect.ts. Server component, the .fx marketing look
 * (docs/0n-design-system.md §17): copy is in the server HTML, no motion except
 * the CSS-only step reveal, sign-up only through FxCtaRow (lib/offer.ts).
 *
 * BreadcrumbList is NOT emitted here: the root layout's SiteBreadcrumbJsonLd
 * already writes one for every marketing path, and two on one page contradict
 * each other. This page carries the visible breadcrumb and the WebPage, HowTo
 * and FAQPage nodes.
 */

/** **Label** -> bold UI label, `literal` -> inline code. Everything else is text. */
function rich(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i} className="rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.92em] text-[#f5f5f5] [overflow-wrap:anywhere]">{part.slice(1, -1)}</code>
    }
    return part
  })
}

/** The same text with the markers removed, for JSON-LD and meta. */
function plain(text: string): string {
  return text.replace(/\*\*|`/g, '')
}

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black px-3.5 py-2.5 font-mono text-[13px] leading-relaxed text-[#f5f5f5] [overflow-wrap:anywhere]">
      <code>{children}</code>
    </pre>
  )
}

export function ConnectGuide({ guide }: { guide: ConnectGuideData }) {
  const path = `/guides/${guide.slug}`
  const url = `${SITE}${path}`
  const cro9 = `guide_${guide.slug.replace(/-/g, '_')}`

  const steps = guide.steps.map((s, i) => ({
    key: `step-${i + 1}`,
    title: <span id={`step-${i + 1}`} className="scroll-mt-28">{s.title}</span>,
    body: (
      <>
        <p>{rich(s.text)}</p>
        {s.code ? <CodeBlock>{s.code}</CodeBlock> : null}
        {s.link ? (
          <p className="mt-3">
            <a
              href={s.link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#7ed957] underline underline-offset-4 hover:text-[#94ea6c]"
              data-cro9-label={`${cro9}_step_${i + 1}_link`}
            >
              {s.link.label}
            </a>
          </p>
        ) : null}
      </>
    ),
  }))

  const jsonLd = graph(
    ...siteNodes,
    {
      '@type': 'WebPage',
      '@id': `${url}#webpage`,
      url,
      name: guide.title,
      description: guide.description,
      inLanguage: 'en',
      isPartOf: { '@id': WEBSITE_ID },
      publisher: orgRef,
      primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}${guide.art.src}`, width: guide.art.width, height: guide.art.height },
    },
    {
      '@type': 'HowTo',
      '@id': `${url}#howto`,
      name: guide.title,
      description: guide.description,
      inLanguage: 'en',
      url,
      image: `${SITE}${guide.art.src}`,
      publisher: orgRef,
      tool: guide.tools.map((name) => ({ '@type': 'HowToTool', name })),
      step: guide.steps.map((s, i) => ({
        '@type': 'HowToStep',
        position: i + 1,
        name: s.title,
        text: plain(s.text) + (s.code ? ` ${s.code}` : ''),
        url: `${url}#step-${i + 1}`,
      })),
    },
    faqPage(guide.faq),
  )

  return (
    <>
    <main className="fx">
      {/* ── Hero: copy beside the art ───────────────────────────────────── */}
      <FxSection as="header" wrap={false} padding="none" border={false} labelledBy={`${guide.slug}-h1`}>
        <div className="fx-split">
          <div className="fx-split-copy">
            <nav aria-label="Breadcrumb" className="text-sm text-[#a3a3a3]">
              <ol className="flex flex-wrap items-center gap-2">
                <li><Link href="/" className="hover:text-white">Home</Link></li>
                <li aria-hidden="true">/</li>
                <li><Link href="/guides" className="hover:text-white">Guides</Link></li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-white">{guide.crumb}</li>
              </ol>
            </nav>
            <FxKicker>{guide.kicker}</FxKicker>
            <FxHeading variant="hero" id={`${guide.slug}-h1`} line1={guide.h1[0]} line2={guide.h1[1]} />
            <p className="fx-lead">{guide.lead}</p>
            <div className="fx-cta">
              <FxPill href={guide.start.href} variant="neon" size="lg" arrow cro9Label={guide.start.cro9} target="_blank" rel="noopener noreferrer">
                {guide.start.label}
              </FxPill>
              <FxPill href="#steps" variant="ghost" size="lg" cro9Label={`${cro9}_read_steps`}>
                Read the steps
              </FxPill>
            </div>
            <p className="fx-note">Steps checked on {CONNECT_GUIDES_CHECKED}.</p>
          </div>
          <div className="fx-split-art">
            <img src={guide.art.src} width={guide.art.width} height={guide.art.height} alt="" decoding="async" fetchPriority="high" />
          </div>
        </div>
      </FxSection>

      {/* ── Before you start ─────────────────────────────────────────────── */}
      <FxSection tone="alt" padding="tight" labelledBy={`${guide.slug}-before`}>
        <FxSectionHead kicker="Before you start" line1="Have these ready." headingId={`${guide.slug}-before`} size="sm" />
        <div className="grid gap-4 lg:grid-cols-2">
          <FxCard title="What you need" icon={<ListChecks className="h-6 w-6" />} as="article">
            <ul className="list-disc space-y-2 pl-5">
              {guide.needs.map((n) => <li key={n}>{rich(n)}</li>)}
            </ul>
            <div className="mt-6 border-t border-white/[0.09] pt-5">
              <p className="mb-3 text-white">No 0nCore account yet?</p>
              <FxCtaRow note cro9Prefix={cro9} />
            </div>
          </FxCard>
          <FxCard title="How the accounts fit together" icon={<Users className="h-6 w-6" />} as="article">
            <ul className="list-disc space-y-2 pl-5">
              {guide.fit.map((f) => <li key={f}>{rich(f)}</li>)}
            </ul>
          </FxCard>
        </div>
      </FxSection>

      {/* ── The steps ────────────────────────────────────────────────────── */}
      <FxSection id="steps" tone="grid" labelledBy={`${guide.slug}-steps`}>
        <FxSectionHead kicker="Step by step" line1={guide.stepsHead[0]} line2={guide.stepsHead[1]} headingId={`${guide.slug}-steps`} />
        <FxSteps steps={steps} columns={1} reveal aria-label={`Steps: ${guide.title}`} className="max-w-[880px]" />

        <div className="mt-10 grid max-w-[880px] gap-4 md:grid-cols-2">
          {guide.asides.map((a) => (
            <FxCard key={a.title} title={a.title} icon={<Terminal className="h-6 w-6" />} as="article">
              <p>{rich(a.text)}</p>
              {a.code ? <CodeBlock>{a.code}</CodeBlock> : null}
              {a.after ? <p className="mt-3">{rich(a.after)}</p> : null}
            </FxCard>
          ))}
        </div>
      </FxSection>

      {/* ── What you will see ────────────────────────────────────────────── */}
      <FxSection tone="alt" padding="tight" labelledBy={`${guide.slug}-worked`}>
        <FxSectionHead kicker="How you know" line1="What you see" line2="when it worked." headingId={`${guide.slug}-worked`} size="sm" />
        <ul role="list" className="grid gap-4 md:grid-cols-2">
          {guide.worked.map((w) => (
            <FxCard key={w} as="li" icon={<CheckCircle2 className="h-6 w-6" />}>
              <p>{rich(w)}</p>
            </FxCard>
          ))}
        </ul>
      </FxSection>

      {/* ── Troubleshooting: the messages the products really show ─────── */}
      <FxSection labelledBy={`${guide.slug}-trouble`}>
        <FxSectionHead
          kicker="Troubleshooting"
          line1="If it does not work."
          headingId={`${guide.slug}-trouble`}
          size="sm"
          lead="Each entry quotes the message the screen shows, where it shows it, and what to do."
        />
        <ul role="list" className="grid gap-4 lg:grid-cols-2">
          {guide.troubles.map((t) => (
            <FxCard key={t.symptom} as="li" title={t.symptom} icon={<TriangleAlert className="h-6 w-6" />}>
              {t.message ? (
                <blockquote className="mb-3 rounded-xl border-l-2 border-[#7ed957] bg-white/[0.03] px-3.5 py-2.5 font-mono text-[13px] leading-relaxed text-[#f5f5f5] [overflow-wrap:anywhere]">
                  {t.message}
                </blockquote>
              ) : null}
              <p className="mb-2 text-[13px] text-[#7ed957]">Where: {t.where}</p>
              <p>{t.fix}</p>
            </FxCard>
          ))}
        </ul>
      </FxSection>

      {/* ── Questions ────────────────────────────────────────────────────── */}
      <FxSection tone="alt" padding="tight" labelledBy={`${guide.slug}-faq`}>
        <FxSectionHead kicker="Questions" line1="Short answers." headingId={`${guide.slug}-faq`} size="sm" />
        <div className="grid gap-4 md:grid-cols-2">
          {guide.faq.map((f) => (
            <FxCard key={f.q} as="article" title={f.q} titleAs="h3" icon={<CircleHelp className="h-6 w-6" />}>
              <p>{f.a}</p>
            </FxCard>
          ))}
        </div>
      </FxSection>

      {/* ── Where next ───────────────────────────────────────────────────── */}
      <FxSection padding="tight" border={false} labelledBy={`${guide.slug}-next`}>
        <FxSectionHead kicker="Where next" line1="Keep going." headingId={`${guide.slug}-next`} size="sm" />
        <div className="grid gap-4 md:grid-cols-3">
          <FxCard
            href={guide.next.href}
            title={guide.next.title}
            icon={<KeyRound className="h-6 w-6" />}
            cro9Label={guide.next.cro9}
            footer={<span className="fx-card-go">Read the guide</span>}
          >
            <p>{guide.next.text}</p>
          </FxCard>
          <FxCard
            href="/ghl-agency-dashboard"
            title="Agency dashboard guide"
            icon={<Users className="h-6 w-6" />}
            cro9Label={`${cro9}_agency_dashboard`}
            footer={<span className="fx-card-go">Read the guide</span>}
          >
            <p>What the CRM’s agency dashboard shows, what it leaves out, and how 0nCore works across every client account.</p>
          </FxCard>
          <FxCard
            href="/guides"
            title="All guides"
            icon={<ListChecks className="h-6 w-6" />}
            cro9Label={`${cro9}_all_guides`}
            footer={<span className="fx-card-go">Browse guides</span>}
          >
            <p>Every 0nCore guide in one list.</p>
          </FxCard>
        </div>
      </FxSection>

      <script {...jsonLdScript(jsonLd)} />
    </main>
    {/* After </main>, so the footer is the page's contentinfo landmark. */}
    <SiteFooter />
    </>
  )
}

export default ConnectGuide
