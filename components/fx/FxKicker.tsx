import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * The mono, uppercase, letter-spaced label above a section head, led by a short
 * glowing neon rule. Uppercase comes from CSS, so write it in sentence case.
 */
export type FxKickerProps = {
  children: ReactNode
  /** Default 'p'. Use 'span' inside inline content. */
  as?: 'p' | 'span' | 'div'
  id?: string
  className?: string
}

export function FxKicker({ children, as: Tag = 'p', id, className }: FxKickerProps) {
  return (
    <Tag id={id} className={cn('fx-kicker', className)}>
      {children}
    </Tag>
  )
}

export default FxKicker
