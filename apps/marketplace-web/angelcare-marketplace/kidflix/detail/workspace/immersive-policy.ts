import type { PlayerProps } from "../shared";

/**
 * KidFlix R7: presentation decisions, not a second player dispatcher.
 * The native 16-family/64-mode registry and the published media bindings
 * remain authoritative. Never synthesize artwork, a player or a media URL.
 */
export type ImmersiveKind =
  | "reading"
  | "cinema"
  | "listening"
  | "visual"
  | "presentation"
  | "interactive"
  | "workspace";

export type ImmersivePolicy = {
  kind: ImmersiveKind;
  allowExpand: boolean;
  allowLandscape: boolean;
  preferLandscape: boolean;
  ownsFullscreen: boolean;
};

const KIND: Record<string, ImmersiveKind> = {
  documents: "reading",
  printables: "reading",
  stories: "reading",
  learning: "interactive",
  video: "cinema",
  audio: "listening",
  "visual-cards": "visual",
  presentations: "presentation",
  assessments: "interactive",
  activities: "interactive",
  tools: "workspace",
  planners: "workspace",
  forms: "workspace",
  community: "workspace",
  commerce: "workspace",
  bundles: "workspace",
};

const LANDSCAPE_OPTIONAL = new Set([
  "documents", "printables", "stories", "visual-cards",
  "presentations", "video", "activities",
]);

/** Called with the existing published PlayerProps; no hard-coded assets. */
export function immersivePolicy(p: PlayerProps): ImmersivePolicy {
  const family = String(p.m.family || "");
  const packageId = p.d.interactivePackage?.id;
  // Published HTML has its OWN secure fullscreen/landscape controls and bridge.
  // Keep those buttons single-source, don't overlay another competing toolbar.
  if (typeof packageId === "string" && packageId.trim())
    return {
      kind: "interactive",
      allowExpand: true,
      allowLandscape: true,
      preferLandscape: false,
      ownsFullscreen: true,
    };

  let kind = KIND[family] || "workspace";
  let allowLandscape = LANDSCAPE_OPTIONAL.has(family);
  let preferLandscape = family === "presentations";

  if (family === "video") {
    const vertical = p.engine === "vertical" ||
      p.d.mode === "Vertical / Mobile Video Viewer";
    allowLandscape = !vertical;
    preferLandscape = !vertical;
  }

  if (family === "learning") {
    const units = Array.isArray(p.d.units) ? p.d.units : [];
    const index = Math.max(0, Math.min(units.length - 1, Number(p.state.index) || 0));
    const unit = units[index];
    const assetId = unit?.assetId;
    const mime = typeof assetId === "string" &&
      p.m.bindings?.media?.[assetId]?.mime;
    if (typeof mime === "string" && mime.startsWith("video/")) {
      kind = "cinema";
      allowLandscape = true;
      preferLandscape = true;
    } else if (typeof mime === "string" && mime.startsWith("audio/")) {
      kind = "listening";
    } else if (mime === "application/pdf" ||
      (typeof mime === "string" && mime.startsWith("image/"))) {
      kind = "reading";
      allowLandscape = true;
    }
  }

  if (family === "activities") {
    // Do not turn keyboard, answers and timers sideways by default.
    preferLandscape = false;
  }
  return {
    kind,
    allowExpand: Boolean(KIND[family]),
    allowLandscape,
    preferLandscape,
    ownsFullscreen: false,
  };
}
