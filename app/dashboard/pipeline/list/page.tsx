import { redirect } from 'next/navigation'

/**
 * Taken down 2026-12-13. This list showed eight sample deals written into the code, which read as
 * real pipeline data. The pipeline board reads the CRM itself.
 */
export default function PipelineListPage() {
  redirect('/dashboard/pipeline')
}
