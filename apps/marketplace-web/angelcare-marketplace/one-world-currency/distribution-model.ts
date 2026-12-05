export type Country={code:string;name:string;region:string;currency:string}
export type Rule={formula:string;global_scope:boolean;include_countries:string[];exclude_countries:string[];include_regions:string[];exclude_regions:string[];include_currencies:string[];exclude_currencies:string[]}
export const formulas=[['global','Global'],['countries','Selected countries only'],['exceptCountries','Global except countries'],['regions','Selected regions'],['exceptRegions','Global except regions'],['regionPlus','Regions + countries'],['regionMinus','Regions − countries'],['euro','EUR markets'],['gcc','GCC'],['africa','Africa'],['morocco','Morocco only'],['international','International excluding Morocco'],['currencies','Selected currencies'],['custom','Custom combination'],['native','Restore native distribution']] as const
export function preset(formula:string):Rule{
 const r:Rule={formula,global_scope:['global','exceptCountries','exceptRegions','international'].includes(formula),include_countries:[],exclude_countries:[],include_regions:[],exclude_regions:[],include_currencies:[],exclude_currencies:[]}
 if(formula==='euro')r.include_currencies=['EUR']
 if(formula==='gcc')r.include_regions=['GCC']
 if(formula==='africa')r.include_regions=['Africa']
 if(formula==='morocco')r.include_countries=['MA']
 if(formula==='international')r.exclude_countries=['MA']
 return r
}
export function allows(r:Rule,c:Country){return (r.global_scope||r.include_countries.includes(c.code)||r.include_regions.includes(c.region)||r.include_currencies.includes(c.currency))&&!r.exclude_countries.includes(c.code)&&!r.exclude_regions.includes(c.region)&&!r.exclude_currencies.includes(c.currency)}
