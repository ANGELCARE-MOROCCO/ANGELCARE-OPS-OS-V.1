/** No visitor identifier, cookie, IP, URL or referrer is retained by this counter. */
export function eligiblePageRequest(h:Pick<Headers,"get">):boolean {
 if(h.get("dnt")==="1"||h.get("sec-gpc")==="1"||h.get("x-kidflix-preview")==="1")return false;
 if(h.get("next-router-prefetch")||h.get("next-router-segment-prefetch")||/prefetch|prerender/i.test((h.get("purpose")||"")+" "+(h.get("sec-purpose")||"")))return false;
 const agent=h.get("user-agent")||"";
 if(!agent||/bot\b|crawler|spider|headless|curl\b|wget\b|monitoring|preview/i.test(agent))return false;
 if(h.get("sec-fetch-dest")==="document"&&h.get("sec-fetch-mode")==="navigate")return true;
 return h.get("rsc")==="1"&&h.get("sec-fetch-site")==="same-origin"&&h.get("sec-fetch-mode")==="cors";
}
