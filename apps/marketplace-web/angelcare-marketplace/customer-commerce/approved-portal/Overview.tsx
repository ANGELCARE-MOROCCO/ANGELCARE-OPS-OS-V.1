import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowRight,
  PackageCheck,
  CalendarDays,
  GraduationCap,
  ListChecks,
  Bell,
  FileText,
  WalletCards,
  CreditCard,
  Headphones,
} from "lucide-react";
import type { CustomerPortfolio } from "../types";
import {
  PageTitle,
  Panel,
  Metrics,
  Empty,
  Editorial,
  Discovery,
  AccountTools,
} from "./UI";
import {
  L,
  customerGreeting,
  accountHref,
  amount,
  date,
  activeJourney,
  openActions,
  publicDocuments,
  upcoming,
  journeySuffix,
  stateLabel,
} from "./model";
import { statusLabel } from "./portfolio-model";
import s from "./portal.module.css";
export function PortalOverview({ data }: { data: CustomerPortfolio }) {
  const l = data.locale,
    active = data.journeys.filter(activeJourney),
    actions = active.flatMap((j) => openActions(j)),
    unread = data.journeys
      .flatMap((j) => j.notifications)
      .filter((n) => n.status !== "acknowledged"),
    docs = data.journeys.flatMap(publicDocuments),
    cases = active.flatMap((j) =>
      j.recovery_cases.filter(
        (c) => !["resolved", "closed"].includes(c.status),
      ),
    ),
    next = upcoming(data.journeys).slice(0, 4);
  const kinds = [
    [
      "orders",
      PackageCheck,
      "Commandes",
      "Orders",
      "الطلبات",
      ["product_order", "kit_order"],
    ],
    [
      "bookings",
      CalendarDays,
      "Réservations",
      "Bookings",
      "الحجوزات",
      ["family_booking", "recurring_service"],
    ],
    [
      "enrollments",
      GraduationCap,
      "Academy",
      "Academy",
      "الأكاديمية",
      ["academy_enrollment"],
    ],
  ] as const;
  const tiles = kinds.map(([path, Icon, fr, en, ar, types]) => ({
    href: accountHref(l, path),
    icon: <Icon size={19} />,
    label: L(l, fr, en, ar),
    value: data.journeys.filter((j) =>
      (types as readonly string[]).includes(j.journey_type),
    ).length,
  }));
  return (
    <main className={s.page} data-ac-surface="overview" lang={l}>
      <PageTitle
        title={L(
          l,
          "Mon ANGELCARE. Tout, au même endroit.",
          "My ANGELCARE. Everything in one place.",
          "ANGELCARE الخاص بي. كل شيء في مكان واحد.",
        )}
        greeting={customerGreeting(l, data.account.display_name)}
        body={L(
          l,
          "Vos commandes, vos services, vos formations et votre famille.",
          "Your orders, services, learning and family.",
          "طلباتكم وخدماتكم وتعلمكم وعائلتكم.",
        )}
      />
      <Metrics
        items={[
          ...tiles,
          {
            icon: <ListChecks size={19} />,
            label: L(
              l,
              "Actions à traiter",
              "Actions to do",
              "الإجراءات المطلوبة",
            ),
            value: actions.length,
            href: accountHref(l, "action-center"),
          },
          {
            icon: <Bell size={19} />,
            label: L(l, "Notifications", "Notifications", "الإشعارات"),
            value: unread.length,
            href: accountHref(l, "notifications"),
          },
          {
            icon: <FileText size={19} />,
            label: L(l, "Documents", "Documents", "الوثائق"),
            value: docs.length,
            href: accountHref(l, "documents"),
          },
          {
            icon: <WalletCards size={19} />,
            label: "Wallet",
            value: amount(data.wallet?.available_balance, l, "AC"),
            href: accountHref(l, "wallet"),
          },
        ]}
      />
      <div className={s.overviewGrid}>
        <Panel
          title={L(
            l,
            "Ce qui demande votre attention",
            "What needs your attention",
            "ما يحتاج إلى انتباهكم",
          )}
        >
          <div className={s.attention}>
            {[
              {
                Icon: ListChecks,
                path: "action-center",
                title: L(
                  l,
                  "Actions de parcours",
                  "Journey actions",
                  "إجراءات المسار",
                ),
                body: L(
                  l,
                  "Étapes à compléter sur vos dossiers.",
                  "Steps to complete on your cases.",
                  "خطوات لاستكمال ملفاتكم.",
                ),
                count: actions.length,
              },
              {
                Icon: CreditCard,
                path: "payments",
                title: L(
                  l,
                  "Paiements à traiter",
                  "Payments to review",
                  "مدفوعات للمراجعة",
                ),
                body: L(
                  l,
                  "Règlements en attente sur vos parcours.",
                  "Pending payments on your journeys.",
                  "مدفوعات معلقة في مساراتكم.",
                ),
                count: data.pendingPayments.length,
              },
              {
                Icon: FileText,
                path: "documents",
                title: L(
                  l,
                  "Documents publiés",
                  "Published documents",
                  "الوثائق المنشورة",
                ),
                body: L(
                  l,
                  "Les documents disponibles pour votre compte.",
                  "Documents available to your account.",
                  "الوثائق المتاحة لحسابكم.",
                ),
                count: docs.length,
              },
              {
                Icon: Headphones,
                path: "support",
                title: L(
                  l,
                  "Situations sous assistance",
                  "Cases with support",
                  "الحالات تحت الدعم",
                ),
                body: L(
                  l,
                  "Demandes suivies par notre équipe.",
                  "Cases followed by our team.",
                  "طلبات يتابعها فريقنا.",
                ),
                count: cases.length,
              },
            ].map(({ Icon, path, title, body, count }) => (
              <Link key={path} href={accountHref(l, path)}>
                <Icon size={20} />
                <div>
                  <strong>{title}</strong>
                  <small>{body}</small>
                </div>
                <b>{count}</b>
                <span>
                  {L(l, "Voir", "Open", "عرض")}
                  <ArrowRight size={12} />
                </span>
              </Link>
            ))}
          </div>
        </Panel>
        <Panel
          title={L(l, "Prochaines dates", "Upcoming dates", "المواعيد القادمة")}
        >
          {next.length ? (
            <div className={s.upcoming}>
              {next.map((j) => (
                <Link href={accountHref(l, "journeys/" + j.id)} key={j.id}>
                  <CalendarDays size={19} />
                  <div>
                    <strong>{date(j.scheduled_start_at, l, true)}</strong>
                    <span>{j.title}</span>
                  </div>
                  <ArrowRight size={13} />
                </Link>
              ))}
            </div>
          ) : (
            <Empty
              href={accountHref(l, "bookings")}
              label={L(l, "Mes réservations", "My bookings", "حجوزاتي")}
            >
              {L(
                l,
                "Aucune date planifiée.",
                "Nothing scheduled.",
                "لا توجد مواعيد مجدولة.",
              )}
            </Empty>
          )}
        </Panel>
      </div>
      <Panel
        title={L(
          l,
          "Vos parcours actifs",
          "Your active journeys",
          "مساراتكم النشطة",
        )}
        action={
          <Link href={accountHref(l, "journeys")}>
            {L(l, "Tous mes parcours", "All my journeys", "جميع مساراتي")}
            <ArrowRight size={12} />
          </Link>
        }
      >
        {active.length ? (
          <div className={s.overviewRows}>
            {active.slice(0, 8).map((j) => {
              const item = data.catalogItems[j.id],
                Icon =
                  journeySuffix(j) === "bookings"
                    ? CalendarDays
                    : journeySuffix(j) === "enrollments"
                      ? GraduationCap
                      : PackageCheck;
              return (
                <article key={j.id}>
                  {item?.media_url ? (
                    <img
                      src={item.media_url}
                      alt=""
                      width={84}
                      height={64}
                      loading="lazy"
                    />
                  ) : (
                    <span className={s.typeIcon}>
                      <Icon size={26} />
                    </span>
                  )}
                  <div>
                    <h3>{j.title}</h3>
                    <small>{j.public_reference}</small>
                    <span className={s.badge}>{statusLabel(j.status, l)}</span>
                  </div>
                  <dl>
                    <div>
                      <dt>
                        {L(
                          l,
                          "Prochaine action",
                          "Next action",
                          "الإجراء التالي",
                        )}
                      </dt>
                      <dd>
                        {j.next_action_label ||
                          L(
                            l,
                            "Consulter le dossier",
                            "Open the case",
                            "عرض الملف",
                          )}
                      </dd>
                    </div>
                    <div>
                      <dt>{L(l, "Paiement", "Payment", "الدفع")}</dt>
                      <dd>
                        {typeof j.financial_status.label === "string"
                          ? j.financial_status.label
                          : typeof j.financial_status.status === "string"
                            ? stateLabel(j.financial_status.status, l)
                            : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>{L(l, "Exécution", "Fulfilment", "التنفيذ")}</dt>
                      <dd>
                        {typeof j.fulfillment_status.status === "string"
                          ? stateLabel(j.fulfillment_status.status, l)
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>{L(l, "Documents", "Documents", "الوثائق")}</dt>
                      <dd>{publicDocuments(j).length}</dd>
                    </div>
                  </dl>
                  <Link
                    className={s.button}
                    href={accountHref(l, "journeys/" + j.id)}
                  >
                    {L(l, "Ouvrir", "Open", "فتح")}
                    <ArrowRight size={12} />
                  </Link>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty
            href={`/angelcare-marketplace/${l}/marketplace`}
            label={L(
              l,
              "Explorer le Marketplace",
              "Explore Marketplace",
              "استكشفوا المتجر",
            )}
          >
            {L(
              l,
              "Aucun parcours actif. Vos prochaines commandes et demandes apparaîtront ici.",
              "No active journey. Your next orders and requests will appear here.",
              "لا توجد مسارات نشطة. ستظهر طلباتكم القادمة هنا.",
            )}
          </Empty>
        )}
      </Panel>
      <Editorial locale={l} />
      <AccountTools locale={l} />
      <Discovery locale={l} />
      <div className={s.gatewayLinks}>
        {[
          ["families", "Familles", "Families", "العائلات"],
          ["professionals", "Professionnels", "Professionals", "المهنيون"],
          ["establishments", "Établissements", "Schools", "المؤسسات"],
        ].map(([path, fr, en, ar]) => (
          <Link key={path} href={`/angelcare-marketplace/${l}/${path}`}>
            {L(l, fr, en, ar)}
            <ArrowRight size={13} />
          </Link>
        ))}
      </div>
    </main>
  );
}
