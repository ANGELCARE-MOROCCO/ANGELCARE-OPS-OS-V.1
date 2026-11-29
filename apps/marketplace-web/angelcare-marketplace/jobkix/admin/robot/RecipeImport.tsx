"use client";
import { useEffect, useState } from "react";
import {
  Download,
  Upload,
  FileSpreadsheet,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import {
  record,
  canonical,
  type Data,
  type Recipe,
} from "../../supply/robot/contracts";
import { read, command, download, text, copy, entries } from "./api";
import { Modal, Notice, Field, Status, css } from "./shared";
export function RecipeImport({
  locale,
  recipes,
  onClose,
  onImported,
}: {
  locale: string;
  recipes: Data[];
  onClose: () => void;
  onImported: (id: string) => void;
}) {
  const [csv, setCsv] = useState(""),
    [filename, setFilename] = useState("recipe.csv"),
    [preview, setPreview] = useState<Data | null>(null),
    [target, setTarget] = useState(""),
    [busy, setBusy] = useState(""),
    [error, setError] = useState<unknown>(),
    [confirmed, setConfirmed] = useState(false);
  const [current, setCurrent] = useState<Data | null>(null);
  useEffect(() => {
    if (!target) {
      setCurrent(null);
      return;
    }
    const c = new AbortController();
    setCurrent(null);
    void read("recipe", { id: target }, c.signal)
      .then(setCurrent)
      .catch((e) => {
        if (!c.signal.aborted) setError(e);
      });
    return () => c.abort();
  }, [target]);
  const issues = entries(preview?.issues),
    definition = preview?.recipe as Recipe | undefined,
    existing = recipes.find((r) => r.id === target);
  async function upload(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    setPreview(null);
    setConfirmed(false);
    try {
      if (file.size > 3_500_000)
        throw Error(
          copy(
            locale,
            "Recipe upload exceeds the 3.5 MB transport allowance. This does not limit collected offers.",
            "La recette dépasse la capacité de transport de 3,5 Mo. Cela ne limite pas le nombre d’offres collectées.",
            "يتجاوز ملف الوصفة حد النقل البالغ 3.5 ميغابايت. لا يحد ذلك من عدد الوظائف المجموعة.",
          ),
        );
      const data = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      setCsv(data);
      setFilename(file.name);
    } catch (e) {
      setError(e);
    }
  }
  async function validate() {
    setBusy("preview");
    setError(undefined);
    try {
      setPreview(await command({ action: "csv.preview", csv }));
      setConfirmed(false);
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  async function commit() {
    setBusy("commit");
    setError(undefined);
    try {
      const r = await command({
        action: "csv.commit",
        csv,
        filename,
        id: target || null,
        version: record(current?.recipe).version || 0,
      });
      onImported(text(r.id));
    } catch (e) {
      setError(e);
    } finally {
      setBusy("");
    }
  }
  async function get(kind: string) {
    setError(undefined);
    try {
      await download(kind);
    } catch (e) {
      setError(e);
    }
  }
  return (
    <Modal
      wide
      title={copy(
        locale,
        "Import a complete recipe",
        "Importer une recette complète",
        "استيراد وصفة كاملة",
      )}
      subtitle={copy(
        locale,
        "Atomic validation · versioned schema · disabled draft on success",
        "Validation atomique · schéma versionné · brouillon désactivé après import",
        "تحقق ذري · مخطط ذو نسخة محددة · مسودة معطلة بعد الاستيراد",
      )}
      onClose={onClose}
      footer={
        <>
          <span>
            {copy(
              locale,
              "Nothing is installed until the entire recipe passes validation.",
              "Aucune installation avant validation de la recette entière.",
              "لا يُثبّت أي جزء قبل اجتياز الوصفة كاملة للتحقق.",
            )}
          </span>
          <button
            className={css.secondary}
            disabled={!csv || !!busy}
            onClick={() => void validate()}
          >
            <ShieldCheck size={14} />
            {copy(
              locale,
              "Validate & preview",
              "Valider et prévisualiser",
              "التحقق والمعاينة",
            )}
          </button>
          <button
            className={css.primary}
            disabled={
              !preview ||
              issues.length > 0 ||
              !confirmed ||
              !!busy ||
              (!!target && !current)
            }
            onClick={() => void commit()}
          >
            <Upload size={14} />
            {copy(
              locale,
              "Import atomically as draft",
              "Importer atomiquement en brouillon",
              "استيراد ذري كمسودة",
            )}
          </button>
        </>
      }
    >
      <Notice error={error} />
      <div className={css.split}>
        <section>
          <div className={css.callout}>
            <h3>
              <FileSpreadsheet size={17} />{" "}
              {copy(
                locale,
                "Give your authoring bot the exact contract",
                "Transmettez le contrat exact à votre bot",
                "زوّد أداة إعداد الوصفة بالمخطط الدقيق",
              )}
            </h3>
            <p>
              {copy(
                locale,
                "Download the installed schema and instructions first. The importer rejects unknown actions, broken references, credentials and activation instructions.",
                "Téléchargez d’abord le schéma installé et les consignes. L’importateur refuse les actions inconnues, références invalides, identifiants secrets et instructions d’activation.",
                "نزّل المخطط المثبّت والتعليمات أولاً. يرفض المستورد الإجراءات غير المعروفة والمراجع المعطوبة والأسرار وتعليمات التفعيل.",
              )}
            </p>
            <div className={css.actions}>
              {[
                ["template", "Template", "Modèle", "القالب"],
                ["example", "Worked example", "Exemple complet", "مثال كامل"],
                [
                  "dictionary",
                  "Field dictionary",
                  "Dictionnaire des champs",
                  "قاموس الحقول",
                ],
                [
                  "instructions",
                  "Bot instructions",
                  "Consignes pour le bot",
                  "تعليمات الإعداد",
                ],
              ].map(([key, en, fr, ar]) => (
                <button
                  className={css.secondary}
                  key={key}
                  onClick={() => void get(key)}
                >
                  <Download size={12} />
                  {copy(locale, en, fr, ar)}
                </button>
              ))}
            </div>
          </div>
          <div className={css.form} style={{ marginTop: 16 }}>
            <Field
              label={copy(
                locale,
                "Complete CSV recipe",
                "Recette CSV complète",
                "ملف الوصفة الكامل CSV",
              )}
            >
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void upload(e.target.files?.[0])}
              />
            </Field>
            <Field
              label={copy(
                locale,
                "Import destination",
                "Destination de l’import",
                "وجهة الاستيراد",
              )}
            >
              <select
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value);
                  setConfirmed(false);
                }}
              >
                <option value="">
                  {copy(
                    locale,
                    "Create a new recipe",
                    "Créer une nouvelle recette",
                    "إنشاء وصفة جديدة",
                  )}
                </option>
                {recipes.map((r) => (
                  <option value={text(r.id)} key={text(r.id)}>
                    {text(r.name)} · r{text(r.current_revision)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <details style={{ marginTop: 14 }}>
            <summary className={css.muted}>
              {copy(
                locale,
                "Inspect or paste CSV",
                "Inspecter ou coller le CSV",
                "فحص ملف CSV أو لصقه",
              )}
            </summary>
            <textarea
              className={css.input}
              style={{ fontFamily: "monospace", fontSize: 10, marginTop: 8 }}
              rows={8}
              spellCheck={false}
              dir="ltr"
              value={csv}
              onChange={(e) => {
                setCsv(e.target.value);
                setPreview(null);
                setConfirmed(false);
              }}
            />
          </details>
          {preview ? (
            <section style={{ marginTop: 18 }}>
              <div className={css.titlebar}>
                <h3>
                  {copy(
                    locale,
                    "Complete workflow preview",
                    "Aperçu complet du parcours",
                    "معاينة مسار العمل كاملاً",
                  )}
                </h3>
                <Status value={issues.length ? "blocked" : "validated"} />
              </div>
              {issues.length ? (
                <div className={css.table}>
                  <table>
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Field / ID</th>
                        <th>Issue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {issues.map((p, i) => (
                        <tr key={i}>
                          <td>
                            <bdi>{text(p.row)}</bdi>
                          </td>
                          <td>{text(p.column || p.id)}</td>
                          <td>
                            <strong>{text(p.code)}</strong>
                            <small style={{ whiteSpace: "normal" }}>
                              {text(p.message)}
                            </small>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <>
                  <div className={css.table}>
                    <table>
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Type</th>
                          <th>Identifier / parent</th>
                          <th>Configuration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {definition?.rows.map((r) => (
                          <tr key={r.id}>
                            <td>{r.position}</td>
                            <td>{r.type}</td>
                            <td>
                              <strong>{r.id}</strong>
                              <small>{r.parent || "root"}</small>
                            </td>
                            <td>
                              <strong>
                                {text(
                                  r.data.label ||
                                    r.data.name ||
                                    r.data.action ||
                                    r.data.destination ||
                                    r.data.mode,
                                )}
                              </strong>
                              <small>
                                {text(record(r.data.target).value) ||
                                  text(r.data.value) ||
                                  text(r.data.url)}
                              </small>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <label className={css.check} style={{ marginTop: 15 }}>
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />
                    {copy(
                      locale,
                      "I reviewed the entire workflow and the intended revision destination. Save it as a disabled draft.",
                      "J’ai vérifié le parcours complet et la destination de révision. Enregistrer comme brouillon désactivé.",
                      "راجعت مسار العمل كاملاً ووجهة النسخة. احفظه كمسودة معطلة.",
                    )}
                  </label>
                </>
              )}
            </section>
          ) : null}
        </section>
        <aside>
          <div className={css.inlineCard}>
            <h4>
              {copy(
                locale,
                "Atomic import guarantees",
                "Garanties de l’import atomique",
                "ضمانات الاستيراد الذري",
              )}
            </h4>
            <div className={css.setupSteps}>
              {[
                [1, "Validate every row", "Valider chaque ligne", "فحص كل صف"],
                [
                  2,
                  "Resolve references and loops",
                  "Vérifier les références et boucles",
                  "التحقق من المراجع والتكرار",
                ],
                [
                  3,
                  "Preview the complete recipe",
                  "Prévisualiser toute la recette",
                  "معاينة الوصفة كاملة",
                ],
                [
                  4,
                  "Commit one disabled revision",
                  "Enregistrer une révision désactivée",
                  "حفظ نسخة واحدة معطلة",
                ],
              ].map(([n, en, fr, ar]) => (
                <div key={n} className={css.setupStep}>
                  <b>{n}</b>
                  <div>
                    <strong>
                      {copy(locale, String(en), String(fr), String(ar))}
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className={css.callout}>
            <ShieldCheck size={19} />
            <p>
              {copy(
                locale,
                "No browser action runs during import. Verification and human publication remain separate.",
                "Aucune action navigateur pendant l’import. La vérification et la publication humaine restent distinctes.",
                "لا تُنفّذ إجراءات المتصفح أثناء الاستيراد. يبقى التحقق والنشر البشري خطوتين منفصلتين.",
              )}
            </p>
          </div>
          {current && definition ? (
            <div className={css.inlineCard} style={{ marginTop: 12 }}>
              <h4>
                {copy(
                  locale,
                  "Reviewed import difference",
                  "Différence examinée",
                  "الاختلاف قيد المراجعة",
                )}
              </h4>
              {(() => {
                const before = entries(current.versions).find(
                  (v) => v.revision === record(current.recipe).current_revision,
                )?.definition as Recipe | undefined;
                const ids = new Set([
                  ...(before?.rows || []).map((r) => r.id),
                  ...definition.rows.map((r) => r.id),
                ]);
                return [...ids]
                  .filter(
                    (id) =>
                      canonical(before?.rows.find((r) => r.id === id)) !==
                      canonical(definition.rows.find((r) => r.id === id)),
                  )
                  .map((id) => (
                    <p className={css.muted} key={id}>
                      {id} ·{" "}
                      {!before?.rows.some((r) => r.id === id)
                        ? "added"
                        : !definition.rows.some((r) => r.id === id)
                          ? "removed"
                          : "changed"}
                    </p>
                  ));
              })()}
            </div>
          ) : null}
          {existing ? (
            <div className={css.inlineCard} style={{ marginTop: 12 }}>
              <h4>
                {copy(
                  locale,
                  "Existing recipe protected",
                  "Recette existante protégée",
                  "الوصفة الحالية محمية",
                )}
              </h4>
              <p className={css.muted}>
                {text(existing.name)} · r{text(existing.current_revision)}
                <br />
                {copy(
                  locale,
                  "A stale revision rejects the whole update. Existing active missions keep their version.",
                  "Une révision périmée annule toute la mise à jour. Les missions actives conservent leur version.",
                  "تُرفض التغييرات كاملة عند تقادم النسخة. تحتفظ المهام الجارية بنسختها.",
                )}
              </p>
            </div>
          ) : null}
        </aside>
      </div>
    </Modal>
  );
}
