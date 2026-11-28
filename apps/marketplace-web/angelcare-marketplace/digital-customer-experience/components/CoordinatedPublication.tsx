"use client";
import { useMemo, useState, type ReactNode } from "react";
import { EDITION_LANGUAGES } from "../dossier-workspace-contract";
import { packageForLocale, isHtmlDelivery } from "../delivery-contract";
import { effectiveCoverAssetId } from "../cover-contract";
import {
  object,
  text,
  tr,
  type DceRecord,
  type Locale,
  type Tri,
} from "../types";
import { worldTimeZone, zonedDateInput } from "../management";
import {
  Badge,
  Button,
  Icon,
  T,
  useQuery,
  useReceiptMutation,
  useUI,
} from "./ui";
import { MediaArtwork } from "./MultilingualCoverStudio";
import { useDossierAction } from "./DossierActions";
import s from "./dossier-workspace.module.css";
export function CoordinatedPublication({
  record,
  language,
  dirty,
  readOnly,
  onBusy,
  onLocate,
  comparison,
}: {
  record: Partial<DceRecord>;
  language: Locale;
  dirty: boolean;
  readOnly: boolean;
  onBusy?: (v: boolean) => void;
  onLocate?: (path: string) => void;
  comparison?: ReactNode;
}) {
  const { locale, boot, notify } = useUI(),
    t = (en: string, fr: string, ar: string) => tr([en, fr, ar], locale),
    data = object(record.data);
  const [selected, setSelected] = useState<Locale[]>([language]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [receipt, setReceipt] = useState<any>(null),
    [date, setDate] = useState(""),
    [timing, setTiming] = useState("now");
  const q = useQuery<any>(
      record.id
        ? {
            op: "master_workspace_preflight",
            id: record.id,
            revision: record.revision,
          }
        : { op: "master_workspace_status" },
      { rows: [], revision: 0 },
    ),
    runtime = useQuery<any>(
      { op: "master_workspace_status" },
      { groupedEditions: false },
    ),
    policy = useQuery<any>(
      { op: "creation_status" },
      { independentReview: true, atomicPublish: false },
    ),
    mutate = useReceiptMutation();
  const rows = selected.map((l) =>
      q.value.rows.find((r: any) => r.locale === l),
    ),
    current = q.value.revision === record.revision && !dirty,
    valid =
      !!selected.length &&
      current &&
      rows.every((r: any) => r?.validation?.valid),
    approved = valid && rows.every((r: any) => r?.approvalCurrent),
    canDirect =
      !policy.loading &&
      !policy.error &&
      !policy.value.independentReview &&
      policy.value.atomicPublish,
    enabled =
      runtime.value.groupedEditions === true &&
      !runtime.error &&
      !runtime.loading,
    operation =
      timing === "schedule"
        ? "schedule"
        : canDirect
          ? "direct_publish"
          : "release",
    canPublish =
      enabled &&
      valid &&
      !busy &&
      !q.loading &&
      !q.error &&
      boot.actor.rights.publish &&
      (operation === "direct_publish" || approved) &&
      (timing !== "schedule" || !!date);
  async function execute(operation: string) {
    if (busy || dirty || !current || !enabled || !selected.length) return;
    setBusy(true);
    onBusy?.(true);
    setError("");
    setReceipt(null);
    try {
      const scheduledAt =
        operation === "schedule"
          ? zonedDateInput(date, worldTimeZone(boot.settings))
          : undefined;
      const result = await mutate<any>({
        action: "master_editions_batch",
        operation,
        id: record.id,
        revision: record.revision,
        locales: selected,
        ...(scheduledAt ? { scheduledAt } : {}),
      });
      setReceipt(result);
      q.reload();
      notify(
        t(
          "Selected editions updated together.",
          "Éditions sélectionnées mises à jour ensemble.",
          "تم تحديث الإصدارات المحددة معاً.",
        ),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }
  const action = useMemo(
    () => ({
      label:
        (timing === "schedule"
          ? t(
              "Schedule selected editions",
              "Planifier les éditions sélectionnées",
              "جدولة الإصدارات المحددة",
            )
          : t(
              "Publish selected editions",
              "Publier les éditions sélectionnées",
              "نشر الإصدارات المحددة",
            )) +
        " (" +
        selected.length +
        ")",
      disabled: !canPublish,
      run: () => execute(operation),
      count: selected.length,
    }),
    [selected, canPublish, operation, record.id, record.revision, timing, date],
  );
  useDossierAction(action);
  const conditions: [boolean, Tri][] = [
    [
      !dirty,
      [
        "Working revision saved",
        "Version de travail enregistrée",
        "نسخة العمل محفوظة",
      ],
    ],
    [
      valid,
      [
        "Every selected edition passes its checks",
        "Chaque édition sélectionnée passe ses contrôles",
        "كل إصدار محدد يجتاز فحوصه",
      ],
    ],
    [
      boot.actor.rights.publish,
      [
        "Native publishing permission",
        "Permission native de publication",
        "إذن النشر الأصلي",
      ],
    ],
    [
      canDirect || approved,
      [
        "Current editorial approval / applicable publication policy",
        "Approbation actuelle / politique de publication applicable",
        "اعتماد حالي وسياسة نشر مطبقة",
      ],
    ],
    [
      enabled,
      [
        "Coordinated database transaction available",
        "Transaction coordonnée disponible",
        "معاملة منسقة متاحة",
      ],
    ],
  ];
  return (
    <section
      className={s.editionMatrix}
      aria-busy={busy || q.loading}
      data-testid="coordinated-edition-publication"
    >
      <p>
        {t(
          "Choose editions, compare changes and publish them together. Each language retains its own content, approval and immutable releases.",
          "Choisissez les éditions, comparez les changements et publiez-les ensemble. Chaque langue conserve son contenu, son approbation et ses versions immuables.",
          "اختر الإصدارات وقارن التغييرات وانشرها معاً. تحتفظ كل لغة بمحتواها واعتمادها وإصداراتها الثابتة.",
        )}
      </p>
      {error && (
        <div className={s.error} role="alert">
          {error}
          <p>
            {t(
              "The operation is not accepted until its receipt is returned. Retrying the same selection retains its request receipt.",
              "L’opération n’est pas acceptée sans son reçu. Une relance de la même sélection réutilise le reçu de requête.",
              "لا تقبل العملية دون إيصال. إعادة نفس التحديد تستخدم إيصال الطلب نفسه.",
            )}
          </p>
        </div>
      )}
      {q.error && (
        <div className={s.error} role="alert">
          {q.error}
          <Button onClick={q.reload}>
            <T v={["Retry checks", "Relancer les contrôles", "إعادة الفحص"]} />
          </Button>
        </div>
      )}
      {!enabled && !runtime.loading && (
        <div className={s.notice} role="status">
          {t(
            "Coordinated publication is awaiting database activation. Existing individual operations remain available below.",
            "La publication coordonnée attend l’activation de la base. Les opérations individuelles existantes restent disponibles ci-dessous.",
            "النشر المنسق ينتظر تفعيل قاعدة البيانات. تبقى العمليات الفردية الحالية متاحة أدناه.",
          )}
        </div>
      )}
      <div className={s.tableWrap}>
        <table className={s.denseTable}>
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  checked={selected.length === 3}
                  disabled={busy}
                  aria-label={t(
                    "Select all editions",
                    "Sélectionner toutes les éditions",
                    "تحديد كل الإصدارات",
                  )}
                  onChange={(e) =>
                    setSelected(e.target.checked ? [...EDITION_LANGUAGES] : [])
                  }
                />
              </th>
              <th>{t("Edition", "Édition", "الإصدار")}</th>
              <th>{t("Source", "Source", "المصدر")}</th>
              <th>{t("Cover", "Couverture", "غلاف")}</th>
              <th>{t("Checks", "Contrôles", "فحوص")}</th>
              <th>{t("Review", "Revue", "مراجعة")}</th>
              <th>{t("Public edition", "Édition publique", "إصدار عام")}</th>
            </tr>
          </thead>
          <tbody>
            {EDITION_LANGUAGES.map((l) => {
              const row = q.value.rows.find((r: any) => r.locale === l),
                pkg = packageForLocale(data, l);
              return (
                <tr key={l}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={l.toUpperCase()}
                      disabled={busy}
                      checked={selected.includes(l)}
                      onChange={(e) =>
                        setSelected((xs) =>
                          EDITION_LANGUAGES.filter((x) =>
                            x === l ? e.target.checked : xs.includes(x),
                          ),
                        )
                      }
                    />
                  </td>
                  <th>
                    {l.toUpperCase()}
                    <small dir={l === "ar" ? "rtl" : "ltr"}>
                      {text(object(object(data.locales)[l]).title) || "—"}
                    </small>
                  </th>
                  <td>
                    {isHtmlDelivery(data, l) ? (
                      <>
                        <strong>HTML / ZIP</strong>
                        <small>{text(pkg.id) || "—"}</small>
                      </>
                    ) : (
                      t("Native content", "Contenu natif", "محتوى أصلي")
                    )}
                  </td>
                  <td>
                    <div className={s.matrixArtwork}>
                      <MediaArtwork id={effectiveCoverAssetId(data, l)} />
                    </div>
                  </td>
                  <td>
                    <Badge
                      tone={
                        current && row?.validation?.valid ? "green" : "orange"
                      }
                    >
                      {!current
                        ? t("Save first", "À enregistrer", "احفظ أولاً")
                        : row?.validation?.valid
                          ? t("Passed", "Validés", "ناجحة")
                          : row?.validation
                            ? String(row.validation.errors?.length || 0) +
                              " " +
                              t("blocking", "blocages", "عوائق")
                            : "…"}
                    </Badge>
                  </td>
                  <td>
                    {row?.approvalCurrent
                      ? t("Approved", "Approuvée", "معتمد")
                      : row?.state || "—"}
                  </td>
                  <td>
                    {row?.activeReleaseId ? (
                      <>
                        <Badge tone="green">
                          {t("Live", "Publiée", "منشور")}
                        </Badge>
                        <small>{row.activeReleaseId}</small>
                      </>
                    ) : (
                      t("None", "Aucune", "لا يوجد")
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className={s.actions}>
        <Button
          disabled={!valid || !enabled || busy || !boot.actor.rights.manage}
          onClick={() => void execute("review")}
        >
          <T
            v={[
              "Submit selection for review",
              "Soumettre la sélection en revue",
              "تقديم المحدد للمراجعة",
            ]}
          />
        </Button>
        <Button
          disabled={
            !valid ||
            !enabled ||
            busy ||
            !boot.actor.rights.publish ||
            !rows.every((r: any) => r?.state === "review")
          }
          onClick={() => void execute("approve")}
        >
          <T
            v={[
              "Approve selected editions",
              "Approuver les éditions sélectionnées",
              "اعتماد الإصدارات المحددة",
            ]}
          />
        </Button>
        <Button disabled={busy || dirty} onClick={q.reload}>
          <T
            v={[
              "Recheck selection",
              "Revérifier la sélection",
              "إعادة فحص المحدد",
            ]}
          />
        </Button>
      </div>
      <div className={s.editionColumns}>
        <div className={s.editionPanel}>
          <h3>
            {t(
              "Differences before publication",
              "Différences avant publication",
              "الفروق قبل النشر",
            )}
          </h3>
          {comparison}
          <p>
            {t(
              "Saving prepares a draft. Current public editions keep their content until this operation succeeds.",
              "Enregistrer prépare le brouillon. Les éditions publiques conservent leur contenu jusqu’au succès de cette opération.",
              "الحفظ يحضر المسودة. تبقى الإصدارات العامة كما هي حتى نجاح العملية.",
            )}
          </p>
        </div>
        <div className={s.editionPanel}>
          <h3>
            {t(
              "Publication conditions",
              "Conditions de publication",
              "شروط النشر",
            )}
          </h3>
          <ul className={s.editionChecks}>
            {conditions.map(([ok, label]) => (
              <li key={label[0]}>
                <Icon name={ok ? "CircleCheck" : "CircleDashed"} size={16} />
                {tr(label, locale)}
              </li>
            ))}
          </ul>
          <p>
            {t(
              "Independent review and blocking editorial tasks remain authoritative. An approval for previous content is not reused for changed content.",
              "La revue indépendante et les tâches bloquantes restent applicables. Une approbation antérieure ne valide pas un contenu modifié.",
              "تبقى المراجعة المستقلة والمهام المانعة ملزمة. لا يعتمد المحتوى المعدل باعتماد سابق.",
            )}
          </p>
          <Button onClick={() => onLocate?.("team")}>
            <T v={["Team & review", "Équipe & revue", "الفريق والمراجعة"]} />
          </Button>
        </div>
      </div>
      <div className={s.editionColumns}>
        <div className={s.editionPanel}>
          <h3>
            {t(
              "Schedule & availability",
              "Planification & disponibilité",
              "الجدولة والتوفر",
            )}
          </h3>
          <label>
            <input
              type="radio"
              name="edition-timing"
              value="now"
              checked={timing === "now"}
              disabled={busy}
              onChange={() => setTiming("now")}
            />
            {t("Publish now", "Publier maintenant", "النشر الآن")}
          </label>
          <label>
            <input
              type="radio"
              name="edition-timing"
              value="schedule"
              checked={timing === "schedule"}
              disabled={busy}
              onChange={() => setTiming("schedule")}
            />
            {t("Schedule", "Planifier", "جدولة")}
          </label>
          <p>{worldTimeZone(boot.settings)}</p>
          {timing === "schedule" && (
            <input
              type="datetime-local"
              aria-label={t(
                "Scheduled publication time",
                "Date de publication",
                "تاريخ النشر",
              )}
              disabled={busy}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          )}
        </div>
        <div className={s.editionPanel}>
          <h3>
            {t(
              "Versions & recovery",
              "Versions & récupération",
              "النسخ والاستعادة",
            )}
          </h3>
          <p>
            {t(
              "Each selected language receives its own release and evidence. All selected operations commit together. Existing snapshots remain available in history.",
              "Chaque langue sélectionnée garde sa version et ses preuves. Les opérations sélectionnées sont validées ensemble. Les instantanés existants restent dans l’historique.",
              "لكل لغة إصدارها وأدلتها. تعتمد العمليات المحددة معاً. تبقى النسخ السابقة في السجل.",
            )}
          </p>
        </div>
      </div>
      {receipt && (
        <div className={s.editionReceipt} role="status">
          <strong>
            {t(
              "Operation recorded",
              "Opération enregistrée",
              "تم تسجيل العملية",
            )}
          </strong>{" "}
          · {receipt.operation} ·{" "}
          {receipt.results?.map((r: any) => r.locale.toUpperCase()).join(" + ")}
          <p>
            <code>{receipt.receipt}</code>
          </p>
        </div>
      )}
    </section>
  );
}
