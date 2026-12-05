import {
  registry,
  record,
  validateRecipe,
  canonical,
  exampleRecipe,
  RobotError,
  type Recipe,
  type Problem,
} from "./contracts";

export function parseCells(input: string): { cells: string[]; line: number }[] {
  const text = input.replace(/^\uFEFF/, ""),
    rows: { cells: string[]; line: number }[] = [];
  let cells: string[] = [],
    cell = "",
    quoted = false,
    closed = false,
    line = 1,
    start = 1;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === undefined)
        throw new RobotError("CSV_QUOTE_INVALID", "Unclosed quoted cell", [
          {
            row: start,
            column: String(cells.length + 1),
            code: "CSV_QUOTE_INVALID",
            message: "Close the quoted cell",
          },
        ]);
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else {
        cell += c;
        if (c === "\n") line++;
      }
      continue;
    }
    if (c === '"') {
      if (cell || closed)
        throw new RobotError(
          "CSV_QUOTE_INVALID",
          "Quote inside an unquoted cell",
        );
      quoted = true;
      continue;
    }
    if (c === "," || c === "\n" || c === "\r" || c === undefined) {
      cells.push(cell);
      cell = "";
      closed = false;
      if (c !== ",") {
        if (cells.some((x) => x !== "")) rows.push({ cells, line: start });
        cells = [];
        if (c === "\r" && text[i + 1] === "\n") i++;
        if (c !== undefined) line++;
        start = line;
      }
      continue;
    }
    if (closed)
      throw new RobotError("CSV_QUOTE_INVALID", "Text after a closing quote");
    cell += c;
  }
  return rows;
}
export function importRecipe(csv: string): {
  recipe: Recipe;
  issues: Problem[];
  rows: number;
} {
  const parsed = parseCells(csv);
  if (
    !parsed.length ||
    canonical(parsed[0].cells) !== canonical(registry.headers)
  )
    throw new RobotError(
      "CSV_HEADER_INVALID",
      "Required header: " + registry.headers.join(","),
    );
  const issues: Problem[] = [],
    rows: Recipe["rows"] = [];
  let key = "";
  for (const { cells, line } of parsed.slice(1)) {
    if (cells.length !== registry.headers.length) {
      issues.push({
        row: line,
        code: "CSV_COLUMN_COUNT",
        message: "Expected seven cells",
      });
      continue;
    }
    const [schema, k, type, id, parent, position, payload] = cells;
    if (schema !== registry.schema)
      issues.push({
        row: line,
        column: "schema_version",
        code: "SCHEMA_UNSUPPORTED",
        message: "Use " + registry.schema,
      });
    if (!key) key = k;
    if (k !== key)
      issues.push({
        row: line,
        column: "recipe_key",
        code: "RECIPE_KEY_CONFLICT",
        message: "One complete recipe per file",
      });
    let data: Record<string, unknown> = {};
    try {
      const p = JSON.parse(payload);
      if (!p || typeof p !== "object" || Array.isArray(p)) throw Error();
      data = record(p);
    } catch {
      issues.push({
        row: line,
        column: "payload_json",
        code: "JSON_INVALID",
        message: "Supply one valid JSON object",
      });
    }
    if (!/^\d+$/.test(position))
      issues.push({
        row: line,
        column: "position",
        code: "ORDER_INVALID",
        message: "Use a non-negative integer",
      });
    rows.push({
      id,
      type,
      parent: parent || null,
      position: Number(position),
      data,
    });
  }
  const checked = validateRecipe({ schema: registry.schema, key, rows });
  for (const issue of checked.issues) {
    const physical = parsed.slice(1).find((r) => r.cells[3] === issue.id);
    issues.push({
      ...issue,
      row: physical?.line,
      column:
        issue.code === "COLUMN_UNSUPPORTED" ? "payload_json" : issue.column,
    });
  }
  return { recipe: checked.recipe, issues, rows: parsed.length - 1 };
}
const escape = (v: string) =>
  /[",\r\n]/.test(v) ? '"' + v.replaceAll('"', '""') + '"' : v;
export function exportRecipe(recipe: Recipe): string {
  return (
    [
      registry.headers.join(","),
      ...recipe.rows.map((r) =>
        [
          registry.schema,
          recipe.key,
          r.type,
          r.id,
          r.parent || "",
          String(r.position),
          canonical(r.data),
        ]
          .map(escape)
          .join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}
export function recipeDownload(
  kind: string,
  recipe?: Recipe,
): { filename: string; content: string; mime: string } {
  if (kind === "template")
    return {
      filename: "JOBKIX_ROBOT_RECIPE_R1_TEMPLATE.csv",
      content: registry.headers.join(",") + "\r\n",
      mime: "text/csv; charset=utf-8",
    };
  if (kind === "example")
    return {
      filename: "JOBKIX_ROBOT_RECIPE_R1_EXAMPLE.csv",
      content: exportRecipe(exampleRecipe()),
      mime: "text/csv; charset=utf-8",
    };
  if (kind === "export" && recipe)
    return {
      filename: recipe.key + ".csv",
      content: exportRecipe(recipe),
      mime: "text/csv; charset=utf-8",
    };
  if (kind === "dictionary")
    return {
      filename: "JOBKIX_ROBOT_RECIPE_R1_DICTIONARY.json",
      content: JSON.stringify(registry, null, 2),
      mime: "application/json; charset=utf-8",
    };
  if (kind === "instructions")
    return {
      filename: "JOBKIX_ROBOT_RECIPE_R1_INSTRUCTIONS.md",
      content: botInstructions(),
      mime: "text/markdown; charset=utf-8",
    };
  throw new RobotError("DOWNLOAD_INVALID");
}
export function botInstructions(): string {
  return `# JobKix complete recipe — author instructions

Schema: ${registry.schema}. Produce ONE complete CSV, not a list of URLs.
Exact header: ${registry.headers.join(",")}

UTF-8, standard CSV quoting. payload_json is one JSON object; double quotes inside quoted CSV cells. IDs are unique; positions are non-negative integers. All rows share one recipe_key. Root parent_id is blank. Steps/loops belong to root, loop or block. Fields belong to extract_record. Other row types are roots. Declare all variables; startUrl is a reserved built-in for the current starting route.

Row types: ${registry.rowTypes.join(", ")}.
Actions: ${registry.actions.join(", ")}.
Operators: ${registry.operators.join(", ")}.
Transforms: ${registry.transforms.join(", ")}.
Variable types: ${registry.variableTypes.join(", ")}.
JobKix destinations: ${registry.fields.join(", ")}.

Use the installed dictionary for permitted keys and values. Conditions use typed values and vars/record/page/run paths. No arbitrary expression evaluation. Pagination children collect the CURRENT page; the engine checks and follows next after collection. Do not click Next again inside a pagination body.

Do not invent selectors or claim untested selectors are verified. Document assumptions in recipe.description. Verification receipts come from actual execution only. Example URLs/selectors are illustrative. Replace them when teaching explicit recipes. R28 normal Run can create a native discovery revision for an incomplete template on its uniquely bound approved source; no fake selectors or verification receipts are accepted. Explicit mappings take precedence over native missing-field enrichment. Include title and URL field mappings in custom recipes. Use Recover on existing canonical vacancies to revisit original detail URLs without duplication.

Never include passwords, tokens, cookies, scripts, shell/Python/SQL, permission overrides, automatic publication, messaging, purchases or account/application submission. Search-form submission is permitted navigation. Missing offer facts stay missing. Taxonomy/labels must reference installed published/registered keys; importing a recipe cannot publish new taxonomy or grant source rights.

Use downloaded example and dictionary together. Locator: {"kind":"css|xpath|role|text|attribute","value":"observed selector","name":"optional role name","count":1,"alternatives":[]}. Variables have name/type/required/default/allowed. Steps use action and typed arguments; fields use destination and target/value/structuredPath. Conditions use op and typed left/right or target; and/or/not use conditions[].

An invalid row rejects the WHOLE import. Never silently delete failed rows. Imports save disabled drafts. Imported schedules must be disabled. Preserve recipe key and use expected revision for updates. No import executes browser actions or approves offers.
`;
}
