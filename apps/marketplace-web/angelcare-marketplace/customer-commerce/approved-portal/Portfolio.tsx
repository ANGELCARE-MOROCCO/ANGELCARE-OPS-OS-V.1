"use client";
import { useState } from "react";
import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  ArrowRight,
  Search,
  CalendarDays,
  FileText,
  PackageCheck,
  Info,
} from "lucide-react";
import type { CustomerPortfolio } from "../types";
import {
  CONFIG,
  journeyFacts,
  statusLabel,
  catalogAction,
} from "./portfolio-model";
import {
  PageTitle,
  Panel,
  Metrics,
  Empty,
  Editorial,
  Discovery,
  Help,
} from "./UI";
import {
  L,
  accountHref,
  date,
  publicDocuments,
  openActions,
  weekOf,
  sameDay,
} from "./model";
import s from "./portal.module.css";
export function PortalPortfolio({ data }: { data: CustomerPortfolio }) {
  const l = data.locale,
    cfg = CONFIG[data.filter],
    booking =
      data.filter === "family_booking" || data.filter === "recurring_service",
    orders = ["product_order", "kit_order"].includes(data.filter);
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState("all"),
    [selectedId, setSelectedId] = useState(""),
    [mode, setMode] = useState<"list" | "planning">("list");
  const filtered = data.filteredJourneys.filter(
    (j) =>
      (status === "all" || j.status === status) &&
      `${j.title} ${j.subtitle || ""} ${j.public_reference}`
        .toLocaleLowerCase(l)
        .includes(query.trim().toLocaleLowerCase(l)),
  );
  const selected = filtered.find((j) => j.id === selectedId) || filtered[0],
    statuses = [...new Set(data.filteredJourneys.map((j) => j.status))];
  const actions = data.filteredJourneys.flatMap(openActions),
    docs = data.filteredJourneys.flatMap(publicDocuments),
    scheduled = filtered.filter(
      (j) =>
        j.scheduled_start_at &&
        Number.isFinite(Date.parse(j.scheduled_start_at)),
    );
  const week = weekOf(
      scheduled.find((j) => Date.parse(j.scheduled_start_at!) >= Date.now())
        ?.scheduled_start_at || undefined,
    ),
    item = selected ? data.catalogItems[selected.id] : undefined;
  return (
    <main
      className={s.page}
      data-ac-surface="portfolio"
      data-domain={data.filter}
    >
      <PageTitle title={cfg.title[l]} body={cfg.description[l]}>
        <Link
          className={s.button}
          href={`/angelcare-marketplace/${l}/${booking ? "home-services" : orders ? "kits" : "marketplace"}`}
        >
          {L(l, "Explorer les offres", "Explore offers", "اكتشفوا العروض")}
          <ArrowRight size={13} />
        </Link>
      </PageTitle>
      <Metrics
        items={[
          {
            label: L(l, "Dossiers", "Cases", "الملفات"),
            value: data.filteredJourneys.length,
          },
          {
            label: L(l, "Planifiés", "Scheduled", "المجدولة"),
            value: data.filteredJourneys.filter((j) => j.scheduled_start_at)
              .length,
          },
          {
            label: L(l, "À surveiller", "To review", "للمراجعة"),
            value: data.filteredJourneys.filter((j) =>
              ["awaiting_customer", "blocked", "recovery"].includes(j.status),
            ).length,
          },
          {
            label: L(
              l,
              "Actions ouvertes",
              "Open actions",
              "الإجراءات المفتوحة",
            ),
            value: actions.length,
            href: accountHref(l, "action-center"),
          },
          {
            label: L(l, "Documents", "Documents", "الوثائق"),
            value: docs.length,
            href: accountHref(l, "documents"),
          },
        ]}
      />
      {booking ? (
        <div className={s.tabs}>
          {(["list", "planning"] as const).map((view) => (
            <button
              type="button"
              aria-pressed={mode === view}
              onClick={() => setMode(view)}
              key={view}
            >
              {view === "list"
                ? L(l, "Liste", "List", "القائمة")
                : L(l, "Planning", "Schedule", "الجدول")}
            </button>
          ))}
        </div>
      ) : null}
      <div className={s.toolbar}>
        <label>
          <Search size={15} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={L(
              l,
              "Rechercher un titre ou une référence",
              "Search title or reference",
              "البحث بالعنوان أو المرجع",
            )}
            placeholder={L(
              l,
              "Rechercher un titre ou une référence",
              "Search title or reference",
              "البحث بالعنوان أو المرجع",
            )}
          />
        </label>
        <label>
          <span className={s.srOnly}>
            {L(l, "État du parcours", "Journey status", "حالة المسار")}
          </span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">
              {L(l, "Tous les états", "All statuses", "جميع الحالات")}
            </option>
            {statuses.map((state) => (
              <option key={state} value={state}>
                {statusLabel(state, l)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            setQuery("");
            setStatus("all");
          }}
        >
          {L(l, "Réinitialiser", "Reset", "إعادة الضبط")}
        </button>
        <output>{filtered.length}</output>
      </div>
      <div className={s.dossierLayout}>
        <div>
          {booking ? (
            <Panel
              title={L(
                l,
                "Vos prochaines dates",
                "Your upcoming dates",
                "مواعيدكم القادمة",
              )}
            >
              <small>
                {L(
                  l,
                  "Dates issues de vos dossiers planifiés.",
                  "Dates from your scheduled cases.",
                  "مواعيد مأخوذة من ملفاتكم المجدولة.",
                )}
              </small>
              <div className={s.calendar} data-view={mode}>
                {week.map((day) => (
                  <div key={day.toISOString()}>
                    <strong>
                      {new Intl.DateTimeFormat(l, { weekday: "short" }).format(
                        day,
                      )}
                      <small>{date(day.toISOString(), l)}</small>
                    </strong>
                    {scheduled
                      .filter((j) => sameDay(j.scheduled_start_at!, day))
                      .map((j) => (
                        <button
                          type="button"
                          key={j.id}
                          onClick={() => setSelectedId(j.id)}
                        >
                          <span>{j.title}</span>
                          <small>{statusLabel(j.status, l)}</small>
                        </button>
                      ))}
                  </div>
                ))}
              </div>
              {!scheduled.length ? (
                <Empty>
                  {L(
                    l,
                    "Aucune date planifiée.",
                    "Nothing scheduled.",
                    "لا توجد مواعيد مجدولة.",
                  )}
                </Empty>
              ) : null}
            </Panel>
          ) : null}
          <section className={s.dossierList} aria-label={cfg.title[l]}>
            {filtered.length ? (
              filtered.map((j) => {
                const catalog = data.catalogItems[j.id],
                  facts = journeyFacts(j, l);
                return (
                  <article key={j.id} data-selected={j.id === selected?.id}>
                    {catalog?.media_url ? (
                      <Link
                        href={`/angelcare-marketplace/${l}/marketplace/item/${catalog.slug}`}
                      >
                        <img
                          src={catalog.media_url}
                          alt={catalog.name}
                          width={104}
                          height={92}
                          loading="lazy"
                        />
                      </Link>
                    ) : (
                      <span className={s.typeIcon}>
                        {booking ? (
                          <CalendarDays size={28} />
                        ) : (
                          <PackageCheck size={28} />
                        )}
                      </span>
                    )}
                    <div className={s.dossierIdentity}>
                      <h2>
                        <button
                          type="button"
                          onClick={() => setSelectedId(j.id)}
                        >
                          {j.title}
                        </button>
                      </h2>
                      <small>{j.public_reference}</small>
                      <span className={s.badge}>
                        {statusLabel(j.status, l)}
                      </span>
                      <small>
                        {date(j.scheduled_start_at || j.updated_at, l, true)}
                      </small>
                    </div>
                    <dl className={s.dossierFacts}>
                      {facts.map((f) => (
                        <div key={f.label}>
                          <dt>{f.label}</dt>
                          <dd>{f.value}</dd>
                        </div>
                      ))}
                      <div>
                        <dt>{L(l, "Documents", "Documents", "الوثائق")}</dt>
                        <dd>{publicDocuments(j).length}</dd>
                      </div>
                      <div>
                        <dt>
                          {L(
                            l,
                            "Prochaine action",
                            "Next action",
                            "الإجراء التالي",
                          )}
                        </dt>
                        <dd>{j.next_action_label || "—"}</dd>
                      </div>
                    </dl>
                    <div className={s.rowActions}>
                      <Link
                        className={s.outline}
                        href={accountHref(l, "journeys/" + j.id)}
                      >
                        {L(l, "Détails", "Details", "التفاصيل")}
                      </Link>
                      {catalog ? (
                        <Link
                          className={s.button}
                          href={`/angelcare-marketplace/${l}/marketplace/item/${catalog.slug}`}
                        >
                          {catalogAction(j, l)}
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setSelectedId(j.id)}
                        aria-pressed={j.id === selected?.id}
                      >
                        {L(l, "Aperçu", "Preview", "معاينة")}
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <Empty
                href={`/angelcare-marketplace/${l}/marketplace`}
                label={L(l, "Explorer", "Explore", "اكتشفوا")}
              >
                {data.filteredJourneys.length
                  ? L(
                      l,
                      "Aucun résultat pour ces filtres.",
                      "No results for these filters.",
                      "لا توجد نتائج لهذه التصفية.",
                    )
                  : cfg.empty[l]}
              </Empty>
            )}
          </section>
        </div>
        <aside className={s.preview}>
          <Panel
            title={L(
              l,
              booking ? "Votre prestation, en clair." : "Dossier sélectionné",
              booking ? "Your service, clearly." : "Selected case",
              booking ? "خدمتكم بوضوح." : "الملف المحدد",
            )}
          >
            {selected ? (
              <>
                {item?.media_url ? (
                  <img
                    className={s.previewImage}
                    src={item.media_url}
                    alt={item.name}
                    loading="lazy"
                  />
                ) : null}
                <h3>{selected.title}</h3>
                <dl className={s.detailRows}>
                  <div>
                    <dt>{L(l, "Référence", "Reference", "المرجع")}</dt>
                    <dd>{selected.public_reference}</dd>
                  </div>
                  <div>
                    <dt>{L(l, "État", "Status", "الحالة")}</dt>
                    <dd>{statusLabel(selected.status, l)}</dd>
                  </div>
                  {journeyFacts(selected, l).map((f) => (
                    <div key={f.label}>
                      <dt>{f.label}</dt>
                      <dd>{f.value}</dd>
                    </div>
                  ))}
                  <div>
                    <dt>{L(l, "Mise à jour", "Updated", "آخر تحديث")}</dt>
                    <dd>{date(selected.updated_at, l, true)}</dd>
                  </div>
                  <div>
                    <dt>
                      {L(
                        l,
                        "Documents publiés",
                        "Published documents",
                        "الوثائق المنشورة",
                      )}
                    </dt>
                    <dd>{publicDocuments(selected).length}</dd>
                  </div>
                </dl>
                <p className={s.notice}>
                  <Info size={14} />
                  {booking
                    ? L(
                        l,
                        "Une demande enregistrée ne constitue pas encore une prestation confirmée.",
                        "A recorded request is not yet a confirmed service.",
                        "تسجيل الطلب لا يعني تأكيد الخدمة بعد.",
                      )
                    : selected.next_action_label ||
                      L(
                        l,
                        "Consultez votre dossier pour sa prochaine étape.",
                        "Open your case for the next step.",
                        "اطلعوا على ملفكم لمعرفة الخطوة التالية.",
                      )}
                </p>
                <Link
                  className={s.button}
                  href={accountHref(l, "journeys/" + selected.id)}
                >
                  {L(l, "Voir le parcours", "View journey", "عرض المسار")}
                  <ArrowRight size={13} />
                </Link>
                <Link
                  className={s.outline}
                  href={accountHref(l, "action-center")}
                >
                  {L(l, "Centre d’actions", "Action center", "مركز الإجراءات")}
                </Link>
                {publicDocuments(selected).length ? (
                  <div className={s.documentPreview}>
                    <h3>
                      <FileText size={15} />
                      {L(
                        l,
                        "Documents du dossier",
                        "Case documents",
                        "وثائق الملف",
                      )}
                    </h3>
                    {publicDocuments(selected).map((d) => (
                      <div key={d.id}>
                        <span>{d.title}</span>
                        {d.download_url ? (
                          <a
                            href={d.download_url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {L(l, "Télécharger", "Download", "تنزيل")}
                          </a>
                        ) : (
                          <small>
                            {L(
                              l,
                              "En préparation",
                              "In preparation",
                              "قيد التحضير",
                            )}
                          </small>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            ) : (
              <Empty>
                {L(
                  l,
                  "Sélectionnez un dossier lorsqu’il sera disponible.",
                  "Select a case when one is available.",
                  "اختاروا ملفاً عند توفره.",
                )}
              </Empty>
            )}
          </Panel>
        </aside>
      </div>
      <Editorial
        locale={l}
        kind={booking ? "bookings" : orders ? "orders" : "general"}
      />
      <Discovery locale={l} />
      <Help locale={l} />
    </main>
  );
}
