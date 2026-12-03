// Browser fixture only: preserve real links, expose stable current-route query.
const params=new URLSearchParams(window.location.search);
export function usePathname(){return "/kidflix/"+(params.get("locale")||"fr")+(params.get("family")?"/explore/"+params.get("family"):"")}
export function useSearchParams(){return params}
export function useRouter(){return {push:(href:string)=>{window.location.href=href},replace:(href:string)=>{window.location.replace(href)},refresh:()=>window.location.reload(),prefetch:()=>{},back:()=>window.history.back(),forward:()=>window.history.forward()}}
export function useParams(){return {locale:params.get("locale")||"fr"}}
export function useSelectedLayoutSegment(){return null}
export function useSelectedLayoutSegments(){return []}
