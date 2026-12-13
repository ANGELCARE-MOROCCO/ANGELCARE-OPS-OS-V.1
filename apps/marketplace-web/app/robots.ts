import type {MetadataRoute} from 'next'
import {buildRobots} from '@/angelcare-marketplace/web-presence/runtime'
import {ORIGIN} from '@/angelcare-marketplace/public-indexing/policy'
export const dynamic='force-dynamic'
export const revalidate=0
export default async function robots():Promise<MetadataRoute.Robots>{const value=await buildRobots();return {...value,host:ORIGIN,sitemap:ORIGIN+'/sitemap.xml'}}
