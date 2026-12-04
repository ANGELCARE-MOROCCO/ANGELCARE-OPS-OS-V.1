import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const directory = dirname(fileURLToPath(import.meta.url));
const root = resolve(directory, "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");
const workspace = read("angelcare-marketplace/kidflix/detail/workspace/Workspace.tsx");
const detail = read("angelcare-marketplace/kidflix/detail/Detail.tsx");
const css = read("angelcare-marketplace/kidflix/detail/workspace/workspace.module.css");
const related = read("angelcare-marketplace/kidflix/detail/DiscoveryRails.tsx");
const icons = read("angelcare-marketplace/kidflix/Icons.tsx");
const sidebar = read("angelcare-marketplace/kidflix/detail/workspace/resource-sidebar.module.css");
const download = read("angelcare-marketplace/kidflix/detail/published-file-download.ts");

test("The native player remains mounted once, independent of contextual tab", () => {
  assert.equal((workspace.match(/data-native-player-persistent/g) || []).length, 1);
  assert.match(workspace, /data-workspace-canvas[\s\S]*?\{children\}/);
  assert.doesNotMatch(workspace, /hidden=\{tab !== "player"\}/);
  assert.doesNotMatch(workspace, /setTab\("player"\)/);
  assert.match(detail, /<Player \{\.\.\.props\} \/>/);
  assert.match(detail, /<UniversalInteractivePlayer/);
  assert.match(detail, /<ResourceSurface props=\{props\} compact>/);
});

test("Exactly one accessible contextual bar follows the player workspace", () => {
  assert.equal((workspace.match(/data-kidflix-horizontal-experience/g) || []).length, 1);
  assert.equal((workspace.match(/role="tablist"/g) || []).length, 1);
  assert.deepEqual([...workspace.matchAll(/id: "(objectives|content|advice|activities|info)"/g)].map((m) => m[1]),
    ["info","content","objectives","advice","activities"]);
  assert.match(workspace, /aria-controls=\{tabId \+ "-panel-" \+ v\.id\}/);
  assert.match(workspace, /aria-selected=\{activeTab === v\.id\}/);
  assert.match(workspace, /aria-labelledby=\{tabId \+ "-objectives"\}/);
  assert.ok(workspace.indexOf("{/* KidFlix R6:") > workspace.indexOf("data-native-player-persistent"));
  assert.ok(workspace.indexOf("{/* KidFlix R6:") > workspace.indexOf("</aside>"));
});

test("All contextual content is resource-bound, without invented media", () => {
  assert.match(workspace, /workspaceEntries\(p\)/);
  assert.match(workspace, /learningObjectives/);
  assert.match(workspace, /local\(d, "caregiverGuidance", l\)/);
  assert.match(workspace, /local\(d, "instructions", l\)/);
  assert.match(workspace, /<CategoryDesk p=\{\{ \.\.\.p, openPlayer \}\} \/>/);
  assert.match(workspace, /\{dossier\}/);
  assert.equal((detail.match(/<Dossier \{\.\.\.props\} \/>/g) || []).length, 1);
  assert.equal((workspace.match(/<img\s+src=\{e\.image\}/g) || []).length, 1);
});

test("Existing recommendation cards and download/classroom wiring are preserved", () => {
  assert.equal((detail.match(/<DiscoveryRails m=\{m\}/g) || []).length, 1);
  assert.match(related, /<DiscoveryExperience/); // R9 preserves the native discovery mount; rich cards are tested by R9.
  assert.match(workspace, /import r8 from "\.\/resource-sidebar\.module\.css"/);
  assert.match(workspace, /className=\{r8\.visualMaxClassMode\}\s+data-kidflix-class-mode-launcher/);
  assert.match(sidebar, /\.sidebar \.visualMaxClassMode\{/);
  assert.equal((workspace.match(/data-kidflix-class-mode-launcher/g)||[]).length,1);
  assert.match(workspace, /if \(classroom && !classroom\.disabled\) \{[\s\S]*?classroom\.click\(\);[\s\S]*?return;/);
  assert.match(workspace, /data-kidflix-open-class-mode/);
  assert.match(workspace, /publishedOutputHref\(m, o, l, !!p\.preview\)/);
  assert.match(workspace, /usePublishedFileDownload\(p, setNotice\)/);
  assert.match(workspace, /onClick=\{\(event\) => downloadFile\(event, o\)\}/);
  assert.match(detail, /usePublishedFileDownload\(p,/);
  assert.match(download, /isNativeMediaUrl\(nativeUrl\)/);
  assert.match(download, /PUBLISHED_FILE_SIGNATURE_MISMATCH/);
  assert.match(download, /link\.download = base/);
  assert.equal((workspace.match(/id="kidflix-related"/g) || []).length, 0);
});

test("Approved tab icons are real, not the default BookOpen fallback", () => {
  for (const name of ["Target", "List", "Lightbulb", "Puzzle", "Info"]) {
    assert.match(icons, new RegExp("\\b" + name + "\\b"));
    assert.ok(workspace.includes('icon: "' + name + '"'), name);
  }
});

test("Tab layout supports mobile horizontal scrolling, RTL and reduced motion", () => {
  assert.match(css, /KIDFLIX_R6_NATIVE_HORIZONTAL_CONTEXT_BEGIN/);
  assert.match(css, /\.detailNavigation\s*\{[\s\S]*?overflow-x:\s*auto;/);
  assert.match(css, /@media \(max-width: 610px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(workspace, /\(l === "ar" \? -1 : 1\)/);
  assert.match(workspace, /data-kidflix-navigation="r6"/);
});

 test("R11 information-first selection and applicable panels remain accessible", () => {
  assert.match(workspace, /useState\("info"\)/);
  assert.match(workspace, /\.filter\(\(item\) => item\.available\)/);
  assert.match(workspace, /available: entries\.length > 0 \|\| outputs\.length > 0/);
  assert.match(workspace, /available: objectiveLabels\.length > 0/);
  assert.match(workspace, /available: guidanceItems\.length > 0/);
  assert.match(workspace, /available: hasActivities/);
  assert.match(workspace, /const activeTab = tabs\.some/);
});
