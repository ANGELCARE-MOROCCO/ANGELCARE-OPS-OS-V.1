import type { MetadataRoute } from 'next'
import { ORIGIN,PREFIX } from '@/angelcare-marketplace/localization-intelligence/publisher/policy'
export default function robots():MetadataRoute.Robots{return {rules:{userAgent:'*',allow:['/','/ads.txt','/sitemap.xml','/sitemaps/'],disallow:['/angelcare-360-command-center/','/carelink/','/carelink-ops/',...['admin','partner','family','provider','trainer','workspace'].map(s=>PREFIX+'/'+s+'/')]},sitemap:ORIGIN+'/sitemap.xml'}}
