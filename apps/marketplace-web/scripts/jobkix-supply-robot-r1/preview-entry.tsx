import React from "react";
import { createRoot } from "react-dom/client";
import { RobotWorkspace } from "../../angelcare-marketplace/jobkix/admin/robot/RobotWorkspace";
import {
  registry,
  defaults,
  exampleRecipe,
} from "../../angelcare-marketplace/jobkix/supply/robot/contracts";
import {
  importRecipe,
  recipeDownload,
} from "../../angelcare-marketplace/jobkix/supply/robot/csv";
const id = "90000000-0000-4000-8000-000000000001",
  sourceId = "90000000-0000-4000-8000-000000000002",
  offerId = "90000000-0000-4000-8000-000000000003";
const definition = exampleRecipe();
definition.key = "global.educators";
Object.assign(definition.rows[0].data, {
  name: "Global early-years opportunities",
  exampleOnly: false,
  startUrls: ["https://careers.example.edu/jobs"],
  allowedDomains: ["careers.example.edu"],
});
let recipe: any = {
    id,
    key: definition.key,
    name: "Global early-years opportunities",
    version: 1,
    current_revision: 1,
    active_revision: 1,
    r18_pair_count: 1,
    r18_pair: {source_id:sourceId,lifecycle:'production_ready'},
    updated_at: "2026-11-29T10:00:00Z",
  },
  versions: any[] = [
    {
      recipe_id: id,
      revision: 1,
      definition,
      hash: "a".repeat(64),
      verified_at: "2026-11-29T09:00:00Z",
      verification: { sourceId, sourceVersion: 1 },
      created_at: "2026-11-29T09:00:00Z",
    },
  ];
let source: any = {
  id: sourceId,
  name: "Public careers collection",
  kind: "browser",
  endpoint: "https://careers.example.edu/jobs",
  approved: true,
  enabled: true,
  publication_mode: "full",
  version: 1,
  config: {
    allowedDomains: ["careers.example.edu"],
    officialApplyHosts: ["careers.example.edu"],
    rightsReference: "Approved public vacancy collection scope",
  },
};
let offer: any = {
  id: offerId,
  version: 1,
  title: "Early Years Educator",
  company: "Bright Futures Nursery",
  country: "MA",
  city: "Rabat",
  description:
    "Support children in their learning and development through a caring nursery experience. Work alongside a dedicated early-years team with meaningful responsibilities.",
  canonical_url: "https://careers.example.edu/jobs/early-years",
  normalized: {
    settingId: "nurseries",
    occupationId: "early-childhood-educator",
    countryEvidence: "source",
    duties: ["Support children’s development"],
    requirements: ["Early years qualification"],
    applicationUrl: "https://careers.example.edu/apply/early-years",
  },
  state: "needs_review",
  quality_score: 95,
  first_seen: "2026-11-29T08:00:00Z",
  last_seen: "2026-11-29T10:00:00Z",
  updated_at: "2026-11-29T10:00:00Z",
};
let controls = defaults(),
  controlVersion = 1;
const calls: any[] = [],
  missions: any[] = [];
let loseSave = false,
  deferred: any = null,
  release: any = null;
(window as any).__QA = {
  calls,
  loseNextSave: () => (loseSave = true),
  deferRead: () => (deferred = new Promise((r) => (release = r))),
  releaseRead: () => {
    release?.();
    deferred = null;
  },
  getRecipe: () => recipe,
};
const original = window.fetch.bind(window);
window.fetch = async (input: any, init: any = {}) => {
  const url = new URL(
    typeof input === "string" ? input : input.url,
    location.origin,
  );
  if (!url.pathname.startsWith("/api/jobkix/")) return original(input, init);
  const body = init.body ? JSON.parse(init.body) : null;
  const respond = (result: any, status = 200) =>
    new Response(
      JSON.stringify(
        status === 200 ? { ok: true, result } : { ok: false, error: result },
      ),
      { status, headers: { "Content-Type": "application/json" } },
    );
  if (body) {
    calls.push(body);
    switch (body.action) {
      case "download":
        return respond(
          recipeDownload(body.kind, body.recipeId ? definition : undefined),
        );
      case "csv.preview":
        try {
          return respond(importRecipe(body.csv));
        } catch (e: any) {
          return respond(
            { code: e.code, message: e.message, issues: e.issues },
            422,
          );
        }
      case "csv.commit":
        return respond({ id });
      case "recipe.save":
        if (body.version !== recipe.version)
          return respond({ code: "VERSION_CONFLICT" }, 409);
        recipe = {
          ...recipe,
          name: body.definition.rows[0].data.name,
          version: recipe.version + 1,
          current_revision: recipe.current_revision + 1,
          r18_pair: {...recipe.r18_pair,lifecycle:'verification_required'},
        };
        versions.unshift({
          revision: recipe.current_revision,
          definition: body.definition,
          hash: "b".repeat(64),
        });
        if (loseSave) {
          loseSave = false;
          throw Error("Simulated response loss");
        }
        return respond({ id, version: recipe.version });
      case "library.launch.r29":
        return respond({id:"90000000-0000-4000-8000-000000000009",state:"queued",total:body.sourceIds.length||body.urls.length});
      case "mission.preview":
        return respond({
          ...body,
          controls: { ...controls, ...body.controls },
          source,
          hash: "a".repeat(64),
          verification: { sourceId, sourceVersion: 1 },
        });
      case "mission.launch": {
        const m = {
          id: "90000000-0000-4000-8000-000000000005",
          state: "queued",
          robot_version: 1,
          robot_controls: controls,
          robot_progress: { step: "Waiting for worker" },
          accepted: 0,
          processed: 0,
          rejected: 0,
        };
        missions.push(m);
        return respond(m);
      }
      case "controls.save":
        controls = body.settings;
        return respond({ version: ++controlVersion });
      case "result.batch":
        if(body.operation==="dispatch") offer={...offer,state:"published",version:offer.version+2};
        return respond({outcomes:body.items.map((item:any)=>({id:item.id,status:"ok",message:offer.state}))});
      case "approve_publish":
        offer = { ...offer, state: "published", version: offer.version + 2 };
        return respond({ ok: true });
      case "offer.prepare":
        offer = { ...offer, ...body.fields, version: offer.version + 1 };
        return respond({ ok: true });
      default:
        return respond({ ok: true, id: body.id || sourceId, version: 2 });
    }
  }
  const view = url.searchParams.get("view");
  if (view === "recipe") {
    if (deferred) await deferred;
    return respond({ recipe, versions });
  }
  if (view === "overview")
    return respond({
      counts: {
        recipes: 14,
        queued: 8,
        running: 2,
        review: 142,
        publications: 386,
        blocked: 1,
      },
      control: { settings: controls },
      recent: missions,
    });
  if (view === "controls")
    return respond({
      settings: controls,
      version: controlVersion,
      registry: registry.settings,
    });
  if (view === "registry") return respond({ registry, defaults: controls });
  if (view === "worker")
    return respond({ ok: true, protocol: registry.protocol });
  if (view === "mission") return respond({ mission: missions[0], events: [] });
  if (view === "offer") {
    if (deferred) await deferred;
    return respond({
      record: offer,
      source,
      assessment: { eligible: true, reasons: [] },
      proposals: [],
    });
  }
  if (view === "library_portfolio_r29")
    return respond({job:{id:"90000000-0000-4000-8000-000000000009",state:"queued",total:1,queued:1,running:0,done:0,failed:0,cancelled:0},rows:[]});
  if (view === "commercial_r24")
    return respond({rows:[{...offer,assessment:{eligible:true,reasons:[]}}],count:1,page:1,size:100});
  if (view === "results_r3") {
    const row={...offer,id:"90000000-0000-4000-8000-000000000006",vacancy_id:offer.id,vacancy_version:offer.version,result_version:1,source_id:source.id,source_name:source.name,mission_id:missions[0]?.id,verification:false,observed_at:offer.last_seen,publication_mode:source.publication_mode};
    const state=url.searchParams.get("state");
    const rows=!state||state==="review"&&["new","ready","needs_review","approved"].includes(offer.state)||state===offer.state?[row]:[];
    return respond({rows,count:rows.length,page:1,size:50});
  }
  if (view === "result_summary_r3") return respond({counts:{[offer.state]:1}});
  if (view === "result_facets_r3") return respond({sources:[{source_id:source.id,source_name:source.name}],countries:[{country:offer.country}],occupations:[{key:"early-childhood-educator",source_name_en:"Early childhood educator",localized_names:{}}]});
  if (view === "taxonomy")
    return respond({
      rows: [
        {
          kind: "setting",
          key: "nurseries",
          source_name_en: "Nurseries",
          localized_names: {},
        },
        {
          kind: "occupation",
          key: "early-childhood-educator",
          source_name_en: "Early childhood educator",
          localized_names: {},
        },
      ],
      labels: [],
    });
  if (url.pathname.endsWith("/taxonomy")) return respond({ rows: [] });
  const rows =
    view === "recipes"
      ? [recipe]
      : view === "sources"
        ? [source]
        : view === "missions"
          ? missions
          : view === "collection"
            ? [offer]
            : [];
  return respond({ rows, count: rows.length, page: 1, size: 50 });
};
const query = new URLSearchParams(location.search),
  locale = query.get("locale") || "en";
if (query.get("rootAlias") === "1") {
  definition.rows[0].id = "root.settings";
  definition.rows[1].id = "recipe";
}
createRoot(document.getElementById("root")!).render(
  <RobotWorkspace
    locale={locale}
    operatorId="qa-operator"
    canEdit={query.get("readonly") !== "1"}
    initialView={query.get("view") || "overview"}
  />,
);
