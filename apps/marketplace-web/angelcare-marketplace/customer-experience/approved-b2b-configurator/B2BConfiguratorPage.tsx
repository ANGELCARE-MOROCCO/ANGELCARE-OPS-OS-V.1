import type { AdaptiveExperienceData } from "../../category-native-experience/types";
import { buildPublicExperience360 } from "../../public-experience-authority/public-experience-360";
import { evaluatePublicExperienceTruth } from "../../public-experience-authority/truth-firewall";
import { buildB2BView } from "../../b2b-commerce-experience/model";
import { B2BConfiguratorBody } from "./B2BConfiguratorBody";
export async function B2BConfiguratorPage({
  data,
}: {
  data: AdaptiveExperienceData;
}) {
  const dossier = await buildPublicExperience360(data);
  return (
    <B2BConfiguratorBody
      key={data.item.id + ":" + data.locale}
      data={data}
      view={buildB2BView(dossier, evaluatePublicExperienceTruth(dossier))}
    />
  );
}
