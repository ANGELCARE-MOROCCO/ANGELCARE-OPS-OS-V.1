import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {radarCountries,countryCodes,flagPath,coordinates,density} from '../angelcare-marketplace/store-xray/radar-model-r15.ts'
const root=new URL('../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),dir='angelcare-marketplace/store-xray/'
const snap={sessionsLive:[],health:{originCountries:[{code:'FR',signals:15},{code:'MA',signals:9},{code:'??',signals:2}],pageCountries:[{code:'FR',signals:3}],countries:[{code:'MA',sessions:4,events:10}]}}
test('R15 aggregates are independent of coordinate-bearing sessions and of each other',()=>{
 assert.deepEqual(radarCountries(snap,'origin').rows,[{code:'FR',count:15},{code:'MA',count:9},{code:'??',count:2}])
 assert.deepEqual(radarCountries(snap,'pages').rows,[{code:'FR',count:3}])
 assert.deepEqual(radarCountries(snap,'all').rows,[{code:'MA',count:4}])
 assert.equal(radarCountries({sessionsLive:[],health:null},'origin').available,false)
 assert.equal(coordinates({network:{latitude:null,longitude:null}}),null)
 assert.equal(coordinates({network:{latitude:0,longitude:0}}),null)
 assert.deepEqual(coordinates({network:{latitude:48.8,longitude:2.3}}),[48.8,2.3])
 assert.ok(density(1,100)<density(50,100))
})
test('local geography and all supported flag files ship in the image source',()=>{
 const world=JSON.parse(read('public/angelcare-marketplace/xray/world-r15.geojson'))
 assert.equal(world.type,'FeatureCollection');assert.ok(world.features.length>=170)
 for(const code of ['MA','FR','DE','US','NL'])assert.ok(world.features.some(f=>f.properties.code===code),code)
 for(const code of countryCodes)assert.ok(existsSync(new URL('public'+flagPath(code),root)),code)
 assert.equal(flagPath('??'),null);assert.equal(flagPath('XX'),null);assert.equal(flagPath('ZZ'),null);assert.equal(flagPath('../'),null)
})
test('one main snapshot feeds the radar; local vector map, camera and controls remain wired',()=>{
 const m=read(dir+'GlobalRadarMap.tsx'),c=read(dir+'GlobalRadarCommand.tsx'),s=read(dir+'StoreXrayCommand.tsx')
 assert.match(m,/L\.geoJSON/);assert.match(m,/createRadialGradient/);assert.match(m,/ResizeObserver/);assert.match(m,/onCountry\(code\)/)
 assert.doesNotMatch(m,/mapEmpty|COUNTRY_CENTROIDS|Math\.random/)
 assert.match(c,/radarCountries\(snapshot,layer\)/);assert.match(c,/totals=\{countries\}/);assert.match(c,/onLedger\(towerCode\)/);assert.match(c,/effectiveDisplay=aggregate\?'countries'/)
 assert.match(s,/paused=\{paused\} refreshMs=\{refreshMs\}/)
 assert.match(read(dir+'global-intelligence.module.css'),/prefers-reduced-motion/)
})
