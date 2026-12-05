"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileText,
  GraduationCap,
  Headphones,
  Info,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { AdaptiveExperienceData } from "../../category-native-experience/types";
import type { AcademyView } from "../../academy-commerce-experience/model";
import {
  cohortOpen,
  formatPrice,
} from "../../academy-commerce-experience/model";
import { optionLabel, t } from "../../academy-commerce-experience/copy";
import {
  L,
  certificationText,
  courseFacts,
  firstImage,
  heroImage,
  groupText,
  materialRows,
  practicalRows,
} from "../../academy-commerce-experience/approved-detail/projection";
import {
  FieldControl,
  useExperienceConfigurator,
} from "../../category-native-experience/components/ExperienceConfigurator";
import {
  checkedAmount,
  availabilityText,
} from "../approved-service-configurator/model";
import { customerSectionLabel } from "../configuration-fields";
import { LiveExperienceSlot } from "../../live-experience-command/components/LiveExperienceSlot";
import { InformationAccordion } from "../../atomic-dossier/CommerceDesign";
import shared from "../../academy-commerce-experience/approved-detail/course-detail.module.css";
import s from "./academy-configurator.module.css";
export function AcademyConfiguratorBody({
  data,
  view: v,
}: {
  data: AdaptiveExperienceData;
  view: AcademyView;
}) {
  const hero = heroImage(v),
    c = useExperienceConfigurator(data),
    l = v.locale,
    base = "/angelcare-marketplace/" + l,
    config = c.configuration,
    cohort = v.cohorts.find((r) => r.id === config.cohortId),
    [copied, setCopied] = useState(false),
    price = formatPrice(v),
    changed = Boolean(
      c.verifiedSignature && c.configurationSignature !== c.verifiedSignature,
    );
  useEffect(() => {
    c.setConfiguration((old) =>
      ["individual", "organization"].includes(String(old.learnerType))
        ? old
        : {
            ...old,
            learnerType:
              v.schemaKey === "institutional-training"
                ? "organization"
                : "individual",
          },
    );
  }, [v.id]);
  const set = (key: string, value: unknown) =>
    c.setConfiguration((old) => ({ ...old, [key]: value }));
  const date = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat(l, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(value))
      : "";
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
      className={`${shared.page} ${s.page}`}
      lang={l}
      dir={l === "ar" ? "rtl" : "ltr"}
      data-ac-academy-configurator="approved-r1"
      aria-busy={c.busy}
    >
      {hero ? <link rel="preload" as="image" href={hero.url} /> : null}
      <nav className={s.breadcrumb}>
        <Link href={`${base}/marketplace/item/${v.slug}`}>
          <ArrowLeft />
          {L(
            l,
            "Retour au programme",
            "Back to the programme",
            "العودة للبرنامج",
          )}
        </Link>
        <Link href={`${base}/account`}>
          {L(l, "Mon ANGELCARE", "My ANGELCARE", "حسابي")}
        </Link>
      </nav>
      <header className={s.hero}>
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
            <GraduationCap />
          )}
        </div>
        <div>
          <small>ANGELCARE · ACADEMY · {v.reference}</small>
          <h1>
            {L(
              l,
              "Préparez votre inscription. Cadrez votre projet.",
              "Prepare your enrolment. Define your project.",
              "جهّزوا تسجيلكم وحددوا مشروعكم.",
            )}
          </h1>
          <h2>{v.name}</h2>
          {v.lead ? <p>{v.lead}</p> : null}
          <div className={s.facts}>
            {courseFacts(v).map((f) => (
              <span key={f.key}>
                <b>{f.label}</b> {f.value}
              </span>
            ))}
          </div>
        </div>
        <aside>
          <small>
            {L(l, "Tarif publié", "Published price", "السعر المعلن")}
          </small>
          <strong>{price}</strong>
          <small>
            {L(
              l,
              "Le tarif final et le planning restent à confirmer.",
              "Final price and schedule remain to be confirmed.",
              "يبقى السعر النهائي والجدول رهن التأكيد.",
            )}
          </small>
          <span className={s.status}>
            {c.outcome
              ? L(l, "Demande reçue", "Request received", "تم استلام الطلب")
              : c.verified
                ? L(l, "Choix revérifiés", "Choices rechecked", "أُعيد التحقق")
                : L(l, "À préparer", "To prepare", "للتحضير")}
          </span>
        </aside>
      </header>
      <ol className={s.steps}>
        {[
          L(l, "Votre projet", "Your project", "مشروعكم"),
          L(l, "Vérification", "Review", "التحقق"),
          L(l, "Demande reçue", "Request received", "استلام الطلب"),
        ].map((label, i) => (
          <li
            key={i}
            aria-current={
              (c.outcome ? 2 : c.verified ? 1 : 0) === i ? "step" : undefined
            }
          >
            <b>{String(i + 1).padStart(2, "0")}</b>
            <span>{label}</span>
          </li>
        ))}
      </ol>
      {c.outcome ? (
        <section className={s.receipt} role="status">
          <CheckCircle2 />
          <div>
            <h2>
              {L(
                l,
                "Votre demande d’inscription a bien été reçue",
                "Your enrolment request has been received",
                "تم استلام طلب تسجيلكم",
              )}
            </h2>
            <p>
              {L(
                l,
                "Cette référence atteste la réception de votre demande. Le planning, les modalités et la confirmation Academy vous seront précisés dans le suivi.",
                "This reference confirms receipt of your request. The Academy team will provide the schedule, arrangements and confirmation through follow-up.",
                "يثبت هذا المرجع استلام طلبكم. سيُوضح الجدول والشروط وتأكيد الأكاديمية أثناء المتابعة.",
              )}
            </p>
            <strong dir="ltr">{c.outcome.outcome.public_reference}</strong>
            <div className={s.actions}>
              <button type="button" onClick={() => void copy()}>
                <Copy />
                {copied
                  ? L(l, "Copié", "Copied", "تم النسخ")
                  : L(l, "Copier la référence", "Copy reference", "نسخ المرجع")}
              </button>
              <Link href={`${base}/account/enrollments`}>
                {L(
                  l,
                  "Suivre mes formations",
                  "Track my training",
                  "متابعة دوراتي",
                )}
                <ArrowRight />
              </Link>
              <Link href={`${base}/account/support`}>
                {L(l, "Assistance", "Support", "الدعم")}
              </Link>
            </div>
          </div>
        </section>
      ) : null}
      <div className={s.layout}>
        <fieldset
          className={s.form}
          disabled={c.busy || Boolean(c.outcome)}
          aria-label={L(
            l,
            "Votre demande d’inscription",
            "Your enrolment request",
            "طلب تسجيلكم",
          )}
        >
          <Panel
            title={L(
              l,
              "Vos coordonnées",
              "Your contact details",
              "بيانات التواصل",
            )}
            icon={<Users />}
          >
            <div className={s.fieldGrid}>
              <label>
                {L(l, "Nom complet", "Full name", "الاسم الكامل")} *
                <input
                  name="contactName"
                  autoComplete="name"
                  minLength={2}
                  maxLength={180}
                  required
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
                {L(l, "E-mail", "Email", "البريد الإلكتروني")}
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
            </div>
            <small>
              {L(
                l,
                "Un e-mail ou un téléphone est nécessaire pour suivre votre demande.",
                "An email or phone number is needed to follow up your request.",
                "يلزم بريد إلكتروني أو هاتف لمتابعة طلبكم.",
              )}
            </small>
          </Panel>
          <Panel
            title={L(
              l,
              "Votre participation & votre établissement",
              "Your participation and establishment",
              "مشاركتكم ومؤسستكم",
            )}
            icon={<GraduationCap />}
          >
            <div className={s.fieldGrid}>
              <label>
                {t(l, "individual")} / {t(l, "team")}
                <select
                  name="learnerType"
                  value={String(
                    config.learnerType ||
                      (v.schemaKey === "institutional-training"
                        ? "organization"
                        : "individual"),
                  )}
                  onChange={(e) => set("learnerType", e.target.value)}
                >
                  <option value="individual">{t(l, "individual")}</option>
                  <option value="organization">{t(l, "team")}</option>
                </select>
              </label>
              <label>
                {t(l, "organisation")}
                <input
                  name="organizationName"
                  autoComplete="organization"
                  maxLength={240}
                  value={String(config.organizationName || "")}
                  onChange={(e) => set("organizationName", e.target.value)}
                />
              </label>
            </div>
            {groupText(v) ? (
              <p className={s.info}>
                <Info />
                {L(
                  l,
                  "Format de groupe publié",
                  "Published group format",
                  "صيغة المجموعة المعلنة",
                )}{" "}
                : {groupText(v)}.{" "}
                {L(
                  l,
                  "Toute adaptation sera cadrée avec Academy.",
                  "Any adaptation will be scoped with Academy.",
                  "تُحدد التعديلات مع الأكاديمية.",
                )}
              </p>
            ) : null}
          </Panel>
          <Panel
            title={L(
              l,
              "Programme, format & session",
              "Programme, format and session",
              "البرنامج والصيغة والدورة",
            )}
            icon={<CalendarDays />}
          >
            {v.choices.map((choice) => (
              <fieldset key={choice.key} className={s.choice}>
                <legend>
                  {choice.label}
                  {choice.required ? " *" : ""}
                </legend>
                {choice.values.map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={config[choice.key] === value}
                    onClick={() => set(choice.key, value)}
                  >
                    {optionLabel(value, l)}
                  </button>
                ))}
              </fieldset>
            ))}
            {v.cohorts.length ? (
              <label>
                {t(l, "sessions")}
                <select
                  name="cohortId"
                  value={String(config.cohortId || "")}
                  onChange={(e) => set("cohortId", e.target.value)}
                >
                  <option value="">{t(l, "planning")}</option>
                  {v.cohorts.map((r) => (
                    <option key={r.id} value={r.id} disabled={!cohortOpen(r)}>
                      {r.name} · {date(r.startsAt)} ·{" "}
                      {t(l, cohortOpen(r) ? "open" : "closed")}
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
            {cohort ? (
              <p>
                {cohort.name} ·{" "}
                {[date(cohort.startsAt), date(cohort.endsAt)]
                  .filter(Boolean)
                  .join(" — ")}
              </p>
            ) : null}
            {typeof config.cohortId === "string" &&
            config.cohortId &&
            !cohort ? (
              <p className={s.info}>
                {L(
                  l,
                  "La session transmise sera vérifiée avant tout enregistrement.",
                  "The selected session will be checked before submission.",
                  "سيتم التحقق من الدورة المختارة قبل التسجيل.",
                )}
              </p>
            ) : null}
            <small>{t(l, "checkNote")}</small>
          </Panel>
          <Panel
            title={L(
              l,
              "Vos objectifs & votre contexte",
              "Your goals and context",
              "أهدافكم وسياقكم",
            )}
            icon={<ClipboardList />}
          >
            <label>
              {t(l, "goal")}
              <textarea
                name="learningGoal"
                maxLength={1000}
                rows={4}
                value={String(config.learningGoal || "")}
                onChange={(e) => set("learningGoal", e.target.value)}
              />
            </label>
            <small>{t(l, "briefNote")}</small>
          </Panel>
          {Object.entries(c.groups).map(([section, fields]) => (
            <Panel
              key={section}
              title={customerSectionLabel(section, l)}
              icon={<FileText />}
            >
              <div className={s.fieldGrid}>
                {fields.map((field) => (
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
          ))}
          <Panel
            title={L(
              l,
              "Ce qui accompagne votre formation",
              "What accompanies your training",
              "ما يرافق دورتكم",
            )}
            icon={<GraduationCap />}
          >
            <div className={s.inclusions}>
              {materialRows(v).map((f) => (
                <div key={f.key}>
                  <CheckCircle2 />
                  <span>
                    {f.label}
                    {f.value ? " · " + f.value : ""}
                  </span>
                </div>
              ))}
            </div>
            <small>{certificationText(v)}</small>
          </Panel>
        </fieldset>
        <aside className={s.aside}>
          <section className={s.summary}>
            <h2>
              {L(
                l,
                "Votre demande en un regard",
                "Your request at a glance",
                "طلبكم في لمحة",
              )}
            </h2>
            <h3>{v.name}</h3>
            <strong className={s.price}>{price}</strong>
            <dl>
              <div>
                <dt>{L(l, "Participation", "Participation", "المشاركة")}</dt>
                <dd>
                  {config.learnerType === "organization"
                    ? t(l, "team")
                    : t(l, "individual")}
                </dd>
              </div>
              {config.organizationName ? (
                <div>
                  <dt>{t(l, "organisation")}</dt>
                  <dd>{String(config.organizationName)}</dd>
                </div>
              ) : null}
              <div>
                <dt>{t(l, "sessions")}</dt>
                <dd>{cohort?.name || t(l, "planning")}</dd>
              </div>
              {v.choices
                .filter((x) => config[x.key])
                .map((x) => (
                  <div key={x.key}>
                    <dt>{x.label}</dt>
                    <dd>{optionLabel(String(config[x.key]), l)}</dd>
                  </div>
                ))}
              <div>
                <dt>
                  {L(l, "Prix vérifié", "Checked price", "السعر المتحقق منه")}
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
              <p className={s.info}>
                {L(
                  l,
                  "Vos choix ont changé : revérifiez votre demande.",
                  "Your choices changed: recheck your request.",
                  "تغيرت اختياراتكم؛ أعيدوا التحقق من الطلب.",
                )}
              </p>
            ) : null}
            <LiveExperienceSlot name="configurator" itemId={data.item.id} />
            {c.message ? (
              <p
                className={s.feedback}
                role={c.state === "error" ? "alert" : "status"}
                data-state={c.state}
              >
                {c.message}
              </p>
            ) : null}
            {!c.outcome ? (
              <>
                <div className={s.consents}>
                  <label>
                    <input
                      type="checkbox"
                      disabled={c.busy}
                      checked={c.termsAccepted}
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
                      disabled={c.busy}
                      checked={c.privacyAccepted}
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
                        "Cette offre est non médicale.",
                        "This offer is non-medical.",
                        "هذا العرض غير طبي.",
                      )}
                    </label>
                  ) : null}
                </div>
                <button
                  type="button"
                  className={s.secondary}
                  disabled={c.busy || !v.canEnroll}
                  data-action="verify"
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
                  className={s.primary}
                  disabled={!c.canCommit}
                  data-action="commit"
                  onClick={() => void c.commit()}
                >
                  {L(
                    l,
                    "Envoyer ma demande d’inscription",
                    "Send my enrolment request",
                    "إرسال طلب تسجيلي",
                  )}
                  <ArrowRight />
                </button>
                <small>
                  <LockKeyhole />{" "}
                  {L(
                    l,
                    "La référence n’apparaît qu’après réception confirmée par le serveur.",
                    "A reference is shown only after the server confirms receipt.",
                    "يظهر المرجع بعد تأكيد الخادم استلام الطلب.",
                  )}
                </small>
              </>
            ) : null}
            <Link className={s.help} href={`${base}/account/support`}>
              <Headphones />
              {L(l, "Besoin d’aide ?", "Need help?", "تحتاجون للمساعدة؟")}
              <ArrowRight />
            </Link>
          </section>
          <section className={s.panel}>
            <h3>
              {L(
                l,
                "La suite de votre parcours",
                "What happens next",
                "مراحل مساركم القادمة",
              )}
            </h3>
            <ol>
              {[
                L(
                  l,
                  "Cadrage du projet et de votre groupe",
                  "Scope your project and group",
                  "تحديد المشروع والمجموعة",
                ),
                L(
                  l,
                  "Confirmation des modalités et du planning",
                  "Confirm arrangements and schedule",
                  "تأكيد الشروط والجدول",
                ),
                L(
                  l,
                  "Suivi dans votre espace Academy",
                  "Follow up in your Academy account",
                  "المتابعة في حساب الأكاديمية",
                ),
              ].map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
            <p>
              {L(
                l,
                "L’envoi de cette demande ne confirme ni une place ni une session.",
                "Sending this request does not confirm a place or session.",
                "إرسال الطلب لا يؤكد مقعداً أو دورة.",
              )}
            </p>
          </section>
        </aside>
      </div>
      <div className={s.bottom}>
        <Panel
          title={L(
            l,
            "Périmètre & conditions",
            "Scope and conditions",
            "النطاق والشروط",
          )}
          icon={<ShieldCheck />}
        >
          <InformationAccordion locale={l} rows={v.conditions} />
        </Panel>
        <Panel
          title={L(
            l,
            "Questions utiles avant envoi",
            "Questions before you send",
            "أسئلة قبل الإرسال",
          )}
          icon={<Info />}
        >
          <InformationAccordion locale={l} rows={practicalRows(v)} />
        </Panel>
      </div>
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
    <section className={s.panel}>
      <header>
        {icon}
        <h2>{title}</h2>
      </header>
      {children}
    </section>
  );
}
