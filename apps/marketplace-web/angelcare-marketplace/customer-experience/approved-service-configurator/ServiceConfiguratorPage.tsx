import type {AdaptiveExperienceData} from '../../category-native-experience/types'
import {buildPublicExperience360} from '../../public-experience-authority/public-experience-360'
import {buildServiceView} from '../../service-commerce-experience/model'
import {ServiceConfiguratorBody} from './ServiceConfiguratorBody'

/** Same public dossier authority as service detail; no customer policies or imagery are fabricated. */
export async function ServiceConfiguratorPage({data}:{data:AdaptiveExperienceData}) {
  const publicDossier=await buildPublicExperience360(data)
  return <ServiceConfiguratorBody key={`${data.item.id}:${data.locale}`} data={data} view={buildServiceView(publicDossier)}/>
}
