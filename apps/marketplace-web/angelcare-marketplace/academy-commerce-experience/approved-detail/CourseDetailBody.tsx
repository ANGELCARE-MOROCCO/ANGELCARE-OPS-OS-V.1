"use client";
import {BDBadge} from '../../bd-network/Badge';
import { useState, type ReactNode, type RefObject } from "react";
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Clock3,
  FileText,
  GraduationCap,
  Headphones,
  Heart,
  Languages,
  MapPin,
  Search,
  Share2,
  ShieldCheck,
  Target,
  UserRound,
  Users,
  Gift,
  Layers,
  Star,
  CheckCircle2,
} from "lucide-react";
import type { AcademySection, AcademyView, SectionConfig } from "../model";
import { cohortOpen } from "../model";
import { AcademyCurriculum } from "../AcademyCurriculum";
import { optionLabel, t } from "../copy";
import { RichDescription } from "../../atomic-dossier/RichDescription";
import {
  Gallery,
  DetailFacts,
  InformationAccordion,
  ui,
} from "../../atomic-dossier/CommerceDesign";
import { EditorialExperience } from "../../atomic-merchandising/EditorialExperience";
import { OfferDiscovery } from "../../offer-discovery/OfferDiscovery";
import type { DiscoverySelection } from "../../offer-discovery/model";
import { ProductReviews } from "../../product-commerce-experience/approved-detail/ProductReviews";
import { journeyLabel } from "../../atomic-dossier/contract";
import {
  L,
  courseFacts,
  materialRows,
  practicalRows,
  certificationText,
  sourceStages,
  courseStages,
  firstImage,
  heroImage,
  sectionTitle,
  publicDetails,
  groupText,
} from "./projection";
import s from "./course-detail.module.css";
export type CourseDetailProps = {
  view: AcademyView;
  prefix: string;
  price: string;
  configs: SectionConfig[];
  roles: Set<AcademySection>;
  selection: Record<string, unknown>;
  stage: number;
  goals: string[];
  selected: Array<{ key: string; label: string; value: string }>;
  cohort: AcademyView["cohorts"][number] | undefined;
  enrolment: RefObject<HTMLElement | null>;
  action: RefObject<HTMLButtonElement | null>;
  change: (key: string, value: unknown) => void;
  goal: (value: string) => void;
  go: () => void;
  jump: () => void;
  onAdvice: () => void;
  onSave: () => void;
  onShare: () => void;
  setStage: (stage: number) => void;
  saved: boolean;
  saveBusy: boolean;
  previewOnly: boolean;
  error: string;
  notice: string;
  footer: boolean;
  previewDiscovery?: DiscoverySelection;
};
export function CourseDetailBody(p: CourseDetailProps) {
  const { view: v, roles, prefix, price } = p,
    l = v.locale,
    [query, setQuery] = useState(""),
    [allDetails, setAllDetails] = useState(false),
    [briefSaved, setBriefSaved] = useState(false);
  const hero = heroImage(v),
    facts = courseFacts(v),
    materials = materialRows(v),
    details = publicDetails(v),
    filtered = details.filter((f) =>
      (f.label + " " + f.value)
        .toLocaleLowerCase(l)
        .includes(query.trim().toLocaleLowerCase(l)),
    ),
    quickDetails = details
      .filter((f) =>
        /^(duration|duration_hours|language|delivery_modality|format|level|certificate|certificate_enabled|participant_minimum|participant_maximum)$/.test(
          f.key,
        ),
      )
      .slice(0, 8),
    shownDetails = query.trim() || allDetails ? filtered : quickDetails,
    date = (value: string | null) =>
      value
        ? new Intl.DateTimeFormat(l, {
            dateStyle: "medium",
            timeZone: "UTC",
          }).format(new Date(value))
        : "";
  const allowed = (role: AcademySection) => roles.has(role),
    anchor = (role: string) => prefix + "-" + role;

  const responsive = (role: AcademySection) => {
    const c = p.configs.find((x) => x.role === role);
    return {
      "data-mobile": c?.mobileVisible,
      "data-tablet": c?.tabletVisible,
      "data-desktop": c?.desktopVisible,
    };
  };
  const decision = (
    <aside
      ref={p.enrolment}
      id={anchor("enrolment")}
      className={s.decision}
      tabIndex={-1}
    >
      <h2>
        {L(
          l,
          "Votre projet de formation",
          "Your training project",
          "مشروعكم التدريبي",
        )}
      </h2>
      <strong className={s.price}>{price}</strong>
      {groupText(v) ? (
        <small>
          {L(l, "Groupe annoncé", "Published group", "المجموعة المعلنة")} ·{" "}
          {groupText(v)}
        </small>
      ) : null}
      <dl className={s.miniFacts}>
        {facts
          .filter((f) => ["mode", "group"].includes(f.key))
          .map((f) => (
            <div key={f.key}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
      </dl>
      {v.choices.length ? (
        <div className={s.choices}>
          {v.choices.map((c) => (
            <fieldset key={c.key}>
              <legend>
                {c.label}
                {c.required ? " *" : ""}
              </legend>
              {c.values.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={p.selection[c.key] === value}
                  onClick={() => p.change(c.key, value)}
                >
                  {optionLabel(value, l)}
                </button>
              ))}
            </fieldset>
          ))}
        </div>
      ) : null}
      {v.cohorts.length ? (
        <label>
          <span>
            <CalendarDays />
            {t(l, "sessions")}
          </span>
          <select
            aria-label={t(l, "sessions")}
            value={String(p.selection.cohortId || "")}
            onChange={(e) => p.change("cohortId", e.target.value)}
          >
            <option value="">{t(l, "planning")}</option>
            {v.cohorts.map((c) => (
              <option key={c.id} value={c.id} disabled={!cohortOpen(c)}>
                {c.name} · {date(c.startsAt)} ·{" "}
                {t(l, cohortOpen(c) ? "open" : "closed")}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className={s.info}>
          <CalendarDays />
          {t(l, "planning")}
        </p>
      )}
      <button
        type="button"
        className={s.textButton}
        onClick={() =>
          document
            .getElementById(anchor("brief"))
            ?.scrollIntoView({ block: "center", behavior: "smooth" })
        }
      >
        {L(
          l,
          "Personnaliser mes objectifs",
          "Personalise my goals",
          "تخصيص أهدافي",
        )}{" "}
        <ArrowRight />
      </button>
      {p.selected.length ? (
        <details className={s.summary}>
          <summary>
            {t(l, "summary")} <ChevronDown />
          </summary>
          <dl>
            {p.selected.map((r) => (
              <div key={r.key}>
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
      <button
        type="button"
        data-action="enroll"
        ref={p.action}
        className={s.primary}
        disabled={!v.canEnroll}
        onClick={p.go}
      >
        {v.canEnroll ? journeyLabel(v.schemaKey, l) : ui[l].availability}
        <ArrowRight />
      </button>
      <button type="button" className={s.secondary} onClick={p.onAdvice}>
        <Headphones />
        {ui[l].helpAction}
        <ArrowRight />
      </button>
      <small>{t(l, "checkNote")}</small>
      {p.error ? (
        <p role="alert" className={s.error}>
          {p.error}
        </p>
      ) : null}
      {p.notice ? <p role="status">{p.notice}</p> : null}
    </aside>
  );
  const editorial = (role: "desire" | "understand" | "guidance") => (
    <div className={s.editorial}>
      <EditorialExperience
        editorial={v.editorial}
        locale={l}
        prefix={prefix}
        available={[...roles]}
        onAdvice={p.onAdvice}
        currentId={v.id}
        role={role}
        variant="chapter"
      />
    </div>
  );
  return (
    <main
      className={s.page}
      lang={l}
      dir={l === "ar" ? "rtl" : "ltr"}
      data-domain="academy"
      data-ac-academy-commerce="approved-r1"
      data-academy-schema={v.schemaKey}
    >
      {hero ? <link rel="preload" as="image" href={hero.url} /> : null}
      {p.previewOnly ? <p className={s.info}>{ui[l].preview}</p> : null}
      <nav className={s.breadcrumb}>
        <Link href={"/angelcare-marketplace/" + l + "/marketplace"}>
          Marketplace
        </Link>
        <span>/</span>
        <Link href={"/angelcare-marketplace/" + l + "/academy"}>Academy</Link>
        <span>/</span>
        <span>{v.name}</span>
      </nav>
      {allowed("opening") ? (
        <div className={s.hero} {...responsive("opening")}>
          <div className={s.media}>
            {hero?.editorial ? (
              <>
                <figure className={s.editorialHero}>
                  <img
                    src={hero.url}
                    alt={L(
                      l,
                      "Visuel éditorial de formation",
                      "Training editorial visual",
                      "صورة تحريرية للتدريب",
                    )}
                    fetchPriority="high"
                  />
                  <figcaption>
                    {L(
                      l,
                      "Visuel éditorial",
                      "Editorial visual",
                      "صورة تحريرية",
                    )}
                  </figcaption>
                </figure>
                {v.media.length ? (
                  <div className={s.attachments}>
                    <Gallery media={v.media} name={v.name} locale={l} />
                  </div>
                ) : null}
              </>
            ) : (
              <Gallery media={v.media} name={v.name} locale={l} />
            )}
          </div>
          <div className={s.identity}>
            <div className={s.identityLine}>
              <span>ACADEMY</span>
              {v.reference ? <small>{v.reference}</small> : null}
            </div>
            {!p.previewOnly&&<BDBadge kind="academy" id={v.id}/>}<h1>{v.name}</h1>
            {v.lead ? <p>{v.lead}</p> : null}
            <div className={s.factGrid}>
              {facts.map((f, i) => {
                const Icon =
                  [MapPin, Languages, Clock3, Users, GraduationCap][i] ||
                  FileText;
                return (
                  <div key={f.key}>
                    <Icon />
                    <span>
                      <small>{f.label}</small>
                      <b>{f.value}</b>
                    </span>
                  </div>
                );
              })}
            </div>
            <div className={s.utilities}>
              <button
                type="button"
                disabled={p.saveBusy || p.previewOnly}
                aria-pressed={p.saved}
                onClick={p.onSave}
              >
                <Heart />
                {ui[l][p.saved ? "saved" : "save"]}
              </button>
              <button type="button" onClick={p.onShare}>
                <Share2 />
                {ui[l].share}
              </button>
            </div>
          </div>
          {decision}
        </div>
      ) : null}
      <nav
        className={s.anchors}
        aria-label={L(
          l,
          "Rubriques de la formation",
          "Course sections",
          "أقسام الدورة",
        )}
      >
        {(
          [
            "description",
            "outcomes",
            "curriculum",
            "included",
            "organisation",
            "conditions",
            "reviews",
            "faq",
          ] as AcademySection[]
        )
          .filter(allowed)
          .map((role) => (
            <a key={role} href={"#" + anchor(role)}>
              {sectionTitle(
                v,
                role,
                (
                  {
                    description: L(l, "L’essentiel", "Overview", "الأساسيات"),
                    outcomes: L(l, "Acquis", "Outcomes", "المكتسبات"),
                    curriculum: L(l, "Programme", "Programme", "البرنامج"),
                    included: L(l, "Inclus", "Included", "المشمول"),
                    organisation: L(
                      l,
                      "Organisation",
                      "Organisation",
                      "التنظيم",
                    ),
                    conditions: L(l, "Conditions", "Conditions", "الشروط"),
                    reviews: L(l, "Avis", "Reviews", "الآراء"),
                    faq: L(l, "Questions", "Questions", "الأسئلة"),
                  } as Record<string, string>
                )[role],
              )}
            </a>
          ))}
        {allowed("opening") ? (
          <button type="button" className={s.primary} onClick={p.jump}>
            {journeyLabel(v.schemaKey, l)}
            <ArrowRight />
          </button>
        ) : null}
      </nav>
      {allowed("outcomes") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="outcomes"
          title={L(
            l,
            "Ce que cette formation change pour votre équipe",
            "What this training brings to your team",
            "ما تضيفه هذه الدورة لفريقكم",
          )}
        >
          <div className={s.outcomes}>
            {v.outcomes.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={p.goals.includes(value)}
                onClick={() => p.goal(value)}
              >
                {p.goals.includes(value) ? <Check /> : <Target />}
                <b>{value}</b>
              </button>
            ))}
          </div>
        </Section>
      ) : null}
      {allowed("description") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="description"
          title={L(
            l,
            "Une formation pour faire avancer votre projet",
            "Training to move your project forward",
            "تدريب يدعم تقدم مشروعكم",
          )}
        >
          <div className={s.description}>
            <RichDescription text={v.description} />
          </div>
        </Section>
      ) : null}
      {allowed("curriculum") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="curriculum"
          title={
            v.curriculumKind === "axes" ? t(l, "axes") : t(l, "curriculum")
          }
        >
          <div className={s.curriculum}>
            <AcademyCurriculum view={v} onGoal={p.goal} picked={p.goals} />
            <aside className={s.brief} id={anchor("brief")}>
              <h3>
                {L(
                  l,
                  "Mon brief de formation",
                  "My training brief",
                  "ملخص تدريبي",
                )}
              </h3>
              <small>{t(l, "goals")}</small>
              <div className={s.tags}>
                {p.goals.map((g) => (
                  <button type="button" key={g} onClick={() => p.goal(g)}>
                    {g} ×
                  </button>
                ))}
              </div>
              <label>
                {t(l, "organisation")}
                <input
                  value={String(p.selection.organizationName || "")}
                  maxLength={240}
                  onChange={(e) => {
                    p.change("organizationName", e.target.value);
                    setBriefSaved(false);
                  }}
                />
              </label>
              <label>
                {L(
                  l,
                  "Votre contexte, vos situations et vos priorités",
                  "Your context, situations and priorities",
                  "سياقكم ووضعياتكم وأولوياتكم",
                )}
                <textarea
                  value={String(p.selection.learningGoal || "")}
                  maxLength={1000}
                  rows={3}
                  onChange={(e) => {
                    p.change("learningGoal", e.target.value);
                    setBriefSaved(false);
                  }}
                />
              </label>
              <button
                type="button"
                className={s.secondary}
                onClick={() => setBriefSaved(true)}
              >
                <ClipboardList />
                {L(l, "Conserver mes objectifs", "Keep my goals", "حفظ أهدافي")}
              </button>
              {briefSaved ? (
                <small role="status">
                  {p.previewOnly ? ui[l].preview : t(l, "briefReady")}
                </small>
              ) : null}
            </aside>
          </div>
        </Section>
      ) : null}
      {allowed("curriculum") || allowed("description")
        ? editorial("understand")
        : null}
      {allowed("included") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="included"
          title={L(
            l,
            "Tout ce qui accompagne votre formation",
            "Everything included with your training",
            "كل ما يرافق دورتكم",
          )}
        >
          <div className={s.materials}>
            {materials.map((f, i) => {
              const Icon = [
                Users,
                BookOpen,
                ClipboardList,
                Layers,
                Gift,
                GraduationCap,
              ][i % 6];
              return (
                <article key={f.key}>
                  <Icon />
                  <div>
                    <h3>{f.label}</h3>
                    {f.value ? <p>{f.value}</p> : null}
                  </div>
                </article>
              );
            })}
          </div>
        </Section>
      ) : null}
      {allowed("organisation") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="organisation"
          title={L(
            l,
            "Une organisation adaptée à votre établissement",
            "Organisation that fits your establishment",
            "تنظيم يناسب مؤسستكم",
          )}
        >
          <div className={s.organisation}>
            <article>
              <UserRound />
              <div>
                <h3>{L(l, "Pour qui ?", "Who is it for?", "لمن؟")}</h3>
                <p>{v.eligibility || v.audiences.join(" · ")}</p>
              </div>
            </article>
            <article>
              <Users />
              <div>
                <h3>
                  {L(
                    l,
                    "Groupe & durée",
                    "Group and duration",
                    "المجموعة والمدة",
                  )}
                </h3>
                {groupText(v) ? <p>{groupText(v)}</p> : null}
                <p>{v.duration}</p>
              </div>
            </article>
            <article>
              <CalendarDays />
              <div>
                <h3>
                  {L(
                    l,
                    "Lieu & sessions",
                    "Location and sessions",
                    "المكان والدورات",
                  )}
                </h3>
                <p>{v.cohorts.length ? t(l, "sessions") : t(l, "planning")}</p>
                <p>{optionLabel(v.mode, l)}</p>
                <button
                  type="button"
                  className={s.textButton}
                  onClick={p.onAdvice}
                >
                  {L(
                    l,
                    "Étudier mon organisation",
                    "Discuss my organisation",
                    "مناقشة التنظيم",
                  )}
                  <ArrowRight />
                </button>
              </div>
            </article>
          </div>
          {v.preparation.length ? (
            <InformationAccordion locale={l} rows={v.preparation} />
          ) : null}
        </Section>
      ) : null}
      {allowed("cohorts") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="cohorts"
          title={t(l, "sessions")}
        >
          <div className={s.cohorts}>
            {v.cohorts.map((c) => (
              <article key={c.id} data-selected={p.selection.cohortId === c.id}>
                <h3>{c.name}</h3>
                <span className={s.badge}>
                  {t(
                    l,
                    c.available === 0
                      ? "full"
                      : cohortOpen(c)
                        ? "open"
                        : c.status === "active"
                          ? "active"
                          : "upcoming",
                  )}
                </span>
                <p>
                  {[date(c.startsAt), date(c.endsAt)]
                    .filter(Boolean)
                    .join(" — ")}
                </p>
                <p>{[c.site, c.trainer].filter(Boolean).join(" · ")}</p>
                {c.available !== null ? (
                  <small>
                    {L(
                      l,
                      "Places publiées",
                      "Published places",
                      "المقاعد المعلنة",
                    )}{" "}
                    : {c.available}
                  </small>
                ) : null}
                <button
                  type="button"
                  disabled={!cohortOpen(c)}
                  className={s.secondary}
                  onClick={() => {
                    p.change("cohortId", c.id);
                    p.jump();
                  }}
                >
                  {t(l, p.selection.cohortId === c.id ? "kept" : "choose")}
                  <ArrowRight />
                </button>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
      {allowed("trainers") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="trainers"
          title={L(l, "Votre encadrement", "Your trainers", "المؤطرون")}
        >
          <div className={s.trainers}>
            {v.trainers.map((t) => (
              <article key={t.id}>
                {t.photo ? (
                  <img src={t.photo} alt={t.name} loading="lazy" />
                ) : (
                  <UserRound />
                )}
                <div>
                  <h3>{t.name}</h3>
                  <p>{t.bio}</p>
                  <small>
                    {[
                      ...t.languages.map((x) => optionLabel(x, l)),
                      ...t.skills,
                    ].join(" · ")}
                  </small>
                </div>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
      {allowed("assessment") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="assessment"
          title={L(
            l,
            "Préparation, évaluation & certification",
            "Preparation, assessment and certification",
            "التحضير والتقييم والشهادة",
          )}
        >
          <DetailFacts locale={l} rows={v.assessment} />
          <p className={s.info}>
            <GraduationCap />
            {certificationText(v)}
          </p>
        </Section>
      ) : null}
      {allowed("pathway") && v.pathway ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="pathway"
          title={L(
            l,
            "Votre parcours de formation",
            "Your training pathway",
            "مساركم التدريبي",
          )}
        >
          <ol className={s.pathway}>
            {v.pathway.components.map((c, i) => (
              <li key={i}>
                <b>{String(i + 1).padStart(2, "0")}</b>
                <span>{c.label}</span>
                {c.slug ? (
                  <Link
                    href={
                      "/angelcare-marketplace/" +
                      l +
                      "/marketplace/item/" +
                      encodeURIComponent(c.slug)
                    }
                  >
                    <ArrowRight />
                  </Link>
                ) : null}
              </li>
            ))}
          </ol>
          <DetailFacts locale={l} rows={v.pathway.requirements} />
        </Section>
      ) : null}
      {allowed("process") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="process"
          title={L(
            l,
            "Avant, pendant, après : votre parcours",
            "Before, during and after: your journey",
            "قبل الدورة وأثناءها وبعدها",
          )}
        >
          <div className={s.process} data-five={courseStages(v).length === 5}>
            {(courseStages(v).length
              ? courseStages(v)
              : (["processOne", "processTwo", "processThree"] as const).map(
                  (key, i) => ({
                    title: t(l, key),
                    body: t(
                      l,
                      (
                        [
                          "processOneCopy",
                          "processTwoCopy",
                          "processThreeCopy",
                        ] as const
                      )[i],
                    ),
                  }),
                )
            ).map((step, i, all) => (
              <article key={i}>
                <b>{String(i + 1).padStart(2, "0")}</b>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
                {i < all.length - 1 ? <ArrowRight /> : null}
              </article>
            ))}
          </div>
          {sourceStages(v) ? <p className={s.info}>{sourceStages(v)}</p> : null}
          <small>
            {L(
              l,
              "Cette étape prépare une demande : le planning et les modalités restent à confirmer.",
              "This prepares a request: schedule and arrangements remain to be confirmed.",
              "هذه الخطوة تجهز طلباً؛ يبقى الجدول والشروط رهن التأكيد.",
            )}
          </small>
        </Section>
      ) : null}
      <div className={s.detailColumns}>
        {allowed("conditions") ? (
          <Section
            v={v}
            prefix={prefix}
            configs={p.configs}
            role="conditions"
            title={L(
              l,
              "Modalités, périmètre & conditions",
              "Arrangements, scope and conditions",
              "التنظيم والنطاق والشروط",
            )}
          >
            <InformationAccordion locale={l} rows={v.conditions} />
          </Section>
        ) : null}
        {allowed("details") ? (
          <Section
            v={v}
            prefix={prefix}
            configs={p.configs}
            role="details"
            title={L(
              l,
              "Les informations utiles en un regard",
              "Useful information at a glance",
              "المعلومات المفيدة في لمحة",
            )}
            extra={
              <small>
                {shownDetails.length}/{details.length}
              </small>
            }
          >
            <label className={s.search}>
              <Search />
              <input
                aria-label={t(l, "filter")}
                placeholder={t(l, "filter")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div className={s.specifications}>
              <DetailFacts locale={l} rows={shownDetails} />
            </div>
            <button
              type="button"
              className={s.textButton}
              onClick={() => setAllDetails(!allDetails)}
            >
              {allDetails
                ? L(
                    l,
                    "Réduire les caractéristiques",
                    "Collapse details",
                    "تقليص التفاصيل",
                  )
                : L(
                    l,
                    "Toutes les caractéristiques",
                    "All details",
                    "جميع التفاصيل",
                  )}{" "}
              ({details.length}) <ChevronDown />
            </button>
          </Section>
        ) : null}
      </div>
      {allowed("faq") ? (
        <Section
          v={v}
          prefix={prefix}
          configs={p.configs}
          role="faq"
          title={L(
            l,
            "Questions pratiques",
            "Practical questions",
            "أسئلة عملية",
          )}
        >
          <div className={s.faq}>
            <InformationAccordion locale={l} rows={practicalRows(v)} />
          </div>
        </Section>
      ) : null}
      {allowed("reviews") ? (
        <div
          className={s.reviewWrap}
          data-mobile={
            p.configs.find((c) => c.role === "reviews")?.mobileVisible
          }
          data-tablet={
            p.configs.find((c) => c.role === "reviews")?.tabletVisible
          }
          data-desktop={
            p.configs.find((c) => c.role === "reviews")?.desktopVisible
          }
        >
          <ProductReviews
            view={v}
            id={anchor("reviews")}
            subject="course"
            previewOnly={p.previewOnly}
          />
        </div>
      ) : null}
      {allowed("recap") ? (
        <section className={s.recap} {...responsive("recap")}>
          <GraduationCap />
          <div>
            <h3>{v.name}</h3>
            <small>{v.reference}</small>
          </div>
          <strong>{price}</strong>
          <button
            type="button"
            disabled={!v.canEnroll}
            className={s.primary}
            onClick={p.go}
          >
            {journeyLabel(v.schemaKey, l)}
            <ArrowRight />
          </button>
          <button type="button" className={s.textButton} onClick={p.onAdvice}>
            {L(
              l,
              "Un projet d’équipe ? Parlons-en",
              "A team project? Let’s talk",
              "مشروع فريق؟ لنتحدث",
            )}
            <Headphones />
          </button>
        </section>
      ) : null}
      {allowed("assistance") ? (
        <div {...responsive("assistance")}>{editorial("guidance")}</div>
      ) : null}
      {allowed("recommended") ? (
        <div className={s.discovery} {...responsive("recommended")}>
          <OfferDiscovery
            slug={v.slug}
            currentId={v.id}
            locale={l}
            domain="academy"
            previewSelection={p.previewDiscovery}
          />
        </div>
      ) : null}
      {!p.footer && allowed("opening") ? (
        <div className={s.mobileDock} {...responsive("opening")}>
          <strong>{price}</strong>
          <button type="button" className={s.primary} onClick={p.jump}>
            {ui[l].continue}
            <ArrowRight />
          </button>
        </div>
      ) : null}
    </main>
  );
}

function Section({
  v,
  prefix,
  configs,
  role,
  title,
  children,
  extra,
}: {
  v: AcademyView;
  prefix: string;
  configs: SectionConfig[];
  role: AcademySection;
  title: string;
  children: ReactNode;
  extra?: ReactNode;
}) {
  const c = configs.find((c) => c.role === role);
  if (!c) return null;
  return (
    <section
      id={prefix + "-" + role}
      className={s.section}
      data-mobile={c.mobileVisible}
      data-tablet={c.tabletVisible}
      data-desktop={c.desktopVisible}
    >
      <header className={s.sectionHead}>
        <h2>{sectionTitle(v, role, title)}</h2>
        {extra}
      </header>
      {c.lead ? <p>{c.lead}</p> : null}
      {children}
    </section>
  );
}
