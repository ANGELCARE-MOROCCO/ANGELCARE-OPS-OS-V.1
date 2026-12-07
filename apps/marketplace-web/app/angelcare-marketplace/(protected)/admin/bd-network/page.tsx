import {requireMarketplaceAdminPageContext} from '@/angelcare-marketplace/auth/context'
import {canPromo} from '@/angelcare-marketplace/promo-studio/access'
import {redirect} from 'next/navigation'
import BDNetwork from '@/angelcare-marketplace/bd-network/Workspace'
export const dynamic='force-dynamic'
export const metadata={title:'BD Network | AngelCare'}
export default async function Page(){const c=await requireMarketplaceAdminPageContext('marketplace.admin.access');if(!canPromo(c))redirect('/angelcare-marketplace/access-denied');return <BDNetwork initialLocale={c.locale==='ar'?'ar':c.locale==='en'?'en':'fr'}/>}
