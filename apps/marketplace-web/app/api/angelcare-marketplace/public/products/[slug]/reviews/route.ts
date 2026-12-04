import {productReviews} from '@/angelcare-marketplace/product-commerce-experience/approved-detail/review-server'
export const dynamic='force-dynamic'
type Context={params:Promise<{slug:string}>}
export async function GET(request:Request,{params}:Context){return productReviews(request,(await params).slug)}
export async function POST(request:Request,{params}:Context){return productReviews(request,(await params).slug)}
