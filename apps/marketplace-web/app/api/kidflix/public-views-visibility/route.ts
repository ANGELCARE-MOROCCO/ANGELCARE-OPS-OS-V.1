import {readPublicViewsVisibility} from "@/angelcare-marketplace/kidflix/public-views-visibility-server";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow"};
export async function GET(){
 try{return Response.json({visible:await readPublicViewsVisibility()},{headers});}
 catch{return Response.json({visible:false},{status:503,headers});}
}
