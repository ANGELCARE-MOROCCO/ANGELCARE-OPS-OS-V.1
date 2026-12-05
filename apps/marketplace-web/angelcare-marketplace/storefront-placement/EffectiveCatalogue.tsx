"use client";
import {useEffect,useState} from "react";
import Link from "../navigation-care-orbit/CareOrbitLink";
import {CatalogCard} from "../catalog-discovery/components/CatalogCard";
import type {StorefrontExperience} from "../catalog-discovery/types";
import {manualMembership,publicStorefrontOffer} from "./model";
import styles from "../catalog-discovery/catalog-discovery.module.css";
/** Presentation rails retain their original caps. Saved additions have a separate complete paginated card surface. */
export function EffectiveCatalogue({experience,full=false}:{experience:StorefrontExperience;full?:boolean}){
 const {locale,key,territoryCode}=experience;
 const t=(fr:string,en:string,ar:string)=>locale==="ar"?ar:locale==="en"?en:fr;
 const items=experience.items.filter(item=>publicStorefrontOffer(item)&&(full||manualMembership(item,key)===true));
 const [page,setPage]=useState(0),size=24;
 const last=Math.max(0,Math.ceil(items.length/size)-1),current=Math.min(page,last);
 useEffect(()=>setPage(0),[key,locale,territoryCode]);
 if(!items.length&&!full)return null;
 const params=new URLSearchParams({category:key});if(territoryCode)params.set("territory",territoryCode);
 return <section className={styles.resultSection} data-ac-effective-catalogue={key} dir={locale==="ar"?"rtl":"ltr"} id="ac-effective-catalogue">
 <header><div><span>{t("CATALOGUE","CATALOGUE","الكتالوج")}</span><h2>{full?t("Toutes les offres","All offers","جميع العروض"):t("À découvrir aussi","More to discover","اكتشف المزيد")}</h2></div><Link href={"/angelcare-marketplace/"+locale+"/marketplace/search?"+params.toString()}>{experience.items.length} · {t("Tout explorer","Explore all","استكشف الكل")}</Link></header>
 <div className={styles.cardGrid}>{items.slice(current*size,(current+1)*size).map(item=><CatalogCard key={item.id} item={item} locale={locale}/>)}</div>
 {last>0&&<nav aria-label={t("Pages du catalogue","Catalogue pages","صفحات الكتالوج")} style={{display:"flex",alignItems:"center",gap:8,justifyContent:"center",paddingBlock:8}}><button type="button" disabled={current===0} onClick={()=>setPage(current-1)}>{t("Précédent","Previous","السابق")}</button><span aria-live="polite">{current+1} / {last+1}</span><button type="button" disabled={current===last} onClick={()=>setPage(current+1)}>{t("Suivant","Next","التالي")}</button></nav>}
 </section>
}
