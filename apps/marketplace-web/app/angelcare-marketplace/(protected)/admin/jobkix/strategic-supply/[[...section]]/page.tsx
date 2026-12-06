import { hasMarketplaceWorkspaceAccess } from '@/angelcare-marketplace/auth/context';
import { notFound, redirect } from 'next/navigation';
import { supplyAdmin } from '@/angelcare-marketplace/jobkix/supply/server';
import { RobotWorkspace } from '@/angelcare-marketplace/jobkix/admin/robot/RobotWorkspace';

export const dynamic = 'force-dynamic';
export const metadata = {title:'JobKix · Supply & Publication',robots:{index:false,follow:false}};

const root = '/angelcare-marketplace/admin/jobkix/strategic-supply';
const legacyViews: Record<string, string> = {
 overview:'overview', countries:'countries', sources:'integrations', missions:'api-missions',
 bucket:'api-inventory', review:'review', publications:'api-publications', audit:'api-audit',
 feeds:'feeds', schedules:'api-schedules', imports:'imports',
};

export default async function Page({params,searchParams}:{
 params:Promise<{section?:string[]}>;
 searchParams:Promise<{view?:string;recipe?:string}>;
}){
 const [actor,{section=[]},query] = await Promise.all([supplyAdmin(),params,searchParams]);
 if(section.length){
  const [path] = section;
  if(section.length!==1 || (path!=='robots'&&!Object.hasOwn(legacyViews,path))) notFound();
  const search = new URLSearchParams({view:path==='robots'?(query.view||'overview'):legacyViews[path]});
  if(path==='robots'&&query.recipe) search.set('recipe',query.recipe);
  redirect(root+'?'+search.toString());
 }
 return <RobotWorkspace locale={actor.locale} operatorId={actor.actor.id}
  canEdit={hasMarketplaceWorkspaceAccess(actor,'jobkix.editorial')}
  initialView={query.view} initialId={query.recipe}/>;
}
