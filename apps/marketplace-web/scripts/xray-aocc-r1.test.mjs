import test from 'node:test'
import assert from 'node:assert/strict'
import {REPORTS} from './catalog.ts'
import {parseReport,csvText,variation} from './contract.ts'
import {buildSections} from './model.ts'
import {assets} from './geo.ts'
import {renderReport,evidenceCsv} from './render.ts'
import {chromium} from 'playwright'
import {PDFDocument} from 'pdf-lib'
import {mkdirSync,writeFileSync} from 'node:fs'
const now=Date.parse('2026-12-08T00:00:00Z')
const config=parseReport(new URLSearchParams({from:'2026-12-01T00:00:00Z',to:'2026-12-08T00:00:00Z',mode:'pack'}),now)
const current={coarse:true,events:3,sessions:2,known:1,visitors:2,origin:9,pages:5,commerce:1,risk:0,intent:1,countries:[{code:'MA',origin:9,pages:5,sessions:2,events:3,commerce:1,risk:0,intent:1}],dispatchCountries:[{code:'MA',origin:9,pages:5,sessions:2,events:3}],timeline:[],hours:[],countryTimeline:[],locations:[],sessionRegister:[],routes:[],transitions:[],dimensions:[],technical:{},live:[],sampleEvents:0,sampleSessions:0}
const b={config,at:new Date(now).toISOString(),epoch:null,current,compare:null,health:{},retentionVerified:false}
test('report catalogue / scope / CSV safety',()=>{assert.equal(REPORTS.length,10);assert.equal(REPORTS.reduce((n,r)=>n+r.sections.length,0),90);assert.equal(variation(1,0),null);assert.match(csvText([['=1+1']]),/'=1\+1/);assert.throws(()=>parseReport(new URLSearchParams({mode:'country'}),now));assert.throws(()=>parseReport(new URLSearchParams({from:'2020-01-01T00:00:00Z'}),now))})
test('real map assets and ten populated document masters',async()=>{const a=await assets();assert.ok(a.features.length>=100);assert.ok(a.codes.length>=257);const ss=buildSections(b,a.codes);assert.equal(Object.keys(ss).length,10);assert.ok(Object.values(ss).every(x=>x.length===9));const html=renderReport(b,a);assert.equal((html.match(/class="master"/g)||[]).length,10);assert.match(html,/data:image\/svg\+xml;base64,/);assert.match(html,/<path d="M/);assert.match(evidenceCsv(b,a),/Documents origine/)})
test('Chromium A4 report output and optional A3 atlas',async()=>{const a=await assets(),browser=await chromium.launch({headless:true});try{const page=await browser.newPage({javaScriptEnabled:false});await page.route('**/*',r=>r.abort());const flash={...b,config:{...config,mode:'flash',report:'01'}};await page.setContent(renderReport(flash,a));const bytes=await page.pdf({preferCSSPageSize:true,printBackground:true});const doc=await PDFDocument.load(bytes);assert.ok(doc.getPageCount()>=1);for(const p of doc.getPages()){assert.ok(Math.abs(p.getWidth()-841.89)<3);assert.ok(Math.abs(p.getHeight()-595.28)<3)}if(process.env.XR_AOCC_ARTIFACT_DIR){mkdirSync(process.env.XR_AOCC_ARTIFACT_DIR,{recursive:true});writeFileSync(process.env.XR_AOCC_ARTIFACT_DIR+'/XR-FOT-01-synthetic-fixture.pdf',bytes)}const atlas={...b,config:{...config,mode:'atlas',paper:'A3'}};await page.setContent(renderReport(atlas,a));const large=await PDFDocument.load(await page.pdf({preferCSSPageSize:true,printBackground:true}));assert.ok(large.getPageCount()>=6);assert.ok(Math.abs(large.getPage(0).getWidth()-1190.55)<3)}finally{await browser.close()}})
