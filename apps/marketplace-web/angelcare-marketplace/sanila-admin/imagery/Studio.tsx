"use client";
import { ImageryStudio as NativeMarketplaceImageryStudio } from "../../marketplace-imagery/Studio";
import { sanilaStudioAdapter } from "./StudioAdapter";
export function ImageryStudio(){return <NativeMarketplaceImageryStudio adapter={sanilaStudioAdapter}/>;}
