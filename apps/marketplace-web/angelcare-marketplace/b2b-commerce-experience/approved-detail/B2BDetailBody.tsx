"use client";
import {BDBadge} from '../../bd-network/Badge';
import { useEffect, useState, type ReactNode, type RefObject } from "react";
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
  Gift,
  Heart,
  Info,
  Layers,
  MapPin,
  Search,
  Share2,
  ShieldCheck,
  Users,
  Target,
  Headphones,
  LockKeyhole,
} from "lucide-react";
import type { B2BView } from "../model";
import type { DiscoverySelection } from "../../offer-discovery/model";
import type { B2BRequestScope } from "../../atomic-offer-experience/b2b-intent";
import { normalizeB2BRequest } from "../../atomic-offer-experience/b2b-intent";
import {
  Gallery,
  InformationAccordion,
} from "../../atomic-dossier/CommerceDesign";
import { RichDescription } from "../../atomic-dossier/RichDescription";
import { EditorialExperience } from "../../atomic-merchandising/EditorialExperience";
import { OfferDiscovery } from "../../offer-discovery/OfferDiscovery";
import { ProductReviews } from "../../product-commerce-experience/approved-detail/ProductReviews";
import { productRequest } from "../../product-commerce-experience/transport";
import {
  L,
  allFacts,
  actionLabel,
  conditionRows,
  deliverables,
  fact,
  field,
  heroAsset,
  highlights,
  human,
  label,
  leadTime,
  offerModules,
  questions,
  roleVisible,
  rows,
  sourceStages,
  summaryFacts,
  value,
} from "./projection";
import shared from "../../academy-commerce-experience/approved-detail/course-detail.module.css";
import s from "./b2b-detail.module.css";
import {marketPriceLabel,useMarketCurrency} from "../../one-world-currency/Runtime";
import {formatPrice} from "../../product-commerce-experience/model";
export function B2BDetailBody({
  view: v,
  prefix,
  brief,
  change,
  go,
  focus,
  project,
  name,
  notice,
  previewOnly = false,
  previewDiscovery,
}: {
  view: B2BView;
  prefix: string;
  brief: Record<string, unknown>;
  change: (key: string, value: unknown) => void;
  go: () => void;
  focus: () => void;
  project: RefObject<HTMLElement | null>;
  name: RefObject<HTMLInputElement | null>;
  notice: string;
  previewOnly?: boolean;
  previewDiscovery?: DiscoverySelection;
}) {
  const market=useMarketCurrency();
  const price=v.priceData?marketPriceLabel(v.priceData,market,formatPrice):v.price;
  const l = v.locale,
    scope = normalizeB2BRequest(brief.b2bScope),
    modules = offerModules(v),
    outputs = deliverables(v),
    facts = summaryFacts(v),
    hero = heroAsset(v),
    all = allFacts(v),
    [query, setQuery] = useState(""),
    [expanded, setExpanded] = useState(false),
    [saved, setSaved] = useState(false),
    [saving, setSaving] = useState(false),
    [utilityMessage, setUtilityMessage] = useState("");
  const visible = (role: string) => roleVisible(v, role),
    filtered = all.filter((f) =>
      (f.label + " " + human(f.raw ?? f.value, l))
        .toLocaleLowerCase(l)
        .includes(query.trim().toLocaleLowerCase(l)),
    ),
    displayed =
      query.trim() || expanded
        ? filtered
        : all.filter((f) =>
            [
              "organization_type",
              "site_minimum",
              "site_maximum",
              "employee_population",
              "company_billing_cycle",
              "territory_codes",
              "quotation_required",
              "implementation_lead_time_days",
              "employer_contribution_type",
            ].includes(f.key),
          );
  const responsive = (role: string) => {
    const r = v.responsive[role];
    return {
      "data-mobile": r?.mobile,
      "data-tablet": r?.tablet,
      "data-desktop": r?.desktop,
    };
  };
  const setScope = (key: keyof B2BRequestScope, next: unknown) =>
    change("b2bScope", normalizeB2BRequest({ ...scope, [key]: next }));
  useEffect(() => {
    setSaved(false);
    setUtilityMessage("");
    if (previewOnly) return;
    const c = new AbortController();
    productRequest<Array<{ catalog_item_id: string; selection_type: string }>>(
      "/api/angelcare-marketplace/homepage/engagement",
      { signal: c.signal },
    )
      .then((data) => {
        if (!c.signal.aborted && Array.isArray(data))
          setSaved(
            data.some(
              (r) => r.catalog_item_id === v.id && r.selection_type === "saved",
            ),
          );
      })
      .catch(() => {});
    return () => c.abort();
  }, [v.id, previewOnly]);
  async function save() {
    if (saving || previewOnly) return;
    setSaving(true);
    try {
      const r = await productRequest<{ recorded: boolean }>(
        "/api/angelcare-marketplace/homepage/engagement",
        {
          method: "POST",
          body: JSON.stringify({
            event_name: saved ? "b2b.unsaved" : "b2b.saved",
            catalog_item_id: v.id,
            selection_type: "saved",
            active: !saved,
            locale: l,
            route: location.pathname,
          }),
        },
      );
      if (r.recorded !== true) throw Error("NO_RECEIPT");
      setSaved(!saved);
    } catch {
      setUtilityMessage(
        L(
          l,
          "Votre sélection n’a pas été confirmée. Réessayez.",
          "Your selection was not confirmed. Retry.",
          "لم يتم تأكيد الاختيار. أعيدوا المحاولة.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: v.name, url: location.href });
      else {
        await navigator.clipboard.writeText(location.href);
        setUtilityMessage(L(l, "Lien copié", "Link copied", "تم نسخ الرابط"));
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError"))
        setUtilityMessage(
          L(
            l,
            "Partage indisponible pour le moment.",
            "Sharing is currently unavailable.",
            "المشاركة غير متاحة حالياً.",
          ),
        );
    }
  }
  const editorial = (role: "desire" | "understand" | "guidance") => (
    <div className={shared.editorial}>
      <EditorialExperience
        editorial={v.editorial}
        locale={l}
        prefix={prefix}
        available={[
          "description",
          "fit",
          "included",
          "deployment",
          "commercial",
          "evidence",
          "details",
        ].filter(visible)}
        onAdvice={focus}
        currentId={v.id}
        role={role}
        variant="chapter"
      />
    </div>
  );
  return (
    <main
      className={`${shared.page} ${s.page}`}
      data-ac-b2b-commerce="approved-r1"
      data-domain="b2b"
      data-schema={v.schema}
      dir={l === "ar" ? "rtl" : "ltr"}
      lang={l}
    >
      {hero ? <link rel="preload" as="image" href={hero.url} /> : null}
      {previewOnly ? (
        <p className={shared.info}>
          {L(
            l,
            "Aperçu : aucune demande n’est envoyée.",
            "Preview: no request is sent.",
            "معاينة؛ لا يتم إرسال طلب.",
          )}
        </p>
      ) : null}
      <nav className={shared.breadcrumb}>
        <Link href={"/angelcare-marketplace/" + l + "/marketplace"}>
          Marketplace
        </Link>
        <span>/</span>
        <span>{v.schemaName}</span>
        <span>/</span>
        <span>{v.name}</span>
      </nav>
      {visible("opening") ? (
        <div
          className={s.hero}
          data-decision={visible("decision")}
          {...responsive("opening")}
        >
          <div>
            {hero?.editorial ? (
              <figure className={shared.editorialHero}>
                <img
                  src={hero.url}
                  alt={L(
                    l,
                    "Visuel éditorial",
                    "Editorial visual",
                    "صورة تحريرية",
                  )}
                  fetchPriority="high"
                />
                <figcaption>
                  {L(l, "Visuel éditorial", "Editorial visual", "صورة تحريرية")}
                </figcaption>
              </figure>
            ) : (
              <Gallery media={v.media} name={v.name} locale={l} />
            )}
          </div>
          <div className={s.identity}>
            <div className={shared.identityLine}>
              <span>
                {L(
                  l,
                  "SOLUTIONS POUR LES ORGANISATIONS",
                  "SOLUTIONS FOR ORGANISATIONS",
                  "حلول للمؤسسات",
                )}
              </span>
              <small>{v.reference}</small>
            </div>
            {!previewOnly&&<BDBadge kind="b2b" id={v.id}/>}<h1>{v.name}</h1>
            {v.lead ? <p>{v.lead}</p> : null}
            <div className={shared.factGrid}>
              {facts.slice(0, 6).map((f, i) => {
                const Icon =
                  [Building2, MapPin, Users, MapPin, CalendarDays, Layers][i] ||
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
            <div className={shared.utilities}>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving || previewOnly}
                aria-pressed={saved}
              >
                <Heart fill={saved ? "currentColor" : "none"} />
                {saved
                  ? L(l, "Enregistré", "Saved", "محفوظ")
                  : L(l, "Enregistrer", "Save", "حفظ")}
              </button>
              <button type="button" onClick={() => void share()}>
                <Share2 />
                {L(l, "Partager", "Share", "مشاركة")}
              </button>
            </div>
            {utilityMessage ? <p role="status">{utilityMessage}</p> : null}
          </div>
          {visible("decision") ? (
            <aside
              ref={project}
              id={prefix + "-project"}
              className={shared.decision}
              {...responsive("decision")}
            >
              <h2>
                {L(
                  l,
                  "Votre projet d’organisation",
                  "Your organisation project",
                  "مشروع مؤسستكم",
                )}
              </h2>
              <strong className={shared.price}>{price}</strong>
              <label>
                {L(
                  l,
                  "Nom de votre organisation",
                  "Your organisation name",
                  "اسم مؤسستكم",
                )}
                <input
                  ref={name}
                  name="organizationName"
                  autoComplete="organization"
                  maxLength={240}
                  value={String(brief.organizationName || "")}
                  onChange={(e) => change("organizationName", e.target.value)}
                />
              </label>
              <label>
                {L(
                  l,
                  "Votre besoin / objectif",
                  "Your need / goal",
                  "احتياجكم وهدفكم",
                )}
                <textarea
                  name="projectBrief"
                  maxLength={1000}
                  rows={3}
                  value={String(brief.projectBrief || "")}
                  onChange={(e) => change("projectBrief", e.target.value)}
                />
              </label>
              <button
                type="button"
                data-action="b2b-next"
                disabled={!v.enabled}
                className={shared.primary}
                onClick={go}
              >
                {actionLabel(v)}
                <ArrowRight />
              </button>
              <button
                type="button"
                className={shared.secondary}
                onClick={() =>
                  document
                    .getElementById(prefix + "-included")
                    ?.scrollIntoView({ block: "center" })
                }
              >
                {L(l, "Préciser mon besoin", "Refine my need", "تحديد احتياجي")}
                <ClipboardList />
              </button>
              <small>
                {L(
                  l,
                  "Périmètre, prix et conditions confirmés avant tout engagement.",
                  "Scope, price and terms confirmed before commitment.",
                  "يُؤكد النطاق والسعر والشروط قبل أي التزام.",
                )}
              </small>
              {notice ? (
                <p role="status" className={shared.error}>
                  {notice}
                </p>
              ) : null}
            </aside>
          ) : null}
        </div>
      ) : null}
      <nav
        className={shared.anchors}
        aria-label={L(
          l,
          "Rubriques de la solution",
          "Solution sections",
          "أقسام الحل",
        )}
      >
        {[
          ["description", L(l, "Vue d’ensemble", "Overview", "نظرة عامة")],
          ["included", L(l, "Modules", "Modules", "الوحدات")],
          ["deliverables", L(l, "Livrables", "Deliverables", "المخرجات")],
          ["fit", L(l, "Éligibilité", "Eligibility", "الأهلية")],
          ["deployment", L(l, "Déploiement", "Deployment", "التنفيذ")],
          ["commercial", L(l, "Budget", "Budget", "الميزانية")],
          ["evidence", L(l, "Documents", "Documents", "الوثائق")],
          ["reviews", L(l, "Avis", "Reviews", "الآراء")],
          ["faq", L(l, "Questions", "Questions", "الأسئلة")],
        ]
          .filter(([key]) => visible(key))
          .map(([key, text]) => (
            <a key={key} href={"#" + prefix + "-" + key} {...responsive(key)}>
              {text}
            </a>
          ))}
        <button
          className={shared.primary}
          type="button"
          disabled={!v.enabled}
          onClick={focus}
        >
          {actionLabel(v)}
          <ArrowRight />
        </button>
      </nav>
      {visible("description") ? (
        <Section
          v={v}
          prefix={prefix}
          role="description"
          title={L(
            l,
            "Une solution qui épouse la réalité de votre organisation",
            "A solution shaped around your organisation",
            "حل يناسب واقع مؤسستكم",
          )}
        >
          <div className={s.highlights}>
            {highlights(v).map((text, i) => (
              <article key={i}>
                <Target />
                <b>{text}</b>
              </article>
            ))}
          </div>
          {v.description ? (
            <details className={s.story}>
              <summary>
                {L(
                  l,
                  "Comprendre la solution et son périmètre",
                  "Understand the solution and its scope",
                  "فهم الحل ونطاقه",
                )}
                <ChevronDown />
              </summary>
              <RichDescription text={v.description} />
            </details>
          ) : null}
        </Section>
      ) : null}
      {visible("included") && (modules.length || v.groups.included?.length) ? (
        <Section
          v={v}
          prefix={prefix}
          role="included"
          title={L(
            l,
            "Composez le périmètre à étudier",
            "Build the scope to explore",
            "حددوا النطاق المراد دراسته",
          )}
        >
          <div className={s.modules}>
            {modules.map((m) => (
              <article key={m.key}>
                {m.image ? (
                  <figure>
                    <img src={m.image} alt="" loading="lazy" />
                    <figcaption>
                      {L(
                        l,
                        "Visuel éditorial",
                        "Editorial visual",
                        "صورة تحريرية",
                      )}
                    </figcaption>
                  </figure>
                ) : null}
                <div>
                  <h3>
                    <Layers />
                    {m.title}
                  </h3>
                  <span className={s.badge}>
                    {L(l, "À cadrer", "To scope", "لتحديد النطاق")}
                  </span>
                  <button
                    type="button"
                    className={shared.secondary}
                    aria-pressed={scope.priorities?.includes(m.key) || false}
                    onClick={() =>
                      setScope(
                        "priorities",
                        scope.priorities?.includes(m.key)
                          ? scope.priorities.filter((k) => k !== m.key)
                          : [...(scope.priorities || []), m.key],
                      )
                    }
                  >
                    {scope.priorities?.includes(m.key) ? (
                      <Check />
                    ) : (
                      <ClipboardList />
                    )}
                    {L(
                      l,
                      "Ajouter à mon brief",
                      "Add to my brief",
                      "إضافة إلى ملخصي",
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!modules.length ? (
            <Facts v={v} items={v.groups.included || []} />
          ) : null}
          <p className={shared.info}>
            <Info />
            {L(
              l,
              "Modules retenus selon devis, éligibilité et capacité locale.",
              "Modules subject to quotation, eligibility and local capacity.",
              "تُحدد الوحدات حسب العرض والأهلية والقدرة المحلية.",
            )}
          </p>
        </Section>
      ) : null}
      {visible("description") ? editorial("understand") : null}
      {visible("deliverables") && outputs.length ? (
        <Section
          v={v}
          prefix={prefix}
          role="deliverables"
          title={L(
            l,
            "Ce que vous recevez concrètement",
            "Your concrete deliverables",
            "المخرجات العملية",
          )}
        >
          <div className={s.deliverables}>
            {outputs.map((text, i) => (
              <article key={i}>
                <ClipboardList />
                <div>
                  <h3>{text}</h3>
                  <small>
                    {L(
                      l,
                      "Selon le périmètre contractualisé",
                      "Under the agreed scope",
                      "وفق النطاق المتفق عليه",
                    )}
                  </small>
                </div>
              </article>
            ))}
          </div>
        </Section>
      ) : null}
      {visible("fit") && v.groups.fit?.length ? (
        <Section
          v={v}
          prefix={prefix}
          role="fit"
          title={L(
            l,
            "Pour quelles organisations et quelles populations ?",
            "Which organisations and populations?",
            "لأي مؤسسات وفئات؟",
          )}
        >
          <Facts v={v} items={v.groups.fit} />
        </Section>
      ) : null}
      {visible("deployment") &&
      (v.groups.deployment?.length || sourceStages(v).length || leadTime(v)) ? (
        <Section
          v={v}
          prefix={prefix}
          role="deployment"
          title={L(
            l,
            "Du cadrage à l’ouverture progressive",
            "From scoping to phased opening",
            "من تحديد النطاق إلى الإطلاق التدريجي",
          )}
        >
          <ol className={s.stages}>
            {sourceStages(v).map((text, i) => (
              <li key={i}>
                <b>{String(i + 1).padStart(2, "0")}</b>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          {leadTime(v) ? (
            <p className={shared.info}>
              <CalendarDays />
              {leadTime(v)}
            </p>
          ) : null}
          <Facts
            v={v}
            items={(v.groups.deployment || []).filter(
              (f) =>
                ![
                  "implementation_lead_time_days",
                  "fulfillment_lead_time",
                ].includes(f.key),
            )}
          />
        </Section>
      ) : null}
      {visible("commercial") ? (
        <Section
          v={v}
          prefix={prefix}
          role="commercial"
          title={L(
            l,
            "Les règles qui rendent votre dispositif lisible",
            "Clear rules for your programme",
            "قواعد واضحة لبرنامجكم",
          )}
        >
          <div className={shared.detailColumns}>
            <div>
              <h3>
                {L(
                  l,
                  "Contribution, budget & éligibilité",
                  "Contribution, budget and eligibility",
                  "المساهمة والميزانية والأهلية",
                )}
              </h3>
              <Facts
                v={v}
                items={[
                  "employer_contribution_type",
                  "employer_contribution_value",
                  "usage_limits",
                  "employee_eligibility_rules",
                ].flatMap((k) => (field(v, k) ? [field(v, k)!] : []))}
              />
            </div>
            <div>
              <h3>
                {L(
                  l,
                  "Modalités publiées",
                  "Published terms",
                  "الشروط المعلنة",
                )}
              </h3>
              <div className={s.benefits}>
                {rows(value(v, "benefit_models"), l).map((text, i) => (
                  <span key={i}>
                    <Gift />
                    {text}
                  </span>
                ))}
              </div>
              <Facts v={v} items={v.groups.commercial || []} />
              <button
                type="button"
                className={shared.textButton}
                onClick={focus}
              >
                {L(
                  l,
                  "Étudier mes modalités",
                  "Discuss my terms",
                  "دراسة شروطي",
                )}
                <ArrowRight />
              </button>
            </div>
          </div>
        </Section>
      ) : null}
      {visible("evidence") ? (
        <Section
          v={v}
          prefix={prefix}
          role="evidence"
          title={L(
            l,
            "Gouvernance, confidentialité & suivi",
            "Governance, privacy and follow-up",
            "الحوكمة والخصوصية والمتابعة",
          )}
        >
          <div className={s.governance}>
            {[
              "privacy_boundary",
              "client_reporting",
              "trust_guarantees",
              "trust_safety_information",
            ].flatMap((key) =>
              fact(v, key)
                ? [
                    <article key={key}>
                      <ShieldCheck />
                      <div>
                        <h3>{label(key, l, field(v, key)?.label)}</h3>
                        <p>{fact(v, key)}</p>
                      </div>
                    </article>,
                  ]
                : [],
            )}
          </div>
          <Facts
            v={v}
            items={(v.groups.evidence || []).filter(
              (f) => !["privacy_boundary"].includes(f.key),
            )}
          />
          {v.proof.length ? (
            <div className={s.proofs}>
              {v.proof.map((p) => (
                <span key={p.key}>
                  <CheckCircle2 />
                  {p.label}
                </span>
              ))}
            </div>
          ) : null}
        </Section>
      ) : null}
      <div className={shared.detailColumns}>
        {visible("conditions") ? (
          <Section
            v={v}
            prefix={prefix}
            role="conditions"
            title={L(
              l,
              "Documents, périmètre & points de vigilance",
              "Documents, scope and important points",
              "الوثائق والنطاق والنقاط المهمة",
            )}
          >
            <InformationAccordion locale={l} rows={conditionRows(v)} />
            {fact(v, "document_requirements") ? (
              <p>{fact(v, "document_requirements")}</p>
            ) : null}
          </Section>
        ) : null}
        {visible("details") ? (
          <Section
            v={v}
            prefix={prefix}
            role="details"
            title={L(
              l,
              "Les informations clés de la solution",
              "Key solution information",
              "المعلومات الرئيسية للحل",
            )}
          >
            <label className={shared.search}>
              <Search />
              <input
                aria-label={L(
                  l,
                  "Rechercher une caractéristique",
                  "Search a detail",
                  "البحث عن خاصية",
                )}
                placeholder={L(
                  l,
                  "Rechercher une caractéristique",
                  "Search a detail",
                  "البحث عن خاصية",
                )}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <small>
                {displayed.length}/{all.length}
              </small>
            </label>
            <div className={shared.specifications}>
              <Facts v={v} items={displayed} />
            </div>
            <button
              type="button"
              className={shared.textButton}
              onClick={() => setExpanded(!expanded)}
            >
              {L(
                l,
                expanded ? "Réduire" : "Toutes les informations",
                expanded ? "Collapse" : "All information",
                expanded ? "تقليص" : "جميع المعلومات",
              )}
              <ChevronDown />
            </button>
          </Section>
        ) : null}
      </div>
      {visible("faq") ? (
        <Section
          v={v}
          prefix={prefix}
          role="faq"
          title={L(
            l,
            "Questions avant de lancer votre projet",
            "Questions before starting your project",
            "أسئلة قبل بدء مشروعكم",
          )}
        >
          <div className={shared.faq}>
            <InformationAccordion locale={l} rows={questions(v)} />
          </div>
        </Section>
      ) : null}
      {visible("reviews") ? (
        <div className={s.reviews} {...responsive("reviews")}>
          <ProductReviews
            view={{
              id: v.id,
              slug: v.slug,
              locale: l,
              rating: v.rating,
              reviewCount: v.reviewCount,
            }}
            id={prefix + "-reviews"}
            subject="b2b"
            previewOnly={previewOnly}
          />
        </div>
      ) : null}
      {visible("decision") ? (
        <section className={shared.recap} {...responsive("decision")}>
          <Building2 />
          <div>
            <h3>{v.name}</h3>
            <small>{v.reference}</small>
          </div>
          <strong>{price}</strong>
          <button
            type="button"
            className={shared.primary}
            disabled={!v.enabled}
            onClick={go}
          >
            {actionLabel(v)}
            <ArrowRight />
          </button>
        </section>
      ) : null}
      {visible("assistance") ? (
        <div {...responsive("assistance")}>{editorial("guidance")}</div>
      ) : null}
      {visible("related") && visible("recommended") ? (
        <div className={s.discovery} {...responsive("recommended")}>
          <OfferDiscovery
            slug={v.slug}
            currentId={v.id}
            locale={l}
            domain="b2b"
            previewSelection={previewDiscovery}
          />
        </div>
      ) : null}
    </main>
  );
}
export function Facts({
  v,
  items,
}: {
  v: B2BView;
  items: Array<{ key: string; label: string; value: string; raw?: unknown }>;
}) {
  return (
    <dl className={s.facts}>
      {items.map((f) => (
        <div key={f.key}>
          <dt>
            <FileText />
            {label(f.key, v.locale, f.label)}
          </dt>
          <dd>{human(f.raw ?? f.value, v.locale)}</dd>
        </div>
      ))}
    </dl>
  );
}
function Section({
  v,
  prefix,
  role,
  title,
  children,
}: {
  v: B2BView;
  prefix: string;
  role: string;
  title: string;
  children: ReactNode;
}) {
  const r = v.responsive[role];
  return (
    <section
      id={prefix + "-" + role}
      className={shared.section}
      data-mobile={r?.mobile}
      data-tablet={r?.tablet}
      data-desktop={r?.desktop}
    >
      <header className={shared.sectionHead}>
        <h2>{v.titles[role] || title}</h2>
      </header>
      {children}
    </section>
  );
}
