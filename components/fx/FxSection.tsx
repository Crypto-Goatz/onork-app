import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * A full-bleed black band with the 1360 px content column inside it.
 *
 * Carries the .fx scope class itself, so a section works even on a page whose
 * <main> is not yet .fx (the tokens, black surface and Inter come with it).
 * Backgrounds are all static — never add an animated background to a band.
 */
export type FxSectionProps = {
  children: ReactNode
  id?: string
  /** 'black' (default) #000 · 'alt' #070807 · 'grid' 56 px grid + green bloom at the top · 'depth' grey radial. */
  tone?: 'black' | 'alt' | 'grid' | 'depth'
  /** Block padding: 'normal' 72-128 px (default), 'tight' 48-80 px, 'none'. */
  padding?: 'normal' | 'tight' | 'none'
  /** Hairline under the band (default true). */
  border?: boolean
  /** Wrap children in the 1360 px column (default true). False for full-bleed content such as an art split. */
  wrap?: boolean
  as?: 'section' | 'div' | 'header' | 'footer' | 'aside'
  /** id of the heading that names this section (aria-labelledby). */
  labelledBy?: string
  className?: string
  /** Extra classes on the inner column. */
  wrapClassName?: string
}

const TONE = {
  black: 'fx-black',
  alt: 'fx-alt',
  grid: 'fx-grid',
  depth: 'fx-depth',
} as const

export function FxSection({
  children,
  id,
  tone = 'black',
  padding = 'normal',
  border = true,
  wrap = true,
  as: Tag = 'section',
  labelledBy,
  className,
  wrapClassName,
}: FxSectionProps) {
  return (
    <Tag
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        'fx fx-sec',
        TONE[tone],
        padding === 'tight' && 'fx-sec-tight',
        padding === 'none' && 'fx-sec-bare',
        !border && 'fx-sec-flush',
        className,
      )}
    >
      {wrap ? <div className={cn('fx-wrap', wrapClassName)}>{children}</div> : children}
    </Tag>
  )
}

export default FxSection
