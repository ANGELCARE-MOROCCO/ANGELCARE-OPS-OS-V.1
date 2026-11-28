import React from "react";
import { createRoot } from "react-dom/client";
import { Workspace } from "../../angelcare-marketplace/digital-customer-experience/components/Workspace";
import {
  gateDiagnostics,
  gateControl,
  setGateValue,
} from "../../angelcare-marketplace/digital-customer-experience/publication-gate";
import { UI } from "../../angelcare-marketplace/digital-customer-experience/components/ui";
import {
  newCreation,
  creationId,
} from "../../angelcare-marketplace/digital-customer-experience/creation-model";
import { attachInteractivePackage } from "../../angelcare-marketplace/digital-customer-experience/delivery-contract";
import { familyByKey } from "../../angelcare-marketplace/digital-customer-experience/registry";
import { validateRecord } from "../../angelcare-marketplace/digital-customer-experience/model";
const params = new URLSearchParams(location.search),
  language = (params.get("lang") || "fr") as any;
const pkg = "22222222-2222-4222-8222-222222222222",
  cover = "11111111-1111-4111-8111-111111111111";
const records = new Map(),
  assets = new Map(),
  receipts = new Map();
const log: any[] = [];
const originalFetch = fetch.bind(window);
let received: number[] = [];
let packageSize = 0;
let publishedRelease = "";
let initial: any = newCreation("visual-cards", language);
initial.title = language === "ar" ? "الحروف الفرنسية" : "Animaux d’Australie";
initial.key = "animals-australia";
initial.audience = "child";
initial.data.locales[language].title = initial.title;
initial.data.coverAssetId = cover;
initial.data.mode = "Card Swiper";
initial.data.subtype = "flashcards";
initial.data.subject = "Langage";
initial.id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
initial.revision = 1;
if (!params.has("empty") && !params.has("native")) {
  initial = attachInteractivePackage(
    initial,
    {
      id: pkg,
      checksum: "a".repeat(64),
      locale: language,
      entry: "index.html",
    },
    familyByKey("visual-cards")!,
  );
  if (params.has("legacy")) {
    delete initial.data.coverAssetId;
    initial.data.sortingEnabled = true;
    initial.data.continuityPolicy = "resume";
    initial.data.releaseChangePolicy = "preserve-progress";
    initial.data.storefrontThemes = "language";
  }
} else if (params.has("empty")) {
  initial = newCreation("visual-cards", language);
}
if (!params.has("native")) {
  initial.data.requiredLocales = ["fr", "en", "ar"];
  for (const l of ["fr", "en", "ar"]) {
    initial.data.locales[l] = {
      ...initial.data.locales[l],
      title:
        l === "fr"
          ? "Animaux d’Australie"
          : l === "en"
            ? "Animals of Australia"
            : "حيوانات أستراليا",
      coverAssetId: cover,
    };
    initial.data.interactivePackages = {
      ...initial.data.interactivePackages,
      [l]: {
        id: pkg,
        locale: l,
        checksum: "a".repeat(64),
        entry: "index.html",
      },
    };
  }
}
if (params.has("missingcover")) {
  delete initial.data.coverAssetId;
  for (const l of ["fr", "en", "ar"])
    if (initial.data.locales[l]) delete initial.data.locales[l].coverAssetId;
}
records.set(initial.id, initial);
assets.set(cover, {
  id: cover,
  title: "Couverture éditoriale",
  mime: "image/png",
  url: "/cover.png",
  public_url: "/cover.png",
});
const info = () => ({
  id: pkg,
  title: "Animaux d’Australie · 15 cartes",
  family: "visual-cards",
  locale: language,
  checksum: "a".repeat(64),
  entry: "index.html",
  state: "validated",
  recordId: null,
  releaseId: publishedRelease || null,
  previewUrl: location.origin + "/experience.html",
  audience: { age_min: 1, age_max: 6 },
  rights: { holder: "AngelCare", license: "Owned" },
  files: [
    {
      path: "index.html",
      size: 500,
      mime: "text/html",
      sha256: "b".repeat(64),
    },
    {
      path: "app.js",
      size: 100,
      mime: "text/javascript",
      sha256: "c".repeat(64),
    },
    {
      path: "assets/cover.png",
      size: 1000,
      mime: "image/png",
      sha256: "d".repeat(64),
    },
  ],
  manifest: { cover: "assets/cover.png" },
});
window.fetch = async (input: any, options: any = {}) => {
  const url = typeof input === "string" ? input : input.url;
  const u = new URL(url, location.origin);
  log.push({
    url: u.pathname,
    method: options.method || "GET",
    body:
      typeof options.body === "string" ? JSON.parse(options.body) : undefined,
  });
  if (u.pathname === "/cover.png" || u.pathname === "/experience.html")
    return originalFetch(input, options);
  let value: any = {};
  const body = typeof options.body === "string" ? JSON.parse(options.body) : {};
  if (u.pathname.endsWith("/interactive-import")) {
    if (options.method === "PUT") {
      received.push(Number(u.searchParams.get("index")));
      value = {
        id: "99999999-9999-4999-8999-999999999999",
        received: [...new Set(received)],
        chunkBytes: 4194304,
        chunkCount: Math.ceil(packageSize / 4194304),
        state: "uploading",
      };
    } else if (body.action === "begin") {
      packageSize = body.size;
      value = {
        id: "99999999-9999-4999-8999-999999999999",
        received,
        chunkBytes: 4194304,
        chunkCount: Math.ceil(body.size / 4194304),
        state: "uploading",
      };
    } else if (body.action === "advance")
      value = { state: "validated", cursor: 3, fileCount: 3, package: info() };
    else if (body.action === "list") value = [];
  } else if (u.pathname.endsWith("/interactive-package")) {
    if (u.searchParams.get("operation") === "asset")
      return originalFetch("/cover.png");
    if (u.searchParams.get("operation") === "list") value = [info()];
    else if (u.searchParams.get("operation") === "file")
      value = {
        content:
          "<!doctype html><html><body><h1>Animaux d’Australie</h1></body></html>",
      };
    else
      value = { ...info(), locale: u.searchParams.get("locale") || language };
  } else if (options.method === "POST") {
    if (u.pathname.endsWith("/preflight"))
      value = body.files.map(() => ({ state: "READY", errors: [] }));
    else if (u.pathname.endsWith("/upload-session")) {
      const id = creationId();
      assets.set(id, {
        id,
        title: "Cover",
        mime: "image/png",
        url: "/cover.png",
      });
      value = { assetId: id, uploadUrl: "/qa-upload/" + id, method: "PUT" };
    } else if (u.pathname.endsWith("/complete")) value = { ready: true };
    else if (body.action === "save" || body.action === "creation_save") {
      const r = {
        ...body.record,
        id: body.id || creationId(),
        revision: (body.revision || 0) + 1,
        lifecycle: "draft",
      };
      records.set(r.id, r);
      value = { record: r };
    } else if (body.action === "creation_inspect")
      value = { validation: validateRecord(records.get(body.id)) };
    else if (
      body.action === "master_edition_direct_publish" ||
      body.action === "master_edition_release" ||
      body.action === "creation_publish"
    ) {
      const r = records.get(body.id),
        id = creationId();
      publishedRelease = id;
      value = {
        record: r,
        release: { id, state: "published" },
        edition: { active_release_id: id },
        publicPath: "/kidflix/" + language + "/experience/" + r.key,
      };
    } else if (body.action === "master_editions_batch") {
      const r = records.get(body.id);
      value = {
        receipt: body.requestId,
        operation: body.operation,
        atomic: true,
        results: body.locales.map((locale: string) => ({
          locale,
          result: { edition: { active_release_id: creationId() } },
        })),
      };
      if (["release", "direct_publish"].includes(body.operation))
        publishedRelease = creationId();
    } else if (body.action === "publication_repair_batch") {
      const r = records.get(body.id);
      let next = r;
      for (const p of body.repairs)
        next = setGateValue(
          next,
          gateControl(next, p.path),
          body.locale,
          p.value,
        );
      next = { ...next, revision: r.revision + 1 };
      records.set(r.id, next);
      value = {
        record: next,
        gate: gate(next),
        receipt: { requestId: body.requestId, decisions: body.repairs },
      };
    } else if (body.action === "publication_repair") {
      const r = records.get(body.id),
        ctl = gateControl(r, body.path),
        next = setGateValue(r, ctl, language, body.value);
      next.revision = r.revision + 1;
      next.data.publicationRepairHistory = [
        ...(r.data.publicationRepairHistory || []),
        {
          requestId: body.requestId,
          locale: language,
          path: body.path,
          before: r.data[body.path],
          after: body.value,
          at: new Date().toISOString(),
          revisionBefore: r.revision,
        },
      ];
      records.set(r.id, next);
      value = {
        record: next,
        gate: gate(next),
        receipt: next.data.publicationRepairHistory.at(-1),
      };
    } else if (body.action === "delivery_repair_apply")
      value = { record: records.get(body.id) };
  } else if (options.method === "PUT") return new Response("", { status: 200 });
  else {
    const op = u.searchParams.get("op");
    if (!op && u.searchParams.get("kind"))
      value = {
        rows: [...records.values()],
        total: records.size,
        page: 1,
        pageSize: 24,
      };
    else if (op === "bootstrap") value = boot;
    else if (op === "record") value = records.get(u.searchParams.get("id"));
    else if (op === "publication_gate")
      value = gate(records.get(u.searchParams.get("id")));
    else if (op === "publication_options") {
      const ctl = gateControl(
        records.get(u.searchParams.get("id")),
        u.searchParams.get("path")!,
      );
      value =
        ctl.kind === "media"
          ? {
              rows: [...assets.values()],
              total: assets.size,
              page: 1,
              pageSize: 24,
            }
          : { rows: [], total: 0 };
    } else if (op === "master_workspace_status")
      value = { groupedEditions: !params.has("sqlmissing") };
    else if (op === "master_workspace_preflight") {
      const r = records.get(u.searchParams.get("id"));
      value = {
        revision: r.revision,
        rows: ["fr", "en", "ar"].map((locale) => ({
          locale,
          state: params.has("review") ? "review" : "approved",
          approvalCurrent: !params.has("review"),
          activeReleaseId: publishedRelease,
          validation: { valid: true, errors: [], warnings: [] },
        })),
      };
    } else if (op === "master_readiness")
      value = {
        validation: validateRecord(records.get(u.searchParams.get("id"))),
      };
    else if (op === "master_editions")
      value = {
        rows: [
          {
            locale: language,
            present: true,
            coverage: { filled: 3, total: 3 },
            state: publishedRelease ? "published" : "draft",
            activeReleaseId: publishedRelease,
            approvalCurrent: false,
          },
        ],
      };
    else if (op === "creation_status")
      value = {
        atomicPublish: true,
        deliveryReady: true,
        independentReview: params.has("review"),
      };
    else if (op === "reference" && u.searchParams.get("type") === "media")
      value = { ...assets.get(u.searchParams.get("id")), status: "active" };
    else if (op === "native")
      value = { rows: [...assets.values()], total: assets.size };
    else if (op === "connections")
      value = {
        record: records.get(u.searchParams.get("id")),
        rows: [],
        media: [],
        offers: [],
        translations: {},
        releaseCounts: {},
      };
    else if (op === "delivery_repair_plan")
      value = { rows: [], total: 0, page: 1, pageSize: 100 };
    else if (u.pathname.endsWith("/publication-status"))
      return new Response(
        JSON.stringify({
          status: "ready",
          checks: {
            configuration: true,
            edition: true,
            discovery: true,
            category: true,
            detail: true,
            cover: true,
            files: true,
            interactive: true,
            transport: true,
          },
          href: "/kidflix/fr/experience/animals-australia",
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    else value = { rows: [], total: 0 };
  }
  return new Response(JSON.stringify({ data: value }), {
    headers: { "Content-Type": "application/json" },
  });
};
(window as any).__qa = { records, assets, log, received };
const boot: any = {
  actor: {
    id: "qa-operator",
    name: "QA operator",
    locale: language,
    rights: {
      view: true,
      manage: true,
      publish: !params.has("readonly"),
      media: true,
    },
  },
  topics: [
    {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      title: "Langage et lecture",
      key: "language",
    },
  ],
  recent: [],
  contract: "qa",
  summary: {},
  releases: [],
  health: { scopeKey: "qa-r2-" + location.search },
  settings: { timezone: "Africa/Casablanca" },
  activated: true,
};
function gate(r: any) {
  const v = validateRecord(r);
  return {
    revision: r.revision,
    fingerprint: "fixture-fingerprint",
    locale: language,
    checkedAt: new Date().toISOString(),
    valid: v.valid,
    diagnostics: gateDiagnostics(r, [...v.errors, ...v.warnings], language),
    history: r.data.publicationRepairHistory || [],
    status: v.valid ? "ready" : "decision-required",
  };
}
createRoot(document.getElementById("root")!).render(
  <Workspace initial={boot} module="experiences" />,
);
