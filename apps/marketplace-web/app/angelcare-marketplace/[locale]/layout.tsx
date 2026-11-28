import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { isLocale } from '@/angelcare-marketplace/localization-intelligence/publisher/policy'
export default async function LocaleLayout({children,params}:{children:ReactNode;params:Promise<{locale:string}>}){const {locale}=await params;if(!isLocale(locale))notFound();return <div lang={locale} style={{display:'contents'}}>{children}</div>}
