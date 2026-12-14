'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
test('Nano Flash SQL preserves old rows, supports four worlds, keeps triple formats and concurrency protections',async()=>{
 const {PGlite}=require('@electric-sql/pglite'),db=new PGlite();await db.waitReady;const root=path.resolve(__dirname,'..');
 try{
  await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;');
  for(const name of ['20261206193000_angelcare_promo_studio_r1.sql','20261212220000_angelcare_promo_studio_stadium_r1.sql'])await db.exec(fs.readFileSync(path.join(root,'supabase/migrations',name),'utf8'));
  const asset={id:randomUUID(),url:'/original-1920x60.svg',title:'Original Micro Flash'},motion={mode:'continuous',direction:'rtl',speed:60,items:{},inserts:[]};
  const entry=(world,format=10)=>({id:randomUUID(),world,slot:world==='sanila'?'accueil.after-header':'home.after-header',name:'Nano Flush',starts_at:'2026-01-01T00:00:00Z',ends_at:null,recurrence:'once',enabled:true,priority:100,format,effect:0,seconds:5,transition:'fade',loop:true,pause:true,cards:[[asset]],version:0,motion});
  const save=async rows=>(await db.query('SELECT ac_promo_save_r1($1::jsonb,$2)AS result',[JSON.stringify(rows),'ci-nano'])).rows[0].result;
  const micro=entry('angelcare',0),logo={...entry('angelcare',0),slot:'logo',motion:null};await save([micro,logo]);const logoBefore=(await db.query('SELECT to_jsonb(t)AS value FROM ac_promo_studio_r1 t WHERE id=$1',[logo.id])).rows[0].value;const before=(await db.query('SELECT to_jsonb(t)AS value FROM ac_promo_studio_r1 t WHERE id=$1',[micro.id])).rows[0].value;
  const sql=fs.readFileSync(path.join(root,'supabase/migrations/20261213022000_angelcare_promo_nano_flush_r2.sql'),'utf8');await db.exec(sql);await db.exec(sql);
  assert.deepEqual((await db.query('SELECT to_jsonb(t)AS value FROM ac_promo_studio_r1 t WHERE id=$1',[micro.id])).rows[0].value,before,'migration must not rewrite an existing exposure');
  const readySql=fs.readFileSync(path.join(root,'docs/PROMO_NANO_FLASH_R3_SQL.sql'),'utf8');await db.exec(readySql);await db.exec(readySql);
  assert.deepEqual((await db.query('SELECT to_jsonb(t)AS value FROM ac_promo_studio_r1 t WHERE id=$1',[logo.id])).rows[0].value,logoBefore,'logo data must remain identical');
  const compact=(await save([{...micro,format:10,version:before.version}]))[0];assert.deepEqual(compact.cards,micro.cards,'format switch reuses the exact original images');assert.equal(compact.starts_at,before.starts_at);assert.equal(compact.id,micro.id);assert.equal(compact.slot,micro.slot);
  for(const world of ['angelcare','kidflix','jobkix','sanila']){const e=entry(world),saved=(await save([e]))[0];assert.equal(saved.format,10);assert.deepEqual(saved.cards,[[asset]]);assert.deepEqual(saved.motion,motion);assert.equal(saved.version,1);assert.equal((await save([{...e,version:1}]))[0].version,2);await assert.rejects(save([{...e,version:1}]),/Concurrent edit/)}
  await assert.rejects(save([{...entry('angelcare'),format:11}]),/format_check/);
  await assert.rejects(save([{...entry('angelcare'),cards:[[asset],[asset],[asset]]}]),/Invalid card count/);
  await assert.rejects(save([{...entry('angelcare',8)}]),/Invalid card count/);
  for(const format of [8,9])assert.equal((await save([{...entry('angelcare',format),cards:[[asset],[asset],[asset]]}]))[0].format,format);
  const count=(await db.query('SELECT count(*)::int AS n FROM ac_promo_studio_r1')).rows[0].n;
  await assert.rejects(save([entry('jobkix'),{...entry('jobkix'),cards:[]}]),/Invalid card count/);assert.equal((await db.query('SELECT count(*)::int AS n FROM ac_promo_studio_r1')).rows[0].n,count,'failed batch rolls back entirely');
  assert.equal((await db.query("SELECT has_function_privilege('anon','ac_promo_save_r1(jsonb,text)','EXECUTE')AS allowed")).rows[0].allowed,false);
 }finally{await db.close()}
});
