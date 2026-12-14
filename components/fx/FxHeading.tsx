import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Two-line headline.
 *
 * variant 'display' (default) — the 0n3 section head: Barlow Condensed 800,
 *   uppercase, line 1 white, line 2 lime (#8cf04f) with a soft green glow.
 * variant 'hero' — the page H1: Inter 800, line 1 white, line 2 in the
 *   green-to-teal gradient. Gradient text is allowed on this line ONLY.
 *
 * Uppercase is CSS (text-transform), so the HTML keeps sentence case for
 * crawlers and screen readers — write lines in sentence case. Wrap a product
 * name in <span className="fx-brand"> to keep its own casing (0nCore, 0n3).
 * A space is rendered between the lines so the text never reads as one
 * glued word to anything that ignores CSS.
 */
export type FxHeadingProps = {
  line1: ReactNode
  line2?: ReactNode
  /** Default: 'h1' for variant 'hero', 'h2' otherwise. */
  as?: 'h1' | 'h2' | 'h3' | 'p'
  variant?: 'display' | 'hero'
  /** Display variant only: 'sm' 30-48 px, 'md' 44-92 px (default), 'xl' 52-124 px. */
  size?: 'sm' | 'md' | 'xl'
  id?: string
  className?: string
}

export function FxHeading({
  line1,
  line2,
  as,
  variant = 'display',
  size = 'md',
  id,
  className,
}: FxHeadingProps) {
  const hero = variant === 'hero'
  const Tag = as ?? (hero ? 'h1' : 'h2')
  return (
    <Tag
      id={id}
      className={cn(
        hero ? 'fx-h1' : 'fx-h',
        !hero && size === 'sm' && 'fx-h-sm',
        !hero && size === 'xl' && 'fx-h-xl',
        className,
      )}
    >
      <span>{line1}</span>
      {line2 ? (
        <>
          {' '}
          <span className={hero ? 'fx-grad' : 'fx-h-g'}>{line2}</span>
        </>
      ) : null}
    </Tag>
  )
}

export default FxHeading
