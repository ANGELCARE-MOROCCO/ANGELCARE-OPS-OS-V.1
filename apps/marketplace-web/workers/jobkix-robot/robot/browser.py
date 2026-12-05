from __future__ import annotations
import asyncio, base64, hashlib, json, os, re, shutil, tempfile, time
from pathlib import Path
from urllib.parse import urljoin
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from scrapling.fetchers import AsyncStealthySession
from .contracts import RobotFailure, DEFAULTS
from .security import permitted, public_url, safe_url
from .request_policy import allowed_http_method, safe_blocked_request

SECRET_SELECTOR = 'input[type=password],input[autocomplete="one-time-code"],input[autocomplete="cc-number"],input[name*="token" i],input[name*="secret" i],input[name*="password" i],input[name*="authorization" i]'
MARK = r"""({x,y})=>{let e=document.elementFromPoint(x,y);if(!e)return null;let t=e.closest('a,button,input,select,textarea,[role=button]')||e;let path='';if(t.id&&document.querySelectorAll('#'+CSS.escape(t.id)).length===1)path='#'+CSS.escape(t.id);else if(t.getAttribute('data-testid'))path='[data-testid='+JSON.stringify(t.getAttribute('data-testid'))+']';else{let n=t;while(n&&n.nodeType===1&&n!==document.body){let k=n.tagName.toLowerCase();let sib=n.parentElement?[...n.parentElement.children].filter(v=>v.tagName===n.tagName):[];if(sib.length>1)k+=':nth-of-type('+(sib.indexOf(n)+1)+')';path=k+(path?' > '+path:'');n=n.parentElement;}}let alternatives=[];const add=v=>{if(v&&v!==path&&alternatives.length<5&&!alternatives.some(a=>a.value===v)){try{if(document.querySelectorAll(v).length===1)alternatives.push({kind:'css',value:v})}catch{}}};if(t.getAttribute('data-testid'))add('[data-testid='+JSON.stringify(t.getAttribute('data-testid'))+']');if(t.getAttribute('aria-label'))add('[aria-label='+JSON.stringify(t.getAttribute('aria-label'))+']');if(t.getAttribute('name'))add(t.tagName.toLowerCase()+'[name='+JSON.stringify(t.getAttribute('name'))+']');if(t.getAttribute('href')&&!/[?#]/.test(t.getAttribute('href'))&&t.getAttribute('href').length<180)add('a[href='+JSON.stringify(t.getAttribute('href'))+']');let repeating=[];let a=t;for(let level=0;level<6&&a&&a!==document.body;level++,a=a.parentElement){let classes=[...a.classList].filter(c=>/^[a-zA-Z_][\w-]*$/.test(c));let selector=a.tagName.toLowerCase()+(classes.length?'.'+classes.map(c=>CSS.escape(c)).join('.'):''),count=document.querySelectorAll(selector).length;if(count>1)repeating.push({target:{kind:'css',value:selector},count,tag:a.tagName.toLowerCase()});}return {options:t.tagName==='SELECT'?Array.from(t.options).map(o=>({value:o.value,label:o.text,selected:o.selected})):[],repeating,tag:t.tagName.toLowerCase(),text:(t.innerText||t.getAttribute('aria-label')||'').slice(0,160),href:t.href||null,secret:t.matches('input[type=password],input[autocomplete="one-time-code"],input[autocomplete="cc-number"]')||/password|token|secret|authorization|session|cookie/i.test(t.name||''),target:{kind:'css',value:path,alternatives}}}"""


class ProfileStore:
    def __init__(self, root: Path, key: str):
        self.root = root
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        try:
            raw = base64.b64decode(key, validate=True)
        except ValueError:
            raise RobotFailure("PROFILE_KEY_INVALID") from None
        if len(raw) != 32:
            raise RobotFailure("PROFILE_KEY_INVALID")
        self.cipher = AESGCM(raw)

    def path(self, id):
        import uuid

        return self.root / (str(uuid.UUID(id)) + ".enc")

    def load(self, id):
        p = self.path(id)
        if not p.exists():
            return None
        raw = p.read_bytes()
        return json.loads(self.cipher.decrypt(raw[:12], raw[12:], id.encode()))

    def save(self, id, state):
        nonce = os.urandom(12)
        data = nonce + self.cipher.encrypt(
            nonce, json.dumps(state).encode(), id.encode()
        )
        p = self.path(id)
        tmp = p.with_suffix(".tmp")
        tmp.write_bytes(data)
        tmp.chmod(0o600)
        os.replace(tmp, p)


class BrowserSession:
    def __init__(self, spec, proxy, profiles: ProfileStore | None = None):
        self.id, self.actor = spec["id"], spec["actor"]
        self.spec, self.proxy, self.profiles = spec, proxy, profiles
        self.controls = {**DEFAULTS, **spec.get("controls", {})}
        self.domains = spec["allowedDomains"]
        self.page = None
        self.context = None
        self.engine = None
        self.lock = asyncio.Lock()
        self.epoch, self.sequence, self.events = 0, 0, []
        self.manual, self.state = True, "opening"
        self.touched = time.monotonic()
        self.receipts = {}
        self.current_frame = None
        self.error = None
        self.task = None
        self.temp = None
        self.post_routes = spec.get("readOnlyPostRoutes", [])

    async def start(self):
        permitted(self.spec["url"], self.domains)
        self.temp = tempfile.mkdtemp(prefix="jobkix-browser-")
        options = dict(
            headless=True,
            google_search=False,
            timeout=self.controls["actionTimeoutMs"],
            retries=1,
            proxy=f"http://127.0.0.1:{self.proxy.port}",
            user_data_dir=self.temp,
            locale=self.controls["locale"],
            timezone_id=self.controls["timezone"],
            block_webrtc=True,
            solve_cloudflare=False,
            record_requests=False,
            additional_args={
                "viewport": {
                    "width": self.controls["viewportWidth"],
                    "height": self.controls["viewportHeight"],
                },
                "service_workers": "block",
                "accept_downloads": False,
            },
            extra_flags=[
                "--proxy-bypass-list=<-loopback>",
                "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
            ],
        )
        if os.environ.get("JOBKIX_BROWSER_EXECUTABLE"):
            options["executable_path"] = os.environ["JOBKIX_BROWSER_EXECUTABLE"]
        self.engine = AsyncStealthySession(**options)
        try:
            await self.engine.start()
            self.context = self.engine.context
            await self.context.route("**/*", self.guard)
            if hasattr(self.context, "route_web_socket"):
                await self.context.route_web_socket("**/*", lambda ws: ws.close())
            state = (
                self.profiles.load(self.spec["profileId"])
                if self.profiles and self.spec.get("profileId")
                else None
            )
            if state:
                await self.context.add_cookies(state.get("cookies", []))
                origins = state.get("origins", [])
                await self.context.add_init_script(
                    "const s="
                    + json.dumps(origins)
                    + ";for(const x of s)if(x.origin===location.origin)for(const v of x.localStorage||[])localStorage.setItem(v.name,v.value);"
                )
            self.context.on("page", self.watch_page)
            self.page = await self.context.new_page()
            await self.navigate(self.spec["url"])
            self.state = "active"
            return self
        except BaseException:
            await self.close(save=False)
            raise

    def watch_page(self, page):
        page.set_default_timeout(self.controls["actionTimeoutMs"])
        page.on("framenavigated", lambda frame: self.navigation(frame))
        page.on("dialog", lambda dialog: dialog.dismiss())

    def navigation(self, frame):
        if frame.parent_frame is None:
            self.epoch += 1

    async def guard(self, route):
        request = route.request
        navigation = request.is_navigation_request()
        try:
            u = public_url(request.url)
            if navigation:
                permitted(
                    request.url,
                    self.domains,
                    self.spec.get("includeRoutes", []),
                    self.spec.get("excludeRoutes", []),
                )
            if request.method not in ("GET", "HEAD", "OPTIONS"):
                permitted(request.url, self.domains)
                routes = [
                    *self.post_routes,
                    *(
                        self.spec.get("authenticationPostRoutes", [])
                        if self.manual
                        else []
                    ),
                ]
                if not allowed_http_method(request.method, u.path, routes):
                    raise RobotFailure("WRITE_REQUEST_BLOCKED", "intervention_required")
            await route.continue_()
        except RobotFailure as error:
            self.events.append(
                safe_blocked_request(request.method, request.url, error.code, navigation)
            )
            if len(self.events) > 250:
                del self.events[:-250]
            # Optional subresources cannot suppress an otherwise valid page.
            # The extractor still fails if required content is not present.
            if navigation:
                self.error = error.code
            await route.abort("blockedbyclient")

    async def navigate(self, url):
        permitted(
            url,
            self.domains,
            self.spec.get("includeRoutes", []),
            self.spec.get("excludeRoutes", []),
        )
        self.error = None
        await self.page.goto(url, wait_until="domcontentloaded")
        if self.error:
            raise RobotFailure(self.error, "blocked")
        await self.detect_intervention()

    async def detect_intervention(self):
        # Challenges and login walls are surfaced to an operator; no solver or bypass is installed.
        title = (await self.page.title()).lower()
        if any(
            t in title
            for t in (
                "access denied",
                "verify you are human",
                "just a moment",
                "captcha",
                "unusual traffic",
            )
        ):
            raise RobotFailure("HUMAN_INTERVENTION_REQUIRED", "intervention_required")

    async def locator(self, target, root=None):
        root = root or self.page
        candidates = [target, *target.get("alternatives", [])]
        for i, item in enumerate(candidates):
            kind, value = item["kind"], item["value"]
            if kind == "css":
                found = root.locator(value)
            elif kind == "xpath":
                found = root.locator("xpath=" + value)
            elif kind == "role":
                found = root.get_by_role(
                    value, name=item.get("name"), exact=item.get("exact", False)
                )
            elif kind == "text":
                found = root.get_by_text(value, exact=item.get("exact", False))
            elif kind == "attribute":
                if not re.fullmatch(r"[\w-]+", value):
                    raise RobotFailure("LOCATOR_INVALID")
                found = root.locator(
                    "[" + value + "=" + json.dumps(item.get("name", "")) + "]"
                )
            else:
                raise RobotFailure("LOCATOR_INVALID")
            count = await found.count()
            expected = item.get("count")
            if count and (expected is None or expected == count):
                if i:
                    self.events.append(
                        {"action": "locator_fallback", "from": target, "target": item}
                    )
                return found
        raise RobotFailure("LOCATOR_DRIFT", "intervention_required")

    async def screenshot(self, format="jpeg"):
        return await self.page.screenshot(
            type=format,
            **({"quality": 70} if format == "jpeg" else {}),
            mask=[self.page.locator(SECRET_SELECTOR)],
            animations="disabled",
        )

    async def frame(self):
        async with self.lock:
            if not self.page or self.state != "active":
                raise RobotFailure("SESSION_UNAVAILABLE")
            image = await self.screenshot()
            self.sequence += 1
            viewport = self.page.viewport_size or {
                "width": self.controls["viewportWidth"],
                "height": self.controls["viewportHeight"],
            }
            return dict(
                id=self.id,
                sequence=self.sequence,
                epoch=self.epoch,
                url=safe_url(self.page.url),
                image=base64.b64encode(image).decode(),
                viewport=viewport,
                manual=self.manual,
                events=self.events[-250:],
                state=self.state,
            )

    async def scan_page(self):
        """Operator-readable DOM snapshot with observed native discovery hints."""
        if not self.page or self.state != "active":
            raise RobotFailure("SESSION_UNAVAILABLE")
        snapshot = await self.page.evaluate(
            r"""()=>{const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'};const safe=e=>{if(e.matches('input[type=password],input[autocomplete="one-time-code"],input[autocomplete="cc-number"],input[name*="token" i],input[name*="secret" i]'))return false;return !/password|secret|token|authorization|cookie|session/i.test(e.getAttribute('name')||'')};const elements=[...document.querySelectorAll('a,button,input,select,[role=button],[role=link]')].filter(e=>visible(e)&&safe(e)).slice(0,120).map(e=>{let r=e.getBoundingClientRect();return {tag:e.tagName.toLowerCase(),role:e.getAttribute('role')||null,text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,100),x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),hasLink:e.matches('a')}});let repeats=[...document.querySelectorAll('article,[role=listitem],li')].filter(visible).slice(0,80);return {title:document.title.slice(0,180),headings:[...document.querySelectorAll('h1,h2,h3')].filter(visible).slice(0,24).map(e=>e.innerText.trim().slice(0,120)),elements,repeatingCandidates:repeats.length,viewport:{width:innerWidth,height:innerHeight}}}"""
        )

        from .discovery import discover, detail_record
        markup = await self.page.content()
        links, next_url = discover(markup, self.page.url)
        detail = detail_record(markup, self.page.url)
        snapshot["nativeHints"] = {
            "jobLinkCount": len(links),
            "nextObserved": bool(next_url),
            "observedFields": sorted(detail[1]) if detail else [],
            "detailConfirmed": bool(detail),
        }
        return snapshot

    async def control(self, body):
        key = body.get("key")
        fingerprint = hashlib.sha256(
            json.dumps(body, sort_keys=True).encode()
        ).hexdigest()
        if key in self.receipts:
            old, result = self.receipts[key]
            if old != fingerprint:
                raise RobotFailure("IDEMPOTENCY_CONFLICT")
            return result
        if body.get("action") == "takeover":
            self.manual = True
            self.touched = time.monotonic()
            return {"manual": True}
        if body.get("action") == "resume":
            self.manual = False
            return {"manual": False}
        if not self.manual:
            raise RobotFailure("TAKE_CONTROL_FIRST")
        async with self.lock:
            if body.get("epoch") is not None and body["epoch"] != self.epoch:
                raise RobotFailure("STALE_BROWSER_FRAME")
            action = body.get("action")
            event, result = None, {"ok": True}
            if action == "scan_page":
                result = await self.scan_page()
            elif action in ("mark", "click") and "x" in body:
                viewport = self.page.viewport_size
                x, y = float(body["x"]), float(body["y"])
                if not 0 <= x < viewport["width"] or not 0 <= y < viewport["height"]:
                    raise RobotFailure("COORDINATES_INVALID")
                info = await self.page.evaluate(MARK, {"x": x, "y": y})
                if not info:
                    raise RobotFailure("LOCATOR_DRIFT")
                result = info
                if action == "click":
                    await self.page.mouse.click(x, y)
                    event = {"action": "click", "target": info["target"]}
            elif action == "open_url":
                await self.navigate(body["url"])
                event = {"action": action, "url": safe_url(self.page.url)}
            elif action == "fill":
                found = (await self.locator(body["target"])).first
                secret = await found.evaluate(
                    "e=>e.matches("
                    + json.dumps(SECRET_SELECTOR)
                    + ")||/password|secret|token|auth|cookie|session/i.test(e.name||'')"
                )
                await found.fill(str(body.get("value", "")))
                event = (
                    {"action": "manual_secret", "redacted": True}
                    if secret
                    else {
                        "action": action,
                        "target": body["target"],
                        "value": body.get("value", ""),
                    }
                )
            elif action == "select_option":
                target = (await self.locator(body["target"])).first
                await target.select_option(str(body.get("value", "")))
                event = {
                    "action": "select_option",
                    "target": body["target"],
                    "value": body.get("value", ""),
                }
            elif action == "hover":
                target = (await self.locator(body["target"])).first
                await target.hover()
                event = {"action": "hover", "target": body["target"]}
            elif action == "scroll":
                distance = max(-2000, min(2000, float(body.get("distance", 650))))
                await self.page.mouse.wheel(0, distance)
                event = {"action": action, "distance": distance}
            elif action == "press_key":
                value = body.get("value", "Enter")
                if value not in (
                    "Enter",
                    "Tab",
                    "Escape",
                    "ArrowDown",
                    "ArrowUp",
                    "ArrowLeft",
                    "ArrowRight",
                    "Space",
                    "Backspace",
                ):
                    raise RobotFailure("KEY_INVALID")
                await self.page.keyboard.press(value)
                event = {"action": action, "value": value}
            elif action == "test_locator":
                found = await self.locator(body["target"])
                result = {
                    "count": await found.count(),
                    "samples": [
                        (await found.nth(i).inner_text())[:300]
                        for i in range(min(5, await found.count()))
                    ],
                }
            else:
                raise RobotFailure("ACTION_UNSUPPORTED")
            if event:
                self.events.append(event)
            self.touched = time.monotonic()
            self.receipts[key] = (fingerprint, result)
            if len(self.receipts) > 500:
                self.receipts.pop(next(iter(self.receipts)))
            return result

    async def persist_profile(self):
        if self.context and self.profiles and self.spec.get("profileId"):
            async with self.lock:
                self.profiles.save(
                    self.spec["profileId"], await self.context.storage_state()
                )

    async def close(self, save=True):
        if save:
            await self.persist_profile()
        self.state = "closed"
        try:
            if self.engine:
                await self.engine.close()
        finally:
            if self.temp:
                shutil.rmtree(self.temp, ignore_errors=True)
