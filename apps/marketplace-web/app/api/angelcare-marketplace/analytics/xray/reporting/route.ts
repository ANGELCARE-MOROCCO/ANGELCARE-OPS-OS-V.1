import {requireMarketplaceApiContext} from '@/angelcare-marketplace/auth/context'
import {createServiceClient} from '@/lib/supabase/server'
import {apiFailure,requestId} from '@/angelcare-marketplace/server/request'
import {MarketplaceError} from '@/angelcare-marketplace/server/errors'
import {parseReport} from '@/angelcare-marketplace/store-xray/reporting/contract'
import {assets} from '@/angelcare-marketplace/store-xray/reporting/geo'
import {renderReport,evidenceCsv} from '@/angelcare-marketplace/store-xray/reporting/render'
import {deliver,ReportBusy} from '@/angelcare-marketplace/store-xray/reporting/delivery'
import type {Bundle} from '@/angelcare-marketplace/store-xray/reporting/model'
export const dynamic='force-dynamic'
export const runtime='nodejs'
export const maxDuration=180
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
export async function GET(req:Request){
 const id=requestId(req)
 try{
 await requireMarketplaceApiContext('marketplace.analytics.view')
 let config;try{config=parseReport(new URL(req.url).searchParams)}catch{throw new MarketplaceError('VALIDATION_ERROR','Période ou paramètres invalides. Maximum 367 jours; 31 jours pour la granularité horaire.')}
 const db=await createServiceClient()
 const [{data,error},geo]=await Promise.all([db.rpc('ac_xray_aocc_snapshot_r1',{p_start:config.from,p_end:config.to,p_gran:config.granularity,p_zone:config.timezone,p_filter:config.filters,p_compare_start:config.compareFrom,p_compare_end:config.compareTo}),assets()])
 if(error){if(error.message?.includes('XR_AOCC_SCOPE_TOO_LARGE'))throw new MarketplaceError('VALIDATION_ERROR','Périmètre trop volumineux. Réduire la période ou sélectionner un pays.');throw new MarketplaceError('CONFIGURATION_ERROR','Autorité AOCC indisponible. Vérifier la migration et les sources X-Ray.')}
 if(!data||!data.current||!Array.isArray(data.current.countries)||!data.at)throw new MarketplaceError('CONFIGURATION_ERROR','Instantané AOCC invalide.')
 const bundle={...data,config} as Bundle,filename='ANGELCARE-XR-AOCC-R01-'+config.mode+'-'+config.report
 if(config.format==='html')return new Response(renderReport(bundle,geo),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"}})
 if(config.format==='csv')return new Response(evidenceCsv(bundle,geo),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="'+filename+'.csv"'}})
 const zipped=config.format==='zip',bytes=await deliver(bundle,geo,zipped?'zip':'pdf')
 return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':zipped?'application/zip':'application/pdf','Content-Disposition':(zipped||config.download?'attachment':'inline')+'; filename="'+filename+(zipped?'.zip':'.pdf')+'"'}})
 }catch(e){if(e instanceof ReportBusy)return new Response('Génération en cours; réessayer.',{status:503,headers:{...headers,'Retry-After':'5'}});return apiFailure(e,id)}
}
