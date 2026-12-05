"""Interpreted, typed workflow execution. No eval, shell, model, or generated code."""

from __future__ import annotations
import asyncio, datetime as dt, hashlib, json, re, time
import regex as safe_regex
from urllib.parse import urljoin
from scrapling.parser import Selector
from .contracts import RobotFailure, metadata, children, validate
from .security import permitted, safe_url
from .browser import SECRET_SELECTOR
from .smart_extract import enrich
from .discovery import MARKER, discover, run_discovery


class Executor:
    def __init__(
        self,
        session,
        recipe,
        variables,
        controls,
        checkpoint=None,
        dictionaries=None,
        emit=None,
        save=None,
        evidence=None,
    ):
        self.session, self.recipe, self.variables = session, recipe, dict(variables)
        self.controls, self.checkpoint = controls, dict(checkpoint or {})
        self.dictionaries = dictionaries or {}
        self.emit, self.save, self.evidence = emit, save, evidence
        self.meta, self.by_id = metadata(recipe), {r["id"]: r for r in recipe["rows"]}
        self.record, self.root = {}, None
        # The database seen ledger is authoritative; only a small acceleration cache lives here.
        self.samples, self.identities = [], {}
        self.record_count = int(
            self.checkpoint.get("records", len(self.checkpoint.get("identities", [])))
        )
        old_pages = self.checkpoint.get("pageCache", self.checkpoint.get("pages", []))
        self.pages = dict.fromkeys(old_pages[-128:])
        self.page_count = int(self.checkpoint.get("pageCount", len(old_pages)))
        self.loops = self.checkpoint.setdefault("loops", {})
        self.next_route = int(
            self.checkpoint.get("nextRoute", len(self.checkpoint.get("doneRoutes", [])))
        )
        self.progress = {"records": self.record_count, "pages": self.page_count}
        self.start, self.prior_seconds = time.monotonic(), float(
            self.checkpoint.get("elapsedSeconds", 0)
        )
        self.stop_state = None
        self.current_route = None
        self.frame = None
        self.assertions = 0
        self.action_count = 0
        self.pending = []
        self.last_flush = self.last_save = time.monotonic()
        self.last_durable = json.loads(json.dumps(self.checkpoint))
        self.rejected = int(self.checkpoint.get("rejectedRecords",0))
        self.duplicates = int(self.checkpoint.get("duplicateRecords",0))
        self.discovered = int(self.checkpoint.get("discoveredRecords",self.record_count))
        self.incomplete = int(self.checkpoint.get("incompleteRecords",0))
        self.qualified_records = int(self.checkpoint.get("qualifiedRecords",0))

    def resolve(self, value):
        if isinstance(value, dict) and "ref" in value:
            ref = value["ref"].split(".")
            source = {
                "vars": self.variables,
                "record": self.record,
                "page": {"url": self.session.page.url},
                "run": self.progress,
            }.get(ref[0], {})
            for key in ref[1:]:
                source = source.get(key) if isinstance(source, dict) else None
            return source
        if isinstance(value, str):
            match = re.fullmatch(r"\{\{([\w.-]+)\}\}", value)
            if match:
                if match[1] not in self.variables:
                    raise RobotFailure("VARIABLE_REQUIRED")
                return self.variables[match[1]]
            return re.sub(
                r"\{\{([\w.-]+)\}\}", lambda m: str(self.variables.get(m[1], "")), value
            )
        if isinstance(value, list):
            return [self.resolve(x) for x in value]
        return value

    def remember_page(self, url):
        if url not in self.pages:
            self.page_count += 1
            self.pages[url] = None
            if len(self.pages) > 128:
                self.pages.pop(next(iter(self.pages)))

    def snapshot(self):
        for legacy in ("identities", "pages", "doneRoutes"):
            self.checkpoint.pop(legacy, None)
        self.checkpoint.update(
            elapsedSeconds=self.prior_seconds + time.monotonic() - self.start,
            records=self.record_count,
            pageCount=self.page_count,
            pageCache=list(self.pages),
            nextRoute=self.next_route,
        )
        return self.checkpoint

    async def flush(self):
        if not self.pending:
            return
        items = list(self.pending)
        result = await self.emit(items) if self.emit else None
        accepted = len(items) if result is None else int(result.get("accepted", 0))
        duplicates = 0 if result is None else int(result.get("duplicates", 0))
        rejected = len(items) - accepted - duplicates
        if min(accepted, duplicates, rejected) < 0:
            raise RobotFailure("BATCH_ACK_INVALID", "blocked")
        self.record_count += accepted
        # This count is conservative when a batch contains any incomplete/rejected items.
        self.qualified_records += max(0,accepted-sum(bool(x.get("_r28_missingFields")) for x in items))
        self.duplicates += duplicates
        self.rejected += rejected
        self.pending.clear()
        self.last_flush = time.monotonic()

    async def persist(self, force=False):
        now = time.monotonic()
        if not force and now-self.last_save < 10 and len(self.pending)<40:
            if self.pending and now-self.last_flush>=5:
                await self.flush()
            return
        await self.flush()
        self.snapshot()
        self.checkpoint.update(rejectedRecords=self.rejected,duplicateRecords=self.duplicates,discoveredRecords=self.discovered,incompleteRecords=self.incomplete,qualifiedRecords=self.qualified_records)
        self.progress.update(records=self.record_count, rejectedRecords=self.rejected,
                             duplicateRecords=self.duplicates, discoveredRecords=self.discovered,incompleteRecords=self.incomplete,qualifiedRecords=self.qualified_records)
        if self.save:
            await self.save(self.checkpoint, self.progress)
        self.last_durable = json.loads(json.dumps(self.checkpoint))
        self.last_save = now

    async def boundary(self, step=None):
        self.action_count += 1
        elapsed = time.monotonic() - self.start
        self.snapshot()
        self.progress.update(
            records=self.record_count,
            pages=self.page_count,
            elapsedSeconds=round(self.prior_seconds + elapsed),
            step=step["id"] if step else "",
            label=step["data"].get("label", "") if step else "",
            url=safe_url(self.session.page.url),
        )
        if self.stop_state:
            raise RobotFailure("OPERATOR_CONTROL", self.stop_state)
        await self.persist()
        while self.session.manual:
            if self.stop_state:
                raise RobotFailure("OPERATOR_CONTROL", self.stop_state)
            if time.monotonic() - self.start >= self.controls["sliceSeconds"]:
                raise RobotFailure("EXECUTION_SLICE_COMPLETE", "queued")
            await asyncio.sleep(0.2)
        if (
            self.controls.get("maxMinutes") is not None
            and self.prior_seconds + elapsed >= self.controls["maxMinutes"] * 60
        ):
            raise RobotFailure("TIME_BUDGET_REACHED", "partial")
        if (
            self.controls.get("maxPages") is not None
            and self.page_count > self.controls["maxPages"]
        ):
            raise RobotFailure("PAGE_BUDGET_REACHED", "partial")
        if (
            self.controls.get("maxResults") is not None
            and self.record_count + len(self.pending) >= self.controls["maxResults"]
        ):
            raise RobotFailure("RESULT_BUDGET_REACHED", "partial")
        if elapsed >= self.controls["sliceSeconds"]:
            raise RobotFailure("EXECUTION_SLICE_COMPLETE", "queued")
        await self.session.detect_intervention()

    async def nap(self, seconds):
        until = time.monotonic() + seconds
        while time.monotonic() < until:
            if self.stop_state:
                raise RobotFailure("OPERATOR_CONTROL", self.stop_state)
            if time.monotonic() - self.start >= self.controls["sliceSeconds"]:
                raise RobotFailure("EXECUTION_SLICE_COMPLETE", "queued")
            if (
                self.controls.get("maxMinutes") is not None
                and self.prior_seconds + time.monotonic() - self.start
                >= self.controls["maxMinutes"] * 60
            ):
                raise RobotFailure("TIME_BUDGET_REACHED", "partial")
            await asyncio.sleep(min(0.25, until - time.monotonic()))

    async def condition(self, reference):
        c = self.by_id[reference]["data"] if isinstance(reference, str) else reference
        op = c["op"]
        if op == "and":
            return all([await self.condition(x) for x in c["conditions"]])
        if op == "or":
            return any([await self.condition(x) for x in c["conditions"]])
        if op == "not":
            return not await self.condition(c["conditions"][0])
        if op in ("exists", "not_exists"):
            try:
                exists = (
                    await (
                        await self.session.locator(c["target"], self.root or self.frame)
                    ).count()
                    > 0
                )
            except RobotFailure:
                exists = False
            return exists if op == "exists" else not exists
        a, b = self.resolve(c.get("left")), self.resolve(c.get("right"))
        if op == "eq":
            return a == b
        if op == "ne":
            return a != b
        if op == "contains":
            return b in a if isinstance(a, (list, str, dict)) else False
        if op == "is_empty":
            return a in (None, "", [], {})
        if op == "matches":
            try:
                return safe_regex.search(str(b), str(a), timeout=0.05) is not None
            except TimeoutError:
                raise RobotFailure(
                    "CONDITION_TIMEOUT", "intervention_required"
                ) from None
            except safe_regex.error:
                raise RobotFailure("CONDITION_INVALID") from None
        try:
            return {
                "gt": lambda: a > b,
                "gte": lambda: a >= b,
                "lt": lambda: a < b,
                "lte": lambda: a <= b,
            }[op]()
        except (TypeError, KeyError):
            return False

    async def run(self):
        routes = []
        for url in self.meta["startUrls"]:
            value = self.resolve(url)
            routes.extend(value if isinstance(value, list) else [value])
        if str(self.meta.get("description","")).startswith(MARKER):
            return await run_discovery(self,routes)
        for index, url in enumerate(routes):
            token = str(index) + ":" + hashlib.sha256(url.encode()).hexdigest()
            if index < self.next_route:
                continue
            self.current_route = token
            self.variables["startUrl"] = url
            await self.session.navigate(url)
            self.remember_page(url)
            await self.execute(children(self.recipe), f"route:{token}")
            self.next_route = index + 1
            await self.persist(force=True)
            if index+1<len(routes):
                await self.boundary()
        return {
            "records": self.record_count,
            "pages": self.page_count,
            "assertions": self.assertions,
            "assertionsPassed": self.qualified_records > 0,
            "rejected": self.rejected,
            "duplicates": self.duplicates,
            "samples": self.samples,
        }

    async def execute(self, rows, path):
        for row in rows:
            await self.boundary(row)
            data = row["data"]
            if data.get("when") and not await self.condition(data["when"]):
                continue
            attempts = (
                data.get("retries", self.controls["retryLimit"])
                if data.get("onError") == "retry"
                else 0
            )
            for attempt in range(attempts + 1):
                try:
                    if row["type"] == "loop":
                        await self.loop(row, path + "/" + row["id"])
                    else:
                        await self.step(row, path + "/" + row["id"])
                    if data.get("assertion") and data.get("action") != "assert":
                        if not await self.condition(data["assertion"]):
                            raise RobotFailure(
                                "ASSERTION_FAILED", "intervention_required"
                            )
                        self.assertions += 1
                    break
                except RobotFailure as error:
                    if error.state in (
                        "queued",
                        "paused",
                        "cancelled",
                        "partial",
                        "blocked",
                    ) or error.code in ("LEASE_LOST", "OPERATOR_CONTROL"):
                        raise
                    if attempt < attempts:
                        await self.nap(self.controls["backoffSeconds"] * (2**attempt))
                        continue
                    if data.get("onError") == "skip" and not data.get("required"):
                        self.session.events.append(
                            {
                                "action": "step_skipped",
                                "step": row["id"],
                                "code": error.code,
                            }
                        )
                        break
                    if data.get("onError") == "intervention":
                        raise RobotFailure(
                            error.code, "intervention_required"
                        ) from None
                    raise
                except Exception:
                    if attempt < attempts:
                        await self.nap(self.controls["backoffSeconds"] * (2**attempt))
                        continue
                    if data.get("onError") == "skip" and not data.get("required"):
                        self.session.events.append(
                            {
                                "action": "step_skipped",
                                "step": row["id"],
                                "code": "BROWSER_ACTION_FAILED",
                            }
                        )
                        break
                    raise RobotFailure(
                        "BROWSER_ACTION_FAILED", "intervention_required"
                    ) from None
            if data.get("action") in ("open_url","click","follow_link","press_key","select_option","scroll","hover","fill"):
                await self.nap(self.controls["paceMs"] / 1000)

    async def loop(self, row, path):
        d, parent_page, parent_root = row["data"], self.session.page, self.root
        body = children(self.recipe, row["id"])
        if d["mode"] == "values":
            values = self.resolve(d["values"])
            if not isinstance(values, list):
                raise RobotFailure("LOOP_VALUE_INVALID")
            cursor = self.loops.setdefault(path, {"index": 0})
            for index in range(cursor["index"], len(values)):
                value = values[index]
                self.variables[d.get("variable", row["id"])] = value
                await self.execute(body, path + "/" + str(index))
                cursor["index"] = index + 1
            self.loops.pop(path, None)
            return
        if d["mode"] == "elements":
            found = await self.session.locator(d["target"], parent_root or self.frame)
            count = await found.count()
            content = [await found.nth(i).inner_text() for i in range(count)]
            marker = hashlib.sha256(json.dumps(content).encode()).hexdigest()
            cursor_key = path + "@" + parent_page.url + "#" + marker
            cursor = self.loops.setdefault(cursor_key, {"index": 0})
            for index in range(cursor["index"], count):
                self.root = found.nth(index)
                try:
                    await self.execute(body, path + "/" + str(index))
                    cursor["index"] = index + 1
                finally:
                    # Follow-link opens a detail tab; the listing stays intact for the next result.
                    if self.session.page != parent_page:
                        await self.session.page.close()
                        self.session.page = parent_page
                    self.root = parent_root
            self.loops.pop(cursor_key, None)
            return
        cursor = self.loops.setdefault(path, {"url": parent_page.url, "pages": 0})
        if cursor.get("url") != self.session.page.url:
            await self.session.navigate(cursor["url"])
        signatures, no_progress = set(), 0
        while True:
            await self.boundary(row)
            self.root = parent_root
            before = self.discovered
            await self.execute(body, path + "/page:" + self.session.page.url)
            cursor.update(url=self.session.page.url, pages=cursor["pages"] + 1)
            if d.get("end") and await self.condition(d["end"]):
                break
            if d["mode"] == "pagination":
                try:
                    next_link = (
                        await self.session.locator(d["next"], self.frame)
                    ).first
                except RobotFailure as error:
                    if error.code!="LOCATOR_DRIFT":raise
                    _,fallback=discover(await self.session.page.content(),self.session.page.url)
                    if fallback:
                        permitted(fallback,self.meta["allowedDomains"],self.meta.get("includeRoutes",[]),self.meta.get("excludeRoutes",[]))
                        await self.session.navigate(fallback)
                        self.remember_page(fallback)
                        cursor["url"]=self.session.page.url
                        await self.nap(self.controls["paceMs"]/1000)
                        continue
                    if cursor["pages"]<=1:raise RobotFailure("PAGINATION_END_UNCONFIRMED","partial")
                    break  # Prior actual next transition plus absence of further controls.
                if (
                    await next_link.is_disabled()
                    or await next_link.get_attribute("aria-disabled") == "true"
                ):
                    break
                before_url = self.session.page.url
                before_results = await self.result_signature(d["target"])
                signature = (
                    before_url
                    + ":"
                    + before_results
                    + ":"
                    + str(await next_link.get_attribute("href"))
                )
                if signature in signatures:
                    raise RobotFailure("PAGINATION_CYCLE", "intervention_required")
                signatures.add(signature)
                async with self.session.lock:
                    await next_link.click()
                    await self.session.page.wait_for_load_state("domcontentloaded")
                deadline = (
                    time.monotonic()
                    + d.get("timeoutMs", self.controls["actionTimeoutMs"]) / 1000
                )
                while (
                    self.session.page.url == before_url
                    and await self.result_signature(d["target"]) == before_results
                ):
                    if time.monotonic() >= deadline:
                        raise RobotFailure(
                            "PAGINATION_STALLED", "intervention_required"
                        )
                    await self.nap(0.2)
                self.remember_page(
                    self.session.page.url
                    + "#"
                    + await self.result_signature(d["target"])
                )
                cursor["url"] = self.session.page.url
                await self.nap(self.controls["paceMs"] / 1000)
            else:
                async with self.session.lock:
                    await self.session.page.mouse.wheel(0, 800)
                await self.nap(max(0.3, self.controls["paceMs"] / 1000))
                if self.discovered == before:
                    no_progress += 1
                else:
                    no_progress = 0
                # Scroll end must be explicit; silently claiming all opportunities would be false.
                if no_progress >= int(d.get("noProgress", 3)):
                    raise RobotFailure("SCROLL_END_UNCONFIRMED", "partial")
        self.root = parent_root
        self.loops.pop(path, None)

    async def result_signature(self, target):
        found = await self.session.locator(target, self.frame)
        values = [await found.nth(i).inner_text() for i in range(await found.count())]
        return hashlib.sha256(json.dumps(values).encode()).hexdigest()

    async def step(self, row, path):
        d, action = row["data"], row["data"]["action"]
        if action == "call_block":
            old = dict(self.variables)
            bound = (
                await validate(
                    {
                        "recipe": self.recipe,
                        "id": d["block"],
                        "value": {
                            k: self.resolve(v) for k, v in d.get("inputs", {}).items()
                        },
                    },
                    "block",
                )
            )["inputs"]
            self.variables.update(bound)
            try:
                await self.execute(children(self.recipe, d["block"]), path + "/block")
            finally:
                self.variables = old
            return
        if action == "checkpoint":
            await self.persist(force=True)
            await self.boundary(row)
            return
        if action == "assert":
            if not await self.condition(d["assertion"]):
                raise RobotFailure("ASSERTION_FAILED", "intervention_required")
            self.assertions += 1
            return
        if action == "extract_record":
            await self.extract(row)
            return
        if action in ("capture_evidence", "download_evidence"):
            if self.evidence:
                url = self.resolve(d.get("url") or self.session.page.url)
                if d.get("target"):
                    target = (
                        await self.session.locator(d["target"], self.root or self.frame)
                    ).first
                    url = urljoin(
                        self.session.page.url,
                        await target.get_attribute(d.get("attribute", "href")) or "",
                    )
                await self.evidence(row, url)
            return
        async with self.session.lock:
            page = self.session.page
            if hasattr(page, "set_default_timeout"):
                page.set_default_timeout(
                    d.get("timeoutMs", self.controls["actionTimeoutMs"])
                )
            target = (
                await self.session.locator(d["target"], self.root or self.frame)
                if d.get("target")
                else None
            )
            if action == "open_url":
                await self.session.navigate(self.resolve(d["url"]))
                self.root, self.frame = None, None
                self.remember_page(page.url)
            elif action == "click":
                if await target.count() != 1:
                    raise RobotFailure("LOCATOR_AMBIGUOUS", "intervention_required")
                await target.click()
            elif action == "fill":
                if await target.evaluate(
                    "e=>e.matches("
                    + json.dumps(SECRET_SELECTOR)
                    + ')||/password|secret|token|auth|cookie|session/i.test(e.name||"")'
                ):
                    raise RobotFailure(
                        "SECRET_REQUIRES_MANUAL_INPUT", "intervention_required"
                    )
                await target.fill(str(self.resolve(d.get("value", ""))))
            elif action == "select_option":
                await target.select_option(str(self.resolve(d.get("value", ""))))
            elif action == "press_key":
                value = str(self.resolve(d.get("value", "Enter")))
                if not re.fullmatch(
                    r"(Enter|Tab|Escape|Arrow(Up|Down|Left|Right)|Space|Backspace|Home|End)",
                    value,
                ):
                    raise RobotFailure("KEY_INVALID")
                await (target or page.keyboard).press(value)
            elif action == "hover":
                await target.hover()
            elif action == "scroll":
                await page.mouse.wheel(0, float(d.get("distance", 650)))
            elif action == "wait":
                state = d.get("waitFor", "domcontentloaded")
                if target:
                    await target.wait_for(
                        state=(
                            state
                            if state in ("visible", "attached", "hidden", "detached")
                            else "visible"
                        ),
                        timeout=d.get("timeoutMs", self.controls["actionTimeoutMs"]),
                    )
                else:
                    await page.wait_for_load_state(
                        state,
                        timeout=d.get("timeoutMs", self.controls["actionTimeoutMs"]),
                    )
            elif action == "switch_tab":
                pages = self.session.context.pages
                index = int(d.get("index", -1))
                if not -len(pages) <= index < len(pages):
                    raise RobotFailure("TAB_UNAVAILABLE")
                self.session.page = pages[index]
                self.root, self.frame = None, None
                permitted(self.session.page.url, self.meta["allowedDomains"])
            elif action == "switch_frame":
                if not d.get("frame"):
                    self.frame = None
                else:
                    matches = [
                        f
                        for f in page.frames
                        if f.name == d["frame"] or f.url == d["frame"]
                    ]
                    if len(matches) != 1:
                        raise RobotFailure("FRAME_UNAVAILABLE")
                    permitted(matches[0].url, self.meta["allowedDomains"])
                    self.frame, self.root = matches[0], None
            elif action == "follow_link":
                url = urljoin(
                    page.url,
                    await target.get_attribute(d.get("attribute", "href")) or "",
                )
                permitted(
                    url,
                    self.meta["allowedDomains"],
                    self.meta.get("includeRoutes"),
                    self.meta.get("excludeRoutes", []),
                )
                detail = await self.session.context.new_page()
                self.session.page, self.root, self.frame = detail, None, None
                await self.session.navigate(url)
                self.remember_page(url)
            else:
                raise RobotFailure("ACTION_UNSUPPORTED")

    async def transform(self, value, d):
        for name in d.get("transforms", []):
            if name == "trim":
                value = str(value or "").strip()
            elif name == "whitespace":
                value = re.sub(r"\s+", " ", str(value or "")).strip()
            elif name in ("text", "sanitize"):
                value = Selector(str(value or "")).get_all_text(
                    separator=" ", strip=True
                )
            elif name == "url":
                value = urljoin(self.session.page.url, str(value or ""))
            elif name == "number":
                source = str(value)
                locale = d.get("locale", self.controls["locale"]).split("-")[0].lower()
                comma = locale in ("fr", "de", "es", "it", "pt", "nl", "tr")
                source = re.sub(r"[^0-9.,+\-]", "", source)
                source = (
                    source.replace(".", "").replace(",", ".")
                    if comma
                    else source.replace(",", "")
                )
                value = float(source)
            elif name == "date":
                source = str(value)
                value = (
                    dt.datetime.strptime(source, d["format"]).isoformat()
                    if d.get("format")
                    else dt.datetime.fromisoformat(
                        source.replace("Z", "+00:00")
                    ).isoformat()
                )
            elif name == "dictionary":
                dictionary = self.dictionaries.get(d.get("dictionary"))
                if dictionary is None or str(value) not in dictionary:
                    raise RobotFailure(
                        "DICTIONARY_VALUE_UNMAPPED", "intervention_required"
                    )
                value = dictionary[str(value)]
            elif name == "split":
                value = [
                    x.strip()
                    for x in str(value or "").split(d.get("separator", "\n"))
                    if x.strip()
                ]
            elif name == "join":
                value = (
                    d.get("separator", "\n").join(map(str, value))
                    if isinstance(value, list)
                    else value
                )
        return value

    async def extract(self, row):
        collected, proofs = {}, {}
        required_fields=set(self.meta.get("requiredFields",["title","url"]))
        structured = None
        async with self.session.lock:
            html = await self.session.page.content()
            for field in sorted(
                (
                    r
                    for r in self.recipe["rows"]
                    if r.get("parent") == row["id"] and r["type"] == "field"
                ),
                key=lambda r: r["position"],
            ):
                d, value = field["data"], None
                if d.get("required"):
                    required_fields.add(d["destination"])
                try:
                    if "value" in d:
                        value = self.resolve(d["value"])
                    elif "structuredPath" in d:
                        if structured is None:
                            structured = []
                            for raw in (
                                Selector(html)
                                .css('script[type="application/ld+json"]::text')
                                .getall()
                            ):
                                try:
                                    parsed = json.loads(raw)
                                    values = (
                                        parsed
                                        if isinstance(parsed, list)
                                        else parsed.get("@graph", [parsed])
                                    )
                                    structured.extend(
                                        v
                                        for v in values
                                        if isinstance(v, dict)
                                        and (
                                            v.get("@type") == "JobPosting"
                                            or "JobPosting" in v.get("@type", [])
                                        )
                                    )
                                except (ValueError, TypeError):
                                    continue
                        if len(structured) != 1:
                            raise RobotFailure(
                                "STRUCTURED_RECORD_AMBIGUOUS", "intervention_required"
                            )
                        value = structured[0]
                        for part in d["structuredPath"].split("."):
                            value = (
                                value.get(part)
                                if isinstance(value, dict)
                                else (
                                    value[int(part)]
                                    if isinstance(value, list) and part.isdigit()
                                    else None
                                )
                            )
                    else:
                        target = (
                            await self.session.locator(
                                d["target"], self.root or self.frame
                            )
                        ).first
                        if await target.evaluate(
                            "e=>e.matches("
                            + json.dumps(SECRET_SELECTOR)
                            + ')||/password|token|secret|auth|session|cookie/i.test(e.name||"")'
                        ):
                            raise RobotFailure("SECRET_EXTRACTION_BLOCKED")
                        value = (
                            await target.get_attribute(d["attribute"])
                            if d.get("attribute")
                            else await target.inner_text()
                        )
                    value = await self.transform(value, d)
                except RobotFailure as error:
                    if error.code in ("SECRET_EXTRACTION_BLOCKED","PRIVATE_DESTINATION_BLOCKED","SOURCE_SCOPE_INVALID","LEASE_LOST","HUMAN_INTERVENTION_REQUIRED"):
                        raise
                    value=None  # Shared detail extractor gets the next chance.
                except (ValueError, TypeError, IndexError):
                    value=None
                if value not in (None, "", []):
                    collected[d["destination"]] = value
                    proofs[d["destination"]] = {
                        "url": safe_url(self.session.page.url),
                        "observed": "value" not in d,
                        "step": field["id"],
                    }
        collected.setdefault("url", self.session.page.url)
        enrich(collected, proofs, self.session.page.url, html, detail_scope=self.root is None and self.frame is None)
        for label in (r["data"] for r in self.recipe["rows"] if r["type"] == "label"):
            if label.get("scope"):
                import fnmatch

                if not fnmatch.fnmatchcase(self.session.page.url, label["scope"]):
                    continue
            if label["kind"] in ("setting", "occupation"):
                collected[label["kind"] + "Id"] = label["key"]
            else:
                collected.setdefault("tags", []).append(label["key"])
        collected.setdefault("url", self.session.page.url)
        missing=sorted(k for k in required_fields if collected.get(k) in (None,"",[]))
        if not collected.get("title") or not collected.get("url"):
            self.rejected+=1
            return
        if missing:
            collected["_r28_missingFields"]=missing
            self.incomplete+=1
        await self.queue_record(collected,proofs)

    async def queue_record(self,collected,proofs):
        permitted(str(collected["url"]), self.meta["allowedDomains"])
        if len(json.dumps(collected).encode()) > 500000:
            raise RobotFailure("RECORD_TRANSPORT_TOO_LARGE", "intervention_required")
        collected["_provenance"] = proofs
        identity = hashlib.sha256(
            json.dumps(collected, sort_keys=True).encode()
        ).hexdigest()
        self.record = collected
        if identity in self.identities:
            return
        self.pending.append(collected)
        self.discovered += 1
        if len(self.pending) >= 40 or time.monotonic()-self.last_flush >= 5:
            await self.flush()
        self.identities[identity] = None
        if len(self.identities) > 1024:
            self.identities.pop(next(iter(self.identities)))
        if len(self.samples) < 10:
            self.samples.append(collected)
