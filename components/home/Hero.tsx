import Link from 'next/link'
import { Check, Zap, ShieldCheck, Infinity as InfinityIcon } from 'lucide-react'
import { FxCtaRow, FxHeading } from '@/components/fx'
import { CRM_PLAN_NOTE, PRICING_HREF } from '@/lib/offer'
import HeroMotion from './HeroMotion'

/**
 * The homepage hero — "the astonishing pass" (sxo-s3-hero-spec, Sprint 3),
 * re-skinned 2026-12-12 to the marketing surface (docs/0n-design-system.md §17).
 *
 * WHAT CHANGED ON 2026-12-12 AND WHAT DID NOT.
 *   - The look: black .fx band with the static .fx-grid (no animated
 *     background), the Inter 800 hero H1 with the gradient second line, neon
 *     pills, the 0n3 greens (#7ed957). Visual change only.
 *   - The CTAs: primary = sign-up and secondary = "See how it works" (the
 *     #how steps), both read from lib/offer.ts through <FxCtaRow />. The primary used to go
 *     to /agencies and the secondary to the video below.
 *   - CRM_PLAN_NOTE sits under the CTAs (owner ruling "free app, paid CRM",
 *     2026-12-12). It is the one CRM price sentence allowed beside a sign-up.
 *     "Free to install. You pay only for what actually runs." was removed the
 *     same day: under the "AI agency CRM" eyebrow it read as a free CRM, and it
 *     was false beside a CRM plan that costs money. The cost line now points
 *     to /pricing instead of making a claim.
 *   - The social0n chip is gone: it linked to 0nmcp.com, and 0ncore.com has no
 *     social0n page (/social0n and /products/social0n both 404, checked
 *     2026-12-12). The ring now has one segment per docked module (7, not 8).
 *   - H1, BLUF and trust lines are unchanged. The Agency Command panel is
 *     captioned "Illustration", shows no total price, and its four legs are
 *     things the executor can do one at a time (contact.tag, appointment.book,
 *     opportunity.move, task.create in lib/burst/executor.ts). Steps run in
 *     order (app/api/burst/run/route.ts), so the panel says "in order", not
 *     "running together".
 *
 * THE ORDER OF OPERATIONS IS THE POINT. Server-rendered, fully styled, complete
 * at first paint with zero JavaScript: H1, subline, CTAs, trust lines, panel,
 * every docked module, the ring already closed. The motion layer is
 * enhancement-only — it retracts what it is about to replay and hands it back.
 * Nothing on this page is a property of a script having run. See the hero block
 * in globals.css for why that inversion is the safe one.
 *
 * LCP = the H1 text block (guardrail 1). next/font is already in place, so
 * there is no font-flash to wait on and no image in front of the text.
 *
 * CRO9 (guardrail 8): both CTAs carry data-cro9-label (hero_cta_signup,
 * hero_cta_secondary), which the embed's delegated click handler reads
 * verbatim. The beat markers are fired once each by HeroMotion through
 * window.cro9(). The script tag is in app/layout.tsx.
 */

/** The four legs of the demo instruction. Each one docks in beat 1. */
const LEGS = [
  { client: 'Northside Dental', action: 'Tag the leads who asked about the September offer', tone: 'bg-[#7ed957]' },
  { client: 'Lux Med Spa', action: 'Book the new microneedling lead in for a consult', tone: 'bg-[#22c55e]' },
  { client: 'Apex Roofing', action: 'Move the Johnson deal to follow-up', tone: 'bg-[#4ade80]' },
  { client: 'Harbor Dental', action: 'Create a task to call back yesterday’s missed calls', tone: 'bg-[#16a34a]' },
]

/**
 * Beat 2 — the "One account, the whole stack" chip explodes into labelled
 * modules that ride in and dock onto the same ring. Every href is a real page
 * for the product it names.
 */
const STACK = [
  { name: '0nTask', href: 'https://www.0ntask.com', what: 'the work' },
  { name: 'web0n', href: 'https://web0n.com', what: 'the sites' },
  { name: 'CRO9', href: 'https://www.cro9.com', what: 'the scoreboard' },
]

/** One ring segment per docked module: the client legs first, then the stack. */
const SEGMENTS = LEGS.length + STACK.length

/**
 * The ring. One segment per module: the leg segments ignite as the client legs
 * dock (beat 1), the stack segments as the stack modules dock (beat 2), and the
 * ring is closed. Rendered as SVG so it scales with the stage and costs no
 * image request.
 *
 * The empty sockets are drawn UNDERNEATH at low opacity and are never animated,
 * so the ring is a complete shape at first paint even before a single segment
 * is lit — that is the "faint incomplete ring outline" of state 0.
 */
function Ring() {
  const R = 46
  const C = 2 * Math.PI * R
  const seg = C / SEGMENTS
  // One arc of 92% of a segment, then a gap of everything else — so N circles
  // drawn at N offsets read as N arcs, not as one ring.
  const arc = (i: number) => ({
    strokeDasharray: `${seg * 0.92} ${C - seg * 0.92}`,
    strokeDashoffset: -seg * i,
  })
  return (
    <svg className="hero-ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {/* The empty sockets. Never animated — this is the "faint incomplete ring
          outline" of state 0, and it is why the ring is a whole shape before a
          single segment has lit. */}
      {Array.from({ length: SEGMENTS }).map((_, i) => (
        <circle key={`empty-${i}`} className="ring-seg ring-seg--empty" cx="50" cy="50" r={R} style={arc(i)} />
      ))}
      {Array.from({ length: SEGMENTS }).map((_, i) => {
        const isLeg = i < LEGS.length
        const n = isLeg ? i : i - LEGS.length
        return (
          <circle
            key={`lit-${i}`}
            className={`ring-seg ${isLeg ? 'ring-seg--leg' : 'ring-seg--stack'}`}
            cx="50"
            cy="50"
            r={R}
            style={{
              ...arc(i),
              // Segment i ignites as module i docks — the same delay the module
              // itself carries, so the socket lights on the snap and not near it.
              ['--dock-delay' as string]: `${(isLeg ? 0.55 : 0.35) + n * 0.2}s`,
            }}
          />
        )
      })}
    </svg>
  )
}

export default function Hero() {
  return (
    <>
      {/*
        .fx scopes the marketing tokens (black, Inter, #f5f5f5) to this band and
        .fx-grid is the STATIC 56 px grid with the green bloom at the top. Never
        an animated background here: the old page-wide grid-drift held the main
        thread at ~99% (docs/0n-design-system.md §17.6, rule 2).
      */}
      <section id="hero" className="fx fx-grid relative overflow-hidden">
        {/*
          Arms the motion layer BEFORE first paint, not after hydration.
          An effect runs after the browser has painted, so arming there would
          show the finished hero and then yank it back — a flash, on the LCP
          element, which is worse than having no animation at all. This is two
          media-query reads and a className write: no request, and it blocks
          nothing but its own parse.

          The class goes on <html>, not on this section. React owns the
          className of everything it rendered, so a class written onto this
          <section> by a script is a hydration mismatch React may quietly undo.

          It fails closed. If matchMedia is missing, if the user asked for
          reduced motion, if the page was restored mid-scroll, or if anything
          throws at all, the class is never added and the hero stays finished.
        */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var m=window.matchMedia;if(m&&m('(prefers-reduced-motion: no-preference)').matches&&!m('(prefers-reduced-motion: reduce)').matches&&window.scrollY<40){document.documentElement.classList.add('hero-armed')}}catch(e){}",
          }}
        />

        <div className="fx-wrap grid items-center gap-12 py-14 lg:grid-cols-[1.02fr_0.98fr] lg:py-24">
          {/*
            ── Left: the claim. This is the LCP and it is pure text. ──

            min-w-0 on BOTH columns, and it is not cosmetic. A grid item's
            automatic minimum size is its min-content width, so a single item
            that cannot shrink sets the track for the whole grid. On mobile this
            collapses to one column, the panel on the right refused to go below
            ~384px, and the track went with it — 384px of content inside a 345px
            box, clipped by the section's overflow-hidden. The H1 survived; the
            subline and all three trust lines were cut off mid-word on every
            phone narrower than 432px. min-w-0 lets the track shrink to the
            container and the panel's own truncate rules take it from there.
          */}
          <div className="relative z-10 min-w-0">
            <p className="fx-eyebrow">
              <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> AI agency CRM
            </p>

            {/*
              Inter 800, second line in the green-to-teal gradient — the one
              place on the page gradient text is allowed (§17.3). FxHeading
              renders a space between the two spans, so the H1 reads
              "Thirty client logins. Or one sentence." to anything without CSS.
            */}
            <FxHeading variant="hero" line1="Thirty client logins." line2="Or one sentence." className="mt-6" />

            {/* BLUF — the two sentences an AI answer can lift whole. */}
            <p className="fx-lead mt-6">
              0nCore is an AI command centre for agencies. Say what you want done across every client
              you manage and it plans the work, prices it, and runs it once you approve —{' '}
              <span className="font-medium text-white">without you opening a single sub-account.</span>
            </p>

            <ul className="mt-7 space-y-2.5">
              {[
                'One login for every client account and every 0n product',
                'Nothing runs until you see the plan and the price',
                'Every action leaves a receipt against the right client',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-[15px] leading-relaxed text-neutral-300">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-[#7ed957]" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>

            {/*
              CTA doctrine (G-COLD): every scroll path ends at ONE primary. Label,
              href and the second button all come from lib/offer.ts — this file
              types no button text. Pills grow and wrap, never clip; under 640 px
              they stack full width.
            */}
            <FxCtaRow size="lg" cro9Prefix="hero" className="mt-9" />

            <div className="mt-5 space-y-1.5">
              <p className="fx-note flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7ed957]" aria-hidden="true" />
                <span>
                  Every plan shows its cost before you approve it.{' '}
                  <Link href={PRICING_HREF} className="underline underline-offset-2 hover:text-white">
                    See pricing
                  </Link>
                </span>
              </p>
              {/* Verbatim, never paraphrased (lib/offer.ts). */}
              <p className="fx-note pl-[22px]">{CRM_PLAN_NOTE}</p>
            </div>
          </div>

          {/* ── Right: the product docking onto the ring, not a picture of it ── */}
          <div className="hero-stage relative z-10 min-w-0">
            {/*
              The ring lives behind the panel and is decorative only — and
              "behind" has to be said in z, not just in source order. An
              absolutely positioned element paints above in-flow siblings that
              are not themselves positioned, so the ring was drawn straight
              across the "One account, the whole stack" card below the panel,
              with a 6px green arc through the middle of the sentence. -z-10
              puts it under both cards. It stays inside the stage's stacking
              context (the stage is relative z-10), so it does not fall behind
              the section itself and disappear.
            */}
            <div className="pointer-events-none absolute inset-0 -z-10 hidden items-center justify-center lg:flex">
              <div className="relative aspect-square w-[125%] max-w-none">
                <Ring />
              </div>
            </div>

            <div className="relative overflow-hidden rounded-[22px] border border-white/[0.09] bg-gradient-to-b from-[#0f110f] to-[#090a09] shadow-[0_24px_70px_-24px_rgba(0,0,0,0.9)]">
              {/* window chrome */}
              <div className="flex items-center gap-2 border-b border-white/[0.06] bg-white/[0.03] px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#7ed957]" />
                <span className="ml-2 text-[11px] font-semibold text-neutral-400">Agency Command</span>
                <span className="ml-auto text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                  Illustration
                </span>
              </div>

              {/* the command — beat 1 opens by typing this line */}
              <div className="border-b border-white/[0.06] px-5 py-5">
                <div className="flex gap-2.5">
                  <span className="shrink-0 font-mono text-sm font-bold text-[#7ed957]">EQ&gt;</span>
                  <p className="type-line text-[15px] leading-relaxed text-neutral-100">
                    Tag Northside&apos;s September-offer leads, book Lux&apos;s new microneedling
                    lead for a consult, move Apex&apos;s Johnson deal to follow-up, and give Harbor
                    a task to call back yesterday&apos;s missed calls.
                  </p>
                </div>
              </div>

              {/* the fan-out — one leg per client, each docking along a rail */}
              <div className="space-y-2 px-5 py-4">
                <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                  <span>4 clients · 4 steps · in order</span>
                  <span className="text-[#7ed957]">Cost shown first</span>
                </div>

                {LEGS.map((l, i) => (
                  <div key={l.client} className="relative flex items-center gap-2">
                    {/*
                      The light-rail. It is inside the row's own reserved box
                      and only ever changes opacity, so it cannot move the row
                      it points at.
                    */}
                    <span
                      aria-hidden="true"
                      className="dock-rail dock-rail--leg h-px w-3 shrink-0 bg-gradient-to-r from-transparent to-[#7ed957]"
                      style={{ ['--dock-delay' as string]: `${0.5 + i * 0.2}s` }}
                    />
                    <div
                      className="dock dock--leg relative min-w-0 flex-1 rounded-xl border border-white/[0.09] bg-black px-3.5 py-3"
                      style={{
                        ['--dock-x' as string]: '14px',
                        ['--dock-y' as string]: '0px',
                        ['--dock-delay' as string]: `${0.55 + i * 0.2}s`,
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${l.tone}`} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-semibold text-neutral-100">{l.client}</div>
                          <div className="truncate text-[12px] text-neutral-400">{l.action}</div>
                        </div>
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#7ed957]" aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* the promise the whole product rests on */}
              <div className="flex items-start gap-2 border-t border-white/[0.06] bg-white/[0.03] px-5 py-3.5">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7ed957]" aria-hidden="true" />
                <p className="text-[11.5px] leading-relaxed text-neutral-400">
                  A plan, not an action. Nothing touches a client account until you approve it — and a
                  step that fails is never billed.
                </p>
              </div>
            </div>

            {/* ── Beat 2: the stack accretes onto the same ring ── */}
            <div className="mt-4 rounded-[22px] border border-white/[0.09] bg-[#0c0d0c] px-4 py-3.5">
              <p className="flex items-center gap-2.5 text-[12.5px] leading-relaxed text-neutral-400">
                <InfinityIcon className="h-4 w-4 shrink-0 text-[#7ed957]" aria-hidden="true" />
                <span>
                  <span className="font-semibold text-neutral-100">One account, the whole stack.</span>{' '}
                  Sign in once. Every tool already knows you.
                </span>
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {STACK.map((s, i) => (
                  <Link
                    key={s.name}
                    href={s.href}
                    data-cro9-label={`hero_stack_${s.name.toLowerCase()}`}
                    className="dock dock--stack relative min-w-0 rounded-lg border border-white/[0.09] bg-black px-3 py-2.5 transition-colors hover:border-[#7ed957]/50"
                    style={{
                      // Modules ride in from alternating sides — the film's
                      // rails, and on mobile this is the 9:16 vertical spine
                      // reading top-down (guardrail 5).
                      ['--dock-x' as string]: i % 2 === 0 ? '-12px' : '12px',
                      ['--dock-y' as string]: '6px',
                      ['--dock-delay' as string]: `${0.35 + i * 0.2}s`,
                    }}
                  >
                    <span className="block truncate text-[12.5px] font-semibold text-neutral-100">{s.name}</span>
                    <span className="block text-[11px] leading-snug text-neutral-400">{s.what}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        <HeroMotion />
      </section>

      {/*
        Beat 3 — hand-off to light. From here down the page is what it is.
        Utilities rather than .hero-handoff (globals.css), because that band
        starts at the old #0d1117 and would draw a seam under the black hero.
        A static gradient: correct at first paint, nothing animates.
      */}
      <div className="h-[120px] bg-gradient-to-b from-black via-black/55 to-white" aria-hidden="true" />
    </>
  )
}
