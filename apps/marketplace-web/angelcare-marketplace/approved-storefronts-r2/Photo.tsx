"use client";
import { useContext, useState } from "react";
import { offerMedia } from "../storefront-immersive/contract";
import { ManagedImage } from "../marketplace-imagery/ManagedImage";
import { ImageryContext } from "../marketplace-imagery/Runtime";
import { illustration, type ApprovedKey } from "./model";
import s from "./storefront.module.css";
/** Studio-owned editorial placements never replace canonical offer covers. */
export function Photo({
  world,
  name,
  slot,
  alt = "",
  priority = false,
  source,
}: {
  world: ApprovedKey;
  name: string;
  slot: string;
  alt?: string;
  priority?: boolean;
  source?: unknown;
}) {
  const context = useContext(ImageryContext),
    [failed, setFailed] = useState(""),
    src = offerMedia(source) || illustration(world, name);
  const next = world + ".approved-r2." + slot;
  const legacy =
    world === "development" || world === "kits" || world === "academy"
      ? world + ".visual.immersive-storefront.1"
      : world + ".visual." + world + ".1";
  const effective = context.config.slots[next]
    ? next
    : slot === "hero" && context.config.slots[legacy]
      ? legacy
      : next;
  return (
    <div className={s.photo} data-approved-image={next}>
      {context.config.slots[effective] || failed !== src ? (
        <ManagedImage
          slot={effective}
          src={src}
          alt={alt}
          width={1440}
          height={900}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onError={() => setFailed(src)}
        />
      ) : (
        <span className={s.imageFallback}>{alt || "ANGELCARE"}</span>
      )}
    </div>
  );
}
