import {BD_PRESET_MAP,type BDVisual} from "@/angelcare-marketplace/bd-network/visual";
import css from "./badge.module.css";
/** Single square mark, decorative only: the BD number remains the accessible identity. */
export function BDVisualMark({visual}:{visual:BDVisual|null}){
 if(!visual?.enabled)return null;
 const p=visual.source==="preset"&&visual.preset_id?BD_PRESET_MAP.get(visual.preset_id):undefined;
 if(!p&&!(visual.source==="upload"&&visual.image_png))return null;
 return <span aria-hidden="true" className={css.markSlot}><span className={css.mark} data-bd-motion={visual.motion}>
 {visual.source==="upload"&&visual.image_png?<img alt="" draggable={false} src={"data:image/png;base64,"+visual.image_png}/>:p?.path?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={p.path}/></svg>:<span className={css.emoji}>{p?.emoji}</span>}
 </span></span>;
}
