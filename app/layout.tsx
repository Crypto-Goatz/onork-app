/**
 * Counts come from `lib/catalog-count.json`, re-derived on EVERY build by
 * scripts/gen-catalog-count.mjs and rounded down. They were hardcoded here as
 * "1,589+ Tools, 102 Services" in the title and "109 services" in the
 * description one line below — two different wrong numbers in one file, on the
 * page that feeds every OpenGraph card.
 *
 * The footer has been deriving this correctly all along; only this file
 * bypassed it. One source, not two.
 */
import Script from 'next/script'
import CATALOG from "@/lib/catalog-count.json";

/**
 * Same guard the footer uses: if gen-catalog-count.mjs could not read the
 * catalog it writes ok:false, and then the claim comes OFF rather than going
 * out stale or as "undefined+ Capabilities". A metadata string is the one place
 * a broken claim is hardest to notice — it renders into OpenGraph cards, not
 * onto a page anyone looks at.
 */
const CAP = CATALOG.ok
  ? `${CATALOG.capabilitiesDisplay.toLocaleString("en-US")}+ capabilities across ${CATALOG.servicesDisplay} services`
  : "";
const CAP_TITLE = CATALOG.ok
  ? ` | ${CATALOG.capabilitiesDisplay.toLocaleString("en-US")}+ Capabilities, ${CATALOG.servicesDisplay} Services`
  : "";
const capSentence = (lead: string) => (CAP ? `${lead} with ${CAP}.` : `${lead}.`);
import { cookies, headers } from 'next/headers';
import type { Metadata } from "next";
import "./globals.css";
import "./jampack.css";
import { Barlow_Condensed, Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { cn } from "@/lib/utils";
import { Providers } from "@/components/providers";
import { PublicNavWrapper } from "@/components/public-nav-wrapper";
import { GroqBanner } from "@/components/GroqBanner";
import { FxArm } from "@/components/fx/FxArm";
import SiteBreadcrumbJsonLd from "@/components/seo/SiteBreadcrumbJsonLd";
import { trackerBootScript } from "@/lib/analytics/boot-script";
import { GA4_MEASUREMENT_ID } from "@/lib/analytics/config";

// Per docs/0n-design-system.md §2 — Inter as font-sans, JetBrains Mono as font-mono.
const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });
// Space Grotesk is the marketplace dashboard's UI face, per the 6-tile spec.
// Scoped by variable rather than applied to body, so the rest of the site keeps
// Inter and nothing else repaints.
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk", display: "swap" });
// Barlow Condensed is the marketing surface's section-headline face (the 0n3
// look, .fx-h in globals.css). A STATIC family, so the weight list is required —
// leaving it out is the Turbopack build break the rocketopp.com port hit with a
// variable font. Only 700/800 are used. Exposed as --font-barlow, never applied
// to body: --font-display is already Inter and the dashboard must not change.
const barlow = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-barlow", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://www.0ncore.com"),
  title: {
    default: `0nCore — AI That Runs Your Business${CAP_TITLE}`,
    template: "%s · 0nCore",
  },
  description: `${capSentence("The AI-powered CRM")} Automations, voice AI, course generator, website builder, SaaS factory — all from one dashboard, with AI-built client apps on Enterprise. Built on 0nMCP. Live now.`,
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/favicon.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    title: "0nCore — One Brain. Every Service. Zero Limits.",
    // "Free tier." was removed from this and the twitter description on
    // 2026-12-12: beside "AI-powered CRM" it read as a free CRM, which the
    // owner's "free app, paid CRM" ruling and the CRM reseller terms forbid.
    // The offer wording lives in lib/offer.ts.
    description: `${capSentence("AI-powered CRM")} Automations builder, voice AI, course generator, app/site builder, SaaS factory, agentic generator. Live now.`,
    url: "https://www.0ncore.com",
    siteName: "0nCore",
    type: "website",
    images: [{
      url: "/og-image.png",
      width: 1200,
      height: 630,
      alt: "0nCore — AI That Runs Your Business",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "0nCore — One Brain. Every Service. Zero Limits.",
    description: `${capSentence("AI-powered CRM")} Live now.`,
    images: ["/og-image.png"],
  },
  keywords: ["AI CRM", "AI automation", "MCP server", "0nMCP", "voice AI", "course generator", "CRM marketplace", "business automation", "AI assistant", "workflow builder", "agentic AI"],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // app.0ncore.com is the product surface; everything else is the marketing site.
  const isAppHost = (await headers()).get('host') === 'app.0ncore.com'

  // Which side the agency rail sits on. RIGHT by default: the reading order of
  // this product is command first, result second, so the thing you type into
  // deserves the left edge and the natural start of the line.
  //
  // Read on the SERVER so the page renders on the chosen side immediately —
  // client-side would paint one edge and snap to the other, every navigation.
  const sidebarSide = (await cookies()).get('oc_sidebar_side')?.value === 'left' ? 'left' : 'right'

  // The launch banner ("0nCore is live. v4.10 ships …") was removed 2026-12-12:
  // launch-era copy, a "Start free" button that predates the free-app/paid-CRM
  // offer, and the only thing on the marketing site that ever shifted layout.
  // Sign-up wording now comes from lib/offer.ts; nothing replaces the strip.

  return (
    // suppressHydrationWarning: inline pre-paint scripts add classes to <html>
    // before React hydrates (fx-armed from FxArm below, hero-armed and the beat
    // classes from the home hero). This silences the attribute mismatch for the
    // <html> element ONLY — children are still checked.
    <html
      lang="en"
      data-sidebar-side={sidebarSide}
      className={cn("dark font-sans", inter.variable, mono.variable, barlow.variable)}
      suppressHydrationWarning
    >
      <head>
        {/* PWA */}
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#7ed957" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="0nCore" />
        <link rel="apple-touch-icon" href="/favicon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        {/* Fonts loaded via next/font (Inter, JetBrains Mono, Barlow Condensed) — no stylesheet needed */}
        {/* Arms the marketing motion layer before first paint (adds html.fx-armed
            unless the visitor prefers reduced motion). Marketing host only; the
            class persists across client-side navigation. See components/fx/FxArm.tsx. */}
        {!isAppHost && <FxArm />}
        <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA4_MEASUREMENT_ID}`} />
        <script dangerouslySetInnerHTML={{ __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA4_MEASUREMENT_ID}');` }} />
        <script dangerouslySetInnerHTML={{ __html: `document.documentElement.setAttribute('data-theme','dark')` }} />
        <script src="https://api.rocketclients.com/js/external-tracking.js" data-tracking-id="tk_f9c5376df66c45e69941dd3f3bbe22a2" async />
        {/* Quora Conversion Pixel */}
        <script dangerouslySetInnerHTML={{ __html: `!function(q,e,v,n,t,s){if(q.qp)return;n=q.qp=function(){n.qp?n.qp.apply(n,arguments):n.queue.push(arguments)};n.queue=[];t=document.createElement(e);t.async=!0;t.src=v;s=document.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,'script','https://a.quora.com/qevents.js');qp('init','ec66803919f947b8368908ed792c882b');qp('track','ViewContent');` }} />
        {/*
          ONE MARKETING TRACKER: the cro9.com product tracker (2026-12-12).

          Three home-grown trackers used to load here — rocketpost.co/cro9.js,
          /api/dr/script/dr_0ncore_com_4wdui5.js and /api/cro9/script/0ncore.js —
          and for the same 28 days they counted 272, 774 and 699 sessions
          against GA4's 295. None filtered crawlers (58% and 71% of two of them
          were declared bots), the embed had no visitor id, and all three ran on
          app.0ncore.com and Vercel previews too. They are gone; GA4 above stays
          as the independent check.

          The boot script (lib/analytics/boot-script.ts) loads
          https://www.cro9.com/cro9-tracker.js for site row fafb9882… only on
          www.0ncore.com / 0ncore.com and never on signed-in pages, writes the
          first-party touch cookie that attributes sign-ups, and forwards the
          hero's window.cro9() beat markers to the tracker. Not rendered at all
          on the app host.
        */}
        {!isAppHost && <script dangerouslySetInnerHTML={{ __html: trackerBootScript() }} />}
      </head>
      <body className="antialiased min-h-screen">
        <Providers isAppHost={isAppHost}>
        {/*
          THE APP HOST GETS NO MARKETING CHROME AT ALL.
          app.0ncore.com is the product; www.0ncore.com is the site. Banners, the
          public nav and the floating voice button belong to the site.

          DECIDED BY HOST, NOT BY PATH. PublicNavWrapper excludes by pathname,
          but middleware REWRITES every app-host path into /crm — and
          usePathname() reports the pre-rewrite URL, so /clients and / never
          matched an exclusion and the marketing header rendered straight over
          the dashboard. Reading the host here is both correct and server-side,
          so nothing flashes in before being hidden.
        */}
        {!isAppHost && (
          <>
            {/* BreadcrumbList for every marketing page — site only, since the
                app host has no public URLs worth a breadcrumb. */}
            <SiteBreadcrumbJsonLd />
            <GroqBanner />
            <PublicNavWrapper />
          </>
        )}
        {children}
        {/* The 0n help chat (0n3.app/chat.js, 2026-12-15): answered by the 0nCore CRM house AI from the help center. Replaces the CRM voice-widget bubble, which opened an empty panel. */}
        {!isAppHost && <Script src="https://0n3.app/chat.js" strategy="lazyOnload" />}
        </Providers>
      </body>
    </html>
  );
}
