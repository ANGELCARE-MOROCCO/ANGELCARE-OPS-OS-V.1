import {EffectiveCatalogue} from '../storefront-placement/EffectiveCatalogue';
import type { StorefrontExperience } from "../catalog-discovery/types";
import {
  storefrontExperience,
  searchDiscovery,
} from "../catalog-discovery/repository";
import { completeStorefront } from "../storefront-immersive/pagination";
import {
  emptyNative,
  type NativeContext,
} from "../storefront-immersive/native-context";
import { GlobalPublicShell } from "../public-universe/components/GlobalPublicShell";
import { ApprovedStorefront } from "./ApprovedStorefront";
import type { LinkedInventory } from "./model";
/** Linked universes keep their native membership, publication and territory rules. */
export async function ApprovedStorefrontPage({
  experience,
  native = emptyNative(),
  builtinWorldId,
}: {
  experience: StorefrontExperience;
  native?: NativeContext;
  builtinWorldId?: string | null;
}) {
  const complete = await completeStorefront(experience, searchDiscovery),
    linked: LinkedInventory = {},
    errors: string[] = [];
  const requested =
    experience.key === "development"
      ? (["kits"] as const)
      : experience.key === "kits"
        ? (["development"] as const)
        : experience.key === "professionals" ||
            experience.key === "quality-check"
          ? (["academy"] as const)
          : [];
  await Promise.all(
    requested.map(async (key) => {
      try {
        const value = await storefrontExperience({
          locale: experience.locale,
          key,
          territoryCode: experience.territoryCode,
        });
        linked[key] = await completeStorefront(value, searchDiscovery);
      } catch {
        errors.push(key);
      }
    }),
  );
  return (
    <GlobalPublicShell
      locale={experience.locale}
      navigation={[]}
      variant="marketplace"
    >
      <ApprovedStorefront
        key={
          experience.key +
          ":" +
          experience.locale +
          ":" +
          (experience.territoryCode || "")
        }
        experience={complete}
        native={native}
        linked={linked}
        linkedErrors={errors}
        builtinWorldId={builtinWorldId}
      />
      <EffectiveCatalogue experience={complete}/>
    </GlobalPublicShell>
  );
}
