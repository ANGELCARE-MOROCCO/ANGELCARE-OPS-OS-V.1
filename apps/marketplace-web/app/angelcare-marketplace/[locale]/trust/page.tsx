import { staticMetadata } from '@/angelcare-marketplace/localization-intelligence/publisher/policy'
export async function generateMetadata({params}:{params:Promise<{locale:string}>}){return staticMetadata((await params).locale,"trust")}
import { PublicTrustExperience } from '@/angelcare-marketplace/trust-quality/components/PublicTrustExperience'
export default async function Page({params}:{params:Promise<{locale:string}>}){const locale=(await params).locale;const safe=locale==='ar'||locale==='en'?locale:'fr';return <PublicTrustExperience locale={safe}/>}