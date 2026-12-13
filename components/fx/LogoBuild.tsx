import { cn } from '@/lib/utils'

/**
 * The 0nCore mark — 3x3 tiles, top-left three white, the other six neon —
 * building itself: the tiles pop in along a snake path, a wire draws through
 * them and lights each one as it arrives, a short glow, then the finished mark
 * holds. 6 s clock.
 *
 * Ported from 0n3/web/src/Building.jsx (BuildingBoard) and its CSS in
 * 0n3/web/src/styles.css 741-780: same 100x100 box, 26 px tiles, 11 px gaps,
 * rx 6, snake order, 296-unit wire. Re-coloured for black (the three dark tiles
 * become white, matching public/fx/cubes.webp) and re-timed so the first frame
 * is the finished mark.
 *
 * STATIC AND VISIBLE BY DEFAULT. The fill attributes below ARE the finished
 * logo; the keyframes live in app/globals.css and only run under html.fx-armed
 * (added by FxArm when the visitor allows motion). No JS, no <style> tag per
 * instance, no hydration needed. Reduced motion: never animates.
 */
export type LogoBuildProps = {
  /** Rendered width and height in px. Default 96. */
  size?: number
  /** false: always the still mark (use in the footer, nav, small places). Default true. */
  animate?: boolean
  /** true (default): rebuild every 6 s. false: build once, then hold the finished mark. */
  loop?: boolean
  /** Accessible name. Default '0nCore'. Ignored when decorative. */
  label?: string
  /** Hide from assistive tech when a visible name sits beside it. */
  decorative?: boolean
  className?: string
}

const POS = [0, 37, 74]
// Snake order through the grid: row 0 left->right, row 1 right->left, row 2 left->right.
const SNAKE: ReadonlyArray<readonly [number, number]> = [
  [0, 0], [0, 1], [0, 2], [1, 2], [1, 1], [1, 0], [2, 0], [2, 1], [2, 2],
]
// The wire follows the tile centres (13, 50, 87) along the same snake.
const WIRE = 'M13 13H87V50H13V87H87'
const finish = (r: number, c: number) => (r + c <= 1 ? '#ffffff' : '#7ed957')

export function LogoBuild({
  size = 96,
  animate = true,
  loop = true,
  label = '0nCore',
  decorative = false,
  className,
}: LogoBuildProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={cn('fx-lb', animate && 'fx-lb-on', animate && !loop && 'fx-lb-once', className)}
      {...(decorative
        ? { 'aria-hidden': true, focusable: false }
        : { role: 'img', 'aria-label': label })}
    >
      <path className="fx-lb-w" d={WIRE} />
      {SNAKE.map(([r, c], k) => (
        <rect
          key={k}
          className={`fx-lb-t fx-lb-${k}`}
          x={POS[c]}
          y={POS[r]}
          width="26"
          height="26"
          rx="6"
          fill={finish(r, c)}
        />
      ))}
    </svg>
  )
}

export default LogoBuild
