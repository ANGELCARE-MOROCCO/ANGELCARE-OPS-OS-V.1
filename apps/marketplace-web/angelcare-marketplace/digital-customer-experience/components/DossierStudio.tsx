"use client";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MediaArtwork } from "./MultilingualCoverStudio";
import { familyByKey } from "../registry";
import {
  dossierCapabilityIndex,
  localizedCells,
  translatedPatch,
  SECTION_LABELS,
  changedDefinitionPaths,
} from "../production-model";
import {
  DOSSIER_SECTIONS,
  dossierSection,
  EDITION_LANGUAGES,
} from "../dossier-workspace-contract";
import { isHtmlDelivery, packageForLocale } from "../delivery-contract";
import {
  effectiveCoverAssetId,
  localizedCoverAssetId,
} from "../cover-contract";
import {
  object,
  text,
  tr,
  type Data,
  type DceRecord,
  type Locale,
  type Tri,
} from "../types";
import { Button, Badge, T, Icon, useUI, mutate } from "./ui";
import s from "./dossier-workspace.module.css";
const RuntimePreview = lazy(() =>
  import("./Preview").then((m) => ({ default: m.RuntimePreview })),
);
export function DossierStudio({
  record,
  baseline,
  language,
  dirty,
  readOnly,
  busy,
  tabs,
  active,
  onNavigate,
  onLanguage,
  onLocate,
  onSave,
  onChange,
  children,
}: {
  record: Partial<DceRecord>;
  baseline?: Partial<DceRecord>;
  language: Locale;
  dirty: boolean;
  readOnly: boolean;
  busy: boolean;
  tabs: readonly (readonly [string, Tri])[];
  active: string;
  onNavigate: (key: string) => void;
  onLanguage: (l: Locale) => void;
  onLocate: (path: string) => void;
  onSave: () => Promise<DceRecord | undefined>;
  onChange: (patch: Data) => void;
  children: ReactNode;
}) {
  const { locale, boot } = useUI(),
    t = (en: string, fr: string, ar: string) => tr([en, fr, ar], locale);
  const [search, setSearch] = useState(""),
    [showControls, setShowControls] = useState(false);
  const family = familyByKey(record.family || ""),
    data = object(record.data);
  const catalog = useMemo(
    () => dossierCapabilityIndex(record),
    [record.family, record.kind],
  );
  const available = new Set(tabs.map(([key]) => key));
  if (available.has("delivery")) {
    available.add("actions");
    available.add("verification");
  }
  available.add("preview");
  const entry = dossierSection(active),
    changes = baseline
      ? changedDefinitionPaths(baseline.data || {}, data).changes
      : [];
  const pkg = packageForLocale(data, language),
    html = isHtmlDelivery(data, language);
  const visible = catalog.filter(
    (c) =>
      !search ||
      [c.path, ...c.label, c.group, c.kind]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  useEffect(() => {
    if (!available.has(active))
      onNavigate(
        tabs.find(([key]) => key === "overview")?.[0] ||
          tabs[0]?.[0] ||
          "overview",
      );
  }, [active, tabs.map((t) => t[0]).join("|")]);
  return (
    <div className={s.studio} data-testid="canonical-dossier-workspace">
      <div className={s.contextBar}>
        <span className={s.profile}>
          <Icon name={html ? "FileText" : "Monitor"} size={16} />
          {html
            ? t("HTML profile", "Profil HTML", "ملف HTML")
            : t("Native profile", "Profil natif", "ملف أصلي")}
        </span>
        <div
          className={s.languageSwitch}
          aria-label={t(
            "Edition language",
            "Langue de l’édition",
            "لغة الإصدار",
          )}
        >
          {EDITION_LANGUAGES.map((l) => (
            <button
              type="button"
              key={l}
              disabled={busy}
              aria-pressed={l === language}
              onClick={() => onLanguage(l)}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <Badge tone={dirty ? "orange" : "green"}>
          {dirty
            ? t(
                "Unsaved changes",
                "Modifications à enregistrer",
                "تغييرات غير محفوظة",
              )
            : t("Saved revision", "Version enregistrée", "نسخة محفوظة")}{" "}
          · r{record.revision || 0}
        </Badge>
        <span className={s.contextState}>
          {record.lifecycle || "draft"} ·{" "}
          {family ? tr(family.name, locale) : record.kind}
        </span>
        <Button
          icon="Eye"
          disabled={busy}
          onClick={() => onNavigate("preview")}
        >
          <T v={["Preview", "Aperçu", "معاينة"]} />
        </Button>
      </div>
      <div className={s.workspaceGrid}>
        <aside
          className={s.rail}
          aria-label={t(
            "Dossier sections",
            "Sections du dossier",
            "أقسام الملف",
          )}
        >
          <nav>
            {DOSSIER_SECTIONS.map((group) => {
              const items = group.items.filter(([key]) => available.has(key));
              return items.length ? (
                <div className={s.railGroup} key={group.group[0]}>
                  <h3>{tr(group.group, locale)}</h3>
                  {items.map(([key, label, icon]) => (
                    <button
                      type="button"
                      key={key}
                      disabled={busy}
                      aria-current={active === key ? "page" : undefined}
                      onClick={() => {
                        setShowControls(false);
                        onNavigate(key);
                      }}
                    >
                      <Icon name={icon} size={17} />
                      <span>{tr(label, locale)}</span>
                    </button>
                  ))}
                </div>
              ) : null;
            })}
          </nav>
          <div className={s.railSearch}>
            <button
              type="button"
              aria-expanded={showControls}
              onClick={() => setShowControls((v) => !v)}
            >
              <Icon name="Search" size={16} />
              {t("Find a control", "Trouver un réglage", "البحث عن إعداد")}
            </button>
            <small>
              {catalog.length}{" "}
              {t(
                "accessible controls",
                "contrôles accessibles",
                "إعدادات متاحة",
              )}
            </small>
          </div>
        </aside>
        <main className={s.main} data-testid="dossier-working-editor">
          <header className={s.sectionHeading}>
            <div>
              <h2>
                {entry
                  ? tr(entry[1], locale)
                  : t("Saved preview", "Aperçu enregistré", "معاينة محفوظة")}
              </h2>
              <p>
                {record.title ||
                  t(
                    "New experience",
                    "Nouvelle expérience",
                    "تجربة جديدة",
                  )}{" "}
                · {language.toUpperCase()}
              </p>
            </div>
          </header>
          {showControls && (
            <section className={s.controlSearch}>
              <div className={s.actions}>
                <input
                  autoFocus
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label={t(
                    "Search every registered control",
                    "Rechercher dans tous les réglages",
                    "بحث في كل الإعدادات",
                  )}
                />
                <Button onClick={() => setShowControls(false)}>
                  <T v={["Close", "Fermer", "إغلاق"]} />
                </Button>
              </div>
              <div className={s.capabilities}>
                {visible.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    disabled={c.status === "legacy"}
                    onClick={() => {
                      setShowControls(false);
                      onLocate(c.path);
                    }}
                  >
                    <strong>{tr(c.label, locale)}</strong>
                    <code>{c.path}</code>
                    <small>
                      {c.status === "legacy"
                        ? t(
                            "Legacy definition retained",
                            "Définition ancienne conservée",
                            "تعريف سابق محفوظ",
                          )
                        : tr(
                            SECTION_LABELS[c.section] || [
                              c.section,
                              c.section,
                              c.section,
                            ],
                            locale,
                          )}
                    </small>
                  </button>
                ))}
              </div>
            </section>
          )}
          <section
            className={s.body}
            aria-label={entry ? tr(entry[1], locale) : "Preview"}
          >
            {active === "preview" ? (
              <SavedExperiencePreview
                record={record}
                language={language}
                dirty={dirty}
                onSave={onSave}
              />
            ) : (
              children
            )}
            {active === "media" && (
              <LanguageComparison
                record={record}
                readOnly={readOnly || busy}
                onChange={onChange}
              />
            )}
          </section>
        </main>
        <aside
          className={s.inspector}
          aria-label={t(
            "Context & dependencies",
            "Contexte & dépendances",
            "السياق والتبعيات",
          )}
        >
          {["experience", "design"].includes(active) && !dirty && (
            <section>
              <h3>
                {t(
                  "Saved experience preview",
                  "Aperçu enregistré de l’expérience",
                  "معاينة التجربة المحفوظة",
                )}
              </h3>
              <SavedExperiencePreview
                compact
                record={record}
                language={language}
                dirty={dirty}
                onSave={onSave}
              />
            </section>
          )}
          {active === "media" && (
            <section>
              <h3>
                {t("Edition cover", "Couverture de l’édition", "غلاف الإصدار")}{" "}
                · {language.toUpperCase()}
              </h3>
              <MediaArtwork id={effectiveCoverAssetId(data, language)} />
            </section>
          )}
          <section>
            <h3>
              <Icon name="Layers" size={17} />
              {t("Dossier context", "Contexte du dossier", "سياق الملف")}
            </h3>
            <dl>
              <dt>{t("Category", "Catégorie", "الفئة")}</dt>
              <dd>{family ? tr(family.name, locale) : record.kind}</dd>
              <dt>{t("Delivery", "Diffusion", "العرض")}</dt>
              <dd>{html ? "HTML / ZIP" : t("Native", "Native", "أصلي")}</dd>
              <dt>{t("Edition", "Édition", "الإصدار")}</dt>
              <dd>{language.toUpperCase()}</dd>
              <dt>{t("Revision", "Révision", "النسخة")}</dt>
              <dd>
                r{record.revision || 0} · {record.lifecycle || "draft"}
              </dd>
            </dl>
          </section>
          <section>
            <h3>
              <Icon name="Globe" size={17} />
              {t(
                "Language coverage",
                "Couverture linguistique",
                "تغطية اللغات",
              )}
            </h3>
            <div className={s.tableWrap}>
              <table className={s.denseTable}>
                <thead>
                  <tr>
                    <th>{t("Edition", "Édition", "الإصدار")}</th>
                    <th>HTML</th>
                    <th>{t("Cover", "Visuel", "غلاف")}</th>
                  </tr>
                </thead>
                <tbody>
                  {EDITION_LANGUAGES.map((l) => (
                    <tr key={l}>
                      <th>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onLanguage(l)}
                        >
                          {l.toUpperCase()}
                        </button>
                      </th>
                      <td>{text(packageForLocale(data, l).id) ? "✓" : "—"}</td>
                      <td>
                        {localizedCoverAssetId(data, l)
                          ? t("Dedicated", "Dédié", "خاص")
                          : effectiveCoverAssetId(data, l)
                            ? t("Shared", "Commun", "مشترك")
                            : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              {t(
                "Each HTML package belongs to one language. A shared cover is used only without a dedicated visual.",
                "Chaque package HTML appartient à une langue. La couverture commune intervient uniquement sans visuel dédié.",
                "كل حزمة HTML خاصة بلغة. يستخدم الغلاف المشترك فقط عند غياب غلاف خاص.",
              )}
            </p>
          </section>
          <section>
            <h3>
              <Icon name="GitBranch" size={17} />
              {t("Dependencies", "Dépendances", "التبعيات")}
            </h3>
            {html && (
              <p>
                <code>{text(pkg.id)}</code>
              </p>
            )}
            <p>
              {t(
                "Shared metadata → language content → checks → editorial review → publication",
                "Paramètres partagés → contenu localisé → contrôles → revue → publication",
                "الإعدادات المشتركة ← المحتوى المترجم ← الفحوص ← المراجعة ← النشر",
              )}
            </p>
            {html && (
              <div className={s.inactive}>
                {t(
                  "Native settings are retained. HTML uses its own authored interactions.",
                  "Réglages natifs conservés. Le HTML utilise ses interactions rédigées.",
                  "الإعدادات الأصلية محفوظة. يستخدم HTML تفاعلاته الخاصة.",
                )}
              </div>
            )}
          </section>
          <section>
            <h3>
              <Icon name="ListChecks" size={17} />
              {t(
                "Pending changes",
                "Modifications en attente",
                "التغييرات المعلقة",
              )}{" "}
              <Badge>{dirty ? changes.length : 0}</Badge>
            </h3>
            {dirty && changes.length ? (
              <ul className={s.changeList}>
                {changes.slice(0, 12).map(({ path }) => (
                  <li key={path}>
                    <button type="button" onClick={() => onLocate(path)}>
                      {path}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                {dirty
                  ? t(
                      "Draft not yet saved",
                      "Brouillon non enregistré",
                      "مسودة غير محفوظة",
                    )
                  : t(
                      "The working revision is saved.",
                      "La version de travail est enregistrée.",
                      "نسخة العمل محفوظة.",
                    )}
              </p>
            )}
            <p>
              {t(
                "Saving does not replace public editions.",
                "Enregistrer ne remplace pas les éditions publiques.",
                "الحفظ لا يستبدل الإصدارات العامة.",
              )}
            </p>
          </section>
          <section>
            <h3>
              <Icon name="ShieldCheck" size={17} />
              {t("Your permissions", "Vos permissions", "صلاحياتك")}
            </h3>
            <p>
              {t("Edit", "Modifier", "تعديل")}:{" "}
              {boot.actor.rights.manage ? "✓" : "—"} ·{" "}
              {t("Publish", "Publier", "نشر")}:{" "}
              {boot.actor.rights.publish ? "✓" : "—"}
            </p>
            <Button onClick={() => onNavigate("history")}>
              <T
                v={[
                  "Versions & recovery",
                  "Versions & récupération",
                  "النسخ والاستعادة",
                ]}
              />
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
}
function LanguageComparison({
  record,
  readOnly,
  onChange,
}: {
  record: Partial<DceRecord>;
  readOnly: boolean;
  onChange: (p: Data) => void;
}) {
  const { locale } = useUI(),
    family = familyByKey(record.family || ""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0),
    [copySource, setCopySource] = useState<Locale>("fr");
  const cells = localizedCells(record, family).filter(
    (c) =>
      !search ||
      [c.path, ...c.label]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <section className={s.translationMatrix}>
      <h3>
        {tr(
          [
            "Translations & metadata",
            "Traductions & métadonnées",
            "الترجمات والبيانات",
          ],
          locale,
        )}
      </h3>
      <input
        type="search"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(0);
        }}
        aria-label={tr(
          [
            "Search translated fields",
            "Rechercher un champ traduit",
            "بحث في الحقول المترجمة",
          ],
          locale,
        )}
      />
      <label>
        {tr(
          ["Copy source", "Langue source de copie", "لغة مصدر النسخ"],
          locale,
        )}{" "}
        <select
          value={copySource}
          onChange={(e) => setCopySource(e.target.value as Locale)}
        >
          {EDITION_LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l.toUpperCase()}
            </option>
          ))}
        </select>
      </label>
      <div className={s.tableWrap}>
        <table className={s.denseTable}>
          <thead>
            <tr>
              <th>{tr(["Field", "Champ", "الحقل"], locale)}</th>
              {EDITION_LANGUAGES.map((l) => (
                <th key={l}>{l.toUpperCase()}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.slice(page * 12, page * 12 + 12).map((cell) => (
              <tr key={cell.path}>
                <th>
                  {tr(cell.label, locale)}
                  <small>
                    {tr(["Per language", "Par langue", "حسب اللغة"], locale)}
                  </small>
                </th>
                {EDITION_LANGUAGES.map((l) => (
                  <td key={l}>
                    <textarea
                      aria-label={
                        tr(cell.label, locale) + " · " + l.toUpperCase()
                      }
                      dir={l === "ar" ? "rtl" : "ltr"}
                      lang={l}
                      disabled={readOnly}
                      value={cell.values[l] || ""}
                      onChange={(e) =>
                        onChange(
                          translatedPatch(
                            object(record.data),
                            cell.path,
                            l,
                            e.target.value,
                          ),
                        )
                      }
                    />
                    {l !== copySource && (
                      <Button
                        disabled={readOnly || !cell.values[copySource]}
                        onClick={() => {
                          if (
                            cell.values[l] &&
                            !confirm(
                              tr(
                                [
                                  "Replace this authored translation?",
                                  "Remplacer cette traduction rédigée ?",
                                  "استبدال هذه الترجمة؟",
                                ],
                                locale,
                              ),
                            )
                          )
                            return;
                          onChange(
                            translatedPatch(
                              object(record.data),
                              cell.path,
                              l,
                              cell.values[copySource],
                            ),
                          );
                        }}
                      >
                        <T
                          v={["Copy source", "Copier la source", "نسخ المصدر"]}
                        />
                      </Button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={s.actions}>
        <Button disabled={!page} onClick={() => setPage((p) => p - 1)}>
          ←
        </Button>
        <span>
          {page + 1} / {Math.max(1, Math.ceil(cells.length / 12))}
        </span>
        <Button
          disabled={(page + 1) * 12 >= cells.length}
          onClick={() => setPage((p) => p + 1)}
        >
          →
        </Button>
      </div>
    </section>
  );
}
export function SavedExperiencePreview({
  compact = false,
  record,
  language,
  dirty,
  onSave,
}: {
  compact?: boolean;
  record: Partial<DceRecord>;
  language: Locale;
  dirty: boolean;
  onSave: () => Promise<DceRecord | undefined>;
}) {
  const { locale, preview } = useUI(),
    t = (en: string, fr: string, ar: string) => tr([en, fr, ar], locale);
  const ref = packageForLocale(object(record.data), language),
    html = isHtmlDelivery(object(record.data), language),
    [url, setUrl] = useState(""),
    [error, setError] = useState(""),
    [reload, setReload] = useState(0),
    [bindings, setBindings] = useState<Data | null>(null);
  useEffect(() => {
    let live = true;
    setUrl("");
    setError("");
    setBindings(null);
    if (dirty) return;
    if (!html) {
      if (record.id)
        void mutate<any>({ action: "preview", id: record.id, locale: language })
          .then((r) => {
            if (live) setBindings(r.bindings);
          })
          .catch((e) => {
            if (live) setError(e.message);
          });
      return () => {
        live = false;
      };
    }
    if (!text(ref.id)) {
      setError("INTERACTIVE_PACKAGE_REQUIRED_FOR_LOCALE");
      return;
    }

    fetch(
      "/api/angelcare-marketplace/admin/digital-customer-experience/interactive-package?" +
        new URLSearchParams({ operation: "info", id: text(ref.id) }),
      { credentials: "same-origin", cache: "no-store" },
    )
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw Error(b.error || "PREVIEW_UNAVAILABLE");
        return b.data;
      })
      .then((r) => {
        if (live) setUrl(r.previewUrl);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [
    record.id,
    record.revision,
    ref.id,
    ref.checksum,
    language,
    html,
    dirty,
    reload,
  ]);
  return (
    <div className={`${s.gate} ${compact ? s.compactPreview : ""}`}>
      <div className={s.actions}>
        <h2>
          {t(
            "Saved experience preview",
            "Aperçu de l’expérience enregistrée",
            "معاينة التجربة المحفوظة",
          )}
        </h2>
        {!html && (
          <Button
            disabled={!record.id || dirty}
            onClick={() => preview(record.id!, undefined, language)}
          >
            <T
              v={[
                "Open full saved preview",
                "Ouvrir l’aperçu complet",
                "فتح المعاينة الكاملة",
              ]}
            />
          </Button>
        )}
      </div>
      {dirty ? (
        <div className={s.notice}>
          <p>
            {t(
              "Save to preview the exact server revision.",
              "Enregistrez pour prévisualiser la version serveur exacte.",
              "احفظ لمعاينة نسخة الخادم الدقيقة.",
            )}
          </p>
          <Button kind="primary" onClick={onSave}>
            <T
              v={[
                "Save & refresh preview",
                "Enregistrer et actualiser",
                "حفظ وتحديث المعاينة",
              ]}
            />
          </Button>
        </div>
      ) : html ? (
        error ? (
          <div className={s.error} role="alert">
            {error}
            <Button onClick={() => setReload((n) => n + 1)}>
              <T v={["Retry", "Réessayer", "إعادة المحاولة"]} />
            </Button>
          </div>
        ) : url ? (
          <iframe
            title={t(
              "Isolated HTML experience",
              "Expérience HTML isolée",
              "تجربة HTML معزولة",
            )}
            className={s.preview}
            src={url}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
          />
        ) : (
          <p role="status">
            {t(
              "Loading protected HTML preview…",
              "Chargement de l’aperçu HTML protégé…",
              "تحميل المعاينة المحمية…",
            )}
          </p>
        )
      ) : error ? (
        <div role="alert" className={s.error}>
          {error}
        </div>
      ) : !bindings ? (
        <p role="status">…</p>
      ) : (
        <Suspense fallback={<p>…</p>}>
          <RuntimePreview
            record={record as DceRecord}
            locale={language}
            device="desktop"
            bindings={bindings}
          />
        </Suspense>
      )}
    </div>
  );
}
