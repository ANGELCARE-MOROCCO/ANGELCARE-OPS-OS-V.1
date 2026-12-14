"use client";
import {createContext,useContext,useLayoutEffect,useId,useRef,type ReactNode,type Dispatch,type SetStateAction,type Ref} from "react";
import {tr,type Locale} from "../../catalogue";
import {I} from "../../Icons";
import type {ImmersiveController} from "./use-immersive-stage";
import s from "./view-controls.module.css";
export type ViewRegistration={internalToolbar?:boolean;owner:string;format:string;zoom:number|null;min:number;max:number;zoomLabel:"content"|"viewport";step:(delta:number)=>void;fit:()=>void;canFit:boolean;fitLabel?:string};
export const NativeViewContext=createContext<{view:ViewRegistration|null;setView:Dispatch<SetStateAction<ViewRegistration|null>>;controller:ImmersiveController}|null>(null);
/** HTML keeps its sandboxed renderer and toolbar; only class presentation ownership is delegated. */
export const ClassroomControllerContext=createContext<ImmersiveController|null>(null);
export function useNativeView(config:{internalToolbar?:boolean;enabled?:boolean;identity:string;format:string;zoom?:number;min?:number;max?:number;zoomLabel?:"content"|"viewport";step?:(delta:number)=>void;fit?:()=>void;fitLabel?:string}){
 const ctx=useContext(NativeViewContext),set=ctx?.setView,owner=useId(),latest=useRef(config);
 latest.current=config;
 const enabled=config.enabled!==false;
 useLayoutEffect(()=>{
  if(!set||!enabled)return;
  const value:ViewRegistration={internalToolbar:config.internalToolbar,owner,format:config.format,zoom:config.zoom??null,min:config.min??1,max:config.max??3,zoomLabel:config.zoomLabel??"content",step:delta=>latest.current.step?.(delta),fit:()=>latest.current.fit?.(),canFit:!!config.fit,fitLabel:config.fitLabel};
  set(value);
  return()=>set(old=>old?.owner===owner?null:old);
 },[set,owner,enabled,config.identity,config.format,config.zoom,config.min,config.max,config.zoomLabel,!!config.fit,config.fitLabel,config.internalToolbar]);
}
export function NativeViewToolbar({locale,controller,view,allowLandscape=true,allowExpand=true,trigger,children,embedded=false}:{embedded?:boolean;locale:Locale;controller:ImmersiveController;view:ViewRegistration|null;allowLandscape?:boolean;allowExpand?:boolean;trigger?:Ref<HTMLButtonElement>;children?:ReactNode}){
 if(view?.internalToolbar&&!embedded)return null;
 const label=(en:string,fr:string,ar:string)=>tr([en,fr,ar],locale),zoom=view?.zoom;
 const name=view?.zoomLabel==="viewport"?label("Viewport width (not PDF page zoom)","Largeur de la fenêtre (pas le zoom PDF)","عرض النافذة (ليس تكبير صفحة PDF)"):label("Zoom","Zoom","التكبير");
 return <div className={s.toolbar} data-kidflix-view-toolbar="r9" data-pdf={view?.format==="PDF"} role="group" aria-label={label("Player controls","Commandes du lecteur","أدوات المشغل")}>
  {view?.format?<span className={s.format}>{view.format}</span>:null}
  {zoom!=null?<div className={s.zoomGroup} aria-label={name}>
    <button type="button" disabled={zoom<=view!.min} onClick={()=>view!.step(-.25)} aria-label={label("Reduce "+(view!.zoomLabel==="viewport"?"viewport width":"zoom"),view!.zoomLabel==="viewport"?"Réduire la largeur de la fenêtre":"Réduire le zoom",view!.zoomLabel==="viewport"?"تقليل عرض النافذة":"تصغير")} title={name}>−</button>
    <output title={name} aria-label={name}>{Math.round(zoom*100)}%{view!.zoomLabel==="viewport"?<small>{label(" view"," vue"," عرض")}</small>:null}</output>
    <button type="button" disabled={zoom>=view!.max} onClick={()=>view!.step(.25)} aria-label={label("Increase "+(view!.zoomLabel==="viewport"?"viewport width":"zoom"),view!.zoomLabel==="viewport"?"Augmenter la largeur de la fenêtre":"Agrandir le zoom",view!.zoomLabel==="viewport"?"زيادة عرض النافذة":"تكبير")} title={name}>+</button>
  </div>:null}
  {view?.canFit?<button type="button" onClick={view.fit} title={view.fitLabel||label("Fit","Ajuster","ملاءمة")}><I name="Maximize" size={15}/>{view.fitLabel||label("Fit","Ajuster","ملاءمة")}</button>:null}
  {allowLandscape?<button type="button" data-kidflix-immersive-landscape onClick={()=>void controller.toggleLandscape()} aria-pressed={controller.orientationLocked} title={label("Landscape / rotate device","Paysage / tourner l’appareil","أفقي / أدر الجهاز")}><I name="RotateCw" size={16}/>{label("Landscape","Paysage","أفقي")}</button>:null}
  {allowExpand?<button type="button" ref={trigger} data-kidflix-immersive-toggle onClick={()=>void controller.toggle(false)} aria-pressed={controller.active}><I name={controller.active?"Minimize":"Maximize"} size={16}/>{controller.active?label("Exit","Quitter","خروج"):label("Fullscreen","Plein écran","ملء الشاشة")}</button>:null}
  {children}
  {controller.notice?<span className={s.notice} role="status">{controller.notice}</span>:null}
 </div>;
}
