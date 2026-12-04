import type {ExperienceSchemaBlueprint,ExperienceVariantGroupBlueprint} from '../category-native/types'
import type {AdaptiveExperienceData,CategoryNativeVariant} from './types'
import {customerFieldsForValues} from '../customer-experience/configuration-fields'
import {validateCategoryNativeConfiguration} from './validation'
import {atomicJourneyIntent} from '../atomic-offer-experience/journey-intent'

export function sourceValues(data:AdaptiveExperienceData):Record<string,unknown>{
  return {...data.item.experience_configuration,...Object.fromEntries(data.fieldValues.map(f=>[f.field.field_key,f.value]))}
}
export function publishedServiceGroups(groups:ExperienceVariantGroupBlueprint[],variants:CategoryNativeVariant[]){
  return groups.flatMap(group=>{
    const values=group.values.filter(value=>variants.some(v=>v.status==='active'&&v.configuration[group.group_key]===value))
    return values.length?[{...group,values}]:[]
  })
}
/** A request validates customer choices. Catalogue-authoring completeness remains with publication/import. */
export function serviceRequestValidation(schema:ExperienceSchemaBlueprint,published:Record<string,unknown>,groups:ExperienceVariantGroupBlueprint[],variants:CategoryNativeVariant[],request:Record<string,unknown>,checkRequired=true){
  const fields=customerFieldsForValues(schema,published)
  const customerSchema={...schema,fields:fields.map(f=>({...f,required:checkRequired&&f.required}))}
  const input:Record<string,unknown>={}
  for(const field of fields){
    const supplied=request[field.field_key]
    input[field.field_key]=supplied??(field.field_type==='boolean'?false:[])
  }
  const result=validateCategoryNativeConfiguration(customerSchema,input)
  for(const field of fields){
    const value=result.normalized[field.field_key]
    if(Array.isArray(value)&&value.some(v=>typeof v!=='string'||!field.allowed_values.includes(v))){
      result.errors[field.field_key]=`${field.label_fr} : choisissez uniquement parmi les options publiées.`
      result.normalized[field.field_key]=value.filter(v=>typeof v==='string'&&field.allowed_values.includes(v))
    }
  }
  // Only publisher values can supply policy, age, capacity, price or authoring fields.
  const authoritative=Object.fromEntries(schema.fields.map(f=>[f.field_key,published[f.field_key]??f.default_value??null]))
  result.normalized={...authoritative,...result.normalized}
  const selected:Record<string,unknown>={}
  for(const group of publishedServiceGroups(groups,variants)){
    const value=request[group.group_key]
    if(typeof value==='string'&&group.values.includes(value)){result.normalized[group.group_key]=value;selected[group.group_key]=value}
    else if(value||checkRequired&&group.required)result.errors[group.group_key]=`${group.label_fr} : choisissez une option publiée.`
  }
  if(Object.keys(selected).length&&!variants.some(v=>v.status==='active'&&Object.entries(selected).every(([k,value])=>v.configuration[k]===value)))result.errors.variant='Cette combinaison n’est plus proposée.'
  const intent=atomicJourneyIntent(schema,request)
  for(const key of ['requestedDate','requestedTime','childrenCount'] as const){
    if(request[key]!==undefined&&request[key]!==null&&request[key]!==''&&intent[key]===undefined)result.errors[key]='Préférence invalide.'
  }
  for(const key of ['city','duration'] as const)if(request[key]!==undefined&&(typeof request[key]!=='string'||request[key].length>100))result.errors[key]='Préférence trop longue ou invalide.'
  result.normalized={...result.normalized,...intent}
  result.valid=Object.keys(result.errors).length===0
  return result
}
