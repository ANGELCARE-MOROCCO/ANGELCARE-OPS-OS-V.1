import { headers } from 'next/headers'
import { isCareLinkStaffHost } from '@/lib/carelink/staff-origin'
import { CareLinkFieldAgentPremiumApp } from '@/components/carelink/mobile/CareLinkFieldAgentPremiumApp'
import { loadCarelinkMobileWorkspaceOrRedirect } from '@/lib/carelink/mobile-page-access'

export const dynamic = 'force-dynamic'

export default async function CareLinkProfilePage() {
  const workspace = await loadCarelinkMobileWorkspaceOrRedirect()
  const staffOrigin = isCareLinkStaffHost(await headers())
  return <>
    {staffOrigin && <form method="POST" action="/carelink/logout" className="mx-auto flex max-w-md justify-end bg-white px-5 py-3">
      <button className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-900" type="submit">Se déconnecter</button>
    </form>}
    <CareLinkFieldAgentPremiumApp records={workspace.records} workspace={workspace} view="profile" />
  </>
}

