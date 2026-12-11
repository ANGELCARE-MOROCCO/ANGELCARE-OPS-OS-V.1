'use strict';
// Exercise the actual cover route and native delivery helper with a private-LAN DNS fixture.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{EventEmitter}=require('node:events'),{stripTypeScriptTypes}=require('node:module');
const root=path.join(__dirname,'../apps/marketplace-web');
const coverId='123e4567-e89b-42d3-a456-426614174001',releaseId='123e4567-e89b-42d3-a456-426614174002';
const raw='/api/angelcare-marketplace/media/'+coverId+'/cover.png',png=new Uint8Array([137,80,78,71,13,10,26,10,0]);
let detail,media,fetchCalls,legacyCalls,privateDns,replyMime,replyBytes,replyLength;
function reset(){detail={releaseId,manifest:{definition:{coverAssetId:coverId},bindings:{media:{[coverId]:{url:raw,mime:'image/png'}}}}};media={id:coverId,status:'active',mime_type:'image/png',public_url:raw,storage_bucket:'marketplace-windows-media'};fetchCalls=0;legacyCalls=0;privateDns=true;replyMime='image/png';replyBytes=png;replyLength=null;}
const context=vm.createContext({URL,URLSearchParams,Request,Response,Headers,AbortSignal,Uint8Array,Buffer,setTimeout,clearTimeout,
 process:{env:{MARKETPLACE_MEDIA_GATEWAY_PUBLIC_URL:'https://native-gateway.example/native-media'}},
 fetch:async(url,options)=>{fetchCalls++;assert.equal(new URL(url).origin,'https://native-gateway.example');assert.equal(new URL(url).pathname,'/native-media/media/'+coverId);assert.equal(options.redirect,'error');const headers={'content-type':replyMime};if(replyLength)headers['content-length']=String(replyLength);return new Response(replyBytes,{headers});}
});
function stub(exports){return new vm.SyntheticModule(Object.keys(exports),function(){for(const[k,v]of Object.entries(exports))this.setExport(k,v)},{context})}
function httpsRequest(_url,_options,callback){legacyCalls++;const req=new EventEmitter();req.destroy=()=>{};req.end=()=>queueMicrotask(()=>{const res=new EventEmitter();Object.assign(res,{statusCode:200,headers:{'content-type':'image/png'},destroy(){}});callback(res);res.emit('data',Buffer.from(png));res.emit('end')});return req;}
const mocks={
 'server-only':{},'node:dns/promises':{lookup:async()=>[{address:privateDns?'192.168.1.240':'8.8.8.8',family:4}]},'node:net':require('node:net'),'node:https':{request:httpsRequest},'node:crypto':require('node:crypto'),
 '@/lib/supabase/server':{createServiceClient:async()=>({
  from(table){
   assert.equal(table,'angelcare_marketplace_media_assets');
   return {select(){return {eq(field,id){
    assert.equal(field,'id');assert.equal(id,coverId);
    return {maybeSingle:async()=>({data:media,error:null})};
   }}}};
  }
 })},
 '../detail/service':{getDetail:async()=>detail},'../detail/model':{readyOutputs:()=>[]},'../server':{publicHost:h=>h},'../catalogue':{isLocale:l=>['en','fr','ar'].includes(l)},'./server':{takeBudget:async()=>{}},
 '../../commerce-studio/media-storage':{createMarketplaceMediaDeliveryUrl:id=>'https://native-gateway.example/native-media/media/'+id+'?token=fixture'},
 '@/angelcare-marketplace/kidflix/detail/service':{getDetail:async()=>detail},
 '@/angelcare-marketplace/kidflix/detail/model':{obj:v=>v||{},str:v=>typeof v==='string'?v.trim():'',asset:(m,id)=>m.bindings.media[id]||null},
 '@/angelcare-marketplace/kidflix/server':{publicHost:h=>h},'@/angelcare-marketplace/kidflix/catalogue':{isLocale:l=>['en','fr','ar'].includes(l)}
};
const moduleFor=file=>new vm.SourceTextModule(stripTypeScriptTypes(fs.readFileSync(path.join(root,file),'utf8')),{context});
const delivery=moduleFor('angelcare-marketplace/kidflix/documents/delivery.ts'),published=moduleFor('angelcare-marketplace/kidflix/detail/published-media.ts');
// Link the production URL validator, not a permissive test stub.
const mediaUrl=moduleFor('angelcare-marketplace/kidflix/media-url.ts');
async function link(spec){if(spec==='../media-url'||spec==='@/angelcare-marketplace/kidflix/media-url')return mediaUrl;if(spec==='@/angelcare-marketplace/kidflix/documents/delivery')return delivery;if(spec==='@/angelcare-marketplace/kidflix/detail/published-media')return published;if(!(spec in mocks))throw Error('Unexpected import '+spec);return stub(mocks[spec])}
function request(locale='en',crossSite=false){return new Request('https://my.angelcarehub.com/api/kidflix/cover?'+new URLSearchParams({locale,key:'animals',release:releaseId}),{headers:{host:'my.angelcarehub.com','sec-fetch-site':crossSite?'cross-site':'same-origin'}})}
(async()=>{
 await mediaUrl.link(link);await mediaUrl.evaluate();
 assert.equal(mediaUrl.namespace.safeMediaUrl(raw),true);assert.equal(mediaUrl.namespace.safeMediaUrl('javascript:alert(1)'),false);assert.equal(mediaUrl.namespace.safeMediaUrl('//untrusted.example/cover.png'),false);
 await delivery.link(link);await delivery.evaluate();await published.link(link);await published.evaluate();const route=moduleFor('app/api/kidflix/cover/route.ts');await route.link(link);await route.evaluate();const GET=route.namespace.GET;
 reset();const image=await GET(request());assert.equal(image.status,200,'Native published covers must work when the public hostname resolves to Dell LAN');assert.deepEqual(new Uint8Array(await image.arrayBuffer()),png);assert.equal(fetchCalls,1);assert.equal(legacyCalls,0);
 reset();await assert.rejects(delivery.namespace.fetchDocumentBinary('https://untrusted.example/cover.png','image/png'),/UNSAFE_DOCUMENT_ORIGIN/);assert.equal(legacyCalls,0);
 reset();media.status='inactive';assert.equal((await GET(request())).status,503);assert.equal(fetchCalls,0);
 reset();detail.releaseId='123e4567-e89b-42d3-a456-426614174099';assert.equal((await GET(request())).status,404);assert.equal(fetchCalls,0);
 reset();assert.equal((await GET(request('xx'))).status,400);assert.equal((await GET(request('en',true))).status,400);assert.equal(fetchCalls,0);
 reset();replyBytes=new Uint8Array([60,104,116,109,108,62]);assert.equal((await GET(request())).status,503);
 reset();replyLength=999999999;assert.equal((await GET(request())).status,503);
 reset();privateDns=false;media.storage_bucket='legacy';media.public_url='https://public-assets.example/cover.png';detail.manifest.bindings.media[coverId].url=media.public_url;const legacy=await GET(request());assert.equal(legacy.status,200);assert.deepEqual(new Uint8Array(await legacy.arrayBuffer()),png);assert.equal(fetchCalls,0);assert.equal(legacyCalls,1);
 const imageRoute=moduleFor('app/api/kidflix/media/route.ts');await imageRoute.link(link);await imageRoute.evaluate();const imageGET=imageRoute.namespace.GET;
 const imageRequest=(asset=coverId,release=releaseId,crossSite=false)=>new Request('https://my.angelcarehub.com/api/kidflix/media?'+new URLSearchParams({locale:'en',key:'animals',release,asset}),{headers:{host:'my.angelcarehub.com','sec-fetch-site':crossSite?'cross-site':'same-origin'}});
 reset();detail.manifest.definition={cards:[{assetId:coverId}]};const gallery=await imageGET(imageRequest());assert.equal(gallery.status,200,'Published gallery must use signed native transport, even with LAN DNS');assert.deepEqual(new Uint8Array(await gallery.arrayBuffer()),png);assert.equal(fetchCalls,1);assert.equal(legacyCalls,0);
 reset();delete detail.manifest.bindings.media[coverId];assert.equal((await imageGET(imageRequest())).status,404);assert.equal(fetchCalls,0);
 reset();assert.equal((await imageGET(imageRequest(coverId,'123e4567-e89b-42d3-a456-426614174099'))).status,404);assert.equal(fetchCalls,0);
 reset();assert.equal((await imageGET(imageRequest(coverId,releaseId,true))).status,400);assert.equal(fetchCalls,0);
 reset();media.status='inactive';assert.equal((await imageGET(imageRequest())).status,503);assert.equal(fetchCalls,0);
 reset();replyBytes=new Uint8Array([60,104,116,109,108,62]);assert.equal((await imageGET(imageRequest())).status,503);
 reset();media.mime_type='image/jpeg';detail.manifest.bindings.media[coverId].mime='image/jpeg';replyMime='image/jpeg';replyBytes=new Uint8Array([255,216,255,217]);const jpeg=await imageGET(imageRequest());assert.equal(jpeg.status,200);assert.deepEqual(new Uint8Array(await jpeg.arrayBuffer()),replyBytes);assert.equal(legacyCalls,0);
 console.log('KIDFLIX_NATIVE_GALLERY_REGRESSIONS=7/7 PASS');
 console.log('KIDFLIX_NATIVE_COVER_REGRESSIONS=8/8 PASS; LAN native delivery, gateway path prefix, SSRF protection, publication/asset checks, byte and size validation, legacy public delivery');
})().catch(error=>{console.error(error);process.exitCode=1});
