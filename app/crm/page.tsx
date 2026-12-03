import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import AgencyDashboard from './AgencyDashboard'

export const metadata = {
  title: '0nCORE',
  robots: { index: false, follow: false },
}

/**
 * Home = Contacts (2026-11-24 SDK re-scope). A bare visit goes to the SDK;
 * a visit carrying query parameters (an install result, a view switch, a
 * command) still renders the agency dashboard that reads them, so nothing
 * that links here with state breaks. The dashboard itself lives on at /crm/command.
 */
export default async function CrmAppPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  // INSIDE THE CRM (2026-12-02): the CRM's Custom Page loads /crm in a frame and only the agency dashboard runs the SSO
  // handshake (useSso). Redirecting the frame to /crm/contacts skipped the handshake, so 0nCORE always showed a sign-in
  // screen inside the CRM. Browsers mark a frame load with Sec-Fetch-Dest: iframe; that load stays here.
  const inFrame = (await headers()).get('sec-fetch-dest') === 'iframe'
  if (Object.keys(sp).length === 0 && !inFrame) redirect('/crm/contacts')
  return <AgencyDashboard />
}
