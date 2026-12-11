import {experienceSource,sourcePosition} from "../experience-authority";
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
export function immersivePolicy(p: PlayerProps,actualFormat?:string): ImmersivePolicy {
  const family = String(p.m.family || "");
  const delivery=experienceSource(p.m,p.d,p.engine);
  // Published HTML has its OWN secure fullscreen/landscape controls and bridge.
  // Keep those buttons single-source, don't overlay another competing toolbar.
  if (delivery.mode==="html")
    return {
      kind: "interactive",
      allowExpand: true,
      allowLandscape: true,
      preferLandscape: false,
      ownsFullscreen: true,
    };

  if(actualFormat==="PDF")return {kind:"reading",allowExpand:true,allowLandscape:true,preferLandscape:false,ownsFullscreen:false};
  if(["PNG","JPEG","WEBP","AVIF"].includes(actualFormat||""))return {kind:family==="visual-cards"?"visual":"reading",allowExpand:true,allowLandscape:true,preferLandscape:false,ownsFullscreen:false};
  if(actualFormat==="MP3")return {kind:"listening",allowExpand:true,allowLandscape:false,preferLandscape:false,ownsFullscreen:false};
  if(actualFormat==="MP4")return {kind:"cinema",allowExpand:true,allowLandscape:true,preferLandscape:false,ownsFullscreen:false};
  if(delivery.mode==="mixed"){const k=delivery.units[sourcePosition(delivery.units,p.state)]?.kind;return {kind:k==="video"?"cinema":k==="audio"?"listening":k==="image"?"visual":"reading",allowExpand:true,allowLandscape:k!=="audio",preferLandscape:k==="video",ownsFullscreen:false};}
  const activeKind=family==="visual-cards"?undefined:delivery.units[sourcePosition(delivery.units,p.state)]?.kind;
  if(activeKind==="pdf")return {kind:"reading",allowExpand:true,allowLandscape:true,preferLandscape:false,ownsFullscreen:false};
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
