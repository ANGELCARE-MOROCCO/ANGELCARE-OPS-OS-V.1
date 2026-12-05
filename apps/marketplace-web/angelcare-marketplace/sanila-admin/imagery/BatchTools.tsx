"use client";
import { BatchTools as NativeBatchTools, CopyPageImagery as NativeCopyPageImagery } from "../../marketplace-imagery/BatchTools";
import { sanilaStudioAdapter } from "./StudioAdapter";
export function BatchTools(props:Omit<React.ComponentProps<typeof NativeBatchTools>,"adapter">){return <NativeBatchTools {...props} adapter={sanilaStudioAdapter}/>;}
export function CopyPageImagery(props:Omit<React.ComponentProps<typeof NativeCopyPageImagery>,"adapter">){return <NativeCopyPageImagery {...props} adapter={sanilaStudioAdapter}/>;}
