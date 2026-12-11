import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const base = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(base, path), "utf8");
const d = "angelcare-marketplace/kidflix/detail/";
const w = read(d + "workspace/Workspace.tsx");
const toolbar = read(d + "workspace/view-controls.tsx");
const scrollLock = read(d + "workspace/scroll-lock.ts");
const policy = read(d + "workspace/immersive-policy.ts");
const hook = read(d + "workspace/use-immersive-stage.ts");
const css = read(d + "workspace/workspace.module.css");
const registry = read("angelcare-marketplace/digital-customer-experience/registry.ts");
const caps = read("angelcare-marketplace/digital-customer-experience/capabilities.ts");
const detail = read(d + "Detail.tsx");
const universal = read(d + "UniversalInteractivePlayer.tsx");
const session = read("angelcare-marketplace/kidflix/journey/Tools.tsx");
const sessionCss = read("angelcare-marketplace/kidflix/journey/journey.module.css");
const source = read(d + "shared.tsx");
const related = read(d + "DiscoveryRails.tsx");
const icons = read("angelcare-marketplace/kidflix/Icons.tsx");
const authoredActivity = read(d + "Interactive.tsx");

const FAMILIES = [
  "documents", "printables", "stories", "learning", "video", "audio",
  "visual-cards", "presentations", "assessments", "activities", "tools",
  "planners", "forms", "community", "commerce", "bundles",
];

test("All 16 registered resource families have a capability policy", () => {
  assert.equal(FAMILIES.length, 16);
  for (const family of FAMILIES) {
    assert.match(policy, new RegExp('(?:^|\\n)\\s*"' + family + '":|(?:^|\\n)\\s*' + family + ':'));
    assert.match(detail, new RegExp('(?:^|\\n)\\s*"' + family + '":|(?:^|\\n)\\s*' + family + ':'));
  }
  assert.match(registry, /export const FAMILIES:/);
});
test("Mode registry remains 4 x 16 and is not replaced by the new layer", () => {
  const block = caps.split("const engines: Record<string, string[]> = {")[1]?.split("\n};")[0];
  assert.ok(block, "engine contract is present");
  for (const family of FAMILIES) {
    const escaped = family.replace(/[.*+?^$()|[\]{}\\]/g, "\\$&");
    const match = block.match(new RegExp('(?:^|\\n)\\s*"?'+escaped+'"?\\s*:\\s*\\[([^\\]]+)\\]'));
    assert.ok(match, family + " engine modes");
    assert.equal((match[1].match(/"/g) || []).length / 2, 4, family + " mode count");
  }
});
test("Exact original player and HTML runtime selection are retained", () => {
  assert.match(detail, /<ResourceSurface props=\{props\} compact>/);
  assert.match(detail, /str\(obj\(d\.interactivePackage\)\.id\)/);
  assert.match(detail, /<UniversalInteractivePlayer/);
  assert.match(detail, /<Player \{\.\.\.props\} \/>/);
  assert.match(universal, /sandbox="allow-scripts"/);
  assert.match(universal, /e\.source!==frame\.current\?\.contentWindow/);
  assert.match(universal, /e\.origin!=='null'/);
  assert.match(universal, /action:'restore'/);
  assert.match(policy, /ownsFullscreen: true/);
  assert.match(w, /!policy\.ownsFullscreen\?<div/);assert.match(w,/allowExpand=\{policy\.allowExpand\}/);
});
test("One persistent player in R6 stage, not cloned or portaled on fullscreen", () => {
  assert.equal((w.match(/data-native-player-persistent/g)||[]).length,1);
  assert.match(w, /\{children\}/);
  assert.match(w, /useImmersiveStage\(stage, focusButton, l\)/);
  assert.doesNotMatch(w, /setFocus\(/);
  assert.doesNotMatch(w, /createPortal/);
  assert.match(w, /data-kidflix-immersive-kind=\{policy\.kind\}/);
  assert.match(hook, /el\.requestFullscreen/);
  assert.match(hook, /document\.exitFullscreen/);
  assert.match(hook, /document\.fullscreenElement===el/);
  assert.match(hook, /prior\.current/);assert.match(scrollLock,/acquirePresentationScrollLock/);
  assert.match(hook, /setFallback\(!native\)/);
});
test("Landscape is optional and never forced on first resource load", () => {
  assert.match(w, /data-kidflix-immersive-landscape/);
  assert.match(policy, /allowLandscape = !vertical/);
  assert.match(policy, /preferLandscape = !vertical/);
  assert.match(policy, /family === "learning"/);
  assert.match(hook, /await orientation\.lock\("landscape"\)/);
  assert.match(hook, /if\(requestLandscape\)/);
  assert.match(hook, /"ORIENTATION_UNAVAILABLE"/);
  assert.match(hook, /unlock\(\)/);
  assert.doesNotMatch(hook, /useEffect\(\(\) => \{\s*void open\(/);
});
test("Class Mode keeps one stable child tree and original teacher controls", () => {
  assert.equal((session.match(/\{view\}/g)||[]).length,1);
  assert.match(session, /<ClassroomPresentationContext\.Provider value=\{classroom\}>/);
  assert.match(session, /classroom \? s\.classroomContent : undefined/);
  assert.match(session, /data-kidflix-classroom-active=\{classroom \? "true" : "false"\}/);
  assert.match(session, /<NativeViewToolbar/);assert.match(session,/ClassroomControllerContext\.Provider/);
  assert.match(session, /data-kidflix-open-class-mode/);
  assert.match(session, /className=\{s\.classroomClock\}/);
  assert.match(session, /className=\{s\.classroomTimerActions\}/);
  assert.doesNotMatch(session, /classroom \? \(\s*<Modal/);
  assert.match(sessionCss, /KIDFLIX_R7_CLASS_MODE_STABLE_TREE_BEGIN/);
  assert.match(hook, /e\.key==="Escape"/);assert.match(session,/await closeActivePresentation\(\)/);
});
test("Class Mode cannot change PDF source URL and cause a reload", () => {
  assert.match(source, /src=\{\(publicPdf \|\| a\.url\) \+ "#toolbar=1"\}/);
  assert.doesNotMatch(source, /classroomPresentation \? "#page=1/);
  assert.match(source, /referrerPolicy|loading="eager"/);
});
test("R7 controls use registered real icon and preserve authored HTML sandbox", () => {
  assert.match(icons, /RotateCw,/);
  assert.match(toolbar, /name="RotateCw"/);
  assert.match(authoredActivity, /sandbox="allow-scripts"/);
  assert.match(authoredActivity, /srcDoc=\{html\}/);
  assert.match(universal, /key=\{src\}/);
  assert.match(universal, /e\.data\?\.channel!==channel/);
  assert.doesNotMatch(w, /srcDoc=/);
});
test("UI contract preserves R6 tabs, discovery cards, mobile, keyboard and RTL", () => {
  assert.equal((w.match(/data-kidflix-horizontal-experience/g)||[]).length,1);
  assert.match(w, /role="tablist"/);
  assert.equal((detail.match(/<DiscoveryRails m=\{m\}/g)||[]).length,1);
  assert.match(related, /<DiscoveryExperience/); // R9 preserves the native discovery mount; rich cards are tested by R9.
  assert.match(w, /l === "ar" \? -1 : 1/);
  assert.match(css, /KIDFLIX_R7_IMMERSIVE_PRESENTATION_BEGIN/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(sessionCss, /max-width: 700px/);
});
