import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Next.js streams dynamic metadata into the body for ordinary clients.
  // Googlebot must receive route-specific canonical/title metadata in <head>.
  // This includes the 2026 Next.js HTML-limited crawler defaults plus Googlebot;
  // unlike /.*/, it does not delay the initial response for human browsers.
  // Review this list when upgrading Next.js: htmlLimitedBots overrides defaults.
  htmlLimitedBots: /Googlebot|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quoralinkpreview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i,
  async redirects() {
    return [
      { source: '/', destination: '/angelcare-marketplace/fr', permanent: true },
    ]
  },

  typescript: {
    tsconfigPath: 'tsconfig.vercel-production.json',
  },
  // Disabled until the Next 16 next/link ReactNode typing defect is resolved.
  typedRoutes: false,

  // AC360_BUILD_STABILITY_LOCK
  // Prevent Vercel/Next webpack cache serialization crashes caused by very large AC360 French cockpit bundles.
  experimental: {
    // Legacy asset edits remain supported; new ZIP imports use 4 MiB chunks.
    proxyClientMaxBodySize: '70mb',
    webpackBuildWorker: false,
    // Allows a 1 MB staff portrait plus normal multipart form overhead.
    // The application and Supabase bucket still enforce the strict 1 MB image rule.
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },

  webpack: (config) => {
    config.cache = false
    return config
  },

  outputFileTracingIncludes: {
    '/api/kidflix/pdf-runtime/\\[\\.\\.\\.file\\]': ['node_modules/pdfjs-dist/legacy/build/pdf.mjs', 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', 'node_modules/pdfjs-dist/cmaps/**/*', 'node_modules/pdfjs-dist/standard_fonts/**/*', 'node_modules/pdfjs-dist/LICENSE'],
    '/api/angelcare-marketplace/admin/seo-power': ['angelcare-marketplace/seo-power/INSTALL_SEO_POWER_R1.sql'],
    '/api/academy/cohorts/[id]/pdf': ['node_modules/@sparticuz/chromium/bin/**/*'],
    '/api/academy/programs/[id]/pdf': ['node_modules/@sparticuz/chromium/bin/**/*'],
    '/api/academy/trainers/[id]/payments/[paymentId]/receipt/pdf': ['node_modules/@sparticuz/chromium/bin/**/*'],
  },

  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core', '@crawlee/cheerio', '@crawlee/core', '@crawlee/utils', 'linkinator'],

  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
