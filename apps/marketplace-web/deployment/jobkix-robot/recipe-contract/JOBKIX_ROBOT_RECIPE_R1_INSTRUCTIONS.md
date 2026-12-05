# JobKix complete recipe — author instructions

Schema: jobkix.robot.recipe/1. Produce ONE complete CSV, not a list of URLs.
Exact header: schema_version,recipe_key,row_type,row_id,parent_id,position,payload_json

UTF-8, standard CSV quoting. payload_json is one JSON object; double quotes inside quoted CSV cells. IDs are unique; positions are non-negative integers. All rows share one recipe_key. Root parent_id is blank. Steps/loops belong to root, loop or block. Fields belong to extract_record. Other row types are roots. Declare all variables; startUrl is a reserved built-in for the current starting route.

Row types: recipe, variable, step, condition, loop, block, field, label, schedule.
Actions: open_url, click, fill, select_option, press_key, hover, scroll, wait, switch_tab, switch_frame, follow_link, extract_record, download_evidence, call_block, assert, capture_evidence, checkpoint.
Operators: exists, not_exists, eq, ne, contains, matches, gt, gte, lt, lte, is_empty, and, or, not.
Transforms: trim, whitespace, text, sanitize, date, number, url, dictionary, split, join.
Variable types: string, number, boolean, url, date, string[], number[], boolean[], url[], date[].
JobKix destinations: title, company, city, country, description, url, externalId, remote, salary, postedAt, settingId, occupationId, workSchedule, contractType, sponsorship, relocation, region, duties, requirements, benefits, languages, ageCohorts, workLocation, originalLocale, overseasApplicants, applyUrl, expiresAt, compensationMinimum, compensationMaximum, currency, compensationUnit, hoursPerWeek, liveIn.

Use the installed dictionary for permitted keys and values. Conditions use typed values and vars/record/page/run paths. No arbitrary expression evaluation. Pagination children collect the CURRENT page; the engine checks and follows next after collection. Do not click Next again inside a pagination body.

Do not invent selectors or claim untested selectors are verified. Document assumptions in recipe.description. Verification receipts come from actual execution only. Example URLs/selectors are illustrative. Replace them when teaching explicit recipes. R28 normal Run can create a native discovery revision for an incomplete template on its uniquely bound approved source; no fake selectors or verification receipts are accepted. Explicit mappings take precedence over native missing-field enrichment. Include title and URL field mappings in custom recipes. Use Recover on existing canonical vacancies to revisit original detail URLs without duplication.

Never include passwords, tokens, cookies, scripts, shell/Python/SQL, permission overrides, automatic publication, messaging, purchases or account/application submission. Search-form submission is permitted navigation. Missing offer facts stay missing. Taxonomy/labels must reference installed published/registered keys; importing a recipe cannot publish new taxonomy or grant source rights.

Use downloaded example and dictionary together. Locator: {"kind":"css|xpath|role|text|attribute","value":"observed selector","name":"optional role name","count":1,"alternatives":[]}. Variables have name/type/required/default/allowed. Steps use action and typed arguments; fields use destination and target/value/structuredPath. Conditions use op and typed left/right or target; and/or/not use conditions[].

An invalid row rejects the WHOLE import. Never silently delete failed rows. Imports save disabled drafts. Imported schedules must be disabled. Preserve recipe key and use expected revision for updates. No import executes browser actions or approves offers.
