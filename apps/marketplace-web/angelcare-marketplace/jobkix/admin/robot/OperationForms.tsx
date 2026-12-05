"use client";
import { useEffect, useState } from "react";
import {
  Play,
  CalendarClock,
  Save,
  Plus,
  Trash2,
  Eye,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  record,
  metadata,
  type Data,
  type Recipe,
} from "../../supply/robot/contracts";
import { read, readCatalogue, command, text, copy, entries, lines, list } from "./api";
import { Modal, Notice, Field, Status, css } from "./shared";
import { VariableInputs } from "./RecipeStudio";
import { ControlsPanel } from "./ControlsPanel";

function localDate(v: unknown) {
  if (!v) return "";
  const date = new Date(text(v));
  return Number.isNaN(date.getTime())
    ? ""
    : new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
}
export function MissionPlanner({
  locale,
  recipes,
  initialRecipe,
  initialSchedule,
  onClose,
  onCreated,
  scheduling = false,
}: {
  locale: string;
  recipes: Data[];
  initialRecipe?: string;
  initialSchedule?: Data;
  onClose: () => void;
  onCreated: (r: Data) => void;
  scheduling?: boolean;
}) {
  const s = initialSchedule || {},
    [recipeId, setRecipeId] = useState(initialRecipe || text(s.recipe_id)),
    [recipe, setRecipe] = useState<Data | null>(null),
    [versions, setVersions] = useState<Data[]>([]),
    [revision, setRevision] = useState(Number(s.revision) || 0),
    [sourceId, setSourceId] = useState(text(s.source_id)),
    [sources, setSources] = useState<Data[]>([]),
    [profiles, setProfiles] = useState<Data[]>([]),
    [profileId, setProfileId] = useState(text(s.profile_id)),
    [variables, setVariables] = useState<Data>(record(s.variables)),
    [overrides, setOverrides] = useState<Data>(record(s.controls)),
    [priority, setPriority] = useState(Number(s.priority ?? 50)),
    [test, setTest] = useState(false),
    [dueAt, setDueAt] = useState(""),
    [name, setName] = useState(text(s.name)),
    [enabled, setEnabled] = useState(s.enabled === true),
    [spec, setSpec] = useState<Data>({
      cadence: "interval",
      intervalMinutes: 60,
      timezone: "Africa/Casablanca",
      localTime: "09:00",
      weekdays: [1],
      monthDay: 1,
      missedPolicy: "once",
      overlap: "coalesce",
      blackouts: [],
      ...record(s.spec),
    }),
    [pane, setPane] = useState("mission"),
    [preview, setPreview] = useState<Data | null>(null),
    [times, setTimes] = useState<string[]>([]),
    [busy, setBusy] = useState(""),
    [error, setError] = useState<unknown>(),
    [confirmed, setConfirmed] = useState(false),
    [search, setSearch] = useState(""),
    [recipeSearch, setRecipeSearch] = useState(""),
    [catalogue, setCatalogue] = useState(recipes);
  useEffect(() => {
    const c = new AbortController();
    void readCatalogue("sources", {}, c.signal)
      .then((r) => setSources(entries(r.rows)))
      .catch((e) => {
        if (!c.signal.aborted) setError(e);
      });
    return () => c.abort();
  }, []);
  useEffect(() => {
    if (!recipeId) return;
    const c = new AbortController();
    void read("recipe", { id: recipeId }, c.signal)
      .then((r) => {
        const rr = record(r.recipe);
        setRecipe(rr);
        setCatalogue((items) =>
          items.some((x) => x.id === rr.id) ? items : [...items, rr],
        );
        setVersions(entries(r.versions));
        if (!initialSchedule || initialSchedule.recipe_id !== recipeId) {
          const pair=record(rr.r18_pair);
          setRevision(Number(rr.current_revision));
          setSourceId(Number(rr.r18_pair_count)===1?text(pair.source_id):"");
          setProfileId("");
          setTest(pair.lifecycle!=="production_ready");
          setVariables({});
        }
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e);
      });
    return () => c.abort();
  }, [recipeId, initialSchedule]);
  useEffect(() => {
    if (!sourceId) return;
    const c = new AbortController();
    void readCatalogue("profiles", { sourceId }, c.signal)
      .then((r) => setProfiles(entries(r.rows)))
      .catch((e) => {
        if (!c.signal.aborted) setError(e);
      });
    return () => c.abort();
  }, [sourceId]);
  useEffect(() => {
    setPreview(null);
    setConfirmed(false);
  }, [
    recipeId,
    revision,
    sourceId,
    profileId,
    variables,
    overrides,
    priority,
    test,
    dueAt,
    spec,
    name,
    enabled,
  ]);
  const selected = versions.find((v) => v.revision === revision),
    definition = selected?.definition as Recipe | undefined,
    base = {
      recipeId,
      revision,
      sourceId,
      profileId: profileId || null,
      variables,
      controls: overrides,
      priority,
      test,
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
    };
  async function inspect() {
    setBusy("preview");
    setError(undefined);
    try {
      const p = await command({ action: "mission.preview", ...base });
      setPreview(p);
      setConfirmed(false);
      if (scheduling) {
        const t = await command({ action: "schedule.preview", spec });
        setTimes(Array.isArray(t.times) ? (t.times as string[]) : []);
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  async function submit() {
    setBusy("save");
    setError(undefined);
    try {
      const r = await command(
        scheduling
          ? {
              action: "schedule.save",
              ...base,
              id: s.id || null,
              version: s.version || 0,
              name,
              enabled,
              spec,
            }
          : { action: "mission.launch", ...base },
      );
      onCreated(r);
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  const setSpecValue = (key: string, v: unknown) =>
    setSpec((x) => ({ ...x, [key]: v }));
  return (
    <Modal
      wide
      title={
        scheduling
          ? copy(
              locale,
              "Schedule a robot mission",
              "Planifier une mission robot",
              "جدولة مهمة روبوت",
            )
          : copy(
              locale,
              "Assign a robot mission",
              "Affecter une mission robot",
              "تعيين مهمة للروبوت",
            )
      }
      subtitle={copy(
        locale,
        "Pin a recipe, define the search inputs, inspect the effective plan, then launch.",
        "Fixez une version de recette, définissez les recherches, inspectez le plan effectif puis lancez.",
        "اختر نسخة الوصفة وحدّد مدخلات البحث وراجع الخطة الفعلية ثم شغّل المهمة.",
      )}
      onClose={onClose}
      footer={
        <>
          <span>
            {copy(
              locale,
              "Human publication approval remains mandatory.",
              "La validation humaine de publication reste obligatoire.",
              "تبقى الموافقة البشرية على النشر إلزامية.",
            )}
          </span>
          <button
            className={css.secondary}
            disabled={!recipeId || !sourceId || !revision || !!busy}
            onClick={() => void inspect()}
          >
            <Eye size={14} />
            {copy(
              locale,
              "Preview effective plan",
              "Prévisualiser le plan effectif",
              "معاينة الخطة الفعلية",
            )}
          </button>
          <button
            className={css.primary}
            disabled={
              !preview || !confirmed || !!busy || (scheduling && !name.trim())
            }
            onClick={() => void submit()}
          >
            {scheduling ? <CalendarClock size={14} /> : <Play size={14} />}{" "}
            {scheduling
              ? copy(
                  locale,
                  "Save schedule",
                  "Enregistrer la planification",
                  "حفظ الجدول",
                )
              : copy(
                  locale,
                  test ? "Launch verification" : "Launch mission",
                  test ? "Lancer la vérification" : "Lancer la mission",
                  test ? "بدء التحقق" : "بدء المهمة",
                )}
          </button>
        </>
      }
    >
      <Notice error={error} />
      <div className={css.tabs} role="tablist" style={{ marginBottom: 16 }}>
        {[
          [
            "mission",
            "Mission & inputs",
            "Mission et entrées",
            "المهمة والمدخلات",
          ],
          [
            "controls",
            "Execution controls",
            "Réglages d’exécution",
            "إعدادات التنفيذ",
          ],
          ...(scheduling
            ? [["schedule", "Schedule", "Planification", "الجدول"]]
            : []),
        ].map(([k, en, fr, ar]) => (
          <button
            key={k}
            role="tab"
            aria-selected={pane === k}
            onClick={() => setPane(k)}
          >
            {copy(locale, en, fr, ar)}
          </button>
        ))}
      </div>
      <div className={css.split}>
        <section>
          {pane === "controls" ? (
            <ControlsPanel
              locale={locale}
              value={overrides}
              overrides
              effective={record(preview?.controls)}
              onChange={setOverrides}
            />
          ) : pane === "schedule" ? (
            <div className={css.form}>
              <Field
                label={copy(
                  locale,
                  "Schedule name",
                  "Nom de planification",
                  "اسم الجدول",
                )}
              >
                <input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field
                label={copy(locale, "Recurrence", "Récurrence", "التكرار")}
              >
                <select
                  value={text(spec.cadence)}
                  onChange={(e) => setSpecValue("cadence", e.target.value)}
                >
                  {[
                    "interval",
                    "continuous",
                    "hourly",
                    "daily",
                    "weekly",
                    "monthly",
                    "cron",
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </Field>
              <Field
                label={copy(
                  locale,
                  "Timezone",
                  "Fuseau horaire",
                  "المنطقة الزمنية",
                )}
              >
                <input
                  value={text(spec.timezone)}
                  onChange={(e) => setSpecValue("timezone", e.target.value)}
                />
              </Field>
              {["interval", "continuous"].includes(text(spec.cadence)) ? (
                <Field
                  label={copy(
                    locale,
                    "Revisit interval · minutes",
                    "Intervalle de revisite · minutes",
                    "فاصل إعادة الزيارة · دقيقة",
                  )}
                  hint={copy(
                    locale,
                    "Fractions are supported. Actual scheduling lag is measured.",
                    "Les fractions sont admises. Le délai réel de lancement est mesuré.",
                    "تُقبل الكسور، ويُقاس تأخر الجدولة الفعلي.",
                  )}
                >
                  <input
                    type="number"
                    min={1 / 60}
                    step="any"
                    value={Number(spec.intervalMinutes)}
                    onChange={(e) =>
                      setSpecValue("intervalMinutes", Number(e.target.value))
                    }
                  />
                </Field>
              ) : null}
              {["daily", "weekly", "monthly"].includes(text(spec.cadence)) ? (
                <Field
                  label={copy(
                    locale,
                    "Local time",
                    "Heure locale",
                    "الوقت المحلي",
                  )}
                >
                  <input
                    type="time"
                    value={text(spec.localTime)}
                    onChange={(e) => setSpecValue("localTime", e.target.value)}
                  />
                </Field>
              ) : null}
              {spec.cadence === "weekly" ? (
                <Field
                  label={copy(
                    locale,
                    "Weekdays · Sunday = 0",
                    "Jours · dimanche = 0",
                    "الأيام · الأحد = 0",
                  )}
                >
                  <div className={css.row}>
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                      (day, i) => (
                        <label key={day} className={css.check}>
                          <input
                            type="checkbox"
                            checked={
                              Array.isArray(spec.weekdays) &&
                              spec.weekdays.includes(i)
                            }
                            onChange={(e) =>
                              setSpecValue(
                                "weekdays",
                                e.target.checked
                                  ? [
                                      ...(Array.isArray(spec.weekdays)
                                        ? spec.weekdays
                                        : []),
                                      i,
                                    ]
                                  : (Array.isArray(spec.weekdays)
                                      ? spec.weekdays
                                      : []
                                    ).filter((x) => x !== i),
                              )
                            }
                          />
                          {day}
                        </label>
                      ),
                    )}
                  </div>
                </Field>
              ) : null}
              {spec.cadence === "monthly" ? (
                <Field
                  label={copy(
                    locale,
                    "Day of month",
                    "Jour du mois",
                    "يوم الشهر",
                  )}
                >
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={Number(spec.monthDay)}
                    onChange={(e) =>
                      setSpecValue("monthDay", Number(e.target.value))
                    }
                  />
                </Field>
              ) : null}
              {spec.cadence === "cron" ? (
                <Field
                  label={copy(
                    locale,
                    "Cron · minute hour day month weekday",
                    "Cron · minute heure jour mois semaine",
                    "Cron · دقيقة ساعة يوم شهر يوم الأسبوع",
                  )}
                >
                  <input
                    dir="ltr"
                    value={text(spec.cron)}
                    placeholder="*/10 * * * *"
                    onChange={(e) => setSpecValue("cron", e.target.value)}
                  />
                </Field>
              ) : null}
              <Field
                label={copy(
                  locale,
                  "Start date · optional",
                  "Date de début · facultative",
                  "تاريخ البدء · اختياري",
                )}
              >
                <input
                  type="datetime-local"
                  value={localDate(spec.startsAt)}
                  onChange={(e) =>
                    setSpecValue(
                      "startsAt",
                      e.target.value
                        ? new Date(e.target.value).toISOString()
                        : null,
                    )
                  }
                />
              </Field>
              <Field
                label={copy(
                  locale,
                  "End date · optional",
                  "Date de fin · facultative",
                  "تاريخ الانتهاء · اختياري",
                )}
              >
                <input
                  type="datetime-local"
                  value={localDate(spec.endsAt)}
                  onChange={(e) =>
                    setSpecValue(
                      "endsAt",
                      e.target.value
                        ? new Date(e.target.value).toISOString()
                        : null,
                    )
                  }
                />
              </Field>
              <Field
                label={copy(
                  locale,
                  "Schedule recovery attempts",
                  "Tentatives de reprise de planification",
                  "محاولات استعادة الجدول",
                )}
              >
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={Number(spec.retryLimit ?? 2)}
                  onChange={(e) =>
                    setSpecValue("retryLimit", Number(e.target.value))
                  }
                />
              </Field>
              <Field
                label={copy(
                  locale,
                  "Missed occurrence",
                  "Exécution manquée",
                  "عند تفويت موعد",
                )}
              >
                <select
                  value={text(spec.missedPolicy)}
                  onChange={(e) => setSpecValue("missedPolicy", e.target.value)}
                >
                  <option value="once">
                    {copy(
                      locale,
                      "Recover once",
                      "Rattraper une fois",
                      "التعويض مرة واحدة",
                    )}
                  </option>
                  <option value="skip">
                    {copy(
                      locale,
                      "Skip missed run",
                      "Ignorer l’exécution manquée",
                      "تخطي الموعد الفائت",
                    )}
                  </option>
                </select>
              </Field>
              <Field
                label={copy(
                  locale,
                  "Overlapping work",
                  "Travaux simultanés",
                  "تداخل المهام",
                )}
              >
                <select
                  value={text(spec.overlap)}
                  onChange={(e) => setSpecValue("overlap", e.target.value)}
                >
                  <option value="coalesce">
                    {copy(
                      locale,
                      "Coalesce into active work",
                      "Regrouper avec le travail actif",
                      "الدمج مع المهمة الجارية",
                    )}
                  </option>
                  <option value="skip">
                    {copy(
                      locale,
                      "Skip overlapping occurrence",
                      "Ignorer le lancement simultané",
                      "تخطي الموعد المتداخل",
                    )}
                  </option>
                </select>
              </Field>
              <div className={css.span}>
                <div className={css.subheading}>
                  <h3>
                    {copy(
                      locale,
                      "Blackout periods",
                      "Périodes d’arrêt",
                      "فترات التوقف",
                    )}
                  </h3>
                  <button
                    className={css.mini}
                    onClick={() =>
                      setSpecValue("blackouts", [
                        ...entries(spec.blackouts),
                        { from: "", to: "" },
                      ])
                    }
                  >
                    <Plus size={12} />
                    {copy(locale, "Add", "Ajouter", "إضافة")}
                  </button>
                </div>
                {entries(spec.blackouts).map((b, i) => (
                  <div key={i} className={css.row} style={{ marginBottom: 8 }}>
                    <input
                      className={css.input}
                      type="datetime-local"
                      value={localDate(b.from)}
                      onChange={(e) =>
                        setSpecValue(
                          "blackouts",
                          entries(spec.blackouts).map((v, j) =>
                            i === j
                              ? {
                                  ...v,
                                  from: e.target.value
                                    ? new Date(e.target.value).toISOString()
                                    : "",
                                }
                              : v,
                          ),
                        )
                      }
                    />
                    <input
                      className={css.input}
                      type="datetime-local"
                      value={localDate(b.to)}
                      onChange={(e) =>
                        setSpecValue(
                          "blackouts",
                          entries(spec.blackouts).map((v, j) =>
                            i === j
                              ? {
                                  ...v,
                                  to: e.target.value
                                    ? new Date(e.target.value).toISOString()
                                    : "",
                                }
                              : v,
                          ),
                        )
                      }
                    />
                    <button
                      className={css.iconButton}
                      aria-label="Remove blackout"
                      onClick={() =>
                        setSpecValue(
                          "blackouts",
                          entries(spec.blackouts).filter((_, j) => i !== j),
                        )
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <label className={`${css.check} ${css.span}`}>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                />
                {copy(
                  locale,
                  "Enable after saving · requires a verified active recipe and approved source",
                  "Activer après enregistrement · recette active vérifiée et source autorisée requises",
                  "التفعيل بعد الحفظ · يتطلب وصفة نشطة متحققاً منها ومصدراً معتمداً",
                )}
              </label>
            </div>
          ) : (
            <>
              <div className={css.form}>
                <Field
                  label={copy(
                    locale,
                    "Find a saved recipe",
                    "Trouver une recette",
                    "البحث عن وصفة",
                  )}
                >
                  <div className={css.row}>
                    <input
                      className={css.input}
                      value={recipeSearch}
                      onChange={(e) => setRecipeSearch(e.target.value)}
                    />
                    <button
                      className={css.mini}
                      onClick={() =>
                        void readCatalogue("recipes", { q: recipeSearch })
                          .then((r) =>
                            setCatalogue([
                              ...entries(r.rows),
                              ...(recipe &&
                              !entries(r.rows).some((x) => x.id === recipe.id)
                                ? [recipe]
                                : []),
                            ]),
                          )
                          .catch(setError)
                      }
                    >
                      {copy(locale, "Find", "Trouver", "بحث")}
                    </button>
                  </div>
                </Field>
                <Field
                  label={copy(
                    locale,
                    "Saved recipe",
                    "Recette enregistrée",
                    "الوصفة المحفوظة",
                  )}
                >
                  <select
                    value={recipeId}
                    onChange={(e) => setRecipeId(e.target.value)}
                  >
                    <option value="">—</option>
                    {catalogue.map((r) => (
                      <option value={text(r.id)} key={text(r.id)}>
                        {text(r.name)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label={copy(
                    locale,
                    "Pinned revision",
                    "Révision fixée",
                    "النسخة المثبّتة",
                  )}
                >
                  <select
                    value={revision}
                    onChange={(e) => setRevision(Number(e.target.value))}
                  >
                    <option value={0}>—</option>
                    {versions.map((v) => (
                      <option
                        key={Number(v.revision)}
                        value={Number(v.revision)}
                      >
                        r{Number(v.revision)} ·{" "}
                        {v.verified_at ? "verified" : "draft"}
                        {recipe?.active_revision === v.revision
                          ? " · active"
                          : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label={copy(
                    locale,
                    "Approved source",
                    "Source autorisée",
                    "المصدر المعتمد",
                  )}
                >
                  <select
                    value={sourceId}
                    onChange={(e) => {
                      setSourceId(e.target.value);
                      setProfileId("");
                    }}
                  >
                    <option value="">—</option>
                    {sources
                      .filter((x) => (x.approved === true && x.enabled === true) || x.id===sourceId)
                      .map((r) => (
                        <option key={text(r.id)} value={text(r.id)}>
                          {text(r.name)}{r.approved!==true||r.enabled!==true?" · "+copy(locale,"Disabled","Désactivée","معطل"):""}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field
                  label={copy(
                    locale,
                    "Browser profile",
                    "Profil navigateur",
                    "ملف المتصفح",
                  )}
                >
                  <select
                    value={profileId}
                    onChange={(e) => setProfileId(e.target.value)}
                  >
                    <option value="">
                      {copy(
                        locale,
                        "Isolated session",
                        "Session isolée",
                        "جلسة معزولة",
                      )}
                    </option>
                    {profiles.map((p) => (
                      <option value={text(p.id)} key={text(p.id)}>
                        {text(p.name)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label={copy(
                    locale,
                    "Find a source",
                    "Rechercher une source",
                    "البحث عن مصدر",
                  )}
                >
                  <div className={css.row}>
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          void readCatalogue("sources", { q: search })
                            .then((r) => setSources(entries(r.rows)))
                            .catch(setError);
                      }}
                    />
                    <button
                      className={css.mini}
                      onClick={() =>
                        void readCatalogue("sources", { q: search })
                          .then((r) => setSources(entries(r.rows)))
                          .catch(setError)
                      }
                    >
                      {copy(locale, "Find", "Chercher", "بحث")}
                    </button>
                  </div>
                </Field>
                <Field
                  label={copy(
                    locale,
                    "Priority · 0–100",
                    "Priorité · 0–100",
                    "الأولوية · 0–100",
                  )}
                >
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={priority}
                    onChange={(e) => setPriority(Number(e.target.value))}
                  />
                </Field>
                {!scheduling ? (
                  <>
                    <Field
                      label={copy(
                        locale,
                        "Run no earlier than · optional",
                        "Ne pas lancer avant · facultatif",
                        "عدم البدء قبل · اختياري",
                      )}
                    >
                      <input
                        type="datetime-local"
                        value={dueAt}
                        onChange={(e) => setDueAt(e.target.value)}
                      />
                    </Field>
                    <label className={css.check}>
                      <input
                        type="checkbox"
                        checked={test}
                        onChange={(e) => setTest(e.target.checked)}
                      />
                      {copy(
                        locale,
                        "Verification only · collect test evidence, no offer insertion",
                        "Vérification uniquement · preuves de test, sans insertion d’offres",
                        "تحقق فقط · جمع أدلة الاختبار دون إدراج وظائف",
                      )}
                    </label>
                  </>
                ) : (
                  <Field
                    label={copy(
                      locale,
                      "Schedule name",
                      "Nom de planification",
                      "اسم الجدول",
                    )}
                  >
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Field>
                )}
              </div>
              {definition ? (
                <>
                  <div className={css.subheading}>
                    <h3>
                      {copy(
                        locale,
                        "Search inputs",
                        "Entrées de recherche",
                        "مدخلات البحث",
                      )}
                    </h3>
                  </div>
                  <VariableInputs
                    recipe={definition}
                    value={variables}
                    onChange={setVariables}
                    locale={locale}
                  />
                  <div className={css.inlineCard} style={{ marginTop: 15 }}>
                    <h4>
                      {copy(
                        locale,
                        "Configured starting routes",
                        "Routes initiales configurées",
                        "روابط البداية المهيّأة",
                      )}
                    </h4>
                    <p
                      className={css.muted}
                      dir="ltr"
                      style={{ whiteSpace: "pre-wrap" }}
                    >
                      {lines(metadata(definition).startUrls)}
                    </p>
                  </div>
                </>
              ) : null}
            </>
          )}
        </section>
        <aside>
          <div className={css.callout}>
            <ShieldCheck size={20} />
            <h3>
              {copy(
                locale,
                "Effective execution plan",
                "Plan d’exécution effectif",
                "خطة التنفيذ الفعلية",
              )}
            </h3>
            {preview ? (
              <>
                <Status value={preview.verification ? "verified" : "draft"} />
                <div className={css.progressRows}>
                  <div>
                    <small>Revision</small>
                    <bdi>r{revision}</bdi>
                  </div>
                  <div>
                    <small>Source</small>
                    <strong>{text(record(preview.source).name)}</strong>
                  </div>
                  <div>
                    <small>Hash</small>
                    <code>{text(preview.hash).slice(0, 14)}</code>
                  </div>
                  <div>
                    <small>Priority</small>
                    <bdi>{priority}</bdi>
                  </div>
                </div>
                {record(preview.controls).globalPause === true ? (
                  <Notice
                    error={copy(
                      locale,
                      "Global pause is enabled. The mission will remain queued until an operator resumes the pool.",
                      "La pause générale est active. La mission restera en file jusqu’à la reprise du pool.",
                      "الإيقاف العام مفعّل. ستبقى المهمة في الطابور حتى استئناف مجموعة العمال.",
                    )}
                  />
                ) : null}
                <label className={css.check} style={{ marginTop: 12 }}>
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  {copy(
                    locale,
                    "I reviewed the source, inputs and effective controls.",
                    "J’ai vérifié la source, les entrées et les réglages effectifs.",
                    "راجعت المصدر والمدخلات والإعدادات الفعلية.",
                  )}
                </label>
                <details style={{ marginTop: 12 }}>
                  <summary>
                    {copy(
                      locale,
                      "Effective settings",
                      "Réglages effectifs",
                      "الإعدادات الفعلية",
                    )}
                  </summary>
                  <div className={css.progressRows}>
                    {Object.entries(record(preview.controls)).map(([k, v]) => (
                      <div key={k}>
                        <small>{k}</small>
                        <bdi>{v === null ? "—" : text(v)}</bdi>
                      </div>
                    ))}
                  </div>
                </details>
                {times.length ? (
                  <>
                    <h4>
                      {copy(
                        locale,
                        "Next occurrences",
                        "Prochaines exécutions",
                        "المواعيد التالية",
                      )}
                    </h4>
                    <ol className={css.muted}>
                      {times.map((t) => (
                        <li key={t}>
                          <bdi>{t}</bdi>
                        </li>
                      ))}
                    </ol>
                  </>
                ) : null}
              </>
            ) : (
              <p>
                {copy(
                  locale,
                  "Preview first to see the resolved variables, source scope and actual settings.",
                  "Prévisualisez pour voir les variables résolues, le périmètre et les réglages réels.",
                  "ابدأ بالمعاينة لرؤية المتغيرات والنطاق والإعدادات الفعلية.",
                )}
              </p>
            )}
          </div>
        </aside>
      </div>
    </Modal>
  );
}

export function ProfileForm({
  locale,
  sources,
  initial = {},
  onClose,
  onSaved,
}: {
  locale: string;
  sources: Data[];
  initial?: Data;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(text(initial.name)),
    [sourceId, setSourceId] = useState(text(initial.source_id)),
    [config, setConfig] = useState<Data>({
      viewportWidth: 1440,
      viewportHeight: 900,
      locale: "en-GB",
      timezone: "Africa/Casablanca",
      sessionIdleMinutes: 20,
      ...record(initial.config),
    }),
    [error, setError] = useState<unknown>(),
    [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setError(undefined);
    try {
      await command({
        action: "profile.save",
        id: initial.id || null,
        version: initial.version || 0,
        name,
        sourceId,
        config,
      });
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
        "Browser profile",
        "Profil navigateur",
        "ملف المتصفح",
      )}
      onClose={onClose}
      footer={
        <>
          <span>
            {copy(
              locale,
              "Cookies and credentials are stored privately by the worker.",
              "Cookies et identifiants restent privés dans le worker.",
              "تُحفظ ملفات الارتباط وبيانات الاعتماد بشكل خاص لدى العامل.",
            )}
          </span>
          <button
            className={css.primary}
            disabled={busy || !sourceId || name.length < 3}
            onClick={() => void save()}
          >
            <Save size={14} />
            {copy(locale, "Save profile", "Enregistrer le profil", "حفظ الملف")}
          </button>
        </>
      }
    >
      <Notice error={error} />
      <div className={css.form}>
        <Field
          label={copy(locale, "Profile name", "Nom du profil", "اسم الملف")}
        >
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field
          label={copy(
            locale,
            "Bound source",
            "Source associée",
            "المصدر المرتبط",
          )}
        >
          <select
            value={sourceId}
            disabled={!!initial.id}
            onChange={(e) => setSourceId(e.target.value)}
          >
            <option value="">—</option>
            {sources.map((s) => (
              <option value={text(s.id)} key={text(s.id)}>
                {text(s.name)}
              </option>
            ))}
          </select>
        </Field>
        {Object.entries(config).map(([k, v]) => (
          <Field label={k} key={k}>
            <input
              type={typeof v === "number" ? "number" : "text"}
              value={text(v)}
              onChange={(e) =>
                setConfig((x) => ({
                  ...x,
                  [k]:
                    typeof v === "number"
                      ? Number(e.target.value)
                      : e.target.value,
                }))
              }
            />
          </Field>
        ))}
      </div>
      <div className={css.noticeLine} style={{ marginTop: 15 }}>
        {copy(
          locale,
          "A profile is exclusive to one active browser session. Reuse it by selecting it in teaching or a mission.",
          "Un profil est réservé à une seule session active. Sélectionnez-le pendant l’apprentissage ou dans une mission.",
          "يُحجز الملف لجلسة متصفح نشطة واحدة. اختره عند التعليم أو تعيين المهمة.",
        )}
      </div>
    </Modal>
  );
}

export function DictionaryForm({
  locale,
  initial = {},
  onClose,
  onSaved,
}: {
  locale: string;
  initial?: Data;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [key, setKey] = useState(text(initial.key)),
    [name, setName] = useState(text(initial.name)),
    [rows, setRows] = useState<
      { id: string; key: string; value: string; type: string }[]
    >(
      Object.entries(record(initial.entries)).map(([k, v]) => ({
        id: crypto.randomUUID(),
        key: k,
        value: text(v),
        type: typeof v,
      })),
    ),
    [error, setError] = useState<unknown>(),
    [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    setError(undefined);
    try {
      if (
        new Set(rows.map((r) => r.key)).size !== rows.length ||
        rows.some((r) => !r.key)
      )
        throw Error(
          copy(
            locale,
            "Each observed value needs a unique non-empty key.",
            "Chaque valeur observée doit avoir une clé unique non vide.",
            "تحتاج كل قيمة مرصودة إلى مفتاح فريد غير فارغ.",
          ),
        );
      await command({
        action: "dictionary.save",
        keyName: key,
        name,
        version: initial.version ?? null,
        entries: Object.fromEntries(
          rows.map((r) => [
            r.key,
            r.type === "number"
              ? Number(r.value)
              : r.type === "boolean"
                ? r.value === "true"
                : r.value,
          ]),
        ),
      });
      onSaved();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      wide
      title={copy(
        locale,
        "Extraction dictionary",
        "Dictionnaire d’extraction",
        "قاموس الاستخراج",
      )}
      subtitle={copy(
        locale,
        "Explicit observed-value mapping. No inferred or invented facts.",
        "Correspondances explicites de valeurs observées. Aucune donnée inventée.",
        "ربط صريح للقيم المرصودة دون استنتاج حقائق أو اختلاقها.",
      )}
      onClose={onClose}
      footer={
        <>
          <span>
            {rows.length} {copy(locale, "mappings", "correspondances", "ربط")}
          </span>
          <button
            className={css.primary}
            disabled={busy || !key || !name}
            onClick={() => void save()}
          >
            <Save size={14} />
            {copy(
              locale,
              "Save dictionary",
              "Enregistrer le dictionnaire",
              "حفظ القاموس",
            )}
          </button>
        </>
      }
    >
      <Notice error={error} />
      <div className={css.form}>
        <Field
          label={copy(locale, "Stable key", "Clé stable", "المفتاح الثابت")}
        >
          <input
            value={key}
            disabled={!!initial.key}
            onChange={(e) => setKey(e.target.value)}
          />
        </Field>
        <Field label={copy(locale, "Name", "Nom", "الاسم")}>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>
      <div className={css.table} style={{ marginTop: 15 }}>
        <table>
          <thead>
            <tr>
              <th>
                {copy(
                  locale,
                  "Observed source value",
                  "Valeur observée",
                  "القيمة المرصودة",
                )}
              </th>
              <th>Type</th>
              <th>
                {copy(
                  locale,
                  "Normalised value",
                  "Valeur normalisée",
                  "القيمة الموحّدة",
                )}
              </th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>
                  <input
                    className={css.input}
                    value={r.key}
                    onChange={(e) =>
                      setRows((v) =>
                        v.map((x, j) =>
                          i === j ? { ...x, key: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </td>
                <td>
                  <select
                    className={css.input}
                    value={r.type}
                    onChange={(e) =>
                      setRows((v) =>
                        v.map((x, j) =>
                          i === j ? { ...x, type: e.target.value } : x,
                        ),
                      )
                    }
                  >
                    {["string", "number", "boolean"].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </td>
                <td>
                  {r.type === "boolean" ? (
                    <select
                      className={css.input}
                      value={r.value}
                      onChange={(e) =>
                        setRows((v) =>
                          v.map((x, j) =>
                            i === j ? { ...x, value: e.target.value } : x,
                          ),
                        )
                      }
                    >
                      <option value="true">true</option>
                      <option value="false">false</option>
                    </select>
                  ) : (
                    <input
                      className={css.input}
                      type={r.type === "number" ? "number" : "text"}
                      value={r.value}
                      onChange={(e) =>
                        setRows((v) =>
                          v.map((x, j) =>
                            i === j ? { ...x, value: e.target.value } : x,
                          ),
                        )
                      }
                    />
                  )}
                </td>
                <td>
                  <button
                    className={css.iconButton}
                    aria-label="Remove mapping"
                    onClick={() => setRows((v) => v.filter((_, j) => i !== j))}
                  >
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        className={css.secondary}
        style={{ marginTop: 12 }}
        onClick={() =>
          setRows((v) => [
            ...v,
            { id: crypto.randomUUID(), key: "", value: "", type: "string" },
          ])
        }
      >
        <Plus size={13} />
        {copy(
          locale,
          "Add observed value",
          "Ajouter une valeur observée",
          "إضافة قيمة مرصودة",
        )}
      </button>
    </Modal>
  );
}
