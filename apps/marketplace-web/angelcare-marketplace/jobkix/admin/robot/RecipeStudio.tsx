"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Save,
  Play,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  GitCompareArrows,
  Download,
  Workflow,
  Repeat2,
  Braces,
  Tag,
  SlidersHorizontal,
  ShieldCheck,
  CheckCircle2,
  FileInput,
  Globe2,
  PanelLeftClose,
  PanelRightClose,
} from "lucide-react";
import {
  registry,
  metadata,
  validateRecipe,
  record,
  canonical,
  type Recipe,
  type RecipeRow,
  type Data,
  type Problem,
} from "../../supply/robot/contracts";
import {
  read, readCatalogue,
  command,
  download,
  text,
  copy,
  entries,
  lines,
  list,
} from "./api";
import { Modal, Notice, Field, Status, Busy, css } from "./shared";
import { BrowserViewport } from "./BrowserViewport";
import { RowInspector, actionLabel } from "./RecipeForms";
import { ControlsPanel } from "./ControlsPanel";
import { SourceForm } from "./SourceForm";

export function VariableInputs({
  recipe,
  value,
  onChange,
  locale,
}: {
  recipe: Recipe;
  value: Data;
  onChange: (v: Data) => void;
  locale: string;
}) {
  return (
    <div className={css.form}>
      {recipe.rows
        .filter((r) => r.type === "variable")
        .map((r) => {
          const d = r.data,
            k = text(d.name),
            v = value[k] ?? d.default,
            t = text(d.type);
          return (
            <Field
              key={r.id}
              label={k + (d.required ? " *" : "")}
              hint={
                t.endsWith("[]")
                  ? copy(
                      locale,
                      "One value per line",
                      "Une valeur par ligne",
                      "قيمة واحدة في كل سطر",
                    )
                  : t
              }
            >
              {t === "boolean" ? (
                <select
                  value={String(v ?? false)}
                  onChange={(e) =>
                    onChange({ ...value, [k]: e.target.value === "true" })
                  }
                >
                  <option value="true">true</option>
                  <option value="false">false</option>
                </select>
              ) : t.endsWith("[]") ? (
                <textarea
                  rows={3}
                  value={lines(v)}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      [k]: list(e.target.value).map((x) =>
                        t.startsWith("number")
                          ? Number(x)
                          : t.startsWith("boolean")
                            ? x === "true"
                            : x,
                      ),
                    })
                  }
                />
              ) : (
                <input
                  type={
                    t === "number" ? "number" : t === "date" ? "date" : "text"
                  }
                  value={text(v)}
                  onChange={(e) => {
                    const next = { ...value };
                    if (!e.target.value) delete next[k];
                    else
                      next[k] =
                        t === "number"
                          ? Number(e.target.value)
                          : e.target.value;
                    onChange(next);
                  }}
                />
              )}
            </Field>
          );
        })}
    </div>
  );
}
function recipeRootId(recipe: Recipe) {
  return recipe.rows.find((r) => r.type === "recipe")?.id || "recipe";
}
function fresh(): Recipe {
  return {
    schema: registry.schema,
    key: "collection." + crypto.randomUUID().slice(0, 8),
    rows: [
      {
        id: "recipe",
        type: "recipe",
        parent: null,
        position: 0,
        data: {
          name: "",
          description: "",
          startUrls: [],
          allowedDomains: [],
          includeRoutes: [],
          excludeRoutes: [],
          exampleOnly: false,
          mode: "browser",
          requiredFields: ["title", "url"],
        },
      },
      {
        id: "open",
        type: "step",
        parent: null,
        position: 0,
        data: {
          action: "open_url",
          url: "{{startUrl}}",
          label: "Open starting route",
        },
      },
      {
        id: "collect",
        type: "step",
        parent: null,
        position: 1,
        data: { action: "extract_record", label: "Prepare vacancy" },
      },
      {
        id: "title",
        type: "field",
        parent: "collect",
        position: 0,
        data: {
          destination: "title",
          target: { kind: "css", value: "" },
          transforms: ["trim"],
          required: true,
        },
      },
      {
        id: "url",
        type: "field",
        parent: "collect",
        position: 1,
        data: {
          destination: "url",
          target: { kind: "css", value: "" },
          attribute: "href",
          transforms: ["url"],
          required: true,
        },
      },
    ],
  };
}

export function RecipeStudio({
  id,
  locale,
  operatorId,
  canEdit,
  onClose,
  onSaved,
  onMission,
}: {
  id?: string;
  locale: string;
  operatorId: string;
  canEdit: boolean;
  onClose: () => void;
  onSaved: () => void;
  onMission?: (id: string) => void;
}) {
  const [definition, setDefinition] = useState<Recipe>(() => fresh()),
    [identity, setIdentity] = useState<Data>({}),
    [versions, setVersions] = useState<Data[]>([]),
    [selected, setSelected] = useState("recipe"),
    [pane, setPane] = useState("journey"),
    [scope, setScope] = useState("all"),
    [loaded, setLoaded] = useState(!id),
    [busy, setBusy] = useState(""),
    [error, setError] = useState<unknown>(),
    [notice, setNotice] = useState(""),
    [saved, setSaved] = useState(""),
    [problems, setProblems] = useState<Problem[]>([]);
  const [sources, setSources] = useState<Data[]>([]),
    [profiles, setProfiles] = useState<Data[]>([]),
    [dictionaries, setDictionaries] = useState<Data[]>([]),
    [taxonomy, setTaxonomy] = useState<Data[]>([]),
    [labels, setLabels] = useState<Data[]>([]),
    [sourceId, setSourceId] = useState(""),
    [profileId, setProfileId] = useState(""),
    [sourceSearch, setSourceSearch] = useState(""),
    [sourceForm, setSourceForm] = useState(false),
    [session, setSession] = useState(""),
    [marked, setMarked] = useState<Data | null>(null),
    [recorded, setRecorded] = useState<Data[]>([]),
    [variables, setVariables] = useState<Data>({}),
    [testMission, setTestMission] = useState<Data | null>(null),
    [compareRevision, setCompareRevision] = useState(0),
    [showLeft, setShowLeft] = useState(true),
    [showRight, setShowRight] = useState(true),
    [recovered, setRecovered] = useState(false),
    [panelSize, setPanelSize] = useState({ left: 280, right: 320 }),
    [resize, setResize] = useState(false);
  useEffect(() => {
    try {
      const v = JSON.parse(
        localStorage.getItem("jobkix.robot.panels." + operatorId) || "{}",
      );
      if (v.left >= 220 && v.left <= 500 && v.right >= 240 && v.right <= 500)
        setPanelSize(v);
    } catch {}
  }, [operatorId]);
  useEffect(() => {
    try {
      localStorage.setItem(
        "jobkix.robot.panels." + operatorId,
        JSON.stringify(panelSize),
      );
    } catch {}
  }, [panelSize, operatorId]);
  const alive = useRef(true),
    editing = useRef(false),
    definitionRef = useRef(definition);
  definitionRef.current = definition;
  const draftKey = `jobkix.robot.draft.${operatorId}.${id || "new"}`,
    meta = metadata(definition),
    rootId = recipeRootId(definition),
    dirty = saved !== canonical(definition),
    row = definition.rows.find((r) => r.id === selected),
    source = sources.find((s) => s.id === sourceId),
    latest = versions.find((v) => v.revision === identity.current_revision),
    active = versions.find((v) => v.revision === identity.active_revision);
  const recover = useCallback(() => {
    try {
      const stored = sessionStorage.getItem(draftKey);
      if (stored) {
        const d = JSON.parse(stored);
        if (d.schema === registry.schema && Array.isArray(d.rows)) {
          setDefinition(d);
          setSelected(recipeRootId(d));
          setRecovered(true);
          return true;
        }
      }
    } catch {}
    return false;
  }, [draftKey]);
  useEffect(() => {
    alive.current = true;
    let current = true;
    const load = async () => {
      try {
        const [s, p, d, t] = await Promise.all([
          readCatalogue("sources"),
          readCatalogue("profiles"),
          read("dictionaries"),
          read("taxonomy"),
        ]);
        if (!current) return;
        setSources(entries(s.rows));
        setProfiles(entries(p.rows));
        setDictionaries(entries(d.rows));
        setTaxonomy(entries(t.rows));
        setLabels(entries(t.labels));
        if (id) {
          const r = await read("recipe", { id });
          if (!current) return;
          const recipe = record(r.recipe),
            vs = entries(r.versions),
            v = vs.find((x) => x.revision === recipe.current_revision) || vs[0];
          setIdentity(recipe);
          setVersions(vs);
          if (!editing.current) {
            setDefinition(v.definition as Recipe);
            setSelected(recipeRootId(v.definition as Recipe));
            setSaved(canonical(v.definition));
            recover();
          }
          const pair=record(recipe.r18_pair);
          if(Number(recipe.r18_pair_count)===1) setSourceId(text(pair.source_id));
        } else recover();
        setLoaded(true);
      } catch (e) {
        if (current) setError(e);
      }
    };
    void load();
    return () => {
      current = false;
      alive.current = false;
    };
  }, [id, recover]);
  useEffect(() => {
    if (!loaded || !dirty) return;
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem(draftKey, canonical(definition));
      } catch {}
    }, 500);
    return () => clearTimeout(timer);
  }, [definition, dirty, draftKey, loaded]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  useEffect(() => {
    if (!testMission?.id) return;
    const controller = new AbortController();
    let pending = false;
    const poll = async () => {
      if (pending) return;
      pending = true;
      try {
        const r = await read(
          "mission",
          { id: testMission.id },
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setTestMission(record(r.mission));
          if (record(r.mission).state === "completed" && identity.id) {
            const next = await read(
              "recipe",
              { id: identity.id },
              controller.signal,
            );
            setVersions(entries(next.versions));
            setIdentity(record(next.recipe));
          }
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e);
      } finally {
        pending = false;
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 4000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [testMission?.id, identity.id]);
  function update(next: Recipe) {
    if (!canEdit) return;
    editing.current = true;
    setDefinition(next);
    setProblems([]);
    setNotice("");
  }
  function setMeta(key: string, value: unknown) {
    update({
      ...definition,
      rows: definition.rows.map((r) =>
        r.type === "recipe" ? { ...r, data: { ...r.data, [key]: value } } : r,
      ),
    });
  }
  function changeRow(next: RecipeRow) {
    if (!row) return;
    const oldId = row.id;
    update({
      ...definition,
      rows: definition.rows.map((r) =>
        r.id === oldId
          ? next
          : {
              ...r,
              parent: r.parent === oldId ? next.id : r.parent,
              data: {
                ...r.data,
                ...(r.data.when === oldId ? { when: next.id } : {}),
                ...(r.data.assertion === oldId ? { assertion: next.id } : {}),
                ...(r.data.block === oldId ? { block: next.id } : {}),
                ...(r.data.end === oldId ? { end: next.id } : {}),
              },
            },
      ),
    });
    if (next.id !== oldId) setSelected(next.id);
  }
  function add(type: string, action?: string) {
    const id = type + "." + crypto.randomUUID().slice(0, 7),
      parent =
        type === "field"
          ? row?.data.action === "extract_record"
            ? row.id
            : definition.rows.find((r) => r.data.action === "extract_record")
                ?.id || null
          : ["step", "loop"].includes(type) &&
              row &&
              ["loop", "block"].includes(row.type)
            ? row.id
            : null;
    const siblings = definition.rows.filter(
      (r) => r.parent === parent && r.type !== "recipe",
    );
    let data: Data = {};
    if (type === "step") data = { action: action || "click", label: "" };
    if (type === "loop")
      data = {
        mode: "elements",
        target: { kind: "css", value: "" },
        label: "",
      };
    if (type === "variable")
      data = {
        name:
          "input" +
          (definition.rows.filter((r) => r.type === "variable").length + 1),
        type: "string",
        required: false,
        default: "",
      };
    if (type === "condition")
      data = { op: "exists", target: { kind: "css", value: "" } };
    if (type === "field")
      data = {
        destination: "company",
        target: { kind: "css", value: "" },
        transforms: ["trim"],
      };
    if (type === "block") data = { name: "Reusable block", inputs: {} };
    if (type === "label") data = { kind: "tag", key: "" };
    update({
      ...definition,
      rows: [
        ...definition.rows,
        {
          id,
          type,
          parent,
          position: Math.max(-1, ...siblings.map((r) => r.position)) + 1,
          data,
        },
      ],
    });
    setSelected(id);
  }
  function remove() {
    if (!row || row.type === "recipe") return;
    const removed = new Set([row.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const r of definition.rows)
        if (r.parent && removed.has(r.parent) && !removed.has(r.id)) {
          removed.add(r.id);
          changed = true;
        }
    }
    if (
      removed.size > 1 &&
      !window.confirm(
        copy(
          locale,
          "Remove this block and all its children?",
          "Supprimer ce bloc et tous ses enfants ?",
          "حذف المجموعة وكل خطواتها؟",
        ),
      )
    )
      return;
    update({
      ...definition,
      rows: definition.rows.filter((r) => !removed.has(r.id)),
    });
    setSelected(rootId);
  }
  function move(direction: number) {
    if (!row) return;
    const siblings = definition.rows
        .filter(
          (r) =>
            r.parent === row.parent &&
            r.type !== "recipe" &&
            (row.type === "field"
              ? r.type === "field"
              : ["step", "loop"].includes(r.type)),
        )
        .sort((a, b) => a.position - b.position),
      index = siblings.findIndex((r) => r.id === row.id),
      other = siblings[index + direction];
    if (!other) return;
    update({
      ...definition,
      rows: definition.rows.map((r) =>
        r.id === row.id
          ? { ...r, position: other.position }
          : r.id === other.id
            ? { ...r, position: row.position }
            : r,
      ),
    });
  }
  async function save() {
    setBusy("save");
    setError(undefined);
    setNotice("");
    try {
      const check = validateRecipe(definition);
      setProblems(check.issues);
      if (check.issues.length)
        throw Error(
          copy(
            locale,
            "Resolve recipe validation issues before saving.",
            "Corrigez les erreurs de validation avant l’enregistrement.",
            "صحّح أخطاء التحقق قبل الحفظ.",
          ),
        );
      const result = await command({
        action: "recipe.save",
        id: identity.id || null,
        version: identity.version || 0,
        definition,
      });
      const r = await read("recipe", { id: result.id });
      if (!alive.current) return;
      setIdentity(record(r.recipe));
      setVersions(entries(r.versions));
      setSaved(canonical(definition));
      sessionStorage.removeItem(draftKey);
      setRecovered(false);
      setNotice(
        copy(
          locale,
          "Draft revision saved. Active missions keep their pinned version.",
          "Révision brouillon enregistrée. Les missions actives conservent leur version.",
          "حُفظت نسخة المسودة. تحتفظ المهام الجارية بنسختها المثبّتة.",
        ),
      );
      onSaved();
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  async function test() {
    if (!identity.id || dirty || !sourceId) return;
    setBusy("test");
    setError(undefined);
    try {
      if (session) {
        await command({ action: "session.close", id: session });
        setSession("");
      }
      if(record(identity.r18_pair).lifecycle==="template_incomplete"){
        if(record(identity.r18_pair).source_id!==sourceId)throw new Error("Select the bound source.");
        const batch=await command({action:"recipe.batch_start",ids:[identity.id]});
        const result=entries(batch.outcomes)[0];
        if(!result?.missionId)throw new Error(text(result?.code)||"Discovery launch failed");
        setTestMission({id:result.missionId,state:"queued"});
        setPane("testing");
        setNotice(copy(locale,"Native discovery queued. Qualification uses actual source observations.","Découverte native en file. Qualification sur observations réelles.","أضيف الاكتشاف الأصلي إلى الطابور."));
        return;
      }
      const r = await command({
        action: "mission.launch",
        recipeId: identity.id,
        revision: identity.current_revision,
        sourceId,
        profileId: profileId || null,
        variables,
        test: record(identity.r18_pair).lifecycle!=="production_ready"||record(identity.r18_pair).source_id!==sourceId,
      });
      setTestMission(r);
      setPane("testing");
      setNotice(
        copy(
          locale,
          "Collection queued. Technical qualification is automatic; publication remains a separate commercial decision.",
          "Collecte en file. La qualification technique est automatique ; la publication reste une décision commerciale.",
          "أضيف الجمع إلى الطابور. التأهيل التقني تلقائي والنشر قرار تجاري منفصل.",
        ),
      );
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  async function promote() {
    setBusy("promote");
    setError(undefined);
    try {
      await command({
        action: "recipe.promote",
        id: identity.id,
        version: identity.version,
        revision: identity.current_revision,
      });
      const r = await read("recipe", { id: identity.id });
      setIdentity(record(r.recipe));
      setVersions(entries(r.versions));
      onSaved();
      setNotice(
        copy(
          locale,
          "Verified revision activated.",
          "Révision vérifiée activée.",
          "تم تفعيل النسخة المتحقق منها.",
        ),
      );
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  async function searchSources() {
    try {
      const r = await readCatalogue("sources", { q: sourceSearch });
      setSources(entries(r.rows));
    } catch (e) {
      setError(e);
    }
  }
  const receiveRecording = useCallback(
    (events: Data[]) => setRecorded(events),
    [],
  );
  function useRecording() {
    const actions = recorded.filter((r) =>
        registry.actions.includes(text(r.action)),
      ),
      roots = definition.rows
        .filter((r) => r.parent === null && ["step", "loop"].includes(r.type))
        .sort((a, b) => a.position - b.position),
      anchor =
        selected === rootId
          ? roots.find((r) => r.data.action === "open_url")
          : roots.find((r) => r.id === selected);
    const at = anchor ? roots.indexOf(anchor) + 1 : 0,
      uid = crypto.randomUUID().slice(0, 8),
      imported = actions.map((d, i) => ({
        id: "recorded." + uid + "." + i,
        type: "step",
        parent: null,
        position: at + i,
        data: d,
      })),
      order = [...roots.slice(0, at), ...imported, ...roots.slice(at)].map(
        (r, i) => ({ ...r, position: i }),
      );
    update({
      ...definition,
      rows: [
        ...definition.rows.filter((r) => !roots.some((x) => x.id === r.id)),
        ...order,
      ],
    });
    setRecorded([]);
    setNotice(
      copy(
        locale,
        "Recorded actions inserted after the selected main step. Existing loops and mappings are preserved.",
        "Actions insérées après l’étape principale sélectionnée. Les boucles et correspondances existantes sont conservées.",
        "أُدرجت الإجراءات بعد الخطوة الرئيسية المحددة مع الحفاظ على التكرارات والربط الحالي.",
      ),
    );
  }
  function close() {
    if (busy) return;
    if (
      dirty &&
      !window.confirm(
        copy(
          locale,
          "Keep the recovery draft and close this workspace?",
          "Conserver le brouillon de reprise et fermer cet espace ?",
          "الاحتفاظ بمسودة الاستعادة وإغلاق المساحة؟",
        ),
      )
    )
      return;
    onClose();
  }
  const ordered = useMemo(() => {
    const out: { row: RecipeRow; depth: number }[] = [],
      seen = new Set<string>();
    function walk(parent: string | null, depth: number) {
      for (const r of definition.rows
        .filter((r) => r.parent === parent && r.type !== "recipe")
        .sort((a, b) => a.position - b.position)) {
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        out.push({ row: r, depth });
        walk(r.id, depth + 1);
      }
    }
    walk(null, 0);
    for (const r of definition.rows)
      if (r.type !== "recipe" && !seen.has(r.id))
        out.push({ row: r, depth: 0 });
    return out;
  }, [definition]);
  const toolbar = (
    <div className={css.studioToolbar}>
      <div className={css.row}>
        <input
          className={css.input}
          style={{ width: 120 }}
          aria-label={copy(
            locale,
            "Search sources",
            "Rechercher une source",
            "البحث عن مصدر",
          )}
          value={sourceSearch}
          onChange={(e) => setSourceSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void searchSources();
          }}
        />
        <button className={css.mini} onClick={() => void searchSources()}>
          {copy(locale, "Find", "Trouver", "بحث")}
        </button>
        <select
          className={css.input}
          style={{ width: 210 }}
          aria-label="Collection source"
          value={sourceId}
          onChange={(e) => {
            setSourceId(e.target.value);
            setProfileId("");
          }}
        >
          <option value="">
            {copy(
              locale,
              "Choose an approved source",
              "Choisir une source autorisée",
              "اختر مصدراً معتمداً",
            )}
          </option>
          {sources
            .filter((s) => (s.approved === true && s.enabled === true) || s.id===sourceId)
            .map((s) => (
              <option key={text(s.id)} value={text(s.id)}>
                {text(s.name)}{s.approved!==true||s.enabled!==true?" · "+copy(locale,"Disabled","Désactivée","معطل"):""}
              </option>
            ))}
        </select>
        {canEdit&&Boolean(identity.id)&&Boolean(sourceId)&&sourceId!==text(record(identity.r18_pair).source_id)&&<button className={css.mini} disabled={!!busy} onClick={async()=>{setBusy("binding");setError(undefined);try{await command({action:"recipe.bind",recipeId:identity.id,sourceId});const fresh=await read("recipe",{id:identity.id});setIdentity(record(fresh.recipe));onSaved();}catch(e){setError(e)}finally{setBusy("")}}}>{copy(locale,"Save source binding","Enregistrer la liaison","حفظ الربط")}</button>}
        <button
          className={css.iconButton}
          onClick={() => setSourceForm((x) => !x)}
          aria-label="Add source"
        >
          <Plus size={14} />
        </button>
        <select
          className={css.input}
          style={{ width: 155 }}
          aria-label="Browser profile"
          value={profileId}
          onChange={(e) => setProfileId(e.target.value)}
        >
          <option value="">
            {copy(locale, "Isolated session", "Session isolée", "جلسة معزولة")}
          </option>
          {profiles
            .filter((p) => p.source_id === sourceId)
            .map((p) => (
              <option key={text(p.id)} value={text(p.id)}>
                {text(p.name)}
              </option>
            ))}
        </select>
      </div>
      <div className={css.row}>
        <Status
          value={
            dirty
              ? "unsaved"
              : testMission?.state==="running"||testMission?.state==="queued"?testMission.state
                : record(identity.r18_pair).lifecycle==="production_ready"?"operational"
                : record(identity.r18_pair).lifecycle==="template_incomplete"?"discovery_on_run":["binding_scope_changed","source_disabled"].includes(text(record(identity.r18_pair).lifecycle))?"needs_attention":"qualifies_on_run"
          }
        />
        <button
          className={css.iconButton}
          aria-label="Toggle workflow panel"
          onClick={() => setShowLeft((x) => !x)}
        >
          <PanelLeftClose size={15} />
        </button>
        <button
          className={css.iconButton}
          aria-label="Toggle inspector"
          onClick={() => setShowRight((x) => !x)}
        >
          <PanelRightClose size={15} />
        </button>
      </div>
    </div>
  );
  return (
    <Modal
      wide
      title={
        text(meta.name) ||
        copy(locale, "Recipe studio", "Studio de recettes", "استوديو الوصفات")
      }
      subtitle={`${definition.key} · ${copy(locale, "Saved, taught and imported recipes share one execution engine.", "Les recettes enregistrées, enseignées et importées utilisent le même moteur.", "تستخدم الوصفات المحفوظة والمعلّمة والمستوردة محركاً واحداً.")}`}
      onClose={close}
      footer={
        <>
          <span className={css.footerStatus}>
            {dirty
              ? copy(
                  locale,
                  "Unsaved · recovery draft retained",
                  "Non enregistré · brouillon de reprise conservé",
                  "غير محفوظ · مسودة الاستعادة محفوظة",
                )
              : copy(
                  locale,
                  "Saved revision",
                  "Révision enregistrée",
                  "نسخة محفوظة",
                )}{" "}
            {identity.current_revision ? (
              <bdi>r{Number(identity.current_revision)}</bdi>
            ) : null}
            {identity.active_revision ? (
              <span>
                {" "}
                · {copy(locale, "Active", "Active", "النشطة")} r
                {Number(identity.active_revision)}
              </span>
            ) : null}
          </span>
          <button
            className={css.secondary}
            disabled={!identity.id || !!busy}
            onClick={() =>
              void download("export", {
                recipeId: identity.id,
                revision: identity.current_revision,
              })
            }
          >
            <Download size={14} />
            CSV
          </button>
          <button
            className={css.secondary}
            disabled={!identity.id || dirty || !sourceId || source?.approved!==true || source?.enabled!==true || !!busy || !canEdit}
            onClick={() => void test()}
          >
            <Play size={14} />
            {copy(
              locale,
              "Run collection",
              "Lancer la collecte",
              "بدء الجمع",
            )}
          </button>
          <button
            className={css.secondary}
            disabled={
              !latest?.verified_at ||
              dirty ||
              !!busy ||
              !canEdit ||
              identity.active_revision === identity.current_revision
            }
            onClick={() => void promote()}
          >
            <ShieldCheck size={14} />
            {copy(
              locale,
              "Activate verified revision",
              "Activer la révision vérifiée",
              "تفعيل النسخة المتحقق منها",
            )}
          </button>
          <button
            className={css.primary}
            disabled={!!busy || !loaded || !canEdit || !dirty}
            onClick={() => void save()}
          >
            <Save size={14} />
            {copy(
              locale,
              "Save recipe",
              "Enregistrer le brouillon",
              "حفظ المسودة",
            )}
          </button>
        </>
      }
    >
      <div className={css.studio}>
        {toolbar}
        <div className={css.studioToolbar} style={{ paddingBlock: 4 }}>
          <button
            className={css.mini}
            aria-expanded={resize}
            onClick={() => setResize((v) => !v)}
          >
            {copy(
              locale,
              "Panel widths",
              "Largeur des panneaux",
              "عرض اللوحات",
            )}
          </button>
          {resize ? (
            <>
              <label className={css.check}>
                {copy(locale, "Workflow", "Parcours", "المسار")}
                <input
                  aria-label="Workflow panel width"
                  type="range"
                  min={220}
                  max={500}
                  value={panelSize.left}
                  onChange={(e) =>
                    setPanelSize((v) => ({
                      ...v,
                      left: Number(e.target.value),
                    }))
                  }
                />
                <bdi>{panelSize.left}px</bdi>
              </label>
              <label className={css.check}>
                {copy(locale, "Inspector", "Inspecteur", "لوحة الفحص")}
                <input
                  aria-label="Inspector panel width"
                  type="range"
                  min={240}
                  max={500}
                  value={panelSize.right}
                  onChange={(e) =>
                    setPanelSize((v) => ({
                      ...v,
                      right: Number(e.target.value),
                    }))
                  }
                />
                <bdi>{panelSize.right}px</bdi>
              </label>
            </>
          ) : null}
        </div>
        <nav className={css.tabs} role="tablist">
          {[
            ["journey", "Journey", "Parcours", "المسار"],
            [
              "inputs",
              "Inputs & logic",
              "Entrées et logique",
              "المدخلات والمنطق",
            ],
            [
              "policy",
              "Scope & controls",
              "Périmètre et réglages",
              "النطاق والإعدادات",
            ],
            ["versions", "Versions", "Versions", "النسخ"],
            ["testing", "Verification", "Vérification", "التحقق"],
          ].map(([key, en, fr, ar]) => (
            <button
              key={key}
              role="tab"
              aria-selected={pane === key}
              onClick={() => setPane(key)}
            >
              {copy(locale, en, fr, ar)}
            </button>
          ))}
        </nav>
        {error || notice || recovered || problems.length ? (
          <div style={{ padding: "10px 14px 0" }}>
            <Notice error={error} success={notice} />
            {recovered ? (
              <div className={css.noticeLine}>
                {copy(
                  locale,
                  "Recovered an unsaved local draft. Review it before saving.",
                  "Brouillon local non enregistré récupéré. Vérifiez-le avant de l’enregistrer.",
                  "تمت استعادة مسودة محلية غير محفوظة. راجعها قبل الحفظ.",
                )}
                <button
                  className={css.mini}
                  onClick={() => {
                    sessionStorage.removeItem(draftKey);
                    setRecovered(false);
                    if (latest) {
                      setDefinition(latest.definition as Recipe);
                      setSaved(canonical(latest.definition));
                    }
                  }}
                >
                  {copy(
                    locale,
                    "Discard recovery",
                    "Ignorer la reprise",
                    "تجاهل الاستعادة",
                  )}
                </button>
              </div>
            ) : null}
            {problems.length ? (
              <div className={css.error}>
                <ul>
                  {problems.map((p, i) => (
                    <li key={i}>
                      <b>{p.id}</b> · {p.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
        {!loaded ? (
          <div className={css.skeleton}>
            <Busy />
          </div>
        ) : pane === "journey" || pane === "inputs" ? (
          <div
            className={css.studioGrid}
            style={
              {
                "--workflowWidth": panelSize.left + "px",
                "--inspectorWidth": panelSize.right + "px",
                gridTemplateColumns:
                  !showLeft && !showRight
                    ? "minmax(0,1fr)"
                    : !showLeft
                      ? "minmax(360px,1fr) 330px"
                      : !showRight
                        ? "300px minmax(0,1fr)"
                        : undefined,
              } as CSSProperties
            }
          >
            {showLeft ? (
              <section className={css.workflow}>
                <header className={css.workflowHead}>
                  <span>
                    <Workflow size={13} />{" "}
                    {copy(locale, "Workflow", "Parcours", "مسار العمل")}
                  </span>
                  <select
                    className={css.input}
                    style={{ width: 110, minHeight: 27 }}
                    aria-label="Workflow filter"
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                  >
                    <option value="all">
                      {copy(locale, "All", "Tout", "الكل")}
                    </option>
                    <option value="journey">
                      {copy(locale, "Actions", "Actions", "الإجراءات")}
                    </option>
                    <option value="logic">
                      {copy(locale, "Logic", "Logique", "المنطق")}
                    </option>
                    <option value="fields">
                      {copy(locale, "Fields", "Champs", "الحقول")}
                    </option>
                  </select>
                </header>
                <div className={css.stepList}>
                  <button
                    className={css.step}
                    aria-selected={selected === rootId}
                    onClick={() => setSelected(rootId)}
                  >
                    <span className={css.stepIcon}>
                      <Globe2 size={13} />
                    </span>
                    <span>
                      <strong className={css.stepTitle}>
                        {copy(
                          locale,
                          "Recipe identity",
                          "Identité de la recette",
                          "هوية الوصفة",
                        )}
                      </strong>
                      <small className={css.stepMeta}>
                        {text(meta.name) || definition.key}
                      </small>
                    </span>
                  </button>
                  {ordered
                    .filter(
                      ({ row: r }) =>
                        scope === "all" ||
                        (scope === "journey" &&
                          ["step", "loop"].includes(r.type)) ||
                        (scope === "logic" &&
                          ["variable", "condition", "block", "label"].includes(
                            r.type,
                          )) ||
                        (scope === "fields" && r.type === "field"),
                    )
                    .map(({ row: r, depth }, index) => (
                      <button
                        key={r.id}
                        className={css.step}
                        style={{
                          marginInlineStart: Math.min(depth, 4) * 9,
                          width: `calc(100% - ${Math.min(depth, 4) * 9}px)`,
                        }}
                        aria-selected={r.id === selected}
                        onClick={() => setSelected(r.id)}
                      >
                        <span className={css.stepIcon}>
                          {r.type === "loop" ? (
                            <Repeat2 size={13} />
                          ) : r.type === "field" ? (
                            <FileInput size={13} />
                          ) : r.type === "variable" ||
                            r.type === "condition" ? (
                            <Braces size={13} />
                          ) : r.type === "label" ? (
                            <Tag size={13} />
                          ) : (
                            <Play size={12} />
                          )}
                        </span>
                        <span style={{ minWidth: 0 }}>
                          <strong className={css.stepTitle}>
                            {text(
                              r.data.label || r.data.name || r.data.destination,
                            ) ||
                              actionLabel(
                                locale,
                                text(r.data.action || r.data.mode || r.type),
                              )}
                          </strong>
                          <small className={css.stepMeta}>
                            {r.id} ·{" "}
                            {text(record(r.data.target).value) ||
                              text(r.data.value) ||
                              r.type}
                          </small>
                        </span>
                        <span className={css.stepNumber}>{index + 1}</span>
                      </button>
                    ))}
                </div>
                <div className={css.addRow}>
                  {[
                    "step",
                    "loop",
                    "field",
                    "variable",
                    "condition",
                    "block",
                    "label",
                  ].map((t) => (
                    <button
                      key={t}
                      className={css.mini}
                      disabled={!canEdit}
                      onClick={() => add(t)}
                    >
                      <Plus size={10} />
                      {t}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                minHeight: 0,
                minWidth: 0,
              }}
            >
              {sourceForm ? (
                <div className={css.inspector} style={{ border: 0, flex: 1 }}>
                  <SourceForm
                    locale={locale}
                    onSaved={(r) => {
                      setSources((s) => [...s.filter((x) => x.id !== r.id), r]);
                      setSourceId(text(r.id));
                      setSourceForm(false);
                    }}
                  />
                </div>
              ) : pane === "inputs" ? (
                <section
                  className={css.inspector}
                  style={{ border: 0, flex: 1 }}
                >
                  <h3>
                    {copy(
                      locale,
                      "Mission input preview",
                      "Aperçu des entrées de mission",
                      "معاينة مدخلات المهمة",
                    )}
                  </h3>
                  <VariableInputs
                    recipe={definition}
                    value={variables}
                    onChange={setVariables}
                    locale={locale}
                  />
                  <div className={css.callout} style={{ marginTop: 18 }}>
                    {copy(
                      locale,
                      "Use {{variable}} in actions and typed references in conditions. startUrl is supplied for each starting route.",
                      "Utilisez {{variable}} dans les actions et des références typées dans les conditions. startUrl est fourni pour chaque route initiale.",
                      "استخدم {{variable}} في الإجراءات والمراجع ذات الأنواع في الشروط. يُمرّر startUrl لكل رابط بداية.",
                    )}
                  </div>
                </section>
              ) : (
                <BrowserViewport
                  key={sourceId + ":" + session}
                  locale={locale}
                  sourceId={sourceId}
                  profileId={profileId}
                  recipeId={text(identity.id)}
                  initialUrl={
                    text(source?.endpoint) ||
                    (Array.isArray(meta.startUrls)
                      ? text(meta.startUrls[0])
                      : "")
                  }
                  initialSession={session || undefined}
                  canEdit={canEdit}
                  onSession={setSession}
                  onMark={setMarked}
                  onRecording={receiveRecording}
                  recipe={definition}
                  variables={variables}
                />
              )}
              {recorded.length && pane === "journey" ? (
                <div className={css.studioToolbar}>
                  <span className={css.muted}>
                    {recorded.length}{" "}
                    {copy(
                      locale,
                      "recorded actions",
                      "actions enregistrées",
                      "إجراء مسجل",
                    )}
                  </span>
                  <button
                    className={css.mini}
                    disabled={!canEdit}
                    onClick={useRecording}
                  >
                    <Plus size={12} />
                    {copy(
                      locale,
                      "Add recording to workflow",
                      "Ajouter le parcours enregistré",
                      "إضافة المسار المسجل",
                    )}
                  </button>
                </div>
              ) : null}
            </div>
            {showRight ? (
              <aside className={css.inspector}>
                {selected === rootId ? (
                  <div className={css.form}>
                    <Field
                      label={copy(
                        locale,
                        "Recipe name",
                        "Nom de la recette",
                        "اسم الوصفة",
                      )}
                    >
                      <input
                        value={text(meta.name)}
                        onChange={(e) => setMeta("name", e.target.value)}
                      />
                    </Field>
                    <Field
                      label={copy(
                        locale,
                        "Stable key",
                        "Clé stable",
                        "المفتاح الثابت",
                      )}
                    >
                      <input
                        value={definition.key}
                        disabled={!!identity.id}
                        onChange={(e) =>
                          update({ ...definition, key: e.target.value })
                        }
                      />
                    </Field>
                    <Field
                      label={copy(
                        locale,
                        "Purpose and assumptions",
                        "Objectif et hypothèses",
                        "الهدف والافتراضات",
                      )}
                    >
                      <textarea
                        rows={4}
                        value={text(meta.description)}
                        onChange={(e) => setMeta("description", e.target.value)}
                      />
                    </Field>
                    <button
                      className={css.secondary}
                      onClick={() => setPane("policy")}
                    >
                      <SlidersHorizontal size={13} />
                      {copy(
                        locale,
                        "Scope and execution controls",
                        "Périmètre et réglages",
                        "النطاق وإعدادات التنفيذ",
                      )}
                    </button>
                  </div>
                ) : row ? (
                  <>
                    <div className={css.row} style={{ marginBottom: 10 }}>
                      <button
                        className={css.iconButton}
                        aria-label="Move step up"
                        onClick={() => move(-1)}
                        disabled={!canEdit}
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        className={css.iconButton}
                        aria-label="Move step down"
                        onClick={() => move(1)}
                        disabled={!canEdit}
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        className={`${css.iconButton} ${css.danger}`}
                        aria-label="Delete selected step"
                        onClick={remove}
                        disabled={!canEdit}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <RowInspector
                      key={row.id}
                      row={row}
                      recipe={definition}
                      onChange={changeRow}
                      marked={marked}
                      locale={locale}
                      dictionaries={dictionaries}
                      taxonomy={taxonomy}
                      labels={labels}
                    />
                    {marked ? (
                      <div className={css.inlineCard} style={{ marginTop: 14 }}>
                        <strong>
                          {copy(
                            locale,
                            "Marked element",
                            "Élément repéré",
                            "العنصر المحدد",
                          )}
                        </strong>
                        <p className={css.muted}>{text(marked.text)}</p>
                        <code>{text(record(marked.target).value)}</code>
                        {entries(marked.repeating).map((candidate, i) => (
                          <button
                            key={i}
                            className={css.mini}
                            style={{ marginTop: 7, display: "flex" }}
                            onClick={() =>
                              setMarked({ ...marked, target: candidate.target })
                            }
                          >
                            {copy(
                              locale,
                              "Use repeating group",
                              "Utiliser le groupe répété",
                              "استخدام المجموعة المتكررة",
                            )}{" "}
                            · {text(candidate.count)} ·{" "}
                            {text(record(candidate.target).value)}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </>
                ) : null}
              </aside>
            ) : null}
          </div>
        ) : pane === "policy" ? (
          <div className={css.inspector} style={{ border: 0, flex: 1 }}>
            <div className={css.form}>
              <Field
                label={copy(
                  locale,
                  "Starting routes · one per line",
                  "Routes initiales · une par ligne",
                  "روابط البداية · رابط في كل سطر",
                )}
              >
                <textarea
                  dir="ltr"
                  rows={4}
                  value={lines(meta.startUrls)}
                  onChange={(e) => setMeta("startUrls", list(e.target.value))}
                />
              </Field>
              <Field
                label={copy(
                  locale,
                  "Allowed domains",
                  "Domaines autorisés",
                  "النطاقات المسموح بها",
                )}
              >
                <textarea
                  dir="ltr"
                  rows={4}
                  value={lines(meta.allowedDomains)}
                  onChange={(e) =>
                    setMeta("allowedDomains", list(e.target.value))
                  }
                />
              </Field>
              <Field
                label={copy(
                  locale,
                  "Include route globs · optional",
                  "Routes incluses · facultatif",
                  "أنماط الروابط المضمّنة · اختياري",
                )}
              >
                <textarea
                  rows={3}
                  dir="ltr"
                  value={lines(meta.includeRoutes)}
                  onChange={(e) =>
                    setMeta("includeRoutes", list(e.target.value))
                  }
                />
              </Field>
              <Field
                label={copy(
                  locale,
                  "Exclude route globs",
                  "Routes exclues",
                  "أنماط الروابط المستبعدة",
                )}
              >
                <textarea
                  rows={3}
                  dir="ltr"
                  value={lines(meta.excludeRoutes)}
                  onChange={(e) =>
                    setMeta("excludeRoutes", list(e.target.value))
                  }
                />
              </Field>
              <Field
                label={copy(
                  locale,
                  "Approved read-only POST routes",
                  "Routes POST de recherche autorisées",
                  "روابط POST المصرّح بها للبحث فقط",
                )}
                hint={copy(
                  locale,
                  "Explicit source review is required. Application and messaging submissions remain outside this engine.",
                  "Validation explicite de la source requise. Les candidatures et messages ne relèvent pas de ce moteur.",
                  "تتطلب مراجعة صريحة للمصدر. لا يشمل المحرك إرسال الطلبات أو الرسائل.",
                )}
              >
                <textarea
                  rows={3}
                  dir="ltr"
                  value={lines(meta.readOnlyPostRoutes)}
                  onChange={(e) =>
                    setMeta("readOnlyPostRoutes", list(e.target.value))
                  }
                />
              </Field>
              <Field
                label={copy(
                  locale,
                  "Required extracted fields",
                  "Champs extraits obligatoires",
                  "الحقول المستخرجة الإلزامية",
                )}
              >
                <div className={css.row}>
                  {registry.fields.map((k) => (
                    <label className={css.check} key={k}>
                      <input
                        type="checkbox"
                        checked={
                          Array.isArray(meta.requiredFields) &&
                          meta.requiredFields.includes(k)
                        }
                        onChange={(e) =>
                          setMeta(
                            "requiredFields",
                            e.target.checked
                              ? [
                                  ...(Array.isArray(meta.requiredFields)
                                    ? meta.requiredFields
                                    : []),
                                  k,
                                ]
                              : (Array.isArray(meta.requiredFields)
                                  ? meta.requiredFields
                                  : []
                                ).filter((x) => x !== k),
                          )
                        }
                      />
                      {k}
                    </label>
                  ))}
                </div>
              </Field>
              <Field
                label={copy(
                  locale,
                  "Execution mode",
                  "Mode d’exécution",
                  "وضع التنفيذ",
                )}
              >
                <select
                  value={text(meta.mode) || "browser"}
                  onChange={(e) => setMeta("mode", e.target.value)}
                >
                  <option value="browser">
                    {copy(
                      locale,
                      "Interactive browser",
                      "Navigateur interactif",
                      "متصفح تفاعلي",
                    )}
                  </option>
                  <option value="http">
                    HTTP ·{" "}
                    {copy(
                      locale,
                      "Static pages",
                      "Pages statiques",
                      "صفحات ثابتة",
                    )}
                  </option>
                </select>
              </Field>
              <label className={css.check}>
                <input
                  type="checkbox"
                  checked={meta.exampleOnly === true}
                  onChange={(e) => setMeta("exampleOnly", e.target.checked)}
                />
                {copy(
                  locale,
                  "Illustrative example only · cannot activate",
                  "Exemple illustratif uniquement · activation interdite",
                  "مثال توضيحي فقط · لا يمكن تفعيله",
                )}
              </label>
            </div>
            <div className={css.subheading}>
              <h3>
                {copy(
                  locale,
                  "Recipe execution overrides",
                  "Réglages propres à la recette",
                  "إعدادات خاصة بالوصفة",
                )}
              </h3>
            </div>
            <ControlsPanel
              locale={locale}
              value={record(meta.controls)}
              overrides
              onChange={(v) => setMeta("controls", v)}
            />
          </div>
        ) : pane === "versions" ? (
          <div className={css.inspector} style={{ border: 0, flex: 1 }}>
            <div className={css.titlebar}>
              <h3>
                {copy(
                  locale,
                  "Immutable recipe revisions",
                  "Révisions immuables",
                  "نسخ وصفات غير قابلة للاستبدال",
                )}
              </h3>
              <select
                className={css.input}
                style={{ width: 230 }}
                value={compareRevision}
                onChange={(e) => setCompareRevision(Number(e.target.value))}
              >
                <option value={0}>
                  {copy(
                    locale,
                    "Compare a revision…",
                    "Comparer une révision…",
                    "مقارنة نسخة…",
                  )}
                </option>
                {versions.map((v) => (
                  <option key={Number(v.revision)} value={Number(v.revision)}>
                    r{Number(v.revision)} ·{" "}
                    {v.verified_at ? "verified" : "draft"}
                  </option>
                ))}
              </select>
            </div>
            <div className={css.table}>
              <table>
                <thead>
                  <tr>
                    <th>Revision</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Hash</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map((v) => (
                    <tr key={Number(v.revision)}>
                      <td>r{Number(v.revision)}</td>
                      <td>
                        <Status
                          value={
                            identity.active_revision === v.revision
                              ? "active"
                              : v.verified_at
                                ? "verified"
                                : "draft"
                          }
                        />
                      </td>
                      <td>{text(v.created_at)}</td>
                      <td>
                        <code>{text(v.hash).slice(0, 16)}</code>
                      </td>
                      <td>
                        <button
                          className={css.mini}
                          onClick={() => {
                            if (
                              !dirty ||
                              window.confirm(
                                copy(
                                  locale,
                                  "Replace this local draft with the selected revision?",
                                  "Remplacer ce brouillon local par la révision sélectionnée ?",
                                  "استبدال المسودة المحلية بالنسخة المحددة؟",
                                ),
                              )
                            ) {
                              update(v.definition as Recipe);
                              setSelected(recipeRootId(v.definition as Recipe));
                              setPane("journey");
                            }
                          }}
                        >
                          {copy(
                            locale,
                            "Restore as draft",
                            "Restaurer en brouillon",
                            "استعادة كمسودة",
                          )}
                        </button>
                        <button
                          className={css.mini}
                          onClick={() =>
                            void download("export", {
                              recipeId: identity.id,
                              revision: v.revision,
                            })
                          }
                        >
                          <Download size={12} />
                          CSV
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {compareRevision ? (
              <div className={css.diff} style={{ marginTop: 15 }}>
                <section>
                  <h4>r{compareRevision}</h4>
                  <pre>
                    {JSON.stringify(
                      versions.find((v) => v.revision === compareRevision)
                        ?.definition,
                      null,
                      2,
                    )}
                  </pre>
                </section>
                <section>
                  <h4>
                    {copy(
                      locale,
                      "Current draft",
                      "Brouillon courant",
                      "المسودة الحالية",
                    )}
                  </h4>
                  <pre>{JSON.stringify(definition, null, 2)}</pre>
                </section>
              </div>
            ) : null}
          </div>
        ) : (
          <div className={css.inspector} style={{ border: 0, flex: 1 }}>
            <div className={css.split}>
              <section>
                <h3>
                  {copy(
                    locale,
                    "Verify against the actual source",
                    "Vérifier sur la source réelle",
                    "التحقق على المصدر الفعلي",
                  )}
                </h3>
                <VariableInputs
                  recipe={definition}
                  value={variables}
                  onChange={setVariables}
                  locale={locale}
                />
                <div className={css.callout} style={{ marginTop: 15 }}>
                  {copy(
                    locale,
                    "Save the draft, choose the source, then run verification. A real completed test with extracted records is required before activation.",
                    "Enregistrez le brouillon, choisissez la source puis lancez le test. Un test réel terminé avec des données extraites est obligatoire avant activation.",
                    "احفظ المسودة واختر المصدر ثم شغّل التحقق. يلزم اختبار فعلي مكتمل بسجلات مستخرجة قبل التفعيل.",
                  )}
                </div>
                {testMission ? (
                  <div className={css.inlineCard} style={{ marginTop: 15 }}>
                    <Status value={testMission.state} />
                    <p className={css.muted}>{text(testMission.id)}</p>
                    <div className={css.progressRows}>
                      {Object.entries(record(testMission.robot_progress))
                        .filter(([, v]) => typeof v !== "object")
                        .map(([k, v]) => (
                          <div key={k}>
                            <small>{k}</small>
                            <bdi>{text(v)}</bdi>
                          </div>
                        ))}
                    </div>
                    {testMission.error_message ? (
                      <Notice error={text(testMission.error_message)} />
                    ) : null}
                    {onMission ? (
                      <button
                        className={css.secondary}
                        onClick={() => onMission(text(testMission.id))}
                      >
                        {copy(
                          locale,
                          "Inspect live mission",
                          "Inspecter la mission",
                          "فحص المهمة المباشرة",
                        )}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </section>
              <aside className={css.callout}>
                <CheckCircle2 size={20} />
                <h3>
                  {copy(
                    locale,
                    "Verification evidence",
                    "Preuve de vérification",
                    "دليل التحقق",
                  )}
                </h3>
                {latest?.verification ? (
                  <div className={css.progressRows}>
                    {Object.entries(record(latest.verification))
                      .filter(([, v]) => typeof v !== "object")
                      .map(([k, v]) => (
                        <div key={k}>
                          <small>{k}</small>
                          <bdi>{text(v)}</bdi>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p>
                    {copy(
                      locale,
                      "No verification receipt for this draft.",
                      "Aucune preuve de vérification pour ce brouillon.",
                      "لا يوجد إيصال تحقق لهذه المسودة.",
                    )}
                  </p>
                )}
              </aside>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
