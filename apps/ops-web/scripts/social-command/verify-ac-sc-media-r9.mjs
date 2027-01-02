import assert from 'node:assert/strict'
import { mkdtemp, readFile, unlink, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash,createHmac,randomUUID } from 'node:crypto'
import { spawn,execFileSync } from 'node:child_process'
import { createServer } from 'node:net'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
const app=new URL('../../',import.meta.url).pathname
for(const file of ['storage','repository','media-continuity','media-recovery-tick','media-resolver','media-placement-contract','media-bulk-placement','media-vault','publishing','meta']){
  stripTypeScriptTypes(readFileSync(join(app,'lib/social-command',file+'.ts'),'utf8'),{mode:'strip'})
}
const contract=stripTypeScriptTypes(readFileSync(join(app,'lib/social-command/media-placement-contract.ts'),'utf8'),{mode:'strip'})
const {legacyMediaFormatAssignments,collectionFormat}=await import('data:text/javascript;base64,'+Buffer.from(contract).toString('base64'))
const campaign=randomUUID(),other=randomUUID(),asset=randomUUID(),collection=randomUUID()
assert.equal(collectionFormat({name:'Custom',format:'Stories'}),'story')
assert.equal(collectionFormat({name:'Home & Family Solutions - Posts'}),'post')
assert.deepEqual(legacyMediaFormatAssignments({campaign_id:campaign,metadata:{authorized_publication_formats:['story']},collections:[{id:collection,name:'Home & Family Solutions - Posts',campaign_id:campaign,status:'active'},{name:'Other - Reels',campaign_id:other,status:'archived'}]}),[{campaign_id:campaign,format:'post',collection_id:collection},{campaign_id:campaign,format:'story',collection_id:null}])
console.log('ASSIGNMENT_CONTRACT_FIXTURES: PASS')
const root=await mkdtemp(join(tmpdir(),'ac-sc-r9-fixture-'))
const secret=randomUUID(),admin=randomUUID()
const socket=createServer();await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));const base=`http://127.0.0.1:${port}`
const server=spawn(process.execPath,[join(app,'bridge/social-command-media-gateway/server.js')],{env:{...process.env,SOCIAL_COMMAND_MEDIA_ROOT:root,SOCIAL_COMMAND_MEDIA_GATEWAY_HOST:'127.0.0.1',SOCIAL_COMMAND_MEDIA_GATEWAY_PORT:String(port),SOCIAL_COMMAND_MEDIA_SIGNING_SECRET:secret,SOCIAL_COMMAND_MEDIA_GATEWAY_ADMIN_TOKEN:admin,SOCIAL_COMMAND_MEDIA_MIN_FREE_BYTES:'0'},stdio:'ignore'})
const token=(payload)=>{const body=Buffer.from(JSON.stringify({...payload,exp:Date.now()+90000})).toString('base64url');return body+'.'+createHmac('sha256',secret).update(body).digest('base64url')}
const post=(route,body)=>fetch(base+route,{method:'POST',headers:{'x-social-media-admin-token':admin,'content-type':'application/json'},body:JSON.stringify(body)})
try{
  for(let i=0;i<50;i++){try{if((await fetch(base+'/health')).ok)break}catch{};await new Promise(r=>setTimeout(r,100))}
  const file=join(root,'fixture.png');execFileSync(process.env.SOCIAL_COMMAND_MEDIA_FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=64x64','-frames:v','1','-threads','1',file]);const binary=await readFile(file),sha=createHash('sha256').update(binary).digest('hex')
  const upload=()=>fetch(`${base}/upload/${asset}?token=${token({kind:'upload',assetId:asset,filename:'fixture.png',mimeType:'image/png',maxBytes:binary.length})}`,{method:'PUT',headers:{'content-type':'image/png'},body:binary})
  assert.equal((await upload()).status,201);assert.equal((await upload()).status,201)
  const expected={expectedStorageKey:`assets/${asset}/fixture.png`,expectedFilename:'fixture.png',expectedSha256:sha,expectedBytes:binary.length,expectedMime:'image/png'}
  let r=await post(`/admin/assets/${asset}/verify`,expected);assert.equal(r.status,200);assert.equal((await r.json()).data.binaryVerified,true)
  await unlink(join(root,'.metadata',asset+'.json'))
  r=await post(`/admin/assets/${asset}/verify`,expected);assert.equal(r.status,200);assert.equal((await r.json()).data.metadata.recoveredReceipt,true)
  r=await post(`/admin/assets/${asset}/verify`,{...expected,expectedStorageKey:`assets/${asset}/obsolete.png`});assert.equal(r.status,200);assert.equal((await r.json()).data.storageKey,expected.expectedStorageKey)
  r=await post(`/admin/assets/${asset}/verify`,{...expected,expectedSha256:'0'.repeat(64)});assert.equal(r.status,409)
  r=await post(`/admin/assets/${asset}/verify`,{...expected,expectedStorageKey:`assets/${other}/fixture.png`});assert.equal(r.status,409)
  for(const format of ['post','story','carousel']){
    r=await post(`/admin/assets/${asset}/prepare`,{...expected,format});assert.equal(r.status,200,JSON.stringify(await r.clone().json()));const d=(await r.json()).data;assert.equal(d.mimeType,'image/jpeg')
    const url=`${base}/media/${asset}/${d.variant}?token=${token({kind:'delivery',assetId:asset,variant:d.variant})}`
    const head=await fetch(url,{method:'HEAD'});assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),d.sizeBytes)
    const bytes=Buffer.from(await(await fetch(url)).arrayBuffer());assert.equal(createHash('sha256').update(bytes).digest('hex'),d.sha256)
    assert.equal((await fetch(url.replace(d.variant,'0'.repeat(64)+'.jpg'))).status,403)
  }
  assert.equal(createHash('sha256').update(await readFile(join(root,'assets',asset,'fixture.png'))).digest('hex'),sha)
  const originalUrl=`${base}/media/${asset}/fixture.png?token=${token({kind:'delivery',assetId:asset})}`
  assert.equal((await fetch(originalUrl,{headers:{range:'bytes=0-0'}})).status,206)
  await unlink(join(root,'assets',asset,'fixture.png'));r=await post(`/admin/assets/${asset}/verify`,expected);assert.equal(r.status,404);assert.equal((await r.json()).code,'MEDIA_BINARY_NOT_FOUND')
  console.log('ISOLATED_GATEWAY: PASS; immutable upload, SHA-256, receipt repair, cross-asset denial, three format derivatives, signed delivery, missing-file detection')
}finally{server.kill();await new Promise(resolve=>{if(server.exitCode!==null)resolve();else server.once('exit',resolve)});await rm(root,{recursive:true,force:true})}
console.log('PRODUCTION_REQUESTS=0 BUILD=0')
