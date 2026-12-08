import {requireCustomerPageContext} from '@/angelcare-marketplace/customer-commerce/customer-auth'
import CustomerEmailCorrection from '@/angelcare-marketplace/emailing-center/CustomerEmailCorrection'
export const dynamic='force-dynamic'
export default async function Page({params}:{params:Promise<{locale:string}>}){const {locale:raw}=await params,locale=raw==='ar'||raw==='en'?raw:'fr';await requireCustomerPageContext(locale,'/angelcare-marketplace/'+locale+'/account/email-correction');return <CustomerEmailCorrection locale={locale}/>}
