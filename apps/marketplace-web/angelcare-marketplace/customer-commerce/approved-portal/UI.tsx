import type { ReactNode } from "react";
import {
  ArrowRight,
  Headphones,
  CheckCircle2,
  FileText,
  Users,
  Settings2,
} from "lucide-react";
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import { ManagedImage } from "../../marketplace-imagery/ManagedImage";
import { L, accountHref, GATEWAYS, imageSource, type Locale } from "./model";
import s from "./portal.module.css";
export function PageTitle({
  title,
  body,
  greeting,
  children,
}: {
  title: string;
  body?: string;
  greeting?: string;
  children?: ReactNode;
}) {
  return (
    <header className={s.title}>
      <div>
        <h1>{title}</h1>
        {greeting ? <p className={s.greeting}>{greeting}</p> : null}
        {body ? <p>{body}</p> : null}
      </div>
      {children ? <div className={s.actions}>{children}</div> : null}
    </header>
  );
}
export function Panel({
  title,
  action,
  children,
  className = "",
  id,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section className={`${s.panel} ${className}`} id={id}>
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
export function Metrics({
  items,
}: {
  items: Array<{
    label: string;
    value: ReactNode;
    icon?: ReactNode;
    href?: string;
  }>;
}) {
  return (
    <div className={s.metrics}>
      {items.map((item, i) => {
        const body = (
          <>
            {item.icon}
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </>
        );
        return item.href ? (
          <Link key={i} href={item.href}>
            {body}
          </Link>
        ) : (
          <div key={i}>{body}</div>
        );
      })}
    </div>
  );
}
export function Empty({
  children,
  href,
  label,
}: {
  children: ReactNode;
  href?: string;
  label?: string;
}) {
  return (
    <div className={s.empty}>
      <CheckCircle2 size={18} />
      <div>
        {children}
        {href ? (
          <Link href={href}>
            {label}
            <ArrowRight size={12} />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
export function Editorial({
  locale: l,
  kind = "general",
}: {
  locale: Locale;
  kind?: "general" | "orders" | "bookings" | "family" | "wallet";
}) {
  const orders = kind === "orders" || kind === "wallet",
    image = orders ? "kits" : kind === "bookings" ? "care" : "family";
  const heading =
    kind === "orders"
      ? L(
          l,
          "Un kit utile. Un usage adapté.",
          "A useful kit. The right use.",
          "مجموعة مفيدة. واستخدام مناسب.",
        )
      : kind === "bookings"
        ? L(
            l,
            "Votre besoin évolue. Votre accompagnement aussi.",
            "Your needs evolve. So does your support.",
            "تتطور احتياجاتكم، وتتطور معها مرافقتكم.",
          )
        : kind === "family"
          ? L(
              l,
              "Des besoins clairs. Un accompagnement adapté.",
              "Clear needs. Appropriate support.",
              "احتياجات واضحة. ومرافقة مناسبة.",
            )
          : kind === "wallet"
            ? L(
                l,
                "Comparez avant de payer.",
                "Compare before paying.",
                "قارنوا قبل الدفع.",
              )
            : L(
                l,
                "Votre prochain besoin commence ici.",
                "Your next need starts here.",
                "احتياجكم القادم يبدأ هنا.",
              );
  return (
    <section className={s.editorial}>
      <div>
        <ManagedImage
          slot={
            orders ? "home.commerce.r1.heroKits" : "home.commerce.r1.heroCare"
          }
          src={imageSource(image)}
          alt=""
          loading="lazy"
        />
        <small>
          {L(l, "Visuel éditorial", "Editorial visual", "صورة تحريرية")}
        </small>
      </div>
      <div>
        <h2>{heading}</h2>
        <p>
          {kind === "wallet"
            ? L(
                l,
                "La comparaison est calculée dans le panier selon les politiques applicables.",
                "Comparison is calculated in the basket under applicable policies.",
                "تُحسب المقارنة في السلة وفق السياسات المعمول بها.",
              )
            : L(
                l,
                "Explorez les offres et les services adaptés à votre quotidien.",
                "Explore offers and services for your everyday needs.",
                "اكتشفوا عروضاً وخدمات تناسب حياتكم اليومية.",
              )}
        </p>
        <div className={s.gatewayLinks}>
          {(kind === "wallet"
            ? GATEWAYS.filter((_, i) => i === 3)
            : GATEWAYS.filter((_, i) => [0, 3, 4].includes(i))
          ).map((g) => (
            <Link key={g.key} href={`/angelcare-marketplace/${l}/${g.key}`}>
              {L(l, g.fr, g.en, g.ar)}
              <ArrowRight size={12} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Discovery({ locale: l }: { locale: Locale }) {
  return (
    <section className={s.discovery}>
      <h2>
        {L(
          l,
          "Poursuivre votre découverte",
          "Keep exploring",
          "متابعة الاكتشاف",
        )}
      </h2>
      <p>
        {L(
          l,
          "Des offres et ressources pour votre quotidien, votre famille et vos projets.",
          "Offers and resources for your everyday life, family and projects.",
          "عروض وموارد لحياتكم اليومية وعائلتكم ومشاريعكم.",
        )}
      </p>
      <div>
        {GATEWAYS.map((g, i) => (
          <Link
            className={s.gateway}
            key={i}
            href={`/angelcare-marketplace/${l}/${g.key}`}
          >
            <ManagedImage
              slot={g.slot || undefined}
              src={imageSource(g.image)}
              alt=""
              loading="lazy"
            />
            <strong>{L(l, g.fr, g.en, g.ar)}</strong>
            <span>
              {L(l, "Explorer", "Explore", "اكتشف")}
              <ArrowRight size={12} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
export function AccountTools({ locale: l }: { locale: Locale }) {
  return (
    <div className={s.quickTools}>
      {[
        [Users, "family", "Ma famille", "My family", "عائلتي"],
        [FileText, "documents", "Mes documents", "My documents", "وثائقي"],
        [Settings2, "settings", "Mon compte", "My account", "حسابي"],
      ].map(([Icon, path, fr, en, ar]) => {
        const Symbol = Icon as typeof Users;
        return (
          <Link key={String(path)} href={accountHref(l, String(path))}>
            <Symbol size={22} />
            <strong>{L(l, String(fr), String(en), String(ar))}</strong>
            <ArrowRight size={13} />
          </Link>
        );
      })}
    </div>
  );
}
export function Help({ locale: l }: { locale: Locale }) {
  return (
    <div className={s.help}>
      <Headphones size={25} />
      <div>
        <strong>
          {L(
            l,
            "Besoin d’aide sur votre dossier ?",
            "Need help with your case?",
            "هل تحتاجون مساعدة بشأن ملفكم؟",
          )}
        </strong>
        <p>
          {L(
            l,
            "Consultez l’assistance et les informations liées à vos parcours.",
            "Open support and the information linked to your journeys.",
            "اطلعوا على الدعم والمعلومات المتعلقة بمساراتكم.",
          )}
        </p>
      </div>
      <Link className={s.button} href={accountHref(l, "support")}>
        {L(l, "Assistance", "Support", "الدعم")}
      </Link>
    </div>
  );
}
