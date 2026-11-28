const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { EventEmitter } = require('node:events')
const src = fs.readFileSync('apps/ops-web/bridge/windows-email-bridge/server.js', 'utf8')
const ui = fs.readFileSync('apps/ops-web/components/opsos/windows-node/WindowsNodeControlCenter.tsx', 'utf8')
const domain = 'angelcare-mailbridge.duckdns.org'
const healthy = {status:'running'}
const down = {status:'failed'}
const unknown = {status:'unknown'}
const fragment = (from,to) => {
  const a = src.indexOf(from), b = src.indexOf(to,a+1)
  assert(a >= 0 && b > a, 'source anchors')
  return src.slice(a,b)
}
function load(extra={}) {
  const context = {safeStatusValue:v=>v||'unknown',fallbackHealthResult:()=>unknown,
    makeSafeStatusResult:x=>x,nowIso:()=>new Date().toISOString(),
    PUBLIC_DOMAIN:domain,SERVICE_NAME:'angelcare-email-bridge',process:{pid:12,env:{}},
    net:require('node:net'),tls:require('node:tls'),setTimeout,clearTimeout,...extra}
  vm.runInNewContext(fragment('function classifyStatus(', 'async function buildNetworkSnapshot()')+'\n;globalThis.out={classifyStatus,monitoringLanIp,checkCaddyLanHttps}',context)
  return context.out
}
const fixture = (network={},overrides={}) => ({
 bridgeService:healthy,caddyService:healthy,localHealth:healthy,
 duckdns:healthy,menara:{authStatus:healthy},
 network:{lanHttps:healthy,publicHealth:unknown,internalPublicProbe:down,ports:{80:'running',443:'running',3005:'running',587:'running'},...network},...overrides
})
test('healthy LAN remains operational despite failed internal public path',()=>{
 const {classifyStatus}=load()
 assert.equal(classifyStatus(fixture()).classification,'operational')
})
test('real dependency failures remain critical',()=>{
 const {classifyStatus}=load()
 for (const [network,top] of [[{lanHttps:down},{}],[{},{localHealth:down}],[{},{caddyService:down}],[{},{menara:{authStatus:down}}]]) {
   assert.equal(classifyStatus(fixture(network,top)).classification,'critical')
 }
})
test('missing verification or DNS mismatch is degraded, not silently healthy',()=>{
 const {classifyStatus}=load()
 assert.equal(classifyStatus(fixture({lanHttps:unknown})).classification,'degraded')
 assert.equal(classifyStatus(fixture({},{menara:{authStatus:unknown}})).classification,'degraded')
 assert.equal(classifyStatus(fixture({},{duckdns:{status:'degraded'}})).classification,'degraded')
})
test('LAN address must be assigned locally, not picked from WSL or arbitrary adapter',()=>{
 const mock = addresses=>({networkInterfaces:()=>({wsl:[{address:'172.30.50.1',internal:false}],eth:addresses})})
 assert.equal(load({os:mock([{address:'192.168.1.240',internal:false}]),clean:String}).monitoringLanIp(),'192.168.1.240')
 assert.equal(load({os:mock([]),clean:String}).monitoringLanIp(),'')
})
test('LAN TLS checks require public SNI and strict certificate identity; wrong bridge rejected',async()=>{
 let options
 const fake = body=>({request:(opts,cb)=>{
   options=opts
   const req=new EventEmitter()
   req.destroy=()=>{}
   req.end=()=>{
     const res=new EventEmitter()
     res.statusCode=200
     res.socket={getPeerCertificate:()=>({subject:{CN:domain},issuer:{CN:'YE1'},valid_to:'Feb 10 2027',fingerprint256:'fixture'})}
     res.setEncoding=()=>{}
     cb(res);res.emit('data',JSON.stringify(body));res.emit('end')
   }
   return req
 }})
 const body={ok:true,data:{serviceName:'angelcare-email-bridge',publicDomain:domain,processId:12}}
 const ok=await load({https:fake(body)}).checkCaddyLanHttps('192.168.1.240')
 assert.equal(ok.status,'running');assert.equal(ok.certificate.issuer,'YE1')
 assert.equal(options.hostname,'192.168.1.240');assert.equal(options.servername,domain)
 assert.equal(options.headers.Host,domain);assert.equal(options.rejectUnauthorized,true)
 assert.equal(typeof options.checkServerIdentity,'function')
 const bad=await load({https:fake({...body,data:{...body.data,processId:13}})}).checkCaddyLanHttps('192.168.1.240')
 assert.equal(bad.status,'failed')
 assert.equal((await load().checkCaddyLanHttps('')).status,'unknown')
})
test('UI aliases and explicit independent verification preserved',()=>{
 for(const text of ['network?.localBridgeHealth ?? network?.localHealth','network?.ipMatch ?? network?.duckDnsMatch','network?.duckdnsResolvedIp','HTTPS externe','Chemin public depuis Dell','Certificat TLS LAN']) assert(ui.includes(text),text)
 assert(src.includes('scope:"external-unverified"'))
 assert(src.includes('lanIp ? checkTcp(lanIp, 443'))
 assert(!src.includes('critical.push("Public HTTPS health failed")'))
})
