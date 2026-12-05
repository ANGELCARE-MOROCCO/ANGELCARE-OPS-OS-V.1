'use client'
import {Globe2} from 'lucide-react'
import {countryName,flagPath} from './radar-model-r15'
export function CountryFlag({code}:{code?:string|null}){const src=flagPath(code),name=countryName(code);return src?<img src={src} width={14} height={10} alt="" title={name} style={{display:'inline-block',width:14,height:10,objectFit:'contain',verticalAlign:'-1px',flexShrink:0}}/>:<Globe2 size={12} aria-label={name} style={{verticalAlign:'-1px',flexShrink:0}}/>}
export function CountryLabel({code}:{code?:string|null}){return <span title={code||'??'} style={{display:'inline-flex',alignItems:'center',gap:4}}><CountryFlag code={code}/>{countryName(code)}</span>}
