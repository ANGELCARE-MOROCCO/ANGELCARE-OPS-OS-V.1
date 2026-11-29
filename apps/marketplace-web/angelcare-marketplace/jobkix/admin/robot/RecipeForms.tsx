"use client";
import { Plus, Trash2, ChevronDown } from "lucide-react";
import {
  registry,
  record,
  type Data,
  type RecipeRow,
  type Recipe,
} from "../../supply/robot/contracts";
import { copy, text, lines, list, entries } from "./api";
import { Field, css } from "./shared";

export const actionNames: Record<string, [string, string]> = {
  open_url: ["Ouvrir une adresse", "فتح رابط"],
  click: ["Cliquer", "نقر"],
  fill: ["Saisir un champ", "ملء حقل"],
  select_option: ["Choisir une option", "اختيار خيار"],
  press_key: ["Appuyer sur une touche", "ضغط مفتاح"],
  hover: ["Survoler", "تمرير المؤشر"],
  scroll: ["Faire défiler", "تمرير الصفحة"],
  wait: ["Attendre un état", "انتظار حالة"],
  switch_tab: ["Changer d’onglet", "تبديل علامة التبويب"],
  switch_frame: ["Changer de cadre", "تبديل الإطار"],
  follow_link: ["Ouvrir un lien", "فتح رابط نتيجة"],
  extract_record: ["Extraire une offre", "استخراج وظيفة"],
  download_evidence: ["Télécharger une preuve", "تنزيل دليل"],
  call_block: ["Appeler un bloc", "تشغيل مجموعة خطوات"],
  assert: ["Vérifier une condition", "التحقق من شرط"],
  capture_evidence: ["Capturer une preuve", "التقاط دليل"],
  checkpoint: ["Enregistrer la progression", "حفظ التقدم"],
};
export function actionLabel(locale: string, key: string) {
  const v = actionNames[key];
  return v
    ? copy(locale, key.replaceAll("_", " "), v[0], v[1])
    : key.replaceAll("_", " ");
}
const patch = (old: Data, key: string, value: unknown) => {
  const next = { ...old };
  if (value === undefined || value === "") delete next[key];
  else next[key] = value;
  return next;
};
export function LocatorForm({
  value,
  onChange,
  locale,
  optional = false,
}: {
  value: unknown;
  onChange: (v: Data | undefined) => void;
  locale: string;
  optional?: boolean;
}) {
  const l = record(value),
    alternatives = entries(l.alternatives),
    set = (key: string, v: unknown) => onChange(patch(l, key, v));
  return (
    <div className={css.form}>
      <Field
        label={copy(
          locale,
          "Target method",
          "Méthode de repérage",
          "طريقة تحديد العنصر",
        )}
      >
        <select
          value={text(l.kind) || ""}
          onChange={(e) =>
            onChange(
              e.target.value
                ? { ...l, kind: e.target.value, value: text(l.value) }
                : undefined,
            )
          }
        >
          {optional ? (
            <option value="">
              {copy(locale, "No target", "Sans cible", "بلا عنصر مستهدف")}
            </option>
          ) : (
            <option value="">
              {copy(locale, "Choose…", "Choisir…", "اختر…")}
            </option>
          )}
          {registry.locatorKinds.map((k) => (
            <option key={k} value={k}>
              {k === "role"
                ? copy(
                    locale,
                    "Accessible role",
                    "Rôle accessible",
                    "الدور المتاح",
                  )
                : k === "text"
                  ? copy(locale, "Visible text", "Texte visible", "النص الظاهر")
                  : k}
            </option>
          ))}
        </select>
      </Field>
      {l.kind ? (
        <>
          <Field
            label={copy(
              locale,
              "Observed selector / role / text",
              "Sélecteur, rôle ou texte observé",
              "المحدّد أو الدور أو النص المرصود",
            )}
          >
            <input
              dir="ltr"
              value={text(l.value)}
              onChange={(e) => set("value", e.target.value)}
            />
          </Field>
          {l.kind === "role" ? (
            <Field
              label={copy(
                locale,
                "Accessible name",
                "Nom accessible",
                "الاسم المتاح",
              )}
            >
              <input
                value={text(l.name)}
                onChange={(e) => set("name", e.target.value)}
              />
            </Field>
          ) : null}
          <Field
            label={copy(
              locale,
              "Expected matches · optional",
              "Correspondances attendues · facultatif",
              "عدد التطابقات المتوقع · اختياري",
            )}
          >
            <input
              type="number"
              min={0}
              value={l.count === undefined ? "" : Number(l.count)}
              placeholder="1"
              onChange={(e) =>
                set(
                  "count",
                  e.target.value === "" ? undefined : Number(e.target.value),
                )
              }
            />
          </Field>
        </>
      ) : null}
      {l.kind ? (
        <details className={css.span}>
          <summary>
            {copy(
              locale,
              "Fallback locators",
              "Repères alternatifs",
              "محدّدات بديلة",
            )}{" "}
            · {alternatives.length}
          </summary>
          {alternatives.map((a, i) => (
            <div className={css.inlineCard} key={i}>
              <div className={css.row}>
                <select
                  value={text(a.kind)}
                  onChange={(e) =>
                    set(
                      "alternatives",
                      alternatives.map((v, j) =>
                        j === i ? { ...v, kind: e.target.value } : v,
                      ),
                    )
                  }
                >
                  {registry.locatorKinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <input
                  className={css.input}
                  value={text(a.value)}
                  dir="ltr"
                  onChange={(e) =>
                    set(
                      "alternatives",
                      alternatives.map((v, j) =>
                        j === i ? { ...v, value: e.target.value } : v,
                      ),
                    )
                  }
                />
                <button
                  className={css.iconButton}
                  aria-label="Remove fallback"
                  onClick={() =>
                    set(
                      "alternatives",
                      alternatives.filter((_, j) => j !== i),
                    )
                  }
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
          <button
            className={css.mini}
            onClick={() =>
              set("alternatives", [...alternatives, { kind: "css", value: "" }])
            }
          >
            <Plus size={12} />
            {copy(
              locale,
              "Add fallback",
              "Ajouter un repère",
              "إضافة محدّد بديل",
            )}
          </button>
        </details>
      ) : null}
    </div>
  );
}

function ValueInput({
  value,
  onChange,
  locale,
  label,
  types = ["string", "number", "boolean", "reference"],
  variables = [],
}: {
  value: unknown;
  onChange: (v: unknown) => void;
  locale: string;
  label: string;
  types?: string[];
  variables?: string[];
}) {
  const v = record(value),
    type = v.ref
      ? "reference"
      : typeof value === "number"
        ? "number"
        : typeof value === "boolean"
          ? "boolean"
          : "string";
  return (
    <div className={css.inlineCard}>
      <Field label={label}>
        <select
          aria-label={label + " type"}
          value={type}
          onChange={(e) =>
            onChange(
              e.target.value === "reference"
                ? { ref: "vars." + (variables[0] || "search") }
                : e.target.value === "number"
                  ? 0
                  : e.target.value === "boolean"
                    ? false
                    : "",
            )
          }
        >
          {types.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </Field>
      <div style={{ marginTop: 7 }}>
        {type === "boolean" ? (
          <select
            className={css.input}
            value={String(value)}
            onChange={(e) => onChange(e.target.value === "true")}
          >
            <option value="true">true</option>
            <option value="false">false</option>
          </select>
        ) : (
          <input
            className={css.input}
            list={type === "reference" ? "jobkix-variable-paths" : undefined}
            value={type === "reference" ? text(v.ref) : text(value)}
            onChange={(e) =>
              onChange(
                type === "reference"
                  ? { ref: e.target.value }
                  : type === "number"
                    ? Number(e.target.value)
                    : e.target.value,
              )
            }
          />
        )}
      </div>
    </div>
  );
}
export function ConditionForm({
  value,
  onChange,
  locale,
  variables,
  depth = 0,
}: {
  value: Data;
  onChange: (v: Data) => void;
  locale: string;
  variables: string[];
  depth?: number;
}) {
  const op = text(value.op) || "exists";
  return (
    <div className={depth ? css.treeDepth : ""}>
      <Field label={copy(locale, "Operator", "Opérateur", "عامل الشرط")}>
        <select
          value={op}
          onChange={(e) =>
            onChange({
              op: e.target.value,
              ...(["and", "or", "not"].includes(e.target.value)
                ? {
                    conditions: [
                      { op: "exists", target: { kind: "css", value: "" } },
                    ],
                  }
                : ["exists", "not_exists"].includes(e.target.value)
                  ? { target: { kind: "css", value: "" } }
                  : {
                      left: { ref: "vars." + (variables[0] || "search") },
                      right: "",
                    }),
            })
          }
        >
          {registry.operators.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </Field>
      {["and", "or", "not"].includes(op) ? (
        <>
          {entries(value.conditions).map((v, i) => (
            <div key={i} className={css.inlineCard}>
              <ConditionForm
                value={v}
                onChange={(next) =>
                  onChange({
                    ...value,
                    conditions: entries(value.conditions).map((c, j) =>
                      i === j ? next : c,
                    ),
                  })
                }
                locale={locale}
                variables={variables}
                depth={depth + 1}
              />
              {op !== "not" && entries(value.conditions).length > 1 ? (
                <button
                  className={css.mini}
                  onClick={() =>
                    onChange({
                      ...value,
                      conditions: entries(value.conditions).filter(
                        (_, j) => i !== j,
                      ),
                    })
                  }
                >
                  <Trash2 size={11} />
                  {copy(locale, "Remove", "Retirer", "حذف")}
                </button>
              ) : null}
            </div>
          ))}
          {op !== "not" && depth < 15 ? (
            <button
              className={css.mini}
              onClick={() =>
                onChange({
                  ...value,
                  conditions: [
                    ...entries(value.conditions),
                    { op: "eq", left: "", right: "" },
                  ],
                })
              }
            >
              <Plus size={12} />
              {copy(
                locale,
                "Add condition",
                "Ajouter une condition",
                "إضافة شرط",
              )}
            </button>
          ) : null}
        </>
      ) : ["exists", "not_exists"].includes(op) ? (
        <LocatorForm
          value={value.target}
          onChange={(v) => onChange({ ...value, target: v })}
          locale={locale}
        />
      ) : (
        <>
          <ValueInput
            value={value.left}
            onChange={(v) => onChange({ ...value, left: v })}
            locale={locale}
            label={copy(
              locale,
              "Left operand",
              "Valeur de gauche",
              "القيمة اليسرى",
            )}
            variables={variables}
          />
          {op !== "is_empty" ? (
            <ValueInput
              value={value.right}
              onChange={(v) => onChange({ ...value, right: v })}
              locale={locale}
              label={copy(
                locale,
                "Right operand",
                "Valeur de droite",
                "القيمة اليمنى",
              )}
              variables={variables}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

export function RowInspector({
  row,
  recipe,
  onChange,
  onMarkTarget,
  marked,
  locale,
  dictionaries = [],
  taxonomy = [],
  labels = [],
}: {
  row: RecipeRow;
  recipe: Recipe;
  onChange: (row: RecipeRow) => void;
  onMarkTarget?: () => void;
  marked?: Data | null;
  locale: string;
  dictionaries?: Data[];
  taxonomy?: Data[];
  labels?: Data[];
}) {
  const d = row.data,
    set = (key: string, v: unknown) =>
      onChange({ ...row, data: patch(d, key, v) }),
    variables = recipe.rows
      .filter((r) => r.type === "variable")
      .map((r) => text(r.data.name)),
    conditions = recipe.rows.filter((r) => r.type === "condition"),
    blocks = recipe.rows.filter((r) => r.type === "block"),
    isExecutable = ["step", "loop"].includes(row.type);
  const stringField = (
    key: string,
    label: string,
    hint?: string,
    multiline = false,
  ) => (
    <Field label={label} hint={hint}>
      {multiline ? (
        <textarea
          rows={3}
          value={text(d[key])}
          onChange={(e) => set(key, e.target.value)}
        />
      ) : (
        <input
          value={text(d[key])}
          onChange={(e) => set(key, e.target.value)}
        />
      )}
    </Field>
  );
  const conditionField = (key: string, label: string) => (
    <Field label={label}>
      <select
        value={text(d[key])}
        onChange={(e) => set(key, e.target.value || undefined)}
      >
        <option value="">—</option>
        {conditions.map((r) => (
          <option key={r.id} value={r.id}>
            {r.id}
          </option>
        ))}
      </select>
    </Field>
  );
  const mapValue = (value: unknown) =>
    Array.isArray(value) ? value.map(text).join("\n") : text(value);
  return (
    <div>
      <div
        className={css.row}
        style={{ justifyContent: "space-between", marginBottom: 10 }}
      >
        <h3 style={{ margin: 0 }}>{row.id}</h3>
        <span className={css.pill}>{row.type}</span>
      </div>
      <div className={css.form}>
        <Field
          label={copy(locale, "Identifier", "Identifiant", "المعرّف")}
          hint={copy(
            locale,
            "References are checked when saving.",
            "Les références sont vérifiées à l’enregistrement.",
            "تُفحص المراجع عند الحفظ.",
          )}
        >
          <input
            dir="ltr"
            defaultValue={row.id}
            onBlur={(e) => {
              if (e.target.value !== row.id)
                onChange({ ...row, id: e.target.value });
            }}
          />
        </Field>
        {isExecutable ? (
          <>
            <Field
              label={copy(
                locale,
                "Parent sequence",
                "Séquence parente",
                "المجموعة الأم",
              )}
            >
              <select
                value={row.parent || ""}
                onChange={(e) =>
                  onChange({ ...row, parent: e.target.value || null })
                }
              >
                <option value="">
                  {copy(
                    locale,
                    "Main journey",
                    "Parcours principal",
                    "المسار الرئيسي",
                  )}
                </option>
                {recipe.rows
                  .filter(
                    (r) =>
                      ["loop", "block"].includes(r.type) && r.id !== row.id,
                  )
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id}
                    </option>
                  ))}
              </select>
            </Field>
            {stringField(
              "label",
              copy(
                locale,
                "Operator label",
                "Libellé opérateur",
                "عنوان الخطوة",
              ),
            )}
          </>
        ) : null}
        {row.type === "step" ? (
          <>
            <Field label={copy(locale, "Action", "Action", "الإجراء")}>
              <select
                value={text(d.action)}
                onChange={(e) => set("action", e.target.value)}
              >
                {registry.actions.map((k) => (
                  <option key={k} value={k}>
                    {actionLabel(locale, k)}
                  </option>
                ))}
              </select>
            </Field>
            {["open_url", "download_evidence"].includes(text(d.action))
              ? stringField(
                  "url",
                  copy(
                    locale,
                    "URL or {{variable}}",
                    "Adresse ou {{variable}}",
                    "رابط أو {{variable}}",
                  ),
                )
              : null}
            {["fill", "select_option", "press_key"].includes(text(d.action))
              ? stringField(
                  "value",
                  copy(
                    locale,
                    "Value or {{variable}}",
                    "Valeur ou {{variable}}",
                    "قيمة أو {{variable}}",
                  ),
                )
              : null}
            {d.action === "scroll" ? (
              <Field
                label={copy(
                  locale,
                  "Scroll distance · px",
                  "Distance de défilement · px",
                  "مسافة التمرير · بكسل",
                )}
              >
                <input
                  type="number"
                  value={Number(d.distance ?? 600)}
                  onChange={(e) => set("distance", Number(e.target.value))}
                />
              </Field>
            ) : null}
            {d.action === "switch_tab" ? (
              <Field
                label={copy(
                  locale,
                  "Zero-based index",
                  "Index à partir de zéro",
                  "الفهرس بدءاً من الصفر",
                )}
              >
                <input
                  type="number"
                  min={0}
                  value={Number(d.index ?? 0)}
                  onChange={(e) => set("index", Number(e.target.value))}
                />
              </Field>
            ) : null}
            {d.action === "switch_frame"
              ? stringField(
                  "frame",
                  copy(
                    locale,
                    "Frame name or URL · blank returns to main document",
                    "Nom ou URL du cadre · vide pour le document principal",
                    "اسم الإطار أو رابطه · فارغ للعودة إلى المستند الرئيسي",
                  ),
                )
              : null}
            {d.action === "capture_evidence" ? (
              <Field
                label={copy(
                  locale,
                  "Evidence format",
                  "Format de preuve",
                  "تنسيق الدليل",
                )}
              >
                <select
                  value={text(d.format) || "png"}
                  onChange={(e) => set("format", e.target.value)}
                >
                  <option value="png">PNG</option>
                  <option value="html">HTML · redacted</option>
                </select>
              </Field>
            ) : null}
            {d.action === "wait" ? (
              <Field
                label={copy(
                  locale,
                  "Expected state",
                  "État attendu",
                  "الحالة المنتظرة",
                )}
              >
                <select
                  value={text(d.waitFor) || "visible"}
                  onChange={(e) => set("waitFor", e.target.value)}
                >
                  {[
                    "visible",
                    "attached",
                    "hidden",
                    "detached",
                    "domcontentloaded",
                    "load",
                    "networkidle",
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </Field>
            ) : null}
            {d.action === "call_block" ? (
              <>
                <Field
                  label={copy(
                    locale,
                    "Reusable block",
                    "Bloc réutilisable",
                    "مجموعة خطوات قابلة لإعادة الاستخدام",
                  )}
                >
                  <select
                    value={text(d.block)}
                    onChange={(e) => set("block", e.target.value)}
                  >
                    <option value="">—</option>
                    {blocks.map((r) => (
                      <option key={r.id} value={r.id}>
                        {text(r.data.name) || r.id}
                      </option>
                    ))}
                  </select>
                </Field>
                {Object.keys(
                  record(blocks.find((b) => b.id === d.block)?.data.inputs),
                ).map((k) => (
                  <Field key={k} label={k}>
                    <input
                      value={text(record(d.inputs)[k])}
                      placeholder="{{variable}}"
                      onChange={(e) =>
                        set("inputs", {
                          ...record(d.inputs),
                          [k]: e.target.value,
                        })
                      }
                    />
                  </Field>
                ))}
              </>
            ) : null}
            {[
              "click",
              "fill",
              "select_option",
              "hover",
              "follow_link",
              "wait",
              "download_evidence",
              "press_key",
            ].includes(text(d.action)) ? (
              <>
                <div className={css.subheading}>
                  <h3>{copy(locale, "Target", "Cible", "العنصر المستهدف")}</h3>
                  {marked ? (
                    <button
                      className={css.mini}
                      onClick={() => set("target", record(marked.target))}
                    >
                      {copy(
                        locale,
                        "Use marked element",
                        "Utiliser l’élément repéré",
                        "استخدام العنصر المحدد",
                      )}
                    </button>
                  ) : null}
                </div>
                <LocatorForm
                  value={d.target}
                  onChange={(v) => set("target", v)}
                  locale={locale}
                  optional={["wait", "download_evidence", "press_key"].includes(
                    text(d.action),
                  )}
                />
              </>
            ) : null}
            {d.action === "extract_record" ? (
              <div className={css.callout}>
                {copy(
                  locale,
                  "Add field mappings under this extraction step. Select a field to configure its source and transforms.",
                  "Ajoutez les correspondances sous cette étape d’extraction. Sélectionnez un champ pour définir sa source et ses transformations.",
                  "أضف ربط الحقول تحت خطوة الاستخراج هذه، ثم حدّد مصدر كل حقل وتحويلاته.",
                )}
              </div>
            ) : null}
          </>
        ) : null}
        {row.type === "loop" ? (
          <>
            <Field
              label={copy(
                locale,
                "Repetition strategy",
                "Stratégie de répétition",
                "طريقة التكرار",
              )}
            >
              <select
                value={text(d.mode)}
                onChange={(e) => set("mode", e.target.value)}
              >
                {registry.loopModes.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </Field>
            {d.mode === "values" ? (
              <>
                {stringField(
                  "variable",
                  copy(
                    locale,
                    "Iteration variable",
                    "Variable d’itération",
                    "متغير التكرار",
                  ),
                )}
                <Field
                  label={copy(
                    locale,
                    "Values · one per line, or {{array}}",
                    "Valeurs · une par ligne ou {{tableau}}",
                    "القيم · واحدة في كل سطر أو {{array}}",
                  )}
                >
                  <textarea
                    rows={4}
                    value={mapValue(d.values)}
                    onChange={(e) =>
                      set(
                        "values",
                        /^\{\{/.test(e.target.value)
                          ? e.target.value
                          : list(e.target.value),
                      )
                    }
                  />
                </Field>
              </>
            ) : (
              <>
                <LocatorForm
                  value={d.target}
                  onChange={(v) => set("target", v)}
                  locale={locale}
                />
                {marked ? (
                  <button
                    className={css.mini}
                    onClick={() => set("target", record(marked.target))}
                  >
                    {copy(
                      locale,
                      "Use marked repeating result",
                      "Utiliser le résultat repéré",
                      "استخدام النتيجة المحددة",
                    )}
                  </button>
                ) : null}
                {d.mode === "pagination" ? (
                  <>
                    <div className={css.subheading}>
                      <h3>
                        {copy(
                          locale,
                          "Next-page control",
                          "Commande de page suivante",
                          "زر الصفحة التالية",
                        )}
                      </h3>
                    </div>
                    <LocatorForm
                      value={d.next}
                      onChange={(v) => set("next", v)}
                      locale={locale}
                    />
                    {marked ? (
                      <button
                        className={css.mini}
                        onClick={() => set("next", record(marked.target))}
                      >
                        {copy(
                          locale,
                          "Use marked Next control",
                          "Utiliser le bouton suivant repéré",
                          "استخدام زر التالي المحدد",
                        )}
                      </button>
                    ) : null}
                  </>
                ) : null}
                {conditionField(
                  "end",
                  copy(
                    locale,
                    "Explicit end condition",
                    "Condition de fin explicite",
                    "شرط النهاية الصريح",
                  ),
                )}
              </>
            )}
          </>
        ) : null}
        {row.type === "variable" ? (
          <>
            {stringField(
              "name",
              copy(locale, "Variable name", "Nom de variable", "اسم المتغير"),
            )}
            <Field label={copy(locale, "Type", "Type", "النوع")}>
              <select
                value={text(d.type) || "string"}
                onChange={(e) => set("type", e.target.value)}
              >
                {registry.variableTypes.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </Field>
            <Field
              label={copy(
                locale,
                "Default value",
                "Valeur par défaut",
                "القيمة الافتراضية",
              )}
            >
              <textarea
                rows={3}
                value={mapValue(d.default)}
                onChange={(e) => {
                  const t = text(d.type),
                    s = e.target.value;
                  set(
                    "default",
                    t.endsWith("[]")
                      ? list(s).map((x) =>
                          t.startsWith("number")
                            ? Number(x)
                            : t.startsWith("boolean")
                              ? x === "true"
                              : x,
                        )
                      : t === "number"
                        ? Number(s)
                        : t === "boolean"
                          ? s === "true"
                          : s,
                  );
                }}
              />
            </Field>
            <label className={css.check}>
              <input
                type="checkbox"
                checked={d.required === true}
                onChange={(e) => set("required", e.target.checked)}
              />
              {copy(
                locale,
                "Required input",
                "Entrée obligatoire",
                "إدخال إلزامي",
              )}
            </label>
            <Field
              label={copy(
                locale,
                "Allowed values · optional, one per line",
                "Valeurs autorisées · facultatif, une par ligne",
                "القيم المسموح بها · اختياري، واحدة في كل سطر",
              )}
            >
              <textarea
                rows={3}
                value={lines(d.allowed)}
                onChange={(e) =>
                  set(
                    "allowed",
                    e.target.value
                      ? list(e.target.value).map((x) =>
                          d.type === "number"
                            ? Number(x)
                            : d.type === "boolean"
                              ? x === "true"
                              : x,
                        )
                      : undefined,
                  )
                }
              />
            </Field>
          </>
        ) : null}
        {row.type === "condition" ? (
          <ConditionForm
            value={d}
            onChange={(data) => onChange({ ...row, data })}
            locale={locale}
            variables={variables}
          />
        ) : null}
        {row.type === "field" ? (
          <>
            <Field
              label={copy(
                locale,
                "JobKix destination",
                "Champ JobKix",
                "حقل JobKix",
              )}
            >
              <select
                value={text(d.destination)}
                onChange={(e) => set("destination", e.target.value)}
              >
                {registry.fields.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </Field>
            <Field
              label={copy(
                locale,
                "Extraction method",
                "Méthode d’extraction",
                "طريقة الاستخراج",
              )}
            >
              <select
                value={
                  d.structuredPath !== undefined
                    ? "structured"
                    : d.value !== undefined
                      ? "literal"
                      : "locator"
                }
                onChange={(e) => {
                  const next = { ...d };
                  delete next.target;
                  delete next.value;
                  delete next.structuredPath;
                  if (e.target.value === "structured")
                    next.structuredPath = "title";
                  else if (e.target.value === "literal") next.value = "";
                  else next.target = { kind: "css", value: "" };
                  onChange({ ...row, data: next });
                }}
              >
                <option value="locator">
                  {copy(
                    locale,
                    "Page element",
                    "Élément de page",
                    "عنصر الصفحة",
                  )}
                </option>
                <option value="structured">JobPosting · JSON-LD</option>
                <option value="literal">
                  {copy(
                    locale,
                    "Configured value / variable",
                    "Valeur configurée / variable",
                    "قيمة مهيّأة / متغير",
                  )}
                </option>
              </select>
            </Field>
            {d.structuredPath !== undefined ? (
              stringField(
                "structuredPath",
                copy(
                  locale,
                  "JobPosting path",
                  "Chemin JobPosting",
                  "مسار JobPosting",
                ),
              )
            ) : d.value !== undefined ? (
              stringField(
                "value",
                copy(
                  locale,
                  "Value or {{variable}}",
                  "Valeur ou {{variable}}",
                  "قيمة أو {{variable}}",
                ),
              )
            ) : (
              <>
                <LocatorForm
                  value={d.target}
                  onChange={(v) => set("target", v)}
                  locale={locale}
                />
                {marked ? (
                  <button
                    className={css.mini}
                    onClick={() => set("target", record(marked.target))}
                  >
                    {copy(
                      locale,
                      "Use marked field",
                      "Utiliser le champ repéré",
                      "استخدام الحقل المحدد",
                    )}
                  </button>
                ) : null}
                {stringField(
                  "attribute",
                  copy(
                    locale,
                    "Attribute · blank reads text",
                    "Attribut · vide pour le texte",
                    "السمة · اتركها فارغة لقراءة النص",
                  ),
                  "href / datetime / content",
                )}
              </>
            )}
            <label className={css.check}>
              <input
                type="checkbox"
                checked={d.required === true}
                onChange={(e) => set("required", e.target.checked)}
              />
              {copy(
                locale,
                "Required to accept an extracted record",
                "Obligatoire pour accepter l’extraction",
                "إلزامي لقبول السجل المستخرج",
              )}
            </label>
            <div className={css.subheading}>
              <h3>
                {copy(locale, "Transforms", "Transformations", "التحويلات")}
              </h3>
            </div>
            {registry.transforms.map((t) => (
              <label className={css.check} key={t}>
                <input
                  type="checkbox"
                  checked={
                    Array.isArray(d.transforms) && d.transforms.includes(t)
                  }
                  onChange={(e) =>
                    set(
                      "transforms",
                      e.target.checked
                        ? [
                            ...(Array.isArray(d.transforms)
                              ? d.transforms
                              : []),
                            t,
                          ]
                        : (Array.isArray(d.transforms)
                            ? d.transforms
                            : []
                          ).filter((x) => x !== t),
                    )
                  }
                />
                {t}
              </label>
            ))}
            {Array.isArray(d.transforms) ? (
              <div className={css.inlineCard}>
                {d.transforms.map((t, i) => (
                  <div className={css.row} key={text(t)}>
                    <span>
                      {i + 1} · {text(t)}
                    </span>
                    <button
                      className={css.mini}
                      disabled={i === 0}
                      onClick={() => {
                        const ts = [...(d.transforms as string[])];
                        [ts[i - 1], ts[i]] = [ts[i], ts[i - 1]];
                        set("transforms", ts);
                      }}
                    >
                      ↑
                    </button>
                    <button
                      className={css.mini}
                      disabled={i === (d.transforms as unknown[]).length - 1}
                      onClick={() => {
                        const ts = [...(d.transforms as string[])];
                        [ts[i + 1], ts[i]] = [ts[i], ts[i + 1]];
                        set("transforms", ts);
                      }}
                    >
                      ↓
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
            {Array.isArray(d.transforms) &&
            d.transforms.includes("dictionary") ? (
              <Field
                label={copy(locale, "Dictionary", "Dictionnaire", "القاموس")}
              >
                <select
                  value={text(d.dictionary)}
                  onChange={(e) => set("dictionary", e.target.value)}
                >
                  <option value="">—</option>
                  {dictionaries.map((r) => (
                    <option key={text(r.key)} value={text(r.key)}>
                      {text(r.name)}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            {Array.isArray(d.transforms) &&
            d.transforms.some((t) =>
              ["date", "number", "split", "join"].includes(text(t)),
            ) ? (
              <>
                {stringField(
                  "locale",
                  copy(
                    locale,
                    "Parsing locale",
                    "Langue de lecture",
                    "لغة تحليل القيم",
                  ),
                )}
                {stringField(
                  "format",
                  copy(
                    locale,
                    "Date format · optional",
                    "Format de date · facultatif",
                    "تنسيق التاريخ · اختياري",
                  ),
                )}
                {stringField(
                  "separator",
                  copy(
                    locale,
                    "Separator · split/join",
                    "Séparateur · split/join",
                    "الفاصل · split/join",
                  ),
                )}
              </>
            ) : null}
          </>
        ) : null}
        {row.type === "block" ? (
          <>
            {stringField(
              "name",
              copy(locale, "Block name", "Nom du bloc", "اسم المجموعة"),
            )}
            <div className={css.subheading}>
              <h3>
                {copy(
                  locale,
                  "Typed inputs",
                  "Entrées typées",
                  "المدخلات وأنواعها",
                )}
              </h3>
            </div>
            {Object.entries(record(d.inputs)).map(([key, value]) => (
              <div key={key} className={css.row}>
                <input
                  className={css.input}
                  defaultValue={key}
                  onBlur={(e) => {
                    const next = { ...record(d.inputs) };
                    delete next[key];
                    next[e.target.value] = value;
                    set("inputs", next);
                  }}
                />
                <select
                  className={css.input}
                  value={text(value)}
                  onChange={(e) =>
                    set("inputs", {
                      ...record(d.inputs),
                      [key]: e.target.value,
                    })
                  }
                >
                  {registry.variableTypes.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <button
                  className={css.iconButton}
                  aria-label="Remove block input"
                  onClick={() => {
                    const next = { ...record(d.inputs) };
                    delete next[key];
                    set("inputs", next);
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            <button
              className={css.mini}
              onClick={() =>
                set("inputs", {
                  ...record(d.inputs),
                  ["input" + (Object.keys(record(d.inputs)).length + 1)]:
                    "string",
                })
              }
            >
              <Plus size={12} />
              {copy(locale, "Add input", "Ajouter une entrée", "إضافة مدخل")}
            </button>
          </>
        ) : null}
        {row.type === "label" ? (
          <>
            <Field label={copy(locale, "Registry", "Registre", "السجل")}>
              <select
                value={text(d.kind) || "tag"}
                onChange={(e) => set("kind", e.target.value)}
              >
                {["tag", "setting", "occupation"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </Field>
            <Field
              label={copy(
                locale,
                "Published / registered key",
                "Clé publiée / enregistrée",
                "المفتاح المنشور / المسجل",
              )}
            >
              <select
                value={text(d.key)}
                onChange={(e) => set("key", e.target.value)}
              >
                <option value="">—</option>
                {(d.kind === "tag"
                  ? labels
                  : taxonomy.filter((r) => r.kind === d.kind)
                ).map((r) => (
                  <option key={text(r.key)} value={text(r.key)}>
                    {text(r.name || r.key)}
                  </option>
                ))}
              </select>
            </Field>
            {stringField(
              "scope",
              copy(locale, "Label scope", "Périmètre du libellé", "نطاق الوسم"),
            )}
          </>
        ) : null}
        {isExecutable ? (
          <details className={css.span}>
            <summary>
              {copy(
                locale,
                "Conditions, assertions and recovery",
                "Conditions, vérifications et reprise",
                "الشروط والتحقق والاستعادة",
              )}
            </summary>
            <div className={css.form}>
              {conditionField(
                "when",
                copy(
                  locale,
                  "Run only when",
                  "Exécuter uniquement si",
                  "التنفيذ فقط عندما",
                ),
              )}
              {conditionField(
                "assertion",
                copy(
                  locale,
                  "Success assertion",
                  "Vérification de réussite",
                  "شرط التحقق من النجاح",
                ),
              )}
              <Field
                label={copy(
                  locale,
                  "Failure behaviour",
                  "Comportement en échec",
                  "التصرف عند الفشل",
                )}
              >
                <select
                  value={text(d.onError) || "fail"}
                  onChange={(e) => set("onError", e.target.value)}
                >
                  {registry.failureActions.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </Field>
              <Field
                label={copy(
                  locale,
                  "Action timeout · ms",
                  "Délai par action · ms",
                  "مهلة الإجراء · مللي ثانية",
                )}
              >
                <input
                  type="number"
                  min={1000}
                  max={180000}
                  value={Number(d.timeoutMs ?? 30000)}
                  onChange={(e) => set("timeoutMs", Number(e.target.value))}
                />
              </Field>
              {d.onError === "retry" ? (
                <Field
                  label={copy(
                    locale,
                    "Retry attempts",
                    "Tentatives supplémentaires",
                    "المحاولات الإضافية",
                  )}
                >
                  <input
                    type="number"
                    min={0}
                    max={12}
                    value={Number(d.retries ?? 2)}
                    onChange={(e) => set("retries", Number(e.target.value))}
                  />
                </Field>
              ) : null}
              <label className={css.check}>
                <input
                  type="checkbox"
                  checked={d.required === true}
                  onChange={(e) => set("required", e.target.checked)}
                />
                {copy(
                  locale,
                  "This action cannot be silently skipped",
                  "Cette action ne peut pas être ignorée silencieusement",
                  "لا يمكن تخطي هذا الإجراء بصمت",
                )}
              </label>
            </div>
          </details>
        ) : null}
      </div>
      <datalist id="jobkix-variable-paths">
        {variables.map((v) => (
          <option key={v} value={"vars." + v} />
        ))}
        {["page.url", "run.records", "run.pages", "record.title"].map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
    </div>
  );
}
