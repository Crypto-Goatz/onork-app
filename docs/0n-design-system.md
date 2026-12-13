# 0n Design System — Authoritative Directive

> **Scope:** every page, component, and surface in `onork-app` and any 0n family
> site that depends on this repo's design language.
> **Stack:** Next.js 16 App Router · Tailwind CSS · shadcn/ui · Lucide React.
> **Mood:** premium developer tool — Linear / Vercel dashboard / Raycast.
> **Mode:** dark only, always. No light mode. No theme toggle.
>
> **Two surfaces (2026-12-12).** §1–§16 govern the **signed-in dashboard**
> (`/dashboard`, `/console`, `/crm`, `/welcome`, app.0ncore.com …). The **public
> marketing surface** of 0ncore.com follows **§17 Marketing surface (0n3 look)**:
> black `#000`, neon `#7ed957`, Barlow Condensed uppercase section heads, pill
> buttons with a green glow. Where §17 and §1–§16 disagree on a marketing page,
> §17 wins; on the dashboard, §1–§16 win. The §15 bans apply to the dashboard
> only, except the ones §17 repeats.

This file is the source of truth. The hard rules in `CLAUDE.md` ("Design system
is fixed: bg `#0d1117`, accent `#6EE05A`, Lucide only, no inline styles, no CSS
layering on shadcn") are operationalized here. If a literal in code contradicts
this doc, this doc wins.

---

## 1. Color System

### Background layers (page → elevated → hover)

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| Page | `#0d1117` | `bg-[#0d1117]` | Root `<body>` background |
| Surface / card | `#161b22` | `bg-[#161b22]` | Cards, panels, sidebars |
| Elevated | `#1c2128` | `bg-[#1c2128]` | Modals, dropdowns, popovers |
| Hover | `#21262d` | `bg-[#21262d]` | Interactive hover state |

### Borders

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| Default | `#30363d` | `border-[#30363d]` | All cards, inputs, dividers |
| Hover | `#484f58` | `border-[#484f58]` | Hovered card or input |
| Focus ring | `#6EE05A` @ 20% | `border-[#6EE05A]/20` | Focused input ring |

### Brand + accent

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| Primary | `#6EE05A` | `bg-[#6EE05A]` `text-[#6EE05A]` | Primary CTAs, links, active states, badges |
| Primary hover | `#5bc74a` | `hover:bg-[#5bc74a]` | Primary button hover |
| Accent blue | `#58a6ff` | `text-[#58a6ff]` | Secondary actions, info states, hyperlinks in body copy |

### Text

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| Primary | `#e6edf3` | `text-[#e6edf3]` | Headlines, body emphasis |
| Secondary | `#c9d1d9` | `text-[#c9d1d9]` | Default body copy |
| Muted | `#8b949e` | `text-[#8b949e]` | Captions, meta, helper text |

### Status

| Token | Hex | Tailwind | Use |
|---|---|---|---|
| Danger | `#f87171` | `text-[#f87171]` `bg-[#f87171]/10` | Errors, destructive actions |
| Warning | `#fbbf24` | `text-[#fbbf24]` `bg-[#fbbf24]/10` | In-progress, attention |
| Success | `#6EE05A` | `text-[#6EE05A]` `bg-[#6EE05A]/10` | Installed, complete, healthy |

### Gradients

Subtle glows only — never on text, never as a primary surface.

```html
<div class="bg-gradient-to-b from-[#6EE05A]/10 to-transparent">
```

---

## 2. Typography

### Font stack

- **Primary:** Inter (variable) — load via `next/font` as `font-sans`.
- **Mono:** JetBrains Mono — load via `next/font` as `font-mono`.

```ts
// app/layout.tsx
import { Inter, JetBrains_Mono } from "next/font/google";
const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono  = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });
```

### Scale

| Role | Tailwind | Notes |
|---|---|---|
| Page title | `text-3xl font-semibold tracking-tight text-[#e6edf3]` | One per page |
| Section title | `text-xl font-semibold text-[#e6edf3]` | Above any group of cards |
| Card title | `text-base font-medium text-[#e6edf3]` | Inside cards |
| Body | `text-sm text-[#c9d1d9] leading-relaxed` | Default paragraph |
| Caption / meta | `text-xs text-[#8b949e]` | Timestamps, hints |
| Code (inline) | `font-mono text-sm bg-[#161b22] px-1.5 py-0.5 rounded text-[#e6edf3]` | `<code>` |

No uppercase. No letter-spacing tricks except `tracking-tight` on the page
title. Never apply gradients to text.

---

## 3. Spacing System

| Context | Tailwind |
|---|---|
| Page padding (desktop) | `px-6 py-8` |
| Page padding (mobile) | `px-4 py-6` |
| Section gaps | `space-y-8` |
| Card grid gap | `gap-4` |
| Card padding | `p-5` |
| Inner element spacing | `space-y-3` |
| Form field stack | `space-y-4` |
| Button group inline | `gap-2` |

Page max width: `max-w-7xl mx-auto`.

---

## 4. Card — the primary UI unit

The card is the workhorse. Every grouped piece of content is a card.

```html
<div class="bg-[#161b22] border border-[#30363d] rounded-xl p-5
            hover:border-[#484f58] hover:bg-[#1c2128]
            hover:translate-y-[-1px] hover:shadow-lg hover:shadow-black/20
            transition-all duration-200">
  ...
</div>
```

### Card states

| State | Classes |
|---|---|
| Default | `bg-[#161b22] border border-[#30363d] rounded-xl p-5` |
| Hover | `hover:border-[#484f58] hover:bg-[#1c2128] hover:translate-y-[-1px] hover:shadow-lg hover:shadow-black/20` |
| Active / selected | `border-[#6EE05A]/40 bg-[#6EE05A]/5` |
| Disabled | `opacity-50 pointer-events-none` |

### Card status dot (top-right)

```html
<span class="absolute top-3 right-3 w-2 h-2 rounded-full bg-[#6EE05A]"></span>
```

| Color | Meaning |
|---|---|
| `bg-[#6EE05A]` | Installed / live / healthy |
| `bg-[#fbbf24]` | In progress / pending |
| `bg-[#8b949e]` | Not started / inactive |
| `bg-[#f87171]` | Error / broken |

`rounded-xl` is the maximum corner radius for cards. Never use `rounded-full`
on a card.

---

## 5. Buttons

All buttons share: `text-sm font-medium`, no uppercase, `transition-all duration-150`,
`active:scale-[0.98]`.

### Primary

```html
<button class="bg-[#6EE05A] text-[#0d1117] font-medium rounded-lg px-4 py-2
               hover:bg-[#5bc74a] transition-all duration-150 active:scale-[0.98]">
  Save changes
</button>
```

### Secondary

```html
<button class="bg-[#21262d] text-[#c9d1d9] border border-[#30363d] rounded-lg px-4 py-2
               hover:bg-[#30363d] hover:text-[#e6edf3] transition-all duration-150 active:scale-[0.98]">
  Cancel
</button>
```

### Ghost

```html
<button class="text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#21262d]
               rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-150">
  Skip
</button>
```

### Danger

```html
<button class="bg-[#f87171]/10 text-[#f87171] border border-[#f87171]/20
               hover:bg-[#f87171]/20 rounded-lg px-4 py-2 text-sm font-medium
               transition-all duration-150 active:scale-[0.98]">
  Delete forever
</button>
```

### Disabled (any variant)

Add `disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100`
to the `<button>` element.

### Icon-only button

`p-2` instead of `px-4 py-2`. Icon at `w-4 h-4`. Always include `aria-label`.

---

## 6. Badges / Pills

```html
<span class="inline-flex items-center bg-[#6EE05A]/10 text-[#6EE05A]
             text-xs font-medium px-2.5 py-0.5 rounded-full">
  CRM
</span>
```

| Variant | Tailwind |
|---|---|
| Category (default) | `bg-[#6EE05A]/10 text-[#6EE05A]` |
| Coming soon | `bg-[#fbbf24]/10 text-[#fbbf24]` |
| Installed | `bg-[#6EE05A]/10 text-[#6EE05A]` |
| Error | `bg-[#f87171]/10 text-[#f87171]` |
| Info | `bg-[#58a6ff]/10 text-[#58a6ff]` |

### NEW badge (compact)

```html
<span class="bg-[#6EE05A] text-[#0d1117] text-[10px] font-bold px-1.5 py-0.5 rounded">
  NEW
</span>
```

---

## 7. Inputs / Forms

### Text input

```html
<input class="bg-[#0d1117] border border-[#30363d] rounded-lg px-3 py-2
              text-sm text-[#e6edf3] placeholder:text-[#484f58]
              focus:border-[#6EE05A] focus:ring-1 focus:ring-[#6EE05A]/20
              focus:outline-none transition-colors duration-150" />
```

### Search input (with Lucide icon)

```tsx
import { Search } from "lucide-react";

<div className="relative">
  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b949e]" />
  <input
    className="bg-[#0d1117] border border-[#30363d] rounded-lg pl-9 pr-3 py-2 w-full
               text-sm text-[#e6edf3] placeholder:text-[#484f58]
               focus:border-[#6EE05A] focus:ring-1 focus:ring-[#6EE05A]/20 focus:outline-none"
    placeholder="Search…"
  />
</div>
```

### Textarea / select

Same color tokens as input; `rounded-lg`, `text-sm`, identical focus ring.

### Form labels

```html
<label class="text-xs font-medium text-[#8b949e] mb-1.5 block">Label</label>
```

### Validation messages

- Helper: `text-xs text-[#8b949e] mt-1.5`
- Error: `text-xs text-[#f87171] mt-1.5`

---

## 8. Animation / Motion

| Surface | Spec |
|---|---|
| Page transition | Fade-in + 4px upward translate, 200ms `ease-out` |
| Card hover | `translate-y-[-1px]` + shadow, 150ms `ease` |
| Button press | `active:scale-[0.98]` |
| Loading skeleton | `animate-pulse` on `bg-[#161b22]` blocks |
| Progress bar | Width transition `ease-in-out`, 400ms |
| Toast | Slide-in from top-right, auto-dismiss 4s |

Page transition (Tailwind utility):

```css
@keyframes fade-up {
  from { opacity: 0; transform: translateY(4px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-fade-up { animation: fade-up 200ms ease-out both; }
```

Respect `prefers-reduced-motion`:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
```

---

## 9. Layout Patterns

### Page shell

```tsx
<div className="min-h-screen bg-[#0d1117] text-[#c9d1d9] font-sans">
  <Header />            {/* h-14, sticky */}
  <div className="flex">
    <Sidebar />         {/* w-64, hidden md:block */}
    <main className="flex-1 max-w-7xl mx-auto px-6 py-8 space-y-8">
      {children}
    </main>
  </div>
</div>
```

### Header

- `h-14` height
- `bg-[#0d1117]/80 backdrop-blur border-b border-[#30363d]`
- `sticky top-0 z-40`

### Sidebar

- `w-64`
- `bg-[#161b22] border-r border-[#30363d]`
- Items: `text-sm text-[#8b949e] hover:text-[#e6edf3] hover:bg-[#21262d] rounded-lg px-3 py-2`
- Active item: `bg-[#6EE05A]/10 text-[#6EE05A]`

### Filter / utility bar

```html
<div class="sticky top-14 z-30 bg-[#0d1117]/80 backdrop-blur
            border-b border-[#30363d] px-6 py-3 flex items-center gap-3">
  ...
</div>
```

### Card grid (responsive)

```html
<div class="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
  ...
</div>
```

---

## 10. Icons — Lucide React only

- **No emoji as icons. Ever.** (Critical Rule #5.) Decorative emoji inside body
  copy is allowed, but a function/state/CTA icon is always Lucide.
- Import per-icon, never the whole library:

  ```tsx
  import { ArrowRight, Check, Search, Loader2 } from "lucide-react";
  ```

| Context | Size | Default color |
|---|---|---|
| Inline (next to text) | `w-4 h-4` | `text-[#8b949e]` |
| Card / menu item | `w-5 h-5` | `text-[#8b949e]` |
| Feature illustration | `w-8 h-8` | `text-[#6EE05A]` |

Active or primary context: switch color to `text-[#6EE05A]`. Don't mix
Heroicons, Tabler, custom SVG, or emoji into the same surface as Lucide.

---

## 11. shadcn/ui — theme override

shadcn writes to CSS variables. Map the 0n palette at `:root` so every shadcn
component (Button, Card, Dialog, Popover, DropdownMenu, Toast, Tabs, etc.)
inherits the dark theme automatically. **Do not override per-component;
override the variables once.**

### `app/globals.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 220 13% 7%;          /* #0d1117 */
    --foreground: 213 31% 91%;         /* #e6edf3 */

    --card: 215 21% 11%;               /* #161b22 */
    --card-foreground: 213 31% 91%;

    --popover: 213 19% 14%;            /* #1c2128 */
    --popover-foreground: 213 31% 91%;

    --primary: 113 67% 62%;            /* #6EE05A */
    --primary-foreground: 220 13% 7%;  /* #0d1117 */

    --secondary: 215 14% 16%;          /* #21262d */
    --secondary-foreground: 210 17% 82%; /* #c9d1d9 */

    --muted: 215 21% 11%;
    --muted-foreground: 215 8% 58%;    /* #8b949e */

    --accent: 215 14% 16%;
    --accent-foreground: 213 31% 91%;

    --destructive: 0 91% 71%;          /* #f87171 */
    --destructive-foreground: 220 13% 7%;

    --border: 215 14% 21%;             /* #30363d */
    --input: 215 14% 21%;
    --ring: 113 67% 62%;               /* #6EE05A */

    --radius: 0.75rem;                 /* rounded-xl default */
  }
}

@layer base {
  * { @apply border-border; }
  body {
    @apply bg-[#0d1117] text-[#c9d1d9] font-sans antialiased;
    font-feature-settings: "cv11", "ss01", "ss03";
  }
}
```

### `tailwind.config.ts` (excerpt)

```ts
export default {
  darkMode: ["class"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        // ...rest of shadcn map
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
    },
  },
};
```

### Working with shadcn components

- Generate components with the CLI as normal (`npx shadcn@latest add button`).
- **Do not edit the generated component to hardcode colors.** It already reads
  from the CSS variables above.
- If a shadcn variant looks off, fix it by adjusting the variable mapping —
  not by layering custom classes on every call site.

---

## 12. Skeletons / loading states

```html
<div class="space-y-3">
  <div class="h-4 w-1/3 bg-[#161b22] rounded animate-pulse"></div>
  <div class="h-24 w-full bg-[#161b22] rounded-xl animate-pulse"></div>
</div>
```

Use a card-shaped skeleton in the same dimensions as the card it replaces.
Never show a spinner where a skeleton would be more honest about layout.

---

## 13. Toast / notification

- Library: `sonner` (already a dependency).
- Position: top-right.
- Duration: 4 seconds.
- Variants map to status colors:
  - Success → `bg-[#6EE05A]/10 text-[#6EE05A] border-[#6EE05A]/20`
  - Error → `bg-[#f87171]/10 text-[#f87171] border-[#f87171]/20`
  - Info → `bg-[#58a6ff]/10 text-[#58a6ff] border-[#58a6ff]/20`

---

## 14. Accessibility

- Body text on `#0d1117` is `#c9d1d9` → contrast ratio ~12:1 (AAA).
- Muted text `#8b949e` → ~5.5:1 (AA for large text only — never a long
  paragraph).
- Focus state is visible on every interactive element via the focus ring
  classes above. Don't strip the ring with `focus:ring-0`.
- Every icon-only button has `aria-label`.
- Form fields have `<label>` (visible) or `aria-label`.

---

## 15. Hard NO list

Anything in this section breaks the design system. Treat as a lint rule.

> **Scope: the signed-in dashboard.** On the public marketing surface (§17) the
> rules on colour (#000 / #7ed957), uppercase, glow, `rounded-full` pills, the
> gradient on the hero H1's second line and 22 px card radii are replaced by
> §17. Lucide-only, no emoji icons, and no mixing icon libraries still apply
> everywhere. §17 adds its own bans (no backdrop-filter, no full-screen
> canvas/WebGL, nothing large animating at rest).

- ❌ Emoji as a state, action, or navigation icon (Lucide only).
- ❌ Inline `style={{}}`. Tailwind utilities only.
- ❌ Light mode of any kind. No theme toggle.
- ❌ Gradients on text (`bg-clip-text text-transparent` is banned).
- ❌ `rounded-full` on cards. Maximum is `rounded-xl`.
  (Avatars, status dots, and pills are obviously exempt.)
- ❌ Shadows heavier than `shadow-lg`.
- ❌ Neon glow / drop-shadow halos. The only glow is the focus ring.
- ❌ CSS layered on top of shadcn components. Override variables instead.
- ❌ Hardcoded hex literals scattered through component files when a token
  exists. Use the tokens in this doc; if a new token is needed, add it here
  first.
- ❌ Mixing icon libraries. Pick Lucide, stay Lucide.

---

## 16. Adoption checklist (for any new page)

Before you ship a new page or surface:

- [ ] Page sits inside `max-w-7xl mx-auto px-6 py-8 space-y-8`.
- [ ] Background is `bg-[#0d1117]`; cards are `bg-[#161b22]`.
- [ ] Typography uses the scale in §2 — no ad-hoc font sizes.
- [ ] All icons imported from `lucide-react`.
- [ ] All shadcn components inherit theme via `:root` variables (no
  per-component color overrides).
- [ ] Buttons use one of the four variants in §5 — no new variants invented.
- [ ] Form fields match §7. Focus ring is intact.
- [ ] Loading states use skeletons in card shapes (§12).
- [ ] No `style={{}}` anywhere in the diff.
- [ ] No emoji icons in the diff.
- [ ] CRO9 embed mounted (Critical Rule #7 — see SXO-CRO9-Master-Playbook).
- [ ] Page copy reviewed against SXO standard (Critical Rule #8).

---

## 17. Marketing surface (0n3 look)

> Added 2026-12-12. Owner direction: give 0ncore.com's public pages the 0n3.app
> look — "at a fraction of its cost". Values are copied from 0n3.app's public
> black theme (`0n3/web/src/Front.jsx`, CSS ~lines 398–710) and its logo
> animation (`0n3/web/src/Building.jsx`, `0n3/web/src/styles.css` 741–780), not
> re-derived. The CSS is the `.fx` block at the end of `app/globals.css`; the
> components are `components/fx/*`.

### 17.1 Scope and how a page opts in

- Wrap the page in `<main className="fx">`, or build it from `<FxSection>`
  bands (each band carries `.fx` itself). Nothing in the block touches `:root`,
  `body` or an element selector, so the dashboard is unchanged.
- The `.fx` rules are **unlayered** (they must beat the unlayered
  `h1…h6 { font-family: var(--font-display) }`). Consequence: a Tailwind
  utility on the **same property** loses to an `fx-*` class. Use utilities for
  layout (margin, width, grid placement); take colour, type, radius and glow
  from the `fx-*` class.
- Inline `style={{}}` is still out, except to set a CSS custom property.

### 17.2 Tokens (`.fx`)

| Token | Value | Use |
|---|---|---|
| `--fx-bg` | `#000` | page and band background |
| `--fx-bg2` | `#070807` | alternate band (`tone="alt"`) |
| `--fx-card` | `#0c0d0c` | flat card; gradient cards run `#0f110f → #090a09` |
| `--fx-line` | `rgba(255,255,255,.09)` | every hairline and card border |
| `--fx-ink` | `#f5f5f5` | body text (headings `#fff`) |
| `--fx-muted` | `#a3a3a3` | lead, card body, notes |
| `--fx-neon` | `#7ed957` | the one green: buttons, kicker, icons, dots |
| `--fx-neon-hover` | `#94ea6c` | neon button hover |
| `--fx-lime` | `#8cf04f` | headline second line only (+ `text-shadow 0 0 40px rgba(126,217,87,.25)`) |
| `--fx-deep` | `#408b1f` | green text on a white card (`.fx-form`) |
| `--fx-ease` | `cubic-bezier(.16,1,.3,1)` | reveals |

Other fixed values: container 1360 px with `max(20px, safe-area)` side padding;
section padding `clamp(72px,10vw,128px)`; grid 56 px at `rgba(255,255,255,.04)`
with a green bloom at the top; radii — pills 999 px, cards 22 px, steps 18 px,
icon tiles 16 px, the white sign-up card 28 px.

**Green.** Marketing pages use `#7ed957` (the 0n3 brand file
`0n3/web/public/brand/0n-tokens.css` says 0nCore and 0n3 share it, and shipped
onork-app code already used it 1,358 times against 718 for `#6EE05A`). The
dashboard keeps `#6EE05A` / `#16a34a` until the owner rules on a single green.

### 17.3 Type

| Role | Face | Spec | Class |
|---|---|---|---|
| Section head | Barlow Condensed 800 (`--font-barlow`, next/font, static weights 700/800) | uppercase, line-height .92, `clamp(44px,6.4vw,92px)`; `sm` 30–48 px, `xl` 52–124 px; phones `clamp(40px,12vw,64px)` | `.fx-h`, second line `.fx-h-g` |
| Hero H1 | Inter 800 | `clamp(38px,6.2vw,76px)`, tracking −.04em, line-height 1; second line in the gradient `120deg #7ed957 10%, #c4f5a8 50%, #5fd3c8 90%` | `.fx-h1`, `.fx-grad` |
| Kicker | JetBrains Mono 600 12 px (0n3 uses Roboto Mono; same role, no extra font) | uppercase, tracking .2em, neon, led by a 26 px glowing rule | `.fx-kicker` |
| Lead | Inter | `clamp(17px,1.5vw,20px)`, line-height 1.6, `#a3a3a3`, max 640 px | `.fx-lead` |
| Eyebrow chip | mono 500 12.5 px | tinted green pill | `.fx-eyebrow` |

Uppercase is CSS only — write headings in sentence case. A product name inside
an uppercase head keeps its casing with `<span className="fx-brand">0nCore</span>`.
Gradient text is allowed on the hero H1's second line and nowhere else.

### 17.4 Components (`components/fx`, all server components)

| Component | Props |
|---|---|
| `FxSection` | `children`, `id?`, `tone?: 'black'\|'alt'\|'grid'\|'depth'` (default black), `padding?: 'normal'\|'tight'\|'none'`, `border?: boolean` (true), `wrap?: boolean` (true; false for full-bleed), `as?: 'section'\|'div'\|'header'\|'footer'\|'aside'`, `labelledBy?`, `className?`, `wrapClassName?` |
| `FxSectionHead` | `kicker?`, `line1`, `line2?`, `as?` (h2), `size?`, `headingId?`, `lead?`, `align?: 'left'\|'center'`, `className?`, `children?` |
| `FxKicker` | `children`, `as?: 'p'\|'span'\|'div'`, `id?`, `className?` |
| `FxHeading` | `line1`, `line2?`, `as?: 'h1'\|'h2'\|'h3'\|'p'`, `variant?: 'display'\|'hero'`, `size?: 'sm'\|'md'\|'xl'`, `id?`, `className?` |
| `FxPill` | `href`, `children`, `variant?: 'neon'\|'ghost'`, `size?: 'sm'\|'md'\|'lg'`, `arrow?`, `cro9Label?`, `prefetch?`, `className?`, plus any `<a>` attribute. Always a link (next/link inside, `<a>` for external/mailto/tel). |
| `FxCtaRow` | `secondary?` (true), `note?` (false), `size?: 'md'\|'lg'`, `align?`, `cro9Prefix?`, `className?`. Label, href and note come only from `lib/offer.ts`. |
| `FxCard` | `title?`, `titleAs?`, `icon?` (Lucide element), `children?`, `footer?`, `href?` (whole card a link — then no links inside), `as?: 'div'\|'article'\|'li'`, `reveal?`, `cro9Label?`, `id?`, `className?` |
| `FxSteps` | `steps: { title, body?, key? }[]`, `columns?: 'auto'\|1\|2\|3\|4`, `start?`, `titleAs?`, `reveal?`, `aria-label?`, `className?` |
| `LogoBuild` | `size?` (96), `animate?` (true), `loop?` (true), `label?` ('0nCore'), `decorative?`, `className?` |
| `FxArm` | none — already rendered in `<head>` by `app/layout.tsx` for the marketing host |

CSS-only helpers with no component: `.fx-lead`, `.fx-note`, `.fx-eyebrow`,
`.fx-ic`, `.fx-dot` (live dot), `.fx-split` / `.fx-split-art` / `.fx-split-copy`
(copy beside full-bleed art), `.fx-form` (white sign-up card on black),
`.fx-grid` / `.fx-depth` / `.fx-alt` backgrounds, `.fx-rv` (scroll reveal).

**Buttons never overflow.** Pills have a `min-height` (40 / 44 / 56 px), never
a fixed height; labels wrap with `text-wrap: balance` and
`overflow-wrap: anywhere`; under 640 px a `.fx-cta` row stacks full width.

### 17.5 Sign-up CTAs and the advertising terms

Every sign-up button reads its label and href from **`lib/offer.ts`**
(`SIGNUP_CTA` "Create your account" → `SIGNUP_HREF` `/signup`; the second
button is `SECONDARY_CTA` "See how it works" → `/ghl-agency-dashboard`). Use
`<FxCtaRow />`. Owner ruling 2026-12-12, "free app, paid CRM": the free sign-up
is the 0nCore app, its AI command layer, 0n3 and 0nTask, inside a CRM the
agency already has; the agency's own CRM account comes only with a paid plan
of $97/mo or more. Therefore on any marketing page:

- never "free CRM", "free forever", "$0", a CRM price under $97, a free CRM
  trial, or a lifetime deal that includes the CRM;
- the only CRM price sentence allowed beside a sign-up button is
  `CRM_PLAN_NOTE`, verbatim; any other price lives on `/pricing`;
- 0nCore is an app that works **inside** the agency's existing CRM account —
  no "alternative", "switch", "replace", "better than", no us-vs-them table,
  no vendor screenshots, logos, brand colours, and never "Powered by" the
  vendor. The vendor's name appears only on `/ghl-agency-dashboard`.

### 17.6 Motion rules (each one is a measured failure)

1. **No `backdrop-filter`, no full-screen canvas or WebGL.** The header's
   `backdrop-blur-xl` is gone (opaque `bg-black/95`). rocketopp.com froze at
   10.9 fps with 98 backdrop-filters and a hidden canvas; 0n3.app's three.js
   hero measured 1.6 fps on a software renderer.
2. **Nothing on a large area animates at rest.** The old home page animated
   the background of the whole `<main>` (`grid-anim`): 5.8 fps and ~99% main
   thread at rest, 60 fps with that one rule off (headless Chromium, software
   renderer, 2026-12-12). `.fx-grid` is static. Do not use `components/bg/*`,
   `animated-grid.tsx` or `animated-connectors.tsx` on these pages. Allowed
   loops are small: `LogoBuild` (9 rects), `.fx-dot`.
3. **Every loop is off under `prefers-reduced-motion`.** The `.fx` reduce block
   sets `animation-iteration-count: 1` and `animation: none` on every `.fx`
   loop. (The global block in `globals.css` only shortens durations to
   0.01 ms, which leaves an infinite loop spinning.)
4. **Copy is in the server HTML and visible without JavaScript; motion exists
   only under `html.fx-armed`.** `FxArm` adds that class from `<head>` before
   first paint, and only when the visitor allows motion. No JS, reduced
   motion, a crawler, a failed script → the finished page. Never start content
   hidden and reveal it with a script.

**Scroll reveal (`.fx-rv`)** is pure CSS: a scroll-driven animation
(`animation-timeline: view()`, range `entry 0% → entry 100%`) inside
`@supports`, under `html.fx-armed`. Where the browser lacks scroll-driven
animations the element is simply visible. It animates the `translate` property,
so a card's hover lift still works. Put it on **short elements only** (a card, a
step, a head) — the reveal completes when the element has fully entered the
screen, so a whole section would stay half-faded while being read. Nodes
injected later (e.g. by the CRO9 living-page engine) are fine: nothing has to
observe them.

Durations: hovers .15–.3 s; reveals follow scroll; `LogoBuild` 6 s (collapse,
tiles pop along the snake, wire draws and lights each tile, glow, hold the
finished mark). `LogoBuild` is static by default — the SVG's own fills are the
finished mark and frame 0% is that same mark, so arming never flashes an empty
box. `loop={false}` builds once and holds.

### 17.7 Art (`public/fx/`)

Copied unchanged from `0n3/web/public/brand/site/` (all webp, under 250 KB):

| File | Size | Shows |
|---|---|---|
| `desk.webp` | 1600×894, 57 KB | desk monitor with the 0NCORE logo and green "verified execution receipt" cards |
| `phone.webp` | 900×1536, 68 KB | 0NCORE-branded phone, black and neon (used in the footer) |
| `cubes.webp` | 1100×1271, 47 KB | the 3×3 mark in glass cubes (top-left three white, six neon) |
| `servers.webp` | 1600×894, 99 KB | server room with 0NCORE screens and a 0NCORE box; two AI-rendered people at the desk — art, not a team photo or a customer: never caption it as either |

Serve with `width`/`height` set (CLS 0) and `loading="lazy"` below the fold.
Plain `<img>` is fine: they are already small webp, and `next/image` would add
optimisation cost for no gain.

### 17.8 Checklist for a marketing page

- [ ] `<main className="fx">` or `FxSection` bands; no `#0d1117` / white grid shell.
- [ ] Section heads via `FxSectionHead` / `FxHeading` (sentence case in the source).
- [ ] Sign-up buttons via `FxCtaRow` (or `FxPill` fed from `lib/offer.ts`); no CRM price except `CRM_PLAN_NOTE`.
- [ ] No `backdrop-blur`, `backdrop-filter`, canvas, WebGL, or animated background.
- [ ] Every new loop is small, scoped under `html.fx-armed`, and listed in the reduced-motion block.
- [ ] `.fx-rv` only on short elements.
- [ ] Images have `width`/`height`; art is decorative (`alt=""`) unless it carries information.
- [ ] CRO9: pills carry `cro9Label` (snake_case) or `FxCtaRow cro9Prefix`.

---

This is a living doc. When the design language evolves, update this file in
the same commit as the implementation. If you add a new pattern, add it here
*before* using it twice.
