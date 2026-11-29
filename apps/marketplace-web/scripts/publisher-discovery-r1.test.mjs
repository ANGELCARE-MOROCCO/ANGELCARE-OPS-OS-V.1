import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
const exports={}
vm.runInNewContext(ts.transpileModule(fs.readFileSync('angelcare-marketplace/localization-intelligence/publisher/policy.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,URL,console,encodeURIComponent,Date})
assert.equal(exports.url('fr','accueil'),'https://my.angelcarehub.com/angelcare-marketplace/fr')
assert.equal(exports.canonical('en','about','https://wrong.example/'),'https://my.angelcarehub.com/angelcare-marketplace/en/about')
assert.equal(exports.cmsSlug('account/private'),false)
assert.equal(exports.cmsSlug('academy/programs/fake'),false)
assert.equal(exports.cmsSlug('about'),true)
assert.equal(exports.cmsSlug('../x'),false)
assert.deepEqual(Array.from(exports.itemLocales({name_fr:'Un',description_fr:'Deux',name_ar:'اختبار'})),['fr'])
assert.equal(exports.languages({fr:'about'}),undefined)
assert.ok(exports.sitemapXml([{loc:'https://example.com/a?x=1&y=2'}]).includes('&amp;'))
assert.equal((exports.sitemapIndex(10001).match(/<sitemap>/g)||[]).length,2)
assert.equal(fs.readFileSync('public/ads.txt','utf8').trim(),exports.ADS_LINE)
assert.ok(!fs.readFileSync('app/layout.tsx','utf8').includes('Create Next App'))
console.log('PUBLISHER_DISCOVERY_R1_TESTS=PASS')
