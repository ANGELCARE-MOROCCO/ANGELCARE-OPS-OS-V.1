"use strict";
// Shared verbatim by the browser editor, server importer and Python worker.
const registry = require("./registry.json");
const record = (v) =>
  v && typeof v === "object" && !Array.isArray(v) ? v : {};
const str = (v) => (typeof v === "string" ? v : "");
const keyPattern = /^[A-Za-z][A-Za-z0-9_.-]{0,99}$/;
class RobotError extends Error {
  constructor(code, message = code, issues = []) {
    super(message);
    this.name = "RobotError";
    this.code = code;
    this.issues = issues;
  }
}
function canonical(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  return (
    "{" +
    Object.keys(v)
      .sort()
      .map((k) => JSON.stringify(k) + ":" + canonical(v[k]))
      .join(",") +
    "}"
  );
}
function publicUrl(v) {
  try {
    const u = new URL(v);
    return (
      ["http:", "https:"].includes(u.protocol) &&
      !u.username &&
      !u.password &&
      !!u.hostname &&
      !/^(localhost|.*\.(local|internal|localhost))$/i.test(u.hostname) &&
      !u.hostname.includes(":") &&
      !/^\d+(?:\.\d+)*$/.test(u.hostname)
    );
  } catch {
    return false;
  }
}
const defaults = () =>
  Object.fromEntries(
    Object.entries(registry.settings).map(([k, v]) => [k, v.default]),
  );
function settings(input, partial = false) {
  const out = partial ? {} : defaults();
  for (const [k, v] of Object.entries(record(input))) {
    const s = registry.settings[k];
    if (!s) throw new RobotError("SETTING_UNKNOWN", k);
    if (
      (s.type === "boolean" && typeof v !== "boolean") ||
      (s.type === "string" && (typeof v !== "string" || v.length > 120)) ||
      (["integer", "nullableInteger"].includes(s.type) &&
        !(s.type === "nullableInteger" && v === null) &&
        (!Number.isSafeInteger(v) || v < s.min || v > s.max))
    )
      throw new RobotError("SETTING_INVALID", k);
    out[k] = v;
  }
  if (!partial && out.heartbeatSeconds * 2 >= out.leaseSeconds)
    throw new RobotError(
      "SETTING_INVALID",
      "Lease must exceed two heartbeat intervals",
    );
  if (out.timezone) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: out.timezone });
    } catch {
      throw new RobotError("SETTING_INVALID", "timezone");
    }
  }
  if (out.locale) {
    try {
      new Intl.Locale(out.locale);
    } catch {
      throw new RobotError("SETTING_INVALID", "locale");
    }
  }
  return out;
}
const valueType = (v, t) =>
  t.endsWith("[]")
    ? Array.isArray(v) && v.every((x) => valueType(x, t.slice(0, -2)))
    : t === "url"
      ? publicUrl(v)
      : t === "date"
        ? typeof v === "string" &&
          /^\d{4}-\d{2}-\d{2}/.test(v) &&
          !Number.isNaN(Date.parse(v))
        : typeof v === t && (t !== "number" || Number.isFinite(v));
function locator(v, depth = 0) {
  const l = record(v);
  if (
    depth > 4 ||
    !registry.locatorKinds.includes(l.kind) ||
    !str(l.value) ||
    l.value.length > 2000
  )
    return false;
  const keys = ["kind", "value", "name", "exact", "count", "alternatives"];
  if (Object.keys(l).some((k) => !keys.includes(k))) return false;
  if (l.count !== undefined && (!Number.isInteger(l.count) || l.count < 0))
    return false;
  return (
    l.alternatives === undefined ||
    (Array.isArray(l.alternatives) &&
      l.alternatives.every((x) => locator(x, depth + 1)))
  );
}
function condition(v, depth = 0) {
  const c = record(v);
  if (depth > 16 || !registry.operators.includes(c.op)) return false;
  if (["and", "or", "not"].includes(c.op))
    return (
      Array.isArray(c.conditions) &&
      c.conditions.length > 0 &&
      (c.op !== "not" || c.conditions.length === 1) &&
      c.conditions.every((x) => condition(x, depth + 1))
    );
  if (["exists", "not_exists"].includes(c.op)) return locator(c.target);
  for (const x of [c.left, c.right])
    if (
      record(x).ref !== undefined &&
      !/^(vars|record|page|run)\.[A-Za-z0-9_.-]+$/.test(x.ref)
    )
      return false;
  if (
    c.op === "matches" &&
    (typeof c.right !== "string" ||
      c.right.length > 256 ||
      /[+*}]\)?[+*{]/.test(c.right))
  )
    return false;
  return c.left !== undefined;
}
const metadata = (p) => p.rows.find((r) => r.type === "recipe")?.data || {};
const children = (p, parent) =>
  p.rows
    .filter((r) => r.parent === parent && ["step", "loop"].includes(r.type))
    .sort((a, b) => a.position - b.position);
function validateRecipe(input) {
  const p = record(input),
    issues = [],
    rows = [],
    seen = new Map(),
    add = (code, message, id) => issues.push({ code, message, id });
  if (p.schema !== registry.schema)
    add("SCHEMA_UNSUPPORTED", "Use " + registry.schema);
  if (!keyPattern.test(str(p.key)))
    add("RECIPE_KEY_INVALID", "Use a stable recipe key");
  if (!Array.isArray(p.rows) || !p.rows.length)
    add("ROWS_REQUIRED", "A complete recipe is required");
  for (const raw of Array.isArray(p.rows) ? p.rows : []) {
    const r = record(raw),
      id = str(r.id),
      type = str(r.type),
      data = record(r.data),
      parent = r.parent === null || r.parent === "" ? null : str(r.parent);
    if (!keyPattern.test(id))
      add("ROW_ID_INVALID", "Invalid row identifier", id);
    if (seen.has(id)) add("ROW_ID_DUPLICATE", "Repeated identifier", id);
    if (!registry.rowTypes.includes(type))
      add("ROW_TYPE_INVALID", "Unsupported row type", id);
    if (!Number.isSafeInteger(r.position) || r.position < 0)
      add("ORDER_INVALID", "Position must be a non-negative integer", id);
    for (const k of Object.keys(data))
      if (!(registry.rowKeys[type] || []).includes(k))
        add(
          "COLUMN_UNSUPPORTED",
          "Unsupported " + type + " property: " + k,
          id,
        );
    const row = { id, type, parent, position: Number(r.position), data };
    rows.push(row);
    seen.set(id, row);
  }
  const roots = rows.filter((r) => r.type === "recipe"),
    meta = roots[0]?.data || {},
    variables = new Set(["startUrl"]),
    order = new Set();
  if (roots.length !== 1 || roots[0]?.parent !== null)
    add("RECIPE_ROOT_INVALID", "Exactly one root recipe row is required");
  if (meta.mode !== undefined && !["browser", "http"].includes(meta.mode))
    add("MODE_INVALID", "Choose browser or http");
  if (str(meta.name).trim().length < 3)
    add("NAME_REQUIRED", "Name requires three characters");
  if (
    !Array.isArray(meta.startUrls) ||
    !meta.startUrls.length ||
    meta.startUrls.some(
      (x) => !publicUrl(x) && !/^\{\{[A-Za-z][\w.-]*\}\}$/.test(str(x)),
    )
  )
    add("START_URL_INVALID", "Use public URLs or declared URL variables");
  if (
    !Array.isArray(meta.allowedDomains) ||
    !meta.allowedDomains.length ||
    meta.allowedDomains.some(
      (x) => !/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(str(x)),
    )
  )
    add("DOMAIN_REQUIRED", "Declare explicit public domains");
  for (const name of ["includeRoutes", "excludeRoutes", "readOnlyPostRoutes"])
    if (
      meta[name] !== undefined &&
      (!Array.isArray(meta[name]) ||
        meta[name].some((x) => typeof x !== "string" || x.length > 1000))
    )
      add("SCOPE_INVALID", name + " must be a list");
  if (meta.exampleOnly !== undefined && typeof meta.exampleOnly !== "boolean")
    add("TYPE_MISMATCH", "exampleOnly must be boolean");
  if (
    meta.requiredFields !== undefined &&
    (!Array.isArray(meta.requiredFields) ||
      meta.requiredFields.some((x) => !registry.fields.includes(x)))
  )
    add("FIELD_INVALID", "Unknown required destination");
  try {
    settings(meta.controls, true);
  } catch (e) {
    add(e.code, e.message);
  }
  for (const r of rows) {
    const d = r.data,
      id = r.id;
    if (r.parent && !seen.has(r.parent))
      add("REFERENCE_MISSING", "Unknown parent " + r.parent, id);
    if (["step", "loop"].includes(r.type)) {
      if (r.parent && !["loop", "block"].includes(seen.get(r.parent)?.type))
        add("PARENT_INVALID", "Use a root, loop or block parent", id);
      const k = (r.parent || "root") + ":" + r.position;
      if (order.has(k))
        add(
          "ORDER_CONFLICT",
          "Executable nodes need unique sibling positions",
          id,
        );
      order.add(k);
    } else if (r.type === "field") {
      if (seen.get(r.parent)?.data.action !== "extract_record")
        add("PARENT_INVALID", "Field requires an extract_record parent", id);
    } else if (r.parent !== null)
      add("PARENT_INVALID", "This row must be at root", id);
    for (const ref of ["when", "assertion", "end"])
      if (d[ref] !== undefined && seen.get(d[ref])?.type !== "condition")
        add("REFERENCE_MISSING", "Unknown condition " + d[ref], id);
    for (const name of ["target", "next"])
      if (d[name] !== undefined && !locator(d[name]))
        add("LOCATOR_INVALID", "Invalid " + name + " locator", id);
    if (d.onError !== undefined && !registry.failureActions.includes(d.onError))
      add("FAILURE_ACTION_INVALID", "Unsupported error action", id);
    if (
      d.timeoutMs !== undefined &&
      (!Number.isInteger(d.timeoutMs) ||
        d.timeoutMs < 1000 ||
        d.timeoutMs > 180000)
    )
      add("TIMEOUT_INVALID", "Use 1000–180000 ms", id);
    if (
      d.retries !== undefined &&
      (!Number.isInteger(d.retries) || d.retries < 0 || d.retries > 12)
    )
      add("RETRY_INVALID", "Use 0–12 attempts", id);
    if (r.type === "step") {
      if (!registry.actions.includes(d.action))
        add("ACTION_UNSUPPORTED", "Unsupported action", id);
      if (
        ["click", "fill", "select_option", "hover", "follow_link"].includes(
          d.action,
        ) &&
        !d.target
      )
        add("LOCATOR_REQUIRED", "This action requires a target", id);
      if (
        d.action === "open_url" &&
        !publicUrl(d.url) &&
        !/^\{\{[A-Za-z][\w.-]*\}\}$/.test(str(d.url))
      )
        add("URL_INVALID", "Use a URL or declared URL variable", id);
      if (d.action === "call_block" && seen.get(d.block)?.type !== "block")
        add("REFERENCE_MISSING", "Unknown block", id);
      if (d.action === "assert" && !d.assertion)
        add("ASSERTION_REQUIRED", "Choose a condition", id);
      if (
        d.action === "extract_record" &&
        !rows.some((x) => x.type === "field" && x.parent === id)
      )
        add("FIELDS_REQUIRED", "Add field mappings", id);
      if (
        d.waitFor !== undefined &&
        ![
          "visible",
          "attached",
          "hidden",
          "detached",
          "domcontentloaded",
          "load",
          "networkidle",
        ].includes(d.waitFor)
      )
        add("WAIT_INVALID", "Unsupported page state", id);
    }
    if (r.type === "loop") {
      if (!registry.loopModes.includes(d.mode))
        add("LOOP_INVALID", "Unsupported loop", id);
      if (
        d.mode === "values" &&
        !Array.isArray(d.values) &&
        !/^\{\{[A-Za-z][\w.-]*\}\}$/.test(str(d.values))
      )
        add("LOOP_INVALID", "Supply a list or array variable", id);
      if (["elements", "pagination", "scroll"].includes(d.mode) && !d.target)
        add("LOCATOR_REQUIRED", "Choose the repeating results", id);
      if (d.mode === "pagination" && !d.next)
        add("LOCATOR_REQUIRED", "Choose the next control", id);
      if (
        !rows.some((x) => x.parent === id && ["step", "loop"].includes(x.type))
      )
        add("LOOP_EMPTY", "Add executable child actions", id);
    }
    if (r.type === "variable") {
      if (!keyPattern.test(str(d.name)) || variables.has(d.name))
        add("VARIABLE_INVALID", "Invalid, reserved or duplicate variable", id);
      if (
        /password|token|secret|authorization|cookie|session/i.test(str(d.name))
      )
        add(
          "SECRET_LITERAL_FORBIDDEN",
          "Use an encrypted browser profile for credentials",
          id,
        );
      variables.add(d.name);
      if (!registry.variableTypes.includes(d.type))
        add("TYPE_MISMATCH", "Unsupported variable type", id);
      if (d.default !== undefined && !valueType(d.default, str(d.type)))
        add("TYPE_MISMATCH", "Default does not match type", id);
      if (
        d.allowed !== undefined &&
        (!Array.isArray(d.allowed) ||
          d.allowed.some((x) => !valueType(x, str(d.type))))
      )
        add("TYPE_MISMATCH", "Allowed values do not match type", id);
    }
    if (r.type === "condition" && !condition(d))
      add("CONDITION_INVALID", "Invalid condition tree", id);
    if (
      meta.mode === "http" &&
      r.type === "step" &&
      ![
        "open_url",
        "follow_link",
        "extract_record",
        "call_block",
        "assert",
        "checkpoint",
        "capture_evidence",
        "download_evidence",
        "wait",
      ].includes(d.action)
    )
      add(
        "MODE_CAPABILITY_INVALID",
        "Use browser mode for interactive steps",
        id,
      );
    if (meta.mode === "http" && r.type === "loop" && d.mode === "scroll")
      add("MODE_CAPABILITY_INVALID", "Use browser mode for scrolling", id);
    if (
      meta.mode === "http" &&
      [d.target, d.next]
        .filter(Boolean)
        .some((l) => !["css", "xpath"].includes(l.kind))
    )
      add(
        "MODE_CAPABILITY_INVALID",
        "HTTP supports CSS and XPath locators",
        id,
      );
    if (r.type === "field") {
      if (
        d.transforms?.includes("dictionary") &&
        !keyPattern.test(str(d.dictionary))
      )
        add("DICTIONARY_REQUIRED", "Choose a dictionary", id);
      if (!registry.fields.includes(d.destination))
        add("FIELD_INVALID", "Unknown JobKix destination", id);
      if (!d.target && d.value === undefined && !d.structuredPath)
        add("EXTRACTION_SOURCE_REQUIRED", "Choose a field source", id);
      if (
        d.transforms !== undefined &&
        (!Array.isArray(d.transforms) ||
          d.transforms.some((x) => !registry.transforms.includes(x)))
      )
        add("TRANSFORM_INVALID", "Unsupported transform", id);
    }
    if (
      r.type === "label" &&
      (!["setting", "occupation", "tag"].includes(d.kind) ||
        !keyPattern.test(str(d.key)))
    )
      add("TAXONOMY_UNKNOWN", "Choose a registered label", id);
    if (r.type === "schedule" && d.enabled === true)
      add(
        "SCHEDULE_MUST_START_DISABLED",
        "Imported schedules start disabled",
        id,
      );
    let node = r;
    const path = new Set();
    while (node) {
      if (path.has(node.id)) {
        add("WORKFLOW_CYCLE", "Parent cycle", id);
        break;
      }
      path.add(node.id);
      node = seen.get(node.parent);
    }
  }
  const calls = new Map(
    rows
      .filter((r) => r.type === "block")
      .map((b) => [
        b.id,
        rows
          .filter((r) => r.data.action === "call_block")
          .filter((r) => {
            let n = r.parent;
            const visit = new Set();
            while (n && !visit.has(n)) {
              if (n === b.id) return true;
              visit.add(n);
              n = seen.get(n)?.parent;
            }
            return false;
          })
          .map((r) => r.data.block),
      ]),
  );
  const visited = new Set(),
    active = new Set();
  function visit(id) {
    if (active.has(id)) {
      add("WORKFLOW_CYCLE", "Recursive block " + id, id);
      return;
    }
    if (visited.has(id)) return;
    active.add(id);
    for (const x of calls.get(id) || []) visit(x);
    active.delete(id);
    visited.add(id);
  }
  for (const id of calls.keys()) visit(id);
  for (const block of rows.filter((r) => r.type === "block")) {
    for (const [name, type] of Object.entries(record(block.data.inputs))) {
      if (!keyPattern.test(name) || !registry.variableTypes.includes(type))
        add("BLOCK_INPUT_INVALID", "Declare typed block inputs", block.id);
      variables.add(name);
    }
  }
  const text = JSON.stringify(rows);
  if (
    /"(?:password|token|secret|authorization|cookie|javascript|script|shell|python|sql)"\s*:/i.test(
      text,
    )
  )
    add(
      "SECRET_LITERAL_FORBIDDEN",
      "Code and credential literals are prohibited",
    );
  for (const match of text.matchAll(/\{\{([A-Za-z][\w.-]*)\}\}/g))
    if (
      !variables.has(match[1]) &&
      !rows.some((r) => r.type === "loop" && r.data.variable === match[1])
    )
      add("REFERENCE_MISSING", "Unknown variable " + match[1]);
  const recipe = { schema: registry.schema, key: str(p.key), rows };
  if (!children(recipe, null).length) add("WORKFLOW_EMPTY", "Add root actions");
  return { recipe, issues };
}
function requireRecipe(p) {
  const r = validateRecipe(p);
  if (r.issues.length)
    throw new RobotError(
      "RECIPE_INVALID",
      "Recipe validation failed",
      r.issues,
    );
  return r.recipe;
}
function bindVariables(recipe, input) {
  const p = record(input),
    out = {},
    rows = recipe.rows.filter((r) => r.type === "variable");
  for (const k of Object.keys(p))
    if (!rows.some((r) => r.data.name === k))
      throw new RobotError("VARIABLE_INVALID", k);
  for (const r of rows) {
    const d = r.data,
      v = p[d.name] ?? d.default;
    if (v === undefined) {
      if (d.required) throw new RobotError("VARIABLE_REQUIRED", d.name);
      continue;
    }
    if (
      !valueType(v, d.type) ||
      (Array.isArray(d.allowed) &&
        !d.allowed.some((x) => canonical(x) === canonical(v)))
    )
      throw new RobotError("TYPE_MISMATCH", d.name);
    out[d.name] = v;
  }
  return out;
}
function exampleRecipe() {
  return {
    schema: registry.schema,
    key: "example.vacancy-collector",
    rows: [
      {
        id: "recipe",
        type: "recipe",
        parent: null,
        position: 0,
        data: {
          name: "Example vacancy collector",
          description:
            "Illustrative fixture only; replace and verify before activation.",
          startUrls: ["https://jobs.example.com/jobs"],
          allowedDomains: ["jobs.example.com"],
          exampleOnly: true,
          mode: "browser",
          requiredFields: ["title", "url"],
        },
      },
      {
        id: "open",
        type: "step",
        parent: null,
        position: 0,
        data: {
          action: "open_url",
          url: "{{startUrl}}",
          label: "Open listings",
        },
      },
      {
        id: "pages",
        type: "loop",
        parent: null,
        position: 1,
        data: {
          mode: "pagination",
          target: { kind: "css", value: "article.job" },
          next: { kind: "css", value: "a.next" },
          label: "Every result page",
        },
      },
      {
        id: "offers",
        type: "loop",
        parent: "pages",
        position: 0,
        data: {
          mode: "elements",
          target: { kind: "css", value: "article.job" },
          label: "Every vacancy",
        },
      },
      {
        id: "collect",
        type: "step",
        parent: "offers",
        position: 0,
        data: { action: "extract_record", label: "Prepare vacancy" },
      },
      {
        id: "title",
        type: "field",
        parent: "collect",
        position: 0,
        data: {
          destination: "title",
          target: { kind: "css", value: "h2" },
          transforms: ["trim"],
          required: true,
        },
      },
      {
        id: "url",
        type: "field",
        parent: "collect",
        position: 1,
        data: {
          destination: "url",
          target: { kind: "css", value: "a" },
          attribute: "href",
          transforms: ["url"],
          required: true,
        },
      },
    ],
  };
}
function bindBlock(recipe, id, input) {
  const block = recipe.rows.find((r) => r.id === id && r.type === "block");
  if (!block) throw new RobotError("REFERENCE_MISSING");
  const types = record(block.data.inputs),
    values = record(input);
  if (
    Object.keys(values).some((k) => !Object.hasOwn(types, k)) ||
    Object.entries(types).some(([k, t]) => !valueType(values[k], t))
  )
    throw new RobotError("BLOCK_INPUT_INVALID");
  return values;
}
module.exports = {
  bindBlock,
  registry,
  record,
  str,
  keyPattern,
  RobotError,
  canonical,
  publicUrl,
  defaults,
  settings,
  metadata,
  children,
  validateRecipe,
  requireRecipe,
  bindVariables,
  exampleRecipe,
};
