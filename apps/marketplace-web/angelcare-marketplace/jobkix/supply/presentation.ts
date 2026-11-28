import { offerObject, offerString, type OfferData } from '../opportunity';
/** Private preview adapter shares the public schema. It does not grant public visibility. */
export function supplyPreview(record:OfferData,sourceName=''):OfferData{
 const n=offerObject(record.normalized);
 return {...n,id:record.id,title:record.title,employerName:record.company,country:record.country,city:record.city,
  description:record.description,sourceOrigin:'external',originalSourceName:sourceName,
  originalSourceUrl:record.canonical_url,sourceObservedAt:record.last_seen,
  externalApplyUrl:n.applicationUrl,publishedAt:record.published_at,expiresAt:n.expiresAt,
  liveIn:n.liveIn==='yes'?true:n.liveIn==='no'?false:null,
  state:record.state,identityReview:null,organizationId:null,questions:[],requiredDocument:false,
  originalLocale:offerString(n,'originalLocale')};
}
