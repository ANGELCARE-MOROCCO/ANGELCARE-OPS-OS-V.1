import {lazy,Suspense,createElement} from 'react'
export default function dynamic(load:()=>Promise<any>){const Component=lazy(()=>load().then(m=>({default:m.default||m})));return (props:any)=><Suspense fallback={<div>Chargement de la carte…</div>}>{createElement(Component,props)}</Suspense>}
