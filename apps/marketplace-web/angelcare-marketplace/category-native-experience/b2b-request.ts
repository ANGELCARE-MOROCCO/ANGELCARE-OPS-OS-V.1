import type {ExperienceSchemaBlueprint} from '../category-native/types';
import {customerFieldsForValues} from '../customer-experience/configuration-fields';
import {validateCategoryNativeConfiguration} from './validation';
/** Published offer facts are immutable in a request. Only actual customer fields and published choices may vary. */
export function b2bRequestValidation(schema:ExperienceSchemaBlueprint,source:Record<string,unknown>,requested:Record<string,unknown>){
 const values={...source},editable=new Set(customerFieldsForValues(schema,source).map(f=>f.field_key));
 for(const key of editable)if(Object.hasOwn(requested,key))values[key]=requested[key];
 for(const group of schema.variant_groups){const v=requested[group.group_key];if(typeof v==='string'&&group.values.includes(v))values[group.group_key]=v;}
 const result=validateCategoryNativeConfiguration(schema,values);
 // Catalogue publication checks belong to publishing. A customer only completes request inputs.
 const requestKeys=new Set([...editable,...schema.variant_groups.map(g=>g.group_key)]);
 const errors=Object.fromEntries(Object.entries(result.errors).filter(([key])=>requestKeys.has(key)));
 for(const group of schema.variant_groups){
  const choice=values[group.group_key];
  if(typeof choice==='string'&&group.values.includes(choice))result.normalized[group.group_key]=choice;
  else if(group.required)errors[group.group_key]=`${group.label_fr} est requis.`;
 }
 return {...result,errors,valid:Object.keys(errors).length===0};
}
