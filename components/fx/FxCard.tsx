import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Near-black gradient card (#0f110f -> #090a09), 22 px radius, hairline border,
 * a faint green bloom in the top-left corner, lift + green border on hover.
 *
 * With `href` the whole card is one link (next/link). In that case nothing
 * inside it may be a link — `footer` then takes plain text such as
 * <span className="fx-card-go">Read the guide</span>.
 */
export type FxCardProps = {
  title?: ReactNode
  /** Default 'h3'. */
  titleAs?: 'h2' | 'h3' | 'h4' | 'p'
  /** A Lucide icon element, shown in the 52 px glowing tile. Lucide only. */
  icon?: ReactNode
  /** Body copy; rendered in a muted 15 px block. Paragraphs or lists are fine. */
  children?: ReactNode
  /** Last row: a small FxPill, or .fx-card-go text when the card has href. */
  footer?: ReactNode
  /** Makes the whole card a link. */
  href?: string
  /** Element when not a link. Default 'div'; use 'li' inside a list, 'article' for standalone entries. */
  as?: 'div' | 'article' | 'li'
  /** Scroll reveal (CSS only, needs html.fx-armed). Fine on a card. */
  reveal?: boolean
  cro9Label?: string
  id?: string
  className?: string
}

export function FxCard({
  title,
  titleAs: Title = 'h3',
  icon,
  children,
  footer,
  href,
  as: Tag = 'div',
  reveal = false,
  cro9Label,
  id,
  className,
}: FxCardProps) {
  const cls = cn('fx-card', reveal && 'fx-rv', className)
  const inner = (
    <>
      {icon ? <span className="fx-ic" aria-hidden="true">{icon}</span> : null}
      {title ? <Title className="fx-card-t">{title}</Title> : null}
      {children ? <div className="fx-card-b">{children}</div> : null}
      {footer ? <div>{footer}</div> : null}
    </>
  )
  const data = cro9Label ? { 'data-cro9-label': cro9Label } : {}

  if (href) {
    return (
      <Link id={id} href={href} className={cls} {...data}>
        {inner}
      </Link>
    )
  }
  return (
    <Tag id={id} className={cls} {...data}>
      {inner}
    </Tag>
  )
}

export default FxCard
