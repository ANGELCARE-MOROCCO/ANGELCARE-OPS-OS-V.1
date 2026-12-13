import {kidflixAlternates} from '@/angelcare-marketplace/public-indexing/runtime';
import { seoMetadata, SeoEnhancements, noindex } from '@/angelcare-marketplace/seo-power/public';
import { cache } from "react";
import { after } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { eligiblePageRequest } from "@/angelcare-marketplace/kidflix/page-request-policy";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  isLocale,
  type Locale,
} from "@/angelcare-marketplace/kidflix/catalogue";
import { publicHost } from "@/angelcare-marketplace/kidflix/server";
import { getDetail } from "@/angelcare-marketplace/kidflix/detail/service";
import { Detail } from "@/angelcare-marketplace/kidflix/detail/Detail";
import { ApkPdfBoundary } from "@/angelcare-marketplace/kidflix/detail/apk-pdf-context";
import { usesApkPdfCompatibility } from "@/angelcare-marketplace/kidflix/detail/apk-pdf-policy";

import { experienceMetadata } from "@/angelcare-marketplace/kidflix/detail/share-metadata";
export const dynamic = "force-dynamic";
const load = cache(async (locale: Locale, key: string) => {
  const h = await headers(),
    host = publicHost(h.get("host") || "");
  return {
    value: await getDetail(host, locale, key),
    origin:
      (host === "localhost" || host === "127.0.0.1" ? "http://" : "https://") +
      host,
  };
});
async function nativeMetadata({
  params,
}: {
  params: Promise<{ locale: string; key: string }>;
}): Promise<Metadata> {
  const { locale, key } = await params;
  if (!isLocale(locale))
    return { title: "KidFlix", robots: { index: false, follow: false } };
  const { value, origin } = await load(locale, key);
  const base=experienceMetadata(value, origin, locale, key);
  if(!value)return base;
  try{const languages=await kidflixAlternates(key);return {...base,alternates:{...base.alternates,...(Object.keys(languages).length>1?{languages}:{})}}}catch{return base;}
}
async function NativePage({
  params,
}: {
  params: Promise<{ locale: string; key: string }>;
}) {
  const { locale, key } = await params;
  if (!isLocale(locale)) notFound();
  const { value } = await load(locale, key);
  if (!value) notFound();
  const h=await headers(),host=publicHost(h.get("host")||"");
  if(host!=="localhost"&&host!=="127.0.0.1"&&eligiblePageRequest(h)){
    const releaseId=value.releaseId;
    after(async()=>{try{const db=await createServiceClient();const {data,error}=await db.rpc("ac_kidflix_record_page_request_r2",{p_release_id:releaseId}).abortSignal(AbortSignal.timeout(3000));if(error||data!==true)console.warn("[KIDFLIX] PAGE_REQUEST_NOT_RECORDED")}catch{console.warn("[KIDFLIX] PAGE_REQUEST_UNAVAILABLE")}});
  }
  return <ApkPdfBoundary enabled={usesApkPdfCompatibility(h.get("user-agent")||"")}><Detail locale={locale} value={value}/></ApkPdfBoundary>;
}

type SeoPageProps={params:Promise<{locale:string;key:string}>};
export async function generateMetadata(props:SeoPageProps){const p=await props.params;const base=await nativeMetadata(props);return seoMetadata('kidflix',`/kidflix/${p.locale}/experience/${encodeURIComponent(p.key)}`,base);}
export default async function Page(props:SeoPageProps){const p=await props.params;const [body,base]=await Promise.all([NativePage(props),nativeMetadata(props)]);return <>{body}{!noindex(base)?<SeoEnhancements world="kidflix" path={`/kidflix/${p.locale}/experience/${encodeURIComponent(p.key)}`} base={base}/>:null}</>;}
