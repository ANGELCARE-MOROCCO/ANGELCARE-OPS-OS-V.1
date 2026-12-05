import {courseReviews} from '@/angelcare-marketplace/academy-commerce-experience/approved-detail/review-server';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){return courseReviews(request,(await params).slug)}
export const POST=GET;
