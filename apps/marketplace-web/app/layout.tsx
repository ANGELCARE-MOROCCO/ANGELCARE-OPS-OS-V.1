import {Suspense} from 'react';
import {UnifiedTelemetryR18} from '@/angelcare-marketplace/store-xray/UnifiedTelemetryR18';
import {MarketplaceTelemetry} from '@/angelcare-marketplace/store-xray/MarketplaceTelemetry';
import { WorldBoundary } from '@/angelcare-marketplace/jobkix/client/WorldBoundary';
import type { Metadata } from "next";
import "./globals.css";
import GlobalLocalStoragePersistenceBridge from "@/components/persistence/GlobalLocalStoragePersistenceBridge";
import DesktopRuntimeBridge from "@/components/desktop/DesktopRuntimeBridge";
import AngelCareAnalytics from "@/components/analytics/AngelCareAnalytics";
import { buildWebPresenceMetadata } from "@/angelcare-marketplace/web-presence/runtime";
import { headers } from 'next/headers';
import { jobkixPresentation } from '@/angelcare-marketplace/jobkix/presentation-context';
import { direction } from '@/angelcare-marketplace/jobkix/i18n';
import { MARKETPLACE_LOCALE_HEADER, trustedMarketplaceLocale } from '@/angelcare-marketplace/seo-public-r6/locale';

export async function generateMetadata(): Promise<Metadata> {
  return buildWebPresenceMetadata('GLOBAL_DOMAIN')
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const jobkix=jobkixPresentation(requestHeaders);
  const marketplaceLocale = trustedMarketplaceLocale(requestHeaders.get(MARKETPLACE_LOCALE_HEADER));
  const locale = jobkix?.locale || marketplaceLocale || 'en';
  return (
    <html lang={locale} dir={jobkix ? direction(jobkix.locale) : marketplaceLocale === 'ar' ? 'rtl' : 'ltr'}>
      <body className="min-h-full flex flex-col">
        {children}
        <WorldBoundary><GlobalLocalStoragePersistenceBridge /><DesktopRuntimeBridge /></WorldBoundary>
        <Suspense fallback={null}><UnifiedTelemetryR18/><MarketplaceTelemetry/></Suspense>
        <AngelCareAnalytics />
      </body>
    </html>
  )
}
