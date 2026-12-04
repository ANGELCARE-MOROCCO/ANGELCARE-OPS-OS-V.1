"use client";
import { useState, type ReactNode } from "react";
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Copy,
  Headphones,
  House,
  Info,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { AdaptiveExperienceData } from "../../category-native-experience/types";
import type { ServiceView } from "../../service-commerce-experience/model";
import { formatPrice, readable } from "../../service-commerce-experience/model";
import {
  announcedFormats,
  briefGroups,
  cleanText,
  heroFacts,
  inclusionRows,
  policyGroups,
  practicalQuestions,
} from "../../service-commerce-experience/approved-detail/projection";
import { localCopy } from "../../atomic-merchandising/model";
import { optionText } from "../../atomic-dossier/contract";
import {
  FieldControl,
  useExperienceConfigurator,
} from "../../category-native-experience/components/ExperienceConfigurator";
import { customerSectionLabel } from "../configuration-fields";
import { LiveExperienceSlot } from "../../live-experience-command/components/LiveExperienceSlot";
import {
  L,
  availabilityText,
  cancellationWindows,
  checkedAmount,
  requestMedia,
  serviceHeadline,
} from "./model";
import s from "./service-configurator.module.css";

export function ServiceConfiguratorBody({
  data,
  view: v,
}: {
  data: AdaptiveExperienceData;
  view: ServiceView;
}) {
  const c = useExperienceConfigurator(data, true),
    l = v.locale,
    base = `/angelcare-marketplace/${l}`;
  const {
    configuration: config,
    identity,
    session,
    outcome,
    busy,
    verified,
  } = c;
  const media = requestMedia(v),
    price = formatPrice(v),
    formats = announcedFormats(v);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const draftChanged = Boolean(
    c.verifiedSignature && c.verifiedSignature !== c.configurationSignature,
  );
  const status = outcome
    ? L(l, "Demande reçue", "Request received", "تم استلام الطلب")
    : verified
      ? L(
          l,
          "Choix revérifiés",
          "Choices rechecked",
          "أُعيد التحقق من الاختيارات",
        )
      : L(l, "À vérifier", "To check", "للتحقق");
  const amount = checkedAmount(session, verified, l),
    availability = availabilityText(draftChanged ? null : session, verified, l);
  const policies = policyGroups(v),
    facts = heroFacts(v),
    included = inclusionRows(v).filter(
      (row, _, rows) =>
        !rows.some((f) => /^inclusions(?:-|$)/.test(f.key)) ||
        /^inclusions(?:-|$)/.test(row.key),
    ),
    brief = briefGroups(v),
    faq = practicalQuestions(v);
  const editorial = v.editorial.enabled
    ? v.editorial.stories.find(
        (story) => story.role === "guidance" && !story.hidden,
      )
    : null;
  const durationGroup = data.variantGroups.find((g) =>
    ["duration", "duration_hours", "duration_option", "format"].includes(
      g.group_key,
    ),
  );
  const value = (key: string) =>
    typeof config[key] === "string" || typeof config[key] === "number"
      ? String(config[key])
      : "";
  const change = (key: string, value: unknown) =>
    c.setConfiguration((current) => ({ ...current, [key]: value }));
  const pending = L(l, "À préciser", "To specify", "للتحديد"),
    notChecked = L(l, "Non vérifié", "Not checked", "لم يُتحقق منه");
  const selected = [
    {
      key: "requestedDate",
      label: L(l, "Date", "Date", "التاريخ"),
      icon: CalendarDays,
      value: value("requestedDate"),
    },
    {
      key: "requestedTime",
      label: L(l, "Heure", "Time", "الوقت"),
      icon: Clock3,
      value: value("requestedTime"),
    },
    {
      key: "city",
      label: L(l, "Ville / lieu", "City / location", "المدينة / الموقع"),
      icon: MapPin,
      value: value("city"),
    },
    ...(!durationGroup
      ? [
          {
            key: "duration",
            label: L(
              l,
              "Durée souhaitée",
              "Preferred duration",
              "المدة المطلوبة",
            ),
            icon: Clock3,
            value: value("duration"),
          },
        ]
      : []),
    {
      key: "childrenCount",
      label: L(l, "Enfants", "Children", "الأطفال"),
      icon: Users,
      value: value("childrenCount"),
    },
    ...data.variantGroups.map((g) => ({
      key: g.group_key,
      label: l === "ar" ? g.label_ar : l === "en" ? g.label_en : g.label_fr,
      icon: SlidersHorizontal,
      value: readable(config[g.group_key], l),
    })),
    ...c.fields
      .map((f) => ({
        key: f.field_key,
        label: l === "ar" ? f.label_ar : l === "en" ? f.label_en : f.label_fr,
        icon: CheckCircle2,
        value:
          config[f.field_key] === false ? "" : readable(config[f.field_key], l),
      }))
      .filter((row) => row.value),
  ];
  function heading(icon: ReactNode, title: string) {
    return (
      <h2 className={s.sectionTitle}>
        {icon}
        {title}
      </h2>
    );
  }
  async function copyReference() {
    if (!outcome) return;
    try {
      await navigator.clipboard.writeText(outcome.outcome.public_reference);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  }
  return (
    <main
      className={s.root}
      dir={l === "ar" ? "rtl" : "ltr"}
      data-ac-commerce="service-configurator"
      aria-busy={busy}
    >
      {media ? (
        <link rel="preload" as="image" href={media.url} fetchPriority="high" />
      ) : null}
      <nav
        className={s.breadcrumb}
        aria-label={L(l, "Fil d’Ariane", "Breadcrumb", "مسار التنقل")}
      >
        <div>
          <Link href={`${base}/home`}>Marketplace</Link>
          <span>/</span>
          <Link href={`${base}/${v.categoryKey || "home-services"}`}>
            {data.item.category_title ||
              L(l, "Services", "Services", "الخدمات")}
          </Link>
          <span>/</span>
          <span>
            {L(l, "Préparer ma demande", "Prepare my request", "إعداد طلبي")}
          </span>
        </div>
        <Link href={`${base}/marketplace/item/${v.slug}`}>
          <ArrowLeft size={13} />
          {L(
            l,
            "Revenir à la prestation",
            "Back to the service",
            "العودة إلى الخدمة",
          )}
        </Link>
      </nav>
      <section
        className={s.selection}
        aria-label={L(
          l,
          "L’offre sélectionnée",
          "Selected offer",
          "العرض المحدد",
        )}
      >
        {media ? (
          <img
            className={s.thumbnail}
            src={media.url}
            alt={media.alt}
            width={144}
            height={88}
            fetchPriority="high"
          />
        ) : (
          <House size={32} />
        )}
        <div className={s.selectionIdentity}>
          <span className={s.eyebrow}>
            <House size={13} />
            {data.item.category_title ||
              L(l, "Votre service", "Your service", "خدمتكم")}
          </span>
          <h2>{v.name}</h2>
          {v.lead ? <p className={s.lead}>{cleanText(v.lead, l)}</p> : null}
          {v.reference ? (
            <small>
              {L(l, "Référence de l’offre", "Offer reference", "مرجع العرض")} :{" "}
              <b>{v.reference}</b>
            </small>
          ) : null}
        </div>
        <div className={s.publishedPrice}>
          <strong>{price}</strong>
          <small>
            {L(
              l,
              "Tarif publié · montant de la demande à revérifier",
              "Published price · request amount to recheck",
              "السعر المعلن · مبلغ الطلب قيد إعادة التحقق",
            )}
          </small>
          <LiveExperienceSlot name="price_panel" itemId={v.id} />
        </div>
      </section>
      <header className={s.intro}>
        <div>
          <h1>{serviceHeadline(v)}</h1>
          <p>
            {L(
              l,
              "Précisez vos préférences, faites vérifier les modalités, puis transmettez votre demande.",
              "Set your preferences, check the arrangements, then submit your request.",
              "حدّدوا تفضيلاتكم وتحققوا من التفاصيل، ثم أرسلوا طلبكم.",
            )}
          </p>
        </div>
        <span className={s.status} data-ready={verified || Boolean(outcome)}>
          <Clock3 size={13} />
          {status}
        </span>
      </header>
      <ol
        className={s.stages}
        aria-label={L(
          l,
          "Progression de votre demande",
          "Request progress",
          "مراحل الطلب",
        )}
      >
        {[
          L(l, "Configuration", "Configuration", "الإعداد"),
          L(l, "Prix & disponibilité", "Price & availability", "السعر والتوفر"),
          L(l, "Confirmation", "Confirmation", "التأكيد"),
        ].map((text, index) => (
          <li
            key={text}
            data-active={index === (outcome ? 2 : verified ? 1 : 0)}
            aria-current={
              index === (outcome ? 2 : verified ? 1 : 0) ? "step" : undefined
            }
          >
            <b>0{index + 1}</b>
            {text}
            {index < 2 ? <ArrowRight size={14} /> : <CheckCircle2 size={14} />}
          </li>
        ))}
      </ol>
      <LiveExperienceSlot name="configurator" itemId={v.id} />
      {outcome ? (
        <section className={s.receipt} role="status" data-request-receipt>
          <CheckCircle2 size={28} />
          <div>
            <h2>
              {L(
                l,
                "Votre demande a bien été reçue.",
                "Your request has been received.",
                "تم استلام طلبكم بنجاح.",
              )}
            </h2>
            <p>
              {L(
                l,
                "Référence de votre demande",
                "Your request reference",
                "مرجع طلبكم",
              )}{" "}
              : <strong dir="ltr">{outcome.outcome.public_reference}</strong>
            </p>
            <p>
              {L(
                l,
                "L’équipe doit encore valider le contexte et les modalités opérationnelles. Ce reçu ne confirme ni une prestation réalisée ni un paiement.",
                "The team still needs to validate the context and operational arrangements. This receipt does not confirm service delivery or payment.",
                "لا يزال الفريق بحاجة إلى التحقق من السياق والترتيبات التشغيلية. هذا الإيصال لا يؤكد تنفيذ الخدمة أو الدفع.",
              )}
            </p>
            <div className={s.receiptActions}>
              <button type="button" onClick={() => void copyReference()}>
                <Copy size={13} />
                {copyState === "copied"
                  ? L(
                      l,
                      "Référence copiée",
                      "Reference copied",
                      "تم نسخ المرجع",
                    )
                  : L(l, "Copier la référence", "Copy reference", "نسخ المرجع")}
              </button>
              <Link href={`${base}/account`}>
                {L(
                  l,
                  "Mon espace ANGELCARE",
                  "My ANGELCARE account",
                  "حسابي في ANGELCARE",
                )}
                <ArrowRight size={13} />
              </Link>
              <Link href={`${base}/account/support`}>
                {L(
                  l,
                  "Contacter AngelCare",
                  "Contact AngelCare",
                  "التواصل مع AngelCare",
                )}
              </Link>
            </div>
            {copyState === "error" ? (
              <small role="alert">
                {L(
                  l,
                  "Sélectionnez la référence ci-dessus pour la copier.",
                  "Select the reference above to copy it.",
                  "حدّدوا المرجع أعلاه لنسخه.",
                )}
              </small>
            ) : null}
          </div>
        </section>
      ) : null}
      <div className={s.workspace}>
        <div className={s.main}>
          <section id="service-preferences">
            {heading(
              <CalendarDays size={18} />,
              L(
                l,
                "01 · Vos préférences de prestation",
                "01 · Your service preferences",
                "01 · تفضيلات الخدمة",
              ),
            )}
            <fieldset
              className={s.panel}
              disabled={busy || Boolean(outcome)}
              aria-label={L(
                l,
                "Vos préférences de prestation",
                "Your service preferences",
                "تفضيلات الخدمة",
              )}
            >
              <div className={s.fieldGrid}>
                <label className={s.field}>
                  <span>
                    {L(
                      l,
                      "Date souhaitée",
                      "Preferred date",
                      "التاريخ المطلوب",
                    )}
                  </span>
                  <div>
                    <CalendarDays size={14} />
                    <input
                      data-intent="requestedDate"
                      type="date"
                      value={value("requestedDate")}
                      onChange={(e) => change("requestedDate", e.target.value)}
                    />
                  </div>
                </label>
                <label className={s.field}>
                  <span>
                    {L(l, "Heure souhaitée", "Preferred time", "الوقت المطلوب")}
                  </span>
                  <div>
                    <Clock3 size={14} />
                    <input
                      data-intent="requestedTime"
                      type="time"
                      value={value("requestedTime")}
                      onChange={(e) => change("requestedTime", e.target.value)}
                    />
                  </div>
                </label>
                <label className={`${s.field} ${s.full}`}>
                  <span>
                    {L(
                      l,
                      "Ville / lieu de la prestation",
                      "Service city / location",
                      "مدينة / موقع الخدمة",
                    )}
                  </span>
                  <div>
                    <MapPin size={14} />
                    <input
                      data-intent="city"
                      maxLength={100}
                      autoComplete="address-level2"
                      value={value("city")}
                      placeholder={L(
                        l,
                        "Indiquez votre ville",
                        "Enter your city",
                        "أدخلوا مدينتكم",
                      )}
                      onChange={(e) => change("city", e.target.value)}
                    />
                  </div>
                </label>
                {!durationGroup ? (
                  <div className={s.field}>
                    <span>
                      {L(
                        l,
                        "Durée souhaitée",
                        "Preferred duration",
                        "المدة المطلوبة",
                      )}
                    </span>
                    {formats.length ? (
                      <div className={s.choices}>
                        {formats.map((format) => (
                          <button
                            type="button"
                            key={format}
                            aria-pressed={
                              value("duration").replace(/\s/g, "") ===
                              format.replace(/\s/g, "")
                            }
                            onClick={() =>
                              change(
                                "duration",
                                value("duration").replace(/\s/g, "") ===
                                  format.replace(/\s/g, "")
                                  ? ""
                                  : format,
                              )
                            }
                          >
                            {format}
                            {value("duration").replace(/\s/g, "") ===
                            format.replace(/\s/g, "") ? (
                              <Check size={12} />
                            ) : null}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div>
                        <Clock3 size={14} />
                        <input
                          data-intent="duration"
                          maxLength={100}
                          value={value("duration")}
                          placeholder={L(
                            l,
                            "Votre préférence",
                            "Your preference",
                            "تفضيلكم",
                          )}
                          onChange={(e) => change("duration", e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                ) : null}
                <label className={s.field}>
                  <span>
                    {L(
                      l,
                      "Nombre d’enfants souhaité",
                      "Requested number of children",
                      "عدد الأطفال المطلوب",
                    )}
                  </span>
                  <div className={s.counter}>
                    <button
                      type="button"
                      aria-label={L(
                        l,
                        "Moins d’enfants",
                        "Fewer children",
                        "أطفال أقل",
                      )}
                      disabled={
                        !value("childrenCount") ||
                        Number(value("childrenCount")) <= 1
                      }
                      onClick={() =>
                        change(
                          "childrenCount",
                          Number(value("childrenCount")) - 1,
                        )
                      }
                    >
                      <Minus size={13} />
                    </button>
                    <input
                      data-intent="childrenCount"
                      type="number"
                      min={1}
                      max={99}
                      step={1}
                      value={value("childrenCount")}
                      placeholder="—"
                      onChange={(e) =>
                        change(
                          "childrenCount",
                          e.target.value === "" ? "" : Number(e.target.value),
                        )
                      }
                    />
                    <button
                      type="button"
                      disabled={Number(value("childrenCount")) >= 99}
                      aria-label={L(
                        l,
                        "Plus d’enfants",
                        "More children",
                        "أطفال أكثر",
                      )}
                      onClick={() =>
                        change(
                          "childrenCount",
                          Math.min(99, Number(value("childrenCount") || 0) + 1),
                        )
                      }
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                </label>
              </div>
              {formats.length ? (
                <small className={s.note}>
                  <Info size={12} />
                  {L(
                    l,
                    "Formats annoncés pour cette offre ; disponibilité et tarif à vérifier.",
                    "Formats announced for this offer; availability and price need checking.",
                    "صيغ معلنة لهذا العرض؛ يلزم التحقق من السعر والتوفر.",
                  )}
                </small>
              ) : null}
              <small className={s.note}>
                <Info size={12} />
                {L(
                  l,
                  "Le nombre d’enfants exprime votre besoin et ne confirme pas une capacité d’accueil.",
                  "The child count expresses your needs and does not confirm service capacity.",
                  "عدد الأطفال يعبّر عن احتياجكم ولا يؤكد القدرة الاستيعابية.",
                )}
              </small>
              {data.variantGroups.length ? (
                <div className={s.nativeGroups}>
                  {data.variantGroups.map((g) => (
                    <fieldset className={s.nativeGroup} key={g.group_key}>
                      <legend>
                        {l === "ar"
                          ? g.label_ar
                          : l === "en"
                            ? g.label_en
                            : g.label_fr}
                        {g.required ? " *" : ""}
                      </legend>
                      <div className={s.choices}>
                        {g.values.map((option) => (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={config[g.group_key] === option}
                            onClick={() => change(g.group_key, option)}
                          >
                            {optionText(option, l)}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              ) : null}
              {Object.entries(c.groups).map(([group, fields]) => (
                <div className={s.nativeGroup} key={group}>
                  <h3>{customerSectionLabel(group, l)}</h3>
                  <div className={s.nativeFields}>
                    {fields.map((field) => (
                      <FieldControl
                        key={field.field_key}
                        field={field}
                        value={config[field.field_key]}
                        locale={l}
                        error={c.errors[field.field_key]}
                        onChange={(next) => change(field.field_key, next)}
                      />
                    ))}
                  </div>
                </div>
              ))}
              {Object.keys(c.errors).length ? (
                <div className={s.error} role="alert">
                  {Object.entries(c.errors).map(([key, error]) => (
                    <p key={key}>
                      {data.schema.fields.find((f) => f.field_key === key)?.[
                        l === "ar"
                          ? "label_ar"
                          : l === "en"
                            ? "label_en"
                            : "label_fr"
                      ] ||
                        L(l, "Configuration", "Configuration", "الإعداد")}{" "}
                      : {String(error)}
                    </p>
                  ))}
                </div>
              ) : null}
              <p className={s.notice}>
                <Clock3 size={13} />
                {L(
                  l,
                  "Vos préférences ne constituent pas encore un créneau confirmé.",
                  "Your preferences do not yet constitute a confirmed time slot.",
                  "تفضيلاتكم لا تشكّل موعداً مؤكداً بعد.",
                )}
              </p>
            </fieldset>
          </section>
          <section>
            {heading(
              <UserRound size={18} />,
              L(
                l,
                "02 · Vos coordonnées",
                "02 · Your contact details",
                "02 · بيانات التواصل",
              ),
            )}
            <fieldset
              className={`${s.panel} ${s.fieldGrid}`}
              disabled={busy || Boolean(outcome)}
              aria-label={L(
                l,
                "Vos coordonnées",
                "Your contact details",
                "بيانات التواصل",
              )}
            >
              <label className={`${s.field} ${s.full}`}>
                <span>
                  {L(l, "Nom complet", "Full name", "الاسم الكامل")} <b>*</b>
                </span>
                <div>
                  <UserRound size={14} />
                  <input
                    data-contact="contactName"
                    value={identity.contactName}
                    autoComplete="name"
                    aria-required="true"
                    placeholder={L(
                      l,
                      "Votre nom complet",
                      "Your full name",
                      "اسمكم الكامل",
                    )}
                    onChange={(e) =>
                      c.setIdentity((i) => ({
                        ...i,
                        contactName: e.target.value,
                      }))
                    }
                  />
                </div>
              </label>
              <label className={s.field}>
                <span>{L(l, "E-mail", "Email", "البريد الإلكتروني")}</span>
                <input
                  data-contact="email"
                  type="email"
                  value={identity.email}
                  autoComplete="email"
                  placeholder={L(
                    l,
                    "Votre e-mail",
                    "Your email",
                    "بريدكم الإلكتروني",
                  )}
                  onChange={(e) =>
                    c.setIdentity((i) => ({ ...i, email: e.target.value }))
                  }
                />
              </label>
              <label className={s.field}>
                <span>{L(l, "Téléphone", "Phone", "الهاتف")}</span>
                <input
                  data-contact="phone"
                  type="tel"
                  value={identity.phone}
                  autoComplete="tel"
                  onChange={(e) =>
                    c.setIdentity((i) => ({ ...i, phone: e.target.value }))
                  }
                />
              </label>
              <div className={s.full}>
                <small className={s.note}>
                  <Info size={12} />
                  {L(
                    l,
                    "Un e-mail OU un téléphone valide est requis.",
                    "A valid email OR phone is required.",
                    "يلزم بريد إلكتروني أو رقم هاتف صالح.",
                  )}
                </small>
                <small className={s.note}>
                  <UserRound size={12} />
                  {L(
                    l,
                    "Vous pouvez préparer une demande sans créer de compte.",
                    "You can prepare a request without creating an account.",
                    "يمكنكم إعداد طلب دون إنشاء حساب.",
                  )}
                </small>
              </div>
            </fieldset>
          </section>
          <section>
            {heading(
              <ShieldCheck size={18} />,
              L(
                l,
                "03 · Vérification avant envoi",
                "03 · Checks before submission",
                "03 · التحقق قبل الإرسال",
              ),
            )}
            <div className={s.panel}>
              <table className={s.checkTable}>
                <thead>
                  <tr>
                    <th>
                      {L(l, "Point à vérifier", "Check", "ما يجب التحقق منه")}
                    </th>
                    <th>{L(l, "État", "Status", "الحالة")}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>
                      <SlidersHorizontal size={16} />
                      <div>
                        {L(l, "Configuration", "Configuration", "الإعداد")}
                        <small>
                          {L(
                            l,
                            "Date, heure, ville, durée et préférences",
                            "Date, time, city, duration and preferences",
                            "التاريخ والوقت والمدينة والمدة والتفضيلات",
                          )}
                        </small>
                      </div>
                    </th>
                    <td>
                      <span className={s.badge} data-ready={verified}>
                        {verified
                          ? L(l, "Revérifiée", "Rechecked", "أُعيد التحقق")
                          : L(l, "À vérifier", "To check", "للتحقق")}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th>
                      <Users size={16} />
                      <div>
                        {L(
                          l,
                          "Coordonnées",
                          "Contact details",
                          "بيانات التواصل",
                        )}
                        <small>
                          {L(
                            l,
                            "Nom et moyen de contact (e-mail ou téléphone)",
                            "Name and contact method (email or phone)",
                            "الاسم ووسيلة التواصل (بريد أو هاتف)",
                          )}
                        </small>
                      </div>
                    </th>
                    <td>
                      <span className={s.badge} data-ready={c.identityReady}>
                        {c.identityReady
                          ? L(l, "Renseignées", "Provided", "مكتملة")
                          : L(l, "À compléter", "To complete", "للاستكمال")}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th>
                      <Wallet size={16} />
                      <div>
                        {L(
                          l,
                          "Montant de la demande",
                          "Request amount",
                          "مبلغ الطلب",
                        )}
                        <small>
                          {L(
                            l,
                            "Le tarif de départ n’est pas un total final",
                            "The starting price is not a final total",
                            "السعر الابتدائي ليس المبلغ النهائي",
                          )}
                        </small>
                      </div>
                    </th>
                    <td>
                      <span
                        className={s.badge}
                        data-ready={verified && amount !== "—"}
                      >
                        {verified
                          ? amount !== "—"
                            ? amount
                            : L(l, "À confirmer", "To confirm", "للتأكيد")
                          : notChecked}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th>
                      <CalendarDays size={16} />
                      <div>
                        {L(l, "Disponibilité", "Availability", "التوفر")}
                        <small>
                          {L(
                            l,
                            "Selon la capacité et la validation opérationnelle",
                            "Subject to capacity and operational review",
                            "حسب القدرة والتحقق التشغيلي",
                          )}
                        </small>
                      </div>
                    </th>
                    <td>
                      <span className={s.badge} data-ready={verified}>
                        {availability}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
              <small className={s.note}>
                <Info size={12} />
                {L(
                  l,
                  "Toute modification des choix ou coordonnées nécessite une nouvelle vérification.",
                  "Changing choices or contact details requires another check.",
                  "كل تعديل للاختيارات أو بيانات التواصل يتطلب تحققاً جديداً.",
                )}
              </small>
            </div>
          </section>
        </div>
        <aside
          className={s.aside}
          aria-label={L(
            l,
            "Récapitulatif et confirmation",
            "Summary and confirmation",
            "الملخص والتأكيد",
          )}
        >
          <section className={s.panel}>
            {heading(
              <ListChecks size={18} />,
              L(
                l,
                "Votre demande en direct",
                "Your live request",
                "طلبكم مباشرة",
              ),
            )}
            <div className={s.summaryIdentity}>
              {media ? (
                <img src={media.url} alt="" width={100} height={64} />
              ) : null}
              <div>
                <h3>{v.name}</h3>
                {v.reference ? (
                  <small>
                    {L(l, "Réf. offre", "Offer ref.", "مرجع العرض")} :{" "}
                    {v.reference}
                  </small>
                ) : null}
              </div>
            </div>
            <dl className={s.summary}>
              {selected.map(({ key, label, value, icon: Icon }) => (
                <div key={key}>
                  <dt>
                    <Icon size={13} />
                    {label}
                  </dt>
                  <dd>{value || pending}</dd>
                </div>
              ))}
            </dl>
            {!outcome ? (
              <a
                className={s.edit}
                href="#service-preferences"
                onClick={(e) => {
                  e.preventDefault();
                  document
                    .querySelector<HTMLInputElement>(
                      '[data-intent="requestedDate"]',
                    )
                    ?.focus();
                }}
              >
                {L(
                  l,
                  "Modifier mes choix",
                  "Edit my choices",
                  "تعديل اختياراتي",
                )}
                <ArrowRight size={12} />
              </a>
            ) : null}
            <div className={s.priceRow}>
              <span>
                <Wallet size={15} />
                {L(l, "Tarif publié", "Published price", "السعر المعلن")}
              </span>
              <strong>{price}</strong>
            </div>
            <div className={s.priceRow}>
              <span>
                <Tag size={15} />
                {L(
                  l,
                  "Montant après vérification",
                  "Amount after checking",
                  "المبلغ بعد التحقق",
                )}
              </span>
              <strong data-checked-amount>{amount}</strong>
            </div>
            <p className={s.notice}>
              <Info size={13} />
              {L(
                l,
                "Le prix de départ n’est pas le montant final de votre demande.",
                "The starting price is not your final request amount.",
                "السعر الابتدائي ليس المبلغ النهائي لطلبكم.",
              )}
            </p>
          </section>
          <section className={s.panel}>
            {heading(
              <ClipboardList size={18} />,
              L(l, "Vos accords", "Your agreements", "موافقاتكم"),
            )}
            <div className={s.consents}>
              <label>
                <input
                  type="checkbox"
                  data-consent="terms"
                  checked={c.termsAccepted}
                  disabled={busy || Boolean(outcome)}
                  onChange={(e) => c.setTermsAccepted(e.target.checked)}
                />
                <span>
                  {L(
                    l,
                    "J’accepte les conditions Marketplace applicables à cette demande.",
                    "I accept the Marketplace terms applicable to this request.",
                    "أوافق على شروط السوق المطبقة على هذا الطلب.",
                  )}{" "}
                  <Link href={`${base}/legal/terms`}>
                    {L(
                      l,
                      "Lire les conditions",
                      "Read the terms",
                      "قراءة الشروط",
                    )}{" "}
                    ↗
                  </Link>
                </span>
              </label>
              <label>
                <input
                  type="checkbox"
                  data-consent="privacy"
                  checked={c.privacyAccepted}
                  disabled={busy || Boolean(outcome)}
                  onChange={(e) => c.setPrivacyAccepted(e.target.checked)}
                />
                <span>
                  {L(
                    l,
                    "J’ai lu l’information relative à la confidentialité.",
                    "I have read the privacy notice.",
                    "اطلعت على إشعار الخصوصية.",
                  )}{" "}
                  <Link href={`${base}/legal/privacy`}>
                    {L(l, "Confidentialité", "Privacy", "الخصوصية")} ↗
                  </Link>
                </span>
              </label>
              {c.needsNonMedical ? (
                <label>
                  <input
                    type="checkbox"
                    data-consent="nonMedical"
                    checked={c.nonMedicalAccepted}
                    disabled={busy || Boolean(outcome)}
                    onChange={(e) => c.setNonMedicalAccepted(e.target.checked)}
                  />
                  <span>
                    {L(
                      l,
                      "Je comprends que cette offre est strictement non médicale.",
                      "I understand that this offer is strictly non-medical.",
                      "أفهم أن هذا العرض غير طبي تماماً.",
                    )}
                  </span>
                </label>
              ) : null}
            </div>
            <div className={s.buttons}>
              <button
                type="button"
                className={s.verify}
                onClick={() => void c.saveAndRevalidate()}
                disabled={busy || Boolean(outcome)}
                data-action="revalidate"
              >
                {busy ? (
                  <LoaderCircle className={s.spin} size={14} />
                ) : (
                  <RotateCcw size={14} />
                )}{" "}
                {L(
                  l,
                  "Revérifier prix et disponibilité",
                  "Recheck price and availability",
                  "إعادة التحقق من السعر والتوفر",
                )}
              </button>
              <button
                type="button"
                className={s.confirm}
                onClick={() => void c.commit()}
                disabled={!c.canCommit}
                data-action="commit"
              >
                <LockKeyhole size={13} />
                {L(
                  l,
                  "Confirmer cette configuration",
                  "Confirm this configuration",
                  "تأكيد هذا الإعداد",
                )}
                <ArrowRight size={14} />
              </button>
            </div>
            {c.message ? (
              <p
                className={c.state === "error" ? s.error : s.feedback}
                role={c.state === "error" ? "alert" : "status"}
              >
                {c.state === "error" ? (
                  <Info size={14} />
                ) : (
                  <CheckCircle2 size={14} />
                )}{" "}
                {c.message}
              </p>
            ) : null}
            {draftChanged ? (
              <p className={s.notice} role="status">
                {L(
                  l,
                  "Vos choix ont changé. Revérifiez-les avant de confirmer.",
                  "Your choices changed. Recheck them before confirming.",
                  "تغيّرت اختياراتكم. أعيدوا التحقق قبل التأكيد.",
                )}
              </p>
            ) : null}
            {!outcome && !verified && c.verifiedSignature && !draftChanged ? (
              <p className={s.notice} role="status">
                {L(
                  l,
                  "La vérification a expiré. Vérifiez à nouveau vos choix.",
                  "The check expired. Recheck your choices.",
                  "انتهت صلاحية التحقق. أعيدوا التحقق من اختياراتكم.",
                )}
              </p>
            ) : null}
            {!outcome ? (
              <small className={s.note}>
                <Info size={12} />
                {L(
                  l,
                  "Complétez vos coordonnées, vérifiez les modalités et acceptez les accords pour confirmer.",
                  "Provide your contact details, check the arrangements and accept the agreements to confirm.",
                  "أكملوا بيانات التواصل وتحققوا من التفاصيل واقبلوا الاتفاقات للتأكيد.",
                )}
              </small>
            ) : null}
            <Link className={s.help} href={`${base}/account/support`}>
              <Headphones size={24} />
              <span>
                <b>
                  {L(
                    l,
                    "Une question sur votre demande ?",
                    "A question about your request?",
                    "سؤال حول طلبكم؟",
                  )}
                </b>
                <u>
                  {L(
                    l,
                    "Contacter AngelCare",
                    "Contact AngelCare",
                    "التواصل مع AngelCare",
                  )}{" "}
                  →
                </u>
              </span>
            </Link>
          </section>
        </aside>
      </div>
      {editorial ? (
        <section className={s.editorial}>
          {editorial.image ? (
            <img
              src={editorial.image}
              alt=""
              loading="lazy"
              width={240}
              height={84}
              style={{ objectPosition: editorial.focus }}
            />
          ) : null}
          <div>
            <h2>{localCopy(editorial.heading, l)}</h2>
            <p>{localCopy(editorial.body, l)}</p>
          </div>
          <small>
            {L(l, "Visuel éditorial", "Editorial visual", "صورة تحريرية")}
          </small>
        </section>
      ) : null}
      {brief.length ? (
        <section>
          {heading(
            <ClipboardList size={18} />,
            L(
              l,
              "Avant l’intervention : les informations utiles à préparer.",
              "Before the service: useful information to prepare.",
              "قبل الخدمة: معلومات مفيدة للتحضير.",
            ),
          )}
          <div className={s.panel}>
            <div className={s.brief}>
              {brief.map((group, i) => {
                const Icon = [House, Users, ShieldCheck][i % 3];
                return (
                  <article key={group.title}>
                    <Icon size={21} />
                    <div>
                      <h3>{group.title}</h3>
                      <ul>
                        {group.items.map((item) => (
                          <li key={item}>
                            <Check size={12} />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}
            </div>
            <p className={s.notice}>
              <Info size={12} />
              {L(
                l,
                "Ces informations seront précisées lors de la préparation de la mission.",
                "These details will be clarified while preparing the service.",
                "ستُوضّح هذه المعلومات أثناء التحضير للخدمة.",
              )}
            </p>
          </div>
        </section>
      ) : null}
      {facts.length || included.length ? (
        <div className={s.twoColumns}>
          {facts.length ? (
            <section>
              {heading(
                <ListChecks size={18} />,
                L(
                  l,
                  "Le cadre de votre demande, en clair.",
                  "Your request framework, clearly.",
                  "إطار طلبكم بوضوح.",
                ),
              )}
              <dl className={`${s.panel} ${s.facts}`}>
                {facts.map((f) => (
                  <div key={f.key}>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
          {included.length ? (
            <section>
              {heading(
                <CheckCircle2 size={18} />,
                L(
                  l,
                  "Ce que l’offre prévoit",
                  "What the offer includes",
                  "ما يشمله العرض",
                ),
              )}
              <ul className={`${s.panel} ${s.included}`}>
                {included.map((f) => (
                  <li key={f.key}>
                    <Check size={12} />
                    <span>
                      {f.label}
                      {f.value ? " · " + f.value : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
      {policies.cancellation.length ||
      policies.exclusions.length ||
      policies.scope.length ? (
        <section>
          {heading(
            <CalendarDays size={18} />,
            L(
              l,
              "Conditions, annulation et modification",
              "Terms, cancellation and changes",
              "الشروط والإلغاء والتعديل",
            ),
          )}
          <div className={s.panel}>
            {cancellationWindows(v).length ? (
              <div className={s.cancellationRibbon}>
                {cancellationWindows(v).map((window) => (
                  <span key={window.key} data-window={window.key}>
                    {window.key === "free" ? (
                      <Check size={13} />
                    ) : (
                      <Clock3 size={13} />
                    )}{" "}
                    {window.label}
                  </span>
                ))}
              </div>
            ) : null}
            {policies.cancellation.map((f) => (
              <p className={s.policy} key={f.key}>
                <Clock3 size={15} />
                <span>
                  <b>{f.label} · </b>
                  {f.value}
                </span>
              </p>
            ))}
            {policies.exclusions.map((f) => (
              <p className={s.policy} key={f.key}>
                <Tag size={15} />
                <span>
                  <b>{f.label} · </b>
                  {f.value}
                </span>
              </p>
            ))}
            {policies.scope.map((f) => (
              <p className={s.policy} key={f.key}>
                <ShieldCheck size={15} />
                <span>
                  <b>{f.label} · </b>
                  {f.value}
                </span>
              </p>
            ))}
          </div>
        </section>
      ) : null}
      {faq.length ? (
        <section>
          {heading(
            <Info size={18} />,
            L(
              l,
              "Questions pratiques avant de transmettre",
              "Practical questions before submitting",
              "أسئلة عملية قبل الإرسال",
            ),
          )}
          <div className={`${s.panel} ${s.faq}`}>
            {faq.map((f) => (
              <details key={f.key}>
                <summary>
                  {f.label}
                  <Plus size={13} />
                </summary>
                <p>{f.value}</p>
              </details>
            ))}
          </div>
        </section>
      ) : null}
      <div className={s.journeyFoot}>
        <span>
          <SlidersHorizontal size={16} />
          {L(l, "Vos choix", "Your choices", "اختياراتكم")}
        </span>
        <ArrowRight size={13} />
        <span>
          <ShieldCheck size={16} />
          {L(l, "Vérification", "Checking", "التحقق")}
        </span>
        <ArrowRight size={13} />
        <span>
          <ClipboardList size={16} />
          {L(l, "Référence de demande", "Request reference", "مرجع الطلب")}
        </span>
        <small>
          <Info size={12} />
          {L(
            l,
            "Votre référence apparaîtra uniquement après l’enregistrement effectif de votre demande.",
            "Your reference appears only after your request is actually recorded.",
            "يظهر مرجعكم فقط بعد تسجيل طلبكم فعلياً.",
          )}
        </small>
      </div>
    </main>
  );
}
