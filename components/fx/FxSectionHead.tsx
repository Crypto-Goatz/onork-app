import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { FxKicker } from './FxKicker'
import { FxHeading, type FxHeadingProps } from './FxHeading'

/**
 * The standard section opening: kicker, two-line head, lead paragraph, then
 * anything else (a CTA row, a note). Composed from FxKicker + FxHeading, so a
 * page that needs a different order can use those directly.
 */
export type FxSectionHeadProps = {
  kicker?: ReactNode
  line1: ReactNode
  line2?: ReactNode
  /** Heading element; default 'h2'. */
  as?: FxHeadingProps['as']
  size?: FxHeadingProps['size']
  /** Put on the heading; pair with FxSection's labelledBy. */
  headingId?: string
  lead?: ReactNode
  align?: 'left' | 'center'
  className?: string
  children?: ReactNode
}

export function FxSectionHead({
  kicker,
  line1,
  line2,
  as = 'h2',
  size,
  headingId,
  lead,
  align = 'left',
  className,
  children,
}: FxSectionHeadProps) {
  return (
    <div className={cn('fx-sec-head', align === 'center' && 'fx-sec-head-center', className)}>
      {kicker ? <FxKicker>{kicker}</FxKicker> : null}
      <FxHeading as={as} size={size} id={headingId} line1={line1} line2={line2} />
      {lead ? <p className="fx-lead">{lead}</p> : null}
      {children}
    </div>
  )
}

export default FxSectionHead
