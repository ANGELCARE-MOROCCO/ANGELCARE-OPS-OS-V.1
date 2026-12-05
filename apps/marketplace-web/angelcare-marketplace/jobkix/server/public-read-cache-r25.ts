// Public data only. Bounded process-local cache; no session values or persistent storage.
export class PublicReadCache {
  private entries=new Map<string,{value:unknown;until:number;bytes:number}>();
  private pending=new Map<string,Promise<unknown>>();
  private usedBytes=0;
  private hits=0; private misses=0; private coalesced=0;
  constructor(private readonly ttlMs=5000,private readonly maxEntries=512,private readonly maxBytes=16*1024*1024,private readonly maxPending=256,private readonly clock=()=>Date.now()){}
  private remove(key:string){const e=this.entries.get(key);if(e){this.usedBytes-=e.bytes;this.entries.delete(key)}}
  private put(key:string,value:unknown){
    if(this.ttlMs<=0)return;
    const bytes=Buffer.byteLength(key)+Buffer.byteLength(JSON.stringify(value)??"null");
    if(bytes>this.maxBytes/8)return;
    this.remove(key);
    while(this.entries.size>=this.maxEntries||this.usedBytes+bytes>this.maxBytes){
      const oldest=this.entries.keys().next();if(oldest.done)break;this.remove(oldest.value);
    }
    if(this.entries.size>=this.maxEntries||this.usedBytes+bytes>this.maxBytes)return;
    this.entries.set(key,{value,until:this.clock()+this.ttlMs,bytes});this.usedBytes+=bytes;
  }
  async read<T>(key:string,load:()=>Promise<T>):Promise<T>{
    if(key.length>2048)return load();
    const cached=this.entries.get(key);
    if(cached){if(cached.until>this.clock()){this.hits++;this.entries.delete(key);this.entries.set(key,cached);return cached.value as T}this.remove(key)}
    const pending=this.pending.get(key);
    if(pending){this.coalesced++;return pending as Promise<T>}
    this.misses++;
    if(this.pending.size>=this.maxPending)return load();
    const work=Promise.resolve().then(load).then(value=>{this.put(key,value);return value}).finally(()=>this.pending.delete(key));
    this.pending.set(key,work);return work;
  }
  snapshot(){return {entries:this.entries.size,bytes:this.usedBytes,inFlight:this.pending.size,hits:this.hits,misses:this.misses,coalesced:this.coalesced}}
}
