"use client";
import { useEffect, useRef, useState } from "react";
import {
  Save,
  ShieldCheck,
  RefreshCw,
  Pause,
  Play,
  Square,
  ExternalLink,
  Download,
} from "lucide-react";
import type { Locale } from "../../contracts";
import {
  record,
  canonical,
  metadata,
  type Recipe,
  type Data,
} from "../../supply/robot/contracts";
import { supplyPreview } from "../../supply/presentation";
import { publicHttpsUrl } from "../../supply/native-gate";
import { VacancyExperience } from "../../components/VacancyExperience";
import { TaxonomySelect } from "../../client/TaxonomySelect";
import { href } from "../../routes";
import { read, command, text, copy, entries, number, list } from "./api";
import { Modal, Notice, Status, Busy, Field, css } from "./shared";
import { BrowserViewport } from "./BrowserViewport";
import { ControlsPanel } from "./ControlsPanel";
import studioCss from "./operations-r3.module.css";
import {MissionSignalsR29} from "./MissionSignalsR29";
export function MissionInspector({
  id,
  locale,
  canEdit,
  onClose,
  onChanged,
  onResults,
}: {
  id: string;
  locale: string;
  canEdit: boolean;
  onClose: () => void;
  onChanged: () => void;
  onResults?: () => void;
}) {
  const [data, setData] = useState<Data>({}),
    [error, setError] = useState<unknown>(),
    [busy, setBusy] = useState(false),
    [pane, setPane] = useState("live"),
    [config, setConfig] = useState<Data | null>(null);
  const generation = useRef(0),
    mounted = useRef(true);
  async function load() {
    const g = ++generation.current;
    try {
      const r = await read("mission", { id });
      if (mounted.current && g === generation.current) {
        setData(r);
        setError(undefined);
      }
    } catch (e) {
      if (mounted.current) setError(e);
    }
  }
  useEffect(() => {
    mounted.current = true;
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      generation.current++;
    };
  }, [id]);
  async function act(action: string, extra: Data = {}) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await command({
        action,
        id,
        version: record(data.mission).robot_version,
        ...extra,
      });
      setConfig(null);
      await load();
      onChanged();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  const m = record(data.mission),
    progress = record(m.robot_progress),
    events = entries(data.events),
    terminal = [
      "completed",
      "cancelled",
      "failed",
      "partial",
      "paused",
      "blocked",
      "intervention_required",
    ].includes(text(m.state));
  return (
    <Modal
      wide
      title={copy(
        locale,
        "Mission control",
        "Contrôle de mission",
        "التحكم بالمهمة",
      )}
      subtitle={id}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <Status value={m.state} />
          <span style={{ marginInlineEnd: "auto" }}>
            {text(m.error_message)}
          </span>
          {canEdit ? (
            <>
              {["running", "queued"].includes(text(m.state)) ? (
                <button
                  className={css.secondary}
                  disabled={busy}
                  onClick={() => void act("mission.pause")}
                >
                  <Pause size={14} />
                  {copy(locale, "Pause", "Pause", "إيقاف مؤقت")}
                </button>
              ) : null}
              {[
                "paused",
                "blocked",
                "partial",
                "intervention_required",
                "failed",
              ].includes(text(m.state)) ? (
                <button
                  className={css.primary}
                  disabled={busy}
                  onClick={() =>
                    void act(
                      m.state === "failed" ? "mission.retry" : "mission.resume",
                    )
                  }
                >
                  <Play size={14} />
                  {copy(
                    locale,
                    "Resume checkpoint",
                    "Reprendre au point sauvegardé",
                    "استئناف نقطة الحفظ",
                  )}
                </button>
              ) : null}
              {!["completed", "cancelled"].includes(text(m.state)) ? (
                <button
                  className={css.secondary}
                  disabled={busy}
                  onClick={() => void act("mission.cancel")}
                >
                  <Square size={13} />
                  {copy(
                    locale,
                    "Cancel mission",
                    "Annuler la mission",
                    "إلغاء المهمة",
                  )}
                </button>
              ) : null}
            </>
          ) : null}
        </>
      }
    >
      <Notice error={error} />
      {!m.id ? (
        <Busy />
      ) : (
        <>
          <div className={css.metrics}>
            {[
              ["processed", "Processed", "Traitées", "المعالجة"],
              ["accepted", "Accepted", "Acceptées", "المقبولة"],
              ["rejected", "Rejected", "Rejetées", "المرفوضة"],
            ].map(([k, en, fr, ar]) => (
              <div className={css.metric} key={k}>
                <span>{copy(locale, en, fr, ar)}</span>
                {k==="accepted"&&onResults?<button className={css.mini} onClick={onResults}><strong>{number(m[k])}</strong> {copy(locale,"View results","Voir les résultats","عرض النتائج")}</button>:<strong>{number(m[k])}</strong>}
              </div>
            ))}
            <div className={css.metric}>
              <span>
                {copy(
                  locale,
                  "Current action",
                  "Action courante",
                  "الإجراء الجاري",
                )}
              </span>
              <strong style={{ fontSize: 15 }}>
                {text(progress.label || progress.step) || "—"}
              </strong>
              <small>{text(progress.url)}</small>
            </div>
          </div>
          <MissionSignalsR29 locale={locale} mission={m} commercial={record(data.commercial)} serverTime={text(data.serverTime)}/>
          <nav className={css.sectionList}>
            {onResults&&<button onClick={onResults}>{copy(locale,"Collected results","Résultats collectés","النتائج المجموعة")}</button>}
            {[
              [
                "live",
                "Live browser",
                "Navigateur en direct",
                "المتصفح المباشر",
              ],
              [
                "settings",
                "Effective settings",
                "Réglages effectifs",
                "الإعدادات الفعلية",
              ],
              [
                "events",
                "Recovery & audit",
                "Reprise et historique",
                "الاستعادة والسجل",
              ],
              ["checkpoint", "Checkpoint", "Point sauvegardé", "نقطة الحفظ"],
            ].map(([key, en, fr, ar]) => (
              <button
                key={key}
                aria-pressed={pane === key}
                onClick={() => setPane(key)}
              >
                {copy(locale, en, fr, ar)}
              </button>
            ))}
          </nav>
          {pane === "live" ? (
            <>
              {!terminal && m.state !== "queued" ? (
                metadata(m.robot_plan as Recipe).mode === "http" ? (
                  <div className={css.callout}>
                    <h3>
                      {copy(
                        locale,
                        "HTTP collection lane",
                        "Collecte HTTP",
                        "مسار الجمع HTTP",
                      )}
                    </h3>
                    <p>
                      {copy(
                        locale,
                        "Static pages are collected without opening a browser. Progress and checkpoints remain live above.",
                        "Les pages statiques sont collectées sans navigateur. La progression et les points de reprise restent visibles ci-dessus.",
                        "تُجمع الصفحات الثابتة دون متصفح. يظهر التقدم ونقاط الحفظ مباشرة أعلاه.",
                      )}
                    </p>
                    <bdi>{text(progress.url)}</bdi>
                  </div>
                ) : (
                  <BrowserViewport
                    locale={locale}
                    initialSession={id}
                    missionSession
                    canEdit={canEdit}
                  />
                )
              ) : (
                <div className={css.callout}>
                  <h3>
                    {copy(
                      locale,
                      "Execution retained",
                      "Exécution conservée",
                      "التنفيذ محفوظ",
                    )}
                  </h3>
                  <p>
                    {m.state === "queued"
                      ? copy(
                          locale,
                          "Waiting for an available worker slot. Check the global pause and worker readiness.",
                          "En attente d’un worker disponible. Vérifiez la pause globale et l’état du worker.",
                          "بانتظار عامل متاح. تحقق من الإيقاف العام وجاهزية العامل.",
                        )
                      : copy(
                          locale,
                          "This browser session is closed. Progress and the checkpoint remain available.",
                          "Cette session est fermée. La progression et le point de reprise sont conservés.",
                          "جلسة المتصفح مغلقة. يظل التقدم ونقطة الاستئناف متاحين.",
                        )}
                  </p>
                </div>
              )}
            </>
          ) : null}
          {pane === "settings" ? (
            <>
              <div className={css.row} style={{ marginBlock: 14 }}>
                <p className={css.muted}>
                  {copy(
                    locale,
                    "Pause before changing this mission’s budget. Empty cumulative limits mean no quota.",
                    "Mettez en pause avant de modifier le budget. Une limite cumulée vide signifie sans quota.",
                    "أوقف المهمة مؤقتاً قبل تعديل ميزانيتها. الحدود التراكمية الفارغة تعني عدم وجود حصة.",
                  )}
                </p>
                {canEdit &&
                terminal &&
                m.state !== "completed" &&
                m.state !== "cancelled" ? (
                  <button
                    className={css.secondary}
                    onClick={() => setConfig({ ...record(m.robot_controls) })}
                  >
                    {copy(
                      locale,
                      "Edit mission controls",
                      "Modifier les réglages",
                      "تعديل الإعدادات",
                    )}
                  </button>
                ) : null}
              </div>
              <ControlsPanel
                locale={locale}
                value={config || record(m.robot_controls)}
                onChange={setConfig}
                disabled={!canEdit || !config || busy}
              />
              {config ? (
                <button
                  className={css.primary}
                  disabled={busy}
                  onClick={() =>
                    void act("mission.configure", {
                      controls: config,
                      priority: m.robot_priority,
                    })
                  }
                >
                  <Save size={14} />
                  {copy(
                    locale,
                    "Save mission controls",
                    "Enregistrer les réglages",
                    "حفظ إعدادات المهمة",
                  )}
                </button>
              ) : null}
            </>
          ) : null}
          {pane === "events" ? (
            <div className={css.table}>
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={text(e.id)}>
                      <td>
                        <bdi>{text(e.created_at)}</bdi>
                      </td>
                      <td>{text(e.action)}</td>
                      <td>{text(e.actor)}</td>
                      <td>
                        <details>
                          <summary>
                            {copy(
                              locale,
                              "Inspect receipt",
                              "Inspecter le résultat",
                              "فحص الإيصال",
                            )}
                          </summary>
                          <pre>{JSON.stringify(e.data, null, 2)}</pre>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {pane === "checkpoint" ? (
            <div className={css.preview}>
              <h3>
                {copy(
                  locale,
                  "Durable execution checkpoint",
                  "Point de reprise durable",
                  "نقطة تنفيذ محفوظة",
                )}
              </h3>
              <p>
                {copy(
                  locale,
                  "Lease fencing prevents a previous worker from writing after recovery. Collected identities are deduplicated on replay.",
                  "Le verrou de bail bloque les anciens workers après reprise. Les identités collectées sont dédupliquées lors du rejeu.",
                  "تمنع آلية الإيجار العامل القديم من الكتابة بعد الاستعادة. تُزال التكرارات عند إعادة التشغيل.",
                )}
              </p>
              <pre>{JSON.stringify(m.robot_checkpoint, null, 2)}</pre>
            </div>
          ) : null}
        </>
      )}
    </Modal>
  );
}
const scalar = [
  "title",
  "company",
  "country",
  "city",
  "region",
  "workSchedule",
  "contractType",
  "sponsorship",
  "relocation",
  "remote",
  "salary",
  "applyUrl",
  "postedAt",
  "expiresAt",
  "originalLocale",
  "workLocation",
  "overseasApplicants",
  "compensationMinimum",
  "compensationMaximum",
  "currency",
  "compensationUnit",
  "hoursPerWeek",
  "liveIn",
];
const multiple = [
  "duties",
  "requirements",
  "benefits",
  "languages",
  "ageCohorts",
];
function fieldsOf(row: Data): Data {
  const n = record(row.normalized),
    raw = record(row.raw);
  return {
    ...raw,
    ...n,
    title: row.title,
    company: row.company,
    country: row.country,
    city: row.city,
    description: row.description,
    applyUrl: n.applicationUrl ?? raw.applyUrl,
    compensationMinimum: record(n.compensation).minimum ?? raw.compensationMinimum,
    compensationMaximum: record(n.compensation).maximum ?? raw.compensationMaximum,
    currency: record(n.compensation).currency ?? raw.currency,
    compensationUnit: record(n.compensation).unit ?? raw.compensationUnit,
    ...Object.fromEntries(
      multiple.map((k) => [
        k,
        Array.isArray(n[k]) ? (n[k] as unknown[]).join("\n") : text(n[k]),
      ]),
    ),
  };
}
export function OfferReview({
  id,
  locale,
  canEdit,
  onClose,
  onChanged,
}: {
  id: string;
  locale: string;
  canEdit: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [data, setData] = useState<Data>({}),
    [fields, setFields] = useState<Data>({}),
    [saved, setSaved] = useState(canonical({})),
    [proposalId, setProposalId] = useState(""),
    [pane, setPane] = useState("prepare"),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(),
    [notice, setNotice] = useState(""),
    [conflict, setConflict] = useState(false),
    [evidence, setEvidence] = useState<Data[]>([]),[observation,setObservation]=useState<Data|null>(null);
  const active = useRef(true),
    generation = useRef(0),
    live = useRef({ fields, saved, proposalId });
  live.current = { fields, saved, proposalId };
  async function load(owned = false) {
    const g = ++generation.current;
    const result = await read("offer", { id });
    if (!active.current || g !== generation.current) return;
    const old = live.current,
      changed = canonical(old.fields) !== old.saved;
    setData(result);
    if (owned || !changed) {
      const p = entries(result.proposals).find(
        (p) => p.id === old.proposalId && p.state === "needs_review",
      );
      const f = fieldsOf(
        p
          ? { ...record(result.record), ...record(p.payload) }
          : record(result.record),
      );
      setFields(f);
      setSaved(canonical(f));
      setConfirmed(false);
      setConflict(false);
    } else setConflict(true);
  }
  useEffect(() => {
    active.current = true;
    void load().catch(setError);
    return () => {
      active.current = false;
      generation.current++;
    };
  }, [id]);
  const r = record(data.record),
    source = record(data.source),
    proposals = entries(data.proposals),
    proposal = proposals.find((p) => p.id === proposalId),
    current = proposal ? { ...r, ...record(proposal.payload) } : r,
    dirty = canonical(fields) !== saved,
    editable =
      canEdit &&
      !!r.id &&
      !conflict &&
      (!!proposal || !["published", "withdrawn"].includes(text(r.state))),
    sourceUrl = publicHttpsUrl(current.canonical_url),
    assessment = record(data.assessment);
  function pick(id: string) {
    if (
      dirty &&
      !window.confirm(
        copy(
          locale,
          "Discard unsaved preparation?",
          "Ignorer la préparation non enregistrée ?",
          "تجاهل التجهيز غير المحفوظ؟",
        ),
      )
    )
      return;
    setProposalId(id);
    const p = proposals.find((p) => p.id === id),
      f = fieldsOf(p ? { ...r, ...record(p.payload) } : r);
    setFields(f);
    setSaved(canonical(f));
    setConfirmed(false);
    setConflict(false);
  }
  async function perform(body: Data) {
    if (busy || conflict) return;
    setBusy(true);
    setError(undefined);
    setNotice("");
    try {
      await command(body);
      await load(true);
      setNotice(
        copy(
          locale,
          "Revision saved and verified.",
          "Révision enregistrée et vérifiée.",
          "حُفظت النسخة وتم التحقق منها.",
        ),
      );
      onChanged();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function saveAndPublish(){
    if(!confirmed||!dirty||busy||conflict||!editable)return;
    if(!window.confirm(copy(locale,"Save these source-verified corrections and publish this revision?","Enregistrer ces corrections vérifiées et publier cette version ?","حفظ التصحيحات المتحققة ونشر النسخة؟")))return;
    setBusy(true);setError(undefined);setNotice("");
    try{
      const savedRevision=await command({action:"offer.prepare",id,version:r.version,proposalId:proposalId||null,proposalVersion:proposal?.version,fields,confirmed:true,evidenceUrl:current.canonical_url});
      const refreshed=await read("offer",{id}),next=record(refreshed.record),nextProposal=entries(refreshed.proposals).find(p=>p.id===proposalId);
      if(proposalId&&!nextProposal)throw new Error("PROPOSAL_UNAVAILABLE");
      if(proposalId?(Number(next.version)!==Number(r.version)||Number(nextProposal?.version)!==Number(savedRevision.version)):(Number(next.version)!==Number(savedRevision.version)))throw new Error("VERSION_CONFLICT");
      await command({action:"approve_publish",id,version:next.version,proposalId:proposalId||null,proposalVersion:nextProposal?.version});
      await load(true);onChanged();setNotice(copy(locale,"Published through the native storefront engine.","Publiée via le moteur natif.","نشر عبر المحرك الأصلي."));
    }catch(e){setError(e);await load(true).catch(()=>{});onChanged()}finally{setBusy(false)}
  }
  function decide(decision: string) {
    return perform({
      action: "offer.decide",
      id,
      version: r.version,
      decision,
    });
  }
  useEffect(() => {
    if (pane !== "evidence" || !r.mission_id) return;
    let alive = true;
    void read("evidence", { missionId: r.mission_id })
      .then((v) => {
        if (alive) setEvidence(entries(v.rows));
      })
      .catch((e) => {
        if (alive) setError(e);
      });
    return () => {
      alive = false;
    };
  }, [pane, r.mission_id]);
  const preview = supplyPreview(
    {
      ...current,
      ...fields,
      normalized: {
        ...record(current.normalized),
        ...fields,
        ...Object.fromEntries(multiple.map((k) => [k, list(text(fields[k]))])),
      },
    },
    text(source.name),
  );
  const close = () => {
    if (busy) return;
    if (
      !dirty ||
      window.confirm(
        copy(
          locale,
          "Discard unsaved preparation?",
          "Ignorer la préparation non enregistrée ?",
          "تجاهل التجهيز غير المحفوظ؟",
        ),
      )
    )
      onClose();
  };
  return (
    <Modal
      wide
      className={studioCss.studio}
      title={
        text(r.title) ||
        copy(locale, "Robot Editorial Studio 360", "Studio éditorial robot 360", "استوديو تحرير الروبوت 360")
      }
      subtitle={text(source.name) + " · " + id}
      onClose={close}
      footer={
        <>
          <Status value={r.state} />
          <span style={{ marginInlineEnd: "auto" }}>
            {dirty ? (
              copy(
                locale,
                "Unsaved preparation",
                "Préparation non enregistrée",
                "تجهيز غير محفوظ",
              )
            ) : (
              <bdi>r{text(r.version)}</bdi>
            )}
          </span>
          {canEdit && r.id ? (
            <>
              {dirty&&editable&&<button className={css.primary} disabled={busy||conflict||!confirmed} onClick={()=>void saveAndPublish()}>{copy(locale,"Save & publish","Enregistrer et publier","حفظ ونشر")}</button>}
              {dirty && editable && <button className={css.secondary} disabled={busy} onClick={()=>{const f=fieldsOf(current);setFields(f);setSaved(canonical(f));setConfirmed(false)}}>{copy(locale,"Reset edits","Réinitialiser","إعادة ضبط")}</button>}
              {!dirty && !proposal && ["new","ready","needs_review"].includes(text(r.state)) && <button className={css.secondary} disabled={busy||conflict||r.state==="new"} onClick={()=>void decide("approved")}>{copy(locale,"Approve","Approuver","اعتماد")}</button>}
              {!dirty && !proposal && r.state==="approved" && <button className={css.primary} disabled={busy||conflict} onClick={()=>{if(window.confirm(copy(locale,"Publish this approved revision?","Publier cette version approuvée ?","نشر هذه النسخة المعتمدة؟")))void decide("published")}}>{copy(locale,"Publish","Publier","نشر")}</button>}
              {proposal ? (
                <button
                  className={css.secondary}
                  disabled={busy || conflict}
                  onClick={() =>
                    void perform({
                      action: "proposal.reject",
                      id: proposal.id,
                      version: proposal.version,
                    })
                  }
                >
                  {copy(
                    locale,
                    "Reject proposed changes",
                    "Refuser les changements",
                    "رفض التغييرات",
                  )}
                </button>
              ) : null}
              {editable ? (
                <button
                  className={css.secondary}
                  disabled={busy || !confirmed}
                  onClick={() =>
                    void perform({
                      action: "offer.prepare",
                      id,
                      version: r.version,
                      proposalId: proposalId || null,
                      proposalVersion: proposal?.version,
                      fields,
                      confirmed,
                      evidenceUrl: current.canonical_url,
                    })
                  }
                >
                  <Save size={14} />
                  {copy(
                    locale,
                    "Save preparation",
                    "Enregistrer la préparation",
                    "حفظ التجهيز",
                  )}
                </button>
              ) : null}
              {!dirty &&
              (!["published", "withdrawn", "rejected"].includes(
                text(r.state),
              ) ||
                proposal) ? (
                <button
                  className={css.primary}
                  disabled={busy || conflict}
                  onClick={() => {
                    if (
                      window.confirm(
                        copy(
                          locale,
                          "Approve this exact revision and publish it now? All publication checks remain enforced.",
                          "Approuver cette révision exacte et la publier ? Les contrôles de publication restent obligatoires.",
                          "هل توافق على هذه النسخة المحددة وتنشرها الآن؟ تظل ضوابط النشر إلزامية.",
                        ),
                      )
                    )
                      void perform({
                        action: "approve_publish",
                        id,
                        version: r.version,
                        proposalId: proposalId || null,
                        proposalVersion: proposal?.version,
                      });
                  }}
                >
                  <ShieldCheck size={14} />
                  {copy(
                    locale,
                    "Approve & publish",
                    "Approuver et publier",
                    "الموافقة والنشر",
                  )}
                </button>
              ) : null}
              {!proposal && !dirty ? (
                ["published"].includes(text(r.state)) ? (
                  <button
                    className={css.secondary}
                    disabled={busy}
                    onClick={() => void decide("withdrawn")}
                  >
                    {copy(locale, "Withdraw", "Retirer", "سحب")}
                  </button>
                ) : (
                  <>
                    <button
                      className={css.secondary}
                      disabled={busy || r.state === "rejected"}
                      onClick={() => void decide("rejected")}
                    >
                      {copy(locale, "Reject", "Refuser", "رفض")}
                    </button>
                    {["approved", "ready"].includes(text(r.state)) ? (
                      <button
                        className={css.secondary}
                        disabled={busy}
                        onClick={() => void decide("needs_review")}
                      >
                        {copy(
                          locale,
                          "Return to review",
                          "Retour en révision",
                          "إعادة للمراجعة",
                        )}
                      </button>
                    ) : null}
                  </>
                )
              ) : null}
            </>
          ) : null}
        </>
      }
    >
      <Notice error={error} success={notice} />
      {!r.id ? (
        <Busy />
      ) : (
        <>
          <div className={studioCss.studioSummary}><div><small>ROBOT / STUDIO 360</small><strong>{text(r.company)||"—"} · {text(r.country)||"—"} · {text(r.city)||"—"}</strong></div><div><small>{copy(locale,"Quality","Qualité","الجودة")}</small><strong>{number(r.quality_score)}/100</strong></div><div><small>{copy(locale,"Source rights","Droits de source","حقوق المصدر")}</small><strong>{text(source.publication_mode)}</strong></div><div><small>{copy(locale,"Readiness","Éligibilité","الأهلية")}</small><strong>{assessment.eligible===true?copy(locale,"Ready","Prête","جاهزة"):copy(locale,"Review","À vérifier","مراجعة")}</strong></div><div><small>{copy(locale,"Observations","Observations","الملاحظات")}</small><strong>{number(entries(data.observations).length)}</strong></div></div>
          <div
            className={`${css.row} ${studioCss.studioNavigation}`}
            style={{ justifyContent: "space-between", marginBottom: 4 }}
          >
            <nav className={css.sectionList}>
              {[
                ["prepare", "Preparation", "Préparation", "التجهيز"],
                ["history","Mission lineage & history","Missions et historique","سجل المهام"],
                [
                  "changes",
                  "Change comparison",
                  "Comparaison",
                  "مقارنة التغييرات",
                ],
                [
                  "preview",
                  "Storefront preview",
                  "Aperçu public",
                  "معاينة المتجر",
                ],
                [
                  "evidence",
                  "Source & evidence",
                  "Source et preuves",
                  "المصدر والأدلة",
                ],
              ].map(([key, en, fr, ar]) => (
                <button
                  key={key}
                  aria-pressed={pane === key}
                  onClick={() => setPane(key)}
                >
                  {copy(locale, en, fr, ar)}
                </button>
              ))}
            </nav>
            <button
              className={css.secondary}
              disabled={busy}
              onClick={() => void load().catch(setError)}
            >
              <RefreshCw size={13} />
              {copy(locale, "Recheck", "Revérifier", "إعادة التحقق")}
            </button>
          </div>
          {conflict ? (
            <div className={css.error} role="alert">
              {copy(
                locale,
                "A newer revision was found. Your edits are retained; reload the reviewed revision before saving.",
                "Une nouvelle révision existe. Vos saisies sont conservées ; rechargez la révision avant d’enregistrer.",
                "عُثر على نسخة أحدث. حُفظت تعديلاتك؛ أعد تحميل النسخة قبل الحفظ.",
              )}
              <button
                className={css.secondary}
                onClick={() => {
                  if (
                    window.confirm(
                      copy(
                        locale,
                        "Discard unsaved edits and load current revision?",
                        "Ignorer les saisies et charger la révision actuelle ?",
                        "تجاهل التعديلات وتحميل النسخة الحالية؟",
                      ),
                    )
                  )
                    void load(true).catch(setError);
                }}
              >
                {copy(
                  locale,
                  "Load current revision",
                  "Charger la révision actuelle",
                  "تحميل النسخة الحالية",
                )}
              </button>
            </div>
          ) : null}
          {proposals.some((p) => p.state === "needs_review") ? (
            <Field
              label={copy(
                locale,
                "Revision being reviewed",
                "Révision examinée",
                "النسخة قيد المراجعة",
              )}
            >
              <select value={proposalId} onChange={(e) => pick(e.target.value)}>
                <option value="">
                  {copy(
                    locale,
                    "Current approved / collected revision",
                    "Révision courante approuvée / collectée",
                    "النسخة الحالية المعتمدة / المجموعة",
                  )}
                </option>
                {proposals
                  .filter((p) => p.state === "needs_review")
                  .map((p) => (
                    <option key={text(p.id)} value={text(p.id)}>
                      {text(p.created_at)} · r{text(p.version)}
                    </option>
                  ))}
              </select>
            </Field>
          ) : null}
          {pane === "prepare" ? (
            <div className={css.overview}>
              <fieldset
                disabled={!editable || busy}
                className={css.form}
                style={{ border: 0, padding: 0 }}
              >
                <h3 className={css.span}>{copy(locale,"01 — Identity, employment & distribution","01 — Identité, emploi et diffusion","01 — الهوية والعمل والتوزيع")}</h3>
                {scalar.map((k) => (
                  <Field key={k} label={k}>
                    <input
                      dir={
                        [
                          "applyUrl",
                          "originalLocale",
                          "country",
                          "currency",
                        ].includes(k)
                          ? "ltr"
                          : undefined
                      }
                      value={text(fields[k])}
                      onChange={(e) => {
                        setFields((v) => ({ ...v, [k]: e.target.value }));
                        setConfirmed(false);
                      }}
                    />
                  </Field>
                ))}
                <h3 className={css.span}>{copy(locale,"02 — Native classification","02 — Classification native","02 — التصنيف الأصلي")}</h3>
                <div className={css.span}>
                  <TaxonomySelect
                    locale={locale as Locale}
                    kind="setting"
                    label={copy(
                      locale,
                      "Child-related sector",
                      "Secteur lié à l’enfance",
                      "القطاع المتعلق بالطفولة",
                    )}
                    value={text(fields.settingId)}
                    onChange={(v) => {
                      setFields((f) => ({ ...f, settingId: v }));
                      setConfirmed(false);
                    }}
                  />
                  <TaxonomySelect
                    locale={locale as Locale}
                    kind="occupation"
                    label={copy(locale, "Occupation", "Métier", "المهنة")}
                    value={text(fields.occupationId)}
                    onChange={(v) => {
                      setFields((f) => ({ ...f, occupationId: v }));
                      setConfirmed(false);
                    }}
                  />
                </div>
                <h3 className={css.span}>{copy(locale,"03 — Editorial content","03 — Contenu éditorial","03 — المحتوى التحريري")}</h3>
                <Field
                  span
                  label={copy(
                    locale,
                    "Source description",
                    "Description source",
                    "وصف المصدر",
                  )}
                >
                  <textarea
                    rows={7}
                    value={text(fields.description)}
                    onChange={(e) => {
                      setFields((v) => ({ ...v, description: e.target.value }));
                      setConfirmed(false);
                    }}
                  />
                </Field>
                {multiple.map((k) => (
                  <Field
                    key={k}
                    label={k}
                    hint={copy(
                      locale,
                      "One item per line. Preserve source facts.",
                      "Un élément par ligne. Respectez les faits de la source.",
                      "عنصر واحد في كل سطر. حافظ على حقائق المصدر.",
                    )}
                  >
                    <textarea
                      rows={5}
                      value={text(fields[k])}
                      onChange={(e) => {
                        setFields((v) => ({ ...v, [k]: e.target.value }));
                        setConfirmed(false);
                      }}
                    />
                  </Field>
                ))}
                <label className={`${css.check} ${css.span}`}>
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  {copy(
                    locale,
                    "I verified the content, country and child-sector classification against this exact source.",
                    "J’ai vérifié le contenu, le pays et la classification enfance sur cette source exacte.",
                    "تحققت من المحتوى والبلد وتصنيف قطاع الطفولة مقابل هذا المصدر المحدد.",
                  )}
                </label>
              </fieldset>
              <aside>
                <div className={css.callout}>
                  <ShieldCheck size={20} />
                  <h3>
                    {copy(
                      locale,
                      "Publication readiness",
                      "Préparation à la publication",
                      "جاهزية النشر",
                    )}
                  </h3>
                  <Status
                    value={assessment.eligible ? "verified" : "needs_review"}
                  />
                  <ul>
                    {(Array.isArray(assessment.reasons)
                      ? assessment.reasons
                      : []
                    ).map((v, i) => (
                      <li key={i}>{text(v).replaceAll("_", " ")}</li>
                    ))}
                  </ul>
                  <p>
                    {copy(
                      locale,
                      "Every approval is bound to the exact saved revision. Changes to published offers remain proposals until reviewed.",
                      "Chaque approbation porte sur la révision enregistrée exacte. Les changements d’offres publiées restent des propositions jusqu’à révision.",
                      "ترتبط كل موافقة بالنسخة المحفوظة المحددة. تبقى تغييرات الوظائف المنشورة مقترحات حتى مراجعتها.",
                    )}
                  </p>
                </div>
                {sourceUrl ? (
                  <a
                    className={css.secondary}
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    {copy(
                      locale,
                      "Open original source",
                      "Ouvrir la source originale",
                      "فتح المصدر الأصلي",
                    )}
                    <ExternalLink size={13} />
                  </a>
                ) : null}
              </aside>
            </div>
          ) : null}
          {pane === "changes" ? (
            <div className={css.table}>
              <table>
                <thead>
                  <tr>
                    <th>Field</th>
                    <th>
                      {copy(
                        locale,
                        "Current revision",
                        "Révision actuelle",
                        "النسخة الحالية",
                      )}
                    </th>
                    <th>
                      {copy(
                        locale,
                        "Proposed revision",
                        "Révision proposée",
                        "النسخة المقترحة",
                      )}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ...scalar,
                    ...multiple,
                    "description",
                    "settingId",
                    "occupationId",
                  ]
                    .filter(
                      (k) => canonical(fieldsOf(r)[k]) !== canonical(fields[k]),
                    )
                    .map((k) => (
                      <tr key={k}>
                        <th>{k}</th>
                        <td style={{ whiteSpace: "pre-wrap" }}>
                          {text(fieldsOf(r)[k])}
                        </td>
                        <td style={{ whiteSpace: "pre-wrap" }}>
                          {text(fields[k])}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {pane === "preview" ? (
            <VacancyExperience
              locale={locale as Locale}
              id={id}
              job={preview}
              preview
              active={false}
              external
              apply={false}
              applyUrl=""
              returnUrl={href(locale as Locale, "jobs")}
              preparation={null}
              prepareError={null}
              sessionState="anonymous"
              savedJob={null}
              savedError={null}
              related={[]}
              fitProfile={null}
            />
          ) : null}
          {pane==="history"&&<div className={studioCss.studioHistory}><h3>{copy(locale,"Retained robot observations","Observations robot conservées","الملاحظات المحفوظة")}</h3><div className={css.table}><table><thead><tr><th>Mission</th><th>Mode</th><th>Date</th><th>Payload</th></tr></thead><tbody>{entries(data.observations).map(item=><tr key={text(item.id)}><td><bdi>{text(item.mission_id)}</bdi></td><td>{item.verification===true?"Verification":"Production"}</td><td>{text(item.observed_at)}</td><td><button className={css.mini} onClick={()=>void read("result_r3",{id:item.id}).then(v=>setObservation(record(v.record))).catch(setError)}>{copy(locale,"Inspect","Inspecter","فحص")}</button></td></tr>)}</tbody></table></div>{observation&&<details open><summary>{copy(locale,"Original retained payload","Payload original conservé","البيانات الأصلية")}</summary><pre className={css.preview}>{JSON.stringify(observation.payload,null,2)}</pre></details>}<h3>{copy(locale,"Editorial audit history","Historique éditorial","سجل التحرير")}</h3><div className={css.table}><table><thead><tr><th>Action</th><th>Actor</th><th>Date</th></tr></thead><tbody>{entries(data.history).map(item=><tr key={text(item.id)}><td>{text(item.action)}</td><td>{text(item.actor)}</td><td>{text(item.created_at)}</td></tr>)}</tbody></table></div></div>}
          {pane === "evidence" ? (
            <>
              <div className={css.inlineCard}>
                {sourceUrl ? (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                  >
                    {sourceUrl}
                    <ExternalLink size={13} />
                  </a>
                ) : null}
                <p>
                  {copy(
                    locale,
                    "Collection and publication basis",
                    "Fondement de collecte et publication",
                    "أساس الجمع والنشر",
                  )}
                  : {text(record(source.config).rightsReference)}
                </p>
                <p>
                  {copy(
                    locale,
                    "First / last observed",
                    "Première / dernière observation",
                    "أول / آخر رصد",
                  )}
                  :{" "}
                  <bdi>
                    {text(r.first_seen)} / {text(r.last_seen)}
                  </bdi>
                </p>
              </div>
              <div className={css.table}>
                <table>
                  <thead>
                    <tr>
                      <th>Step</th>
                      <th>Type</th>
                      <th>Bytes</th>
                      <th>Evidence</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evidence.map((e) => (
                      <tr key={text(e.id)}>
                        <td>{text(e.step_id)}</td>
                        <td>{text(e.mime)}</td>
                        <td>{number(e.bytes)}</td>
                        <td>
                          <a
                            className={css.mini}
                            href={
                              "/api/jobkix/supply/robot/evidence/" + text(e.id)
                            }
                            download
                          >
                            <Download size={12} />
                            {copy(locale, "Download", "Télécharger", "تنزيل")}
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <details>
                <summary>
                  {copy(
                    locale,
                    "Original collected fields",
                    "Champs collectés originaux",
                    "الحقول المجموعة الأصلية",
                  )}
                </summary>
                <pre className={css.preview}>
                  {JSON.stringify(r.raw, null, 2)}
                </pre>
              </details>
            </>
          ) : null}
        </>
      )}
    </Modal>
  );
}
