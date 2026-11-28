import { staticMetadata } from '@/angelcare-marketplace/localization-intelligence/publisher/policy'
export async function generateMetadata({params}:{params:Promise<{locale:string}>}){return staticMetadata((await params).locale,"establishments")}
import { PublicEstablishmentsExperience } from '@/angelcare-marketplace/b2b-verticals/components/PublicEstablishmentsExperience'
import { publicVerticalSnapshot } from '@/angelcare-marketplace/b2b-verticals/repository'
export default async function Page({params}:{params:Promise<{locale:string}>}){const {locale:raw}=await params;const locale=raw==='ar'?'ar':raw==='en'?'en':'fr';const snapshot=await publicVerticalSnapshot('establishment');return <PublicEstablishmentsExperience locale={locale} mode="establishments" activePrograms={snapshot.activePrograms} organizations={snapshot.organizations}/>}
