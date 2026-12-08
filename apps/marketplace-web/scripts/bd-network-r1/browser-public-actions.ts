// Isolated browser fixture only; never imported by production.
export async function resolveBDReferences(_keys:string[]){return [] as {lookup_key:string;reference:string}[]}

export async function resolveBDPublicIdentity(keys:string[]){return {revision:"0",rows:await resolveBDReferences(keys),visual:null,mode:"none" as const}}
