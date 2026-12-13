import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { ComponentProps, ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Pill button, the 0n3 look: neon (green fill + glow) or ghost (outline).
 *
 * It is always a LINK — every marketing button here navigates. Internal hrefs
 * go through next/link; http(s), protocol-relative, mailto: and tel: hrefs
 * render a plain <a>.
 *
 * Labels wrap and the button grows (min-height, never a fixed height,
 * text-wrap: balance), so a long label on a phone is two lines, not a clipped
 * one. Sign-up buttons take their label and href from lib/offer.ts — use
 * <FxCtaRow /> rather than typing "Create your account" here.
 *
 * Server component; also safe to render from a client component (the nav).
 */
export type FxPillProps = Omit<ComponentPropsWithoutRef<'a'>, 'href' | 'children' | 'className'> & {
  href: string
  children: ReactNode
  /** 'neon' (default) for the one action that matters, 'ghost' for the second. */
  variant?: 'neon' | 'ghost'
  /** 'sm' 40 px (nav), 'md' 44 px (default), 'lg' 56 px (hero). Minimum heights. */
  size?: 'sm' | 'md' | 'lg'
  /** Trailing Lucide arrow. */
  arrow?: boolean
  /** Written to data-cro9-label, which the CRO9 click handler reads verbatim. snake_case. */
  cro9Label?: string
  /** Passed to next/link for internal hrefs. */
  prefetch?: ComponentProps<typeof Link>['prefetch']
  className?: string
}

const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i

export function FxPill({
  href,
  children,
  variant = 'neon',
  size = 'md',
  arrow = false,
  cro9Label,
  prefetch,
  className,
  ...rest
}: FxPillProps) {
  const cls = cn(
    'fx-pill',
    variant === 'ghost' ? 'fx-pill-ghost' : 'fx-pill-neon',
    size === 'sm' && 'fx-pill-sm',
    size === 'lg' && 'fx-pill-lg',
    className,
  )
  const body = (
    <>
      <span className="min-w-0">{children}</span>
      {arrow ? <ArrowRight aria-hidden="true" className="h-4 w-4" /> : null}
    </>
  )
  const data = cro9Label ? { 'data-cro9-label': cro9Label } : {}

  if (EXTERNAL.test(href)) {
    return (
      <a href={href} className={cls} {...data} {...rest}>
        {body}
      </a>
    )
  }
  return (
    <Link href={href} prefetch={prefetch} className={cls} {...data} {...rest}>
      {body}
    </Link>
  )
}

export default FxPill
