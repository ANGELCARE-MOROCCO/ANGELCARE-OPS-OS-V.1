/** Presentation and local dialogs share one reversible document-scroll lock. */
let count=0,previous:{body:string;root:string}|null=null;
export function acquirePresentationScrollLock():()=>void{
 if(count++===0){previous={body:document.body.style.overflow,root:document.documentElement.style.overflow};document.body.style.overflow="hidden";document.documentElement.style.overflow="hidden";}
 let released=false;
 return()=>{if(released)return;released=true;if(--count===0&&previous){document.body.style.overflow=previous.body;document.documentElement.style.overflow=previous.root;previous=null;}};
}
