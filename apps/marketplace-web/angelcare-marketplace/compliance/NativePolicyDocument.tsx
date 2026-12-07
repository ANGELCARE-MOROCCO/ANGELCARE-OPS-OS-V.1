import type {LegalKind,LegalLocale} from "./legal-policy";
import {LegalExcellence} from "./LegalExcellence";
export function NativePolicyDocument({kind,locale,sourceIssue=false}:{kind:LegalKind;locale:LegalLocale;sourceIssue?:boolean}){
 return <LegalExcellence kind={kind} locale={locale} sourceIssue={sourceIssue}/>;
}
