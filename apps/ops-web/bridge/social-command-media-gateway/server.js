'use strict'
const http = require('node:http')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const { pipeline } = require('node:stream/promises')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const exec = promisify(execFile)

const PORT = Number(process.env.SOCIAL_COMMAND_MEDIA_GATEWAY_PORT || 8789)
const HOST = process.env.SOCIAL_COMMAND_MEDIA_GATEWAY_HOST || '0.0.0.0'
const ROOT = path.resolve(process.env.SOCIAL_COMMAND_MEDIA_ROOT || 'D:\\AngelCareData\\SocialCommand')
const SIGNING_SECRET = String(process.env.SOCIAL_COMMAND_MEDIA_SIGNING_SECRET || '')
const ADMIN_TOKEN = String(process.env.SOCIAL_COMMAND_MEDIA_GATEWAY_ADMIN_TOKEN || '')
const ALLOWED_ORIGIN = String(process.env.SOCIAL_COMMAND_MEDIA_ALLOWED_ORIGIN || '').replace(/\/$/, '')
const DEFAULT_MAX_BYTES = Number(process.env.SOCIAL_COMMAND_MEDIA_MAX_BYTES || 1024 * 1024 * 1024)
const MIN_FREE_BYTES = Number(process.env.SOCIAL_COMMAND_MEDIA_MIN_FREE_BYTES || 10 * 1024 * 1024 * 1024)
const TEMP_RETENTION_HOURS = Number(process.env.SOCIAL_COMMAND_MEDIA_TEMP_RETENTION_HOURS || 24)
const ALLOWED_MIME = new Set((process.env.SOCIAL_COMMAND_MEDIA_ALLOWED_MIME || 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime').split(',').map(v=>v.trim()).filter(Boolean))

if (!SIGNING_SECRET || !ADMIN_TOKEN) {
  console.error('SOCIAL_COMMAND_MEDIA_SIGNING_SECRET and SOCIAL_COMMAND_MEDIA_GATEWAY_ADMIN_TOKEN are required')
  process.exit(1)
}

const dirs = {
  assets: path.join(ROOT,'assets'),
  thumbnails: path.join(ROOT,'thumbnails'),
  temporary: path.join(ROOT,'temporary'),
  archive: path.join(ROOT,'archive'),
  metadata: path.join(ROOT,'.metadata')
}
for (const dir of Object.values(dirs)) fs.mkdirSync(dir,{recursive:true})

function json(res,status,payload,extra={}) {
  res.writeHead(status,{...corsHeaders(),...extra,'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'})
  res.end(JSON.stringify(payload))
}
function corsHeaders() {
  return {
    'access-control-allow-origin': ALLOWED_ORIGIN || '*',
    'access-control-allow-methods':'GET,HEAD,PUT,POST,DELETE,OPTIONS',
    'access-control-allow-headers':'content-type,content-length,x-social-media-admin-token',
    'access-control-expose-headers':'content-length,content-range,accept-ranges'
  }
}
function safeId(value){return String(value||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,100)}
function safeName(value){
  const raw=path.basename(String(value||'asset')).normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
  const clean=raw.replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,160)
  return clean || 'asset'
}
function b64urlDecode(s){return Buffer.from(String(s),'base64url')}
function verifySigned(token,kind,assetId){
  const [body,sig]=String(token||'').split('.')
  if(!body||!sig) throw new Error('invalid signed token')
  const expected=crypto.createHmac('sha256',SIGNING_SECRET).update(body).digest('base64url')
  if(sig.length!==expected.length || !crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected))) throw new Error('invalid signature')
  const payload=JSON.parse(b64urlDecode(body).toString('utf8'))
  if(payload.kind!==kind) throw new Error('wrong token kind')
  if(assetId && safeId(payload.assetId)!==safeId(assetId)) throw new Error('asset mismatch')
  if(!Number.isFinite(Number(payload.exp)) || Date.now()>Number(payload.exp)) throw new Error('token expired')
  return payload
}
function metadataPath(assetId){return path.join(dirs.metadata,`${safeId(assetId)}.json`)}
function assetDir(assetId){return path.join(dirs.assets,safeId(assetId))}
async function readMeta(assetId){return JSON.parse(await fsp.readFile(metadataPath(assetId),'utf8'))}
async function writeMeta(assetId,meta){
  const target=metadataPath(assetId),tmp=target+'.'+crypto.randomUUID()+'.tmp'
  try{await fsp.writeFile(tmp,JSON.stringify(meta,null,2),{encoding:'utf8',flag:'wx'});await fsp.rename(tmp,target)}finally{await fsp.rm(tmp,{force:true}).catch(()=>{})}
}
const assetLocks=new Map()
async function locked(id,fn){
  const prior=assetLocks.get(id)||Promise.resolve();let done
  const next=new Promise(resolve=>done=resolve);assetLocks.set(id,next)
  await prior
  try{return await fn()}finally{done();if(assetLocks.get(id)===next)assetLocks.delete(id)}
}
function fault(code,statusCode=409){return Object.assign(new Error(code),{code,statusCode})}
function nativeId(id){if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))throw fault('MEDIA_INVALID_ASSET_ID',400);return id}
async function scopedFile(id,key){
  if(typeof key!=='string'||!key.startsWith(`assets/${id}/`)||key.split('/').length!==3||!key.split('/')[2]||/[\\]/.test(key)||['.','..'].includes(key.split('/')[2]))throw fault('MEDIA_STORAGE_PATH_MISMATCH')
  const file=path.join(ROOT,...key.split('/'))
  const rootReal=await fsp.realpath(ROOT),assetsReal=await fsp.realpath(dirs.assets),directory=await fsp.realpath(assetDir(id))
  if(assetsReal!==path.join(rootReal,'assets')||directory!==path.join(assetsReal,id))throw fault('MEDIA_STORAGE_PATH_MISMATCH')
  const real=await fsp.realpath(file)
  if(real!==path.join(directory,key.split('/')[2]))throw fault('MEDIA_STORAGE_PATH_MISMATCH')
  const st=await fsp.stat(real);if(!st.isFile())throw fault('MEDIA_BINARY_NOT_FOUND',404)
  return {file:real,st}
}
async function readBody(req){let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>16384)throw fault('MEDIA_INVALID_REQUEST',413);chunks.push(chunk)}try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw fault('MEDIA_INVALID_REQUEST',400)}}
const hashCache=new Map()
async function hashOriginal(file,st){
  const k=file+'|'+st.size+'|'+st.mtimeMs+'|'+st.ctimeMs
  if(hashCache.has(k))return hashCache.get(k)
  const hash=await sha256File(file),after=await fsp.stat(file)
  if(after.size!==st.size||after.mtimeMs!==st.mtimeMs||after.ctimeMs!==st.ctimeMs)throw fault('MEDIA_BINARY_CHANGED')
  if(hashCache.size>=512)hashCache.delete(hashCache.keys().next().value);hashCache.set(k,hash);return hash
}
async function verifyOriginal(id,expected){
  nativeId(id)
  const size=Number(expected.expectedBytes),hash=String(expected.expectedSha256||'').toLowerCase(),mime=String(expected.expectedMime||'').toLowerCase()
  if(!Number.isSafeInteger(size)||size<=0||!ALLOWED_MIME.has(mime)||(!/^[a-f0-9]{64}$/.test(hash)&&!(expected.allowIncomplete===true&&!hash)))throw fault('MEDIA_EXPECTED_IDENTITY_REQUIRED',400)
  let meta=null;try{meta=await readMeta(id)}catch(e){if(e.code!=='ENOENT'&&!(e instanceof SyntaxError))throw e}
  let key=expected.expectedStorageKey||meta?.storageKey
  if(!key&&expected.allowIncomplete===true){const name=safeName(expected.expectedFilename);key=`assets/${id}/${name}`}
  const priorKey=key
  let original
  try{if(!key)throw Object.assign(new Error('missing key'),{code:'ENOENT'});original=await scopedFile(id,key)}catch(e){
    if(e.code!=='ENOENT')throw e
    // Only the exact asset directory; never a global scan or another asset.
    if(!hash)throw fault('MEDIA_BINARY_NOT_FOUND',404)
    let entries;try{entries=await fsp.readdir(assetDir(id),{withFileTypes:true})}catch(e){if(e.code==='ENOENT')throw fault('MEDIA_BINARY_NOT_FOUND',404);throw e}
    const files=entries.filter(x=>x.isFile());if(files.length>32)throw fault('MEDIA_RECOVERY_DIRECTORY_LIMIT')
    const matches=[]
    for(const entry of files){
      const candidate=`assets/${id}/${entry.name}`
      const current=await scopedFile(id,candidate)
      if(current.st.size===size&&await detectMime(current.file)===mime&&await hashOriginal(current.file,current.st)===hash)matches.push({candidate,current})
    }
    if(matches.length!==1)throw fault(matches.length?'MEDIA_RECOVERY_AMBIGUOUS':'MEDIA_BINARY_NOT_FOUND',matches.length?409:404)
    key=matches[0].candidate;original=matches[0].current
  }
  if(original.st.size!==size)throw fault('MEDIA_BINARY_SIZE_MISMATCH')
  const actualMime=await detectMime(original.file);if(actualMime!==mime)throw fault('MEDIA_BINARY_MIME_MISMATCH')
  const actualHash=await hashOriginal(original.file,original.st)
  if(hash&&actualHash!==hash)throw fault('MEDIA_BINARY_HASH_MISMATCH')
  const name=key.split('/')[2]
  if(meta&&(meta.assetId!==id||meta.sha256!==actualHash||meta.sizeBytes!==size||meta.mimeType!==mime||![priorKey,key,expected.expectedStorageKey].includes(meta.storageKey)))throw fault('MEDIA_GATEWAY_METADATA_CONFLICT')
  if(!meta||meta.storageKey!==key||meta.safeFilename!==name){
    meta={...meta,assetId:id,storageKey:key,safeFilename:name,mimeType:mime,sizeBytes:size,sha256:actualHash,createdAt:meta?.createdAt||new Date().toISOString(),metadata:{...meta?.metadata,recoveredReceipt:true}};await writeMeta(id,meta)
  }
  return {meta:{...meta,binaryVerified:true},file:original.file}
}
let conversions=0
async function prepareOriginal(id,expected){
  const {meta,file}=await verifyOriginal(id,expected)
  const format=expected.format,image=meta.mimeType.startsWith('image/')
  if(!['post','story','reel','carousel'].includes(format))throw fault('MEDIA_INVALID_FORMAT',400)
  if(format==='reel'&&image)throw fault('MEDIA_REEL_REQUIRES_VIDEO',422)
  const vertical=format==='story'||format==='reel'||!image
  const [width,height]=vertical?[1080,1920]:format==='carousel'?[1080,1080]:[1080,1350]
  const ext=image?'jpg':'mp4',variant=crypto.createHash('sha256').update(`${meta.sha256}|r9|${width}x${height}|${ext}`).digest('hex')+'.'+ext
  const dir=path.join(assetDir(id),'.variants');await fsp.mkdir(dir,{recursive:true})
  if(await fsp.realpath(dir)!==dir)throw fault('MEDIA_STORAGE_PATH_MISMATCH')
  const final=path.join(dir,variant)
  let stat;try{stat=await fsp.stat(final)}catch(e){if(e.code!=='ENOENT')throw e}
  if(!stat){
    const disk=await diskUsage();if(disk.freeBytes!=null&&disk.freeBytes-Math.max(meta.sizeBytes*2,64*1024*1024)<MIN_FREE_BYTES)throw fault('MEDIA_CONVERSION_STORAGE_RESERVE',507)
    if(conversions>=2)throw fault('MEDIA_CONVERSION_BUSY',503)
    conversions++
    const tmp=path.join(dir,crypto.randomUUID()+'.'+ext)
    try{
      const filter=`scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1`
      const args=['-nostdin','-hide_banner','-loglevel','error','-i',file,'-map','0:v:0','-vf',filter]
      if(image)args.push('-frames:v','1','-q:v','2','-threads','1')
      else args.push('-map','0:a:0?','-c:v','libx264','-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','128k','-movflags','+faststart','-threads','2')
      args.push('-n',tmp)
      try{await exec(process.env.SOCIAL_COMMAND_MEDIA_FFMPEG||'ffmpeg',args,{timeout:120000,maxBuffer:1024*1024,windowsHide:true})}catch(e){throw fault(e.code==='ENOENT'?'MEDIA_CONVERTER_NOT_INSTALLED':'MEDIA_CONVERSION_FAILED',503)}
      if(await detectMime(tmp)!==(image?'image/jpeg':'video/mp4'))throw fault('MEDIA_CONVERSION_INVALID_OUTPUT')
      await fsp.rename(tmp,final)
    }finally{conversions--;await fsp.rm(tmp,{force:true}).catch(()=>{})}
    stat=await fsp.stat(final)
  }
  if(!stat.isFile()||stat.size<=0||await fsp.realpath(final)!==final||await detectMime(final)!==(image?'image/jpeg':'video/mp4'))throw fault('MEDIA_CONVERSION_INVALID_OUTPUT')
  return {assetId:id,sourceSha256:meta.sha256,variant,mimeType:image?'image/jpeg':'video/mp4',sizeBytes:stat.size,sha256:await hashOriginal(final,stat)}
}
function isAdmin(req){
  const provided=String(req.headers['x-social-media-admin-token']||'')
  if(!provided || provided.length!==ADMIN_TOKEN.length) return false
  return crypto.timingSafeEqual(Buffer.from(provided),Buffer.from(ADMIN_TOKEN))
}
async function sha256File(file){
  const hash=crypto.createHash('sha256'); await pipeline(fs.createReadStream(file),hash); return hash.digest('hex')
}
async function detectMime(file){
  const handle=await fsp.open(file,'r')
  try{
    const buf=Buffer.alloc(32);const {bytesRead}=await handle.read(buf,0,buf.length,0);const b=buf.subarray(0,bytesRead)
    if(b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return 'image/jpeg'
    if(b.length>=8&&b.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])))return 'image/png'
    if(b.length>=12&&b.subarray(0,4).toString('ascii')==='RIFF'&&b.subarray(8,12).toString('ascii')==='WEBP')return 'image/webp'
    if(b.length>=12&&b.subarray(4,8).toString('ascii')==='ftyp')return b.subarray(8,12).toString('ascii')==='qt  '?'video/quicktime':'video/mp4'
    return null
  }finally{await handle.close()}
}
function allowedExtensionForMime(filename,mime){
  const ext=path.extname(filename).toLowerCase()
  const allowed={
    'image/jpeg':['.jpg','.jpeg'], 'image/png':['.png'], 'image/webp':['.webp'],
    'video/mp4':['.mp4','.m4v'], 'video/quicktime':['.mov','.qt'],
  }
  return (allowed[mime]||[]).includes(ext)
}
async function diskUsage(){
  try {
    const stat=await fsp.statfs(ROOT)
    const freeBytes=Number(stat.bavail)*Number(stat.bsize)
    const totalBytes=Number(stat.blocks)*Number(stat.bsize)
    const usedBytes=Math.max(0,totalBytes-freeBytes)
    const freeRatio=totalBytes>0?freeBytes/totalBytes:null
    return {freeBytes,totalBytes,usedBytes,freeRatio}
  } catch { return {freeBytes:null,totalBytes:null,usedBytes:null,freeRatio:null} }
}
async function listTemporaryFiles(){
  try{return (await fsp.readdir(dirs.temporary,{withFileTypes:true})).filter(entry=>entry.isFile()).length}catch{return 0}
}
async function cleanupTemporaryFiles(){
  const cutoff=Date.now()-Math.max(1,TEMP_RETENTION_HOURS)*60*60*1000
  let removed=0,kept=0
  let entries=[]
  try{entries=await fsp.readdir(dirs.temporary,{withFileTypes:true})}catch{return {removed,kept}}
  for(const entry of entries){
    if(!entry.isFile())continue
    const target=path.join(dirs.temporary,entry.name)
    try{const st=await fsp.stat(target);if(st.mtimeMs<cutoff){await fsp.rm(target,{force:true});removed++}else kept++}catch{}
  }
  return {removed,kept}
}
async function handleUpload(req,res,assetId,url){
  let claims
  try{claims=verifySigned(url.searchParams.get('token'),'upload',assetId)}catch(e){return json(res,403,{ok:false,error:e.message})}
  if(req.method!=='PUT') return json(res,405,{ok:false,error:'PUT required'})
  const contentType=String(req.headers['content-type']||claims.mimeType||'application/octet-stream').split(';')[0].trim().toLowerCase()
  if(!ALLOWED_MIME.has(contentType)) return json(res,415,{ok:false,error:`Unsupported media type: ${contentType}`})
  const declared=Number(req.headers['content-length']||0)
  const maxBytes=Math.min(Number(claims.maxBytes||DEFAULT_MAX_BYTES),DEFAULT_MAX_BYTES)
  if(declared && declared>maxBytes) return json(res,413,{ok:false,error:'File exceeds allowed size'})
  const disk=await diskUsage()
  if(disk.freeBytes!=null && disk.freeBytes-Math.max(0,declared)<MIN_FREE_BYTES) return json(res,507,{ok:false,error:'Windows media vault free-space reserve would be violated'})
  const id=safeId(assetId); if(!id) return json(res,400,{ok:false,error:'Invalid asset id'})
  const name=safeName(claims.filename)
  const dir=assetDir(id); await fsp.mkdir(dir,{recursive:true})
  const tmp=path.join(dirs.temporary,`${id}-${crypto.randomUUID()}.part`)
  const final=path.join(dir,name)
  let bytes=0
  req.on('data',chunk=>{bytes+=chunk.length;if(bytes>maxBytes) req.destroy(new Error('File exceeds allowed size'))})
  try {
    await pipeline(req,fs.createWriteStream(tmp,{flags:'wx'}))
    if(bytes>maxBytes) throw new Error('File exceeds allowed size')
    const diskAfterUpload=await diskUsage()
    if(diskAfterUpload.freeBytes!=null && diskAfterUpload.freeBytes<MIN_FREE_BYTES) {
      const reserveError=new Error('Windows media vault free-space reserve was reached during upload')
      reserveError.statusCode=507
      throw reserveError
    }
    const detectedMime=await detectMime(tmp)
    if(!detectedMime||!ALLOWED_MIME.has(detectedMime)) throw new Error('Media signature is not supported')
    if(detectedMime!==contentType) throw new Error(`Media signature does not match declared MIME (${detectedMime} != ${contentType})`)
    if(!allowedExtensionForMime(name,detectedMime)) throw new Error(`File extension does not match media type ${detectedMime}`)
    const digest=await sha256File(tmp)
    let previous=null;try{previous=await readMeta(id)}catch(e){if(e.code!=='ENOENT')throw e}
    if(previous&&(previous.storageKey!==`assets/${id}/${name}`||previous.sha256!==digest||previous.sizeBytes!==bytes))throw fault('MEDIA_UPLOAD_IDENTITY_CONFLICT')
    try{await fsp.link(tmp,final)}catch(e){if(e.code!=='EEXIST')throw e;const st=await fsp.stat(final);if(st.size!==bytes||await sha256File(final)!==digest)throw fault('MEDIA_UPLOAD_IDENTITY_CONFLICT')}
    await fsp.rm(tmp,{force:true})
    const meta=previous||{assetId:id,storageKey:`assets/${id}/${name}`,safeFilename:name,mimeType:contentType,sizeBytes:bytes,sha256:digest,actorUserId:String(claims.actorUserId||''),createdAt:new Date().toISOString(),metadata:{windowsRootLabel:path.parse(ROOT).root}}
    await writeMeta(id,meta)
    return json(res,201,{ok:true,data:meta})
  } catch(e){await fsp.rm(tmp,{force:true}).catch(()=>{});return json(res,Number(e.statusCode)|| (e.message.includes('exceeds')?413:500),{ok:false,error:e.message})}
}
async function handleDelivery(req,res,assetId,url){
  let claim;try{claim=verifySigned(url.searchParams.get('token'),'delivery',assetId)}catch(e){return json(res,403,{ok:false,error:e.message})}
  const id=nativeId(assetId)
  let meta;try{meta=await readMeta(id)}catch{return json(res,404,{ok:false,error:'Asset not found'})}
  if(meta.assetId!==id)return json(res,409,{ok:false,error:'MEDIA_GATEWAY_METADATA_CONFLICT'})
  let file,st
  try{
    if(claim.variant){
      if(!/^[a-f0-9]{64}\.(jpg|mp4)$/.test(claim.variant)||url.pathname.split('/').at(-1)!==claim.variant)throw fault('MEDIA_INVALID_VARIANT',403)
      const parent=await fsp.realpath(assetDir(id));const dir=path.join(parent,'.variants');file=path.join(dir,claim.variant)
      if(parent!==path.join(await fsp.realpath(dirs.assets),id)||await fsp.realpath(file)!==file)throw fault('MEDIA_STORAGE_PATH_MISMATCH',403)
      st=await fsp.stat(file);meta={...meta,mimeType:claim.variant.endsWith('.jpg')?'image/jpeg':'video/mp4'}
    }else{const original=await scopedFile(id,meta.storageKey);file=original.file;st=original.st;if(st.size!==meta.sizeBytes)throw fault('MEDIA_BINARY_SIZE_MISMATCH')}
    if(!st.isFile())throw fault('MEDIA_BINARY_NOT_FOUND',404)
  }catch(e){return json(res,e.statusCode||404,{ok:false,code:e.code||'MEDIA_BINARY_NOT_FOUND'})}
  const range=req.headers.range
  const base={'content-type':meta.mimeType||'application/octet-stream','accept-ranges':'bytes','cache-control':'private, max-age=300',...corsHeaders()}
  if(req.method==='HEAD'){res.writeHead(200,{...base,'content-length':String(st.size)});return res.end()}
  if(range){
    const m=/bytes=(\d*)-(\d*)/.exec(range)
    if(!m){res.writeHead(416,{...base,'content-range':`bytes */${st.size}`});return res.end()}
    let start=m[1]?Number(m[1]):0; let end=m[2]?Number(m[2]):st.size-1
    if(start>st.size-1||end<start){res.writeHead(416,{...base,'content-range':`bytes */${st.size}`});return res.end()}
    end=Math.min(end,st.size-1)
    res.writeHead(206,{...base,'content-range':`bytes ${start}-${end}/${st.size}`,'content-length':String(end-start+1)})
    return fs.createReadStream(file,{start,end}).pipe(res)
  }
  res.writeHead(200,{...base,'content-length':String(st.size)})
  fs.createReadStream(file).pipe(res)
}

const server=http.createServer(async(req,res)=>{
  try{
    if(req.method==='OPTIONS'){res.writeHead(204,corsHeaders());return res.end()}
    const url=new URL(req.url,`http://${req.headers.host||'localhost'}`)
    const parts=url.pathname.split('/').filter(Boolean)
    if(url.pathname==='/health'){
      const disk=await diskUsage();const temporaryFiles=await listTemporaryFiles();const warnings=[]
      if(disk.freeBytes!=null&&disk.freeBytes<MIN_FREE_BYTES)warnings.push('free_space_below_reserve')
      return json(res,200,{ok:true,data:{service:'angelcare-social-command-media-gateway',healthy:warnings.length===0,rootLabel:path.parse(ROOT).root||'windows',freeBytes:disk.freeBytes,totalBytes:disk.totalBytes,usedBytes:disk.usedBytes,freeRatio:disk.freeRatio,minFreeBytes:MIN_FREE_BYTES,temporaryFiles,warnings,serverTime:new Date().toISOString()}})
    }
    if(parts[0]==='upload'&&parts[1]) return await locked(nativeId(parts[1]),()=>handleUpload(req,res,parts[1],url))
    if(parts[0]==='media'&&parts[1]){if(!['GET','HEAD'].includes(req.method))return json(res,405,{ok:false,error:'GET or HEAD required'});return await handleDelivery(req,res,parts[1],url)}
    if(parts[0]==='admin'&&parts[1]==='maintenance'){
      if(!isAdmin(req)) return json(res,401,{ok:false,error:'Admin token required'})
      if(req.method!=='POST') return json(res,405,{ok:false,error:'POST required'})
      const cleanup=await cleanupTemporaryFiles();const disk=await diskUsage();return json(res,200,{ok:true,data:{cleanup,disk}})
    }
    if(parts[0]==='admin'&&parts[1]==='assets'&&parts[2]){
      if(!isAdmin(req)) return json(res,401,{ok:false,error:'Admin token required'})
      const id=nativeId(parts[2])
      if(req.method==='POST'&&['verify','prepare'].includes(parts[3])){
        const expected=await readBody(req)
        const result=await locked(id,async()=>parts[3]==='verify'?(await verifyOriginal(id,expected)).meta:await prepareOriginal(id,expected))
        return json(res,200,{ok:true,data:result})
      }
      if(req.method==='GET'){try{return json(res,200,{ok:true,data:await readMeta(id)})}catch{return json(res,404,{ok:false,error:'Asset not found'})}}
      if(req.method==='DELETE'){
        await fsp.rm(assetDir(id),{recursive:true,force:true});await fsp.rm(metadataPath(id),{force:true});return json(res,200,{ok:true,data:{deleted:true,assetId:id}})
      }
    }
    return json(res,404,{ok:false,error:'Not found'})
  } catch(e){return json(res,e.statusCode||500,{ok:false,code:/^[A-Z0-9_]+$/.test(e.code||'')?e.code:'MEDIA_GATEWAY_ERROR'})}
})
server.requestTimeout=15*60*1000
server.headersTimeout=65*1000
cleanupTemporaryFiles().catch(()=>{})
const maintenanceTimer=setInterval(()=>cleanupTemporaryFiles().catch(()=>{}),30*60*1000)
maintenanceTimer.unref?.()
server.listen(PORT,HOST,()=>console.log(`AngelCare Social Command Media Gateway listening on ${HOST}:${PORT} root=${ROOT}`))

