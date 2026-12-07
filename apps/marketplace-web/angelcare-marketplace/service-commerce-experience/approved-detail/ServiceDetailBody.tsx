"use client";
import {BDBadge} from '../../bd-network/Badge';
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  Headphones,
  Info,
  MapPin,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Users,
  ClipboardList,
  ListFilter,
  MessageCircle,
  CircleHelp,
} from "lucide-react";
import type { ServiceView, ServiceSection, SectionConfig } from "../model";
import { formatPrice } from "../model";
import {marketPriceLabel,useMarketCurrency} from "../../one-world-currency/Runtime";
import { t } from "../copy";
import {
  Gallery,
  RichDescription,
  DetailFacts,
  UtilityActions,
  FieldSymbol,
  ui,
} from "./primitives";
import { schemaLabel, journeyLabel } from "../../atomic-dossier/contract";
import { EditorialExperience } from "../../atomic-merchandising/EditorialExperience";
import { OfferDiscovery } from "../../offer-discovery/OfferDiscovery";
import type { DiscoverySelection } from "../../offer-discovery/model";
import { ProductReviews } from "../../product-commerce-experience/approved-detail/ProductReviews";
import {
  L,
  announcedFormats,
  publishedFormatPrice,
  heroFacts,
  inclusionRows,
  routineLabels,
  briefGroups,
  processSteps,
  policyGroups,
  practicalQuestions,
  criticalAssets,
  rows,
  cleanText,
} from "./projection";
import s from "./service-detail.module.css";
type Props = {
  view: ServiceView;
  configs: SectionConfig[];
  prefix: string;
  booking: RefObject<HTMLElement | null>;
  action: RefObject<HTMLButtonElement | null>;
  selection: Record<string, unknown>;
  selected: Array<{ key: string; label: string; value: string }>;
  summary: string;
  stage: number;
  setStage: (stage: number) => void;
  change: (key: string, value: unknown) => void;
  options: ReactNode;
  duration: ReactNode;
  rhythm: ReactNode;
  renderPanel: (role: ServiceSection) => ReactNode;
  go: () => void;
  jump: () => void;
  onAdvice: () => void;
  onSave: () => void;
  onShare: () => void;
  saved: boolean;
  saveBusy: boolean;
  error: string;
  notice: string;
  footer: boolean;
  previewOnly: boolean;
  previewDiscovery?: DiscoverySelection;
  children: ReactNode;
};
export function ServiceDetailBody(p: Props) {
  const owcMarket=useMarketCurrency();
  const { view: v, configs, prefix, selection } = p,
    l = v.locale,
    page = useRef<HTMLElement>(null),
    price = marketPriceLabel(v,owcMarket,formatPrice),
    facts = heroFacts(v),
    formats = announcedFormats(v),
    allIncluded = inclusionRows(v),
    highlights = allIncluded.filter((x) => x.key.startsWith("highlights")),
    included = allIncluded.filter(
      (x) => !highlights.length || !x.key.startsWith("highlights"),
    ),
    routines = routineLabels(v),
    brief = briefGroups(v),
    process = processSteps(v),
    policies = policyGroups(v),
    questions = practicalQuestions(v);
  const config = (role: ServiceSection) => configs.find((x) => x.role === role),
    has = (role: ServiceSection) => Boolean(config(role)),
    id = (role: string) => prefix + "-" + role;
  const attrs = (role: ServiceSection) => ({
    id: id(role),
    "data-service-section": role,
    "data-mobile": config(role)?.mobileVisible !== false,
    "data-tablet": config(role)?.tabletVisible !== false,
    "data-desktop": config(role)?.desktopVisible !== false,
  });
  const title = (role: ServiceSection, fallback: string) =>
    config(role)?.title || fallback;
  const icons: Partial<Record<ServiceSection, typeof FileText>> = {
    description: FileText,
    included: CheckCircle2,
    plans: Clock3,
    planning: CalendarDays,
    preparation: ClipboardList,
    process: ClipboardList,
    coverage: MapPin,
    providers: Users,
    conditions: ShieldCheck,
    details: ListFilter,
    reviews: MessageCircle,
    faq: CircleHelp,
  };
  const sectionLead = (role: ServiceSection) =>
    config(role)?.lead ? (
      <p className={s.sectionLead}>{config(role)!.lead}</p>
    ) : null;
  const visibleRoles = configs.map((x) => x.role),
    base = "/angelcare-marketplace/" + l;
  useEffect(() => {
    const header = document.querySelector("[data-marketplace-header-assembly]");
    if (!header) return;
    const update = () =>
      page.current?.style.setProperty(
        "--service-header-height",
        Math.ceil(header.getBoundingClientRect().height) + "px",
      );
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const editorial = (role: "desire" | "understand" | "guidance") => (
    <EditorialExperience
      editorial={v.editorial}
      role={role}
      locale={l}
      prefix={prefix}
      available={visibleRoles}
      onAdvice={p.onAdvice}
      currentId={v.id}
      variant={role === "guidance" ? "guidance" : "chapter"}
    />
  );
  return (
    <main
      ref={page}
      className={s.page}
      data-domain="service"
      data-editorial-treatment={v.editorial.treatment}
      data-ac-service-commerce="2"
      data-service-schema={v.schemaKey}
      data-service-detail-approved="r1"
      lang={l}
      dir={l === "ar" ? "rtl" : "ltr"}
    >
      {criticalAssets(v).map((url) => (
        <link rel="preload" as="image" href={url} key={url} />
      ))}
      {p.previewOnly ? <p className={s.previewNote}>{ui[l].preview}</p> : null}
      <nav
        className={s.breadcrumb}
        aria-label={L(l, "Fil d’Ariane", "Breadcrumb", "مسار التصفح")}
      >
        <Link href={base + "/marketplace"}>Marketplace</Link>
        <span>/</span>
        <Link
          href={
            base +
            "/marketplace/search" +
            (v.categoryKey
              ? "?category=" + encodeURIComponent(v.categoryKey)
              : "?kind=service")
          }
        >
          {schemaLabel(v.schemaKey, l) || t(l, "services")}
        </Link>
        <span>/</span>
        <b>{v.name}</b>
      </nav>
      {has("opening") ? (
        <div className={s.hero} {...attrs("opening")}>
          <div className={s.gallery}>
            <Gallery media={v.media} name={v.name} locale={l} />
            <UtilityActions
              saved={p.saved}
              busy={p.saveBusy || p.previewOnly}
              onSave={p.onSave}
              onShare={p.onShare}
              locale={l}
            />
            {p.notice ? (
              <p className={s.notice} role="status">
                {p.notice}
              </p>
            ) : null}
          </div>
          <div className={s.identity}>
            <div className={s.identityTop}>
              <span>
                <Users />
                {schemaLabel(v.schemaKey, l) || t(l, "services")}
              </span>
              {v.reference ? (
                <small>
                  {L(l, "Réf.", "Ref.", "المرجع")} : {v.reference}
                </small>
              ) : null}
            </div>
            <h1>{v.name}</h1>{!p.previewOnly&&<BDBadge kind="service" id={v.id}/>}
            {v.lead ? <p className={s.lead}>{cleanText(v.lead, l)}</p> : null}
            <dl className={s.heroFacts}>
              {facts.map((f) => (
                <div key={f.key}>
                  <FieldSymbol field={f.key} />
                  <div>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
            {highlights.length ? (
              <div className={s.highlights}>
                {highlights.map((row) => (
                  <span key={row.key}>
                    <CheckCircle2 />
                    {row.label}
                    {row.value && row.value !== row.label
                      ? " · " + row.value
                      : ""}
                  </span>
                ))}
              </div>
            ) : null}
            {v.children ? (
              <p className={s.micro}>
                <Users />
                {t(l, "children")} : {v.children.min}–{v.children.max}
              </p>
            ) : null}
            {has("signals") && v.claims.length ? (
              <div className={s.proven}>
                {v.claims.map((row) => (
                  <span key={row.key}>
                    <ShieldCheck />
                    {cleanText(row.value, l)}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <aside
            ref={p.booking}
            className={s.booking}
            id={id("booking")}
            tabIndex={-1}
            data-service-booking
          >
            <h2>
              <CalendarDays />
              {L(
                l,
                "Préparer ma prestation",
                "Prepare my service",
                "تحضير خدمتي",
              )}
            </h2>
            <div className={s.price}>{price}</div>
            <small>
              {v.priceMode === "starting_from"
                ? L(
                    l,
                    "Prix de départ · montant final à vérifier",
                    "Starting price · final amount to be checked",
                    "سعر ابتدائي · المبلغ النهائي قيد التحقق",
                  )
                : t(l, "formatPrice")}
            </small>
            <div className={s.stageTabs}>
              <button
                type="button"
                aria-current={p.stage === 1 ? "step" : undefined}
                onClick={() => p.setStage(1)}
              >
                1 · {t(l, "selected")}
              </button>
              <button
                type="button"
                aria-current={p.stage === 2 ? "step" : undefined}
                onClick={() => p.setStage(2)}
              >
                2 · {t(l, "summary")}
              </button>
            </div>
            {p.stage === 1 ? (
              <>
                <div className={s.nativeChoices}>
                  {p.options}
                  {p.duration}
                </div>
                <div className={s.formFields}>
                  {v.cityEnabled ? (
                    <label>
                      <span>
                        <MapPin />
                        {t(l, "city")}
                      </span>
                      <input
                        name="city"
                        value={String(selection.city || "")}
                        maxLength={100}
                        autoComplete="address-level2"
                        onChange={(e) => p.change("city", e.target.value)}
                      />
                    </label>
                  ) : null}
                  {v.dateEnabled ? (
                    <label>
                      <span>
                        <CalendarDays />
                        {t(l, "date")}
                      </span>
                      <input
                        name="requestedDate"
                        type="date"
                        value={String(selection.requestedDate || "")}
                        onChange={(e) =>
                          p.change("requestedDate", e.target.value)
                        }
                      />
                    </label>
                  ) : null}
                  {v.timeEnabled ? (
                    <label>
                      <span>
                        <Clock3 />
                        {t(l, "time")}
                      </span>
                      <input
                        name="requestedTime"
                        type="time"
                        value={String(selection.requestedTime || "")}
                        onChange={(e) =>
                          p.change("requestedTime", e.target.value)
                        }
                      />
                    </label>
                  ) : null}
                </div>
                {formats.length &&
                !v.duration.values.length &&
                !v.choices.some((c) => /duration|format/.test(c.key)) ? (
                  <div className={s.announced}>
                    <b>
                      {L(
                        l,
                        "Formats annoncés",
                        "Announced formats",
                        "الصيغ المعلنة",
                      )}
                    </b>
                    <div>
                      {formats.map((f) => (
                        <span key={f}>
                          <Clock3 />
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                {v.children ? (
                  <div className={s.children}>
                    <span>{t(l, "children")}</span>
                    <div>
                      <button
                        type="button"
                        disabled={
                          Number(selection.childrenCount || v.children.min) <=
                          v.children.min
                        }
                        aria-label={t(l, "children") + " −"}
                        onClick={() =>
                          p.change(
                            "childrenCount",
                            Number(selection.childrenCount || v.children!.min) -
                              1,
                          )
                        }
                      >
                        <Minus />
                      </button>
                      <output>
                        {Number(selection.childrenCount || v.children.min)}
                      </output>
                      <button
                        type="button"
                        disabled={
                          Number(selection.childrenCount || v.children.min) >=
                          v.children.max
                        }
                        aria-label={t(l, "children") + " +"}
                        onClick={() =>
                          p.change(
                            "childrenCount",
                            Number(selection.childrenCount || v.children!.min) +
                              1,
                          )
                        }
                      >
                        <Plus />
                      </button>
                    </div>
                  </div>
                ) : null}
                {v.recurring ? (
                  <div className={s.nativeChoices}>{p.rhythm}</div>
                ) : null}
              </>
            ) : (
              <dl className={s.selected}>
                {p.selected.length ? (
                  p.selected.map((row) => (
                    <div key={row.key}>
                      <dt>{row.label}</dt>
                      <dd>{row.value}</dd>
                    </div>
                  ))
                ) : (
                  <p>
                    {L(
                      l,
                      "Aucun choix renseigné.",
                      "No preferences entered.",
                      "لم تُدخل تفضيلات بعد.",
                    )}
                  </p>
                )}
              </dl>
            )}
            <button
              ref={p.action}
              type="button"
              className={s.primary}
              disabled={!v.canBook}
              onClick={p.go}
            >
              {v.canBook ? journeyLabel(v.schemaKey, l) : ui[l].availability}
              <ArrowRight />
            </button>
            <button type="button" className={s.quiet} onClick={p.onAdvice}>
              <Headphones />
              {ui[l].helpAction}
            </button>
            {p.error ? (
              <p role="alert" className={s.error}>
                {p.error}
              </p>
            ) : null}
            <p className={s.priceNote}>
              <Info />
              {t(l, "checkNote")}
            </p>
          </aside>
        </div>
      ) : null}
      <nav
        className={s.anchors}
        aria-label={L(
          l,
          "Explorer la prestation",
          "Explore this service",
          "استكشاف الخدمة",
        )}
      >
        {configs
          .filter(
            (c) =>
              ![
                "opening",
                "signals",
                "assistance",
                "recap",
                "recommended",
              ].includes(c.role),
          )
          .map((c) => {
            const Icon = icons[c.role] || FileText;
            return (
              <a
                key={c.role}
                href={"#" + id(c.role)}
                data-mobile={c.mobileVisible}
                data-tablet={c.tabletVisible}
                data-desktop={c.desktopVisible}
              >
                <Icon />
                {(
                  {
                    description: L(l, "Prestation", "Service", "الخدمة"),
                    included: L(l, "Inclus", "Included", "المشمول"),
                    plans: L(l, "Formats", "Formats", "الصيغ"),
                    preparation: L(l, "Brief", "Brief", "التحضير"),
                    process: L(l, "Déroulement", "Process", "المراحل"),
                    conditions: L(l, "Conditions", "Terms", "الشروط"),
                    details: L(l, "Détails", "Details", "التفاصيل"),
                    reviews: L(l, "Avis", "Reviews", "الآراء"),
                    faq: L(l, "Questions", "Questions", "الأسئلة"),
                    coverage: L(l, "Périmètre", "Coverage", "النطاق"),
                    providers: L(l, "Profils", "Profiles", "الملفات"),
                    planning: L(l, "Planning", "Schedule", "الجدول"),
                  } as Partial<Record<ServiceSection, string>>
                )[c.role] ||
                  c.title ||
                  t(l, "details")}
              </a>
            );
          })}
      </nav>
      {has("description") || has("included") ? (
        <div className={s.overview}>
          <div>
            {has("description") ? (
              <section className={s.section} {...attrs("description")}>
                <h2>
                  {title(
                    "description",
                    L(
                      l,
                      "Une prestation organisée autour de votre besoin.",
                      "A service organised around your needs.",
                      "خدمة منظّمة حول احتياجاتك.",
                    ),
                  )}
                </h2>
                {sectionLead("description")}
                <div className={s.description}>
                  <RichDescription text={v.description} />
                </div>
                {v.slots.description || v.slots.context ? (
                  <img
                    className={s.slotImage}
                    src={(v.slots.description || v.slots.context)!.url}
                    alt={(v.slots.description || v.slots.context)!.alt}
                    loading="lazy"
                  />
                ) : null}
              </section>
            ) : null}
            {has("included") ? (
              <section className={s.section} {...attrs("included")}>
                <h2>
                  {title(
                    "included",
                    L(
                      l,
                      "Ce que comprend votre accompagnement",
                      "What your support includes",
                      "ما تشمله مرافقتك",
                    ),
                  )}
                </h2>
                {sectionLead("included")}
                <div className={s.inclusions}>
                  {included.map((row) => (
                    <article key={row.key} data-included={row.raw !== false}>
                      <CheckCircle2 />
                      <div>
                        <h3>{row.label}</h3>
                        {row.value && row.value !== row.label ? (
                          <p>{row.value}</p>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
                {routines.length ? (
                  <div className={s.routines}>
                    <b>
                      {L(
                        l,
                        "Routines couvertes",
                        "Routines covered",
                        "الروتينات المشمولة",
                      )}{" "}
                      :
                    </b>
                    {routines.map((x) => (
                      <span key={x}>
                        <Check />
                        {x}
                      </span>
                    ))}
                  </div>
                ) : null}
                {v.slots.included ? (
                  <img
                    className={s.slotImage}
                    src={v.slots.included.url}
                    alt={v.slots.included.alt}
                    loading="lazy"
                  />
                ) : null}
              </section>
            ) : null}
          </div>
          <aside className={s.editorialAside}>
            {editorial("desire")}
            {has("conditions") && policies.scope.length ? (
              <div className={s.frame}>
                <h3>
                  {L(
                    l,
                    "Le cadre de la mission",
                    "Service framework",
                    "إطار المهمة",
                  )}
                </h3>
                {policies.scope.map((row) => (
                  <div key={row.key}>
                    <FieldSymbol field={row.key} />
                    <p>{row.value}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </aside>
        </div>
      ) : null}
      {has("plans") ? (
        <section className={s.section} {...attrs("plans")}>
          <h2>
            {title(
              "plans",
              L(
                l,
                "Comparez les formats annoncés",
                "Compare announced formats",
                "مقارنة الصيغ المعلنة",
              ),
            )}
          </h2>
          {sectionLead("plans")}
          {formats.length ? (
            <>
              <div className={s.tableScroll}>
                <table className={s.formats} data-service-formats>
                  <thead>
                    <tr>
                      <th>{L(l, "Élément", "Item", "العنصر")}</th>
                      {formats.map((f) => (
                        <th key={f}>
                          <Clock3 />
                          {f}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th>{t(l, "duration")}</th>
                      {formats.map((f) => (
                        <td key={f}>{f}</td>
                      ))}
                    </tr>
                    <tr>
                      <th>
                        {L(l, "Configuration", "Configuration", "الإعداد")}
                      </th>
                      {formats.map((f) => (
                        <td key={f}>
                          {L(
                            l,
                            "Selon votre demande",
                            "According to your request",
                            "وفق طلبك",
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>{L(l, "Tarif", "Price", "السعر")}</th>
                      {formats.map((f) => (
                        <td key={f}>
                          {publishedFormatPrice(v, f, view=>marketPriceLabel(view,owcMarket,formatPrice)) ||
                            L(
                              l,
                              "À confirmer",
                              "To be confirmed",
                              "قيد التأكيد",
                            )}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className={s.tableNote}>
                <Info />
                <span>
                  {price} ·{" "}
                  {L(
                    l,
                    "Le prix de chaque format est à vérifier selon votre configuration.",
                    "Each format price is checked against your configuration.",
                    "يُتحقق من سعر كل صيغة حسب إعدادك.",
                  )}
                </span>
                <button type="button" onClick={p.jump}>
                  {t(l, "choose")}
                  <ArrowRight />
                </button>
              </div>
            </>
          ) : null}
          {v.plans.length ||
          v.choices.some((c) => c.multiple || c.kind === "boolean") ? (
            <div className={s.nativePlans}>{p.renderPanel("plans")}</div>
          ) : null}
        </section>
      ) : null}
      {has("description") ? (
        <div className={s.banner}>{editorial("understand")}</div>
      ) : null}
      {has("planning") ? (
        <section className={s.section} {...attrs("planning")}>
          <h2>{title("planning", t(l, "weekly"))}</h2>
          {sectionLead("planning")}
          <div className={s.nativePlans}>{p.renderPanel("planning")}</div>
        </section>
      ) : null}
      {has("preparation") ? (
        <section className={s.section} {...attrs("preparation")}>
          <h2>
            {title(
              "preparation",
              L(
                l,
                "Le brief : tout préparer en un regard.",
                "Your brief: prepare at a glance.",
                "التحضير في نظرة واحدة.",
              ),
            )}
          </h2>
          {sectionLead("preparation")}
          {brief.length ? (
            <div className={s.briefGrid}>
              {brief.map((g) => (
                <div key={g.title}>
                  <h3>{g.title}</h3>
                  {g.items.map((item) => (
                    <p key={item}>
                      <CheckCircle2 />
                      {item}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          ) : null}
          <div className={s.preparationRows}>
            {rows(v, v.preparation).map((row) => (
              <div key={row.key}>
                <FieldSymbol field={row.key} />
                <div>
                  <h3>{row.label}</h3>
                  <p>{row.value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
      {has("coverage") ? (
        <section className={s.section} {...attrs("coverage")}>
          <h2>
            {title(
              "coverage",
              L(
                l,
                "Lieu et périmètre publiés",
                "Published location and scope",
                "الموقع والنطاق المنشور",
              ),
            )}
          </h2>
          {sectionLead("coverage")}
          <DetailFacts rows={rows(v, v.coverage)} locale={l} />
        </section>
      ) : null}
      {has("process") ? (
        <section className={s.section} {...attrs("process")}>
          <h2>
            {title(
              "process",
              L(
                l,
                "Du brief au compte-rendu",
                "From brief to follow-up",
                "من التحضير إلى المتابعة",
              ),
            )}
          </h2>
          {sectionLead("process")}
          <ol className={s.process}>
            {process.map((step, index) => (
              <li key={index}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <FileText />
                <b>{step}</b>
                {index < process.length - 1 ? <ArrowRight /> : null}
              </li>
            ))}
          </ol>
          <p className={s.micro}>
            <Info />
            {t(l, "checkNote")}
          </p>
        </section>
      ) : null}
      {has("providers") ? (
        <section className={s.section} {...attrs("providers")}>
          <h2>
            {title(
              "providers",
              L(
                l,
                "Les profils publics de cette prestation",
                "Public profiles for this service",
                "الملفات العامة لهذه الخدمة",
              ),
            )}
          </h2>
          {sectionLead("providers")}
          <div className={s.nativePlans}>{p.renderPanel("providers")}</div>
        </section>
      ) : null}
      {has("conditions") ? (
        <section className={s.section} {...attrs("conditions")}>
          <h2>
            {title(
              "conditions",
              L(
                l,
                "Périmètre, conditions et informations utiles.",
                "Scope, terms and useful information.",
                "النطاق والشروط والمعلومات المفيدة.",
              ),
            )}
          </h2>
          {sectionLead("conditions")}
          <div className={s.policyGrid}>
            <div>
              {policies.scope.map((row) => (
                <article key={row.key}>
                  <h3>
                    <ShieldCheck />
                    {row.label}
                  </h3>
                  <p>{row.value}</p>
                </article>
              ))}
            </div>
            <div>
              {policies.exclusions.map((row) => (
                <article key={row.key}>
                  <h3>
                    <Info />
                    {row.label}
                  </h3>
                  <p>{row.value}</p>
                </article>
              ))}
            </div>
          </div>
          {policies.cancellation.map((row) => (
            <div className={s.cancellation} key={row.key}>
              <h3>
                <CalendarDays />
                {row.label}
              </h3>
              <div>
                {row.value
                  .split(/;\s*|\n+/)
                  .filter(Boolean)
                  .map((clause, i) => (
                    <p key={i}>{clause}</p>
                  ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}
      {has("details") || has("faq") ? (
        <div className={s.lowerGrid}>
          {has("details") ? (
            <section className={s.section} {...attrs("details")}>
              <h2>
                {title(
                  "details",
                  L(
                    l,
                    "Tous les détails de la prestation",
                    "All service details",
                    "جميع تفاصيل الخدمة",
                  ),
                )}
              </h2>
              {sectionLead("details")}
              <SearchableFacts view={v} />
              {v.slots.detail ? (
                <img
                  className={s.slotImage}
                  src={v.slots.detail.url}
                  alt={v.slots.detail.alt}
                  loading="lazy"
                />
              ) : null}
            </section>
          ) : null}
          {has("faq") ? (
            <section className={s.section} {...attrs("faq")}>
              <h2>
                {title(
                  "faq",
                  L(
                    l,
                    "Questions pratiques",
                    "Practical questions",
                    "أسئلة عملية",
                  ),
                )}
              </h2>
              {sectionLead("faq")}
              <div className={s.questions}>
                {questions.map((row) => (
                  <article key={row.key}>
                    <h3>
                      <Info />
                      {row.label}
                    </h3>
                    <p>{row.value}</p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
      {has("reviews") ? (
        <div {...attrs("reviews")} className={s.reviewHost}>
          <ProductReviews
            view={v}
            subject="service"
            id={id("review-content")}
            previewOnly={p.previewOnly}
          />
        </div>
      ) : null}
      {has("assistance") ? (
        <div {...attrs("assistance")} className={s.guidance}>
          {editorial("guidance")}
        </div>
      ) : null}
      {has("recommended") ? (
        <div {...attrs("recommended")} className={s.discovery}>
          <OfferDiscovery
            slug={v.slug}
            currentId={v.id}
            locale={l}
            domain="service"
            previewSelection={p.previewDiscovery}
          />
        </div>
      ) : null}
      {has("recap") ? (
        <section className={s.recap} {...attrs("recap")}>
          <strong>{v.name}</strong>
          <b>{price}</b>
          <button type="button" className={s.primary} onClick={p.jump}>
            {journeyLabel(v.schemaKey, l)}
            <ArrowRight />
          </button>
        </section>
      ) : null}
      {!p.footer && has("opening") ? (
        <div className={s.mobileDock}>
          <div>
            <strong>{price}</strong>
            <small>{p.summary || v.name}</small>
          </div>
          <button type="button" className={s.primary} onClick={p.jump}>
            {ui[l].continue}
            <ArrowRight />
          </button>
        </div>
      ) : null}
      {p.children}
    </main>
  );
}
import { useState } from "react";
function SearchableFacts({ view: v }: { view: ServiceView }) {
  const [query, setQuery] = useState(""),
    l = v.locale,
    all = rows(v, v.details),
    found = all.filter((row) =>
      (row.label + " " + row.value)
        .toLocaleLowerCase(l)
        .includes(query.trim().toLocaleLowerCase(l)),
    );
  return (
    <>
      <label className={s.search}>
        <Search />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t(l, "filter")}
          placeholder={t(l, "filter")}
        />
        <span>
          {found.length}/{all.length}
        </span>
      </label>
      <div className={s.detailsTable}>
        <DetailFacts rows={found} locale={l} />
      </div>
      {!found.length ? (
        <p role="status" className={s.micro}>
          {t(l, "noMatch")}
        </p>
      ) : null}
    </>
  );
}
