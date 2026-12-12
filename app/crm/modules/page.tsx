import type { Metadata } from 'next'
import ModulePicker from '../ModulePicker'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Your CRM modules | 0nCORE',
  description: 'Pay only for the parts of the CRM you use. Add or drop any module at any time, prorated to the day.',
  other: { 'cro9:living': '1' },
}

export default function ModulesPage() {
  return <ModulePicker />
}
