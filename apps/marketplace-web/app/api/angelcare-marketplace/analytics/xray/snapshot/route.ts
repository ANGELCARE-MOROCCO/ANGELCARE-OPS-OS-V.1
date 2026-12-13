import {getUnifiedR18} from '@/angelcare-marketplace/store-xray/unified-repository-r18'
import { requireMarketplaceApiContext } from '@/angelcare-marketplace/auth/context'
import { apiFailure, apiSuccess, requestId } from '@/angelcare-marketplace/server/request'
import { MarketplaceError } from '@/angelcare-marketplace/server/errors'
import { getStoreXraySnapshot, getXrayLedgerR14, getXraySessionR17, getXrayRecord360 } from '@/angelcare-marketplace/store-xray/repository'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const id = requestId(request)
  try {
    const context = await requireMarketplaceApiContext('marketplace.analytics.view')
    const params=new URL(request.url).searchParams
    const minutes = Number(params.get('window') || 30)
    if(!Number.isFinite(minutes)||minutes<0) throw new MarketplaceError('VALIDATION_ERROR','Invalid time window.')
    const mode=params.get('mode')
    if(mode==='unified-r18')return apiSuccess(await getUnifiedR18(request),{requestId:id})
    if(mode==='detail') {
      const key=params.get('session')||''
      if(!key||key.length>160) throw new MarketplaceError('VALIDATION_ERROR','Invalid session key.')
      return apiSuccess(await getXraySessionR17(context,key,minutes),{requestId:id})
    }
    if(mode==='record'){
      const kind=params.get('kind'),recordId=params.get('id')||''
      if((kind!=='event'&&kind!=='session')||!recordId||recordId.length>160||(kind==='event'&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(recordId)))throw new MarketplaceError('VALIDATION_ERROR','Invalid X-Ray record identifier.')
      return apiSuccess(await getXrayRecord360(context,{kind,id:recordId}),{requestId:id})
    }
    if(mode==='events'||mode==='sessions') {
      const beforeAt=params.get('beforeAt'),beforeId=params.get('beforeId');
      if ((beforeAt&&!beforeId)||(!beforeAt&&beforeId)||(beforeAt&&!Number.isFinite(Date.parse(beforeAt)))||(mode==='events'&&beforeId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(beforeId))) throw new MarketplaceError('VALIDATION_ERROR','Invalid ledger cursor.')
      return apiSuccess(await getXrayLedgerR14(context,{minutes,mode,beforeAt,beforeId,country:params.get('country')||'',session:params.get('session')||'',kind:params.get('kind')||''}),{requestId:id})
    }
    const country=(params.get('country')||'').toUpperCase()
    if(country && !/^(?:[A-Z]{2}|\?\?)$/.test(country)) throw new MarketplaceError('VALIDATION_ERROR','Invalid country.')
    return apiSuccess(await getStoreXraySnapshot(context, minutes,country), { requestId: id })
  } catch (error) {
    return apiFailure(error, id)
  }
}
