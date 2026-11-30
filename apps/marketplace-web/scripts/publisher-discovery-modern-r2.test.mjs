import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
const read = path=>fs.readFileSync(path,'utf8')
const robots=read('app/robots.ts')
const rootSitemap=read('app/sitemap.ts')
const rootLayout=read('app/layout.tsx')
const marketplaceLayout=read('app/angelcare-marketplace/layout.tsx')
const publisher=read('angelcare-marketplace/localization-intelligence/publisher/policy.ts')
const xml=read('app/angelcare-marketplace/publisher-sitemap.xml/route.ts')
const shards=read('app/angelcare-marketplace/publisher-sitemaps/[part]/route.ts')
assert(robots.includes('appendJobkixSitemap'), 'JobKix sitemap authority preserved')
assert(robots.includes('buildRobots()'), 'Web Presence robots preserved')
assert(robots.includes('/seo-power-sitemap.xml'), 'SEO Power sitemap authority preserved')
assert(rootSitemap.includes('buildSitemap()'), 'existing Web Presence root sitemap preserved')
assert(rootLayout.includes('buildWebPresenceMetadata'), 'root Web Presence metadata preserved')
assert(marketplaceLayout.includes('buildWebPresenceMetadata'), 'Marketplace Web Presence metadata preserved')
assert(marketplaceLayout.includes('CareOrbitNavigation'), 'existing marketplace navigation preserved')
assert(marketplaceLayout.includes('MarketplaceTelemetry'), 'existing market telemetry preserved')
assert(publisher.includes("export const ORIGIN='https://my.angelcarehub.com'"), 'correct canonical Marketplace host')
assert(!publisher.includes("export const ORIGIN='https://angelcarehub.com'"), 'no Shopify root in canonical authority')
assert(robots.includes('ANGELCARE_PUBLISHER_DISCOVERY_R2') && robots.includes("=== 'enabled'"), 'gated robots')
assert(xml.includes("ANGELCARE_PUBLISHER_DISCOVERY_R2 !== 'enabled'"), 'gated publisher sitemap')
assert(shards.includes("ANGELCARE_PUBLISHER_DISCOVERY_R2 !== 'enabled'"), 'gated shards')
assert(read('public/ads.txt').trim()==='google.com, pub-3739265101116240, DIRECT, f08c47fec0942fa0','existing ads.txt preserved')
for (const path of [
  'app/robots.ts',
  'app/angelcare-marketplace/publisher-sitemap.xml/route.ts',
  'app/angelcare-marketplace/publisher-sitemaps/[part]/route.ts',
  'angelcare-marketplace/localization-intelligence/publisher/policy.ts',
  'angelcare-marketplace/localization-intelligence/publisher/repository.ts'
]) {
  const file = read(path)
  const result = ts.transpileModule(file,{fileName:path,reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}})
  const errors=(result.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error)
  assert.equal(errors.length,0,path+' source syntax: '+errors.map(x=>ts.flattenDiagnosticMessageText(x.messageText,' ')).join('; '))
}
console.log('ANGELCARE_PUBLISHER_DISCOVERY_MODERN_R2=PASS')
