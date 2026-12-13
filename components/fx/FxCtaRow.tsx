import { cn } from '@/lib/utils'
import { CRM_PLAN_NOTE, SECONDARY_CTA, SIGNUP_CTA, SIGNUP_HREF } from '@/lib/offer'
import { FxPill } from './FxPill'

/**
 * The sign-up CTA row, wired to lib/offer.ts: a neon pill with SIGNUP_CTA ->
 * SIGNUP_HREF, optionally the ghost SECONDARY_CTA beside it, optionally
 * CRM_PLAN_NOTE under them. Label, href and note text come ONLY from
 * lib/offer.ts; this component takes no label props on purpose.
 *
 * Under 640 px the pills stack full width.
 */
export type FxCtaRowProps = {
  /** Show the 'See how it works' ghost pill. Default true. */
  secondary?: boolean
  /** Show CRM_PLAN_NOTE under the buttons. Default false. */
  note?: boolean
  /** Pill size; 'lg' for heroes and closing bands. Default 'md'. */
  size?: 'md' | 'lg'
  align?: 'left' | 'center'
  /** Prefix for the CRO9 click labels: `${prefix}_cta_signup`, `${prefix}_cta_secondary`. snake_case. */
  cro9Prefix?: string
  className?: string
}

export function FxCtaRow({
  secondary = true,
  note = false,
  size = 'md',
  align = 'left',
  cro9Prefix,
  className,
}: FxCtaRowProps) {
  const label = (what: string) => (cro9Prefix ? `${cro9Prefix}_cta_${what}` : `cta_${what}`)
  const center = align === 'center'
  return (
    <div className={cn('fx-cta-block', center && 'fx-cta-center', className)}>
      <div className={cn('fx-cta', center && 'fx-cta-center')}>
        <FxPill href={SIGNUP_HREF} variant="neon" size={size} arrow cro9Label={label('signup')}>
          {SIGNUP_CTA}
        </FxPill>
        {secondary ? (
          <FxPill href={SECONDARY_CTA.href} variant="ghost" size={size} cro9Label={label('secondary')}>
            {SECONDARY_CTA.label}
          </FxPill>
        ) : null}
      </div>
      {note ? <p className="fx-note">{CRM_PLAN_NOTE}</p> : null}
    </div>
  )
}

export default FxCtaRow
