"use client";
import {MediaPlayer} from "./Media";
import {Empty,Pager,Source,type PlayerProps} from "./shared";
import {local} from "./copy";
import {experienceSource,sourcePosition,sourcePatch} from "./experience-authority";
import s from "./detail.module.css";
/** Thin adapter to existing renderers only; never implements a new media player. */
export function SourceAwarePlayer(p:PlayerProps){
 const {m,d,engine,locale,state,update}=p,plan=experienceSource(m,d,engine),index=sourcePosition(plan.units,state),entry=plan.units[index];
 if(!entry)return <Empty locale={locale}/>;
 const {unit,kind}=entry,select=(i:number)=>{const next=plan.units[i];if(next)update(sourcePatch(next.unit,i));};
 return <section className={s.cardAtelier} data-kidflix-source-player={kind}>
  {plan.units.length>1?<Pager index={index} count={plan.units.length} locale={locale} onChange={select}/>:null}
  {kind==="unavailable"?<Empty locale={locale}/>:kind==="audio"||kind==="video"?<MediaPlayer key={String(unit.id||index)+":"+unit.assetId} {...p} unit={unit} video={kind==="video"}/>:<Source key={String(unit.id||index)+":"+unit.assetId} m={m} id={unit.assetId} locale={locale} primaryView allowZoom={d.allowZoom!==false} alt={local(unit,"alt",locale)||local(unit,"title",locale)||m.title}/>}
 </section>;
}
