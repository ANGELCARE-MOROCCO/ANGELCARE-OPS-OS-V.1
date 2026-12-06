import {requireMarketplaceAdminPageContext} from '@/angelcare-marketplace/auth/context'
import {canPromo} from '@/angelcare-marketplace/promo-studio/access'
import {redirect} from 'next/navigation'
import {Studio} from '@/angelcare-marketplace/promo-studio/Studio'
export default async function Page(){const c=await requireMarketplaceAdminPageContext('marketplace.admin.access');if(!canPromo(c))redirect('/angelcare-marketplace/access-denied');return <Studio/>}
