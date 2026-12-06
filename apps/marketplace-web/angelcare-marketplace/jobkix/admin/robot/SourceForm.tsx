"use client";
import { useState } from "react";
import { Save, ShieldCheck } from "lucide-react";
import { record, type Data } from "../../supply/robot/contracts";
import { command, text, lines, list, copy } from "./api";
import { Field, Notice, css } from "./shared";
export function SourceForm({
  initial = {},
  locale,
  onSaved,
}: {
  initial?: Data;
  locale: string;
  onSaved: (r: Data) => void;
}) {
  const [value, setValue] = useState<Data>({
      ...initial,
      name: initial.name || "",
      endpoint: initial.endpoint || "",
      country: initial.country || "",
      approved: initial.approved === true,
      enabled: initial.enabled === true,
      publicationMode:
        initial.publication_mode || initial.publicationMode || "metadata",
      config: record(initial.config),
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  const set = (k: string, v: unknown) => setValue((x) => ({ ...x, [k]: v })),
    conf = record(value.config),
    config = (k: string, v: unknown) =>
      setValue((x) => ({ ...x, config: { ...record(x.config), [k]: v } }));
  async function save() {
    setBusy(true);
    setError(undefined);
    try {
      const r = await command({
        action: "source.save",
        source: {
          ...value,
          id: initial.id || null,
          kind: "browser",
          expectedVersion: Number(initial.version || 0),
        },
      });
      onSaved({ ...value, ...r, publication_mode: value.publicationMode });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Notice error={error} />
      <div className={css.form}>
        <Field
          label={copy(locale, "Source name", "Nom de la source", "اسم المصدر")}
        >
          <input
            value={text(value.name)}
            onChange={(e) => set("name", e.target.value)}
          />
        </Field>
        <Field
          label={copy(
            locale,
            "Starting website URL",
            "Adresse du site",
            "رابط الموقع",
          )}
        >
          <input
            type="url"
            dir="ltr"
            placeholder="https://…"
            value={text(value.endpoint)}
            onChange={(e) => set("endpoint", e.target.value)}
          />
        </Field>
        <Field
          label={copy(
            locale,
            "Additional permitted domains",
            "Domaines supplémentaires autorisés",
            "النطاقات الإضافية المسموح بها",
          )}
          hint={copy(
            locale,
            "One domain per line. Recipe destinations must remain within approved scope.",
            "Un domaine par ligne. Les destinations de la recette doivent rester dans ce périmètre.",
            "نطاق واحد في كل سطر. يجب أن تبقى وجهات الوصفة ضمن النطاق المعتمد.",
          )}
        >
          <textarea
            rows={3}
            dir="ltr"
            value={lines(conf.allowedDomains)}
            onChange={(e) => config("allowedDomains", list(e.target.value))}
          />
        </Field>
        <Field
          label={copy(
            locale,
            "Official application domains",
            "Domaines officiels de candidature",
            "النطاقات الرسمية للتقديم",
          )}
          hint={copy(
            locale,
            "Required by the existing publication gate.",
            "Exigés par les contrôles de publication existants.",
            "تستخدمها ضوابط النشر الحالية.",
          )}
        >
          <textarea
            rows={3}
            dir="ltr"
            value={lines(conf.officialApplyHosts)}
            onChange={(e) => config("officialApplyHosts", list(e.target.value))}
          />
        </Field>
        <Field
          label={copy(
            locale,
            "Manual authentication POST routes",
            "Routes POST d’authentification manuelle",
            "روابط POST للمصادقة اليدوية",
          )}
          hint={copy(
            locale,
            "Optional reviewed path globs, one per line. Available only while an operator has manual control.",
            "Motifs de chemins autorisés, un par ligne. Disponibles uniquement sous contrôle manuel.",
            "أنماط مسارات معتمدة، نمط لكل سطر. متاحة فقط أثناء التحكم اليدوي.",
          )}
        >
          <textarea
            dir="ltr"
            rows={3}
            value={lines(conf.authenticationPostRoutes)}
            onChange={(e) =>
              config("authenticationPostRoutes", list(e.target.value))
            }
          />
        </Field>
        <Field
          label={copy(
            locale,
            "Administrative country · optional",
            "Pays administratif · facultatif",
            "البلد الإداري · اختياري",
          )}
          hint={copy(
            locale,
            "Does not prove where an offer is located. Leave blank for a global source.",
            "Ne prouve pas la localisation d’une offre. Laisser vide pour une source mondiale.",
            "لا يُثبت موقع الوظيفة. اتركه فارغاً للمصدر العالمي.",
          )}
        >
          <input
            maxLength={2}
            value={text(value.country)}
            placeholder="MA / FR / …"
            onChange={(e) => set("country", e.target.value.toUpperCase())}
          />
        </Field>
        <Field label={copy(locale, "Freshness in days (0 = disabled)", "Fraîcheur en jours (0 = désactivée)", "حداثة المصدر بالأيام (0 = معطّلة)")}>
          <input type="number" min="0" max="365" value={Number(conf.publicationFreshnessDays??60)}
            onChange={event => config("publicationFreshnessDays",event.target.valueAsNumber)} />
        </Field>
        <Field
          label={copy(
            locale,
            "Republication mode",
            "Mode de republication",
            "وضع إعادة النشر",
          )}
        >
          <select
            value={text(value.publicationMode)}
            onChange={(e) => set("publicationMode", e.target.value)}
          >
            <option value="none">
              {copy(
                locale,
                "Collection only",
                "Collecte uniquement",
                "الجمع فقط",
              )}
            </option>
            <option value="metadata">
              {copy(
                locale,
                "Metadata / discovery",
                "Métadonnées / découverte",
                "بيانات وصفية / اكتشاف",
              )}
            </option>
            <option value="full">
              {copy(
                locale,
                "Authorised full content",
                "Contenu intégral autorisé",
                "محتوى كامل مصرح به",
              )}
            </option>
          </select>
        </Field>
        <Field
          span
          label={copy(
            locale,
            "Rights / source authorisation reference",
            "Référence des droits et de l’autorisation",
            "مرجع الحقوق والتصريح",
          )}
        >
          <input
            value={text(conf.rightsReference)}
            onChange={(e) => config("rightsReference", e.target.value)}
          />
        </Field>
        <label className={css.check}>
          <input
            type="checkbox"
            checked={value.approved === true}
            onChange={(e) => set("approved", e.target.checked)}
          />
          <span>
            {copy(
              locale,
              "I approve collection from this source within the defined scope.",
              "J’autorise la collecte dans le périmètre défini.",
              "أوافق على الجمع من هذا المصدر ضمن النطاق المحدد.",
            )}
          </span>
        </label>
        <label className={css.check}>
          <input
            type="checkbox"
            checked={value.enabled === true}
            disabled={value.approved !== true}
            onChange={(e) => set("enabled", e.target.checked)}
          />
          <span>
            {copy(
              locale,
              "Enable this source for robot missions.",
              "Activer cette source pour les missions robot.",
              "تفعيل هذا المصدر لمهام الروبوت.",
            )}
          </span>
        </label>
      </div>
      <div className={css.noticeLine} style={{ marginTop: 15 }}>
        <ShieldCheck size={14} />
        {copy(
          locale,
          "Collection approval does not approve any offer for publication.",
          "L’autorisation de collecte ne valide aucune offre pour publication.",
          "الموافقة على الجمع لا تعني الموافقة على نشر الوظائف.",
        )}
      </div>
      <button
        className={css.primary}
        disabled={busy}
        onClick={() => void save()}
      >
        <Save size={14} />
        {copy(
          locale,
          busy ? "Saving…" : "Save source",
          busy ? "Enregistrement…" : "Enregistrer la source",
          busy ? "جارٍ الحفظ…" : "حفظ المصدر",
        )}
      </button>
    </div>
  );
}
