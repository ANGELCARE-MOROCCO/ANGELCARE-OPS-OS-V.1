import type { SourceArea } from './contracts';
export const METRIC_CONTRACTS = {
 applications:{area:'vacancies',meaning:'Current recorded native application stages; external clicks are excluded.'},
 interviews:{area:'vacancies',meaning:'Recorded interview lifecycle. Counts are not attendance or successful placements.'},
 offers:{area:'vacancies',meaning:'Recorded employment offers. Acceptance alone is not a separately confirmed hire.'},
 talent:{area:'vacancies',meaning:'Candidate visibility declarations in aggregate. No candidate identity or profile is exposed.'},
 accounts:{area:'verification',meaning:'Current JOBKIX account states. No passwords, session details or identity-provider traffic.'},
 teams:{area:'verification',meaning:'Current organization membership states. No member identity or privilege-changing action.'},
 files:{area:'health',meaning:'File lifecycle states only. No filename, owner, object key or attachment bytes.'},
 privacy:{area:'cases',meaning:'Privacy request lifecycle, not proof that erasure or retention obligations were fulfilled.'},
 searches:{area:'vacancies',meaning:'Saved-search frequency declarations. No query text, matching score or search traffic inference.'},
 vacancies:{area:'vacancies',meaning:'Current native vacancy states. Supply publication is inspected in Strategic Supply.'},
 schema:{area:'health',meaning:'Installed JOBKIX schema checkpoints. This does not verify deployed images, backups or disaster recovery.'},
 notifications:{area:'health',meaning:'Native delivery lifecycle. Provider acceptance is not inbox delivery.'},
 consents:{area:'cases',meaning:'Recorded consent editions in aggregate. No subject identity or consent document is exposed.'},
 taxonomy:{area:'taxonomy',meaning:'Current professional taxonomy publication states.'},
} as const satisfies Record<string,{area:SourceArea;meaning:string}>;
export type MetricDomain = keyof typeof METRIC_CONTRACTS;
const BINDINGS:Record<string,Record<string,MetricDomain>>={
 employment:{Applications:'applications','Hiring Pipelines':'applications',Interviews:'interviews','Offers & Placements':'offers','Talent Discovery':'talent'},
 people:{'Candidate Accounts':'accounts',Onboarding:'accounts','Teams & Access':'teams','Account Lifecycle':'accounts',Restrictions:'accounts','Consent & Privacy':'consents'},
 global:{'Countries & Regions':'vacancies','Search & SEO':'searches'},
 intelligence:{Acquisition:'accounts',Activation:'accounts','Matching Quality':'searches','Hiring Conversion':'applications',Retention:'accounts',Experiments:'searches',Forecasts:'vacancies'},
 platform:{Authentication:'accounts','File Security':'files',Integrations:'notifications',Configuration:'schema',Permissions:'teams',Privacy:'privacy',Releases:'schema','Disaster Recovery':'schema'},
};
export function metricDomain(workspace:string,tab:string):MetricDomain|null{return BINDINGS[workspace]?.[tab]||null;}
export interface OperatorMetrics {domain:MetricDomain;total:number;states:Record<string,number>;createdByWeek:{week:string;count:number}[];asOf:string;scope:string;historyScope:string}
