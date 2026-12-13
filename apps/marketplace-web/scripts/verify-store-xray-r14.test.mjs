import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const x='angelcare-marketplace/store-xray/'
const repo=read(x+'repository.ts'),telemetry=read(x+'MarketplaceTelemetry.tsx'),origin=read(x+'origin-r14.ts'),ui=read(x+'XrayLedgerR14.tsx'),sql=read('supabase/migrations/20261205030300_angelcare_xray_r14.sql'),route=read('app/api/angelcare-marketplace/analytics/xray/snapshot/route.ts')
test('R14 retains authenticated administrative read authority',()=>{assert.match(route,/requireMarketplaceApiContext\('marketplace\.analytics\.view'\)/);assert.match(route,/getXrayLedgerR14/);assert.match(sql,/from public,anon,authenticated/);assert.match(sql,/to service_role/)})
test('R14 uses indexed cursor paging and existing retained event authority',()=>{assert.match(sql,/\(created_at,id\)<\(p_before_at,p_before_id::uuid\)/);assert.match(sql,/limit 101/);assert.match(sql,/from public\.angelcare_marketplace_live_experience_interactions/);assert.match(ui,/Tout le registre conservé/);assert.match(repo,/input\.minutes===0\?0/)})
test('R14 distinguishes anonymous documents from browser signals and retains opt-out',()=>{assert.match(origin,/trackingAllowedOnPath/);assert.match(origin,/sec-gpc/);assert.match(origin,/next-router-prefetch/);assert.match(sql,/channel='browser'/);assert.match(sql,/channel='origin'/);assert.match(telemetry,/adultAllowedR18\(world\)/);assert.match(read(x+'adult-context-r18.ts'),/world==='kidflix'/)})
test('R14 acknowledges retries without duplicate ledger writes',()=>{assert.match(repo,/ignoreDuplicates:true/);assert.match(repo,/acknowledged: events.length/);assert.match(telemetry,/ack\.acknowledged/);assert.match(telemetry,/retryUntil/);assert.match(sql,/referencing new table as xray_inserted/);assert.match(sql,/floor\(random\(\)\*64\)/)})
