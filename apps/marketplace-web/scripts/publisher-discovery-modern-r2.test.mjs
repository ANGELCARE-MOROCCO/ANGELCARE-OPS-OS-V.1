import assert from 'node:assert/strict'
import fs from 'node:fs'
import ts from 'typescript'
const read = path=>fs.readFileSync(path,'utf8')
const robots=read('app/robots.ts')
const rootSitemap=read('app/sitemap.xml/route.ts')
const rootLayout=read('app/layout.tsx')
const marketplaceLayout=read('app/angelcare-marketplace/layout.tsx')
const publisher=read('angelcare-marketplace/localization-intelligence/publisher/policy.ts')
const xml=read('app/angelcare-marketplace/publisher-sitemap.xml/route.ts')
const shards=read('app/angelcare-marketplace/publisher-sitemaps/[part]/route.ts')
assert(read('angelcare-marketplace/public-indexing/sources.ts').includes('jobkix_sitemap_page'),'native JobKix authority preserved')
assert(robots.includes('buildRobots()'), 'Web Presence robots preserved')
assert(read('angelcare-marketplace/seo-power/distribution.ts').includes('nativeSitemapIndex'),'legacy SEO sitemap preserved')
assert(rootSitemap.includes('sitemapIndex()'),'native master index')
assert(rootLayout.includes('buildWebPresenceMetadata'), 'root Web Presence metadata preserved')
assert(marketplaceLayout.includes('buildWebPresenceMetadata'), 'Marketplace Web Presence metadata preserved')
assert(marketplaceLayout.includes('CareOrbitNavigation'), 'existing marketplace navigation preserved')
function mounts(source, name) {
  const ast=ts.createSourceFile('layout.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  let count=0
  const visit=node=>{if((ts.isJsxSelfClosingElement(node)||ts.isJsxOpeningElement(node))&&node.tagName.getText(ast)===name)count++;ts.forEachChild(node,visit)}
  visit(ast);return count
}
for(const name of ['MarketplaceTelemetry','UnifiedTelemetryR18']){
  assert.equal(mounts(rootLayout,name),1,name+' mounted once at the cross-world root')
  assert.equal(mounts(marketplaceLayout,name),0,name+' must not mount a second time in the Marketplace layout')
}
assert(publisher.includes("export const ORIGIN='https://my.angelcarehub.com'"), 'correct canonical Marketplace host')
assert(!publisher.includes("export const ORIGIN='https://angelcarehub.com'"), 'no Shopify root in canonical authority')
assert(!robots.includes('ANGELCARE_PUBLISHER_DISCOVERY_R2'),'no production activation gate')
assert(xml.includes("sitemapIndex('angelcare')"),'publisher alias uses native source')
assert(shards.includes('sitemapPart(')&&!shards.includes('ANGELCARE_PUBLISHER_DISCOVERY_R2'),'legacy leaf aliases remain operational')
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
