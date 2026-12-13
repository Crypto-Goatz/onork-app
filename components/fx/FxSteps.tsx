import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Numbered steps (01, 02, 03 ...) as an ordered list of small cards.
 *
 * Semantics: a real <ol>, so the order is in the markup. The visible "01" is
 * decoration (aria-hidden) because the list already says which step is which.
 * For a HowTo JSON-LD block, build it from the same `steps` array the page
 * passes here, so the schema and the visible steps cannot drift apart.
 */
export type FxStep = {
  title: ReactNode
  body?: ReactNode
  /** Stable key; falls back to the index. */
  key?: string
}

export type FxStepsProps = {
  steps: FxStep[]
  /** 'auto' (default) fits as many 220 px columns as there is room for; 1-4 fixes the count from 768 px up. */
  columns?: 'auto' | 1 | 2 | 3 | 4
  /** First number shown. Default 1. */
  start?: number
  /** Step title element. Default 'h3'. */
  titleAs?: 'h3' | 'h4' | 'p'
  /** Scroll reveal on each step (CSS only, needs html.fx-armed). */
  reveal?: boolean
  'aria-label'?: string
  className?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

export function FxSteps({
  steps,
  columns = 'auto',
  start = 1,
  titleAs: Title = 'h3',
  reveal = false,
  'aria-label': ariaLabel,
  className,
}: FxStepsProps) {
  return (
    <ol
      role="list"
      start={start}
      aria-label={ariaLabel}
      className={cn('fx-steps', columns !== 'auto' && `fx-steps-${columns}`, className)}
    >
      {steps.map((s, i) => (
        <li key={s.key ?? i} className={cn('fx-step', reveal && 'fx-rv')}>
          <span className="fx-n" aria-hidden="true">{pad(start + i)}</span>
          <Title className="fx-step-t">{s.title}</Title>
          {s.body ? <div className="fx-step-b">{s.body}</div> : null}
        </li>
      ))}
    </ol>
  )
}

export default FxSteps
