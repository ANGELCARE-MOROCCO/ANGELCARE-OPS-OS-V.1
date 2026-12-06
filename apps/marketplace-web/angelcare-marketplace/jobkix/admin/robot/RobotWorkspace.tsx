"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Workflow,
  BookOpen,
  Globe2,
  CalendarClock,
  Layers3,
  ListChecks,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  BookA,
  History,
  Plus,
  Play,
  Upload,
  RefreshCw,
  Search,
  Pause,
  ArrowRight,
  Save,
  Columns3,
  PanelTop,
  Eye,
  Download,
  RotateCcw,
  CheckCircle2,
  Database,
  Rss,
  FileSpreadsheet,
} from "lucide-react";
import { record, canonical, type Data } from "../../supply/robot/contracts";
import { read, readCatalogue, command, text, number, copy, entries } from "./api";
import { Modal, Notice, Field, Status, Busy, Empty, css } from "./shared";
import { StrategicSupply } from "../StrategicSupply";
import type { SupplySection } from "../../supply/contracts";
import type { Locale } from "../../contracts";
import { RecipeStudio } from "./RecipeStudio";
import { RecipeImport } from "./RecipeImport";
import { SourceForm } from "./SourceForm";
import { ControlsPanel } from "./ControlsPanel";
import { MissionPlanner, ProfileForm, DictionaryForm } from "./OperationForms";
import { MissionInspector, OfferReview } from "./ReviewAndRuns";
import { RobotResultsR3 } from "./RobotResultsR3";
import { CommercialReconciliationR24 } from "./CommercialReconciliationR24";
import {IntelligentLauncherR29} from "./IntelligentLauncherR29";
import {PortfolioMonitorR29} from "./PortfolioMonitorR29";

const root = "/angelcare-marketplace/admin/jobkix/strategic-supply";
const intakeSections: Partial<Record<string, SupplySection>> = {
  integrations: "sources",
  "api-missions": "missions",
  "api-schedules": "schedules",
  feeds: "feeds",
  imports: "imports",
  countries: "countries",
  "api-inventory": "bucket",
  "api-publications": "publications",
  "api-audit": "audit",
};
const intakeTabs = [
  { key: "integrations", en: "API & connectors", fr: "API et connecteurs", ar: "واجهات API والموصلات", icon: Database },
  { key: "api-missions", en: "Connector missions", fr: "Missions connecteurs", ar: "مهام الموصلات", icon: Workflow },
  { key: "api-schedules", en: "Scheduled imports", fr: "Imports planifiés", ar: "الاستيراد المجدول", icon: CalendarClock },
  { key: "feeds", en: "RSS feeds", fr: "Flux RSS", ar: "تغذيات RSS", icon: Rss },
  { key: "imports", en: "CSV imports", fr: "Imports CSV", ar: "استيراد CSV", icon: FileSpreadsheet },
  { key: "countries", en: "Countries", fr: "Pays", ar: "البلدان", icon: Globe2 },
  { key: "api-inventory", en: "All collected vacancies", fr: "Toutes les offres collectées", ar: "كل الوظائف المجمّعة", icon: Layers3 },
  { key: "api-publications", en: "Publication history", fr: "Historique de publication", ar: "سجل النشر", icon: ShieldCheck },
  { key: "api-audit", en: "Connector audit", fr: "Journal connecteurs", ar: "سجل الموصلات", icon: History },
];
const validView = (value: string | null | undefined) =>
  value && (tabs.some(tab => tab.key === value) || Object.hasOwn(intakeSections, value)) ? value : "overview";
const tabs = [
  {
    key: "overview",
    en: "Command centre",
    fr: "Centre de contrôle",
    ar: "مركز التحكم",
    icon: Activity,
  },
  {
    key: "missions",
    en: "Missions",
    fr: "Missions",
    ar: "المهام",
    icon: Workflow,
  },
  {
    key: "recipes",
    en: "Recipes",
    fr: "Recettes",
    ar: "الوصفات",
    icon: BookOpen,
  },
  { key: "sources", en: "Sources", fr: "Sources", ar: "المصادر", icon: Globe2 },
  {
    key: "schedules",
    en: "Schedules",
    fr: "Planifications",
    ar: "الجداول",
    icon: CalendarClock,
  },
  {
    key: "collection",
    en: "Collection",
    fr: "Collecte",
    ar: "الجمع",
    icon: Layers3,
  },
  {
    key: "review",
    en: "Publication desk",
    fr: "Bureau de publication",
    ar: "مكتب النشر",
    icon: ListChecks,
  },
  {
    key: "publications",
    en: "Publications",
    fr: "Publications",
    ar: "المنشورات",
    icon: ShieldCheck,
  },
  {
    key: "controls",
    en: "Controls",
    fr: "Réglages",
    ar: "الإعدادات",
    icon: SlidersHorizontal,
  },
  {
    key: "profiles",
    en: "Profiles",
    fr: "Profils",
    ar: "الملفات",
    icon: UserRound,
  },
  {
    key: "dictionaries",
    en: "Dictionaries",
    fr: "Dictionnaires",
    ar: "القواميس",
    icon: BookA,
  },
  { key: "audit", en: "Audit", fr: "Historique", ar: "السجل", icon: History },
];
type Dialog = { kind: string; record?: Data; id?: string };
const idOf = (r: Data) => text(r.id || r.vacancy_id || r.key);
function labelOf(r: Data) {
  return text(
    r.name ||
      r.title ||
      record(r.payload).title ||
      record(r.snapshot).title ||
      r.action ||
      r.key ||
      r.id,
  );
}
export function RobotWorkspace({
  locale = "fr",
  operatorId,
  canEdit,
  initialView = "overview",
  initialId,
}: {
  locale?: Locale;
  operatorId: string;
  canEdit: boolean;
  initialView?: string;
  initialId?: string;
}) {
  const [view, setView] = useState(
      validView(initialView),
    ),
    [reviewPane, setReviewPane] = useState("offers"),
    [query, setQuery] = useState(""),
    [state, setState] = useState(""),
    [page, setPage] = useState(1),
    [data, setData] = useState<Data>({}),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(""),
    [error, setError] = useState<unknown>(),
    [notice, setNotice] = useState(""),
    [refresh, setRefresh] = useState(0),
    [dialog, setDialog] = useState<Dialog | null>(
      initialId ? { kind: "recipe", id: initialId } : null,
    ),
    [recipes, setRecipes] = useState<Data[]>([]),
    [sources, setSources] = useState<Data[]>([]),
    [selected, setSelected] = useState<string[]>([]),
    [bulk, setBulk] = useState<Data[]>([]),
    [controls, setControls] = useState<Data>({}),
    [controlVersion, setControlVersion] = useState(0),
    [savedControls, setSavedControls] = useState(""),
    [worker, setWorker] = useState<Data | null>(null),
    [density, setDensity] = useState("compact"),
    [showColumns, setShowColumns] = useState(false),
    [columns, setColumns] = useState(["name", "status", "details", "updated"]),
    [sort, setSort] = useState("default");
  const intakeSection = intakeSections[view];
  const [resultMission,setResultMission] = useState<string | undefined>();
  const requestId = useRef(0),
    current = useRef({ view, page, query, state, reviewPane });
  current.current = { view, page, query, state, reviewPane };
  const controlsDirty = canonical(controls) !== savedControls;
  useEffect(() => {
    try {
      const p = JSON.parse(
        localStorage.getItem("jobkix.robot.layout." + operatorId) || "{}",
      );
      if (p.density) setDensity(p.density);
      if (Array.isArray(p.columns) && p.columns.length) setColumns(p.columns);
    } catch {}
  }, [operatorId]);
  useEffect(() => {
    try {
      localStorage.setItem(
        "jobkix.robot.layout." + operatorId,
        JSON.stringify({ density, columns }),
      );
    } catch {}
  }, [density, columns, operatorId]);
  const catalogue = useCallback(async () => {
    try {
      const [r, s] = await Promise.all([readCatalogue("recipes"), readCatalogue("sources")]);
      setRecipes(entries(r.rows));
      setSources(entries(s.rows));
    } catch {}
  }, []);
  useEffect(() => {
    void catalogue();
  }, [catalogue]);
  function apiView() {
    return view === "review"
      ? reviewPane === "changes"
        ? "proposals"
        : reviewPane === "duplicates"
          ? "duplicates"
          : "collection"
      : view;
  }
  const fetchData = useCallback(
    async (silent = false, signal?: AbortSignal) => {
      const generation = ++requestId.current;
      if (!silent) setLoading(true);
      try {
        const c = current.current,
          v =
            c.view === "review"
              ? c.reviewPane === "changes"
                ? "proposals"
                : c.reviewPane === "duplicates"
                  ? "duplicates"
                  : "collection"
              : c.view,
          r = await read(
            v,
            {
              page: c.page,
              q: c.query,
              state:
                c.state ||
                (c.view === "review" && c.reviewPane === "offers"
                  ? "pending_review"
                  : c.view === "review" && c.reviewPane === "changes"
                    ? "needs_review"
                    : undefined),
              sort: sort === "default" ? undefined : sort,
            },
            signal,
          );
        if (generation !== requestId.current || signal?.aborted) return;
        setData(r);
        if (!silent) setError(undefined);
        if (c.view === "controls") {
          setControls(record(r.settings));
          setSavedControls(canonical(r.settings));
          setControlVersion(Number(r.version));
        }
      } catch (e) {
        if (generation === requestId.current && !signal?.aborted) setError(e);
      } finally {
        if (generation === requestId.current && !signal?.aborted)
          setLoading(false);
      }
    },
    [sort],
  );
  useEffect(() => {
    if (intakeSection) return;
    const c = new AbortController(),
      timer = setTimeout(
        () => void fetchData(false, c.signal),
        query ? 250 : 0,
      );
    return () => {
      c.abort();
      clearTimeout(timer);
    };
  }, [view, page, query, state, reviewPane, refresh, fetchData, intakeSection]);
  useEffect(() => {
    if (!["overview", "missions"].includes(view) || dialog) return;
    let pending = false;
    const timer = setInterval(() => {
      if (pending) return;
      pending = true;
      void fetchData(true).finally(() => {
        pending = false;
      });
    }, 6000);
    return () => clearInterval(timer);
  }, [view, dialog, fetchData]);
  useEffect(() => {
    const pop = () => {
      const u = new URL(window.location.href),
        v = u.searchParams.get("view") || "overview";
      setView(tabs.some((t) => t.key === v) ? v : "overview");
      setDialog(
        u.searchParams.get("recipe")
          ? { kind: "recipe", id: u.searchParams.get("recipe") || undefined }
          : null,
      );
      setSelected([]);
      setPage(1);
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    const syncLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const recipe = params.get("recipe");
      resetView(validView(params.get("view")));
      setDialog(recipe ? { kind: "recipe", id: recipe } : null);
    };
    window.addEventListener("popstate", syncLocation);
    return () => window.removeEventListener("popstate", syncLocation);
  }, []);

  function navigate(next: string) {
    if (busy) return;
    if (
      view === "controls" &&
      controlsDirty &&
      !window.confirm(
        copy(
          locale,
          "Discard unsaved control changes?",
          "Ignorer les réglages non enregistrés ?",
          "تجاهل تغييرات الإعدادات غير المحفوظة؟",
        ),
      )
    )
      return;
    resetView(next);
    const u = new URL(window.location.href);
    u.searchParams.set("view", next);
    u.searchParams.delete("recipe");
    window.history.pushState({}, "", u);
  }
  function resetView(next: string) {
    setView(next);
    setReviewPane("offers");
    setResultMission(undefined);
    setQuery("");
    setState("");
    setPage(1);
    setSelected([]);
    setError(undefined);
    setNotice("");
    setBulk([]);
  }
  function openMissionResults(id: string) {
    closeDialog();
    navigate("collection");
    setResultMission(id);
  }
  function openRecipe(id?: string) {
    setDialog({ kind: "recipe", id });
    const u = new URL(window.location.href);
    u.searchParams.set("view", "recipes");
    if (id) u.searchParams.set("recipe", id);
    else u.searchParams.delete("recipe");
    window.history.pushState({}, "", u);
  }
  function closeDialog() {
    setDialog(null);
    const u = new URL(window.location.href);
    u.searchParams.delete("recipe");
    window.history.replaceState({}, "", u);
  }
  function changed() {
    setRefresh((x) => x + 1);
    void catalogue();
  }
  async function act(body: Data) {
    setBusy(text(body.action));
    setError(undefined);
    try {
      const r = await command(body);
      setNotice(
        copy(
          locale,
          "Operation saved.",
          "Opération enregistrée.",
          "تم حفظ العملية.",
        ),
      );
      changed();
      return r;
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  async function saveControls() {
    setBusy("controls.save");
    setError(undefined);
    try {
      const r = await command({
        action: "controls.save",
        version: controlVersion,
        settings: controls,
      });
      setControlVersion(Number(r.version));
      setSavedControls(canonical(controls));
      setNotice(
        copy(
          locale,
          "Execution settings saved. Pool pause and capacity apply immediately; future missions inherit other changes.",
          "Réglages enregistrés. La pause et la capacité sont immédiates ; les futures missions héritent des autres changements.",
          "حُفظت إعدادات التنفيذ. يُطبّق الإيقاف والسعة فوراً؛ وترث المهام الجديدة بقية التغييرات.",
        ),
      );
      changed();
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  async function inspectWorker() {
    setBusy("worker");
    setError(undefined);
    try {
      setWorker(await read("worker"));
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  const rows = entries(data.rows),
    count = Number(data.count || 0),
    pages = Math.max(1, Math.ceil(count / Number(data.size || 50))),
    title = tabs.find((t) => t.key === view)!,
    counts = record(data.counts),
    recent = entries(data.recent);
  function startAllEnabled() {
    const targets = (view === "sources" ? sources : recipes).filter(r =>
      view === "sources" ? r.kind==="browser" && r.approved===true && r.enabled===true && !r.archived_at
        : !r.archived && Number(r.r18_pair_count)===1 && !["source_disabled","binding_scope_changed"].includes(text(record(r.r18_pair).lifecycle)));
    if (!targets.length) {
      setNotice(copy(locale,"No enabled matching pairs. Check the catalogue and its scope.","Aucune paire active correspondante. Vérifiez le catalogue et son périmètre.","لا توجد أزواج مطابقة مفعلة."));
      return;
    }
    if(window.confirm(copy(locale,"Start all "+targets.length+" enabled pairs? Existing missions are preserved.","Démarrer les "+targets.length+" paires autorisées ? Les missions existantes sont conservées.","بدء "+targets.length+" زوجًا مفعلاً؟ تبقى المهام الحالية محفوظة.")))
      void startPairs(targets);
  }
  async function startPairs(targets: Data[]) {
    if (!canEdit || !targets.length || busy) return;
    setBusy("r18-start"); setBulk([]); setError(undefined);
    const outcomes: Data[] = [];
    const action = view === "sources" ? "source.batch_start" : "recipe.batch_start";
    try {
      for (let i=0;i<targets.length;i+=4) {
        const group=targets.slice(i,i+4);
        try {
          const result=await command({action,ids:group.map(idOf)});
          for (const item of entries(result.outcomes)) {
            outcomes.push({...item,name:item.name || labelOf(group.find(r=>idOf(r)===text(item.id)) || {})});
          }
        } catch(e) {
          group.forEach(r=>outcomes.push({id:idOf(r),name:labelOf(r),status:"blocked",code:e instanceof Error?e.message:"COMMAND_FAILED"}));
        }
        setBulk([...outcomes]);
      }
      setSelected([]); changed();
    } finally { setBusy(""); }
  }
  async function bulkAction(action: string) {
    const targets = rows.filter((r) => selected.includes(idOf(r)));
    if (!targets.length) return;
    setBusy("bulk");
    setBulk([]);
    setError(undefined);
    const outcomes: Data[] = [];
    for (let start = 0; start < targets.length; start += 4) {
      const group = targets.slice(start, start + 4);
      const result = await Promise.allSettled(
        group.map((r) =>
          command(
            action === "approve_publish"
              ? { action, id: r.id, version: r.version }
              : action.startsWith("source.") ? {action:"source.lifecycle",id:r.id,version:r.version,operation:action.split(".")[1]}
              : { action, id: r.id, version: action.startsWith("recipe.") ? r.version : r.robot_version },
          ),
        ),
      );
      result.forEach((r, i) =>
        outcomes.push({
          id: idOf(group[i]),
          name: labelOf(group[i]),
          status: r.status === "fulfilled" ? "saved" : "failed",
          code:
            r.status === "rejected"
              ? r.reason?.code || r.reason?.message
              : undefined,
        }),
      );
      setBulk([...outcomes]);
    }
    setBusy("");
    setSelected([]);
    changed();
  }
  function rowActions(r: Data) {
    if (view === "recipes")
      return (
        <>
          <button className={css.mini} onClick={() => openRecipe(idOf(r))}>
            {copy(locale, "Open studio", "Ouvrir le studio", "فتح الاستوديو")}
          </button>
          {canEdit ? (
            <button
              className={css.mini}
              onClick={() => setDialog({ kind: "mission", id: idOf(r) })}
            >
              <Play size={11} />
              {copy(locale, "Advanced settings", "Réglages avancés", "إعدادات متقدمة")}
            </button>
          ) : null}
          {canEdit && !r.archived && <button className={css.primary} disabled={!!busy||Number(r.r18_pair_count)!==1||["source_disabled","binding_scope_changed"].includes(text(record(r.r18_pair).lifecycle))} onClick={()=>void startPairs([r])}>
            <Play size={11}/>{copy(locale,"Start","Démarrer","بدء")}
          </button>}
          {canEdit && <button className={css.mini} disabled={!!busy} onClick={()=>{if(r.archived || window.confirm(copy(locale,"Archive this recipe? Existing mission history is retained.","Archiver cette recette ? L'historique est conservé.","أرشفة الوصفة؟ سيبقى السجل.")))void act({action:r.archived?"recipe.restore":"recipe.archive",id:r.id,version:r.version})}}>
            {r.archived?copy(locale,"Restore","Restaurer","استعادة"):copy(locale,"Archive","Archiver","أرشفة")}
          </button>}
        </>
      );
    if (view === "missions")
      return (
        <>
          <button
            className={css.mini}
            onClick={() => setDialog({ kind: "missionInspector", id: idOf(r) })}
          >
            {copy(locale, "Inspect", "Inspecter", "فحص")}
          </button>
          <button className={css.mini} onClick={()=>openMissionResults(idOf(r))}>
            {copy(locale,"Results","Résultats","النتائج")} · {number(r.accepted)}
          </button>
          {canEdit && ["running", "queued"].includes(text(r.state)) ? (
            <button
              className={css.iconButton}
              disabled={!!busy}
              title="Pause"
              onClick={() =>
                void act({
                  action: "mission.pause",
                  id: r.id,
                  version: r.robot_version,
                })
              }
            >
              <Pause size={12} />
            </button>
          ) : null}
          {canEdit &&
          [
            "paused",
            "partial",
            "blocked",
            "intervention_required",
            "failed",
          ].includes(text(r.state)) ? (
            <button
              className={css.iconButton}
              disabled={!!busy}
              title="Resume"
              onClick={() =>
                void act({
                  action:
                    r.state === "failed" ? "mission.retry" : "mission.resume",
                  id: r.id,
                  version: r.robot_version,
                })
              }
            >
              <Play size={12} />
            </button>
          ) : null}
        </>
      );
    if (view === "sources")
      return (
        <>
          {r.kind === "browser" ? (
            <button
              className={css.mini}
              disabled={!canEdit}
              onClick={() => setDialog({ kind: "source", record: r })}
            >
              {copy(locale, "Configure", "Configurer", "إعداد")}
            </button>
          ) : (
            <Link
              className={css.mini}
              href={root + "?view=integrations"}
            >
              {copy(
                locale,
                "API & connector settings",
                "Réglages de la source existante",
                "إعدادات المصدر الحالي",
              )}
            </Link>
          )}
          {canEdit && r.kind==="browser" && !r.archived_at && <button className={css.primary} disabled={!!busy} onClick={()=>void startPairs([r])}>
            <Play size={11}/>{copy(locale,"Start","Démarrer","بدء")}
          </button>}
          {canEdit && r.kind==="browser" && <>
            {!r.archived_at && <button className={css.mini} disabled={!!busy || (!r.enabled&&!r.approved)} onClick={()=>void act({action:"source.lifecycle",id:r.id,version:r.version,operation:r.enabled?"disable":"enable"})}>
              {r.enabled?copy(locale,"Disable","Désactiver","تعطيل"):copy(locale,"Enable","Activer","تفعيل")}
            </button>}
            <button className={css.mini} disabled={!!busy} onClick={()=>{if(r.archived_at || window.confirm(copy(locale,"Archive this source and disable collection?","Archiver cette source et désactiver la collecte ?","أرشفة المصدر وإيقاف الجمع؟")))void act({action:"source.lifecycle",id:r.id,version:r.version,operation:r.archived_at?"restore":"archive"})}}>
              {r.archived_at?copy(locale,"Restore","Restaurer","استعادة"):copy(locale,"Archive","Archiver","أرشفة")}
            </button>
          </>}
        </>
      );
    if (view === "schedules")
      return (
        <button
          className={css.mini}
          disabled={!canEdit}
          onClick={() => setDialog({ kind: "schedule", record: r })}
        >
          {copy(locale, "Configure", "Configurer", "إعداد")}
        </button>
      );
    if (view === "profiles")
      return (
        <button
          className={css.mini}
          disabled={!canEdit}
          onClick={() => setDialog({ kind: "profile", record: r })}
        >
          {copy(locale, "Configure", "Configurer", "إعداد")}
        </button>
      );
    if (view === "dictionaries")
      return (
        <button
          className={css.mini}
          disabled={!canEdit}
          onClick={() => setDialog({ kind: "dictionary", record: r })}
        >
          {copy(
            locale,
            "Edit mappings",
            "Modifier les correspondances",
            "تعديل الربط",
          )}
        </button>
      );
    if (view === "review" && reviewPane === "duplicates")
      return (
        <>
          <button
            className={css.mini}
            onClick={() => setDialog({ kind: "offer", id: text(r.left_id) })}
          >
            {copy(locale, "Left offer", "Offre gauche", "الوظيفة الأولى")}
          </button>
          <button
            className={css.mini}
            onClick={() => setDialog({ kind: "offer", id: text(r.right_id) })}
          >
            {copy(locale, "Right offer", "Offre droite", "الوظيفة الثانية")}
          </button>
          {canEdit && r.state === "pending" ? (
            <>
              <button
                className={css.mini}
                disabled={!!busy}
                onClick={() =>
                  void act({
                    action: "duplicate.resolve",
                    id: r.id,
                    version: r.version,
                    state: "linked",
                  })
                }
              >
                {copy(
                  locale,
                  "Link duplicate",
                  "Lier le doublon",
                  "ربط التكرار",
                )}
              </button>
              <button
                className={css.mini}
                disabled={!!busy}
                onClick={() =>
                  void act({
                    action: "duplicate.resolve",
                    id: r.id,
                    version: r.version,
                    state: "dismissed",
                  })
                }
              >
                {copy(
                  locale,
                  "Distinct offers",
                  "Offres distinctes",
                  "وظيفتان مختلفتان",
                )}
              </button>
            </>
          ) : null}
        </>
      );
    if (["collection", "review", "publications"].includes(view))
      return (
        <button
          className={css.mini}
          onClick={() =>
            setDialog({ kind: "offer", id: text(r.vacancy_id || r.id) })
          }
        >
          {copy(locale, "Open dossier", "Ouvrir le dossier", "فتح الملف")}
          <ArrowRight size={11} />
        </button>
      );
    return (
      <button
        className={css.mini}
        onClick={() => setDialog({ kind: "record", record: r })}
      >
        {copy(locale, "Inspect", "Inspecter", "فحص")}
      </button>
    );
  }
  const canSelect =
    canEdit &&
    (["missions","recipes","sources"].includes(view) || (view === "review" && reviewPane === "offers"));
  return (
    <div
      className={css.shell}
      dir={locale === "ar" ? "rtl" : "ltr"}
      data-jobkix-publication-r30
    >
      <header className={css.header}>
        <div className={css.brand}>
          <span className={css.brandIcon}>
            <Workflow size={22} />
          </span>
          <div>
            <span className={css.eyebrow}>JOBKIX</span>
            <h1>
              {copy(
                locale,
                "Supply & Publication",
                "Collecte et publication",
                "تجميع الوظائف ونشرها",
              )}
            </h1>
          </div>
        </div>
        <div className={css.headerActions}>
          <button
            className={css.secondary}
            onClick={() => void inspectWorker()}
            disabled={!!busy || !canEdit}
          >
            <Activity size={14} />
            {copy(locale, "Worker status", "État du worker", "حالة العامل")}
          </button>
          <button
            className={css.secondary}
            disabled={!canEdit}
            onClick={() => setDialog({ kind: "import" })}
          >
            <Upload size={14} />
            {copy(
              locale,
              "Import recipe",
              "Importer une recette",
              "استيراد وصفة",
            )}
          </button>
          <button
            className={css.primary}
            disabled={!canEdit}
            onClick={() => setDialog({ kind: "intelligent" })}
          >
            <Plus size={14} />
            {copy(
              locale,
              "New mission",
              "Nouvelle mission",
              "مهمة جديدة",
            )}
          </button>
        </div>
      </header>
      <nav
        className={css.nav}
        aria-label={copy(
          locale,
          "Supply & publication",
          "Collecte et publication",
          "تجميع الوظائف ونشرها",
        )}
      >
        {tabs.map((t) => (
          <a
            key={t.key}
            href={root + "?view=" + t.key}
            aria-current={view === t.key ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              navigate(t.key);
            }}
          >
            <t.icon size={14} />
            {copy(locale, t.en, t.fr, t.ar)}
          </a>
        ))}
      </nav>
      <nav className={css.nav} aria-label={copy(locale, "Connectors and imports", "Connecteurs et imports", "الموصلات والاستيراد")}>
        {intakeTabs.map(tab => (
          <a key={tab.key} href={root + "?view=" + tab.key}
            aria-current={view === tab.key ? "page" : undefined}
            onClick={event => { event.preventDefault(); navigate(tab.key); }}>
            <tab.icon size={14} />
            {copy(locale, tab.en, tab.fr, tab.ar)}
          </a>
        ))}
      </nav>
      <div className={css.main}>
        <Notice error={error} success={notice} />
        {worker ? (
          <div className={css.noticeLine}>
            <Status value={worker.ok === true ? "active" : "blocked"} />
            <span>
              {worker.ok === true
                ? copy(locale, "Worker ready", "Worker prêt", "العامل جاهز")
                : text(worker.code)}
            </span>
            {worker.lastContact ? <bdi>{text(worker.lastContact)}</bdi> : null}
            <button
              className={css.iconButton}
              style={{ marginInlineStart: "auto" }}
              aria-label="Dismiss status"
              onClick={() => setWorker(null)}
            >
              ×
            </button>
          </div>
        ) : null}
        {!canEdit ? (
          <div className={css.noticeLine}>
            <Eye size={14} />
            {copy(
              locale,
              "Read-only access. Mission and publication commands require editorial authority.",
              "Accès en lecture seule. Les commandes de mission et publication exigent les droits éditoriaux.",
              "وصول للقراءة فقط. تتطلب أوامر المهام والنشر صلاحية التحرير.",
            )}
          </div>
        ) : null}
        {["overview","missions"].includes(view)&&<PortfolioMonitorR29 locale={locale} canEdit={canEdit} onMission={id=>setDialog({kind:"missionInspector",id})}/>}
        {intakeSection ? (
          <StrategicSupply key={intakeSection} section={intakeSection} locale={locale} canEdit={canEdit} embedded />
        ) : view === "overview" ? (
          <>
            {loading && !data.counts ? (
              <div className={css.skeleton}>
                <Busy />
              </div>
            ) : (
              <>
                <div className={css.metrics}>
                  {[
                    ["recipes", "Recipes", "Recettes", "الوصفات"],
                    [
                      "queued",
                      "Queued missions",
                      "Missions en file",
                      "المهام المنتظرة",
                    ],
                    ["running", "Running", "En cours", "قيد التشغيل"],
                    [
                      "review",
                      "Awaiting review",
                      "À réviser",
                      "بانتظار المراجعة",
                    ],
                    [
                      "publications",
                      "Published offers",
                      "Offres publiées",
                      "الوظائف المنشورة",
                    ],
                    [
                      "blocked",
                      "Blocked missions",
                      "Missions bloquées",
                      "المهام المحجوبة",
                    ],
                  ].map(([k, en, fr, ar]) => (
                    <div className={css.metric} key={k}>
                      <span>{copy(locale, en, fr, ar)}</span>
                      <strong>
                        <bdi>{number(counts[k])}</bdi>
                      </strong>
                      <small>
                        {copy(
                          locale,
                          "Supply-wide",
                          "Ensemble de la collecte",
                          "إجمالي الجمع",
                        )}
                      </small>
                    </div>
                  ))}
                </div>
                <div className={css.overview}>
                  <section className={css.panel}>
                    <header className={css.panelHead}>
                      <h3>
                        {copy(
                          locale,
                          "Live operations",
                          "Opérations en direct",
                          "العمليات المباشرة",
                        )}
                      </h3>
                      <button
                        className={css.mini}
                        onClick={() => navigate("missions")}
                      >
                        {copy(
                          locale,
                          "All missions",
                          "Toutes les missions",
                          "كل المهام",
                        )}
                        <ArrowRight size={11} />
                      </button>
                    </header>
                    {recent.length ? (
                      <div
                        className={css.table}
                        style={{ border: 0, borderRadius: 0 }}
                      >
                        <table>
                          <thead>
                            <tr>
                              <th>Mission</th>
                              <th>
                                {copy(
                                  locale,
                                  "Current action",
                                  "Action courante",
                                  "الإجراء الجاري",
                                )}
                              </th>
                              <th>
                                {copy(
                                  locale,
                                  "Collected",
                                  "Collectées",
                                  "المجموعة",
                                )}
                              </th>
                              <th>Status</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {recent.map((r) => (
                              <tr key={idOf(r)}>
                                <td>
                                  <strong>
                                    <bdi>{idOf(r).slice(0, 8)}</bdi>
                                  </strong>
                                  <small>{text(r.updated_at)}</small>
                                </td>
                                <td>
                                  {text(
                                    record(r.robot_progress).label ||
                                      record(r.robot_progress).step,
                                  ) || "—"}
                                </td>
                                <td>
                                  <button className={css.mini} onClick={()=>openMissionResults(idOf(r))}><bdi>{number(r.accepted)}</bdi><ArrowRight size={12}/></button>
                                </td>
                                <td>
                                  <Status value={r.state} />
                                </td>
                                <td>
                                  <button
                                    className={css.mini}
                                    onClick={() =>
                                      setDialog({
                                        kind: "missionInspector",
                                        id: idOf(r),
                                      })
                                    }
                                  >
                                    {copy(
                                      locale,
                                      "Inspect",
                                      "Inspecter",
                                      "فحص",
                                    )}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <Empty locale={locale} />
                    )}
                  </section>
                  <aside className={css.setupSteps}>
                    <div className={css.callout}>
                      <ShieldCheck size={21} />
                      <h3>
                        {copy(
                          locale,
                          "Your publication authority",
                          "Votre maîtrise de publication",
                          "صلاحيتك في النشر",
                        )}
                      </h3>
                      <p>
                        {copy(
                          locale,
                          "Robots collect and prepare. Only a human-approved revision goes live.",
                          "Les robots collectent et préparent. Seule une révision approuvée par un humain devient publique.",
                          "تجمع الروبوتات وتجهّز المحتوى. لا تُنشر إلا نسخة وافق عليها إنسان.",
                        )}
                      </p>
                      <button
                        className={css.secondary}
                        onClick={() => navigate("review")}
                      >
                        {copy(
                          locale,
                          "Open review queue",
                          "Ouvrir la file de révision",
                          "فتح قائمة المراجعة",
                        )}
                        <ArrowRight size={12} />
                      </button>
                    </div>
                    <div className={css.inlineCard}>
                      {[
                        [
                          1,
                          "Approve source scope",
                          "Autoriser le périmètre",
                          "اعتماد نطاق المصدر",
                        ],
                        [
                          2,
                          "Save, teach or import a recipe",
                          "Enregistrer, enseigner ou importer",
                          "حفظ وصفة أو تعليمها أو استيرادها",
                        ],
                        [
                          3,
                          "Verify then assign missions",
                          "Vérifier puis affecter les missions",
                          "التحقق ثم تعيين المهام",
                        ],
                      ].map(([n, en, fr, ar]) => (
                        <div
                          className={css.setupStep}
                          key={n}
                          style={{ marginBottom: 13 }}
                        >
                          <b>{n}</b>
                          <strong>
                            {copy(locale, String(en), String(fr), String(ar))}
                          </strong>
                        </div>
                      ))}
                    </div>
                    {record(data.control).settings &&
                    record(record(data.control).settings).globalPause ===
                      true ? (
                      <div className={css.callout}>
                        <Pause size={16} />
                        <h3>
                          {copy(
                            locale,
                            "Pool paused",
                            "Pool en pause",
                            "مجموعة العمال متوقفة مؤقتاً",
                          )}
                        </h3>
                        <p>
                          {copy(
                            locale,
                            "Queued work is retained. Review controls before resuming execution.",
                            "Le travail en file est conservé. Vérifiez les réglages avant la reprise.",
                            "يُحتفظ بالعمل المنتظر. راجع الإعدادات قبل الاستئناف.",
                          )}
                        </p>
                        <button
                          className={css.secondary}
                          onClick={() => navigate("controls")}
                        >
                          {copy(
                            locale,
                            "Open controls",
                            "Ouvrir les réglages",
                            "فتح الإعدادات",
                          )}
                        </button>
                      </div>
                    ) : null}
                  </aside>
                </div>
              </>
            )}
          </>
        ) : (["collection","publications"].includes(view) || (view==="review"&&reviewPane==="offers")) ? (
          <>
            {view==="review"&&<nav className={css.sectionList}><button aria-pressed={true}>{copy(locale,"Offer inventory","Inventaire des offres","مخزون الوظائف")}</button><button onClick={()=>{setReviewPane("changes");setState("");setPage(1);setSelected([])}}>{copy(locale,"Proposed changes","Changements proposés","التغييرات المقترحة")}</button><button onClick={()=>{setReviewPane("duplicates");setState("");setPage(1);setSelected([])}}>{copy(locale,"Duplicates","Doublons","التكرارات")}</button></nav>}
            {view==="review"&&!resultMission?<CommercialReconciliationR24 locale={locale} canEdit={canEdit} refresh={refresh}/>:<RobotResultsR3 locale={locale} canEdit={canEdit} missionId={resultMission} onClearMission={()=>setResultMission(undefined)} initialState={view==="review"?"review":view==="publications"?"published":""} onOpen={id=>setDialog({kind:"offer",id})} refresh={refresh}/>}
          </>
        ) : view === "controls" ? (
          <>
            <div className={css.titlebar}>
              <div>
                <h2>
                  {copy(
                    locale,
                    "Execution control panel",
                    "Panneau de contrôle d’exécution",
                    "لوحة التحكم بالتنفيذ",
                  )}
                </h2>
                <p>
                  {copy(
                    locale,
                    "Effective limits, browser settings, recovery and storage policies.",
                    "Limites effectives, navigateur, reprise et conservation.",
                    "الحدود الفعلية وإعدادات المتصفح والاستعادة والتخزين.",
                  )}
                </p>
              </div>
              <button
                className={css.primary}
                disabled={!canEdit || loading || !!busy || !controlsDirty}
                onClick={() => void saveControls()}
              >
                <Save size={14} />
                {copy(
                  locale,
                  "Save controls",
                  "Enregistrer les réglages",
                  "حفظ الإعدادات",
                )}
              </button>
            </div>
            {loading ? (
              <div className={css.skeleton}>
                <Busy />
              </div>
            ) : (
              <ControlsPanel
                locale={locale}
                value={controls}
                onChange={setControls}
                disabled={!canEdit || !!busy}
              />
            )}
          </>
        ) : (
          <>
            <div className={css.titlebar}>
              <div>
                <h2>{copy(locale, title.en, title.fr, title.ar)}</h2>
                <p>
                  {number(count)}{" "}
                  {copy(
                    locale,
                    "matching records · totals are server-side",
                    "enregistrements correspondants · totaux calculés côté serveur",
                    "سجلاً مطابقاً · الإجماليات محسوبة على الخادم",
                  )}
                </p>
              </div>
              <div className={css.actions}>
                {canEdit && ["sources","recipes"].includes(view) && <button className={css.primary} disabled={!!busy || (view==="sources"?!sources.length:!recipes.length)} onClick={startAllEnabled}><Play size={13}/>{copy(locale,"Start all enabled","Démarrer toutes les paires autorisées","بدء جميع الأزواج المفعلة")}</button>}
                {view === "recipes" ? (
                  <>
                    <button
                      className={css.secondary}
                      disabled={!canEdit}
                      onClick={() => setDialog({ kind: "import" })}
                    >
                      <Upload size={13} />
                      {copy(
                        locale,
                        "Import CSV",
                        "Importer CSV",
                        "استيراد CSV",
                      )}
                    </button>
                    <button
                      className={css.primary}
                      disabled={!canEdit}
                      onClick={() => openRecipe()}
                    >
                      <Plus size={13} />
                      {copy(
                        locale,
                        "Teach / create recipe",
                        "Enseigner / créer une recette",
                        "تعليم / إنشاء وصفة",
                      )}
                    </button>
                  </>
                ) : view === "sources" ? (
                  <button
                    className={css.primary}
                    disabled={!canEdit}
                    onClick={() => setDialog({ kind: "source" })}
                  >
                    <Plus size={13} />
                    {copy(
                      locale,
                      "Register website",
                      "Enregistrer un site",
                      "تسجيل موقع",
                    )}
                  </button>
                ) : view === "schedules" ? (
                  <button
                    className={css.primary}
                    disabled={!canEdit}
                    onClick={() => setDialog({ kind: "schedule" })}
                  >
                    <Plus size={13} />
                    {copy(
                      locale,
                      "Create schedule",
                      "Créer une planification",
                      "إنشاء جدول",
                    )}
                  </button>
                ) : view === "profiles" ? (
                  <button
                    className={css.primary}
                    disabled={!canEdit}
                    onClick={() => setDialog({ kind: "profile" })}
                  >
                    <Plus size={13} />
                    {copy(
                      locale,
                      "Create profile",
                      "Créer un profil",
                      "إنشاء ملف",
                    )}
                  </button>
                ) : view === "dictionaries" ? (
                  <>
                    <button
                      className={css.secondary}
                      disabled={!canEdit}
                      onClick={() => setDialog({ kind: "label" })}
                    >
                      <Plus size={13} />
                      {copy(
                        locale,
                        "Register tag",
                        "Enregistrer un libellé",
                        "تسجيل وسم",
                      )}
                    </button>
                    <button
                      className={css.primary}
                      disabled={!canEdit}
                      onClick={() => setDialog({ kind: "dictionary" })}
                    >
                      <Plus size={13} />
                      {copy(
                        locale,
                        "Create dictionary",
                        "Créer un dictionnaire",
                        "إنشاء قاموس",
                      )}
                    </button>
                  </>
                ) : null}
              </div>
            </div>
            {view === "review" ? (
              <div className={css.sectionList}>
                {[
                  [
                    "offers",
                    "Offer dossiers",
                    "Dossiers d’offres",
                    "ملفات الوظائف",
                  ],
                  [
                    "changes",
                    "Proposed changes",
                    "Changements proposés",
                    "التغييرات المقترحة",
                  ],
                  [
                    "duplicates",
                    "Duplicate candidates",
                    "Doublons potentiels",
                    "التكرارات المحتملة",
                  ],
                ].map(([k, en, fr, ar]) => (
                  <button
                    key={k}
                    aria-pressed={reviewPane === k}
                    onClick={() => {
                      setReviewPane(k);
                      setState("");
                      setSelected([]);
                      setPage(1);
                    }}
                  >
                    {copy(locale, en, fr, ar)}
                  </button>
                ))}
              </div>
            ) : null}
            <div className={css.toolbar}>
              <label className={css.search}>
                <Search size={15} />
                <input
                  value={query}
                  placeholder={copy(
                    locale,
                    "Search this workspace…",
                    "Rechercher dans cet espace…",
                    "البحث في هذه المساحة…",
                  )}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                    setSelected([]);
                  }}
                />
              </label>
              <div className={css.actions}>
                {["missions", "collection", "review"].includes(view) ? (
                  <select
                    className={css.input}
                    style={{ width: 140 }}
                    aria-label="Status filter"
                    value={state}
                    onChange={(e) => {
                      setState(e.target.value);
                      setPage(1);
                      setSelected([]);
                    }}
                  >
                    <option value="">
                      {copy(
                        locale,
                        "All relevant states",
                        "Tous les états pertinents",
                        "كل الحالات المناسبة",
                      )}
                    </option>
                    {(view === "missions"
                      ? [
                          "queued",
                          "running",
                          "paused",
                          "intervention_required",
                          "blocked",
                          "partial",
                          "failed",
                          "completed",
                          "cancelled",
                        ]
                      : reviewPane === "duplicates"
                        ? ["pending", "linked", "dismissed"]
                        : view === "review" && reviewPane === "changes"
                          ? [
                              "needs_review",
                              "approved",
                              "rejected",
                              "superseded",
                            ]
                          : [
                              "new",
                              "ready",
                              "needs_review",
                              "approved",
                              "published",
                              "withdrawn",
                              "rejected",
                            ]
                    ).map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                ) : null}
                <select
                  className={css.input}
                  style={{ width: 130 }}
                  aria-label="Sort records"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="default">
                    {copy(
                      locale,
                      "Latest activity",
                      "Activité récente",
                      "أحدث نشاط",
                    )}
                  </option>
                  {[
                    "recipes",
                    "sources",
                    "profiles",
                    "dictionaries",
                    "schedules",
                  ].includes(view) ? (
                    <option value="name">
                      {copy(locale, "Name", "Nom", "الاسم")}
                    </option>
                  ) : null}
                  <option value="created_at">
                    {copy(locale, "Created", "Création", "تاريخ الإنشاء")}
                  </option>
                </select>
                <button
                  className={css.iconButton}
                  aria-label="Refresh workspace"
                  disabled={loading || !!busy}
                  onClick={() => setRefresh((x) => x + 1)}
                >
                  <RefreshCw size={14} />
                </button>
                <button
                  className={css.iconButton}
                  aria-label="Table preferences"
                  onClick={() => setShowColumns((v) => !v)}
                >
                  <Columns3 size={14} />
                </button>
              </div>
            </div>
            {showColumns ? (
              <div className={css.inlineCard}>
                <div className={css.row}>
                  <Field
                    label={copy(
                      locale,
                      "Row density",
                      "Densité des lignes",
                      "كثافة الصفوف",
                    )}
                  >
                    <select
                      value={density}
                      onChange={(e) => setDensity(e.target.value)}
                    >
                      <option value="comfortable">
                        {copy(locale, "Comfortable", "Confortable", "مريحة")}
                      </option>
                      <option value="compact">
                        {copy(locale, "Compact", "Compacte", "مدمجة")}
                      </option>
                    </select>
                  </Field>
                  {["name", "status", "details", "updated"].map((k) => (
                    <label className={css.check} key={k}>
                      <input
                        type="checkbox"
                        checked={columns.includes(k)}
                        disabled={k === "name"}
                        onChange={(e) =>
                          setColumns((v) =>
                            e.target.checked
                              ? [...v, k]
                              : v.filter((x) => x !== k),
                          )
                        }
                      />
                      {k}
                    </label>
                  ))}
                </div>
              </div>
            ) : null}
            {selected.length ? (
              <div className={css.noticeLine}>
                <bdi>{number(selected.length)}</bdi>
                {copy(
                  locale,
                  "selected on this page",
                  "sélectionnés sur cette page",
                  "محددة في هذه الصفحة",
                )}
                {view === "recipes" || view === "sources" ? (
                  <>
                    <button className={css.primary} disabled={!!busy} onClick={()=>void startPairs(rows.filter(r=>selected.includes(idOf(r))))}>
                      <Play size={12}/>{copy(locale,"Start selected","Démarrer la sélection","بدء المحدد")}
                    </button>
                    {view==="sources"&&<>
                      <button className={css.mini} disabled={!!busy} onClick={()=>void bulkAction("source.enable")}>{copy(locale,"Enable selected","Activer la sélection","تفعيل المحدد")}</button>
                      <button className={css.mini} disabled={!!busy} onClick={()=>void bulkAction("source.disable")}>{copy(locale,"Disable selected","Désactiver la sélection","تعطيل المحدد")}</button>
                      <button className={css.mini} disabled={!!busy} onClick={()=>{if(window.confirm(copy(locale,"Archive selected sources?","Archiver les sources sélectionnées ?","أرشفة المصادر المحددة؟")))void bulkAction("source.archive")}}>{copy(locale,"Archive selected","Archiver la sélection","أرشفة المحدد")}</button>
                      <button className={css.mini} disabled={!!busy} onClick={()=>void bulkAction("source.restore")}>{copy(locale,"Restore selected","Restaurer la sélection","استعادة المحدد")}</button>
                    </>}
                    {view==="recipes"&&<>
                      <button className={css.mini} disabled={!!busy} onClick={()=>{if(window.confirm(copy(locale,"Archive selected recipes?","Archiver les recettes sélectionnées ?","أرشفة الوصفات المحددة؟")))void bulkAction("recipe.archive")}}>{copy(locale,"Archive selected","Archiver la sélection","أرشفة المحدد")}</button>
                      <button className={css.mini} disabled={!!busy} onClick={()=>void bulkAction("recipe.restore")}>{copy(locale,"Restore selected","Restaurer la sélection","استعادة المحدد")}</button>
                    </>}
                  </>
                ) : view === "missions" ? (
                  <>
                    <button
                      className={css.mini}
                      disabled={!!busy}
                      onClick={() => void bulkAction("mission.pause")}
                    >
                      <Pause size={11} />
                      {copy(
                        locale,
                        "Pause selected",
                        "Mettre en pause",
                        "إيقاف المحدد مؤقتاً",
                      )}
                    </button>
                    <button
                      className={css.mini}
                      disabled={!!busy}
                      onClick={() => void bulkAction("mission.resume")}
                    >
                      <Play size={11} />
                      {copy(
                        locale,
                        "Resume selected",
                        "Reprendre",
                        "استئناف المحدد",
                      )}
                    </button>
                    <button className={css.mini} disabled={!!busy} onClick={()=>{if(window.confirm(copy(locale,"Cancel selected missions?","Annuler les missions sélectionnées ?","إلغاء المهام المحددة؟")))void bulkAction("mission.cancel")}}>{copy(locale,"Cancel selected","Annuler la sélection","إلغاء المحدد")}</button>
                  </>
                ) : (
                  <button
                    className={css.primary}
                    disabled={!!busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          copy(
                            locale,
                            "Approve and publish these exact selected revisions after your review?",
                            "Approuver et publier ces révisions exactes après votre vérification ?",
                            "الموافقة على هذه النسخ المحددة ونشرها بعد مراجعتها؟",
                          ),
                        )
                      )
                        void bulkAction("approve_publish");
                    }}
                  >
                    <ShieldCheck size={12} />
                    {copy(
                      locale,
                      "Approve & publish selected",
                      "Approuver et publier la sélection",
                      "الموافقة على المحدد ونشره",
                    )}
                  </button>
                )}
              </div>
            ) : null}
            {bulk.length ? (
              <div className={css.inlineCard}>
                <h4>
                  {copy(
                    locale,
                    "Individual operation receipts",
                    "Résultats individuels",
                    "نتائج العمليات الفردية",
                  )}
                </h4>
                {bulk.map((r) => (
                  <div
                    className={css.row}
                    key={text(r.id)}
                    style={{ marginBottom: 5 }}
                  >
                    <Status value={r.status} />
                    <span>{text(r.name)}</span>
                    <small>{text(r.code)}</small>
                  </div>
                ))}
              </div>
            ) : null}
            {loading && !rows.length ? (
              <div className={css.skeleton}>
                <Busy />
              </div>
            ) : (
              <div className={css.table}>
                <table>
                  <thead>
                    <tr>
                      {canSelect ? (
                        <th>
                          <input
                            type="checkbox"
                            aria-label={copy(
                              locale,
                              "Select this page",
                              "Sélectionner cette page",
                              "تحديد هذه الصفحة",
                            )}
                            checked={
                              rows.length > 0 &&
                              rows.every((r) => selected.includes(idOf(r)))
                            }
                            onChange={(e) =>
                              setSelected(
                                e.target.checked ? rows.map(idOf) : [],
                              )
                            }
                          />
                        </th>
                      ) : null}
                      {columns.includes("name") ? (
                        <th>
                          {copy(locale, "Record", "Enregistrement", "السجل")}
                        </th>
                      ) : null}
                      {columns.includes("status") ? (
                        <th>
                          {copy(
                            locale,
                            "State / version",
                            "État / version",
                            "الحالة / النسخة",
                          )}
                        </th>
                      ) : null}
                      {columns.includes("details") ? (
                        <th>
                          {copy(
                            locale,
                            "Operational details",
                            "Détails opérationnels",
                            "تفاصيل التشغيل",
                          )}
                        </th>
                      ) : null}
                      {columns.includes("updated") ? (
                        <th>
                          {copy(
                            locale,
                            "Last activity",
                            "Dernière activité",
                            "آخر نشاط",
                          )}
                        </th>
                      ) : null}
                      <th>{copy(locale, "Actions", "Actions", "الإجراءات")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr
                        key={idOf(r)}
                        style={
                          density === "compact" ? { height: 40 } : undefined
                        }
                      >
                        {canSelect ? (
                          <td>
                            <input
                              type="checkbox"
                              aria-label={"Select " + labelOf(r)}
                              checked={selected.includes(idOf(r))}
                              disabled={!!busy}
                              onChange={(e) =>
                                setSelected((v) =>
                                  e.target.checked
                                    ? [...v, idOf(r)]
                                    : v.filter((x) => x !== idOf(r)),
                                )
                              }
                            />
                          </td>
                        ) : null}
                        {columns.includes("name") ? (
                          <td
                            style={
                              density === "compact"
                                ? { paddingBlock: 8 }
                                : undefined
                            }
                          >
                            <strong>{labelOf(r)}</strong>
                            <small>
                              {text(
                                r.company ||
                                  record(r.payload).company ||
                                  record(r.snapshot).company ||
                                  r.endpoint ||
                                  r.recipe_id ||
                                  r.source_id,
                              ) || idOf(r)}
                            </small>
                          </td>
                        ) : null}
                        {columns.includes("status") ? (
                          <td>
                            <Status
                              value={
                                r.state ||
                                (view === "recipes"
                                  ? r.archived
                                    ? "archived"
                                    : r.r24_mission_state || (text(record(r.r18_pair).lifecycle)==="production_ready"?"operational":text(record(r.r18_pair).lifecycle)==="source_disabled"?"paused":text(record(r.r18_pair).lifecycle)==="template_incomplete"?"discovery_on_run":text(record(r.r18_pair).lifecycle)==="binding_scope_changed"||Number(r.r18_pair_count)!==1?"needs_repair":"qualifies_on_run")
                                  : view === "sources"
                                    ? r.archived_at ? "archived" : r.enabled
                                      ? "active"
                                      : "paused"
                                    : view === "schedules"
                                      ? r.enabled
                                        ? "active"
                                        : "paused"
                                      : view === "publications"
                                        ? "published"
                                        : "saved")
                              }
                            />
                            {r.version || r.robot_version ? (
                              <small>
                                <bdi>r{text(r.robot_version || r.version)}</bdi>
                                {r.active_revision
                                  ? ` · active r${r.active_revision}`
                                  : ""}
                              </small>
                            ) : null}
                          </td>
                        ) : null}
                        {columns.includes("details") ? (
                          <td>
                            {view === "missions" ? (
                              <>
                                <strong>
                                  {text(
                                    record(r.robot_progress).label ||
                                      record(r.robot_progress).step,
                                  ) || "—"}
                                </strong>
                                <small>
                                  {number(r.accepted)}{" "}
                                  {copy(
                                    locale,
                                    "accepted",
                                    "acceptées",
                                    "مقبولة",
                                  )}{" "}
                                  · {number(r.rejected)}{" "}
                                  {copy(
                                    locale,
                                    "rejected",
                                    "rejetées",
                                    "مرفوضة",
                                  )}
                                </small>
                                {r.error_message ? (
                                  <small style={{ color: "#a34e3d" }}>
                                    {text(r.error_message)}
                                  </small>
                                ) : null}
                              </>
                            ) : view === "collection" ||
                              (view === "review" && reviewPane === "offers") ? (
                              <>
                                <strong>
                                  {text(r.country) ||
                                    copy(
                                      locale,
                                      "Country needs evidence",
                                      "Pays à justifier",
                                      "البلد يحتاج إلى دليل",
                                    )}{" "}
                                  · {text(r.city)}
                                </strong>
                                <small>{number(r.quality_score)} / 100</small>
                              </>
                            ) : view === "recipes" ? (
                              <>
                                <strong>
                                  {copy(
                                    locale,
                                    "Current",
                                    "Courante",
                                    "الحالية",
                                  )}{" "}
                                  r{text(r.current_revision)}
                                </strong>
                                <small>{text(r.key)}</small>
                                {r.r18_pair_count!==undefined&&<small>{Number(r.r18_pair_count)===1?text(record(r.r18_pair).source_name)+" · "+text(record(r.r18_pair).lifecycle):Number(r.r18_pair_count)>1?copy(locale,"Ambiguous source","Source ambiguë","مصدر ملتبس"):copy(locale,"No matching source","Aucune source associée","لا يوجد مصدر مطابق")}</small>}
                              </>
                            ) : view === "sources" ? (
                              <>
                                <strong>
                                  {text(r.kind)} · {text(r.publication_mode)}
                                </strong>
                                {r.kind==="browser"&&r.r18_pair_count!==undefined&&<small>{Number(r.r18_pair_count)===1?text(record(r.r18_pair).recipe_name)+" · "+text(record(r.r18_pair).lifecycle):Number(r.r18_pair_count)>1?copy(locale,"Ambiguous recipe","Recette ambiguë","وصفة ملتبسة"):copy(locale,"No matching recipe","Aucune recette associée","لا توجد وصفة مطابقة")}</small>}
                                <small>
                                  {r.approved
                                    ? copy(
                                        locale,
                                        "Collection approved",
                                        "Collecte autorisée",
                                        "الجمع معتمد",
                                      )
                                    : copy(
                                        locale,
                                        "Approval required",
                                        "Autorisation requise",
                                        "يلزم اعتماد",
                                      )}
                                </small>
                              </>
                            ) : view === "schedules" ? (
                              <>
                                <strong>
                                  {text(record(r.spec).cadence)} ·{" "}
                                  {text(record(r.spec).timezone)}
                                </strong>
                                <small>
                                  {text(r.last_status)
                                    ? text(r.last_status) + " · "
                                    : ""}
                                  {text(r.next_due_at) ||
                                    copy(
                                      locale,
                                      "Not scheduled",
                                      "Non planifiée",
                                      "غير مجدولة",
                                    )}
                                </small>
                              </>
                            ) : view === "dictionaries" ? (
                              <strong>
                                {Object.keys(record(r.entries)).length}{" "}
                                {copy(
                                  locale,
                                  "mappings",
                                  "correspondances",
                                  "ربط",
                                )}
                              </strong>
                            ) : view === "review" &&
                              reviewPane === "duplicates" ? (
                              <>
                                <strong>{number(r.score)}%</strong>
                                <small>{text(record(r.reason).match)}</small>
                              </>
                            ) : (
                              <>
                                <strong>
                                  {text(
                                    r.actor ||
                                      r.content_hash ||
                                      r.source_id ||
                                      "",
                                  )}
                                </strong>
                                <small>
                                  {text(r.last_status || r.reviewed_by || "")}
                                </small>
                              </>
                            )}
                          </td>
                        ) : null}
                        {columns.includes("updated") ? (
                          <td>
                            <bdi>
                              {text(
                                r.updated_at || r.approved_at || r.created_at,
                              )
                                .replace("T", " ")
                                .slice(0, 19)}
                            </bdi>
                          </td>
                        ) : null}
                        <td>
                          <div className={css.actions}>{rowActions(r)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!rows.length ? (
                  <Empty locale={locale}>
                    {query
                      ? copy(
                          locale,
                          "No records match these filters.",
                          "Aucun enregistrement ne correspond à ces filtres.",
                          "لا توجد سجلات مطابقة لهذه المرشحات.",
                        )
                      : undefined}
                  </Empty>
                ) : null}
                <footer className={css.pager}>
                  {loading ? (
                    <Busy
                      label={copy(
                        locale,
                        "Refreshing",
                        "Actualisation",
                        "تحديث",
                      )}
                    />
                  ) : null}
                  <span>
                    <bdi>
                      {page} / {pages}
                    </bdi>{" "}
                    · {number(count)}
                  </span>
                  <button
                    className={css.mini}
                    disabled={page <= 1 || loading}
                    onClick={() => {
                      setPage((p) => p - 1);
                      setSelected([]);
                    }}
                  >
                    {copy(locale, "Previous", "Précédent", "السابق")}
                  </button>
                  <button
                    className={css.mini}
                    disabled={page >= pages || loading}
                    onClick={() => {
                      setPage((p) => p + 1);
                      setSelected([]);
                    }}
                  >
                    {copy(locale, "Next", "Suivant", "التالي")}
                  </button>
                </footer>
              </div>
            )}
          </>
        )}
      </div>
      {dialog?.kind === "recipe" ? (
        <RecipeStudio
          key={dialog.id || "new"}
          id={dialog.id}
          locale={locale}
          operatorId={operatorId}
          canEdit={canEdit}
          onClose={closeDialog}
          onSaved={changed}
          onMission={(id) => setDialog({ kind: "missionInspector", id })}
        />
      ) : null}
      {dialog?.kind === "import" ? (
        <RecipeImport
          locale={locale}
          recipes={recipes}
          onClose={closeDialog}
          onImported={(id) => {
            changed();
            openRecipe(id);
          }}
        />
      ) : null}
      {dialog?.kind === "source" ? (
        <Modal
          title={copy(
            locale,
            "Website source controls",
            "Réglages de la source web",
            "إعدادات مصدر الويب",
          )}
          onClose={closeDialog}
        >
          <SourceForm
            initial={dialog.record}
            locale={locale}
            onSaved={() => {
              closeDialog();
              changed();
            }}
          />
        </Modal>
      ) : null}
      {dialog?.kind === "intelligent" ? <IntelligentLauncherR29 locale={locale} sources={sources} recipes={recipes} onClose={closeDialog} onChanged={changed} onMission={id=>setDialog({kind:"missionInspector",id})} onAdvanced={()=>setDialog({kind:"mission"})}/> : null}
      {dialog?.kind === "mission" || dialog?.kind === "schedule" ? (
        <MissionPlanner
          locale={locale}
          recipes={recipes}
          initialRecipe={dialog.id}
          initialSchedule={dialog.record}
          scheduling={dialog.kind === "schedule"}
          onClose={closeDialog}
          onCreated={(r) => {
            changed();
            if (dialog.kind === "mission")
              setDialog({ kind: "missionInspector", id: text(r.id) });
            else closeDialog();
          }}
        />
      ) : null}
      {dialog?.kind === "missionInspector" && dialog.id ? (
        <MissionInspector
          id={dialog.id}
          locale={locale}
          canEdit={canEdit}
          onClose={closeDialog}
          onChanged={changed}
          onResults={()=>openMissionResults(dialog.id!)}
        />
      ) : null}
      {dialog?.kind === "offer" && dialog.id ? (
        <OfferReview
          id={dialog.id}
          locale={locale}
          canEdit={canEdit}
          onClose={closeDialog}
          onChanged={changed}
        />
      ) : null}
      {dialog?.kind === "profile" ? (
        <ProfileForm
          locale={locale}
          sources={sources}
          initial={dialog.record}
          onClose={closeDialog}
          onSaved={() => {
            closeDialog();
            changed();
          }}
        />
      ) : null}
      {dialog?.kind === "dictionary" ? (
        <DictionaryForm
          locale={locale}
          initial={dialog.record}
          onClose={closeDialog}
          onSaved={() => {
            closeDialog();
            changed();
          }}
        />
      ) : null}
      {dialog?.kind === "label" ? (
        <TagForm
          locale={locale}
          onClose={closeDialog}
          onSaved={() => {
            closeDialog();
            changed();
          }}
        />
      ) : null}
      {dialog?.kind === "record" ? (
        <Modal
          title={copy(
            locale,
            "Operational record",
            "Enregistrement opérationnel",
            "سجل العملية",
          )}
          onClose={closeDialog}
        >
          <div className={css.preview}>
            <pre>{JSON.stringify(dialog.record, null, 2)}</pre>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
function TagForm({
  locale,
  onClose,
  onSaved,
}: {
  locale: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [key, setKey] = useState(""),
    [name, setName] = useState(""),
    [error, setError] = useState<unknown>(),
    [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setError(undefined);
    try {
      await command({ action: "label.save", keyName: key, name });
      onSaved();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={copy(
        locale,
        "Register a collection tag",
        "Enregistrer un libellé de collecte",
        "تسجيل وسم للجمع",
      )}
      onClose={onClose}
      footer={
        <>
          <span>
            {copy(
              locale,
              "Does not publish new JobKix taxonomy.",
              "Ne publie pas de nouvelle taxonomie JobKix.",
              "لا ينشر تصنيفاً جديداً في JobKix.",
            )}
          </span>
          <button
            className={css.primary}
            disabled={busy || !key || !name}
            onClick={() => void save()}
          >
            <Save size={13} />
            {copy(locale, "Save tag", "Enregistrer", "حفظ الوسم")}
          </button>
        </>
      }
    >
      <Notice error={error} />
      <div className={css.form}>
        <Field
          label={copy(locale, "Stable key", "Clé stable", "المفتاح الثابت")}
        >
          <input value={key} onChange={(e) => setKey(e.target.value)} />
        </Field>
        <Field
          label={copy(
            locale,
            "Display label",
            "Libellé affiché",
            "العنوان الظاهر",
          )}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
