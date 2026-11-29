import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

import { projectLivingHomepageExperience } from '../../angelcare-marketplace/homepage-flagship/public-home-payload.ts'
import {
  canonicalItems, canonicalCollections, canonicalSubset, canPurchase,
  developmentPool, discover, ageRanges, matchesNeed, matchesAge,
  matchesGoal, professionalPool, schema, INITIAL_DISCOVERY,
} from '../../angelcare-marketplace/homepage-living-marketplace/immersive/contract.ts'

const config = {
  age_min: 2, age_max: 6, age_unit: 'years', child_age_bands: ['2-6'],
  competency_areas: ['language'], learning_domains: ['communication'],
  components: ['story cards', 'shape cards'], secret_rules: 'Z'.repeat(25000),
}
const baseMeta = {
  audience: 'family', experience_schema_key: 'montessori-development-kit',
  family_storefront_assignment: true,
  family_sellable_type: 'one_time_service',
  family_service_capability: 'advanced-awakening-home',
  home_service_capability: '',
  family_card_details: { age_min: 2, age_max: 6, age_unit: 'years', internal: 'P'.repeat(8000) },
  experience_configuration: { age_min: 2, age_max: 6, learning_objectives: ['language'], secret: 'M'.repeat(12000) },
  private_configuration: 'X'.repeat(40000),
}
function makeItem(id, patch = {}) {
  return {
    id, public_reference: 'AC-'+id, item_key: id, slug: 'offer-'+id,
    kind: 'kit', name: 'Montessori kit '+id, short_description: 'Learning at home',
    status: 'published', territory_id: null, currency_label: 'Dh',
    price_mode: 'fixed', price_amount: 350, featured: true,
    availability_status: 'available', category_key: 'kits',
    category_keys: ['kits', 'development'], category_title: 'Kits',
    media_url: '/image.jpg', trust_labels: ['approved'],
    metadata: structuredClone(baseMeta),
    experience_schema_key: 'montessori-development-kit',
    experience_schema_version: 1,
    experience_configuration: structuredClone(config),
    ...patch,
  }
}
const itemA = makeItem('a')
const itemB = makeItem('b', {
  kind:'service', name:'Postpartum care', price_amount:null,
  price_mode:'quote_only', featured:false, category_key:'families',
  category_keys:['families'], experience_schema_key:'postpartum',
  metadata:{...structuredClone(baseMeta), audience:'family',
    family_service_capability:'home-care-postpartum',
    experience_schema_key:'postpartum'},
})
const itemC = makeItem('c', {
  kind:'saas_module', name:'Partner OS', availability_status:'limited',
  category_key:'partner-os', category_keys:['partner-os'],
  experience_schema_key:'partner-os-plan',
  metadata:{...structuredClone(baseMeta), audience:'organization',
    experience_schema_key:'partner-os-plan'},
})
function fixture() {
  return {
    locale:'fr', catalogItems:[itemA,itemB,itemC], theme:undefined,
    themeStudioPublished:false, territory:{territory_code:'MA-MASTER'},
    navigation:[{id:'nav-home'}], campaigns:[{title:'Hero'}],
    categories:[{category_key:'kits',title:'Kits'}],
    collections:[{id:'collection',collection_key:'one',items:[itemA,itemC]}],
    composition:[{id:'section',section_key:'one',items:[itemB]}],
    popularItems:[itemA], bestPickItems:[itemC], newArrivalItems:[itemB],
    featuredItems:[itemA], availableItems:[itemA,itemC],
    familyItems:[itemA,itemB], developmentItems:[itemA],
    academyItems:[], organizationItems:[itemC],
    academyCohorts:[], partnerPlans:[], trustSignals:[],
    selection:{saved:['a'],compare:['c']}, generatedAt:'2026-11-29T00:00:00Z',
  }
}
const ids = xs => xs.map(x => x.id)
test('catalog identity, rail order, collection composition, and cross-array references', () => {
  const source=fixture(), projected=projectLivingHomepageExperience(source)
  assert.deepEqual(ids(canonicalItems(source)),ids(canonicalItems(projected)))
  for (const key of ['popularItems','bestPickItems','newArrivalItems','featuredItems','availableItems','familyItems','developmentItems','academyItems','organizationItems']) {
    assert.deepEqual(ids(source[key]),ids(projected[key]),key)
  }
  assert.equal(projected.catalogItems[0],projected.featuredItems[0])
  assert.equal(projected.catalogItems[0],projected.collections[0].items[0])
  assert.equal(projected.catalogItems[1],projected.composition[0].items[0])
  assert.deepEqual(projected.selection,source.selection)
  assert.deepEqual(projected.navigation,source.navigation)
  assert.deepEqual(projected.campaigns,source.campaigns)
  assert.deepEqual(projected.territory,source.territory)
  assert.deepEqual(ids(canonicalCollections(source,canonicalItems(source))[0].items),
    ids(canonicalCollections(projected,canonicalItems(projected))[0].items))
})
test('same filter, sorting, age, schema and commerce decisions for all original fixtures', () => {
  const original=fixture(), lite=projectLivingHomepageExperience(original)
  const a=canonicalItems(original), b=canonicalItems(lite)
  for (const i of [0,1,2]) {
    assert.equal(schema(a[i]),schema(b[i]))
    assert.deepEqual(ageRanges(a[i]),ageRanges(b[i]))
    assert.equal(canPurchase(a[i]),canPurchase(b[i]))
    for (const need of ['all','care','baby','learn','play','professional'])
      assert.equal(matchesNeed(a[i],need),matchesNeed(b[i],need))
    for (const age of ['all','0-2','3-5','6-8','9-12'])
      assert.equal(matchesAge(a[i],age),matchesAge(b[i],age))
    for (const goal of ['all','language','autonomy','creativity','concentration'])
      assert.equal(matchesGoal(a[i],goal),matchesGoal(b[i],goal))
  }
  for (const filters of [
    INITIAL_DISCOVERY,
    {...INITIAL_DISCOVERY, sort:'price-low'},
    {...INITIAL_DISCOVERY, sort:'price-high'},
    {...INITIAL_DISCOVERY, available:true},
    {...INITIAL_DISCOVERY, category:'kits'},
    {...INITIAL_DISCOVERY, query:'Montessori'},
    {...INITIAL_DISCOVERY, need:'professional'},
    {...INITIAL_DISCOVERY, goal:'language'},
    {...INITIAL_DISCOVERY, age:'3-5'},
  ]) assert.deepEqual(
    ids(discover([...a],filters,'fr')),
    ids(discover([...b],filters,'fr')),
    JSON.stringify(filters),
  )
  assert.deepEqual(ids(developmentPool(original,a)),ids(developmentPool(lite,b)))
  assert.deepEqual(ids(professionalPool(original,a)),ids(professionalPool(lite,b)))
  assert.deepEqual(ids(canonicalSubset([a[1],a[0]],a)),ids(canonicalSubset([b[1],b[0]],b)))
})
test('retains exact published display facts without mutating source or leaking admin-only JSON', () => {
  const source=fixture(), before=JSON.stringify(source)
  const projected=projectLivingHomepageExperience(source)
  assert.equal(JSON.stringify(source),before)
  const a=projected.catalogItems[0]
  assert.equal(a.id,'a')
  assert.equal(a.price_amount,350)
  assert.equal(a.media_url,'/image.jpg')
  assert.deepEqual(a.metadata.family_card_details,{age_min:2,age_max:6,age_unit:'years'})
  assert.equal(a.experience_configuration.secret_rules,undefined)
  assert.equal(a.metadata.private_configuration,undefined)
  assert.deepEqual(a.experience_configuration.components,['story cards','shape cards'])
  assert.ok(JSON.stringify(projected).length < before.length*0.25,
    'Synthetic fixture should confirm substantially reduced serialization')
})
test('explicit empty catalog remains empty (no accidental fallback to merchandising)', () => {
  const source={...fixture(), catalogItems:[]}
  const projected=projectLivingHomepageExperience(source)
  assert.deepEqual(canonicalItems(projected),[])
  assert.deepEqual(ids(projected.featuredItems),['a'])
})
test('optional canonical catalog stays absent, preserving legacy fallback semantics', () => {
  const source={...fixture(),catalogItems:undefined}
  const projected=projectLivingHomepageExperience(source)
  assert.equal(projected.catalogItems,undefined)
  assert.deepEqual(ids(canonicalItems(source)),ids(canonicalItems(projected)))
})
test('release switch is off by default and only enabled on explicit server opt-in', () => {
  const path=resolve(dirname(fileURLToPath(import.meta.url)),'../../angelcare-marketplace/studio-universal/StudioPublishedRenderer.tsx')
  const source=readFileSync(path,'utf8')
  assert.match(source,/ANGELCARE_HOMEPAGE_PAYLOAD_LITE_R1 === 'enabled'/)
  assert.match(source,/projectLivingHomepageExperience\(experience\)/)
  assert.match(source,/: experience\s*return <LivingMarketplaceHomepage experience=\{clientExperience\}\/>/)
})
