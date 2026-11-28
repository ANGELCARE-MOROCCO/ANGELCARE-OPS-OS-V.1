import React from 'react';
export default function Link({href,children,prefetch,scroll,replace,...props}:any){return <a {...props} href={href}>{children}</a>;}
export function useRouter(){return {push:(url:string)=>{history.pushState(null,'',url);window.dispatchEvent(new Event('qa:navigation'));},replace:(url:string)=>{history.replaceState(null,'',url);window.dispatchEvent(new Event('qa:navigation'));},refresh:()=>window.dispatchEvent(new Event('qa:refresh'))};}
export function usePathname(){return location.pathname;}
export function useSearchParams(){return new URLSearchParams(location.search);}
