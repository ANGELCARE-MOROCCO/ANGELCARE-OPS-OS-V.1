import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { hasMarketplaceWorkspaceAccess } from "@/angelcare-marketplace/auth/context";
import { supplyAdmin, workerAuthorized } from "../server";
import { normalizeVacancy, sourceInput } from "../contracts";
import { publicationFreshnessDays, sourceIdentityKey, withManualEnrichment } from "../native-gate";
import {
  registry,
  record,
  str,
  canonical,
  requireRecipe,
  validateRecipe,
  metadata,
  settings,
  defaults,
  bindVariables,
  publicUrl,
  keyPattern,
  RobotError,
  type Data,
  type Recipe,
} from "./contracts";
import { importRecipe, recipeDownload } from "./csv";
import { nextDue, previewSchedule, scheduleSpec } from "./schedule";
import { prepareRobotSource } from "./prepare-r3";
import { processRecoveryR32 } from "../recovery-r32";
import { LIBRARY_R29, libraryStrategy, canonicalSourceUrl } from "./library-r29";

const hash = (v: unknown) =>
  createHash("sha256").update(canonical(v)).digest("hex");
const uuid = (v: unknown) =>
  typeof v === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v)
    ? v
    : (() => {
        throw new RobotError(
          "INVALID_INPUT",
          "A valid record identifier is required",
        );
      })();
async function need<T extends { error: unknown }>(
  v: T,
): Promise<T & { error: null }> {
  if (v.error) {
    const e = record(v.error),
      message = str(e.message);
    throw new RobotError(
      /^[A-Z][A-Z_]+$/.test(message)
        ? message
        : message.includes("duplicate key")
          ? "VERSION_CONFLICT"
          : "DEPENDENCY_UNAVAILABLE",
    );
  }
  return v as T & { error: null };
}
async function actor(write = false) {
  const a = await supplyAdmin();
  if (write && !hasMarketplaceWorkspaceAccess(a, "jobkix.editorial"))
    throw new RobotError("FORBIDDEN");
  return a;
}
async function rpc(name: string, args: Data) {
  const db = await createServiceClient(),
    r = await need(await db.rpc(name, args));
  if (r.data?.ok === false)
    throw new RobotError(
      r.data.code || "COMMAND_FAILED",
      r.data.code || "Command failed",
      r.data.assessment?.reasons?.map((code: string) => ({
        code,
        message: code,
      })) || [],
    );
  return r.data;
}

export async function robotRead(view: string, p: URLSearchParams) {
  const a = await actor(),
    db = await createServiceClient(),
    page = Math.max(1, Math.floor(Number(p.get("page")) || 1)),
    size = 50,
    q = str(p.get("q")).slice(0, 150),
    state = str(p.get("state"));
  if(view==="library_r29")return {strategies:LIBRARY_R29};
  if(view==="library_portfolios_r29"){
    const r=await need(await db.from("jobkix_robot_portfolios_r29").select("*",{count:"exact"}).order("created_at",{ascending:false}).range((page-1)*25,page*25-1));
    return {rows:r.data||[],count:r.count||0,size:25,page};
  }
  if(view==="library_portfolio_r29"){
    const id=uuid(p.get("id"));
    const [job,items]=await Promise.all([need(await db.from("jobkix_robot_portfolios_r29").select("*").eq("id",id).single()),need(await db.from("jobkix_robot_portfolio_items_r29").select("position,source_id,website,state,attempts,result,updated_at",{count:"exact"}).eq("portfolio_id",id).order("position").range((page-1)*100,page*100-1))]);
    return {job:job.data,rows:items.data||[],count:items.count||0,page,size:100};
  }
  if(view==="commercial_jobs_r24"){
    const r=await need(await db.from("jobkix_commercial_job_summary_r24").select("id,action,state,total,done,failed,running,queued,cancelled,created_at,updated_at",{count:"exact"}).order("created_at",{ascending:false}).range((page-1)*25,page*25-1));
    return {rows:r.data||[],count:r.count||0,page,size:25};
  }
  if(view==="commercial_job_r24"){
    const id=uuid(p.get("id"));
    const [j,r]=await Promise.all([
      need(await db.from("jobkix_commercial_job_summary_r24").select("*").eq("id",id).single()),
      need(await db.from("jobkix_commercial_job_items_r24").select("vacancy_id,state,result,attempts",{count:"exact"}).eq("job_id",id).in("state",["done","failed","cancelled"]).order("vacancy_id").range((page-1)*100,page*100-1))
    ]);
    return {job:j.data,rows:r.data||[],count:r.count||0,page,size:100};
  }
  if(view==="commercial_rules_r24"){
    const r=await need(await db.from("jobkix_commercial_rules_r24").select("*",{count:"exact"}).eq("enabled",true).order("updated_at",{ascending:false}).range((page-1)*50,page*50-1));
    return {rows:r.data||[],count:r.count||0,page,size:50};
  }
  if(view==="commercial_r24"){
    const limit=Math.min(1000,Math.max(50,Math.floor(Number(p.get("size"))||100)));
    let query=db.from("jobkix_supply_vacancies").select("id,source_id,mission_id,title,company,country,city,canonical_url,quality_score,state,version,normalized,last_seen",{count:"exact"})
      .in("state",["new","ready","needs_review","approved"]);
    if(p.get("sourceId"))query=query.eq("source_id",uuid(p.get("sourceId")));
    if(p.get("country"))query=query.eq("country",str(p.get("country")).toUpperCase().slice(0,2));
    if(q)query=query.ilike("title","%"+q.replaceAll("%","\\%").replaceAll("_","\\_")+"%");
    const result=await need(await query.order("id").range((page-1)*limit,page*limit-1));
    const rows=result.data||[];
    const assessments=rows.length?record(await rpc("jobkix_commercial_assess_page_r28",{p_ids:rows.map(r=>r.id)})):{};
    return {rows:rows.map(r=>({...r,assessment:assessments[r.id]})),count:result.count||0,page,size:limit};
  }
  if(view==="result_r3"){
    const r=await need(await db.from("jobkix_robot_results_view_r3").select("*").eq("id",uuid(p.get("id"))).single());
    return {record:r.data};
  }
  if(view==="result_facets_r3"){
    const [sources,countries,taxonomy]=await Promise.all([
      need(await db.from("jobkix_robot_sources_view_r3").select("*").order("source_name")),
      need(await db.from("jobkix_robot_countries_view_r3").select("*").order("country")),
      need(await db.from("jobkix_taxonomy").select("key,source_name_en,localized_names").eq("kind","occupation").eq("status","published").order("source_name_en"))
    ]);
    return {sources:sources.data||[],countries:countries.data||[],occupations:taxonomy.data||[]};
  }
  if (view === "results_r3") {
    const size = Math.min(1000, Math.max(25, Math.floor(Number(p.get("size")) || 50)));
    const missionId = p.get("missionId");
    let query = db.from(missionId ? "jobkix_robot_results_view_r3" : "jobkix_robot_inventory_r3").select("id,mission_id,source_id,vacancy_id,verification,observed_at,result_version,archived_at,source_name,mission_state,robot_recipe_id,title,company,country,city,canonical_url,quality_score,vacancy_version,publication_mode,state", { count: "exact" });
    if (missionId) query = query.eq("mission_id", uuid(missionId));
    if (p.get("sourceId")) query = query.eq("source_id", uuid(p.get("sourceId")));
    if (p.get("country")) query = query.eq("country", str(p.get("country")).slice(0,2).toUpperCase());
    if (p.get("occupation")) query = query.eq("normalized->>occupationId", str(p.get("occupation")).slice(0,100));
    if (p.get("since")) query = query.gte("observed_at", str(p.get("since")));
    if (state === "review") query = query.in("state", ["new","ready","needs_review","approved"]);
    else if (state) query = query.eq("state", state);
    else query = query.neq("state","archived");
    if (q) query = query.ilike("title", "%" + q.replaceAll("%","\\%").replaceAll("_","\\_") + "%");
    const result = await need(await query.order("observed_at",{ascending:false}).order("id",{ascending:false}).range((page-1)*size,page*size-1));
    return { rows: result.data || [], count: result.count || 0, page, size };
  }
  if (view === "result_summary_r3") {
    const states = ["verification","new","ready","needs_review","approved","published","rejected","withdrawn","archived"];
    const counts = await Promise.all(states.map(async state => {
      let query = db.from(p.get("missionId") ? "jobkix_robot_results_view_r3" : "jobkix_robot_inventory_r3").select("id",{count:"exact",head:true}).eq("state",state);
      if (p.get("missionId")) query = query.eq("mission_id",uuid(p.get("missionId")));
      if (p.get("sourceId")) query=query.eq("source_id",uuid(p.get("sourceId")));
      if (p.get("country")) query=query.eq("country",str(p.get("country")).slice(0,2).toUpperCase());
      if (p.get("occupation")) query=query.eq("normalized->>occupationId",str(p.get("occupation")).slice(0,100));
      if (p.get("since")) query=query.gte("observed_at",str(p.get("since")));
      if(q)query=query.ilike("title","%"+q.replaceAll("%","\\%").replaceAll("_","\\_")+"%");
      return [state,(await need(await query)).count || 0] as const;
    }));
    return { counts: Object.fromEntries(counts) };
  }
  if (view === "registry") return { registry, defaults: defaults() };
  if (view === "controls") {
    const r = await need(
      await db.from("jobkix_robot_control").select("*").eq("id", 1).single(),
    );
    return {
      ...r.data,
      settings: settings(r.data.settings),
      registry: registry.settings,
    };
  }
  if (view === "recipe") {
    const id = uuid(p.get("id")),
      r = await need(
        await db.from("jobkix_robot_recipes").select("*").eq("id", id).single(),
      ),
      v = await need(
        await db
          .from("jobkix_robot_recipe_versions")
          .select("*")
          .eq("recipe_id", id)
          .order("revision", { ascending: false }),
      );
    const pairResult = await db.from("jobkix_robot_pair_candidates_r18").select("*").eq("recipe_id",id).limit(2);
    const pairs = pairResult.error ? [] : (pairResult.data || []);
    return { recipe: {...r.data, r18_pair_count:pairs.length, r18_pair:pairs.length===1?pairs[0]:null}, versions:v.data };
  }
  if (view === "mission") {
    const r = await need(
        await db
          .from("jobkix_supply_missions")
          .select("*")
          .eq("id", uuid(p.get("id")))
          .not("robot_recipe_id", "is", null)
          .single(),
      ),
      events = await need(
        await db
          .from("jobkix_supply_events")
          .select("*")
          .eq("mission_id", r.data.id)
          .order("created_at", { ascending: false })
          .limit(100),
      );
    const inventory=await need(await db.from("jobkix_supply_vacancies").select("id,normalized,state",{count:"exact"}).eq("mission_id",r.data.id).order("id").limit(1000));
    const pending=(inventory.data||[]).filter(v=>["new","ready","needs_review","approved"].includes(v.state));
    const assessment=pending.length?record(await rpc("jobkix_commercial_assess_page_r28",{p_ids:pending.map(v=>v.id)})):{};
    return { mission:r.data,events:events.data,commercial:{inventoryTotal:inventory.count||0,assessed:pending.length,eligible:pending.filter(v=>record(assessment[v.id]).eligible===true).length,applicationLinks:(inventory.data||[]).filter(v=>str(record(v.normalized).applicationUrl)).length,published:(inventory.data||[]).filter(v=>v.state==="published").length,sampled:(inventory.data||[]).length},serverTime:new Date().toISOString() };
  }
  if (view === "overview") {
    const count = async (table: string, field?: string, value?: string) => {
      let query = db.from(table).select("id", { count: "exact", head: true });
      if (field && value) query = query.eq(field, value);
      return (await need(await query)).count || 0;
    };
    const [
      recipes,
      queued,
      running,
      review,
      publications,
      blocked,
      control,
      recent,
    ] = await Promise.all([
      count("jobkix_robot_recipes"),
      need(await db.from("jobkix_supply_missions").select("id",{count:"exact",head:true}).not("robot_recipe_id","is",null).eq("state","queued")).then(r=>r.count||0),
      need(await db.from("jobkix_supply_missions").select("id",{count:"exact",head:true}).not("robot_recipe_id","is",null).eq("state","running")).then(r=>r.count||0),
      count("jobkix_robot_inventory_r3", "state", "needs_review"),
      count("jobkix_robot_inventory_r3", "state", "published"),
      need(await db.from("jobkix_supply_missions").select("id",{count:"exact",head:true}).not("robot_recipe_id","is",null).eq("state","blocked")).then(r=>r.count||0),
      need(
        await db.from("jobkix_robot_control").select("*").eq("id", 1).single(),
      ),
      need(
        await db
          .from("jobkix_supply_missions")
          .select(
            "id,state,robot_progress,updated_at,created_at,error_message,robot_recipe_id,processed,accepted,rejected",
          )
          .not("robot_recipe_id", "is", null)
          .order("updated_at", { ascending: false })
          .limit(12),
      ),
    ]);
    return {
      counts: { recipes, queued, running, review, publications, blocked },
      control: control.data,
      recent: recent.data,
      serverTime: new Date().toISOString(),
    };
  }
  if (view === "taxonomy") {
    const r = await need(
        await db
          .from("jobkix_taxonomy")
          .select("kind,key,source_name_en,localized_names,status")
          .eq("status", "published"),
      ),
      l = await need(await db.from("jobkix_robot_labels").select("key,name"));
    return { rows: r.data, labels: l.data };
  }
  if (view === "worker") {
    await actor(true);
    try {
      return await (await privateWorker("/ready")).json();
    } catch (e) {
      return {
        ok: false,
        code: e instanceof RobotError ? e.code : "WORKER_UNAVAILABLE",
      };
    }
  }
  if (view === "offer") {
    const scoped = await need(await db.from("jobkix_robot_results_r3").select("id").eq("vacancy_id",uuid(p.get("id"))).limit(1).maybeSingle());
    if (!scoped.data) throw new RobotError("SOURCE_SCOPE_INVALID");
    const r = await need(
        await db
          .from("jobkix_supply_vacancies")
          .select("*")
          .eq("id", uuid(p.get("id")))
          .single(),
      ),
      proposals = await need(
        await db
          .from("jobkix_robot_proposals")
          .select("*")
          .eq("vacancy_id", r.data.id)
          .order("created_at", { ascending: false }),
      ),
      source = await need(
        await db
          .from("jobkix_supply_sources")
          .select("id,name,approved,enabled,publication_mode,config")
          .eq("id", r.data.source_id)
          .single(),
      );
    const assessment = await rpc("jobkix_supply_r4_assess", {
      p_id: r.data.id,
    });
    return {
      record: r.data,
      proposals: proposals.data,
      source: source.data,
      assessment,
      observations:(await need(await db.from("jobkix_robot_results_r3").select("id,mission_id,verification,observed_at,content_hash").eq("vacancy_id",r.data.id).order("observed_at",{ascending:false}).limit(100))).data||[],
      history:(await need(await db.from("jobkix_supply_events").select("id,action,actor,created_at,data").eq("vacancy_id",r.data.id).order("created_at",{ascending:false}).limit(50))).data||[],
    };
  }
  const table = (
    {
      recipes: "jobkix_robot_recipes",
      missions: "jobkix_supply_missions",
      sources: "jobkix_supply_sources",
      profiles: "jobkix_robot_profiles",
      sessions: "jobkix_robot_sessions",
      proposals: "jobkix_robot_proposals_view_r3",
      audit: "jobkix_supply_events",
      labels: "jobkix_robot_labels",
      dictionaries: "jobkix_robot_dictionaries",
      evidence: "jobkix_robot_evidence",
      schedules: "jobkix_robot_schedules",
      duplicates: "jobkix_robot_duplicates_view_r3",
      collection: "jobkix_supply_vacancies",
      publications: "jobkix_robot_publications",
    } as Record<string, string>
  )[view];
  if (!table) throw new RobotError("VIEW_UNSUPPORTED");
  const columns =
    view === "sources"
      ? "id,name,kind,country,endpoint,config,enabled,approved,publication_mode,version,archived_at,updated_at"
      : view === "sessions"
        ? "id,source_id,profile_id,recipe_id,mission_id,state,version,error_code,updated_at,expires_at"
        : view === "profiles"
          ? "id,name,source_id,version,config,updated_at"
          : "*";
  let query = db.from(table).select(columns, { count: "exact" });
  if (view === "collection") {
    query = db.from("jobkix_robot_inventory_r3").select("*",{count:"exact"});
  }
  if (view === "publications") {
    query = db.from("jobkix_robot_inventory_r3").select("*",{count:"exact"}).in("state",["published","withdrawn"]);
  }
  if (view === "missions") query = query.not("robot_recipe_id", "is", null);
  if (view === "sessions") query = query.eq("actor", a.actor.id);
  if (
    state &&
    ["missions", "proposals", "sessions", "collection", "duplicates"].includes(
      view,
    )
  )
    query =
      state === "pending_review" && view === "collection"
        ? query.in("state", ["new", "ready", "needs_review", "approved"])
        : query.eq("state", state);
  if (
    p.get("sourceId") &&
    ["missions", "profiles", "sessions", "collection", "schedules"].includes(
      view,
    )
  )
    query = query.eq("source_id", uuid(p.get("sourceId")));
  if (p.get("missionId") && view === "evidence")
    query = query.eq("mission_id", uuid(p.get("missionId")));
  if (p.get("id") && view === "sources")
    query = query.eq("id", uuid(p.get("id")));
  if (
    q &&
    ["recipes", "sources", "profiles", "dictionaries", "schedules"].includes(
      view,
    )
  )
    query = query.ilike(
      "name",
      "%" + q.replaceAll("%", "\\%").replaceAll("_", "\\_") + "%",
    );
  const searches: Record<string, string> = {
    missions: "robot_progress->>label",
    audit: "action",
    proposals: "payload->>title",
    publications: "title",
    duplicates: "reason->>match",
  };
  if (q && searches[view])
    query = query.ilike(
      searches[view],
      "%" + q.replaceAll("%", "\\%").replaceAll("_", "\\_") + "%",
    );
  if (q && view === "collection")
    query = query.ilike(
      "title",
      "%" + q.replaceAll("%", "\\%").replaceAll("_", "\\_") + "%",
    );
  const requestedSort = str(p.get("sort"));
  const sort =
    requestedSort === "name" &&
    ["recipes", "sources", "profiles", "dictionaries", "schedules"].includes(
      view,
    )
      ? "name"
      : requestedSort === "created_at" && !["publications","collection"].includes(view)
        ? "created_at"
        : ["audit", "evidence", "proposals", "labels", "duplicates"].includes(
              view,
            )
          ? "created_at"
          : ["publications","collection"].includes(view)
            ? "observed_at"
            : "updated_at";
  query=query.order(sort,{ascending:sort==="name"});
  if (["sources","recipes","profiles"].includes(view)) query=query.order("id",{ascending:true});
  const r=await need(await query.range((page-1)*size,page*size-1));
  const pageRows: Data[] = Array.isArray(r.data) ? r.data.map(record) : [];
  if ((view === "recipes" || view === "sources") && pageRows.length) {
    const field = view === "recipes" ? "recipe_id" : "source_id";
    const candidates = await db.from("jobkix_robot_pair_candidates_r18").select("*").in(field,pageRows.map((row:Data)=>row.id));
    // Preserve existing registry access when the R18 SQL has not been installed.
    if (!candidates.error) {
      const missions=await db.from("jobkix_supply_missions").select("robot_recipe_id,source_id,state").in(view==="recipes"?"robot_recipe_id":"source_id",pageRows.map((row:Data)=>row.id)).in("state",["running","queued","pausing","paused","blocked","intervention_required"]).not("robot_recipe_id","is",null);
      const priority=["running","queued","pausing","paused","intervention_required","blocked"];
      return {rows:pageRows.map((row:Data)=>{
        const pairs=(candidates.data||[]).filter((pair:Data)=>pair[field]===row.id);
        const work=(missions.data||[]).filter((m:Data)=>m[view==="recipes"?"robot_recipe_id":"source_id"]===row.id);
        return {...row,r18_pair_count:pairs.length,r18_pair:pairs.length===1?pairs[0]:null,r24_mission_state:priority.find(state=>work.some(m=>m.state===state))||null};
      }),count:r.count||0,page,size};
    }
  }
  return { rows: pageRows, count: r.count || 0, page, size };
}

async function loadRecipe(id: unknown, revision: unknown) {
  const db = await createServiceClient();
  return (
    await need(
      await db
        .from("jobkix_robot_recipe_versions")
        .select("*")
        .eq("recipe_id", uuid(id))
        .eq("revision", Number(revision))
        .single(),
    )
  ).data;
}
async function checkLabels(recipe: Recipe) {
  const db = await createServiceClient();
  for (const r of recipe.rows.filter((r) => r.type === "label")) {
    const d = r.data,
      query =
        d.kind === "tag"
          ? db.from("jobkix_robot_labels").select("key").eq("key", str(d.key))
          : db
              .from("jobkix_taxonomy")
              .select("key")
              .eq("kind", str(d.kind))
              .eq("key", str(d.key))
              .eq("status", "published");
    if (!(await need(await query.maybeSingle())).data)
      throw new RobotError("TAXONOMY_UNKNOWN", str(d.key));
  }
}
// Bind only recognized URL inputs. Explicit operator bindings always win.
function sourceVariables(definition: Recipe, endpoint: string, supplied: unknown): Data {
  const values: Data = {...record(supplied)};
  for (const row of definition.rows.filter(r=>r.type==="variable")) {
    const d=row.data, name=str(d.name);
    if (!["sourceUrl","sourceUrls","startUrl","startUrls"].includes(name)) continue;
    if (values[name]!==undefined && values[name]!==null && values[name]!=="") continue;
    if (d.default!==undefined && d.default!==null && d.default!=="") continue;
    if (d.type==="url[]") values[name]=[endpoint];
    if (d.type==="url") values[name]=endpoint;
  }
  return values;
}
async function plan(body: Data) {
  const db = await createServiceClient();
  if(!body.sourceId){
    const pairs=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("*").eq("recipe_id",uuid(body.recipeId)).limit(2))).data||[];
    if(pairs.length!==1)throw new RobotError(pairs.length?"AMBIGUOUS_SOURCE_RECIPE":"SOURCE_RECIPE_NOT_FOUND");
    body={...body,sourceId:pairs[0].source_id,revision:body.revision||pairs[0].revision};
  }
  const v = await loadRecipe(body.recipeId, body.revision),
    definition = requireRecipe(v.definition),
    s = (
      await need(
        await db
          .from("jobkix_supply_sources")
          .select(
            "id,name,endpoint,approved,enabled,archived_at,config,version",
          )
          .eq("id", uuid(body.sourceId))
          .single(),
      )
    ).data;
  if (!s.approved || !s.enabled || s.archived_at)
    throw new RobotError("SOURCE_UNAUTHORIZED");
  const c = (
    await need(
      await db
        .from("jobkix_robot_control")
        .select("settings,version")
        .eq("id", 1)
        .single(),
    )
  ).data;
  let profile: Data = {};
  if (body.profileId) {
    const p = (
      await need(
        await db
          .from("jobkix_robot_profiles")
          .select("source_id,config")
          .eq("id", uuid(body.profileId))
          .single(),
      )
    ).data;
    if (p.source_id !== s.id) throw new RobotError("PROFILE_SCOPE_INVALID");
    profile = record(p.config);
  }
  const effective = settings({
      ...record(c.settings),
      ...record(record(s.config).controls),
      ...profile,
      ...record(metadata(definition).controls),
      ...settings(body.controls, true),
      ...Object.fromEntries(
        [
          "globalPause",
          "browserSlots",
          "httpSlots",
          "perDomainSlots",
          "leaseSeconds",
          "heartbeatSeconds",
        ].map((k) => [k, settings(c.settings)[k]]),
      ),
    }),
    variables = bindVariables(definition, sourceVariables(definition,s.endpoint,body.variables)),
    meta = metadata(definition);
  const sourceHost = new URL(s.endpoint).hostname,
    approved = [
      sourceHost,
      ...(Array.isArray(record(s.config).allowedDomains)
        ? (record(s.config).allowedDomains as string[])
        : []),
    ];
  if (
    (meta.allowedDomains as string[]).some(
      (d) => !approved.some((h) => d === h || d.endsWith("." + h)),
    )
  )
    throw new RobotError(
      "SOURCE_SCOPE_INVALID",
      "Approve all recipe destinations in Sources first",
    );
  for (const start of meta.startUrls as string[]) {
    const match = /^\{\{([A-Za-z][\w.-]*)\}\}$/.exec(start),
      value = match ? variables[match[1]] : start;
    for (const url of Array.isArray(value) ? value : [value]) {
      if (
        !publicUrl(url) ||
        !(meta.allowedDomains as string[]).some(
          (d) =>
            new URL(str(url)).hostname === d ||
            new URL(str(url)).hostname.endsWith("." + d),
        )
      )
        throw new RobotError("SOURCE_SCOPE_INVALID");
    }
  }
  const priority = Number(body.priority ?? 50);
  if (!Number.isInteger(priority) || priority < 0 || priority > 100)
    throw new RobotError("PRIORITY_INVALID");
  return {
    recipeId: body.recipeId,
    revision: Number(body.revision),
    sourceId: s.id,
    profileId: body.profileId || null,
    controls: effective,
    variables,
    priority,
    test: body.test === true,
    dueAt: body.dueAt || null,
    definition,
    hash: v.hash,
    verification: v.verification,
    source: s,
    configVersion: c.version,
  };
}
function stableR28Key(value:string):string {
  const h=hash(value);return h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-8"+h.slice(17,20)+"-"+h.slice(20,32);
}
async function repairNativeTemplate(pair:Data,user:string,key:string){
  const db=await createServiceClient(),v=await loadRecipe(pair.recipe_id,pair.revision);
  const old=requireRecipe(v.definition),meta=metadata(old);
  const source=(await need(await db.from("jobkix_supply_sources").select("id,name,endpoint,config,approved,enabled,archived_at").eq("id",uuid(pair.source_id)).single())).data;
  if(!source.approved||!source.enabled||source.archived_at)throw new RobotError("SOURCE_UNAUTHORIZED");
  const host=new URL(source.endpoint).hostname;
  const approved=[host,...(Array.isArray(record(source.config).allowedDomains)?record(source.config).allowedDomains as string[]:[])];
  const allowed=(meta.allowedDomains as string[]).filter(d=>approved.some(h=>d===h||d.endsWith("."+h)));
  if(!allowed.includes(host))throw new RobotError("SOURCE_SCOPE_INVALID");
  const definition=requireRecipe({schema:old.schema,key:old.key,rows:[
    {id:"recipe",type:"recipe",parent:null,position:0,data:{...meta,description:"R28_NATIVE_DISCOVERY: runtime-observed vacancy discovery; no pre-certified selectors",exampleOnly:false,mode:"browser",startUrls:["{{sourceUrls}}"],allowedDomains:allowed,requiredFields:["title","url"]}},
    {id:"sourceUrls",type:"variable",parent:null,position:0,data:{name:"sourceUrls",type:"url[]",required:true}},
    {id:"collect",type:"step",parent:null,position:0,data:{action:"extract_record",label:"Native discovery"}},
    {id:"title",type:"field",parent:"collect",position:0,data:{destination:"title",target:{kind:"css",value:"h1"}}},
    {id:"url",type:"field",parent:"collect",position:1,data:{destination:"url",structuredPath:"url"}}
  ]});
  return rpc("jobkix_robot_command",{p_action:"recipe.save",p_actor:user,p_key:stableR28Key(key+":repair:"+pair.recipe_id),p_body:{id:pair.recipe_id,version:Number(pair.recipe_version),name:meta.name,definition,hash:hash(definition),import:null}});
}

async function launchLibraryR29(body:Data,user:string) {
  const key=uuid(body.key),db=await createServiceClient(),choice=str(body.strategy)||"auto";
  const selectedRecipe=choice.startsWith("recipe:")?uuid(choice.slice(7)):null;
  const strategy=selectedRecipe?null:libraryStrategy(choice);
  if(!selectedRecipe&&!strategy)throw new RobotError("STRATEGY_UNKNOWN");
  const ids=Array.isArray(body.sourceIds)?[...new Set(body.sourceIds.map(uuid))]:[];
  const urls=Array.isArray(body.urls)?body.urls.map(str).filter(Boolean):[];
  if(ids.length+urls.length<1||ids.length+urls.length>20)throw new RobotError("BATCH_INVALID");
  const outcomes:Data[]=[],targets:Data[]=[];
  const getSource=async(id:string)=>(await need(await db.from("jobkix_supply_sources").select("*").eq("id",id).single())).data;
  for(const id of ids){try{targets.push(await getSource(id))}catch(e){outcomes.push({id,status:"blocked",code:e instanceof RobotError?e.code:"SOURCE_UNAVAILABLE"})}}
  for(const input of urls){
    try{
      let endpoint:string;
      try{endpoint=canonicalSourceUrl(input)}catch{throw new RobotError("URL_INVALID")}
      if(!publicUrl(endpoint))throw new RobotError("URL_INVALID");
      const host=new URL(endpoint).hostname;
      // A different route must not silently create a new authority on a known domain.
      const hosts=[host,host.startsWith("www.")?host.slice(4):"www."+host];
      const filters=hosts.flatMap(h=>["https://","http://"].flatMap(p=>["endpoint.eq."+p+h,"endpoint.like."+p+h+"/*"]));
      const known=(await need(await db.from("jobkix_supply_sources").select("*").or(filters.join(",")).limit(100))).data||[];
      const exact=known.filter(s=>{try{return canonicalSourceUrl(s.endpoint)===endpoint}catch{return false}});
      if(exact.length>1||!exact.length&&known.length>1)throw new RobotError("SELECT_EXISTING_SOURCE");
      if(exact.length||known.length){targets.push(exact[0]||known[0]);continue}
      // The launch button is an explicit internal collection-only authorization.
      // No external republication permission is asserted and no known source is changed.
      if(body.publicCollection!==true)throw new RobotError("PUBLIC_COLLECTION_CONFIRMATION_REQUIRED");
      if(strategy?.mode==="recovery"||strategy?.mode==="saved"||selectedRecipe)throw new RobotError("NEW_SOURCE_REQUIRES_DISCOVERY");
      const saved=await rpc("jobkix_robot_command",{p_action:"source.save",p_actor:user,p_key:stableR28Key("r29:source:"+endpoint),p_body:{source:{
        id:null,name:host.slice(0,120),endpoint,country:"",kind:"browser",approved:true,enabled:true,publicationMode:"none",expectedVersion:0,
        config:{allowedDomains:[host],officialApplyHosts:[host],controls:{},rightsReference:"R29 operator-authorized collection-only discovery; no external republication permission asserted. Respect public source access conditions.",authenticationPostRoutes:[]}
      }}});
      targets.push(await getSource(uuid(saved.id)));
    }catch(e){outcomes.push({name:input,status:"blocked",code:e instanceof RobotError?e.code:"SOURCE_REGISTRATION_FAILED"})}
  }
  for(const s of new Map(targets.map(s=>[str(s.id),s])).values()){
    try{
      if(s.kind!=="browser"||!s.approved||!s.enabled||s.archived_at)throw new RobotError("SOURCE_UNAUTHORIZED");
      if(strategy?.mode==="recovery"){
        const rows:Data[]=[];
        // Bounded native snapshot; exact version receipts prevent overwrites.
        for(let page=0;page<10;page++){
          const r=(await need(await db.from("jobkix_supply_vacancies").select("id,version,normalized,country,company,description")
            .eq("source_id",s.id).in("state",["new","ready","needs_review","approved"]).order("id").range(page*1000,page*1000+999))).data||[];
          for(const v of r){
            const n=record(v.normalized);
            const absent=!str(n.applicationUrl);
            if(choice==="apply"?absent:absent||!v.country||!str(v.company)||!str(n.settingId)||!str(n.occupationId)||!str(v.description)||(!Array.isArray(n.duties)||!n.duties.length)&&(!Array.isArray(n.requirements)||!n.requirements.length))rows.push({id:v.id,version:v.version});
          }
          if(r.length<1000)break;
        }
        if(!rows.length){outcomes.push({id:s.id,name:s.name,status:"no_targets"});continue}
        const result=await rpc("jobkix_robot_recovery_launch_r28",{p_actor:user,p_key:stableR28Key(key+":"+s.id+":recover"),p_filter:{},p_items:rows});
        outcomes.push({id:s.id,name:s.name,status:"recovery",missionIds:result.missions,queued:result.queued,unresolved:result.unresolved,failures:result.failures});continue;
      }
      let pairs:Data[]=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("*").eq("source_id",s.id).limit(100))).data||[];
      let pair=selectedRecipe?pairs.find(p=>p.recipe_id===selectedRecipe):undefined;
      if(selectedRecipe&&!pair)throw new RobotError("SOURCE_RECIPE_NOT_BOUND");
      if(!pair&&(choice==="auto"||strategy?.mode==="saved"||choice==="refresh")){
        const candidates=pairs.filter(p=>!str(p.recipe_key).startsWith("r29.")&&["production_ready","verified_draft","verification_required","reverification_required","template_incomplete"].includes(str(p.lifecycle)));
        const ready=candidates.filter(p=>p.lifecycle==="production_ready");
        pair=ready.length===1?ready[0]:candidates.length===1?candidates[0]:undefined;
        if(!pair&&strategy?.mode==="saved")throw new RobotError("COMPATIBLE_SAVED_RECIPE_REQUIRED");
      }
      if(!pair){
        const recipeKey="r29."+choice+"."+str(s.id).replaceAll("-","");
        const existing=(await need(await db.from("jobkix_robot_recipes").select("id,archived,current_revision").eq("key",recipeKey).maybeSingle())).data;
        let rid=existing?.id;
        if(existing?.archived)throw new RobotError("RECIPE_ARCHIVED");
        if(!rid){
          const host=new URL(str(s.endpoint)).hostname;
          const definition=requireRecipe({schema:"jobkix.robot.recipe/1",key:recipeKey,rows:[
            {id:"recipe",type:"recipe",parent:null,position:0,data:{name:(strategy?.en||"Universal")+" · "+str(s.name).slice(0,70),description:"R28_NATIVE_DISCOVERY: R29_PROFILE="+choice+"; source-bound runtime observation",mode:"browser",exampleOnly:false,allowedDomains:[host],startUrls:["{{sourceUrls}}"],requiredFields:["title","url"]}},
            {id:"sourceUrls",type:"variable",parent:null,position:0,data:{name:"sourceUrls",type:"url[]",required:true}},
            {id:"collect",type:"step",parent:null,position:0,data:{action:"extract_record",label:"Native discovery"}},
            {id:"title",type:"field",parent:"collect",position:0,data:{destination:"title",target:{kind:"css",value:"h1"}}},
            {id:"url",type:"field",parent:"collect",position:1,data:{destination:"url",structuredPath:"url"}}
          ]});
          try{rid=(await rpc("jobkix_robot_command",{p_action:"recipe.save",p_actor:user,p_key:stableR28Key("r29:recipe:"+recipeKey),p_body:{id:null,version:0,name:metadata(definition).name,definition,hash:hash(definition),import:null}})).id}
          catch(e){const concurrent=(await need(await db.from("jobkix_robot_recipes").select("id,archived").eq("key",recipeKey).maybeSingle())).data;if(!concurrent||concurrent.archived)throw e;rid=concurrent.id}
        }
        pairs=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("*").eq("recipe_id",rid).eq("source_id",s.id))).data||[];
        if(pairs.length!==1) {
          await rpc("jobkix_robot_bind_r24",{p_recipe:rid,p_source:s.id,p_actor:user});
          pairs=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("*").eq("recipe_id",rid).eq("source_id",s.id))).data||[];
        }
        pair=pairs[0];
      }
      if(!pair||["source_disabled","binding_scope_changed"].includes(str(pair.lifecycle)))throw new RobotError("SOURCE_SCOPE_INVALID");
      if(pair.lifecycle==="template_incomplete"){
        await repairNativeTemplate(pair,user,key);
        pair=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("*").eq("recipe_id",pair.recipe_id).eq("source_id",s.id).single())).data;
      }
      if(!pair)throw new RobotError("SOURCE_RECIPE_NOT_FOUND");
      if(pair.lifecycle==="verified_draft"){
        await rpc("jobkix_robot_try_activate_r18",{p_recipe:pair.recipe_id,p_revision:pair.revision});
        pair=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("*").eq("recipe_id",pair.recipe_id).eq("source_id",s.id).single())).data;
      }
      if(!pair)throw new RobotError("SOURCE_RECIPE_NOT_FOUND");
      const last=(await need(await db.from("jobkix_supply_missions").select("robot_variables,robot_checkpoint").eq("source_id",s.id).eq("robot_recipe_id",pair.recipe_id).eq("robot_recipe_version",pair.revision).eq("source_version",s.version).in("state",["completed","partial"]).order("created_at",{ascending:false}).limit(1).maybeSingle())).data;
      const variables={...record(last?.robot_variables)};
      const entry=str(record(last?.robot_checkpoint).r29EntryUrl);
      if(str(pair.recipe_key).startsWith("r29.")&&entry&&publicUrl(entry)&&new URL(entry).hostname===new URL(str(s.endpoint)).hostname)variables.sourceUrls=[entry];
      const p=await plan({recipeId:pair.recipe_id,revision:pair.revision,sourceId:s.id,variables,test:pair.lifecycle!=="production_ready"});
      const launched=await rpc("jobkix_robot_launch_once_r24",{p_actor:user,p_key:stableR28Key(key+":"+s.id+":"+pair.recipe_id),p_body:{...p,definition:undefined,source:undefined,verification:undefined}});
      let schedule:Data={};
      const recurrence=Number(body.recurrence||0);
      if(recurrence){
        try{
          const name="R29 · "+(recurrence===1440?"Daily":"Weekly")+" · "+str(s.name).slice(0,80);
          const existing=(await need(await db.from("jobkix_robot_schedules").select("id,enabled,version").eq("source_id",s.id).eq("recipe_id",pair.recipe_id).eq("name",name).limit(1).maybeSingle())).data;
          if(existing)schedule={id:existing.id,status:existing.enabled?"existing":"existing_disabled"};
          else{
            const spec=scheduleSpec({cadence:"interval",intervalMinutes:recurrence,timezone:"Africa/Casablanca",missedPolicy:"once",overlap:"coalesce"});
            const enabled=!p.test;
            const saved=await rpc("jobkix_robot_command",{p_actor:user,p_key:stableR28Key(key+":"+s.id+":schedule:"+recurrence),p_action:"schedule.save",p_body:{...p,definition:undefined,source:undefined,verification:undefined,id:null,version:0,name,spec,enabled,nextDueAt:enabled?nextDue(spec)?.toISOString()||null:null}});
            schedule={id:saved.id,status:enabled?"enabled":"pending_qualification"};
            if(!enabled)await need(await db.from("jobkix_supply_events").insert({actor:user,action:"robot.r29.schedule_pending",source_id:s.id,mission_id:launched.id,data:{scheduleId:saved.id,version:saved.version}}));
          }
        }catch(e){schedule={status:"failed",code:e instanceof RobotError?e.code:"SCHEDULE_FAILED"}}
      }
      outcomes.push({id:s.id,name:s.name,recipeId:pair.recipe_id,missionId:launched.id,status:launched.existing?"existing":"queued",code:launched.existing?launched.state:p.test?"QUALIFICATION_ON_RUN":"PRODUCTION",publicationMode:s.publication_mode,schedule});
    }catch(e){outcomes.push({id:s.id,name:s.name,status:"blocked",code:e instanceof RobotError?e.code:"LAUNCH_FAILED"})}
  }
  return {outcomes};
}

export async function robotCommand(body: Data) {
  const a = await actor(true),
    user = a.actor.id,
    action = str(body.action);
  let payload: Data = { ...body };
  delete payload.action;
  delete payload.key;
  if(action==="library.launch.r29"){
    const strategy=str(body.strategy)||"auto";
    if(strategy.startsWith("recipe:"))uuid(strategy.slice(7));else if(!libraryStrategy(strategy))throw new RobotError("STRATEGY_UNKNOWN");
    const ids=Array.isArray(body.sourceIds)?[...new Set(body.sourceIds.map(uuid))]:[];
    const urls=Array.isArray(body.urls)?body.urls.map(str).filter(Boolean):[];
    if(ids.length+urls.length<1||ids.length+urls.length>1000||urls.length>1||urls.length&&ids.length)throw new RobotError("BATCH_INVALID");
    let endpoint:string|null=null;
    if(urls.length){if(body.publicCollection!==true)throw new RobotError("PUBLIC_COLLECTION_CONFIRMATION_REQUIRED");try{endpoint=canonicalSourceUrl(urls[0])}catch{throw new RobotError("URL_INVALID")}}
    const recurrence=Number(body.recurrence||0);
    if(![0,1440,10080].includes(recurrence)||recurrence&&libraryStrategy(strategy)?.mode==="recovery")throw new RobotError("SCHEDULE_INVALID");
    return rpc("jobkix_robot_portfolio_start_r29",{p_id:uuid(body.key),p_actor:user,p_strategy:strategy,p_sources:ids,p_url:endpoint,p_recurrence:recurrence});
  }
  if(action==="library.portfolio.cancel"||action==="library.portfolio.retry")return rpc("jobkix_robot_portfolio_control_r29",{p_id:uuid(body.id),p_actor:user,p_operation:action.endsWith("cancel")?"cancel":"retry"});
  if(action==="commercial.recover"){
    const filter=record(body.filter);
    return rpc("jobkix_robot_recovery_launch_r28",{p_actor:user,p_key:uuid(body.key),p_filter:{allMatching:filter.allMatching===true,q:str(filter.q).slice(0,150),country:str(filter.country).slice(0,2).toUpperCase(),sourceId:filter.sourceId?uuid(filter.sourceId):""},p_items:filter.allMatching===true?null:body.items});
  }
  if (action === "source.lifecycle") {
    return rpc("jobkix_robot_source_lifecycle_r18",{p_id:uuid(body.id),p_version:Number(body.version),
      p_operation:str(body.operation),p_actor:user});
  }
  if (action === "recipe.bind")
    return rpc("jobkix_robot_bind_r24",{p_recipe:uuid(body.recipeId),p_source:uuid(body.sourceId),p_actor:user});
  if (action === "recipe.batch_start" || action === "source.batch_start") {
    if (!Array.isArray(body.ids) || body.ids.length < 1 || body.ids.length > 20)
      throw new RobotError("BATCH_INVALID");
    const requestKey = uuid(body.key), db = await createServiceClient();
    const outcomes: Data[] = [];
    for (const target of new Set(body.ids.map(uuid))) {
      try {
        const pairs = (await need(await db.from("jobkix_robot_pair_candidates_r18")
          .select("*").eq(action === "recipe.batch_start" ? "recipe_id" : "source_id", target).limit(action==="recipe.batch_start"?2:1000))).data || [];
        if(!pairs.length||action==="recipe.batch_start"&&pairs.length!==1)throw new RobotError(pairs.length?"AMBIGUOUS_SOURCE_RECIPE":"SOURCE_RECIPE_NOT_FOUND");
        for(let pair of pairs){
        try{
        if(action==="source.batch_start"){
          const matches=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("source_id").eq("recipe_id",pair.recipe_id).limit(2))).data||[];
          if(matches.length!==1||matches[0].source_id!==pair.source_id)throw new RobotError("AMBIGUOUS_SOURCE_RECIPE");
        }
        if (pair.lifecycle === "source_disabled") throw new RobotError("SOURCE_UNAUTHORIZED");
        if (pair.lifecycle === "binding_scope_changed") throw new RobotError("SOURCE_SCOPE_INVALID");
        const open = (await need(await db.from("jobkix_supply_missions").select("id,state")
          .eq("source_id", pair.source_id).eq("robot_recipe_id", pair.recipe_id)
          .is("config_snapshot->r28_recovery",null)
          .in("state", ["queued","running","pausing","cancelling","paused","intervention_required","blocked"])
          .order("created_at",{ascending:false}).limit(1).maybeSingle())).data;
        if (open) {
          outcomes.push({id:target, name:pair.recipe_name, status:"existing", code:open.state, missionId:open.id}); continue;
        }
        if(pair.lifecycle==="template_incomplete"){
          await repairNativeTemplate(pair,user,requestKey);
          pair=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("*").eq("source_id",pair.source_id).eq("recipe_id",pair.recipe_id).single())).data;
        }
        if (pair.lifecycle === "verified_draft")
          await rpc("jobkix_robot_try_activate_r18",{p_recipe:pair.recipe_id,p_revision:pair.revision});
        const refreshed = (await need(await db.from("jobkix_robot_pair_candidates_r18")
          .select("*").eq("source_id",pair.source_id).eq("recipe_id",pair.recipe_id).single())).data;
        const test = refreshed.lifecycle !== "production_ready";
        // Reuse the previous bindings only for this exact source and recipe revision.
        // plan() validates both defaults and previous variable values before launch.
        const last = (await need(await db.from("jobkix_supply_missions").select("robot_variables")
          .eq("source_id",pair.source_id).eq("robot_recipe_id",pair.recipe_id)
          .eq("robot_recipe_version",pair.revision).eq("source_version",pair.source_version).in("state",["completed","partial"])
          .order("created_at",{ascending:false}).limit(1).maybeSingle())).data;
        const p = await plan({recipeId:pair.recipe_id,revision:pair.revision,sourceId:pair.source_id,
          variables:record(last?.robot_variables),test});
        const h = hash(requestKey+":"+target+":"+pair.recipe_id+":"+action);
        const key = h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-8"+h.slice(17,20)+"-"+h.slice(20,32);
        const launched = await rpc("jobkix_robot_launch_once_r24",{p_actor:user,p_key:key,
          p_body:{...p,definition:undefined,source:undefined,verification:undefined}});
        outcomes.push({id:target,recipeId:pair.recipe_id,name:pair.recipe_name,status:launched.existing?"existing":"queued",
          code:launched.existing?launched.state:test?"QUALIFICATION_ON_RUN":"PRODUCTION",missionId:launched.id});
        }catch(error){
          const detail=record(error);
          outcomes.push({id:target,recipeId:pair.recipe_id,name:pair.recipe_name,status:"blocked",code:str(detail.code)||(error instanceof Error?error.message:"COMMAND_FAILED")});
        }
        }
      } catch(error) {
        const detail=record(error);
        outcomes.push({id:target,status:"blocked",code:str(detail.code)|| (error instanceof Error?error.message:"COMMAND_FAILED")});
      }
    }
    return {outcomes};
  }
  if(action==="commercial.job.start"){
    const op=str(body.operation);
    if(!["assess","preview","reconcile","confirm","undo","publish"].includes(op))throw new RobotError("INVALID_INPUT");
    const filter=record(body.filter);
    const pfilter={allMatching:filter.allMatching===true,q:str(filter.q).slice(0,150),country:str(filter.country).slice(0,2).toUpperCase(),sourceId:filter.sourceId?uuid(filter.sourceId):"",previewJobId:filter.previewJobId?uuid(filter.previewJobId):""};
    return rpc("jobkix_commercial_job_start_r24",{p_actor:user,p_key:uuid(body.key),p_action:op,p_payload:{confirmed:body.confirmed===true,field:str(body.field),value:str(body.value).trim().slice(0,100),remember:body.remember===true},p_filter:pfilter,p_items:pfilter.allMatching?null:body.items});
  }
  if(action==="commercial.job.cancel"||action==="commercial.job.retry")
    return rpc(action==="commercial.job.cancel"?"jobkix_commercial_job_cancel_r24":"jobkix_commercial_job_retry_r24",{p_job:uuid(body.id),p_actor:user});
  if(action==="commercial.rule.disable")return rpc("jobkix_commercial_rule_disable_r24",{p_id:uuid(body.id),p_version:Number(body.version),p_actor:user});
  if(["commercial.reconcile","commercial.publish","commercial.assess","commercial.confirm","commercial.undo"].includes(action)){
    if(!Array.isArray(body.items)||body.items.length<1||body.items.length>50)throw new RobotError("BATCH_INVALID");
    const db=await createServiceClient(), requestKey=uuid(body.key), outcomes:Data[]=[];
    const taxonomy=action==="commercial.reconcile"?(await need(await db.from("jobkix_taxonomy").select("kind,key,source_name_en,localized_names,synonyms,status").eq("status","published"))).data||[]:[];
    if(action==="commercial.confirm"&&body.confirmed!==true)throw new RobotError("SOURCE_CONFIRMATION_REQUIRED");
    const seen=new Set<string>();
    const ids=body.items.map(item=>uuid(record(item).id));
    const current=(await need(await db.from("jobkix_supply_vacancies").select("*").in("id",ids))).data||[];
    const sourceIds=[...new Set(current.map(v=>v.source_id))], titleKeys=[...new Set(current.map(v=>str(v.title).trim().toLowerCase()))];
    const rules=action==="commercial.reconcile"&&body.preview===true&&sourceIds.length&&titleKeys.length?
      (await need(await db.from("jobkix_commercial_rules_r24").select("*").eq("enabled",true).in("source_id",sourceIds).in("title_key",titleKeys))).data||[]:[];
    for(const item of body.items){
      const target=record(item);
      try{
        const id=uuid(target.id);
        if(seen.has(id))continue;
        seen.add(id);
        const v=current.find(x=>x.id===id);
        if(!v)throw new RobotError("NOT_FOUND");
        if(action!=="commercial.publish"&&v.version!==Number(target.version))throw new RobotError("VERSION_CONFLICT");
        if(!(action==="commercial.publish"?["new","ready","needs_review","approved","published"]:["new","ready","needs_review","approved"]).includes(v.state))throw new RobotError("INVALID_TRANSITION");
        if(action==="commercial.confirm"){
          const field=str(body.field),value=str(body.value).trim();
          if(!["country","settingId","occupationId"].includes(field)||!value)throw new RobotError("INVALID_INPUT");
          if(target.evidenceUrl!==v.canonical_url)throw new RobotError("EXACT_SOURCE_EVIDENCE_REQUIRED");
          const r=await rpc("jobkix_commercial_confirm_r24",{p_id:id,p_version:v.version,p_actor:user,p_field:field,p_value:value,p_evidence:target.evidenceUrl,p_remember:body.remember===true&&field!=="country"});
          outcomes.push({id,status:r.unchanged?"unchanged":"confirmed",version:r.version,assessment:r.assessment});continue;
        }
        if(action==="commercial.undo"){
          const r=await rpc("jobkix_commercial_undo_r24",{p_id:id,p_version:v.version,p_actor:user});
          outcomes.push({id,status:"reversed",version:r.version,assessment:r.assessment});continue;
        }
        if(action==="commercial.assess"){
          const assessment=await rpc("jobkix_supply_r4_assess",{p_id:id});
          outcomes.push({id,status:assessment.eligible?"ready":"blocked",reasons:assessment.reasons,warnings:assessment.warnings,version:v.version});continue;
        }
        if(action==="commercial.publish"){
          const h=hash(requestKey+":"+id+":publish"),key=h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-8"+h.slice(17,20)+"-"+h.slice(20,32);
          const receipt=await rpc("jobkix_robot_approve_publish",{p_id:id,p_version:Number(target.version),p_actor:user,p_key:key,p_proposal:null,p_proposal_version:null});
          outcomes.push({id,status:receipt.state==="published"?"published":"blocked",receipt});continue;
        }
        const raw=record(v.raw), old=record(v.normalized);
        const prepared=normalizeVacancy(prepareRobotSource({...raw,title:v.title,company:v.company,city:v.city,description:v.description,url:v.canonical_url},taxonomy),"");
        if(!prepared)throw new RobotError("OFFER_INVALID");
        const patch:Data={};
        const missing=(x:unknown)=>x===undefined||x===null||x===""||x==="unknown"||(Array.isArray(x)&&!x.length);
        for(const key of ["settingId","occupationId","workSchedule","contractType","duties","requirements","benefits","region","workLocation","originalLocale","languages","ageCohorts"]){
          const value=record(prepared.normalized)[key];
          if(missing(old[key])&&!missing(value))patch[key]=value;
        }
        const proof=record(record(raw._provenance).country);
        const country=proof.observed===true&&proof.url===v.canonical_url?prepared.country:null;
        if(body.preview===true){
          const ruleSuggestions=rules.filter(r=>r.source_id===v.source_id&&r.title_key===str(v.title).trim().toLowerCase()&&missing(old[r.field])).map(r=>({field:r.field,value:r.value,ruleId:r.id}));
          outcomes.push({id,status:"suggested",patch,country,ruleSuggestions,version:v.version});continue;
        }
        const result=await rpc("jobkix_commercial_reconcile_r24",{p_id:id,p_version:v.version,p_actor:user,p_patch:patch,p_country:country||null});
        outcomes.push({id,status:result.unchanged?"unchanged":"reconciled",version:result.version,assessment:result.assessment,patch});
      }catch(error){
        const e=record(error);
        outcomes.push({id:target.id,status:"blocked",message:error instanceof Error?error.message:str(e.code)||"COMMAND_FAILED",issues:e.issues});
      }
    }
    return {outcomes};
  }
  if (action === "result.batch") {
    const operation = str(body.operation);
    if (!["dispatch","approve","reject","review","withdraw","archive","restore","promote","assess","prepare"].includes(operation) || !Array.isArray(body.items) || body.items.length<1 || body.items.length>20) throw new RobotError("BATCH_INVALID");
    const requestKey=uuid(body.key),db=await createServiceClient();
    const outcomes:Data[]=[];
    for (const item of body.items) {
      const target=record(item);
      try {
        const row=(await need(await db.from("jobkix_robot_results_r3").select("id,vacancy_id,version,archived_at").eq("id",uuid(target.id)).single())).data;
        if (operation==="archive"||operation==="restore") {
          await rpc("jobkix_robot_archive_r3",{p_id:row.id,p_version:Number(target.resultVersion),p_actor:user,p_archive:operation==="archive"});
          outcomes.push({id:row.id,status:"ok"});continue;
        }
        if(row.archived_at)throw new RobotError("RESULT_ARCHIVED");
        if(row.version!==Number(target.resultVersion)&&(operation!=="dispatch"||!row.vacancy_id))throw new RobotError("VERSION_CONFLICT");
        let id=row.vacancy_id,version=Number(target.vacancyVersion);
        if(!id){
          if(!["promote","approve","dispatch","prepare"].includes(operation))throw new RobotError("PROMOTION_REQUIRED");
          const promoted=await rpc("jobkix_robot_promote_r3",{p_id:row.id,p_version:Number(target.resultVersion),p_actor:user});
          id=promoted.id;
        }
        if(!target.vacancyId){
          const current=(await need(await db.from("jobkix_supply_vacancies").select("version").eq("id",id).single())).data;
          version=Number(current.version);
        }else if(id!==target.vacancyId)throw new RobotError("VERSION_CONFLICT");
        const h=hash(requestKey+":"+row.id+":"+operation),key=h.slice(0,8)+"-"+h.slice(8,12)+"-4"+h.slice(13,16)+"-8"+h.slice(17,20)+"-"+h.slice(20,32);
        let result:Data={};
        if(operation==="assess"){
          result=await rpc("jobkix_supply_r4_assess",{p_id:id});
          outcomes.push({id:row.id,status:result.eligible===true?"ready":"blocked",message:Array.isArray(result.reasons)?result.reasons.join(" · "):""});continue;
        }
        if(operation==="prepare"){
          const vacancy=(await need(await db.from("jobkix_supply_vacancies").select("*").eq("id",id).single())).data;
          if(vacancy.version!==version)throw new RobotError("VERSION_CONFLICT");
          if(!["new","ready","needs_review","approved"].includes(vacancy.state))throw new RobotError("INVALID_TRANSITION");
          const taxonomy=await need(await db.from("jobkix_taxonomy").select("kind,key,source_name_en,localized_names,synonyms,status").eq("status","published"));
          const old=record(vacancy.normalized), raw=record(vacancy.raw);
          const prepared=normalizeVacancy(prepareRobotSource({...raw,title:vacancy.title,company:vacancy.company,city:vacancy.city,description:vacancy.description,url:vacancy.canonical_url},taxonomy.data||[]),"");
          if(!prepared)throw new RobotError("OFFER_INVALID");
          const normalized={...old};
          for(const [field,value] of Object.entries(prepared.normalized)){
            const previous=normalized[field];
            if(field!=="countryEvidence"&&value!==null&&value!==""&&!(Array.isArray(value)&&!value.length)&&(previous===null||previous===undefined||previous===""||previous==="unknown"||(Array.isArray(previous)&&!previous.length)))normalized[field]=value;
          }
          const proof=record(record(raw._provenance).country),observed=proof.observed===true&&proof.url===vacancy.canonical_url;
          const country=observed&&prepared.country?prepared.country:vacancy.country;
          if(observed&&prepared.country)normalized.countryEvidence="source";
          const score=Math.min(100,(vacancy.title?25:0)+(vacancy.company?20:0)+(vacancy.city?10:0)+(str(vacancy.description).length>=120?20:0)+((Array.isArray(normalized.duties)&&normalized.duties.length)||(Array.isArray(normalized.requirements)&&normalized.requirements.length)?10:0)+(vacancy.canonical_url?10:0)+(normalized.countryEvidence==="source"?5:0));
          result=await rpc("jobkix_robot_auto_prepare_r3",{p_id:id,p_version:version,p_actor:user,p_normalized:normalized,p_country:country,p_quality:score});
          version=Number(result.version);
        }
        if(operation==="dispatch"){
          result=await rpc("jobkix_robot_approve_publish",{p_id:id,p_version:version,p_actor:user,p_key:key,p_proposal:null,p_proposal_version:null});
        }else if(operation!=="promote"&&operation!=="prepare"){
          const decision=({approve:"approved",reject:"rejected",review:"needs_review",withdraw:"withdrawn"} as Record<string,string>)[operation];
          result=await rpc("jobkix_supply_r4_decide",{p_id:id,p_version:version,p_action:decision,p_actor:user,p_key:key,p_automatic:false});
        }
        outcomes.push({id:row.id,status:operation==="dispatch"?"published":"ok",message:result.state||id,...(operation==="dispatch"?{receipt:result}:{})});
      }catch(error){
        const detail=record(error),issues=Array.isArray(detail.issues)?detail.issues.map(x=>str(record(x).code)||str(record(x).message)).filter(Boolean):[];
        outcomes.push({id:target.id,status:"blocked",message:[error instanceof Error?error.message:str(detail.code)||"COMMAND_FAILED",...issues].join(" · ")});
      }
    }
    return {outcomes};
  }
  if (action === "result.promote") {
    return rpc("jobkix_robot_promote_r3",{p_id:uuid(body.id),p_version:Number(body.version),p_actor:user});
  }
  if (action === "result.archive" || action === "result.restore") {
    return rpc("jobkix_robot_archive_r3",{p_id:uuid(body.id),p_version:Number(body.version),p_actor:user,p_archive:action==="result.archive"});
  }
  if(action==="proposal.reject"||action==="duplicate.resolve"){
    const db=await createServiceClient(),table=action==="proposal.reject"?"jobkix_robot_proposals_view_r3":"jobkix_robot_duplicates_view_r3";
    const found=await need(await db.from(table).select("id").eq("id",uuid(body.id)).maybeSingle());
    if(!found.data)throw new RobotError("SOURCE_SCOPE_INVALID");
  }
  if (action === "result.assess" || ["offer.decide","approve_publish","offer.prepare"].includes(action)) {
    const db = await createServiceClient();
    const found = await need(await db.from("jobkix_robot_results_r3").select("id").eq("vacancy_id",uuid(body.id)).is("archived_at",null).limit(1).maybeSingle());
    if (!found.data) throw new RobotError("SOURCE_SCOPE_INVALID");
    if (action === "result.assess") return rpc("jobkix_supply_r4_assess",{p_id:uuid(body.id)});
  }
  if (action === "recipe.validate") return validateRecipe(body.definition);
  if (action === "csv.preview") {
    const r = importRecipe(str(body.csv));
    return { ...r, checksum: hash(str(body.csv)) };
  }
  if (action === "download") {
    const v = body.recipeId
      ? await loadRecipe(body.recipeId, body.revision)
      : null;
    return recipeDownload(str(body.kind), v?.definition);
  }
  if (action === "recipe.save" || action === "csv.commit") {
    const r =
      action === "csv.commit"
        ? importRecipe(str(body.csv))
        : validateRecipe(body.definition);
    if (r.issues.length)
      throw new RobotError(
        "RECIPE_INVALID",
        "Correct the complete recipe before saving",
        r.issues,
      );
    const definition = requireRecipe(r.recipe);
    await checkLabels(definition);
    payload = {
      id: body.id || null,
      version: Number(body.version || 0),
      definition,
      name: metadata(definition).name,
      hash: hash(definition),
      import:
        action === "csv.commit"
          ? {
              checksum: hash(str(body.csv)),
              filename: str(body.filename).slice(0, 150),
            }
          : null,
    };
    return rpc("jobkix_robot_command", {
      p_action: "recipe.save",
      p_body: payload,
      p_actor: user,
      p_key: uuid(body.key),
    });
  }
  if (action === "mission.preview" || action === "mission.launch") {
    const p = await plan(body);
    if (action === "mission.preview") return p;
    return rpc("jobkix_robot_launch_once_r24",{p_actor:user,p_key:uuid(body.key),p_body:{...p,definition:undefined,source:undefined,verification:undefined}});
  }
  if (["mission.resume", "mission.retry"].includes(action)) {
    const db = await createServiceClient(),
      m = (
        await need(
          await db
            .from("jobkix_supply_missions")
            .select("*")
            .eq("id", uuid(body.id))
            .single(),
        )
      ).data;
    await plan({
      recipeId: m.robot_recipe_id,
      revision: m.robot_recipe_version,
      sourceId: m.source_id,
      profileId: m.robot_profile_id,
      variables: m.robot_variables,
      controls: m.robot_controls,
      priority: m.robot_priority,
      test: record(m.config_snapshot).test === true,
    });
  }
  if (action === "mission.configure")
    payload = {
      id: uuid(body.id),
      version: Number(body.version),
      controls: settings(body.controls),
      priority: Number(body.priority ?? 50),
    };
  if (action === "controls.save")
    payload = {
      version: Number(body.version),
      settings: settings(body.settings),
    };
  if (action === "profile.save") {
    if (str(body.name).trim().length < 3) throw new RobotError("NAME_REQUIRED");
    for (const k of Object.keys(record(body.config)))
      if (
        ![
          "viewportWidth",
          "viewportHeight",
          "locale",
          "timezone",
          "sessionIdleMinutes",
        ].includes(k)
      )
        throw new RobotError("SETTING_INVALID", k);
    payload = {
      id: body.id || null,
      version: Number(body.version || 0),
      name: body.name,
      sourceId: uuid(body.sourceId),
      config: settings(body.config, true),
    };
  }
  if (action === "label.save") {
    if (!keyPattern.test(str(body.keyName)) || str(body.name).length < 2)
      throw new RobotError("LABEL_INVALID");
    payload = { key: body.keyName, name: body.name };
  }
  if (action === "dictionary.save") {
    if (
      !keyPattern.test(str(body.keyName)) ||
      str(body.name).length < 2 ||
      Object.values(record(body.entries)).some(
        (x) => !["string", "number", "boolean"].includes(typeof x),
      )
    )
      throw new RobotError("DICTIONARY_INVALID");
    payload = {
      key: body.keyName,
      name: body.name,
      version: body.version ?? null,
      entries: record(body.entries),
    };
  }
  if (action === "source.save") {
    const s = record(body.source);
    if (s.kind !== "browser")
      throw new RobotError(
        "SOURCE_KIND_INVALID",
        "Legacy API/RSS sources remain in Sources & Engines",
      );
    const name = str(s.name).trim(),
      endpoint = str(s.endpoint),
      config = record(s.config),
      country = str(s.country).toUpperCase();
    if (
      name.length < 3 ||
      name.length > 120 ||
      !publicUrl(endpoint) ||
      (country && !/^[A-Z]{2}$/.test(country))
    )
      throw new RobotError("SOURCE_INVALID");
    const domains = Array.isArray(config.allowedDomains)
      ? config.allowedDomains
      : [];
    const applyHosts = Array.isArray(config.officialApplyHosts)
      ? config.officialApplyHosts
      : [];
    if (applyHosts.some((x) => !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(str(x))))
      throw new RobotError("DOMAIN_INVALID");
    if (s.approved === true && !str(config.rightsReference).trim())
      throw new RobotError(
        "SOURCE_AUTHORITY_REQUIRED",
        "Record the public collection and publication basis",
      );
    if (domains.some((x) => !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(str(x))))
      throw new RobotError("DOMAIN_INVALID");
    if (
      !["none", "metadata", "full"].includes(str(s.publicationMode)) ||
      (s.enabled === true && s.approved !== true)
    )
      throw new RobotError("SOURCE_UNAUTHORIZED");
    const previous = s.id ? (await need(await (await createServiceClient()).from("jobkix_supply_sources")
      .select("*").eq("id",uuid(s.id)).single())).data : null;
    if (previous && (previous.kind!=="browser" || previous.version!==Number(s.expectedVersion||0)))
      throw new RobotError("VERSION_CONFLICT");
    payload = {
      source: {
        id: s.id || null,
        name,
        endpoint,
        country,
        kind: "browser",
        approved: s.approved === true,
        enabled: s.enabled === true,
        publicationMode: s.publicationMode,
        expectedVersion: Number(s.expectedVersion || 0),
        config: {
          ...record(previous?.config),
          allowedDomains: domains,
          officialApplyHosts: Array.isArray(config.officialApplyHosts)
            ? config.officialApplyHosts
            : [],
          publicationFreshnessDays: publicationFreshnessDays(config.publicationFreshnessDays),
          r32DirectRecovery: config.r32DirectRecovery === true,
          r32AutoRecover: config.r32AutoRecover === true,
          r32AutoPublish: config.r32AutoRecover === true && config.r32AutoPublish === true,
          controls: settings(config.controls, true),
          rightsReference: str(config.rightsReference).slice(0, 1000),
          authenticationPostRoutes: Array.isArray(
            config.authenticationPostRoutes,
          )
            ? config.authenticationPostRoutes.filter(
                (v: unknown) =>
                  typeof v === "string" &&
                  v.startsWith("/") &&
                  v.length <= 1000,
              )
            : [],
        },
      },
    };
    if(previous?.archived_at && s.enabled===true)throw new RobotError("SOURCE_ARCHIVED");
    const next=record(payload.source);
    if(previous && previous.name===next.name && previous.endpoint===next.endpoint &&
      str(previous.country)===str(next.country) && previous.approved===next.approved &&
      previous.enabled===next.enabled && previous.publication_mode===next.publicationMode &&
      canonical(previous.config)===canonical(next.config))
      return {ok:true,id:previous.id,version:previous.version,unchanged:true};
  }
  if (action === "schedule.preview")
    return { spec: scheduleSpec(body.spec), times: previewSchedule(body.spec) };
  if (action === "schedule.save") {
    const p = await plan(body),
      spec = scheduleSpec(body.spec),
      due = nextDue(spec);
    if (str(body.name).trim().length < 3) throw new RobotError("NAME_REQUIRED");
    payload = {
      id: body.id || null,
      version: Number(body.version || 0),
      name: body.name,
      ...p,
      definition: undefined,
      source: undefined,
      verification: undefined,
      controls: p.controls,
      spec,
      enabled: body.enabled === true,
      nextDueAt: body.enabled === true ? due?.toISOString() || null : null,
    };
  }
  if (action === "offer.decide") {
    if (!["approved", "published", "rejected", "withdrawn", "needs_review"].includes(str(body.decision)))
      throw new RobotError("INVALID_TRANSITION");
    return rpc("jobkix_supply_r4_decide", {
      p_id: uuid(body.id),
      p_version: Number(body.version),
      p_action: body.decision,
      p_actor: user,
      p_key: uuid(body.key),
      p_automatic: false,
    });
  }
  if (action === "approve_publish")
    return rpc("jobkix_robot_approve_publish", {
      p_id: uuid(body.id),
      p_version: Number(body.version),
      p_actor: user,
      p_key: uuid(body.key),
      p_proposal: body.proposalId ? uuid(body.proposalId) : null,
      p_proposal_version: body.proposalId ? Number(body.proposalVersion) : null,
    });
  if (action === "offer.prepare") {
    if (body.confirmed !== true)
      throw new RobotError("SOURCE_CONFIRMATION_REQUIRED");
    const db = await createServiceClient(),
      old = (
        await need(
          await db
            .from("jobkix_supply_vacancies")
            .select("*")
            .eq("id", uuid(body.id))
            .single(),
        )
      ).data;
    let base = old,
      proposalVersion: number | undefined;
    if (body.proposalId) {
      const p = (
        await need(
          await db
            .from("jobkix_robot_proposals")
            .select("payload,version")
            .eq("id", uuid(body.proposalId))
            .eq("vacancy_id", old.id)
            .eq("state", "needs_review")
            .single(),
        )
      ).data;
      base = { ...old, ...record(p.payload) };
      proposalVersion = Number(body.proposalVersion);
      if (p.version !== proposalVersion)
        throw new RobotError("VERSION_CONFLICT");
    }
    if (str(body.evidenceUrl) !== base.canonical_url)
      throw new RobotError("EXACT_SOURCE_EVIDENCE_REQUIRED");
    const fields = record(body.fields),
      oldNormalized=record(base.normalized),oldCompensation=record(oldNormalized.compensation),
      raw = {
        ...record(base.raw),
        ...oldNormalized,
        applyUrl:oldNormalized.applicationUrl ?? record(base.raw).applyUrl,
        salary:base.salary_text,
        postedAt:base.posted_at,
        compensationMinimum:oldCompensation.minimum,
        compensationMaximum:oldCompensation.maximum,
        currency:oldCompensation.currency,
        compensationUnit:oldCompensation.unit,
        ...fields,
        title: fields.title ?? base.title,
        url: base.canonical_url,
        company: fields.company ?? base.company,
        description: fields.description ?? base.description,
        country: fields.country ?? base.country,
        city: fields.city ?? base.city,
      };
    const n = normalizeVacancy(raw, "");
    if (!n) throw new RobotError("OFFER_INVALID");
    n.normalized = {
      ...n.normalized,
      ...withManualEnrichment({...n.normalized,manualOverrides:oldNormalized.manualOverrides}, {
        ...fields,
        editorialVerified: true,
        nicheVerified: true,
        evidenceUrl: body.evidenceUrl,
      }),
    } as typeof n.normalized;
    payload = {
      id: body.id,
      version: Number(body.version),
      proposalId: body.proposalId || null,
      proposalVersion,
      record: { ...n, quality_score: quality(n) },
      evidenceUrl: body.evidenceUrl,
    };
  }
  if (action === "session.open") return openSession(user, body);
  if (action === "session.close") return closeSession(user, uuid(body.id));
  return rpc("jobkix_robot_command", {
    p_action: action,
    p_body: payload,
    p_actor: user,
    p_key: uuid(body.key),
  });
}

function workerOrigin() {
  let u: URL;
  try {
    u = new URL(process.env.JOBKIX_ROBOT_WORKER_ORIGIN || "");
  } catch {
    throw new RobotError("WORKER_NOT_CONFIGURED");
  }
  if (
    !["http:", "https:"].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.pathname !== "/" ||
    u.search ||
    u.hash
  )
    throw new RobotError("WORKER_ORIGIN_INVALID");
  return u.origin;
}
async function privateWorker(
  path: string,
  method = "GET",
  body?: Data,
  signal?: AbortSignal,
) {
  const key = process.env.JOBKIX_SUPPLY_WORKER_KEY || "";
  if (key.length < 32) throw new RobotError("WORKER_NOT_CONFIGURED");
  const r = await fetch(workerOrigin() + path, {
    method,
    headers: { "X-JobKix-Worker-Key": key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: signal || AbortSignal.timeout(45000),
  });
  if (!r.ok) {
    const p = await r.json().catch(() => ({ code: "WORKER_UNAVAILABLE" }));
    throw new RobotError(str(p.code) || "WORKER_UNAVAILABLE");
  }
  return r;
}
async function ownSession(user: string, id: string) {
  const db = await createServiceClient(),
    s = (
      await need(
        await db
          .from("jobkix_robot_sessions")
          .select("*")
          .eq("id", id)
          .eq("actor", user)
          .single(),
      )
    ).data;
  if (
    !s ||
    ["closed", "failed"].includes(s.state) ||
    Date.parse(s.expires_at) < Date.now()
  )
    throw new RobotError("SESSION_UNAVAILABLE");
  const source = (
    await need(
      await db
        .from("jobkix_supply_sources")
        .select("approved,enabled,archived_at,version")
        .eq("id", s.source_id)
        .single(),
    )
  ).data;
  if (
    !source.approved ||
    !source.enabled ||
    source.archived_at ||
    (record(s.config).sourceVersion &&
      record(s.config).sourceVersion !== source.version)
  )
    throw new RobotError("SOURCE_UNAUTHORIZED");
  return s;
}
async function openSession(user: string, body: Data) {
  const db = await createServiceClient(),
    s = (
      await need(
        await db
          .from("jobkix_supply_sources")
          .select("id,endpoint,approved,enabled,config,archived_at,version")
          .eq("id", uuid(body.sourceId))
          .single(),
      )
    ).data;
  if (!s.approved || !s.enabled || s.archived_at)
    throw new RobotError("SOURCE_UNAUTHORIZED");
  const url = str(body.url) || s.endpoint;
  if (!publicUrl(url)) throw new RobotError("URL_INVALID");
  const sourceHost = new URL(s.endpoint).hostname,
    allowed = [
      sourceHost,
      ...(Array.isArray(record(s.config).allowedDomains)
        ? (record(s.config).allowedDomains as string[])
        : []),
    ];
  if (
    !allowed.some(
      (d) =>
        new URL(url).hostname === d || new URL(url).hostname.endsWith("." + d),
    )
  )
    throw new RobotError("SOURCE_SCOPE_INVALID");
  const c = (
      await need(
        await db
          .from("jobkix_robot_control")
          .select("settings")
          .eq("id", 1)
          .single(),
      )
    ).data,
    id = uuid(body.key),
    effective = settings(c.settings);
  if (body.profileId) {
    const p = (
      await need(
        await db
          .from("jobkix_robot_profiles")
          .select("source_id")
          .eq("id", uuid(body.profileId))
          .single(),
      )
    ).data;
    if (p.source_id !== body.sourceId)
      throw new RobotError("PROFILE_SCOPE_INVALID");
  }
  await need(
    await db
      .from("jobkix_robot_sessions")
      .update({ state: "closed" })
      .lt("expires_at", new Date().toISOString())
      .in("state", ["opening", "active", "paused"]),
  );
  const prior = (
    await need(
      await db
        .from("jobkix_robot_sessions")
        .select("*")
        .eq("id", id)
        .maybeSingle(),
    )
  ).data;
  if (prior) {
    if (
      prior.actor !== user ||
      prior.source_id !== s.id ||
      prior.profile_id !== (body.profileId || null) ||
      prior.recipe_id !== (body.recipeId || null) ||
      record(prior.config).url !== url
    )
      throw new RobotError("IDEMPOTENCY_CONFLICT");
    if (prior.state === "active")
      return { id, state: "active", replayed: true };
    if (prior.state === "closed") throw new RobotError("SESSION_UNAVAILABLE");
    if (record(prior.config).sourceVersion !== s.version)
      throw new RobotError("SOURCE_REVERIFICATION_REQUIRED");
  }
  const executionControls = prior
    ? settings(record(prior.config).controls)
    : effective;
  if (prior)
    await need(
      await db
        .from("jobkix_robot_sessions")
        .update({
          state: "opening",
          error_code: null,
          expires_at: new Date(
            Date.now() + Number(executionControls.sessionIdleMinutes) * 60000,
          ).toISOString(),
        })
        .eq("id", id),
    );
  else
    await need(
      await db.from("jobkix_robot_sessions").insert({
        id,
        actor: user,
        source_id: s.id,
        profile_id: body.profileId || null,
        recipe_id: body.recipeId || null,
        config: { url, controls: effective, sourceVersion: s.version },
        expires_at: new Date(
          Date.now() + Number(effective.sessionIdleMinutes) * 60000,
        ).toISOString(),
      }),
    );
  try {
    const r = await privateWorker("/v1/sessions", "POST", {
      id,
      actor: user,
      url,
      sourceId: s.id,
      profileId: body.profileId || null,
      allowedDomains: allowed,
      authenticationPostRoutes: record(s.config).authenticationPostRoutes || [],
      controls: executionControls,
    });
    const result = await r.json();
    await need(
      await db
        .from("jobkix_robot_sessions")
        .update({ state: "active", updated_at: new Date().toISOString() })
        .eq("id", id),
    );
    return result;
  } catch (error) {
    await db
      .from("jobkix_robot_sessions")
      .update({
        state: "failed",
        error_code:
          error instanceof RobotError ? error.code : "WORKER_UNAVAILABLE",
      })
      .eq("id", id);
    throw error;
  }
}
async function closeSession(user: string, id: string) {
  const db = await createServiceClient(),
    prior = (
      await need(
        await db
          .from("jobkix_robot_sessions")
          .select("state,mission_id")
          .eq("id", id)
          .eq("actor", user)
          .single(),
      )
    ).data;
  if (prior.mission_id) throw new RobotError("MISSION_SESSION_USE_CANCEL");
  if (prior.state === "closed") return { id, state: "closed" };
  try {
    await privateWorker("/v1/sessions/" + id, "DELETE", { actor: user });
  } catch (error) {
    if (!(error instanceof RobotError) || error.code !== "SESSION_UNAVAILABLE")
      throw error;
  }
  await need(
    await db
      .from("jobkix_robot_sessions")
      .update({ state: "closed", updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("actor", user),
  );
  return { id, state: "closed" };
}
export async function browserControl(id: string, body: Data) {
  const a = await actor(true);
  const session = await ownSession(a.actor.id, uuid(id));
  const sessionDb = await createServiceClient();
  await need(
    await sessionDb
      .from("jobkix_robot_sessions")
      .update({
        expires_at: new Date(
          Date.now() +
            Number(
              record(record(session.config).controls).sessionIdleMinutes || 20,
            ) *
              60000,
        ).toISOString(),
      })
      .eq("id", id)
      .eq("actor", a.actor.id),
  );
  if (body.action === "replay") {
    const definition = requireRecipe(body.definition),
      meta = metadata(definition);
    const source = (
      await need(
        await (await createServiceClient())
          .from("jobkix_supply_sources")
          .select("endpoint,config")
          .eq("id", session.source_id)
          .single(),
      )
    ).data;
    const allowed = [
      new URL(source.endpoint).hostname,
      ...((record(source.config).allowedDomains as string[]) || []),
    ];
    if (
      (meta.allowedDomains as string[]).some(
        (d) => !allowed.some((h) => d === h || d.endsWith("." + h)),
      )
    )
      throw new RobotError("SOURCE_SCOPE_INVALID");
    body = {
      ...body,
      definition,
      variables: bindVariables(definition, body.variables),
    };
  }
  return (
    await privateWorker("/v1/sessions/" + id + "/control", "POST", {
      ...body,
      actor: a.actor.id,
    })
  ).json();
}
export async function browserFrames(id: string, signal: AbortSignal) {
  const a = await actor(true);
  await ownSession(a.actor.id, uuid(id));
  return privateWorker(
    "/v1/sessions/" + id + "/frames?actor=" + encodeURIComponent(a.actor.id),
    "GET",
    undefined,
    signal,
  );
}
export async function browserState(id: string) {
  const a = await actor(true);
  await ownSession(a.actor.id, uuid(id));
  return (
    await privateWorker(
      "/v1/sessions/" + id + "?actor=" + encodeURIComponent(a.actor.id),
    )
  ).json();
}
export async function evidenceResponse(id: string) {
  await actor(true);
  const db = await createServiceClient(),
    e = (
      await need(
        await db
          .from("jobkix_robot_evidence")
          .select("*")
          .eq("id", uuid(id))
          .single(),
      )
    ).data;
  if (Date.parse(e.expires_at) < Date.now())
    throw new RobotError("EVIDENCE_EXPIRED");
  return privateWorker("/v1/evidence/" + uuid(id));
}

let taxonomyCache:{expires:number;rows:Data[]}|undefined;
let taxonomyPending:Promise<Data[]>|undefined;
async function robotTaxonomy():Promise<Data[]>{
  if(taxonomyCache&&Date.now()<taxonomyCache.expires)return taxonomyCache.rows;
  if(taxonomyPending)return taxonomyPending;
  taxonomyPending=(async()=>{
    const db=await createServiceClient();
    const r=await need(await db.from("jobkix_taxonomy").select("kind,key,source_name_en,localized_names,synonyms,status").eq("status","published"));
    const rows=(r.data||[]).map(record);
    taxonomyCache={expires:Date.now()+5000,rows};return rows;
  })().finally(()=>{taxonomyPending=undefined});
  return taxonomyPending;
}
function quality(n: ReturnType<typeof normalizeVacancy>) {
  if (!n) return 0;
  return Math.min(
    100,
    (n.title ? 25 : 0) +
      (n.company ? 20 : 0) +
      (n.city ? 10 : 0) +
      (n.description.length >= 120 ? 20 : 0) +
      (n.normalized.duties.length || n.normalized.requirements.length
        ? 10
        : 0) +
      (n.canonical_url ? 10 : 0) +
      (n.normalized.countryEvidence === "source" ? 5 : 0),
  );
}
// Existing native supervisor executes bounded commercial work independently of UI sessions.
async function processCommercialJobs():Promise<Data>{
  const db=await createServiceClient();
  // Keep legacy installations operational during staged deployment.
  const claim=await db.rpc("jobkix_commercial_job_claim_r24",{p_limit:20});
  if(claim.error){const e=record(claim.error);if(str(e.code)==="PGRST202"||str(e.code)==="42883")return {installed:false};await need(claim);}
  const items=Array.isArray(claim.data)?claim.data:[];
  if(!items.length)return {processed:0};
  const needsPreparation=items.filter(i=>["preview","reconcile"].includes(i.action));
  const taxonomy=needsPreparation.length?(await need(await db.from("jobkix_taxonomy").select("kind,key,source_name_en,localized_names,synonyms,status").eq("status","published"))).data||[]:[];
  const vacancies=needsPreparation.length?(await need(await db.from("jobkix_supply_vacancies").select("*").in("id",needsPreparation.map(i=>i.vacancy_id)))).data||[]:[];
  const sources=[...new Set(vacancies.map(v=>v.source_id))], titles=[...new Set(vacancies.map(v=>str(v.title).trim().toLowerCase()))];
  const rules=sources.length&&titles.length&&items.some(i=>i.action==="preview")?
    (await need(await db.from("jobkix_commercial_rules_r24").select("*").eq("enabled",true).in("source_id",sources).in("title_key",titles))).data||[]:[];
  let processed=0;
  // Bound concurrency, keep DB leases and receipts authoritative.
  async function processItem(i:Data){
    let patch:Data={},country:string|null=null,suggestions:Data[]=[],error:string|null=null;
    try{
      if(["preview","reconcile"].includes(str(i.action))){
        const v=vacancies.find(x=>x.id===i.vacancy_id);
        if(!v)throw new RobotError("NOT_FOUND");
        const raw=record(v.raw),old=record(v.normalized);
        const prepared=normalizeVacancy(prepareRobotSource({...raw,title:v.title,company:v.company,city:v.city,description:v.description,url:v.canonical_url},taxonomy),"");
        if(!prepared)throw new RobotError("OFFER_INVALID");
        const missing=(x:unknown)=>x===undefined||x===null||x===""||x==="unknown"||(Array.isArray(x)&&!x.length);
        for(const k of ["settingId","occupationId","workSchedule","contractType","duties","requirements","benefits","region","workLocation","originalLocale","languages","ageCohorts"]){
          const val=record(prepared.normalized)[k];if(missing(old[k])&&!missing(val))patch[k]=val;
        }
        const proof=record(record(raw._provenance).country);
        country=proof.observed===true&&proof.url===v.canonical_url?prepared.country||null:null;
        if(i.action==="preview")suggestions=rules.filter(r=>r.source_id===v.source_id&&r.title_key===str(v.title).trim().toLowerCase()&&missing(old[r.field])).map(r=>({field:r.field,value:r.value,ruleId:r.id}));
      }
    }catch(e){error=e instanceof Error?e.message:"PREPARATION_FAILED"}
    try{
      await rpc("jobkix_commercial_job_finish_r24",{p_job:i.job_id,p_vacancy:i.vacancy_id,p_token:i.claim_token,p_patch:patch,p_country:country,p_suggestions:suggestions,p_error:error});
      processed++;
    }catch(e){console.error("JOBKIX_COMMERCIAL_JOB_ITEM_DEFERRED",i.job_id,i.vacancy_id,e instanceof RobotError?e.code:"DEPENDENCY_UNAVAILABLE")}
  }
  for(let offset=0;offset<items.length;offset+=4)await Promise.all(items.slice(offset,offset+4).map(processItem));
  return {processed};
}


async function processPortfoliosR29(){
 const claimed=await rpc("jobkix_robot_portfolio_claim_r29",{p_limit:4});
 const rows:Data[]=Array.isArray(claimed)?claimed.map(record):[];
 await Promise.all(rows.map(async item=>{
   const id=uuid(item.portfolio_id),pos=Number(item.position);
   let result:Data={},ok=false;
   try{
     result=await launchLibraryR29({key:stableR28Key(id+":"+pos),strategy:item.strategy,sourceIds:item.source_id?[item.source_id]:[],urls:item.website?[item.website]:[],publicCollection:true,recurrence:item.recurrence_minutes},uuid(item.created_by));
     const outcomes=Array.isArray(result.outcomes)?result.outcomes.map(record):[];
     ok=outcomes.length>0&&outcomes.every(x=>x.status!=="blocked");
   }catch(e){result={code:e instanceof RobotError?e.code:"PORTFOLIO_LAUNCH_FAILED"}}
   try{await rpc("jobkix_robot_portfolio_finish_r29",{p_id:id,p_position:pos,p_token:uuid(item.claim_token),p_ok:ok,p_result:result})}catch{/* lease expiration recovers the item with its stable native command key */}
 }));
 return {claimed:rows.length};
}
async function activatePendingSchedulesR29(missionId:string){
 const db=await createServiceClient();
 const m=(await need(await db.from("jobkix_supply_missions").select("id,source_id,robot_recipe_id,robot_recipe_version,state").eq("id",missionId).single())).data;
 if(!["completed","partial"].includes(m.state))return;
 const pair=(await need(await db.from("jobkix_robot_pair_candidates_r18").select("lifecycle,revision").eq("source_id",m.source_id).eq("recipe_id",m.robot_recipe_id).maybeSingle())).data;
 if(pair?.lifecycle!=="production_ready"||Number(pair.revision)!==Number(m.robot_recipe_version))return;
 const pending=(await need(await db.from("jobkix_supply_events").select("data").eq("mission_id",missionId).eq("action","robot.r29.schedule_pending").limit(100))).data||[];
 for(const event of pending){
  const data=record(event.data);
  const s=(await need(await db.from("jobkix_robot_schedules").select("*").eq("id",uuid(data.scheduleId)).maybeSingle())).data;
  if(!s||s.enabled||s.version!==Number(data.version)||s.source_id!==m.source_id||s.recipe_id!==m.robot_recipe_id)continue;
  const spec=scheduleSpec(s.spec);
  await rpc("jobkix_robot_command",{p_action:"schedule.save",p_actor:s.created_by,p_key:stableR28Key("r29:enable-schedule:"+s.id+":"+s.version),p_body:{id:s.id,version:s.version,name:s.name,sourceId:s.source_id,recipeId:s.recipe_id,revision:s.revision,profileId:s.profile_id,priority:s.priority,variables:s.variables,controls:s.controls,spec,enabled:true,nextDueAt:nextDue(spec)?.toISOString()||null}});
 }
}

async function recoverAfterR29Finish(missionId:string,worker:string){
 const db=await createServiceClient();
 const m=(await need(await db.from("jobkix_supply_missions").select("id,state,source_id,created_by,robot_plan,config_snapshot").eq("id",missionId).single())).data;
 if(!["completed","partial"].includes(m.state)||record(m.config_snapshot).r28_recovery||!str(record(m.robot_plan).key).startsWith("r29."))return;
 const marker=(await need(await db.from("jobkix_supply_events").select("id").eq("mission_id",missionId).eq("action","robot.r29.auto_recovery").limit(1).maybeSingle())).data;
 if(marker)return;
 const candidates=(await need(await db.from("jobkix_supply_vacancies").select("id,version,normalized,country,company,description").eq("mission_id",missionId).in("state",["new","ready","needs_review","approved"]).order("id").limit(1000))).data||[];
 const items=candidates.filter(v=>{const n=record(v.normalized);return !str(n.applicationUrl)||!v.country||!str(v.company)||!str(n.settingId)||!str(n.occupationId)||!str(v.description)}).map(v=>({id:v.id,version:v.version}));
 let receipt:Data={selected:0,queued:0};
 if(items.length)receipt=record(await rpc("jobkix_robot_recovery_launch_r28",{p_actor:m.created_by,p_key:stableR28Key("r29:auto-recovery:"+missionId),p_filter:{},p_items:items}));
 await need(await db.from("jobkix_supply_events").insert({actor:worker,action:"robot.r29.auto_recovery",source_id:m.source_id,mission_id:missionId,data:receipt}));
}

export async function robotWorker(key: string, body: Data) {
  if (!workerAuthorized(key)) throw new RobotError("FORBIDDEN");
  const worker = str(body.worker);
  if (!/^[A-Za-z0-9_-]{4,128}$/.test(worker))
    throw new RobotError("INVALID_WORKER");
  const action = str(body.action),
    db = await createServiceClient();
  if (action === "health")
    return {
      protocol: registry.protocol,
      contractHash: hash(registry),
      time: new Date().toISOString(),
    };
  if (action === "tick") {
    let commercial:Data={};
    try{commercial=await processCommercialJobs()}catch(e){commercial={error:e instanceof RobotError?e.code:"COMMERCIAL_TICK_DEFERRED"}}
    const control = (
      await need(
        await db
          .from("jobkix_robot_control")
          .select("settings")
          .eq("id", 1)
          .single(),
      )
    ).data;
    if (record(control.settings).globalPause !== false) return { paused: true,commercial };
    try{commercial.r31=await rpc('jobkix_r31_retry_pending',{p_limit:20});}catch(e){commercial.r31={error:e instanceof RobotError?e.code:'RECOVERY_TICK_DEFERRED'};}
    try{commercial.r32Auto=await rpc('jobkix_r32_auto_enqueue',{});commercial.r32=await processRecoveryR32();}catch{commercial.r32={error:'R32_TICK_DEFERRED'};}
    let portfolios:Data={};try{portfolios=await processPortfoliosR29()}catch(e){portfolios={error:e instanceof RobotError?e.code:"PORTFOLIO_TICK_DEFERRED"}}
    const rows =
      (
        await need(
          await db
            .from("jobkix_robot_schedules")
            .select("*")
            .eq("enabled", true)
            .lte("next_due_at", new Date().toISOString())
            .order("next_due_at")
            .limit(25),
        )
      ).data || [];
    const outcomes = [];
    for (const s of rows)
      try {
        const due = nextDue(s.spec, new Date()),
          spec = scheduleSpec(s.spec),
          skip =
            spec.missedPolicy === "skip" &&
            Date.now() - Date.parse(s.next_due_at) >
              Math.max(60000, Number(spec.intervalMinutes) * 60000);
        outcomes.push(
          await rpc("jobkix_robot_schedule_dispatch", {
            p_id: s.id,
            p_due: s.next_due_at,
            p_next: due?.toISOString() || null,
            p_skip: skip,
          }),
        );
      } catch (e) {
        const code = e instanceof RobotError ? e.code : "SCHEDULE_FAILED";
        await rpc("jobkix_robot_schedule_failure", {
          p_id: s.id,
          p_due: s.next_due_at,
          p_code: code,
        });
        outcomes.push({ id: s.id, error: code });
      }
    return { outcomes,commercial,portfolios };
  }
  if (action === "reconcile") {
    if (!Array.isArray(body.sessionIds)) throw new RobotError("INVALID_INPUT");
    const present = new Set(body.sessionIds.map(uuid));
    const rows =
      (
        await need(
          await db
            .from("jobkix_robot_sessions")
            .select("id")
            .is("mission_id", null)
            .in("state", ["opening", "active", "paused"])
            .lt("created_at", new Date(Date.now() - 60000).toISOString())
            .order("created_at")
            .limit(500),
        )
      ).data || [];
    const absent = rows.filter((r) => !present.has(r.id));
    for (let start = 0; start < absent.length; start += 50)
      await need(
        await db
          .from("jobkix_robot_sessions")
          .update({
            state: "closed",
            error_code: "WORKER_SESSION_LOST",
            updated_at: new Date().toISOString(),
          })
          .in(
            "id",
            absent.slice(start, start + 50).map((r) => r.id),
          ),
      );
    return { closed: absent.length };
  }
  if (action === "claim") {
    const result = await rpc("jobkix_robot_claim", { p_worker: worker }),
      m = Array.isArray(result) ? result[0] : null;
    if (!m) return null;
    const s = (
        await need(
          await db
            .from("jobkix_supply_sources")
            .select("id,endpoint,config,country,version,approved,enabled")
            .eq("id", m.source_id)
            .single(),
        )
      ).data,
      d =
        (
          await need(
            await db.from("jobkix_robot_dictionaries").select("key,entries"),
          )
        ).data || [];
    return {
      ...m,
      source: {...s,executionCompatible:s.version===m.source_version||await rpc("jobkix_robot_source_compatible_r24",{p_source:s.id,p_version:m.source_version})===true},
      dictionaries: Object.fromEntries(d.map((r) => [r.key, r.entries])),
    };
  }
  if(action==="recover.item"){
    const raw=record(body.record);
    let data:Data={},error=str(body.error).slice(0,150)||null;
    if(!error){
      const taxonomy=await robotTaxonomy();
      const normalized=normalizeVacancy(prepareRobotSource(raw,taxonomy),"");
      if(!normalized)error="OFFER_INVALID";
      else data={...normalized,raw,country:normalized.country||null};
    }
    return rpc("jobkix_robot_recovery_item_r28",{p_worker:worker,p_mission:uuid(body.missionId),p_fence:Number(body.fence),p_target:uuid(body.targetId),p_data:data,p_error:error});
  }
  if (action === "batch") {
    if (!Array.isArray(body.items) || body.items.length > 40)
      throw new RobotError("BATCH_INVALID");
    const m = (
      await need(
        await db
          .from("jobkix_supply_missions")
          .select("source_id")
          .eq("id", uuid(body.missionId))
          .single(),
      )
    ).data;
    const taxonomy = await robotTaxonomy();
    const items: Data[] = [];
    let rejected = 0;
    for (const raw of body.items) {
      const input = prepareRobotSource(record(raw),taxonomy);
      const n = normalizeVacancy(input, "");
      if (!n) {
        rejected++;
        continue;
      }
      const proof = record(record(raw)._provenance),
        country = record(proof.country);
      if (country.observed !== true || country.url !== n.canonical_url)
        n.normalized.countryEvidence = "source_default";
      items.push({
        ...n,
        raw: record(raw),
        country: n.country || null,
        fingerprint: createHash("sha256")
          .update(
            sourceIdentityKey(m.source_id, n.external_ref, n.canonical_url),
          )
          .digest("hex"),
        quality_score: quality(n),
      });
    }
    body = { ...body, items, rejected };
  }
  if (
    ![
      "heartbeat",
      "checkpoint",
      "batch",
      "finish",
      "evidence",
      "session.started",
    ].includes(action)
  )
    throw new RobotError("ACTION_UNSUPPORTED");
  const result=await rpc("jobkix_robot_worker_r28",{p_action:action,p_body:body,p_worker:worker});
  if(action==="finish"&&["completed","partial"].includes(str(body.state))){
    try{await activatePendingSchedulesR29(uuid(body.missionId))}catch(e){await db.from("jobkix_supply_events").insert({actor:worker,action:"robot.r29.schedule_deferred",mission_id:body.missionId,data:{code:e instanceof RobotError?e.code:"SCHEDULE_DEFERRED"}})}
    try{await recoverAfterR29Finish(uuid(body.missionId),worker)}catch(e){
      // A recovery exception must never undo an acknowledged collection finish.
      const code=e instanceof RobotError?e.code:"RECOVERY_DEFERRED";
      await db.from("jobkix_supply_events").insert({actor:worker,action:"robot.r29.auto_recovery_deferred",mission_id:body.missionId,data:{code}});
    }
  }
  return result;
}
export function robotFailure(error: unknown) {
  const candidate = record(error);
  const e =
    error instanceof RobotError
      ? error
      : new RobotError(
          [
            "INVALID_INPUT",
            "NOT_FOUND",
            "VERSION_CONFLICT",
            "IDEMPOTENCY_CONFLICT",
            "FORBIDDEN",
            "AUTHENTICATION_REQUIRED",
            "EMAIL_UNCONFIRMED",
            "ACCOUNT_RESTRICTED",
            "UNAUTHORIZED",
          ].includes(str(candidate.code))
            ? str(candidate.code)
            : "DEPENDENCY_UNAVAILABLE",
        );
  const code = e.code,
    status = ["AUTHENTICATION_REQUIRED", "UNAUTHORIZED"].includes(code)
      ? 401
      : code === "NOT_FOUND"
        ? 404
        : ["FORBIDDEN", "EMAIL_UNCONFIRMED", "ACCOUNT_RESTRICTED"].includes(
              code,
            )
          ? 403
          : ["VERSION_CONFLICT", "IDEMPOTENCY_CONFLICT", "LEASE_LOST"].includes(
                code,
              )
            ? 409
            : [
                  "DEPENDENCY_UNAVAILABLE",
                  "WORKER_NOT_CONFIGURED",
                  "WORKER_UNAVAILABLE",
                ].includes(code)
              ? 503
              : 422;
  return Response.json(
    {
      ok: false,
      error: {
        code,
        message: e.message,
        issues: e.issues,
        requestId: randomUUID(),
      },
    },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
