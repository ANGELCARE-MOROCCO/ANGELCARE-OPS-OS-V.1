import {b2bReviews} from '@/angelcare-marketplace/b2b-commerce-experience/approved-detail/review-server';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){return b2bReviews(request,(await params).slug)}
export const POST=GET;
