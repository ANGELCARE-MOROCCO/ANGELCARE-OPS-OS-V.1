const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('R14 installs transactionally without preinstalled R13, reruns, and counts only accepted rows',async()=>{
 const db=new PGlite();
 try{
 await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create table public.angelcare_marketplace_live_experience_interactions(id uuid primary key,event_type text not null,session_key text,pathname text not null,device_class text,metadata jsonb not null default '{}',created_at timestamptz not null default now());");
 const idx=read('scripts/install-store-xray-r14-indexes.sql'),install=read('supabase/migrations/20261205030300_angelcare_xray_r14.sql');
 await db.exec(idx);await db.exec(install);await db.exec(install);
 await db.exec("select public.angelcare_xray_page_signal_r14('FR');select public.angelcare_xray_origin_signal_r14('FR');insert into public.angelcare_marketplace_live_experience_interactions(id,event_type,session_key,pathname,device_class,metadata) values('00000000-0000-4000-8000-000000000001','xray_heartbeat','fixture-session','/angelcare-marketplace/fr','desktop','{\"network\":{\"countryCode\":\"FR\"}}') on conflict do nothing;insert into public.angelcare_marketplace_live_experience_interactions(id,event_type,session_key,pathname) values('00000000-0000-4000-8000-000000000001','xray_heartbeat','fixture-session','/angelcare-marketplace/fr') on conflict do nothing;");
 const h=(await db.query('select public.angelcare_xray_health_r14(30) as h')).rows[0].h;
 assert.equal(Number(h.eventsWindow),1);assert.equal(Number(h.pageSignals),1);assert.equal(Number(h.originRequests),1);
 assert.equal(Number((await db.query('select sum(n) as n from public.ac_xray_r14_events')).rows[0].n),1);
 assert.equal((await db.query("select public.angelcare_xray_ledger_r14(30,'events',null,null,'FR','','') as l")).rows[0].l.rows.length,1);
 await db.exec(read('scripts/verify-store-xray-r14.sql'));
 }finally{await db.close()}
});
