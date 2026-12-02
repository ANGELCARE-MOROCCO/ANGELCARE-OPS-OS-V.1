import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import path from 'node:path'
const ROOT='apps/marketplace-web/'
const read=(p)=>readFileSync(path.resolve(ROOT,p),'utf8')
const engine=read('angelcare-marketplace/sanila-world/world-engine.ts')
const api=read('app/api/angelcare-marketplace/admin/sanila/world/route.ts')
const repo=read('angelcare-marketplace/sanila-world/repository.ts')
const publicPage=read('angelcare-marketplace/sanila-public/SanilaPublicUniverse.tsx')
const router=read('app/angelcare-marketplace/[locale]/[[...slug]]/page.tsx')
const admin=read('angelcare-marketplace/sanila-admin/components/SanilaWorkspace.tsx')
const studio=read('angelcare-marketplace/sanila-studio/SanilaWorldStudio.tsx')
const importer=read('angelcare-marketplace/sanila-world/SanilaWorldImportLab.tsx')
test('SANILA supports all essential page, theme and publication lifecycles',()=>{
 for(const action of ['create_page','duplicate_page','save_page','edit_page','trash_page','restore_page','pause_page','resume_page','upsert_theme','duplicate_theme','trash_theme','restore_theme','set_theme','set_navigation','set_shell','import_bundle','publish','rollback']){
  assert.ok(engine.includes("'"+action+"'"),action+' missing from command engine')
  assert.ok(api.includes("'"+action+"'"),action+' missing from action allowlist')
 }
 assert.ok(engine.includes('SANILA_LOCKED_ROUTES.has(s)'),'Protected workflows must not be replaced')
 assert.ok(engine.includes('Page métier protégée : dupliquez avant édition'),'Protected pages must reject editing')
 assert.ok(engine.includes('pages[s]={...p,pausedAt:now'),'Pause must have a persisted state')
 assert.ok(engine.includes('publishedData:validateSanilaDocument'),'Publish must validate and snapshot')
 assert.ok(engine.includes('publishedThemes=JSON.parse'),'Theme snapshots must be independent of draft edits')
 assert.ok(engine.includes('next.publishedNavigation='),'Public links must be published explicitly')
 assert.ok(engine.includes('contrast(paper,ink)<4.5'),'Custom themes must meet minimum contrast')
})
test('sanila public page routing is connected to actual published records',()=>{
 assert.ok(publicPage.includes('getSanilaWorldState()'))
 assert.ok(publicPage.includes('page?.publishedData'))
 assert.ok(publicPage.includes('world?.publishedThemes'))
 assert.ok(publicPage.includes('SANILA_LOCKED_ROUTES'))
 assert.ok(router.includes('record?.publishedData'))
 assert.ok(router.includes('record.pausedAt'))
 assert.ok(router.includes("slug.startsWith('sanila/')"))
 assert.ok(router.includes('getSanilaWorldState()'))
})
test('import installs real declarative page content with media authority',()=>{
 assert.ok(importer.includes('sanila-package.json'))
 assert.ok(importer.includes('SHA-256'))
 assert.ok(importer.includes("action('import_bundle'")||read('angelcare-marketplace/sanila-world/SanilaWorldOperator.tsx').includes("'import_bundle'"))
 assert.ok(importer.includes('/api/angelcare-marketplace/admin/media/upload'))
 assert.ok(importer.includes("image/png"))
 assert.ok(repo.includes('angelcare_marketplace_media_assets'))
 assert.ok(repo.includes(".eq('version',existing.version)"))
 assert.ok(repo.includes('SanilaWorldConflict'))
})
test('SANILA Studio remains independent from protected demo runtime',()=>{
 assert.ok(studio.includes('NativeExperienceMediaPicker'))
 assert.ok(studio.includes('SANILA_PUCK_CONFIG'))
 assert.ok(studio.includes('expectedRevision:world.revision'))
 assert.ok(read('angelcare-marketplace/sanila-studio/puck.tsx').includes('SanilaImage'))
 assert.ok(admin.includes('SanilaWorldOperator'))
 assert.ok(read('angelcare-marketplace/sanila-world/contract.ts').includes("'themes'"))
 assert.ok(read('app/angelcare-marketplace/(protected)/admin/sanila/preview/page.tsx').includes('requireMarketplacePageContext'))
})

test('enterprise R1 activates ten native commercial compositions without changing publication authority',()=>{
 const registry=read('angelcare-marketplace/sanila-public/pageRegistry.tsx')
 const design=read('angelcare-marketplace/sanila-public/enterprise/design.ts')
 const enterprise=read('angelcare-marketplace/sanila-public/enterprise/Enterprise.tsx')
 const shell=read('angelcare-marketplace/sanila-public/components/SanilaShell.tsx')
 for(const [route,symbol] of Object.entries({accueil:'Home',produit:'Product',fonctionnalites:'Features',direction:'Direction',administration:'Administration',admissions:'Admissions',presences:'Attendance',pedagogie:'Pedagogy',finance:'Finance',paie:'Payroll'})){
  assert.ok(registry.includes(route+': Enterprise'+symbol))
  assert.ok(enterprise.includes('export function Enterprise'+symbol+'()'))
  assert.ok(design.includes(route+':['))
 }
 for(const protectedRoute of ['demonstration: DemoPage','contact: ContactPage',"'creer-mon-etablissement': OnboardingPage",'connexion: AccessPage'])assert.ok(registry.includes(protectedRoute))
 assert.ok(shell.includes('EnterpriseHeader as SanilaHeader'))
 assert.ok(shell.includes('EnterpriseFooter as SanilaFooter'))
 assert.ok(publicPage.includes('published?<SanilaPublishedPage'))
 assert.ok(publicPage.includes('shell.header?<SanilaHeader'))
 assert.ok(publicPage.includes('shell.footer?<SanilaFooter'))
 for(const old of ['/sanila/gateway/','/sanila/parent-login/','/sanila/staff-login/','/sanila/teacher-login/','/sanila/student-login/','SanilaPublic.module.css','SanilaExperience','SanilaVisualSystems'])assert.ok(!enterprise.includes(old),'Legacy visual reference: '+old)
 assert.ok(enterprise.includes('Exemple fictif'))
})

test('enterprise batch 2 replaces exactly the next ten native storefronts',()=>{
 const registry=read('angelcare-marketplace/sanila-public/pageRegistry.tsx')
 const batch=read('angelcare-marketplace/sanila-public/enterprise/Batch2.tsx')
 const data=read('angelcare-marketplace/sanila-public/enterprise/batch2-data.ts')
 for(const [route,symbol] of Object.entries({"transport":"Transport","communication":"Communication","bibliotheque":"Library","inventaire":"Inventory","reclamations":"Claims","rapports":"Reports","solutions":"Solutions","solutions/creches-maternelles":"Nursery","solutions/ecoles-privees":"PrivateSchool","solutions/groupes-scolaires":"SchoolGroup"})){
  assert.ok(registry.includes((route.includes('/')?"'"+route+"'":route)+': Enterprise'+symbol))
  assert.ok(batch.includes('export function Enterprise'+symbol+'()'))
  assert.ok(data.includes('"'+route+'"'))
 }
 for(const x of ['data-sanila-b2-metrics','data-sanila-b2-workflow','data-sanila-example','data-sanila-b2-capabilities','Exemple fictif'])assert.ok(batch.includes(x))
 for(const old of ['/sanila/gateway/','/sanila/parent-login/','/sanila/staff-login/','/sanila/teacher-login/','/sanila/student-login/'])assert.ok(!batch.includes(old))
})

test('final nine native bodies use new enterprise compositions while preserving locked forms and portal destinations',()=>{
 const batch=read('angelcare-marketplace/sanila-public/enterprise/Batch3.tsx')
 for(const n of ["Security","Implementation","Pricing","Resources","FAQ","Demo","Contact","Onboarding","Access"]){
  assert.ok(read('angelcare-marketplace/sanila-public/pages/'+n+'Page.tsx').includes('Enterprise'+n+' as '+n+'Page'))
  assert.ok(batch.includes('export function Enterprise'+n+'()'))
 }
 for(const n of ['Demo','Contact','Onboarding']){
  const f=read('angelcare-marketplace/sanila-public/Sanila'+n+'Form.tsx')
  assert.ok(f.includes('/api/angelcare-marketplace/public/inquiries'))
  assert.ok(f.includes('batch3-forms.module.css'))
  assert.ok(batch.includes('<Sanila'+n+'Form/>'))
 }
 assert.ok(batch.includes('href={r.href}'))
 assert.ok(batch.includes('CUSTOMER_ACCESS.map'))
 assert.ok(batch.includes('Sur proposition'))
 assert.ok(publicPage.includes('published?<SanilaPublishedPage'))
 assert.ok(publicPage.includes('SANILA_LOCKED_ROUTES'))
})
