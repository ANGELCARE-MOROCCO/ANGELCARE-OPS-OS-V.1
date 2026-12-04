import type { AdaptiveExperienceData } from "../../category-native-experience/types";
import { buildPublicExperience360 } from "../../public-experience-authority/public-experience-360";
import { buildServiceView } from "../../service-commerce-experience/model";
import { publishedServiceGroups } from "../../category-native-experience/service-request";
import { ServiceConfiguratorBody } from "./ServiceConfiguratorBody";

/** Same public dossier authority as service detail; no customer policies or imagery are fabricated. */
export async function ServiceConfiguratorPage({
  data,
}: {
  data: AdaptiveExperienceData;
}) {
  const displayed = {
    ...data,
    variantGroups: publishedServiceGroups(data.variantGroups, data.variants),
  };
  const publicDossier = await buildPublicExperience360(displayed);
  return (
    <ServiceConfiguratorBody
      key={`${data.item.id}:${data.locale}`}
      data={displayed}
      view={buildServiceView(publicDossier)}
    />
  );
}
