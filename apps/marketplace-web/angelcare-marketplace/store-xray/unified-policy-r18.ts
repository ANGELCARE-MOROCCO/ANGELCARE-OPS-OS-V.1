export type WorldR18='angelcare'|'kidflix'|'jobkix'|'sanila'
const privateParts=new Set('api admin auth account accounts dashboard workspace profile profiles candidate candidates hirer hirers hiring career onboarding login logout checkout basket cart payment payments order orders booking bookings application applications apply inbox messages downloads family provider providers staff customer customers partner-os my-angelcare settings billing subscriptions subscription quotation quote-basket preview private saved enrollment'.split(' '))
export function dimensionR18(v:unknown,max=80){return typeof v==='string'&&!/@|https?:|\d{9,}/i.test(v)?v.replace(/[^a-z0-9_.:+ -]/gi,'').trim().slice(0,max):''}
export function publicRouteR18(path:string):{world:WorldR18;path:string;category:string;resource:string}|null{
 if(!path.startsWith('/')||path.startsWith('//')||/[%\\?#\x00-\x20]/.test(path))return null
 const p=path.toLowerCase().split('/').filter(Boolean);if(p.some(x=>privateParts.has(x)))return null
 let world:WorldR18
 if(!p.length||(p.length===1&&['fr','en','ar'].includes(p[0])))world='angelcare'
 else if(p[0]==='angelcare-marketplace'&&(!p[1]||['fr','en','ar'].includes(p[1])))world=p[2]==='sanila'?'sanila':'angelcare'
 else if(p[0]==='kidflix'&&['fr','en','ar'].includes(p[1]))world='kidflix'
 else if(p[0]==='jobkix'&&['en','fr','es','hi','tl','id','ar'].includes(p[1]))world='jobkix'
 else if(p[0]==='sanila'&&(!p[1]||['fr','en','ar'].includes(p[1])))world='sanila'
 else return null
 return {world,path:path.slice(0,500),category:dimensionR18(p[2]==='explore'?p[3]||'all':world==='sanila'?p[3]||'home':p[2]||'home'),resource:world==='kidflix'&&p[2]==='experience'?dimensionR18(p[3]||'',100):''}
}
export const kindsR18=new Set('page_view document_request click scroll player_play player_pause player_complete resource_open resource_download print share qr_open error heartbeat'.split(' '))
export function hostR18(v:string){return v.toLowerCase().replace(/:\d+$/,'').replace(/[^a-z0-9.-]/g,'').slice(0,150)}
export function parentDomainR18(h:string){return ['angelcarehub.com','indicarehub.com'].find(d=>h===d||h.endsWith('.'+d))||null}
export type RowR18={id:string;world:WorldR18;hostname:string;pathname:string;category:string;resource:string;kind:string;country:string;source:string;medium:string;campaign:string;qr:string;platform:string;session_key:string|null;visitor_key:string|null;received_at?:string}
export type SnapshotR18={generatedAt:string;from:string;to:string;events:number;pages:number;documents:number;activeSessions:number;adultSessions:number;adultVisitors:number;unknownCountry:number;countries:Array<{code:string;count:number}>;worlds:Array<{key:string;count:number}>;hosts:Array<{key:string;count:number}>;campaigns:Array<{key:string;source:string;medium:string;count:number}>;categories:Array<{key:string;count:number}>;platforms:Array<{key:string;count:number}>;timeline:Array<{bucket:string;count:number}>;diagnostics:{received:number;accepted:number;rejected:number;duplicates:number};rows:RowR18[];next:{at:string;id:string}|null;retention:{eventsDays:number;aggregatesDays:number;lastCleanup:string|null}}

export const kidflixCategoriesR18=new Set('documents printables stories learning video audio visual-cards presentations assessments activities tools planners forms community commerce bundles'.split(' '))
