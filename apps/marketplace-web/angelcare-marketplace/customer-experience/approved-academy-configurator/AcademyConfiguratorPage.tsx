import type { AdaptiveExperienceData } from "../../category-native-experience/types";
import { buildPublicExperience360 } from "../../public-experience-authority/public-experience-360";
import { evaluatePublicExperienceTruth } from "../../public-experience-authority/truth-firewall";
import { buildAcademyView } from "../../academy-commerce-experience/model";
import { AcademyConfiguratorBody } from "./AcademyConfiguratorBody";
/** Use the exact public course projection; source pricing and operational handover remain native. */
export async function AcademyConfiguratorPage({
  data,
}: {
  data: AdaptiveExperienceData;
}) {
  const dossier = await buildPublicExperience360(data);
  return (
    <AcademyConfiguratorBody
      key={data.item.id + ":" + data.locale}
      data={data}
      view={buildAcademyView(dossier, evaluatePublicExperienceTruth(dossier))}
    />
  );
}
