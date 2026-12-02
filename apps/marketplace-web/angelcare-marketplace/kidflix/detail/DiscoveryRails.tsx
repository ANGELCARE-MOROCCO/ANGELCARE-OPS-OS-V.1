"use client";
import { KidFlixExperienceCard360 } from "../card360/KidFlixExperienceCard360";
import type {Locale,Resource} from "../catalogue";
import type {Row} from "./model";
import s from "./detail.module.css";
import {DiscoveryExperience} from "./DiscoveryExperience";
export function ResourceCard({item,locale,reason,skillVariant=false}:{item:Resource&{facts?:Row};reason?:string;locale:Locale;skillVariant?:boolean}){return <KidFlixExperienceCard360 item={item} locale={locale} reason={reason} className={skillVariant?s.skillCard:""}/>}
/** R9 replaces only the detail recommendation surface. */
export function DiscoveryRails({m,locale,context={}}:{m:Row;locale:Locale;context?:Row}) {return <DiscoveryExperience m={m} locale={locale} context={context}/>;}
