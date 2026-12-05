"use client";
import { useMemo, useState, type ReactNode } from "react";
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileText,
  Headphones,
  Info,
  Layers,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { AdaptiveExperienceData } from "../../category-native-experience/types";
import type { B2BView } from "../../b2b-commerce-experience/model";
import type { B2BRequestScope } from "../../atomic-offer-experience/b2b-intent";
import { normalizeB2BRequest } from "../../atomic-offer-experience/b2b-intent";
import {
  customerConfigurationFields,
  customerSectionLabel,
} from "../configuration-fields";
import {
  useExperienceConfigurator,
  FieldControl,
} from "../../category-native-experience/components/ExperienceConfigurator";
import {
  availabilityText,
  checkedAmount,
} from "../approved-service-configurator/model";
import { InformationAccordion } from "../../atomic-dossier/CommerceDesign";
import { EditorialExperience } from "../../atomic-merchandising/EditorialExperience";
import { LiveExperienceSlot } from "../../live-experience-command/components/LiveExperienceSlot";
import {
  L,
  actionLabel,
  conditionRows,
  deliverables,
  fact,
  heroAsset,
  human,
  leadTime,
  offerModules,
  questions,
  summaryFacts,
} from "../../b2b-commerce-experience/approved-detail/projection";
import shared from "../../academy-commerce-experience/approved-detail/course-detail.module.css";
import common from "../approved-academy-configurator/academy-configurator.module.css";
import s from "./b2b-configurator.module.css";
const nativeScopeKeys = {
  siteCount: "site_count",
  population: "beneficiary_volume",
  budget: "budget_range_dh",
  targetDate: "target_start_date",
  objectives: "objectives",
} as const;
/** Remove offer defaults only from fields defined as customer request inputs. Never clear catalogue policy. */
export function requestData(data: AdaptiveExperienceData) {
  const keys = new Set(
    customerConfigurationFields(data).map((f) => f.field_key),
  );
  return {
    ...data,
    item: {
      ...data.item,
      experience_configuration: {
        ...data.item.experience_configuration,
        ...Object.fromEntries([...keys].map((k) => [k, ""])),
      },
    },
    fieldValues: data.fieldValues.map((v) =>
      keys.has(v.field.field_key) ? { ...v, value: null, formatted: "" } : v,
    ),
    schema: {
      ...data.schema,
      fields: data.schema.fields.map((f) =>
        keys.has(f.field_key) ? { ...f, default_value: null } : f,
      ),
    },
  };
}
export function B2BConfiguratorBody({
  data,
  view: v,
}: {
  data: AdaptiveExperienceData;
  view: B2BView;
}) {
  const prepared = useMemo(() => requestData(data), [data]),
    c = useExperienceConfigurator(prepared),
    l = v.locale,
    base = "/angelcare-marketplace/" + l,
    config = c.configuration,
    rawScope =
      config.b2bScope &&
      typeof config.b2bScope === "object" &&
      !Array.isArray(config.b2bScope)
        ? (config.b2bScope as Record<string, unknown>)
        : {},
    scope = normalizeB2BRequest(rawScope),
    modules = offerModules(v),
    hero = heroAsset(v),
    outputs = deliverables(v),
    [copied, setCopied] = useState(false);
  const fieldKeys = new Set(c.fields.map((f) => f.field_key)),
    set = (key: string, value: unknown) =>
      c.setConfiguration((old) => ({ ...old, [key]: value }));
  function scoped(key: keyof B2BRequestScope, value: unknown) {
    c.setConfiguration((old) => {
      const previous =
        old.b2bScope && typeof old.b2bScope === "object"
          ? (old.b2bScope as Record<string, unknown>)
          : {};
      const native = nativeScopeKeys[key as keyof typeof nativeScopeKeys];
      return {
        ...old,
        b2bScope: { ...previous, [key]: value },
        ...(native && fieldKeys.has(native)
          ? {
              [native]:
                key === "objectives"
                  ? String(value)
                      .split("\n")
                      .map((s) => s.trim())
                      .filter(Boolean)
                  : (value ?? ""),
            }
          : {}),
      };
    });
  }
  function inputValue(key: keyof B2BRequestScope) {
    const native = nativeScopeKeys[key as keyof typeof nativeScopeKeys],
      value =
        rawScope[key] ??
        (native && fieldKeys.has(native) ? config[native] : "");
    return value == null
      ? ""
      : Array.isArray(value)
        ? value.join("\n")
        : String(value);
  }
  const follow =
      v.action === "plan"
        ? "subscriptions"
        : v.action === "assessment"
          ? "assessments"
          : "quotations",
    changed = Boolean(
      c.verifiedSignature && c.verifiedSignature !== c.configurationSignature,
    ),
    documents = [
      L(
        l,
        "Inventaire des sites et usages",
        "Site and use-case inventory",
        "جرد المواقع والاستخدامات",
      ),
      L(l, "Besoins anonymisés", "Anonymised needs", "احتياجات مجهولة الهوية"),
      L(
        l,
        "Contraintes d’accès et de sécurité",
        "Access and safety constraints",
        "متطلبات الولوج والسلامة",
      ),
      L(
        l,
        "Enveloppes et circuit de décision",
        "Budget and decision process",
        "الميزانية ومسار القرار",
      ),
      L(
        l,
        "Documents requis à confirmer",
        "Required documents to confirm",
        "الوثائق المطلوبة رهن التأكيد",
      ),
    ];
  async function copy() {
    try {
      await navigator.clipboard.writeText(c.outcome!.outcome.public_reference);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <main
      className={`${shared.page} ${common.page} ${s.page}`}
      data-ac-b2b-configurator="approved-r1"
      lang={l}
      dir={l === "ar" ? "rtl" : "ltr"}
      aria-busy={c.busy}
    >
      {hero ? <link rel="preload" as="image" href={hero.url} /> : null}
      <nav className={common.breadcrumb}>
        <Link href={`${base}/marketplace/item/${v.slug}`}>
          <ArrowLeft />
          {L(l, "Retour à la solution", "Back to the solution", "العودة للحل")}
        </Link>
        <Link href={`${base}/account`}>
          {L(l, "Mon ANGELCARE", "My ANGELCARE", "حسابي")}
        </Link>
      </nav>
      <header className={common.hero}>
        <div>
          {hero ? (
            <>
              <img
                src={hero.url}
                alt={
                  hero.editorial
                    ? L(
                        l,
                        "Visuel éditorial",
                        "Editorial visual",
                        "صورة تحريرية",
                      )
                    : v.name
                }
                fetchPriority="high"
              />
              {hero.editorial ? (
                <small>
                  {L(l, "Visuel éditorial", "Editorial visual", "صورة تحريرية")}
                </small>
              ) : null}
            </>
          ) : (
            <Building2 />
          )}
        </div>
        <div>
          <small>
            {v.schemaName} · {v.reference}
          </small>
          <h1>
            {L(
              l,
              "Votre projet commence ici.",
              "Your project starts here.",
              "يبدأ مشروعكم هنا.",
            )}
          </h1>
          <h2>{v.name}</h2>
          <p>
            {L(
              l,
              "Cadrons votre besoin, vos sites et vos priorités.",
              "Let’s scope your needs, sites and priorities.",
              "لنحدد احتياجاتكم ومواقعكم وأولوياتكم.",
            )}
          </p>
          <div className={common.facts}>
            {summaryFacts(v)
              .slice(0, 3)
              .map((f) => (
                <span key={f.key}>
                  <b>{f.label}</b>
                  {f.value}
                </span>
              ))}
          </div>
        </div>
        <aside>
          <small>
            {L(l, "Tarif publié", "Published price", "السعر المعلن")}
          </small>
          <strong>{v.price}</strong>
          {leadTime(v) ? <small>{leadTime(v)}</small> : null}
          <small>
            {L(
              l,
              "Montant, couverture et calendrier définitifs après cadrage.",
              "Final price, coverage and schedule after scoping.",
              "السعر والتغطية والجدول النهائي بعد تحديد النطاق.",
            )}
          </small>
        </aside>
      </header>
      <ol className={common.steps}>
        {[
          L(l, "Votre projet", "Your project", "مشروعكم"),
          L(l, "Vérification", "Review", "التحقق"),
          L(l, "Demande reçue", "Request received", "استلام الطلب"),
        ].map((text, i) => (
          <li
            key={i}
            aria-current={
              (c.outcome ? 2 : c.verified ? 1 : 0) === i ? "step" : undefined
            }
          >
            <b>{String(i + 1).padStart(2, "0")}</b>
            {text}
          </li>
        ))}
      </ol>
      {c.outcome ? (
        <section className={common.receipt} role="status">
          <CheckCircle2 />
          <div>
            <h2>
              {L(
                l,
                "Votre demande a bien été reçue",
                "Your request has been received",
                "تم استلام طلبكم",
              )}
            </h2>
            <p>
              {L(
                l,
                "Cette référence confirme la réception de votre demande. Le périmètre, la proposition et les étapes suivantes restent à confirmer avec l’équipe.",
                "This reference confirms receipt of your request. Scope, proposal and next steps remain to be confirmed with the team.",
                "يؤكد هذا المرجع استلام طلبكم. يبقى النطاق والعرض والخطوات القادمة رهن التأكيد مع الفريق.",
              )}
            </p>
            <strong dir="ltr">{c.outcome.outcome.public_reference}</strong>
            <div className={common.actions}>
              <button type="button" onClick={() => void copy()}>
                <Copy />
                {L(
                  l,
                  copied ? "Copié" : "Copier la référence",
                  copied ? "Copied" : "Copy reference",
                  copied ? "تم النسخ" : "نسخ المرجع",
                )}
              </button>
              <Link href={`${base}/account/${follow}`}>
                {L(l, "Suivre ma demande", "Track my request", "متابعة طلبي")}
                <ArrowRight />
              </Link>
              <Link href={`${base}/account/support`}>
                {L(l, "Assistance", "Support", "الدعم")}
              </Link>
            </div>
          </div>
        </section>
      ) : null}
      <div className={common.layout}>
        <fieldset
          className={common.form}
          disabled={c.busy || Boolean(c.outcome)}
          aria-label={L(
            l,
            "Votre demande B2B",
            "Your B2B request",
            "طلبكم المهني",
          )}
        >
          <Panel
            title={L(
              l,
              "Votre organisation & votre interlocuteur",
              "Your organisation and contact",
              "مؤسستكم وجهة التواصل",
            )}
            icon={<Building2 />}
          >
            <div className={s.grid}>
              <label>
                {L(l, "Organisation", "Organisation", "المؤسسة")}
                <input
                  name="organizationName"
                  autoComplete="organization"
                  maxLength={240}
                  value={String(config.organizationName || "")}
                  onChange={(e) => set("organizationName", e.target.value)}
                />
              </label>
              <label>
                {L(
                  l,
                  "Contact / nom complet",
                  "Contact / full name",
                  "جهة التواصل والاسم الكامل",
                )}{" "}
                *
                <input
                  name="contactName"
                  autoComplete="name"
                  maxLength={180}
                  value={c.identity.contactName}
                  onChange={(e) =>
                    c.setIdentity((old) => ({
                      ...old,
                      contactName: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                {L(l, "E-mail professionnel", "Work email", "البريد المهني")}
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={250}
                  value={c.identity.email}
                  onChange={(e) =>
                    c.setIdentity((old) => ({ ...old, email: e.target.value }))
                  }
                />
              </label>
              <label>
                {L(l, "Téléphone", "Phone", "الهاتف")}
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  maxLength={80}
                  value={c.identity.phone}
                  onChange={(e) =>
                    c.setIdentity((old) => ({ ...old, phone: e.target.value }))
                  }
                />
              </label>
              <label>
                {L(
                  l,
                  "Votre fonction (facultatif)",
                  "Your role (optional)",
                  "وظيفتكم (اختياري)",
                )}
                <input
                  name="contactRole"
                  maxLength={120}
                  value={inputValue("contactRole")}
                  onChange={(e) => scoped("contactRole", e.target.value)}
                />
              </label>
            </div>
            <small>
              {L(
                l,
                "Un e-mail ou un téléphone suffit pour poursuivre l’échange.",
                "An email or phone number is sufficient to continue.",
                "يكفي بريد إلكتروني أو هاتف لمتابعة التواصل.",
              )}
            </small>
          </Panel>
          <Panel
            title={L(
              l,
              "Les sites et populations à étudier",
              "Sites and populations to consider",
              "المواقع والفئات المراد دراستها",
            )}
            icon={<Users />}
          >
            <div className={s.reference}>
              {summaryFacts(v)
                .filter((f) =>
                  ["employee_population", "site_minimum"].includes(f.key),
                )
                .map((f) => (
                  <span key={f.key}>
                    {f.label} : {f.value}
                  </span>
                ))}
            </div>
            <div className={s.grid}>
              <label>
                {L(
                  l,
                  "Nombre de sites envisagés",
                  "Proposed number of sites",
                  "عدد المواقع المقترح",
                )}
                <input
                  name="siteCount"
                  type="number"
                  min={1}
                  max={100000}
                  value={inputValue("siteCount")}
                  onChange={(e) =>
                    scoped(
                      "siteCount",
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                    )
                  }
                />
              </label>
              <label>
                {L(
                  l,
                  "Territoires / villes à préciser",
                  "Territories / cities to specify",
                  "المناطق والمدن المقترحة",
                )}
                <input
                  name="locations"
                  maxLength={300}
                  value={inputValue("locations")}
                  onChange={(e) => scoped("locations", e.target.value)}
                />
              </label>
              <label>
                {L(
                  l,
                  "Population concernée",
                  "Population concerned",
                  "الفئة المعنية",
                )}
                <input
                  name="population"
                  type="number"
                  min={1}
                  max={10000000}
                  value={inputValue("population")}
                  onChange={(e) =>
                    scoped(
                      "population",
                      e.target.value === ""
                        ? undefined
                        : Number(e.target.value),
                    )
                  }
                />
              </label>
              <label>
                {L(
                  l,
                  "Type de population / besoins horaires",
                  "Population / scheduling context",
                  "الفئة والاحتياجات الزمنية",
                )}
                <textarea
                  name="populationContext"
                  rows={2}
                  maxLength={600}
                  value={inputValue("populationContext")}
                  onChange={(e) => scoped("populationContext", e.target.value)}
                />
              </label>
            </div>
            {fact(v, "territory_codes") ? (
              <p className={common.info}>
                <MapPin />
                {L(
                  l,
                  "Territoires publiés",
                  "Published territories",
                  "المناطق المعلنة",
                )}{" "}
                : {fact(v, "territory_codes")} ·{" "}
                {L(
                  l,
                  "Couverture vérifiée par site.",
                  "Coverage checked per site.",
                  "تُراجع التغطية لكل موقع.",
                )}
              </p>
            ) : null}
          </Panel>
          {modules.length ? (
            <Panel
              title={L(
                l,
                "Vos priorités de service",
                "Your service priorities",
                "أولويات خدماتكم",
              )}
              icon={<Layers />}
            >
              <div className={s.modules}>
                {modules.map((m) => (
                  <label key={m.key}>
                    <input
                      type="checkbox"
                      checked={scope.priorities?.includes(m.key) || false}
                      onChange={(e) =>
                        scoped(
                          "priorities",
                          e.target.checked
                            ? [...(scope.priorities || []), m.key]
                            : (scope.priorities || []).filter(
                                (k) => k !== m.key,
                              ),
                        )
                      }
                    />
                    <span>{m.title}</span>
                  </label>
                ))}
              </div>
              <small>
                {L(
                  l,
                  "Priorités à étudier, selon devis et capacité.",
                  "Priorities to consider, subject to quote and capacity.",
                  "أولويات للدراسة حسب العرض والقدرة.",
                )}
              </small>
            </Panel>
          ) : null}
          <Panel
            title={L(
              l,
              "Votre besoin, vos objectifs & vos contraintes",
              "Your needs, goals and constraints",
              "احتياجاتكم وأهدافكم وقيودكم",
            )}
            icon={<ClipboardList />}
          >
            <label>
              {L(
                l,
                "Décrivez votre projet",
                "Describe your project",
                "صفوا مشروعكم",
              )}
              <textarea
                name="projectBrief"
                maxLength={1000}
                rows={3}
                value={String(config.projectBrief || "")}
                onChange={(e) => set("projectBrief", e.target.value)}
              />
            </label>
            {fieldKeys.has("objectives") ? (
              <label>
                {L(
                  l,
                  "Objectifs (un par ligne)",
                  "Objectives (one per line)",
                  "الأهداف (هدف في كل سطر)",
                )}{" "}
                *
                <textarea
                  name="objectives"
                  maxLength={1000}
                  rows={2}
                  value={inputValue("objectives")}
                  onChange={(e) => scoped("objectives", e.target.value)}
                />
                {c.errors.objectives ? (
                  <small className={s.error}>{c.errors.objectives[0]}</small>
                ) : null}
              </label>
            ) : null}
          </Panel>
          <Panel
            title={L(
              l,
              "Budget, contribution & calendrier souhaité",
              "Budget, contribution and preferred timing",
              "الميزانية والمساهمة والجدول المطلوب",
            )}
            icon={<CalendarDays />}
          >
            <div className={s.grid}>
              <label>
                {L(
                  l,
                  "Enveloppe budgétaire envisagée",
                  "Proposed budget",
                  "الميزانية المقترحة",
                )}
                <input
                  name="budget"
                  maxLength={240}
                  value={inputValue("budget")}
                  onChange={(e) => scoped("budget", e.target.value)}
                />
              </label>
              <label>
                {L(
                  l,
                  "Période de démarrage souhaitée",
                  "Preferred start date",
                  "تاريخ البدء المطلوب",
                )}
                <input
                  name="targetDate"
                  type="date"
                  value={inputValue("targetDate")}
                  onChange={(e) => scoped("targetDate", e.target.value)}
                />
              </label>
              <label>
                {L(
                  l,
                  "Règles d’éligibilité à étudier",
                  "Eligibility preferences to consider",
                  "الأهلية المقترحة للدراسة",
                )}
                <input
                  name="eligibility"
                  maxLength={500}
                  value={inputValue("eligibility")}
                  onChange={(e) => scoped("eligibility", e.target.value)}
                />
              </label>
              <label>
                {L(
                  l,
                  "Contribution envisagée",
                  "Proposed contribution",
                  "المساهمة المقترحة",
                )}
                <input
                  name="contribution"
                  maxLength={500}
                  value={inputValue("contribution")}
                  onChange={(e) => scoped("contribution", e.target.value)}
                />
              </label>
            </div>
            <p className={common.info}>
              <Info />
              {L(
                l,
                "Vos préférences seront étudiées ; les conditions publiées restent inchangées.",
                "Your preferences will be considered; published terms remain unchanged.",
                "ستُدرس تفضيلاتكم؛ تبقى الشروط المعلنة دون تغيير.",
              )}
            </p>
          </Panel>
          {data.variantGroups.length ? (
            <Panel title={L(l, "Options de la solution", "Solution options", "خيارات الحل")} icon={<Layers />}>
              <div className={s.grid}>
                {data.variantGroups.map((group) => (
                  <div key={group.group_key}>
                    <strong>{l === "fr" ? group.label_fr : l === "ar" ? group.label_ar : group.label_en}{group.required ? " *" : ""}</strong>
                    <div className={s.choices}>
                      {group.values.map((option) => (
                        <button key={option} type="button" aria-pressed={config[group.group_key] === option} onClick={() => set(group.group_key, option)}>{human(option, l)}</button>
                      ))}
                    </div>
                    {c.errors[group.group_key]?.[0] ? <small className={s.error}>{c.errors[group.group_key][0]}</small> : null}
                  </div>
                ))}
              </div>
            </Panel>
          ) : null}
          {Object.entries(c.groups).map(([key, fields]) => {
            const other = fields.filter(
              (f) =>
                !Object.values(nativeScopeKeys).includes(f.field_key as never),
            );
            return other.length ? (
              <Panel
                key={key}
                title={customerSectionLabel(key, l)}
                icon={<FileText />}
              >
                <div className={s.grid}>
                  {other.map((field) => (
                    <FieldControl
                      key={field.field_key}
                      field={field}
                      locale={l}
                      value={config[field.field_key]}
                      error={c.errors[field.field_key]?.[0]}
                      onChange={(value) => set(field.field_key, value)}
                    />
                  ))}
                </div>
              </Panel>
            ) : null;
          })}
          <Panel
            title={L(
              l,
              "Préparer l’échange",
              "Prepare the discussion",
              "تحضير النقاش",
            )}
            icon={<ClipboardList />}
          >
            <div className={s.preparation}>
              {documents.map((text) => (
                <label key={text}>
                  <input
                    type="checkbox"
                    checked={scope.preparedDocuments?.includes(text) || false}
                    onChange={(e) =>
                      scoped(
                        "preparedDocuments",
                        e.target.checked
                          ? [...(scope.preparedDocuments || []), text]
                          : (scope.preparedDocuments || []).filter(
                              (t) => t !== text,
                            ),
                      )
                    }
                  />
                  {text}
                </label>
              ))}
            </div>
            <small>
              {L(
                l,
                "Évitez les données identifiantes d’enfants et les données de santé. La liste des pièces utiles sera précisée au cadrage.",
                "Avoid identifiable child data and health data. Useful documents will be specified during scoping.",
                "تجنبوا بيانات الأطفال المحددة للهوية والبيانات الصحية؛ تُحدد الوثائق المفيدة أثناء النقاش.",
              )}
            </small>
          </Panel>
        </fieldset>
        <aside className={common.aside}>
          <section className={common.summary}>
            <h2>
              {L(
                l,
                "Votre projet en un regard",
                "Your project at a glance",
                "مشروعكم في لمحة",
              )}
            </h2>
            <h3>{v.name}</h3>
            <strong className={common.price}>{v.price}</strong>
            <dl>
              {[
                [
                  L(l, "Organisation", "Organisation", "المؤسسة"),
                  String(config.organizationName || ""),
                ],
                [
                  L(
                    l,
                    "Sites à étudier",
                    "Sites to consider",
                    "المواقع المراد دراستها",
                  ),
                  scope.siteCount,
                ],
                [L(l, "Population", "Population", "الفئة"), scope.population],
                [
                  L(l, "Priorités", "Priorities", "الأولويات"),
                  scope.priorities
                    ?.map((k) => modules.find((m) => m.key === k)?.title || k)
                    .join(" · "),
                ],
                [
                  L(
                    l,
                    "Calendrier souhaité",
                    "Preferred timing",
                    "الجدول المطلوب",
                  ),
                  scope.targetDate,
                ],
                [
                  L(
                    l,
                    "Budget souhaité",
                    "Proposed budget",
                    "الميزانية المقترحة",
                  ),
                  scope.budget,
                ],
              ].map(([key, val]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{val || "—"}</dd>
                </div>
              ))}
              <div>
                <dt>
                  {L(
                    l,
                    "Prix revérifié",
                    "Rechecked price",
                    "السعر المتحقق منه",
                  )}
                </dt>
                <dd>{checkedAmount(c.session, c.verified, l)}</dd>
              </div>
              <div>
                <dt>{L(l, "Disponibilité", "Availability", "التوفر")}</dt>
                <dd>
                  {availabilityText(changed ? null : c.session, c.verified, l)}
                </dd>
              </div>
            </dl>
            {changed ? (
              <p className={common.info}>
                {L(
                  l,
                  "Vos choix ont changé : revérifiez la demande.",
                  "Your choices changed: recheck the request.",
                  "تغيرت اختياراتكم؛ أعيدوا التحقق من الطلب.",
                )}
              </p>
            ) : null}
            <LiveExperienceSlot name="configurator" itemId={v.id} />
            {c.message ? (
              <p
                className={common.feedback}
                role={c.state === "error" ? "alert" : "status"}
                data-state={c.state}
              >
                {c.message}
              </p>
            ) : null}
            {!c.outcome ? (
              <>
                <div className={common.consents}>
                  <label>
                    <input
                      type="checkbox"
                      checked={c.termsAccepted}
                      disabled={c.busy}
                      onChange={(e) => c.setTermsAccepted(e.target.checked)}
                    />
                    <span>
                      {L(l, "J’accepte les", "I accept the", "أوافق على")}{" "}
                      <Link href={`${base}/legal/terms`}>
                        {L(
                          l,
                          "conditions applicables",
                          "applicable terms",
                          "الشروط المطبقة",
                        )}
                      </Link>
                      .
                    </span>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={c.privacyAccepted}
                      disabled={c.busy}
                      onChange={(e) => c.setPrivacyAccepted(e.target.checked)}
                    />
                    <span>
                      {L(
                        l,
                        "J’ai lu l’information de",
                        "I have read the",
                        "اطلعت على إشعار",
                      )}{" "}
                      <Link href={`${base}/legal/privacy`}>
                        {L(l, "confidentialité", "privacy notice", "الخصوصية")}
                      </Link>
                      .
                    </span>
                  </label>
                  {c.needsNonMedical ? (
                    <label>
                      <input
                        type="checkbox"
                        checked={c.nonMedicalAccepted}
                        disabled={c.busy}
                        onChange={(e) =>
                          c.setNonMedicalAccepted(e.target.checked)
                        }
                      />
                      {L(
                        l,
                        "Cette offre est strictement non médicale.",
                        "This offer is strictly non-medical.",
                        "هذا العرض غير طبي حصراً.",
                      )}
                    </label>
                  ) : null}
                </div>
                <button
                  type="button"
                  data-action="verify"
                  disabled={c.busy || !v.enabled}
                  className={common.secondary}
                  onClick={() => void c.saveAndRevalidate()}
                >
                  {c.busy ? <LoaderCircle /> : <RotateCcw />}
                  {L(
                    l,
                    "Vérifier ma demande",
                    "Check my request",
                    "التحقق من طلبي",
                  )}
                </button>
                <button
                  type="button"
                  data-action="commit"
                  disabled={!c.canCommit}
                  className={common.primary}
                  onClick={() => void c.commit()}
                >
                  {L(
                    l,
                    "Transmettre ma demande",
                    "Send my request",
                    "إرسال طلبي",
                  )}
                  <ArrowRight />
                </button>
                <small>
                  <LockKeyhole />
                  {L(
                    l,
                    "Le devis et le démarrage restent à confirmer.",
                    "The quote and start remain to be confirmed.",
                    "يبقى العرض والبدء رهن التأكيد.",
                  )}
                </small>
              </>
            ) : null}
            <Link className={common.help} href={`${base}/account/support`}>
              <Headphones />
              {L(l, "Besoin d’aide ?", "Need help?", "تحتاجون للمساعدة؟")}
              <ArrowRight />
            </Link>
          </section>
          <section className={common.panel}>
            <h3>
              {L(l, "Après votre demande", "After your request", "بعد طلبكم")}
            </h3>
            <ol>
              {[
                L(
                  l,
                  "Échange de cadrage",
                  "Scoping discussion",
                  "نقاش تحديد النطاق",
                ),
                L(
                  l,
                  "Proposition adaptée et modalités",
                  "Tailored proposal and arrangements",
                  "عرض وشروط ملائمة",
                ),
                L(
                  l,
                  "Mise en œuvre selon accord",
                  "Implementation under agreement",
                  "التنفيذ وفق الاتفاق",
                ),
              ].map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
            <Link href={`${base}/account/${follow}`}>
              {L(
                l,
                "Mes demandes et documents",
                "My requests and documents",
                "طلباتي ووثائقي",
              )}
              <ArrowRight />
            </Link>
          </section>
        </aside>
      </div>
      <div className={shared.editorial}>
        <EditorialExperience
          editorial={v.editorial}
          locale={l}
          prefix={"b2b-request-" + v.id}
          available={[]}
          onAdvice={() =>
            document
              .querySelector("[name=projectBrief]")
              ?.scrollIntoView({ block: "center" })
          }
          currentId={v.id}
          role="guidance"
          variant="chapter"
        />
      </div>
      <div className={common.bottom}>
        <Panel
          title={L(
            l,
            "Ce que comprend le cadrage",
            "What scoping includes",
            "ما يشمله تحديد النطاق",
          )}
          icon={<ClipboardList />}
        >
          <div className={s.outputList}>
            {outputs.map((text, i) => (
              <div key={i}>
                <FileText />
                {text}
              </div>
            ))}
          </div>
        </Panel>
        <Panel
          title={L(
            l,
            "Informations utiles au bon niveau",
            "Information at the right level",
            "المعلومات في مستواها المناسب",
          )}
          icon={<ShieldCheck />}
        >
          {fact(v, "privacy_boundary") ? (
            <p>{fact(v, "privacy_boundary")}</p>
          ) : null}
          <InformationAccordion locale={l} rows={conditionRows(v)} />
        </Panel>
      </div>
      <Panel
        title={L(
          l,
          "Questions utiles avant d’envoyer",
          "Questions before sending",
          "أسئلة قبل الإرسال",
        )}
        icon={<Info />}
      >
        <div className={shared.faq}>
          <InformationAccordion locale={l} rows={questions(v)} />
        </div>
      </Panel>
      <nav className={common.breadcrumb}>
        <Link href={`${base}/marketplace/item/${v.slug}`}>
          {L(l, "Revoir la solution", "Review the solution", "مراجعة الحل")}
        </Link>
        <Link href={`${base}/account/${follow}`}>
          {L(l, "Mes demandes", "My requests", "طلباتي")}
        </Link>
      </nav>
    </main>
  );
}
function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={common.panel}>
      <header>
        {icon}
        <h2>{title}</h2>
      </header>
      {children}
    </section>
  );
}
