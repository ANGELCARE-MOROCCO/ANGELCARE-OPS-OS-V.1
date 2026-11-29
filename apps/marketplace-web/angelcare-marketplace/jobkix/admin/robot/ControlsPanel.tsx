"use client";
import { useState } from "react";
import { SlidersHorizontal, RotateCcw, LockKeyhole } from "lucide-react";
import {
  registry,
  record,
  defaults,
  type Data,
} from "../../supply/robot/contracts";
import { text, copy } from "./api";
import { css } from "./shared";
const pool = new Set([
  "globalPause",
  "browserSlots",
  "httpSlots",
  "perDomainSlots",
  "leaseSeconds",
  "heartbeatSeconds",
]);
const labels: Record<string, [string, string]> = {
  globalPause: ["Pause générale", "إيقاف عام مؤقت"],
  browserSlots: ["Navigateurs simultanés", "المتصفحات المتزامنة"],
  httpSlots: ["Tâches HTTP simultanées", "مهام HTTP المتزامنة"],
  perDomainSlots: ["Concurrence par domaine", "التزامن لكل نطاق"],
  sliceSeconds: [
    "Tranche de traitement · secondes",
    "مدة دفعة المعالجة · ثانية",
  ],
  actionTimeoutMs: ["Délai par action · ms", "مهلة الإجراء · مللي ثانية"],
  leaseSeconds: ["Bail de tâche · secondes", "مدة حجز المهمة · ثانية"],
  heartbeatSeconds: ["Signal de vie · secondes", "فاصل إشارة الحالة · ثانية"],
  retryLimit: ["Nombre de nouvelles tentatives", "عدد المحاولات الإضافية"],
  backoffSeconds: [
    "Attente avant réessai · secondes",
    "الانتظار قبل إعادة المحاولة · ثانية",
  ],
  paceMs: ["Espacement des actions · ms", "الفاصل بين الإجراءات · مللي ثانية"],
  viewportWidth: ["Largeur du navigateur · px", "عرض المتصفح · بكسل"],
  viewportHeight: ["Hauteur du navigateur · px", "ارتفاع المتصفح · بكسل"],
  frameRate: [
    "Images du direct · par seconde",
    "إطارات العرض المباشر · في الثانية",
  ],
  sessionIdleMinutes: [
    "Expiration inactive · minutes",
    "انتهاء الجلسة الخاملة · دقيقة",
  ],
  maxPages: [
    "Budget total de pages · facultatif",
    "ميزانية الصفحات الإجمالية · اختيارية",
  ],
  maxResults: [
    "Budget total de résultats · facultatif",
    "ميزانية النتائج الإجمالية · اختيارية",
  ],
  maxMinutes: [
    "Durée totale · minutes facultatives",
    "المدة الإجمالية · دقائق اختيارية",
  ],
  evidenceDays: ["Conservation des preuves · jours", "الاحتفاظ بالأدلة · يوم"],
  evidenceLimitMB: ["Stockage des preuves · Mo", "مساحة الأدلة · ميغابايت"],
  duplicateThreshold: [
    "Seuil des doublons candidats · %",
    "عتبة التشابه للمراجعة · %",
  ],
  screenshotOnError: ["Capture lors des erreurs", "لقطة عند حدوث خطأ"],
  recordHtml: ["Conserver les preuves HTML", "الاحتفاظ بأدلة HTML"],
  locale: ["Langue du navigateur", "لغة المتصفح"],
  timezone: ["Fuseau du navigateur", "المنطقة الزمنية للمتصفح"],
};
export function ControlsPanel({
  value,
  onChange,
  locale,
  overrides = false,
  effective = {},
  disabled = false,
}: {
  value: Data;
  onChange: (v: Data) => void;
  locale: string;
  overrides?: boolean;
  effective?: Data;
  disabled?: boolean;
}) {
  const groups = [
      ...new Set(Object.values(registry.settings).map((v) => v.group)),
    ],
    [group, setGroup] = useState<string>(groups[0]);
  const inherited = { ...defaults(), ...effective };
  return (
    <div>
      <div className={css.sectionList}>
        {groups.map((g) => (
          <button
            key={g}
            onClick={() => setGroup(g)}
            aria-pressed={group === g}
          >
            {g}
          </button>
        ))}
      </div>
      <div className={css.settingsGrid}>
        {Object.entries(registry.settings)
          .filter(([, s]) => s.group === group)
          .map(([key, raw]) => {
            const spec = raw as Data,
              own = Object.prototype.hasOwnProperty.call(value, key),
              locked = overrides && pool.has(key),
              v = own ? value[key] : inherited[key],
              label = labels[key],
              set = (next: unknown) => onChange({ ...value, [key]: next });
            return (
              <section key={key} className={css.setting}>
                <strong>
                  {label
                    ? copy(
                        locale,
                        key.replace(/([A-Z])/g, " $1"),
                        label[0],
                        label[1],
                      )
                    : key}
                </strong>
                {overrides ? (
                  <label className={css.check}>
                    <input
                      type="checkbox"
                      checked={own && !locked}
                      disabled={disabled || locked}
                      onChange={(e) => {
                        const next = { ...value };
                        if (e.target.checked) next[key] = v;
                        else delete next[key];
                        onChange(next);
                      }}
                    />
                    {copy(
                      locale,
                      "Override inherited value",
                      "Personnaliser la valeur héritée",
                      "تخصيص القيمة الموروثة",
                    )}
                  </label>
                ) : null}
                <div style={{ marginTop: 8 }}>
                  {spec.type === "boolean" ? (
                    <label className={css.check}>
                      <input
                        type="checkbox"
                        checked={v === true}
                        disabled={disabled || locked || (overrides && !own)}
                        onChange={(e) => set(e.target.checked)}
                      />
                      {copy(
                        locale,
                        v ? "Enabled" : "Disabled",
                        v ? "Activé" : "Désactivé",
                        v ? "مفعّل" : "معطّل",
                      )}
                    </label>
                  ) : (
                    <input
                      aria-label={key}
                      type={spec.type === "string" ? "text" : "number"}
                      min={Number(spec.min) || undefined}
                      max={Number(spec.max) || undefined}
                      step={1}
                      value={v === null ? "" : text(v)}
                      placeholder={
                        spec.type === "nullableInteger"
                          ? copy(
                              locale,
                              "No cumulative quota",
                              "Sans quota cumulatif",
                              "بلا حصة تراكمية",
                            )
                          : undefined
                      }
                      disabled={disabled || locked || (overrides && !own)}
                      onChange={(e) =>
                        set(
                          spec.type === "string"
                            ? e.target.value
                            : e.target.value === "" &&
                                spec.type === "nullableInteger"
                              ? null
                              : Number(e.target.value),
                        )
                      }
                    />
                  )}
                </div>
                <p>{text(spec.description)}</p>
                <small>
                  {locked ? (
                    <>
                      <LockKeyhole size={10} />{" "}
                      {copy(
                        locale,
                        "Pool control — edit globally",
                        "Réglage du pool — modifier globalement",
                        "إعداد عام لمجموعة العمال",
                      )}
                    </>
                  ) : (
                    <>
                      {copy(
                        locale,
                        own ? "Configured" : "Inherited",
                        own ? "Configuré" : "Hérité",
                        own ? "مخصّص" : "موروث",
                      )}{" "}
                      ·{" "}
                      {spec.min !== undefined
                        ? `${spec.min}–${spec.max}`
                        : text(spec.type)}
                    </>
                  )}
                </small>
              </section>
            );
          })}
      </div>
      <div className={css.noticeLine} style={{ marginTop: 14 }}>
        <SlidersHorizontal size={14} />
        {copy(
          locale,
          "Transport bounds and processing slices never discard remaining collection work. Human publication approval stays mandatory.",
          "Les limites de transport et les tranches de traitement ne suppriment jamais le travail restant. La validation humaine reste obligatoire.",
          "حدود النقل ودفعات المعالجة لا تلغي العمل المتبقي. تظل الموافقة البشرية على النشر إلزامية.",
        )}
      </div>
      {!overrides ? (
        <button
          className={css.secondary}
          disabled={disabled}
          onClick={() => onChange(defaults())}
        >
          <RotateCcw size={13} />
          {copy(
            locale,
            "Restore documented defaults",
            "Rétablir les valeurs documentées",
            "استعادة القيم الافتراضية الموثّقة",
          )}
        </button>
      ) : null}
    </div>
  );
}
