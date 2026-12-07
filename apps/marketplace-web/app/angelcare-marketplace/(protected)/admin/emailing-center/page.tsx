import {redirect} from 'next/navigation'
import {requireMarketplaceAdminPageContext} from '@/angelcare-marketplace/auth/context'
import {canPromo} from '@/angelcare-marketplace/promo-studio/access'
import EmailingCenter from '@/angelcare-marketplace/emailing-center/EmailingCenter'
export const dynamic='force-dynamic'
export default async function Page(){
 const context=await requireMarketplaceAdminPageContext('marketplace.admin.access')
 if(!canPromo(context)||process.env.ANGELCARE_EMAILING_CENTER_R7_ENABLED!=='true')redirect('/angelcare-marketplace/access-denied')
 return <EmailingCenter/>
}
