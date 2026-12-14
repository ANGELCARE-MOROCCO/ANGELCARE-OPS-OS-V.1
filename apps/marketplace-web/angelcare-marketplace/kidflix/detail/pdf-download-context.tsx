"use client";
import {createContext,useContext} from "react";
import type {Locale} from "../catalogue";
import type {Row} from "./model";
export type PdfDownloadRequest={m:Row;locale:Locale;assetId:string;outputId:string;previewBytes?:Uint8Array};
export const PdfDownloadContext=createContext<((request:PdfDownloadRequest)=>void)|null>(null);
export const usePdfDownload=()=>useContext(PdfDownloadContext);
