import { headers } from 'next/headers'
import { getCurrentAppUser } from '@/lib/auth/session'
import { requireCareLinkMobileAgent } from '@/lib/carelink/mobile-auth'
import { isCareLinkStaffHost } from './staff-origin'
export async function getCareLinkConnectActor() {
  if (!isCareLinkStaffHost(await headers())) return getCurrentAppUser()
  try { return (await requireCareLinkMobileAgent('can_view_missions')).user }
  catch { return null }
}

