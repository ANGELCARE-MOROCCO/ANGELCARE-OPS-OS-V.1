import type { HomepageExperience, HomepageItem } from './types'

/**
 * AngelCare Payload Integrity 360 R1 — opt-in, Living Marketplace only.
 *
 * This file must not be applied to the Flagship, Studio, admin, product detail,
 * booking, checkout or Experience 360 contracts. It projects only values read
 * by the audited LivingCommerceHomepage/contract/useCommerce/ExperienceUI
 * client components. Unknown future consumers require a fresh audit.
 *
 * No public data is invented and the full source object is never mutated.
 */
const METADATA_KEYS = [
  'card_attributes',
  'audience',
  'experience_schema_key',
  'family_storefront_assignment',
  'family_sellable_type',
  'family_service_capability',
  'home_service_capability',
  'provider_capability',
] as const

// Immersive contract: ageRanges, matchesGoal, and kit components display.
const CONFIG_KEYS = [
  // Homepage commerce R1: native SKU prefixes identify the published B2B ranges.
  'sku',
  'age_min', 'age_max', 'age_unit',
  'age_bands', 'age_range', 'child_age_bands',
  'competency_areas', 'competency_domains', 'learning_domains',
  'developmental_areas', 'learning_objectives', 'components',
] as const

// ageRanges merges these fields after the main experience configuration.
const FAMILY_CARD_KEYS = [
  'age_min', 'age_max', 'age_unit',
  'age_bands', 'age_range', 'child_age_bands',
] as const

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function selectExisting(
  value: Record<string, unknown>,
  keys: readonly string[],
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(value, key)) result[key] = value[key]
  }
  return result
}

/** Preserve every homepage item property; minimize only audited JSON payloads. */
export function projectLivingHomepageExperience(
  experience: HomepageExperience,
): HomepageExperience {
  // Preserve original shared-reference semantics across rail arrays.
  const mapped = new WeakMap<HomepageItem, HomepageItem>()
  function item(source: HomepageItem): HomepageItem {
    const existing = mapped.get(source)
    if (existing) return existing

    const metadata = isObject(source.metadata) ? source.metadata : {}
    const selected = selectExisting(metadata, METADATA_KEYS)
    if (Object.prototype.hasOwnProperty.call(metadata, 'experience_configuration')) {
      const value = metadata.experience_configuration
      selected.experience_configuration = isObject(value)
        ? selectExisting(value, CONFIG_KEYS)
        : value
    }
    if (Object.prototype.hasOwnProperty.call(metadata, 'family_card_details')) {
      const value = metadata.family_card_details
      selected.family_card_details = isObject(value)
        ? selectExisting(value, FAMILY_CARD_KEYS)
        : value
    }

    const projection: HomepageItem = {
      ...source,
      metadata: selected,
      experience_configuration: isObject(source.experience_configuration)
        ? selectExisting(source.experience_configuration, CONFIG_KEYS)
        : source.experience_configuration,
    }
    mapped.set(source, projection)
    return projection
  }
  const list = (source: HomepageItem[]) => source.map(item)
  return {
    ...experience,
    // "[]" differs semantically from "undefined" in canonicalItems(). Retain it.
    catalogItems: experience.catalogItems === undefined
      ? undefined
      : list(experience.catalogItems),
    popularItems: list(experience.popularItems),
    bestPickItems: list(experience.bestPickItems),
    newArrivalItems: list(experience.newArrivalItems),
    featuredItems: list(experience.featuredItems),
    availableItems: list(experience.availableItems),
    familyItems: list(experience.familyItems),
    developmentItems: list(experience.developmentItems),
    academyItems: list(experience.academyItems),
    organizationItems: list(experience.organizationItems),
    collections: experience.collections.map(collection => ({
      ...collection,
      items: list(collection.items),
    })),
    composition: experience.composition.map(section => ({
      ...section,
      items: list(section.items),
    })),
  }
}
