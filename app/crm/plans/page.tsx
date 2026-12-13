import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

/**
 * Taken down 2026-12-13. This plan builder (SaasConfigurator) described a CRM plan with the base
 * "included free", which no public 0nCore page may offer: a CRM account starts at Pro, $97/mo.
 * The component file is kept; plans are set in the CRM's own SaaS Configurator. Anyone with an
 * old link lands on the one price list.
 */
export default function PlansPage() {
  redirect('/pricing')
}
