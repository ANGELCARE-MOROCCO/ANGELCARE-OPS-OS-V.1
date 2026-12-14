import {getDetail} from "@/angelcare-marketplace/kidflix/detail/service";
import {publicHost} from "@/angelcare-marketplace/kidflix/server";
import {isLocale} from "@/angelcare-marketplace/kidflix/catalogue";
import {readyOutputs} from "@/angelcare-marketplace/kidflix/detail/model";
import {publishedMediaUuid} from "@/angelcare-marketplace/kidflix/detail/published-media";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
export async function GET(request:Request){
 const u=new URL(request.url),locale=u.searchParams.get("locale")||"",key=u.searchParams.get("key")||"",release=u.searchParams.get("release")||"",output=u.searchParams.get("output")||"";
 if(!isLocale(locale)||!/^[a-z0-9][a-z0-9._-]{1,119}$/.test(key)||!publishedMediaUuid(release)||!output||output.length>120||request.headers.get("sec-fetch-site")==="cross-site")return Response.json({error:"INVALID_PDF_REQUEST"},{status:400,headers});
 try{
  const value=await getDetail(publicHost(request.headers.get("host")||u.host),locale,key);
  const matches=value?.releaseId===release?readyOutputs(value.manifest).filter(o=>o.id===output&&o.mime==="application/pdf"):[];
  if(matches.length!==1)return Response.json({error:"PDF_NOT_PUBLISHED"},{status:404,headers});
  const file=matches[0],m=value!.manifest;
  return Response.json({assetId:file.assetId,m:{key,releaseId:release,title:m.title,family:m.family,definition:{downloadAllowed:true,outputs:[file]},bindings:{media:{[file.assetId]:file.asset}}}},{headers});
 }catch(error){console.error("KIDFLIX_PDF_EXPORT_INFO_FAILED",{key,release,code:error instanceof Error?error.message:"UNKNOWN"});return Response.json({error:"PDF_PUBLICATION_UNAVAILABLE"},{status:503,headers});}
}
