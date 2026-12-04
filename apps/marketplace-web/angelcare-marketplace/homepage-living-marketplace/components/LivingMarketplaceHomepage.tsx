'use client'
import type { HomepageExperience } from '../../homepage-flagship/types'
import { MegaCommerceHomepage } from '../../homepage-megacommerce/MegaCommerceHomepage'

/** Existing World 02 entry point and published selectors remain stable. */
export function LivingMarketplaceHomepage({experience}:{experience:HomepageExperience}) {
  return <MegaCommerceHomepage experience={experience}/>
}
