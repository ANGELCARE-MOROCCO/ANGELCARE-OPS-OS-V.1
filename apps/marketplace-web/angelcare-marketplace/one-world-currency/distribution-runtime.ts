import 'server-only'
import {headers} from 'next/headers'
import {cache} from 'react'
import {countryForHeaders} from '../visitor-country/lookup'
export const distributionCountry=cache(async()=>{try{return (await countryForHeaders(await headers())).code}catch{return null}})
export async function distributionArgs(territoryCode:string|null=null,territoryId:string|null=null,nativeAll=false){
 return {p_country:await distributionCountry(),p_territory_code:territoryCode,p_territory_id:territoryId,p_native_all:nativeAll}
}
