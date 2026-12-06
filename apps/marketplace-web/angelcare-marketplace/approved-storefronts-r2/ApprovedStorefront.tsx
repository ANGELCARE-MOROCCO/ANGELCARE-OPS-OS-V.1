"use client";
import {PromoSlot} from '../promo-studio/Runtime'
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  useMemo,
  useState,
  useRef,
  useEffect,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  ClipboardList,
  Compass,
  Copy,
  GraduationCap,
  Layers3,
  Lightbulb,
  MapPin,
  Package,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import type {
  CatalogLocale,
  DiscoveryItem,
  StorefrontExperience,
} from "../catalog-discovery/types";
import type { NativeContext } from "../storefront-immersive/native-context";
import { emptyNative } from "../storefront-immersive/native-context";
import { useSelections } from "../storefront-immersive/useSelections";
import {
  INITIAL_FILTERS,
  filterItems,
  itemHref,
  safeHref,
} from "../storefront-immersive/contract";
import { isBusinessKey } from "../business-worlds/content";
import { Enquiry } from "../business-worlds/Enquiry";
import { buildCardView } from "../approved-cards/model";
import { PROFILES } from "./content";
import {
  localized,
  selectInventory,
  unique,
  type ApprovedKey,
  type LinkedInventory,
  type Module,
} from "./model";
import {
  L,
  planPrice,
  projectBrief,
  publishedPlans,
  requestPath,
} from "./interaction";
import { Photo } from "./Photo";
import { questions } from "./faq";
import { gateways, stories, LEADS } from "./discovery";
import { CampaignBanner, OfferRail } from "./Motion";
import s from "./storefront.module.css";
const symbols = [BookOpen, Layers3, Lightbulb, Target, Users, Package];
const groupTitle = (g: string, l: CatalogLocale) =>
  ({
    montessori: L(
      l,
      "Montessori & éveil à domicile",
      "Montessori & discovery at home",
      "مونتيسوري والاكتشاف في المنزل",
    ),
    language: L(
      l,
      "Communiquer, imaginer, découvrir",
      "Communicate, imagine, discover",
      "تواصلوا وتخيلوا واكتشفوا",
    ),
    motor: L(
      l,
      "Motricité & coordination",
      "Movement & coordination",
      "الحركة والتنسيق",
    ),
    animals: L(
      l,
      "Les animaux, tout un monde à découvrir",
      "Animals: a world to discover",
      "الحيوانات، عالم للاكتشاف",
    ),
    world: L(l, "Nommer & observer", "Name & observe", "التسمية والملاحظة"),
    count: L(l, "Compter & manipuler", "Count & explore", "العد والمناولة"),
    fine: L(
      l,
      "Motricité fine & premières activités",
      "Fine motor skills & first activities",
      "المهارات الحركية الدقيقة والأنشطة الأولى",
    ),
    practice: L(
      l,
      "Renforcer la pratique au quotidien",
      "Strengthen everyday practice",
      "تعزيز الممارسة اليومية",
    ),
    parents: L(
      l,
      "Relation avec les familles",
      "Working with families",
      "التواصل مع الأسر",
    ),
    safety: L(
      l,
      "Sécurité & pratiques professionnelles",
      "Safety & professional practice",
      "السلامة والممارسات المهنية",
    ),
    team: L(
      l,
      "Opérations & organisation d’équipe",
      "Operations & team organisation",
      "العمليات وتنظيم الفريق",
    ),
    primary: L(
      l,
      "Programmes pour votre structure",
      "Programmes for your organisation",
      "برامج لمؤسستكم",
    ),
    services: L(
      l,
      "Des relais concrets autour de la naissance",
      "Practical support around birth",
      "مساندة عملية حول الولادة",
    ),
  })[g.replace(/^(academy|kits|development):/, "")] ||
  L(l, "Les offres à explorer", "Offers to explore", "عروض للاكتشاف");
function Section({
  title,
  children,
  id,
  lead,
}: {
  title: string;
  children: ReactNode;
  id: string;
  lead?: string;
}) {
  return (
    <section id={id} className={s.section}>
      <header className={s.sectionHead}>
        <div>
          <h2>{title}</h2>
          {lead ? <p>{lead}</p> : null}
        </div>
      </header>
      {children}
    </section>
  );
}
export function ApprovedStorefront({
  experience,
  native = emptyNative(),
  linked = {},
  linkedErrors = [],
  builtinWorldId,
}: {
  experience: StorefrontExperience;
  native?: NativeContext;
  linked?: LinkedInventory;
  linkedErrors?: string[];
  builtinWorldId?: string | null;
}) {
  const key = experience.key as ApprovedKey,
    p = PROFILES[key],
    l = experience.locale,
    base = "/angelcare-marketplace/" + l,
    t = (v: Parameters<typeof localized>[0]) => localized(v, l);
  const own = useMemo(() => unique(experience.items), [experience.items]);
  const actionable = useMemo(
    () =>
      unique([...own, ...Object.values(linked).flatMap((v) => v?.items || [])]),
    [own, linked],
  );
  const selections = useSelections(experience, actionable),
    plans = publishedPlans(native);
  const [query, setQuery] = useState(""),
    [kind, setKind] = useState("all"),
    [sort, setSort] = useState("recommended"),
    [age, setAge] = useState("all"),
    [motion, setMotion] = useState(true),
    [priorities, setPriorities] = useState<string[]>([]),
    [values, setValues] = useState<Record<string, string>>({}),
    [planId, setPlanId] = useState(""),
    [copied, setCopied] = useState(""),
    [limit, setLimit] = useState(18);
  const plan = plans.find((x) => x.id === planId) || null,
    brief = projectBrief(values, priorities, plan, l),
    request = safeHref(
      native.copy.primary_cta_href,
      isBusinessKey(key) ? "#world-enquiry" : requestPath(key, l, brief),
    ),
    primary = native.copy.primary_cta_label || t(p.base.primaryLabel);
  const results = filterItems(own, {
    ...INITIAL_FILTERS,
    query,
    kind,
    sort,
    age,
  });
  const catalogueRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = catalogueRef.current;
    if (!grid) return;
    const resize = () => {
      if (matchMedia("(max-width:610px)").matches)
        grid.style.setProperty(
          "--catalogue-zoom",
          String(Math.max(0.4, (grid.clientWidth - 4) / 600)),
        );
      else grid.style.removeProperty("--catalogue-zoom");
    };
    const observer = new ResizeObserver(resize);
    observer.observe(grid);
    resize();
    return () => observer.disconnect();
  }, [results.length, limit]);

  function choose(text: string) {
    setPriorities((v) =>
      v.includes(text)
        ? v.filter((x) => x !== text)
        : [...v, text].slice(0, 12),
    );
  }
  function explore(text: string) {
    setQuery(text);
    setLimit(18);
    requestAnimationFrame(() =>
      document.getElementById("sf-catalogue")?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      }),
    );
  }
  const action = (href = request, label = primary) => (
    <Link className={s.action} href={href}>
      {label}
      <ArrowRight />
    </Link>
  );
  const titleFor = (m: Module) =>
    m.title
      ? t(m.title)
      : m.group
        ? groupTitle(m.group, l)
        : t(p.base.signature);
  const empty = (group: string) => (
    <div className={s.empty} role="status">
      <Compass />
      <div>
        <strong>
          {L(
            l,
            "Choisissez le parcours adapté à votre besoin.",
            "Find the pathway that fits your needs.",
            "اختاروا المسار المناسب لاحتياجاتكم.",
          )}
        </strong>
        <p>
          {L(
            l,
            "Aucune offre publiée ne correspond à cette sélection.",
            "No published offers match this selection.",
            "لا توجد عروض منشورة تطابق هذا الاختيار.",
          )}
        </p>
      </div>
      {action(
        group.startsWith("academy:")
          ? base + "/academy"
          : group.startsWith("kits:")
            ? base + "/kits"
            : request,
        L(l, "Explorer le parcours", "Explore the pathway", "استكشاف المسار"),
      )}
    </div>
  );
  function rail(group: string, id: string) {
    if (linkedErrors.some((k) => group.startsWith(k + ":")))
      return (
        <p role="status" className={s.empty}>
          {L(
            l,
            "La sélection est momentanément indisponible. Réessayez dans son univers.",
            "This selection is temporarily unavailable. Try again in its world.",
            "المجموعة غير متاحة مؤقتاً. أعيدوا المحاولة في عالمها.",
          )}
        </p>
      );
    const items = selectInventory(experience, linked, group);
    return items.length ? (
      <OfferRail
        items={items}
        locale={l}
        selections={selections}
        label={groupTitle(group, l)}
        id={"sf-rail-" + id}
        motion={motion}
      />
    ) : (
      empty(group)
    );
  }
  const preparedAction = (
    <a className={s.action} href="#sf-request">
      {primary}
      <ArrowRight />
    </a>
  );
  const topics = gateways(p, "priorities");
  const campaignHref = ["development", "kits", "academy"].includes(key)
    ? "#sf-catalogue"
    : key === "health-partners"
      ? "#sf-programmes"
      : key === "professionals"
        ? base + "/academy"
        : request;
  const campaignLabel = [
    "development",
    "kits",
    "academy",
    "health-partners",
    "professionals",
  ].includes(key)
    ? L(l, "Explorer les parcours", "Explore pathways", "استكشاف المسارات")
    : primary;
  function tiles(id: string, audiences = false) {
    const list = gateways(p, id, audiences).map((v, i) => ({
      label: v.label,
      body: v.body,
      image: v.photo,
      query: v.query,
      icon: symbols[i % symbols.length],
    }));
    return (
      <div className={audiences ? s.audiences : s.topics}>
        {list.map((v, i) => (
          <div className={s.topic} key={i} data-colour={i % 4}>
            {audiences ? (
              <Photo
                world={key}
                name={v.image}
                slot={id + "-audience-" + i}
                alt=""
              />
            ) : null}
            <div>
              <v.icon />
              <h3>{t(v.label)}</h3>
              <p>{t(v.body)}</p>
              {audiences ? (
                preparedAction
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    choose(t(v.label));
                    if (own.length && v.query) explore(v.query);
                    else
                      document
                        .getElementById("sf-request")
                        ?.scrollIntoView({ block: "start" });
                  }}
                  aria-pressed={priorities.includes(t(v.label))}
                >
                  {L(l, "Explorer", "Explore", "استكشاف")}
                  <ArrowRight />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }
  function prepare(id: string) {
    const fields = [
      ["context", L(l, "Contexte", "Context", "السياق")],
      [
        "sites",
        L(
          l,
          "Sites / publics concernés",
          "Sites / people concerned",
          "المواقع أو الفئات المعنية",
        ),
      ],
      ["goal", L(l, "Mon objectif", "My goal", "هدفي")],
      [
        "horizon",
        L(l, "Horizon souhaité", "Preferred timeframe", "الأجل المطلوب"),
      ],
    ];
    return (
      <Section
        id={"sf-" + id}
        title={
          key === "kits"
            ? L(
                l,
                "Mieux choisir mon support",
                "Choose my resources",
                "اختيار مواردي",
              )
            : key === "professionals"
              ? L(
                  l,
                  "Préparez votre parcours",
                  "Prepare your pathway",
                  "حضّروا مساركم",
                )
              : L(
                  l,
                  "Préparez votre projet",
                  "Prepare your project",
                  "حضّروا مشروعكم",
                )
        }
      >
        <div className={s.prepare}>
          <div className={s.fields}>
            {fields.map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  maxLength={240}
                  value={values[name] || ""}
                  onChange={(e) => {
                    setCopied("");
                    setValues((v) => ({ ...v, [name]: e.target.value }));
                  }}
                />
              </label>
            ))}
          </div>
          <div className={s.priorityList}>
            {topics.map((v) => (
              <label key={v.query}>
                <input
                  type="checkbox"
                  checked={priorities.includes(t(v.label))}
                  onChange={() => choose(t(v.label))}
                />
                {t(v.label)}
              </label>
            ))}
          </div>
          {brief ? (
            <div className={s.brief}>
              <p>{brief}</p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(brief);
                    setCopied(
                      L(
                        l,
                        "Préparation copiée",
                        "Preparation copied",
                        "تم نسخ التحضير",
                      ),
                    );
                  } catch {
                    setCopied(
                      L(
                        l,
                        "Le texte peut être sélectionné et copié.",
                        "Select and copy the text.",
                        "يمكن تحديد النص ونسخه.",
                      ),
                    );
                  }
                }}
              >
                <Copy />
                {L(
                  l,
                  "Copier ma préparation",
                  "Copy preparation",
                  "نسخ التحضير",
                )}
              </button>
              <span role="status">{copied}</span>
            </div>
          ) : null}
          <p className={s.note}>
            {L(
              l,
              "Cette préparation exprime vos besoins ; elle ne confirme ni devis, ni place, ni activation.",
              "This preparation describes your needs; it does not confirm a quote, place or activation.",
              "يعبّر هذا التحضير عن احتياجاتكم ولا يؤكد عرض سعر أو مكاناً أو تفعيلًا.",
            )}
          </p>
          {preparedAction}
        </div>
      </Section>
    );
  }
  function comparison(id: string) {
    const source = (
      own.length
        ? own
        : key === "professionals"
          ? linked.academy?.items || []
          : []
    ).slice(0, 4);
    return (
      <Section
        id={"sf-" + id}
        title={L(
          l,
          "Comparez en un coup d’œil",
          "Compare at a glance",
          "قارنوا بنظرة واحدة",
        )}
      >
        <div className={s.tableScroll}>
          {source.length ? (
            <table>
              <thead>
                <tr>
                  <th>{L(l, "Offre", "Offer", "العرض")}</th>
                  <th>{L(l, "Catégorie", "Category", "الفئة")}</th>
                  <th>
                    {L(
                      l,
                      "Informations publiées",
                      "Published details",
                      "المعلومات المنشورة",
                    )}
                  </th>
                  <th>{L(l, "Détail", "Details", "التفاصيل")}</th>
                </tr>
              </thead>
              <tbody>
                {source.map((item) => {
                  const v = buildCardView(item, l);
                  return (
                    <tr key={item.id}>
                      <th scope="row">{item.name}</th>
                      <td>{item.category_title || v.kind}</td>
                      <td>
                        {[...v.highlights, ...v.facts]
                          .slice(0, 3)
                          .map((x) => x.value)
                          .join(" · ") ||
                          L(
                            l,
                            "Consulter les conditions",
                            "Check conditions",
                            "راجعوا الشروط",
                          )}
                      </td>
                      <td>
                        <Link href={itemHref(item, l)}>
                          {L(
                            l,
                            "Voir la fiche",
                            "View details",
                            "عرض التفاصيل",
                          )}
                          <ArrowRight />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table>
              <thead>
                <tr>
                  {[
                    L(l, "Périmètre", "Scope", "النطاق"),
                    L(
                      l,
                      "Éléments à préparer",
                      "Items to prepare",
                      "عناصر للتحضير",
                    ),
                    L(l, "Modalités", "Terms", "الشروط"),
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.base.chapters.map((v, i) => (
                  <tr key={i}>
                    <th>{t(v.title)}</th>
                    <td>{t(v.body)}</td>
                    <td>
                      {L(
                        l,
                        "À convenir selon le contexte",
                        "To agree for your context",
                        "يتم الاتفاق حسب السياق",
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Section>
    );
  }
  function render(m: Module): ReactNode {
    switch (m.type) {
      case "campaign":
        return (
          <CampaignBanner
            profile={p}
            campaignIndex={m.campaign || 0}
            locale={l}
            motion={motion}
            action={action(campaignHref, campaignLabel)}
          />
        );
      case "rail":
        return (
          <Section
            id={"sf-" + m.id}
            title={
              m.group?.startsWith("academy:")
                ? L(
                    l,
                    "À découvrir dans Academy",
                    "Explore in Academy",
                    "للاكتشاف في الأكاديمية",
                  )
                : titleFor(m)
            }
            lead={
              m.group?.startsWith("academy:")
                ? L(
                    l,
                    "Formations publiées · Modalités selon le programme",
                    "Published training · Terms depend on the programme",
                    "تكوينات منشورة · الشروط حسب البرنامج",
                  )
                : undefined
            }
          >
            {rail(m.group || "all", m.id)}
          </Section>
        );
      case "pair":
        return (
          <div className={s.pair}>
            <Section
              id={"sf-" + m.id + "-a"}
              title={groupTitle(m.group || "all", l)}
            >
              {rail(m.group || "all", m.id + "-a")}
            </Section>
            <Section
              id={"sf-" + m.id + "-b"}
              title={groupTitle(m.other || "all", l)}
            >
              {rail(m.other || "all", m.id + "-b")}
            </Section>
          </div>
        );
      case "topics":
        return (
          <Section
            id={"sf-" + m.id}
            title={
              m.id === "formats"
                ? L(
                    l,
                    "Explorer par format",
                    "Explore by format",
                    "استكشفوا حسب الصيغة",
                  )
                : L(
                    l,
                    "Entrez par ce qui vous inspire",
                    "Start with what inspires you",
                    "ابدؤوا بما يلهمكم",
                  )
            }
          >
            {tiles(m.id)}
          </Section>
        );
      case "audiences":
        return (
          <Section
            id={"sf-" + m.id}
            title={L(
              l,
              "Choisir selon votre contexte",
              "Choose for your context",
              "اختاروا حسب سياقكم",
            )}
          >
            {tiles(m.id, true)}
          </Section>
        );
      case "prepare":
        return prepare(m.id);
      case "compare":
        return comparison(m.id);
      case "method":
        return (
          <Section
            id={"sf-" + m.id}
            title={L(
              l,
              "Votre prochaine étape, en toute clarté",
              "Your next step, clearly",
              "خطوتكم المقبلة بوضوح",
            )}
          >
            <ol className={s.method}>
              {p.base.steps.map((v, i) => (
                <li key={i}>
                  <span>{i + 1}</span>
                  <h3>{t(v)}</h3>
                  <p>{t(topics[i % topics.length].body)}</p>
                </li>
              ))}
            </ol>
          </Section>
        );
      case "story":
        return (
          <Section
            id={"sf-" + m.id}
            title={
              key === "quality-check"
                ? L(
                    l,
                    "Anatomie du rapport",
                    "Report structure",
                    "بنية التقرير",
                  )
                : L(
                    l,
                    "Observer. Comprendre. Préparer la suite.",
                    "Observe. Understand. Prepare what comes next.",
                    "لاحظوا. افهموا. وحضّروا الخطوة المقبلة.",
                  )
            }
            lead={
              key === "quality-check"
                ? L(
                    l,
                    "Structure explicative, sans score ni certification.",
                    "Explanatory structure, without a score or certification.",
                    "بنية توضيحية دون درجة أو اعتماد.",
                  )
                : undefined
            }
          >
            <div className={s.stories}>
              {stories(p).map((v, i) => (
                <article key={i} data-colour={i % 4}>
                  <Photo
                    world={key}
                    name={v.photo}
                    slot={"story-" + i}
                    alt=""
                  />
                  <div>
                    <span>0{i + 1}</span>
                    <h3>{t(v.label)}</h3>
                    <p>{t(v.body)}</p>
                    {preparedAction}
                  </div>
                </article>
              ))}
            </div>
          </Section>
        );
      case "plans":
        return (
          <Section
            id={"sf-" + m.id}
            title={L(
              l,
              "Choisissez le plan adapté à votre organisation",
              "Choose a plan for your organisation",
              "اختاروا الخطة المناسبة لمؤسستكم",
            )}
          >
            <div className={s.plans}>
              {plans.length
                ? plans.map((v, i) => (
                    <article key={v.id} data-colour={i % 4} data-plan-id={v.id}>
                      <Building2 />
                      <h3>{v.title}</h3>
                      <p>{v.body}</p>
                      {v.modules != null ? (
                        <small>
                          {v.modules}{" "}
                          {L(
                            l,
                            "modules renseignés",
                            "listed modules",
                            "وحدات مبيّنة",
                          )}
                        </small>
                      ) : null}
                      <strong>{planPrice(v, l)}</strong>
                      <button
                        type="button"
                        className={s.action}
                        aria-pressed={planId === v.id}
                        onClick={() => {
                          setPlanId(v.id);
                          document.getElementById("sf-demo")?.scrollIntoView({
                            block: "center",
                            behavior: "smooth",
                          });
                        }}
                      >
                        {planId === v.id ? <Check /> : <ArrowRight />}
                        {L(
                          l,
                          "Préparer ce plan",
                          "Discuss this plan",
                          "تحضير هذه الخطة",
                        )}
                      </button>
                    </article>
                  ))
                : empty("plans")}
            </div>
          </Section>
        );
      case "plan-compare":
        return (
          <Section
            id={"sf-" + m.id}
            title={L(l, "Comparer les plans", "Compare plans", "مقارنة الخطط")}
          >
            <div className={s.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>
                      {L(l, "Plan publié", "Published plan", "الخطة المنشورة")}
                    </th>
                    <th>
                      {L(
                        l,
                        "Périmètre déclaré",
                        "Declared scope",
                        "النطاق المبيّن",
                      )}
                    </th>
                    <th>
                      {L(
                        l,
                        "Modules renseignés",
                        "Listed modules",
                        "الوحدات المبيّنة",
                      )}
                    </th>
                    <th>
                      {L(
                        l,
                        "Prix et période publiés",
                        "Published price and period",
                        "السعر والفترة المنشوران",
                      )}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((v) => (
                    <tr key={v.id}>
                      <th>{v.title}</th>
                      <td>{v.body}</td>
                      <td>{v.modules ?? "—"}</td>
                      <td>{planPrice(v, l)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        );
      case "modules":
        return (
          <Section
            id={"sf-" + m.id}
            title={L(
              l,
              "Des possibilités à explorer",
              "Possibilities to explore",
              "إمكانيات للاكتشاف",
            )}
            lead={
              key === "partner-os"
                ? L(
                    l,
                    "Périmètre selon le plan retenu.",
                    "Scope depends on the selected plan.",
                    "النطاق حسب الخطة المختارة.",
                  )
                : undefined
            }
          >
            <div className={s.modules}>
              {gateways(p, m.id).map((v, i) => {
                const label = t(v.label);
                const Icon = symbols[i % symbols.length];
                return (
                  <button
                    type="button"
                    key={label}
                    className={s.moduleTile}
                    data-colour={i % 4}
                    aria-pressed={priorities.includes(label)}
                    onClick={() => choose(label)}
                  >
                    <Photo
                      world={key}
                      name={v.photo}
                      slot={m.id + "-module-" + i}
                      alt=""
                    />
                    <Icon />
                    <strong>{label}</strong>
                    <span>
                      {L(
                        l,
                        "À étudier selon votre contexte",
                        "To explore for your context",
                        "للدراسة حسب سياقكم",
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </Section>
        );
      case "preview":
        return (
          <Section
            id={"sf-" + m.id}
            title={L(
              l,
              "Aperçu du fonctionnement",
              "How it works",
              "نظرة على طريقة العمل",
            )}
          >
            <div className={s.preview}>
              <Photo world={key} name="desk" slot="preview" alt="" />
              <div>
                <p className={s.note}>
                  {L(
                    l,
                    "Structure explicative · sans données opérationnelles",
                    "Explanatory structure · no operational data",
                    "بنية توضيحية · دون بيانات تشغيلية",
                  )}
                </p>
                {[
                  L(l, "Organisation", "Organisation", "المؤسسة"),
                  L(
                    l,
                    "Membres & rôles",
                    "Members & roles",
                    "الأعضاء والأدوار",
                  ),
                  L(
                    l,
                    "Modules & périmètre",
                    "Modules & scope",
                    "الوحدات والنطاق",
                  ),
                ].map((v, i) => (
                  <div className={s.previewRow} key={v}>
                    <span>0{i + 1}</span>
                    <strong>{v}</strong>
                    <ArrowRight />
                  </div>
                ))}
              </div>
            </div>
          </Section>
        );
      case "privacy":
        return (
          <Section
            id={"sf-" + m.id}
            title={
              key === "corporates"
                ? L(
                    l,
                    "Reporting agrégé. Vie familiale protégée.",
                    "Aggregate reporting. Protected family privacy.",
                    "تقارير مجمعة. وخصوصية أسرية مصونة.",
                  )
                : key === "health-partners"
                  ? L(
                      l,
                      "Accompagnement strictement non médical",
                      "Strictly non-medical support",
                      "مرافقة غير طبية حصراً",
                    )
                  : L(
                      l,
                      "Un périmètre clair avant l’engagement",
                      "A clear scope before commitment",
                      "نطاق واضح قبل الالتزام",
                    )
            }
          >
            <div className={s.privacy}>
              <ShieldCheck />
              <p>
                {key === "corporates"
                  ? L(
                      l,
                      "Les indicateurs partagés avec l’employeur sont consolidés. Aucune surveillance individuelle des enfants ni accès aux diagnostics ou détails familiaux. Les modalités sont définies dans le programme.",
                      "Employer reporting is aggregated. There is no individual child monitoring or access to diagnoses or private family details. Programme terms define the scope.",
                      "تقارير صاحب العمل مجمعة، دون مراقبة فردية للأطفال أو ولوج للتشخيصات والتفاصيل الأسرية. يحدد البرنامج الشروط.",
                    )
                  : key === "health-partners"
                    ? L(
                        l,
                        "ANGELCARE ne diagnostique pas, ne prescrit pas, ne réalise pas de soins et ne remplace pas les professionnels de santé autorisés. Consentement, confidentialité et coordination définissent le cadre.",
                        "ANGELCARE does not diagnose, prescribe, provide clinical care or replace authorised health professionals. Consent, confidentiality and coordination define the framework.",
                        "لا تشخّص أنجل كير ولا تصف علاجات ولا تقدم رعاية طبية ولا تعوض المهنيين الصحيين المرخصين. تحدد الموافقة والخصوصية والتنسيق الإطار.",
                      )
                    : t(p.base.chapters[1].body)}
              </p>
              {preparedAction}
            </div>
          </Section>
        );
      case "related": {
        const worlds = m.group?.startsWith("kits:")
          ? ["kits"]
          : key === "quality-check"
            ? ["academy", "partner-os"]
            : key === "professionals"
              ? ["academy", "professionals"]
              : ["development", "kits", "academy"];
        return (
          <Section
            id={"sf-" + m.id}
            title={L(
              l,
              "Continuez à explorer",
              "Keep exploring",
              "واصلوا الاكتشاف",
            )}
          >
            <div className={s.related}>
              {worlds
                .filter((w) => w !== key || key === "professionals")
                .map((world, i) => {
                  const access =
                    key === "professionals" && world === "professionals";
                  return (
                    <Link
                      key={world}
                      href={
                        access
                          ? "/angelcare-marketplace/provider"
                          : base + "/" + world
                      }
                      className={s.relatedCard}
                      data-colour={i % 4}
                    >
                      <Photo
                        world={key}
                        name={
                          world === "academy"
                            ? "academy"
                            : p.base.secondaryPhoto
                        }
                        slot={"related-" + world}
                        alt=""
                      />
                      <div>
                        <h3>
                          {access
                            ? L(
                                l,
                                "Votre accès professionnel existant",
                                "Your existing professional access",
                                "ولوجكم المهني الحالي",
                              )
                            : world === "development"
                              ? L(
                                  l,
                                  "Développement",
                                  "Development",
                                  "تنمية الطفل",
                                )
                              : world === "kits"
                                ? L(
                                    l,
                                    "Kits & produits",
                                    "Kits & products",
                                    "المجموعات والمنتجات",
                                  )
                                : world === "academy"
                                  ? "Academy"
                                  : "Partner OS"}
                        </h3>
                        <ArrowRight />
                      </div>
                    </Link>
                  );
                })}
            </div>
            {m.group?.startsWith("kits:") && linked.kits
              ? rail(m.group, m.id + "-linked")
              : m.group === "development" && linked.development
                ? rail("development:all", m.id + "-linked")
                : null}
            {linkedErrors.length ? (
              <p className={s.note} role="status">
                {L(
                  l,
                  "Une sélection liée est momentanément indisponible. Ouvrez son univers pour poursuivre.",
                  "A linked selection is temporarily unavailable. Open its world to continue.",
                  "إحدى المجموعات المرتبطة غير متاحة مؤقتاً. افتحوا عالمها للمتابعة.",
                )}
              </p>
            ) : null}
          </Section>
        );
      }
      case "catalogue":
        return (
          <Section
            id="sf-catalogue"
            title={L(
              l,
              "Les offres de cet univers",
              "Offers in this world",
              "عروض هذا العالم",
            )}
          >
            <div className={s.filters}>
              <label>
                <Search />
                <input
                  aria-label={L(
                    l,
                    "Rechercher les offres",
                    "Search offers",
                    "البحث في العروض",
                  )}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setLimit(18);
                  }}
                  placeholder={L(l, "Rechercher", "Search", "بحث")}
                />
              </label>
              <select
                aria-label={L(l, "Type d’offre", "Offer type", "نوع العرض")}
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="all">
                  {L(l, "Tous les types", "All types", "كل الأنواع")}
                </option>
                {[...new Set(own.map((v) => v.kind))].map((v) => (
                  <option key={v} value={v}>
                    {v === "service"
                      ? L(l, "Service", "Service", "خدمة")
                      : v === "training"
                        ? L(l, "Formation", "Training", "تكوين")
                        : v === "product"
                          ? L(l, "Produit", "Product", "منتج")
                          : v === "kit"
                            ? L(l, "Kit", "Kit", "مجموعة")
                            : v === "audit"
                              ? L(l, "Évaluation", "Assessment", "تقييم")
                              : "Partner OS"}
                  </option>
                ))}
              </select>
              <select
                aria-label={L(
                  l,
                  "Trier les offres",
                  "Sort offers",
                  "ترتيب العروض",
                )}
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="recommended">
                  {L(
                    l,
                    "Ordre du catalogue",
                    "Catalogue order",
                    "ترتيب الدليل",
                  )}
                </option>
                <option value="price_asc">
                  {L(l, "Prix croissant", "Price ascending", "السعر تصاعدياً")}
                </option>
                <option value="price_desc">
                  {L(
                    l,
                    "Prix décroissant",
                    "Price descending",
                    "السعر تنازلياً",
                  )}
                </option>
                <option value="name">{L(l, "Nom", "Name", "الاسم")}</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setAge("all");
                  setKind("all");
                  setSort("recommended");
                }}
              >
                {L(l, "Réinitialiser", "Reset", "إعادة الضبط")}
              </button>
            </div>
            <p className={s.note} role="status">
              {results.length}{" "}
              {L(l, "offres correspondantes", "matching offers", "عروض مطابقة")}
            </p>
            {results.length ? (
              <div className={s.catalogue} ref={catalogueRef}>
                {results.slice(0, limit).map((item) => (
                  <div className={s.cardSlot} key={item.id}>
                    <div className={s.cardScale}>
                      <OfferRailSingle
                        item={item}
                        locale={l}
                        selections={selections}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              empty("all")
            )}
            {limit < results.length ? (
              <button
                type="button"
                className={s.action}
                onClick={() => setLimit((v) => v + 18)}
              >
                {L(l, "Voir plus d’offres", "Show more offers", "عرض المزيد")}
                <ArrowRight />
              </button>
            ) : null}
          </Section>
        );
      case "faq":
        return (
          <Section
            id="sf-faq"
            title={L(
              l,
              "Questions fréquentes",
              "Frequently asked questions",
              "الأسئلة الشائعة",
            )}
          >
            <div className={s.faq}>
              {questions(key).map((v) => (
                <details key={t(v.question)}>
                  <summary>
                    {t(v.question)}
                    <span>+</span>
                  </summary>
                  <p>{t(v.answer)}</p>
                </details>
              ))}
            </div>
          </Section>
        );
      case "request":
        return (
          <div id="sf-request" className={s.request}>
            {isBusinessKey(key) ? (
              <Enquiry
                world={key}
                locale={l}
                brief={brief}
                sourceRoute={base + "/" + key}
              />
            ) : (
              <Section id="sf-request-content" title={primary}>
                <div className={s.requestCta}>
                  <ClipboardList />
                  <p>{t(p.base.lead)}</p>
                  {action(request, primary)}
                </div>
                {key === "development" && brief ? (
                  <p className={s.note}>
                    {L(
                      l,
                      "Copiez votre préparation pour la reprendre dans la demande famille.",
                      "Copy your preparation to use it in the family request.",
                      "انسخوا التحضير لاستخدامه في طلب الأسرة.",
                    )}
                  </p>
                ) : null}
              </Section>
            )}
            {key === "professionals" ? (
              <p className={s.note}>
                {L(
                  l,
                  "Le parcours ne garantit ni mission ni recrutement.",
                  "The pathway does not guarantee an assignment or employment.",
                  "لا يضمن المسار مهمة أو توظيفاً.",
                )}
              </p>
            ) : null}
          </div>
        );
    }
  }
  return (
    <div
      className={s.page}
      data-approved-storefront="r2"
      data-storefront={key}
      data-ac-builtin-world={builtinWorldId || undefined}
      dir={l === "ar" ? "rtl" : "ltr"}
      lang={l}
      style={
        {
          "--primary": p.colours[0],
          "--secondary": p.colours[1],
          "--accent": p.colours[2],
        } as CSSProperties
      }
    >
      <section id="sf-top" className={s.hero}>
        <div className={s.heroPhoto}>
          <Photo
            world={key}
            name={p.base.photo}
            slot="hero"
            alt=""
            source={native.copy.media_url}
            priority
          />
        </div>
        <div className={s.heroCopy}>
          <span>{native.copy.eyebrow || t(p.base.eyebrow)}</span>
          <h1>{native.copy.title || t(p.title)}</h1>
          <p>{native.copy.lead || t(LEADS[key])}</p>
          <div className={s.heroActions}>
            {action()}
            <a
              href={
                own.length
                  ? "#sf-catalogue"
                  : "#sf-" +
                    (key === "partner-os"
                      ? "plans"
                      : key === "professionals"
                        ? "academy"
                        : "assessment")
              }
              className={s.soft}
            >
              {L(l, "Explorer", "Explore", "استكشاف")}
              <ArrowRight />
            </a>
          </div>
          {key === "health-partners" ? (
            <small className={s.nonMedical}>
              <ShieldCheck />
              {L(
                l,
                "Accompagnement strictement non médical",
                "Strictly non-medical support",
                "مرافقة غير طبية حصراً",
              )}
            </small>
          ) : null}
        </div>
      </section>
      <PromoSlot anchor="after-hero"/>
      <nav
        className={s.quickNav}
        aria-label={L(l, "Accès rapides", "Quick access", "ولوج سريع")}
      >
        <a href="#sf-top">{t(p.base.label)}</a>
        <a href={own.length ? "#sf-catalogue" : "#sf-request"}>
          {L(l, "Les parcours", "Pathways", "المسارات")}
        </a>
        <a href="#sf-faq">FAQ</a>
        <a href="#sf-request">{primary}</a>
        <button
          type="button"
          aria-pressed={!motion}
          onClick={() => setMotion((v) => !v)}
        >
          {motion ? <Pause /> : <Play />}
          {L(l, "Animations", "Motion", "الحركة")}
        </button>
      </nav>
      {["development", "kits", "academy"].includes(key) ? (
        <form
          className={s.finder}
          onSubmit={(e) => {
            e.preventDefault();
            explore(query);
          }}
        >
          <strong>
            <Target />
            {L(
              l,
              "Trouver mon point de départ",
              "Find my starting point",
              "اختيار نقطة البداية",
            )}
          </strong>
          <label>
            {L(l, "Mon objectif", "My goal", "هدفي")}
            <input
              name="query"
              value={query}
              maxLength={180}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {key !== "academy" ? (
            <label>
              {L(
                l,
                "Âge à vérifier sur la fiche",
                "Check age on the offer",
                "راجعوا العمر في العرض",
              )}
              <select value={age} onChange={(e) => setAge(e.target.value)}>
                <option value="all">
                  {L(l, "Tous les âges", "All ages", "كل الأعمار")}
                </option>
                {[1, 3, 6, 9].map((v) => (
                  <option key={v} value={String(v)}>
                    {v} {L(l, "ans", "years", "سنوات")}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <button className={s.action} type="submit">
            <Search />
            {L(l, "Rechercher", "Search", "بحث")}
          </button>
        </form>
      ) : null}
      {selections.error ? (
        <p className={s.note} role="alert">
          {selections.error === "limit"
            ? L(
                l,
                "Vous pouvez comparer jusqu’à 4 offres.",
                "Compare up to 4 offers.",
                "يمكن مقارنة 4 عروض كحد أقصى.",
              )
            : L(
                l,
                "La sélection n’a pas été enregistrée. Réessayez sur la carte.",
                "The selection could not be saved. Try again on the card.",
                "لم يتم حفظ الاختيار. أعيدوا المحاولة على البطاقة.",
              )}
        </p>
      ) : null}
      {p.modules.map((m) => (
        <div key={m.id} data-approved-module={m.id}>
          {render(m)}
        </div>
      ))}
      <PromoSlot anchor="after-modules"/>
      {native.resources.some((v) => v.kind !== "plan") ? (
        <Section
          id="sf-native-resources"
          title={L(
            l,
            "Parcours & ressources complémentaires",
            "Additional pathways & resources",
            "مسارات وموارد إضافية",
          )}
        >
          <div className={s.published}>
            {native.resources
              .filter((v) => v.kind !== "plan")
              .map((v) => (
                <article key={v.id} lang={v.sourceLocale}>
                  <h3>{v.title}</h3>
                  <p>{v.body}</p>
                  <p>{v.facts.join(" · ")}</p>
                  <Link className={s.soft} href={v.href}>
                    {L(l, "Découvrir", "Discover", "اكتشاف")}
                    <ArrowRight />
                  </Link>
                </article>
              ))}
          </div>
        </Section>
      ) : null}
      {native.editorial.length ? (
        <Section
          id="sf-published-editorial"
          title={L(
            l,
            "Informations publiées pour cet univers",
            "Published information for this world",
            "معلومات منشورة لهذا العالم",
          )}
        >
          <div className={s.published}>
            {native.editorial.map((v) => (
              <article key={v.id}>
                <h3>{v.title}</h3>
                {v.media ? <img src={v.media} alt="" loading="lazy" /> : null}
                <p>{v.body}</p>
                {v.href ? (
                  <Link href={v.href}>
                    {v.label || L(l, "Découvrir", "Discover", "اكتشاف")}
                    <ArrowRight />
                  </Link>
                ) : null}
              </article>
            ))}
          </div>
        </Section>
      ) : null}
    </div>
  );
}
// Keep the shared native card/controller pair for the non-moving catalogue, too.
import { OfferCard as OfferRailSingle } from "../storefront-immersive/ExperienceUI";
