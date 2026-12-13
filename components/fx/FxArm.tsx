/**
 * Arms the marketing motion layer: adds `fx-armed` to <html> when — and only
 * when — the visitor's browser reports no reduced-motion preference.
 *
 * Every .fx animation (LogoBuild, the live dot, the CSS scroll reveal) is
 * scoped to html.fx-armed, so a visitor without it — no JavaScript, reduced
 * motion, a crawler, a failed script — gets the finished, fully visible page.
 * That inversion is the whole point: copy is never a property of a script
 * having run.
 *
 * ALREADY RENDERED ONCE, in <head>, by app/layout.tsx for the marketing host,
 * so it runs before first paint and the class survives client-side
 * navigation. Page builders do not need to add it; doing so is harmless (the
 * class add is idempotent).
 *
 * It only writes a class to <html> — never to a node React renders — so there
 * is no hydration mismatch to clean up (layout.tsx sets
 * suppressHydrationWarning on <html> for exactly this and the hero's class).
 */
const ARM = "try{var m=window.matchMedia;if(m&&m('(prefers-reduced-motion: no-preference)').matches&&!m('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('fx-armed')}}catch(e){}"

export function FxArm() {
  return <script id="fx-arm" dangerouslySetInnerHTML={{ __html: ARM }} />
}

export default FxArm
