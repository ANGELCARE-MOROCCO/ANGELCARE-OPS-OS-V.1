import {hasMarketplaceWorkspaceAccess} from '@/angelcare-marketplace/auth/context';
import {notFound} from 'next/navigation';
import {supplyAdmin} from '@/angelcare-marketplace/jobkix/supply/server';
import {SUPPLY_SECTIONS,type SupplySection} from '@/angelcare-marketplace/jobkix/supply/contracts';
import {RobotWorkspace} from '@/angelcare-marketplace/jobkix/admin/robot/RobotWorkspace';
import {StrategicSupply} from '@/angelcare-marketplace/jobkix/admin/StrategicSupply';
export const dynamic='force-dynamic';
export const metadata={title:'JOBKIX · Strategic Supply Command',robots:{index:false,follow:false}};
export default async function Page({params,searchParams}:{params:Promise<{section?:string[]}>;searchParams:Promise<{view?:string;recipe?:string}>}){
 const actor=await supplyAdmin();const {section=[]}=await params;if(!section.length||section[0]==='robots'){const query=await searchParams;return <RobotWorkspace locale={actor.locale} operatorId={actor.actor.id} canEdit={hasMarketplaceWorkspaceAccess(actor,'jobkix.editorial')} initialView={query.view} initialId={query.recipe}/>;}if(section.length>1||section[0]&&!SUPPLY_SECTIONS.includes(section[0] as SupplySection))notFound();return <StrategicSupply section={(section[0]||'overview') as SupplySection} locale={actor.locale} canEdit={hasMarketplaceWorkspaceAccess(actor,'jobkix.editorial')}/>;
}
