import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowRight,
  Users,
  ClipboardList,
  HeartHandshake,
  FileText,
  Headphones,
  Sparkles,
  Plus,
} from "lucide-react";
import type { FamilyDashboardData } from "../../family-experience/types";
import { PageTitle, Panel, Metrics, Empty, Editorial, Discovery } from "./UI";
import { L, date, stateLabel, type Locale } from "./model";
import s from "./portal.module.css";
const base = "/angelcare-marketplace/family";
export function PortalFamily({
  data,
  locale: l,
}: {
  data: FamilyDashboardData;
  locale: Locale;
}) {
  const children = data.children.filter((c) => c.status !== "archived"),
    reports = data.reports.filter((r) => r.status === "published"),
    tickets = data.tickets.filter(
      (t) => !["resolved", "closed"].includes(t.status),
    ),
    requests = data.requests.filter(
      (r) => !["accepted", "declined", "cancelled"].includes(r.status),
    ),
    missions = data.missions.filter(
      (m) => !["completed", "cancelled"].includes(m.status),
    );
  const links = [
    ["children", Users, "Enfants", "Children", "الأطفال"],
    [
      "diagnostic",
      Sparkles,
      "Diagnostic",
      "Needs assessment",
      "تقييم الاحتياجات",
    ],
    ["requests", ClipboardList, "Demandes", "Requests", "الطلبات"],
    ["missions", HeartHandshake, "Missions", "Services", "المهام"],
    ["reports", FileText, "Rapports", "Reports", "التقارير"],
    ["support", Headphones, "Support famille", "Family support", "دعم العائلة"],
  ] as const;
  const rows = [
    ...data.requests
      .slice(0, 5)
      .map((r) => ({
        id: r.id,
        type: L(l, "Demande", "Request", "طلب"),
        name: r.service_family,
        ref: r.public_reference,
        status: r.status,
        next: r.next_action,
        at: r.requested_start_date,
        url: `${base}/requests/${r.id}`,
      })),
    ...data.missions
      .slice(0, 5)
      .map((m) => ({
        id: m.id,
        type: L(l, "Mission", "Service", "مهمة"),
        name: m.service_type,
        ref: m.public_reference,
        status: m.status,
        next: m.next_action,
        at: m.starts_at,
        url: `${base}/missions/${m.id}`,
      })),
  ];
  return (
    <main className={s.page} data-ac-surface="family">
      <PageTitle
        title={L(l, "Ma famille", "My family", "عائلتي")}
        body={L(
          l,
          "Profils, besoins, demandes, missions et rapports réunis.",
          "Profiles, needs, requests, services and reports together.",
          "الملفات والاحتياجات والطلبات والمهام والتقارير في مكان واحد.",
        )}
      >
        <Link className={s.button} href={`${base}/request`}>
          <Plus size={13} />
          {L(l, "Nouvelle demande", "New request", "طلب جديد")}
        </Link>
        <Link className={s.button} href={`${base}/children/new`}>
          {L(l, "Ajouter un enfant", "Add a child", "إضافة طفل")}
        </Link>
      </PageTitle>
      <div className={s.accountIdentity}>
        <Users size={18} />
        <strong>{data.account.display_name}</strong>
        <span>{data.account.public_reference}</span>
        <span>
          {data.account.city ||
            L(l, "Ville à compléter", "City to complete", "المدينة غير مكتملة")}
        </span>
      </div>
      <Metrics
        items={[
          {
            label: L(l, "Enfants", "Children", "الأطفال"),
            value: children.length,
          },
          {
            label: L(
              l,
              "Demandes actives",
              "Active requests",
              "الطلبات النشطة",
            ),
            value: requests.length,
          },
          {
            label: L(l, "Missions actives", "Active services", "المهام النشطة"),
            value: missions.length,
          },
          {
            label: L(
              l,
              "Rapports publiés",
              "Published reports",
              "التقارير المنشورة",
            ),
            value: reports.length,
          },
          {
            label: L(l, "Tickets ouverts", "Open tickets", "التذاكر المفتوحة"),
            value: tickets.length,
          },
        ]}
      />
      <nav
        className={s.familyShortcuts}
        aria-label={L(l, "Outils famille", "Family tools", "أدوات العائلة")}
      >
        {links.map(([path, Icon, fr, en, ar]) => (
          <Link href={`${base}/${path}`} key={path}>
            <Icon size={19} />
            {L(l, fr, en, ar)}
          </Link>
        ))}
      </nav>
      <div className={s.familyLayout}>
        <div>
          <Panel
            title={L(
              l,
              "Profils & contexte familial",
              "Profiles & family context",
              "الملفات والسياق العائلي",
            )}
          >
            {children.length ? (
              <div className={s.childRows}>
                {children.map((child, i) => (
                  <Link key={child.id} href={`${base}/children/${child.id}`}>
                    <b>{child.first_name.slice(0, 1) || i + 1}</b>
                    <div>
                      <strong>{child.first_name}</strong>
                      <small>
                        {child.age_group}
                        {child.school_level ? " · " + child.school_level : ""}
                      </small>
                    </div>
                    <span>
                      {L(l, "Ouvrir le profil", "Open profile", "عرض الملف")}
                      <ArrowRight size={12} />
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty
                href={`${base}/children/new`}
                label={L(l, "Ajouter un enfant", "Add a child", "إضافة طفل")}
              >
                {L(
                  l,
                  "Aucun profil enfant enregistré.",
                  "No child profile recorded.",
                  "لا يوجد ملف طفل مسجل.",
                )}
              </Empty>
            )}
          </Panel>
          <Panel
            title={L(
              l,
              "Demandes et missions récentes",
              "Recent requests and services",
              "الطلبات والمهام الأخيرة",
            )}
          >
            {rows.length ? (
              <div className={s.tableScroll}>
                <table className={s.table}>
                  <thead>
                    <tr>
                      {[
                        L(l, "Type", "Type", "النوع"),
                        L(
                          l,
                          "Famille de service",
                          "Service family",
                          "فئة الخدمة",
                        ),
                        L(l, "Référence", "Reference", "المرجع"),
                        L(l, "État", "Status", "الحالة"),
                        L(
                          l,
                          "Prochaine action",
                          "Next action",
                          "الإجراء التالي",
                        ),
                        L(l, "Date", "Date", "التاريخ"),
                        "",
                      ].map((x, i) => (
                        <th key={i}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.type + r.id}>
                        <td>
                          <span className={s.badge}>{r.type}</span>
                        </td>
                        <th>{r.name}</th>
                        <td>{r.ref}</td>
                        <td>{stateLabel(r.status, l)}</td>
                        <td>{r.next || "—"}</td>
                        <td>{date(r.at, l, true)}</td>
                        <td>
                          <Link href={r.url}>
                            {L(l, "Voir", "Open", "عرض")}
                            <ArrowRight size={11} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>
                {L(
                  l,
                  "Aucune activité famille enregistrée.",
                  "No family activity recorded.",
                  "لا يوجد نشاط عائلي مسجل.",
                )}
              </Empty>
            )}
          </Panel>
        </div>
        <aside>
          <Panel
            title={L(
              l,
              "Pour avancer maintenant",
              "Move forward now",
              "للمتابعة الآن",
            )}
          >
            {data.nextActions.length ? (
              <div className={s.nextActions}>
                {data.nextActions.map((action) => (
                  <Link
                    href={action.route}
                    key={action.key}
                    data-priority={action.priority}
                  >
                    <strong>{action.title}</strong>
                    <span>{action.text}</span>
                    <ArrowRight size={13} />
                  </Link>
                ))}
              </div>
            ) : (
              <Empty>
                {L(
                  l,
                  "Aucune action immédiate.",
                  "No immediate action.",
                  "لا توجد إجراءات فورية.",
                )}
              </Empty>
            )}
            <div className={s.gatewayLinks}>
              {links.slice(1, 4).map(([path, Icon, fr, en, ar]) => (
                <Link href={`${base}/${path}`} key={path}>
                  <Icon size={13} />
                  {L(l, fr, en, ar)}
                </Link>
              ))}
            </div>
          </Panel>
          <Panel
            title={L(
              l,
              "Rapports de mission",
              "Service reports",
              "تقارير المهام",
            )}
          >
            {reports.length ? (
              <div className={s.reportList}>
                {reports.slice(0, 5).map((r) => (
                  <Link key={r.id} href={`${base}/reports`}>
                    <FileText size={16} />
                    <span>{r.summary}</span>
                    <small>{date(r.published_at, l)}</small>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty>
                {L(
                  l,
                  "Aucun rapport publié.",
                  "No published report.",
                  "لا يوجد تقرير منشور.",
                )}
              </Empty>
            )}
            <Link href={`${base}/reports`}>
              {L(l, "Voir les rapports", "View reports", "عرض التقارير")}
              <ArrowRight size={12} />
            </Link>
          </Panel>
          <Panel
            title={L(l, "Support famille", "Family support", "دعم العائلة")}
          >
            {tickets.length ? (
              <div className={s.reportList}>
                {tickets.slice(0, 4).map((t) => (
                  <Link key={t.id} href={`${base}/support/${t.id}`}>
                    <Headphones size={15} />
                    <span>
                      {t.subject}
                      <small>
                        {t.public_reference} · {stateLabel(t.status, l)}
                      </small>
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty>
                {L(
                  l,
                  "Aucun ticket ouvert.",
                  "No open ticket.",
                  "لا توجد تذاكر مفتوحة.",
                )}
              </Empty>
            )}
            <Link href={`${base}/support`}>
              {L(
                l,
                "Ouvrir le support famille",
                "Open family support",
                "فتح دعم العائلة",
              )}
              <ArrowRight size={12} />
            </Link>
          </Panel>
        </aside>
      </div>
      <Editorial locale={l} kind="family" />
      <Panel
        title={L(
          l,
          "Les outils de votre quotidien",
          "Your everyday tools",
          "أدوات حياتكم اليومية",
        )}
      >
        <div className={s.threeColumns}>
          {[
            [
              "children",
              L(
                l,
                "Profils & contexte",
                "Profiles & context",
                "الملفات والسياق",
              ),
              L(
                l,
                "Retrouvez les informations utiles à votre accompagnement.",
                "Find information useful to your support.",
                "اطلعوا على المعلومات المفيدة لمرافقتكم.",
              ),
            ],
            [
              "requests",
              L(
                l,
                "Demandes & qualification",
                "Requests & qualification",
                "الطلبات والتأهيل",
              ),
              L(
                l,
                "Préparez votre demande et suivez sa prochaine étape.",
                "Prepare your request and follow its next step.",
                "جهزوا طلبكم وتابعوا خطوته المقبلة.",
              ),
            ],
            [
              "missions",
              L(
                l,
                "Missions & comptes rendus",
                "Services & reports",
                "المهام والتقارير",
              ),
              L(
                l,
                "Suivez les missions et consultez les rapports publiés.",
                "Follow services and read published reports.",
                "تابعوا المهام واطلعوا على التقارير المنشورة.",
              ),
            ],
          ].map(([path, title, body]) => (
            <article key={path}>
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
                <Link className={s.outline} href={`${base}/${path}`}>
                  {L(l, "Ouvrir", "Open", "فتح")}
                  <ArrowRight size={12} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </Panel>
      <Discovery locale={l} />
    </main>
  );
}
