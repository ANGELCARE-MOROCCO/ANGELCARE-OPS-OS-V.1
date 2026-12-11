"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { path, tr, world } from "../../catalogue";
import { I } from "../../Icons";
import { asset, capabilityFacts, readingExtent, publishedOutputHref, readyOutputs, str, rows, obj, storyProfile, type Row } from "../model";
import { local, t } from "../copy";
import { Modal, type PlayerProps } from "../shared";
import { LoveButton, SocialToolbar,useCardLoveMetric } from "../Social";
import {composeEstimatedTotal} from "../../engagement-estimates";
import {usePublicViewsVisibility} from "../../public-views-visibility";
import { capability } from "../../journey/contract";
import { j } from "../../journey/copy";
const CategoryDesk = dynamic(() =>
  import("./CategoryDesk").then((m) => m.CategoryDesk),
);
import { profiles, workspaceEntries, workspaceTags, type Entry } from "./model";
import { Eye, MousePointerClick, BarChart3, Tag } from "lucide-react";
import s from "./workspace.module.css";
import r8 from "./resource-sidebar.module.css";
import { sidebarRows, sidebarProgress, sidebarKeywords, sidebarFileSize } from "./resource-sidebar-model";
import { usePublishedFileDownload } from "../published-file-download";
import { VisualCollectionActions } from "../VisualCollectionActions";
import { experienceActions,experienceSource,sourcePosition } from "../experience-authority";
import { sourceFormats,displayFormat } from "../published-media";
import { KidFlixBDBadge } from "../../bd-network/Badge";
import { EasyQR } from "../easy-qr/EasyQR";
import { immersivePolicy } from "./immersive-policy";
import { useImmersiveStage } from "./use-immersive-stage";

type Props = {
  p: PlayerProps;
  titleId: string;
  saved: boolean;
  onSave: () => void;
  children: ReactNode;
  files: ReactNode;
  dossier?: ReactNode;
  related?: ReactNode;
};
export function DetailWorkspace({
  p,
  titleId,
  saved,
  onSave,
  children,
  files,
  dossier,
  related,
}: Props) {
  const { m, d, locale: l } = p,
    profile = profiles[m.family] || profiles.documents,
    w = world(m.family)!,
    entries = workspaceEntries(p),
    outputs = readyOutputs(m),
    formats = sourceFormats(m,d),
    delivery=experienceSource(m,d,p.engine),
    activeFormat=delivery.mode==="html"?"HTML":displayFormat(delivery.units[sourcePosition(delivery.units,p.state)]?.asset?.mime),
    cover = asset(m, d.coverAssetId, "image/"),
    facts = capabilityFacts(m, l),
    extent = readingExtent(m),
    tags = workspaceTags(d);
  const [tab, setTab] = useState("info"),
    [query, setQuery] = useState(""),
    [share, setShare] = useState(false),
    [notice, setNotice] = useState(""),
    [visitedTools, setVisitedTools] = useState(false);
  const metricContext=useCardLoveMetric(),engagement=p.preview?null:metricContext.projection;
  const showViews=usePublicViewsVisibility();
  const displayViews=composeEstimatedTotal(engagement?.views??null,engagement?.estimatedViews??0,true);
  const displayLikes=composeEstimatedTotal(metricContext.available?metricContext.count:null,engagement?.estimatedLikes??0);
  const estimateLabel=tr(["Est. allocation","Est. allocation","تقدير موزّع"],l);
  const tabId = useId(),
    stage = useRef<HTMLDivElement>(null),
    focusButton = useRef<HTMLButtonElement>(null),
    rail = useRef<HTMLElement>(null);
  const policy = immersivePolicy(p);
  const immersive = useImmersiveStage(stage, focusButton, l);
  const [immersiveTools,setImmersiveTools] = useState(false);
  useEffect(()=>{if(!immersive.active)setImmersiveTools(false)},[immersive.active]);
  const current = entries.findIndex((e) => e.current),
    position = Math.max(0, current),
    selectable = entries.some((e) => e.patch),
    matching = entries.filter(
      (e) =>
        !query ||
        [e.label, e.text]
          .join(" ")
          .toLocaleLowerCase(l)
          .includes(query.toLocaleLowerCase(l)),
    );
  const primary = tr(profile.primary, l),
    indexLabel = tr(profile.index, l),
    toolsLabel = tr(
      m.family === "tools" && !["interactive", "comparison"].includes(p.engine)
        ? ["Model & assumptions", "Modèle et hypothèses", "النموذج والافتراضات"]
        : m.family === "visual-cards" && d.sortingEnabled !== true
          ? ["Study guidance", "Repères d’étude", "إرشادات الدراسة"]
          : m.family === "printables" && !capability(m).printPack
            ? ["Preparation notes", "Repères de préparation", "ملاحظات التحضير"]
            : m.family === "commerce" && !entries.length
              ? ["Resource context", "Contexte de la ressource", "سياق المورد"]
              : profile.tools,
      l,
    ),
    privateResource = ["forms", "tools", "planners"].includes(m.family),
    classroomEnabled = capability(m).classroom === true,
    visibleTags = tags.slice(0, 9),
    keywordLinks = tags.slice(0, 14),
    sourceObjectives = [d.learningObjectives, d.objectives, d.goals, d.outcomes]
      .find((value) => Array.isArray(value)) as unknown[] | undefined,
    learningObjectives = (sourceObjectives || []).map((value) => {
      if (typeof value === "string") return value.trim();
      if (!value || typeof value !== "object") return "";
      const row = value as Row;
      return local(row, "text", l) || local(row, "title", l) || local(row, "label", l) || "";
    }).filter(Boolean).slice(0, 4),
    objectiveLabels = learningObjectives.length ? learningObjectives : (str(d.subject) ? [str(d.subject)] : []);
  const guidanceItems = [
    { title: tr(["Instructions", "Consignes", "التعليمات"], l), value: local(d, "instructions", l) },
    { title: tr(["For caregivers", "Pour les accompagnants", "للمرافقين"], l), value: local(d, "caregiverGuidance", l) },
    { title: tr(["Materials", "Matériel", "المواد"], l), value: local(d, "materials", l) },
  ].filter((item) => Boolean(item.value));
  // R11: preserve meaningful native tools; hide empty contextual sections.
  const family = m.family;
  const actions=experienceActions(m,outputs);
  const visualFiles=p.preview?[]:actions.visual.files;
  const deskFields = family === "tools" ? ["assumptions", "methodology"]
    : family === "community" ? ["source", "caregiverGuidance"]
    : ["instructions", "materials", "caregiverGuidance"];
  const hasDeskBrief = deskFields.some((key) => Boolean(local(d, key, l).trim()));
  const hasDeskChapters = rows(d.detailSections).length > 0;
  const hasCategoryTool =
    ["documents", "learning", "video", "audio", "assessments", "forms", "bundles"].includes(family)
    || (family === "stories" && rows(d.storyChoices).length > 0 && !storyProfile(m).narration)
    || (family === "printables" && !p.preview && capability(m).printPack === true
      && outputs.some((o) => ["application/pdf", "image/png", "image/jpeg"].includes(o.asset.mime)))
    || (family === "visual-cards" && d.sortingEnabled === true && rows(d.sortRules).length > 0)
    || (["printables", "presentations", "activities"].includes(family)
      && local(d, "materials", l).split(/\r?\n/).some((v) => Boolean(v.replace(/^[-•]\s*/, "").trim())))
    || (family === "tools" && rows(p.state.scenarios).length > 0)
    || (family === "planners" && rows(d.items).length > 0)
    || (family === "commerce" && m.audience !== "child"
      && rows(d.offers).filter((o) => Boolean(obj(m.bindings.offers?.[o.nativeId]).url)).length > 1);
  const hasActivities = hasCategoryTool || hasDeskBrief || hasDeskChapters;
  const tabs = [
    { id: "info", icon: "Info", label: tr(["Details", "Infos", "معلومات"], l), available: true },
    { id: "content", icon: "List", label: tr(["Contents", "Contenu", "المحتوى"], l), available: entries.length > 0 || outputs.length > 0 || visualFiles.length > 0 },
    { id: "objectives", icon: "Target", label: tr(["Objectives", "Objectifs", "الأهداف"], l), available: objectiveLabels.length > 0 },
    { id: "advice", icon: "Lightbulb", label: tr(["Guidance", "Conseils", "نصائح"], l), available: guidanceItems.length > 0 },
    { id: "activities", icon: "Puzzle", label: tr(["Activities", "Activités", "الأنشطة"], l), available: hasActivities },
  ].filter((item) => item.available);
  const activeTab = tabs.some((item) => item.id === tab) ? tab : "info";
  useEffect(() => {
    if (tab !== activeTab) setTab(activeTab);
  }, [tab, activeTab]);
  // R5: shared release-aware public engagement projection from the native provider.
  useEffect(() => {
    const r = rail.current,
      active = r?.querySelector<HTMLElement>("[aria-current]");
    if (!r || !active) return;
    const a = active.getBoundingClientRect(),
      b = r.getBoundingClientRect();
    if (r.scrollHeight > r.clientHeight)
      r.scrollBy({
        top:
          a.top < b.top
            ? a.top - b.top
            : a.bottom > b.bottom
              ? a.bottom - b.bottom
              : 0,
      });
    else
      r.scrollBy({
        left:
          a.left < b.left
            ? a.left - b.left
            : a.right > b.right
              ? a.right - b.right
              : 0,
      });
  }, [position]);
  useEffect(() => {
    // Class Mode and personal immersion never compete for the same stage.
    const classroomOpened = () => { if (immersive.active) void immersive.close(); };
    window.addEventListener("kidflix:classroom-open", classroomOpened);
    return () => window.removeEventListener("kidflix:classroom-open", classroomOpened);
  }, [immersive.active, immersive.close]);
  useEffect(() => {
    const host = stage.current;
    if (!host || policy.ownsFullscreen) return;
    const requested = (event: Event) => { event.stopPropagation(); void immersive.open(false); };
    host.addEventListener("kidflix:request-immersive", requested);
    return () => host.removeEventListener("kidflix:request-immersive", requested);
  }, [policy.ownsFullscreen, immersive.open]);
  function openPlayer() {
    requestAnimationFrame(() =>
      document
        .getElementById("kidflix-experience-player")
        ?.scrollIntoView({ block: "nearest" }),
    );
  }
  function changeTab(next: string) {
    if (!tabs.some((item) => item.id === next)) return;
    if (next === "activities") setVisitedTools(true);
    setTab(next);
  }
  function select(e: Entry) {
    if (e.locked) return;
    if (e.patch) p.update(e.patch);
    if (e.anchor)
      requestAnimationFrame(() => {
        const target = document.getElementById(e.anchor!),
          control =
            target?.querySelector<HTMLElement>(
              "input,button,summary,a,textarea,select",
            ) || target;
        control?.focus();
        target?.scrollIntoView({ block: "nearest" });
      });
  }
  function keys(e: React.KeyboardEvent, active: number) {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? tabs.length - 1
          : (active +
              (e.key === "ArrowRight" ? 1 : -1) * (l === "ar" ? -1 : 1) +
              tabs.length) %
            tabs.length;
    changeTab(tabs[next].id);
    document.getElementById(tabId + "-" + tabs[next].id)?.focus();
  }
  const pdf = outputs.find((o) => o.mime === "application/pdf"),
    printImage =
      entries[position]?.image || entries.find((e) => e.image)?.image || "",
    printable = d.printAllowed === true && (!!pdf || !!printImage);
  const fieldRows = [
    {
      icon: "Users",
      label: tr(["Age range", "Tranche d’âge", "الفئة العمرية"], l),
      value:
        d.ageMin != null && d.ageMax != null ? `${d.ageMin}–${d.ageMax}` : "",
    },
    {
      icon: "Languages",
      label: tr(["Language", "Langue", "اللغة"], l),
      value: l === "fr" ? "Français" : l === "ar" ? "العربية" : "English",
    },
    {
      icon: "Layers",
      label: tr(extent?.label || profile.noun, l),
      value: extent ? String(extent.count) : entries.length ? String(entries.length) : "",
    },
    {
      icon: "FileText",
      label: tr(["Format", "Format", "الصيغة"], l),
      value: formats.join(" · "),
    },
    {
      icon: "Clock",
      label: tr(["Duration", "Durée", "المدة"], l),
      value:
        Number(d.estimatedMinutes) > 0
          ? `${d.estimatedMinutes} ${l === "ar" ? "د" : "min"}`
          : "",
    },
    {
      icon: profile.icon,
      label: tr(["Category", "Catégorie", "الفئة"], l),
      value: tr(w.title, l),
    },
    {
      icon: "Target",
      label: tr(["Learning focus", "Objectif", "هدف التعلم"], l),
      value: str(d.subject),
    },
    {
      icon: "ShieldCheck",
      label: tr(["Rights holder", "Titulaire des droits", "صاحب الحقوق"], l),
      value: str(d.rightsHolder),
    },
    {
      icon: "Info",
      label: tr(["Edition", "Édition", "الإصدار"], l),
      value: str(d.edition),
    },
  ].filter((r) => r.value);
  const resourceRows = sidebarRows(p), resourceProgress = sidebarProgress(p), resourceKeywords = sidebarKeywords(p);
  const downloadFile = usePublishedFileDownload(p, setNotice);
  const tile = (e: Entry, i: number, grid = false) => (
    <button
      type="button"
      key={e.id}
      className={grid ? s.indexCard : s.thumbnail}
      aria-current={e.current ? "step" : undefined}
      disabled={e.locked || (!e.patch && !e.anchor)}
      onClick={() => select(e)}
      title={e.label}
    >
      <span className={s.thumbArt}>
        {e.image ? (
          <img src={e.image} alt="" loading={i < 6 ? "eager" : "lazy"} />
        ) : (
          <I
            name={e.locked ? "LockKeyhole" : profile.icon}
            size={grid ? 36 : 26}
          />
        )}
        <small>{String(entries.indexOf(e) + 1).padStart(2, "0")}</small>
      </span>
      <strong>{e.label}</strong>
      {grid && e.text ? <span>{e.text}</span> : null}
      {e.locked ? <span className={s.lockLabel}>{t("locked", l)}</span> : null}
    </button>
  );
  return (
    <div
      className={s.workspace}
      data-detail-workspace={m.family}
      data-kidflix-navigation="r6"
      style={
        {
          "--work-accent": profile.accent,
          "--work-glow": profile.glow,
        } as CSSProperties
      }
    >
      <div className={s.mainColumn}>
        <header className={s.identity}>
          <div className={s.cover} data-vm-resource-cover>
            {cover ? (
              <img
                src={cover.url}
                alt={cover.alt || m.title}
                fetchPriority="high"
              />
            ) : (
              <I name={profile.icon} size={46} />
            )}
          </div>
          <div className={s.identityCopy}>
            <div className={`${s.visualMaxEyebrow} ${m.releaseId && !p.preview ? s.engagementRow : ""}`}>
              <I name="Sparkles" size={16} />
              {tr(["A discovery worth exploring", "Une découverte à explorer", "اكتشاف يستحق الاستكشاف"], l)}
              {m.releaseId ? (
                <span className={s.publishedMarker}>
                  <I name="CircleCheck" size={13} />
                  {tr(["Published", "Publié", "منشور"], l)}
                </span>
              ) : null}
              {m.releaseId && !p.preview ? (
                <>
                  {showViews?<span data-kidflix-public-detail-views
                    className={`${s.engagementBadge} ${s.engagementViews}`}
                    title={tr(["Recorded origin page requests; not unique visitors","Requêtes de pages enregistrées à l’origine ; pas des visiteurs uniques","طلبات الصفحات المسجلة؛ وليست زوارًا فريدين"],l)}
                  >
                    <Eye size={13} aria-hidden="true"/>
                    <span>{tr(["Page views","Vues de page","مشاهدات الصفحة"],l)}</span>
                    <strong aria-live="polite">{engagement?.pageRequests===undefined?"—":new Intl.NumberFormat(l).format(engagement.pageRequests)}</strong>
                  </span>:null}
                  <span className={`${s.engagementBadge} ${s.engagementClicks}`} title={tr(["Actual consented card-open events; hidden below five distinct subjects","Ouvertures réelles mesurées des cartes ; masquées sous cinq sujets distincts","فتح البطاقات بعد الموافقة؛ مخفي دون خمسة أشخاص"],l)}>
                    <MousePointerClick size={13} aria-hidden="true"/>
                    <span>{tr(["Measured clicks","Clics mesurés","النقرات المقاسة"],l)}</span>
                    <strong aria-live="polite">{engagement?.cardClicks==null?"—":new Intl.NumberFormat(l).format(engagement.cardClicks)}</strong>
                  </span>
                  <span className={s.engagementBadge} title={tr(["Unique consenting subjects who started learning","Sujets distincts ayant accepté la mesure et commencé","أشخاص وافقوا على القياس وبدأوا التعلم"],l)}>
                    <span>{tr(["Starts","Démarrages","البدايات"],l)}</span>
                    <strong>{!engagement||engagement.nativeAvailable===false?"—":engagement.clicks===null?"<5":new Intl.NumberFormat(l).format(engagement.clicks)}</strong>
                  </span>
                  {showViews&&displayViews.estimated?<span data-kidflix-estimated-views className={s.engagementBadge} title={tr(["Allocated historical estimate plus disclosed measured subjects, not page requests","Estimation historique répartie et sujets mesurés publiables, pas des requêtes de pages","تقدير تاريخي موزع وأشخاص مقاسون قابلون للنشر، وليس طلبات الصفحات"],l)}><span>{estimateLabel}</span><strong>{displayViews.total===null?"—":new Intl.NumberFormat(l).format(displayViews.total)}</strong></span>:null}
                </>
              ) : null}
            </div>
            {((showViews&&displayViews.estimated)||displayLikes.estimated)&&!p.preview?<span className={s.estimateDisclosure} data-kidflix-estimate>{tr(["Est. = includes historical allocations, not independently measured experience-level engagement.","Est. = inclut des allocations historiques, non mesurées individuellement par expérience.","تقدير = يشمل توزيعات تاريخية وليست قياسات مستقلة لكل تجربة."],l)}</span>:null}
            <div className={s.badges}>
              <span className={s.categoryBadge}>{tr(w.title, l)}</span>
              {!p.preview&&m.releaseId?<KidFlixBDBadge resourceKey={m.key} release={m.releaseId} locale={l}/>:null}
              {outputs.length || visualFiles.length ? (
                <span className={s.availability}>
                  {t("download", l)} · {p.preview?outputs.length:actions.downloadCount}
                </span>
              ) : null}
              {d.ageMin != null && d.ageMax != null ? (
                <span className={s.ageBadge}>
                  {d.ageMin}–{d.ageMax}
                </span>
              ) : null}
              <span className={s.languageBadge}>
                <I name="Languages" size={13} />
                {l === "fr" ? "Français" : l === "ar" ? "العربية" : "English"}
              </span>
              {str(d.edition) ? (
                <span className={s.vmEditionBadge}>
                  <I name="ShieldCheck" size={13} /> {str(d.edition)}
                </span>
              ) : null}
              {formats.map(format=><span key={format} className={s.visualMaxPdfBadge} data-kidflix-format={format}><I name={format==="PDF"?"FileText":format==="MP4"?"Play":format==="MP3"?"Headphones":format==="HTML"?"Layers":"Image"} size={13}/> {format}</span>)}
              {Number(d.estimatedMinutes) > 0 ? (
                <span className={s.visualMaxTimeBadge}>
                  <I name="Clock" size={13} /> {Number(d.estimatedMinutes)} min
                </span>
              ) : null}
              {privateResource ? (
                <span className={s.privateBadge}>
                  <I name="LockKeyhole" size={12} />
                  {t("private", l)}
                </span>
              ) : null}
            </div>
            <h1 id={titleId}>{m.title}</h1>
            {local(d, "summary", l) ? (
              <p className={s.lead}>{local(d, "summary", l)}</p>
            ) : null}
            {str(d.subject) ? (
              <div className={s.visualMaxSubject}>
                <I name="Target" size={16} />
                <span>{str(d.subject)}</span>
              </div>
            ) : null}
            <div className={s.facts}>
              {facts.slice(0, 8).map((f, i) => (
                <span key={i}>
                  <I name={f.icon} size={16} />
                  {f.label}
                </span>
              ))}
              {str(d.level) ? (
                <span>
                  <I name="Target" size={16} />
                  {d.level}
                </span>
              ) : null}
            </div>
          </div>
        </header>
        <div
          className={`${s.viewerRow} ${entries.length > 1 ? s.withRail : ""}`} data-kf-player-shell-r4
        >
          <div
            className={`${s.stage} ${immersive.active ? s.focus : ""} ${immersive.fallback ? s.immersiveFallback : ""}`}
            ref={stage}
            tabIndex={-1}
            role={immersive.active ? "dialog" : undefined}
            aria-modal={immersive.active || undefined}
            aria-label={immersive.active ? m.title : undefined}
            data-shape={profile.shape}
            data-kf-html={policy.ownsFullscreen ? "true" : "false"}
            data-kidflix-immersive-kind={policy.kind}
            data-kidflix-immersive-landscape={immersive.landscape ? "true" : "false"}
            data-kidflix-immersive-active={immersive.active ? "true" : "false"}
            data-kidflix-immersive-tools={immersiveTools ? "true" : "false"}
          >
            {immersive.active ? <div className={s.immersiveActions}>
              <button type="button" onClick={()=>setImmersiveTools(v=>!v)} aria-expanded={immersiveTools} aria-label={tr(["Player tools","Outils du lecteur","أدوات المشغل"],l)}><I name="SlidersHorizontal" size={17}/></button>
              <button type="button" onClick={()=>void immersive.close()} aria-label={tr(["Exit immersive view","Quitter l’affichage immersif","الخروج من العرض الغامر"],l)}><I name="Minimize" size={17}/></button>
            </div> : null}
            <div className={s.visualMaxPlayerBrand}>
              <span><I name={profile.icon} size={17} /> KidFlix Experience Player</span>
              <small data-kidflix-player-formats={formats.join(",")}>
                {activeFormat || (entries.length > 1
                  ? `${position + 1} / ${entries.length} · ${tr(["sections", "étapes", "خطوات"], l)}`
                  : tr(["Interactive resource viewer", "Lecteur de la ressource", "عارض المورد"], l))}
              </small>
            </div>
            <div className={s.modeRow}>
              {!policy.ownsFullscreen && policy.allowExpand ? (
                <>
                  <button
                    type="button"
                    className={s.focusButton}
                    ref={focusButton}
                    onClick={() => { void immersive.toggle(false); }}
                    aria-pressed={immersive.active}
                    aria-label={tr(
                      immersive.active
                        ? ["Exit immersive view", "Quitter l’affichage immersif", "الخروج من العرض الغامر"]
                        : ["Immersive view", "Vue immersive", "عرض غامر"],
                      l,
                    )}
                    title={tr(["Immersive view", "Vue immersive", "عرض غامر"], l)}
                    data-kidflix-immersive-toggle
                  >
                    <I name={immersive.active ? "Minimize" : "Maximize"} size={20} />
                  </button>
                  {policy.allowLandscape ? (
                    <button
                      type="button"
                      className={s.focusButton}
                      onClick={() => { void (immersive.active ? immersive.close() : immersive.open(true)); }}
                      aria-pressed={immersive.landscape}
                      aria-label={tr(
                        immersive.landscape
                          ? ["Exit landscape view", "Quitter l’affichage paysage", "الخروج من العرض الأفقي"]
                          : ["Immersive landscape", "Plein écran paysage", "ملء الشاشة أفقياً"],
                        l,
                      )}
                      title={tr(["Immersive landscape", "Plein écran paysage", "ملء الشاشة أفقياً"], l)}
                      data-kidflix-immersive-landscape
                    >
                      <I name="RotateCw" size={19} />
                    </button>
                  ) : null}
                </>
              ) : null}
              {immersive.notice ? (
                <span className={s.immersiveNotice} role="status">{immersive.notice}</span>
              ) : null}
            </div>
            <div
              className={s.canvas}
              data-workspace-canvas
              data-native-player-persistent
            >
              {children}
            </div>
            {entries.length > 1 ? (
            <aside
              className={s.thumbnailRail}
              ref={rail}
              aria-label={indexLabel}
            >
              {entries.map((e, i) => tile(e, i))}
            </aside>
          ) : null}
            {selectable && entries.length > 1 ? (
              <div className={s.position} data-workspace-position>
                <button
                  type="button"
                  aria-label={t("previous", l)}
                  disabled={position <= 0 || !entries[position - 1]?.patch}
                  onClick={() => select(entries[position - 1])}
                >
                  <I
                    name={l === "ar" ? "ChevronRight" : "ChevronLeft"}
                    size={20}
                  />
                </button>
                <input
                  type="range"
                  min={0}
                  max={entries.length - 1}
                  value={position}
                  aria-label={tr(
                    [
                      "Resource position",
                      "Position dans la ressource",
                      "الموضع في المورد",
                    ],
                    l,
                  )}
                  onChange={(e) => {
                    const next = entries[Number(e.target.value)];
                    if (next?.patch) select(next);
                  }}
                />
                <output aria-live="polite">
                  {position + 1} / {entries.length}
                </output>
                <button
                  type="button"
                  aria-label={t("next", l)}
                  disabled={
                    position >= entries.length - 1 ||
                    !entries[position + 1]?.patch
                  }
                  onClick={() => select(entries[position + 1])}
                >
                  <I
                    name={l === "ar" ? "ChevronLeft" : "ChevronRight"}
                    size={20}
                  />
                </button>
              </div>
            ) : null}
            {!policy.ownsFullscreen ? <div className={s.r4PlayerFooter}><span><I name="BookOpen" size={14}/>{tr(["Adaptive display","Affichage adaptatif","عرض متكيف"],l)}</span><span>{tr(w.title,l)} · {l.toUpperCase()}</span></div> : null}
          </div>
        </div>

        {(str(d.subject) || visibleTags.length > 0) ? (
          <section className={s.visualMaxLearningStrip}>
            <h2>
              <I name="Target" size={20} />
              {tr(["What you'll explore", "Ce que vous allez explorer", "ما ستستكشفه"], l)}
            </h2>
            <div>
              {[str(d.subject), ...visibleTags]
                .filter(Boolean)
                .filter((x, i, arr) => arr.indexOf(x) === i)
                .slice(0, 6)
                .map((value, i) => (
                  <Link
                    key={value}
                    href={path(l, "/explore?q=" + encodeURIComponent(value))}
                    className={s.visualMaxOutcome}
                  >
                    <I name={i % 2 === 0 ? "CircleCheck" : "Sparkles"} size={14} />
                    {value}
                  </Link>
                ))}
            </div>
          </section>
        ) : null}
      </div>
      <aside
        className={`${s.sideColumn} ${r8.sidebar}`} data-kidflix-resource-sidebar="r8" data-kidflix-resource-intelligence="r81" dir={l === "ar" ? "rtl" : "ltr"}
        aria-label={tr(
          [
            "Resource actions and details",
            "Actions et détails de la ressource",
            "إجراءات المورد وتفاصيله",
          ],
          l,
        )}
      >
        <section className={r8.acquisition} id="r5-published-files" data-kidflix-resource-console="r9" data-paired-actions={!outputs.length && classroomEnabled ? "true" : "false"} data-vm-format-count={outputs.length} data-vm-first-format={outputs[0]?.mime === "application/pdf" ? "pdf" : "other"}>
          <header className={r8.resourceHeader}>
            <span className={r8.headerIcon} aria-hidden="true"><I name={profile.icon} size={25} /></span>
            <div className={r8.headerCopy}>
              <h2>{tr(["Your resource", "Votre ressource", "موردك"], l)}</h2>
              <p>{tr(["Files, tools and actions for this resource", "Fichiers, outils et actions pour cette ressource", "ملفات وأدوات وإجراءات هذا المورد"], l)}</p>
            </div>
            <svg className={r8.headerArt} viewBox="0 0 90 68" aria-hidden="true" focusable="false">
              <path d="M9 52 59 43 82 52 33 63Z" fill="#ffcb45" stroke="#e6a52a" strokeWidth="2"/>
              <path d="M11 48 61 39 80 48 32 58Z" fill="#fff4d4"/>
              <path d="M14 39 61 30 81 40 34 50Z" fill="#1688db" stroke="#0966b6" strokeWidth="2"/>
              <path d="M17 35 62 26 78 35 34 45Z" fill="#e5f4ff"/>
              <path d="M47 30C47 18 47 13 51 7" fill="none" stroke="#438f30" strokeWidth="2.5"/>
              <path d="M49 19C34 19 30 9 29 3 43 2 49 8 49 19Z" fill="#79b83c"/>
              <path d="M50 14C51 3 61 1 71 2 70 13 61 18 50 14Z" fill="#3c9b40"/>
            </svg>
          </header>
          {visualFiles.length ? <VisualCollectionActions p={p}/> : null}
          {outputs.length > 0 ? (
            <div className={r8.fileStatus}>
              <span className={r8.available}><I name="CircleCheck" size={17} />{tr(["Files ready", "Fichiers disponibles", "ملفات جاهزة"], l)}</span>
              <span className={r8.fileCount}><I name="Layers" size={14} />{new Intl.NumberFormat(l).format(outputs.length)} {tr(outputs.length === 1 ? ["file", "fichier", "ملف"] : ["files", "fichiers", "ملفات"], l)}</span>
            </div>
          ) : null}
          {outputs.length ? (
            <div
              className={`${r8.formats} ${outputs.length === 1 ? r8.singleFormat : ""}`}
            >
              {outputs.slice(0, 2).map((o) => (
                <article
                  key={o.id}
                  className={
                    o.mime === "application/pdf" ? r8.pdf : r8.imageFormat
                  }
                >
                  <span className={r8.formatIcon}>
                    <I
                      name={o.mime === "application/pdf" ? "FileText" : "Image"}
                      size={34}
                    />
                    <small>
                      {o.mime === "application/pdf" ? "PDF" : "PNG"}
                    </small>
                  </span>
                  <div className={r8.fileInfo}>
                  <h3>{local(o, "label", l) || o.label}</h3>
                  <p>
                    {[
                      t(
                        o.scope === "page"
                          ? "page"
                          : o.scope === "set"
                            ? "set"
                            : "whole",
                        l,
                      ),
                      o.paper,
                      sidebarFileSize(o, l),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  </div>
                  <a
                    href={o.asset?.url || publishedOutputHref(m, o, l, !!p.preview)}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(event) => downloadFile(event, o)}
                  >
                    <I name="Download" size={17} />
                    <span>{t("download", l)}</span>
                  </a>
                </article>
              ))}
            </div>
          ) : (
            <a
              href="#kidflix-experience-player"
              className={r8.openResource}
              onClick={() => openPlayer()}
            >
              <I name={profile.icon} size={22} />
              <span className={r8.openResourceCopy}>{primary}</span>
              <span className={r8.openResourceArrow} aria-hidden="true"><I name={l === "ar" ? "ArrowLeft" : "ArrowRight"} size={18} /></span>
            </a>
          )}
          {outputs.length > 2 ? (
            <details className={r8.moreFiles}>
              <summary>
                {tr(
                  [
                    "All published files",
                    "Tous les fichiers publiés",
                    "جميع الملفات المنشورة",
                  ],
                  l,
                )}{" "}
                · {outputs.length}
              </summary>
              {files}
            </details>
          ) : null}
          {classroomEnabled ? (
            <button
              type="button"
              className={r8.visualMaxClassMode}
              data-kidflix-class-mode-launcher
              onClick={() => {
                if(p.openClassroom){setNotice("");p.openClassroom();return;}
                // Launch the existing native classroom reader. Never create a
                // second modal, timer, download path, or parallel experience.
                const classroom = stage.current?.querySelector<HTMLButtonElement>(
                  "[data-kidflix-open-class-mode]"
                );
                if (classroom && !classroom.disabled) {
                  setNotice("");
                  classroom.click();
                  return;
                }
                // Compatibility with older readers that expose only localized
                // native toolbar text. This is a fallback, not a new authority.
                const expectedLabel = j("classroom", l).trim();
                const fallback = Array.from(
                  stage.current?.querySelectorAll<HTMLButtonElement>("button") ?? []
                ).find((button) => button.textContent?.trim() === expectedLabel);
                if (fallback && !fallback.disabled) {
                  setNotice("");
                  fallback.click();
                  return;
                }
                const toggle = stage.current?.querySelector<HTMLButtonElement>(
                  "[data-workspace-session-toggle]"
                );
                if (toggle?.getAttribute("aria-expanded") === "false") toggle.click();
                setNotice(
                  tr(
                    [
                      "Open Class Mode from the resource reader toolbar.",
                      "Ouvrez le Mode Classe depuis la barre d’outils du lecteur.",
                      "افتح وضع الفصل من شريط أدوات قارئ المورد.",
                    ],
                    l
                  )
                );
              }}
            >
              <span className={r8.classModeIcon} aria-hidden="true">
                <I name="Presentation" size={24} />
              </span>
              <span className={r8.classModeCopy}>
                <span className={r8.classModeHeading}>
                  <strong>{tr(["Class Mode", "Mode Classe", "وضع الفصل"], l)}</strong>
                  {Number(d.estimatedMinutes) > 0 ? (
                    <span
                      className={r8.classModeDuration}
                      title={tr(["Estimated activity time", "Durée indicative de l’activité", "المدة التقديرية للنشاط"], l)}
                    >
                      <I name="Clock" size={12} />
                      {new Intl.NumberFormat(l).format(Number(d.estimatedMinutes))} {l === "ar" ? "د" : "min"}
                    </span>
                  ) : null}
                </span>
                <small>{tr([
                  "Present this resource in the classroom viewer",
                  "Présentez la ressource en vue classe",
                  "اعرض هذا المورد في وضع الفصل",
                ], l)}</small>
              </span>
              <span className={r8.classModeArrow} aria-hidden="true">
                <I name="ArrowRight" size={19} />
              </span>
            </button>
          ) : null}
          {/* KIDFLIX_ACTION_TRIO_POLISH_R1 */}
          <div className={r8.quickActions} data-printable={printable ? "true" : "false"}>
            <div className={r8.quickLoveSlot}>
              <LoveButton locale={l} />
            </div>
            {printable ? (
              pdf ? (
                <a
                  className={r8.printAction}
                  href={pdf.asset.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={tr(
                    [
                      "Open PDF, then use your browser’s Print command",
                      "Ouvrez le PDF, puis utilisez la commande Imprimer du navigateur",
                      "افتح PDF ثم استخدم أمر الطباعة في المتصفح",
                    ],
                    l,
                  )}
                >
                  <I name="Printer" size={20} />
                  <span>{tr(["Print PDF", "Imprimer le PDF", "طباعة PDF"], l)}</span>
                </a>
              ) : (
                <a
                  className={r8.printAction}
                  href={printImage}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={tr(
                    [
                      "Open the preview, then use your browser’s Print command",
                      "Ouvrez l’aperçu, puis utilisez la commande Imprimer du navigateur",
                      "افتح المعاينة ثم استخدم أمر الطباعة في المتصفح",
                    ],
                    l,
                  )}
                >
                  <I name="Printer" size={20} />
                  <span>{tr(["Print preview", "Imprimer l’aperçu", "طباعة المعاينة"], l)}</span>
                </a>
              )
            ) : null}
            <button
              type="button"
              className={r8.quickShare}
              onClick={() => setShare(true)}
              aria-haspopup="dialog"
              aria-label={tr(["Share this discovery", "Partager cette découverte", "شارك هذا الاكتشاف"], l)}
            >
              <span className={r8.quickActionIcon} aria-hidden="true">
                <I name="Share2" size={22} />
              </span>
              <span className={r8.quickActionCopy}>
                <strong>{tr(["Share", "Partager", "مشاركة"], l)}</strong>
                <small>{tr(["Send this resource", "Envoyer cette ressource", "أرسل هذا المورد"], l)}</small>
              </span>
              <I name={l === "ar" ? "ChevronLeft" : "ChevronRight"} size={16} />
            </button>
            <button
              type="button"
              className={r8.quickSave}
              onClick={() => {
                onSave();
                setNotice(
                  saved
                    ? tr(
                        [
                          "Removed from saved resources",
                          "Retiré des ressources enregistrées",
                          "تمت الإزالة من الموارد المحفوظة",
                        ],
                        l,
                      )
                    : t("saved", l),
                );
              }}
              aria-pressed={saved}
              aria-label={tr(
                saved
                  ? ["Remove from my library", "Retirer de ma bibliothèque", "إزالة من مكتبتي"]
                  : ["Save this discovery", "Enregistrer cette découverte", "احفظ هذا الاكتشاف"],
                l,
              )}
            >
              <span className={r8.quickActionIcon} aria-hidden="true">
                <I name={saved ? "BookmarkCheck" : "Bookmark"} size={22} />
              </span>
              <span className={r8.quickActionCopy}>
                <strong>{tr(
                  saved ? ["Saved", "Enregistré", "تم الحفظ"] : ["Save", "Enregistrer", "حفظ"],
                  l,
                )}</strong>
                <small>{tr(
                  saved
                    ? ["In your library", "Dans votre bibliothèque", "في مكتبتك"]
                    : ["Keep for later", "Retrouver plus tard", "احتفظ به لوقت لاحق"],
                  l,
                )}</small>
              </span>
              <I name={l === "ar" ? "ChevronLeft" : "ChevronRight"} size={16} />
            </button>
          </div>
          {!p.preview && m.releaseId && str(m.key) && str(m.title) ? <EasyQR key={m.key + ":" + l + ":" + m.releaseId} resourceKey={m.key} title={m.title} locale={l} /> : null}
          <p className={r8.actionStatus} role="status">
            {notice}
          </p>
        </section>
        <section className={r8.visualMaxProgress} aria-label={tr(["Reading progress", "Progression", "التقدم"], l)}>
          <svg className={r8.progressArt} viewBox="0 0 110 75" aria-hidden="true" focusable="false">
            <path d="M0 75Q50 28 110 50V75Z" fill="#d4edb5"/>
            <path d="M37 75Q76 38 110 45V75Z" fill="#b8df8e"/>
            <path d="M79 51Q82 25 94 10" fill="none" stroke="#549a39" strokeWidth="2.5"/>
            <path d="M84 33Q63 33 62 14 82 14 84 33Z" fill="#83bb43"/>
            <path d="M87 25Q88 4 106 3 107 23 87 25Z" fill="#4b9c3e"/>
          </svg>
          <div className={r8.progressHeader}>
            <span className={r8.progressIcon}><BarChart3 size={21} aria-hidden="true" /></span>
            <h2>{tr(["Your progress", "Votre progression", "تقدمك"], l)}</h2>
            <strong>{resourceProgress.percent === null ? "—" : new Intl.NumberFormat(l, {style:"percent"}).format(resourceProgress.percent / 100)}</strong>
          </div>
          {resourceProgress.percent !== null ? <progress value={resourceProgress.percent} max={100} aria-label={tr(["Progress", "Progression", "التقدم"], l)} /> : null}
          <p><I name="Target" size={15} /> <span>{resourceProgress.detail}</span></p>
        </section>
        <section className={r8.metadata}>
          <h2><I name="Info" size={22} />{tr(["Information", "Informations", "المعلومات"], l)}</h2>
          {m.family === "visual-cards" && entries.find((e) => e.image && !e.locked)?.image ? (
            <img className={r8.metadataArt} src={entries.find((e) => e.image && !e.locked)?.image} alt="" loading="lazy" />
          ) : null}
          <dl>
            {resourceRows.map((r) => (
              <div key={r.key} data-resource-field={r.key}>
                <dt>
                  <I name={r.icon} size={16} />
                  {r.label}
                </dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        </section>
        {resourceKeywords.length > 0 ? (
          <section className={r8.visualMaxKeywords}>
            <h2>
              <Tag size={21} aria-hidden="true" />
              {tr(["Keywords", "Mots-clés", "الكلمات المفتاحية"], l)}
            </h2>
            <div className={r8.visualMaxKeywordList}>
              {resourceKeywords.map((tag) => (
                <Link
                  key={tag}
                  href={path(l, "/explore?q=" + encodeURIComponent(tag))}
                >
                  <Tag size={13} aria-hidden="true" />{tag}
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        {objectiveLabels.length > 0 ? (
          <section className={s.vmObjectives}>
            <h2><I name="Target" size={24} /> {tr(["Learning objectives", "Objectifs d’apprentissage", "أهداف التعلم"], l)}</h2>
            <ul>
              {objectiveLabels.map((objective, i) => (
                <li key={i}><I name="CircleCheck" size={16} /><span>{objective}</span></li>
              ))}
            </ul>
          </section>
        ) : null}
        <section className={s.personalNote}>
          <I
            name={privateResource ? "LockKeyhole" : "BookmarkCheck"}
            size={24}
          />
          <div>
            <strong>
              {tr(
                privateResource
                  ? [
                      "Your personal workspace",
                      "Votre espace personnel",
                      "مساحتك الشخصية",
                    ]
                  : [
                      "Keep your discoveries together",
                      "Rassemblez vos découvertes",
                      "اجمع اكتشافاتك",
                    ],
                l,
              )}
            </strong>
            <p>
              {tr(
                d.continuityPolicy === "none"
                  ? [
                      "Progress is not stored for this edition.",
                      "La progression n’est pas conservée pour cette édition.",
                      "لا يُحفظ التقدم لهذا الإصدار.",
                    ]
                  : [
                      "Your place follows this edition’s continuity settings.",
                      "Votre position suit les réglages de continuité de cette édition.",
                      "يتبع موضعك إعدادات الاستمرارية لهذا الإصدار.",
                    ],
                l,
              )}
            </p>
            <Link href={path(l, "/my")}>
              {tr(
                ["Open my library", "Ouvrir ma bibliothèque", "افتح مكتبتي"],
                l,
              )}{" "}
              →
            </Link>
          </div>
        </section>
        <button
          type="button"
          className={s.visualMaxGuide}
          onClick={() => {
            const next = hasActivities ? "activities" : guidanceItems.length ? "advice" : "info";
            changeTab(next);
            requestAnimationFrame(() => document.getElementById(tabId + "-" + next)?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
          }}
        >
          <I name="Sparkles" size={25} />
          <span>
            <strong>{tr(["How to use it?", "Comment l’utiliser ?", "كيف تستخدمه؟"], l)}</strong>
            <small>{tr(["Discover existing tips, activities and category tools.", "Retrouvez les conseils, activités et outils disponibles.", "اكتشف الإرشادات والأنشطة والأدوات المتاحة."], l)}</small>
          </span>
          <I name={l === "ar" ? "ChevronLeft" : "ChevronRight"} size={20} />
        </button>
      </aside>
        {/* KidFlix R6: exactly one horizontal navigation below the stable native player. */}
        <section className={s.detailNavigator} data-kidflix-horizontal-experience data-kidflix-resource-console-r11>
          <div
            className={s.detailNavigation}
            role="tablist"
            aria-label={tr(["Resource information", "Informations sur la ressource", "معلومات المورد"], l)}
          >
            {tabs.map((v, i) => (
              <button
                type="button"
                key={v.id}
                className={s.detailTabButton}
                role="tab"
                id={tabId + "-" + v.id}
                aria-controls={tabId + "-panel-" + v.id}
                aria-selected={activeTab === v.id}
                tabIndex={activeTab === v.id ? 0 : -1}
                onClick={() => changeTab(v.id)}
                onKeyDown={(e) => keys(e, i)}
              >
                <I name={v.icon} size={17} />
                <span>{v.label}</span>
              </button>
            ))}
          </div>
          {tabs.some((item) => item.id === "objectives") ? (
          <div
            className={s.detailPane}
            id={tabId + "-panel-objectives"}
            role="tabpanel"
            aria-labelledby={tabId + "-objectives"}
            hidden={activeTab !== "objectives"}
          >
            <h2 className={s.detailPaneTitle}>
              <I name="Target" size={20} />
              {tr(["Learning objectives", "Objectifs d’apprentissage", "الأهداف التعليمية"], l)}
            </h2>
            {objectiveLabels.length ? (
              <ul className={s.detailObjectiveList}>
                {objectiveLabels.map((objective, i) => (
                  <li key={i}><I name="Check" size={16} /><span>{objective}</span></li>
                ))}
              </ul>
            ) : (
              <p className={s.detailEmpty}>{tr([
                "No learning objectives have been provided for this resource.",
                "Aucun objectif d’apprentissage n’a été renseigné pour cette ressource.",
                "لم تُدرج أهداف تعليمية لهذا المورد.",
              ], l)}</p>
            )}
          </div>
          ) : null}
          {tabs.some((item) => item.id === "content") ? (
          <div
            className={s.detailPane}
            id={tabId + "-panel-content"}
            role="tabpanel"
            aria-labelledby={tabId + "-content"}
            hidden={activeTab !== "content"}
          >
            <div className={s.detailPaneHeading}>
              <h2 className={s.detailPaneTitle}><I name="List" size={20} />{indexLabel}</h2>
              {entries.length ? (
                <label className={s.search}>
                  <I name="Search" size={17} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t("search", l)}
                    aria-label={t("search", l)}
                  />
                </label>
              ) : null}
            </div>
            {entries.length ? (
              <>
                <p className={s.indexCount} role="status">
                  {matching.length} / {entries.length} {tr(profile.noun, l)}
                </p>
                <div className={s.indexGrid}>
                  {matching.map((e, i) => tile(e, i, true))}
                </div>
                {!matching.length ? (
                  <p className={s.detailEmpty} role="status">{tr([
                    "No matching content. Try another search.",
                    "Aucun contenu correspondant. Essayez une autre recherche.",
                    "لا يوجد محتوى مطابق. جرّب بحثاً آخر.",
                  ], l)}</p>
                ) : null}
              </>
            ) : outputs.length ? (
              <ul className={s.detailFileList}>
                {outputs.map((o) => (
                  <li key={o.id}>
                    <I name={o.mime === "application/pdf" ? "FileText" : "Image"} size={17} />
                    <span>{local(o, "label", l) || o.label}</span>
                    <small>{o.mime === "application/pdf" ? "PDF" : "PNG"}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.detailEmpty}>{tr([
                "No separate contents index is published for this resource.",
                "Aucun sommaire distinct n’est publié pour cette ressource.",
                "لا يتوفر فهرس منفصل منشور لهذا المورد.",
              ], l)}</p>
            )}
          </div>
          ) : null}
          {tabs.some((item) => item.id === "advice") ? (
          <div
            className={s.detailPane}
            id={tabId + "-panel-advice"}
            role="tabpanel"
            aria-labelledby={tabId + "-advice"}
            hidden={activeTab !== "advice"}
          >
            <h2 className={s.detailPaneTitle}>
              <I name="Lightbulb" size={20} />
              {tr(["Guidance for use", "Conseils d’utilisation", "إرشادات الاستخدام"], l)}
            </h2>
            {guidanceItems.length ? (
              <div className={s.detailGuidanceGrid}>
                {guidanceItems.map((item) => (
                  <section key={item.title} className={s.detailGuidanceItem}>
                    <h3>{item.title}</h3>
                    <p>{item.value}</p>
                  </section>
                ))}
              </div>
            ) : (
              <p className={s.detailEmpty}>{tr([
                "No additional guidance has been published for this resource.",
                "Aucun conseil supplémentaire n’a été publié pour cette ressource.",
                "لم تُنشر إرشادات إضافية لهذا المورد.",
              ], l)}</p>
            )}
          </div>
          ) : null}
          {tabs.some((item) => item.id === "activities") ? (
          <div
            className={s.detailPane}
            id={tabId + "-panel-activities"}
            role="tabpanel"
            aria-labelledby={tabId + "-activities"}
            hidden={activeTab !== "activities"}
          >
            <h2 className={s.detailPaneTitle}><I name="Puzzle" size={20} />{toolsLabel}</h2>
            {visitedTools ? <CategoryDesk p={{ ...p, openPlayer }} /> : null}
          </div>
          ) : null}
          <div
            className={s.detailPane}
            id={tabId + "-panel-info"}
            role="tabpanel"
            aria-labelledby={tabId + "-info"}
            hidden={activeTab !== "info"}
          >
            <h2 className={s.detailPaneTitle}>
              <I name="Info" size={20} />
              {tr(["Resource details", "Détails de la ressource", "تفاصيل المورد"], l)}
            </h2>
            {fieldRows.length ? (
              <dl className={s.detailInfoGrid}>
                {fieldRows.map((row) => (
                  <div key={row.label}>
                    <dt><I name={row.icon} size={16} />{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {keywordLinks.length ? (
              <div className={s.detailKeywords}>
                {keywordLinks.map((tag) => (
                  <Link key={tag} href={path(l, "/explore?q=" + encodeURIComponent(tag))}>{tag}</Link>
                ))}
              </div>
            ) : null}
            {dossier ? <div className={s.detailEmbeddedDossier}>{dossier}</div> : null}
            <div className={s.detailInfoLinks}>
              <Link href={path(l, "/explore/" + m.family)}>
                <I name="Layers" size={16} />
                {tr(["Explore similar resources", "Ressources associées", "موارد مرتبطة"], l)}
              </Link>
              <Link href={path(l, "/my")}>
                <I name="Bookmark" size={16} />
                {tr(["My library", "Ma bibliothèque", "مكتبتي"], l)}
              </Link>
            </div>
          </div>
        </section>
        {related ? <div className={s.vmRelated}>{related}</div> : null}
      {share ? (
        <Modal
          title={tr(
            [
              "Share this resource",
              "Partager cette ressource",
              "مشاركة المورد",
            ],
            l,
          )}
          locale={l}
          onClose={() => setShare(false)}
        >
          {p.preview ? <p role="status">{tr(["Sharing preview · no public activity is recorded", "Aperçu du partage · aucune activité publique enregistrée", "معاينة المشاركة · لا يُسجّل نشاط عام"], l)}</p> : <SocialToolbar resourceKey={m.key} title={m.title} locale={l} />}
        </Modal>
      ) : null}
    </div>
  );
}
