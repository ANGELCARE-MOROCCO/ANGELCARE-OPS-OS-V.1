import { staticMetadata } from '@/angelcare-marketplace/localization-intelligence/publisher/policy'
export async function generateMetadata({params}:{params:Promise<{locale:string}>}){return staticMetadata((await params).locale,"partner-os")}
import { notFound } from 'next/navigation';import { PublicPartnerOs } from '@/angelcare-marketplace/partner-os/components/PublicPartnerOs';import { listPlans } from '@/angelcare-marketplace/partner-os/repository'
export default async function Page({params}:{params:Promise<{locale:string}>}){const {locale}=await params;if(!['fr','en','ar'].includes(locale))notFound();return <PublicPartnerOs locale={locale as 'fr'|'en'|'ar'} plans={await listPlans()}/>}
