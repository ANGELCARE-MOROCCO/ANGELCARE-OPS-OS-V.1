/** Sitemap R6: route contract and SEO metadata source guards.
 * Runtime proxy & session semantics are tested separately in JobKix's
 * presentation-routing.test.cjs using native NextRequest/NextResponse. */
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');

const app = path.resolve(__dirname, '../..');
function read(relative) {
  return fs.readFileSync(path.join(app,relative),'utf8');
}
function loadLocale() {
  const file = path.join(app,'angelcare-marketplace/seo-public-r6/locale.ts');
  const source = ts.transpileModule(fs.readFileSync(file,'utf8'),{
    fileName:file,
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
    reportDiagnostics:true,
  });
  assert.equal((source.diagnostics||[]).filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
  const mod = new Module(file,module);
  mod.filename=file;
  mod.paths=module.paths;
  mod._compile(source.outputText,file);
  return mod.exports;
}
const { MARKETPLACE_LOCALE_HEADER, marketplaceLocaleFromPath, trustedMarketplaceLocale } = loadLocale();
test('URL-bound locale derives only FR/EN/AR Marketplace, never untrusted path siblings',()=>{
  for(const locale of ['fr','en','ar']) {
    for(const route of [
      '/angelcare-marketplace/'+locale,
      '/angelcare-marketplace/'+locale+'/marketplace/category/family-services',
      '/angelcare-marketplace/'+locale+'/marketplace/item/offer',
      '/angelcare-marketplace/'+locale+'/account/orders'
    ]) assert.equal(marketplaceLocaleFromPath(route),locale,route);
    assert.equal(trustedMarketplaceLocale(locale),locale);
  }
  for(const path of ['/','/angelcare-marketplace','/angelcare-marketplace/france','/angelcare-marketplace/ar-preview','/jobkix/ar','/kidflix/fr','/carelink','/angelcare-marketplace/%61r'])assert.equal(marketplaceLocaleFromPath(path),null,path);
  for(const value of [null,'','es','fr,en','AR','ar\\nX','fr/evil'])assert.equal(trustedMarketplaceLocale(value),null);
  assert.equal(MARKETPLACE_LOCALE_HEADER,'x-angelcare-marketplace-locale');
});
test('root document uses trusted server header with correct RTL and preserved JobKix authority',()=>{
  const root=read('app/layout.tsx');
  assert.match(root,/jobkixPresentation\(requestHeaders\)/);
  assert.match(root,/trustedMarketplaceLocale\(requestHeaders\.get\(MARKETPLACE_LOCALE_HEADER\)\)/);
  assert.match(root,/<html lang=\{locale\}/);
  assert.match(root,/marketplaceLocale === 'ar' \? 'rtl' : 'ltr'/);
  assert.match(root,/jobkix \? direction\(jobkix\.locale\)/);
});
test('proxy removes forged locale hints and derives only request-path locale',()=>{
  const proxy=read('proxy.ts');
  assert.match(proxy,/marketplaceLocaleFromPath\(pathname\)/);
  assert.match(proxy,/forwardedHeaders\.delete\(MARKETPLACE_LOCALE_HEADER\)/);
  assert.match(proxy,/forwardedHeaders\.set\(MARKETPLACE_LOCALE_HEADER, marketplaceLocale\)/);
  assert.match(proxy,/withoutJobkixPresentation\(request\.headers\)/);
  assert.match(proxy,/refreshCustomerSession\(forwardedRequest\)/);
  assert.match(proxy,/refreshJobkixSession\(forwardedRequest\)/);
});
test('dynamic category route maps published slug to key rather than 200 soft-404 placeholder',()=>{
  const page=read('app/angelcare-marketplace/[locale]/marketplace/category/[categorySlug]/page.tsx');
  assert.match(page,/\.eq\('slug', slug\)/);
  assert.match(page,/\.eq\('status', 'published'\)/);
  assert.match(page,/if \(!category\?\.category_key\) notFound\(\)/);
  assert.match(page,/categoryKey=\{category\.category_key\}/);
  assert.match(page,/publicSlug=\{categorySlug\}/);
  assert.match(page,/alternates: \{canonical:path\}/);
  assert.match(page,/seoMetadata\('angelcare', path/);
  const component=read('angelcare-marketplace/public-discovery/CategoryCollection.tsx');
  assert.match(component,/encodeURIComponent\(publicSlug\|\|categoryKey\)/);
});
test('products use native localized titles and canonical as SEO Power base',()=>{
  const page=read('app/angelcare-marketplace/[locale]/marketplace/item/[itemSlug]/page.tsx');
  assert.match(page,/title:data\.item\.name/);
  assert.match(page,/description:data\.item\.description\|\|undefined/);
  assert.match(page,/published=await seoMetadata\('angelcare',path,base\)/);
  assert.match(page,/return data\?\{\.\.\.published,alternates:\{canonical:path,\.\.\.published\.alternates\}\}:published/);
  assert.match(page,/index:false,follow:false/);
});
test('crawler metadata is in head without disabling browser streaming',()=>{
  const config=read('next.config.ts');
  const line=config.split('\n').find(s=>s.trim().startsWith('htmlLimitedBots:'));
  assert.ok(line);
  const match=/htmlLimitedBots:\s*\/(.+)\/i,/.exec(line);
  assert.ok(match);
  const regex=new RegExp(match[1],'i');
  for(const userAgent of [
    'Googlebot/2.1 (+http://www.google.com/bot.html)',
    'AdsBot-Google (+http://www.google.com/adsbot.html)',
    'Google-InspectionTool',
    'Mediapartners-Google',
    'bingbot/2.0',
    'Twitterbot',
    'Slackbot',
    'facebookexternalhit/1.1'
  ])assert.equal(regex.test(userAgent),true,userAgent);
  for(const userAgent of ['Mozilla/5.0 Chrome/150.0 Safari/537.36','Mozilla/5.0 Firefox/130.0'])assert.equal(regex.test(userAgent),false,userAgent);
  assert.doesNotMatch(line,/\/\.\*\//);
});
