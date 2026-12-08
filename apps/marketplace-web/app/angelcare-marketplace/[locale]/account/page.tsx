import { requireCustomerPageContext } from '@/angelcare-marketplace/customer-commerce/customer-auth'
import { getCustomerPortfolio } from '@/angelcare-marketplace/customer-commerce/repository'
import { CustomerPortalCommand } from '@/angelcare-marketplace/customer-commerce/components/CustomerPortalCommand'
import type { CatalogLocale } from '@/angelcare-marketplace/catalog-discovery/types'
export const dynamic='force-dynamic'
export default async function Page({params}:{params:Promise<{locale:string}>}){const{locale:raw}=await params;const locale=(raw==='en'||raw==='ar'?raw:'fr') as CatalogLocale;const context=await requireCustomerPageContext(locale);return <><CustomerPortalCommand data={await getCustomerPortfolio(context,'all',locale)}/><a href={'/angelcare-marketplace/'+locale+'/account/email-correction'}>{locale==='ar'?'تصحيح البريد الإلكتروني':locale==='en'?'Email address correction':'Correction de mon adresse email'}</a></>}
