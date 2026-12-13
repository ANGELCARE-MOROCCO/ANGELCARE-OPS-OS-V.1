import type { SupabaseClient } from "@supabase/supabase-js";
export declare function createServiceClient(): Promise<SupabaseClient>;
export declare const WORLDS: Array<{ key: string }>;
export declare const SANILA_PUBLIC_PAGES: Array<{ slug: string }>;
export declare function sanilaHref(slug: string): string;
export declare const SANILA_LOCKED_ROUTES: Set<string>;
export declare function getSanilaWorldState(): Promise<{
  publishedAt: string | null;
  pages: Record<
    string,
    {
      slug: string;
      isCustom?: boolean;
      publishedData?: object | null;
      deletedAt?: string | null;
      pausedAt?: string | null;
      seo?: { noindex: boolean };
    }
  >;
}>;
export declare function safeSitemapPath(value: unknown): string | null;
export declare function sitemapPage(value: unknown): {
  total: number;
  page: number;
  items: Record<string, unknown>[];
};
