"use client";
import {MediaPlayer} from "./Media";
import {Empty,Pager,Source,type PlayerProps} from "./shared";
import {local} from "./copy";
import {experienceSource,sourcePosition,sourcePatch} from "./experience-authority";
import s from "./detail.module.css";
/** Only activated for complete mismatched native file collections. Original category, release and progress remain unchanged. */
export function SourceAwarePlayer(p:PlayerProps){
 const {m,d,engine,locale,state,update}=p,plan=experienceSource(m,d,engine),index=sourcePosition(plan.units,state),entry=plan.units[index];
 if(!entry)return <Empty locale={locale}/>;
 const {unit,kind}=entry,select=(i:number)=>{const next=plan.units[i];if(next)update(sourcePatch(next.unit,i));};
 return <section className={s.cardAtelier} data-kidflix-source-player={kind}>
  {plan.units.length>1?<Pager index={index} count={plan.units.length} locale={locale} onChange={select}/>:null}
  {kind==="audio"||kind==="video"?<MediaPlayer key={unit.id||unit.assetId} {...p} unit={unit} video={kind==="video"}/>:<Source key={unit.assetId} m={m} id={unit.assetId} locale={locale} alt={local(unit,"alt",locale)||local(unit,"title",locale)||m.title}/>}
 </section>;
}
