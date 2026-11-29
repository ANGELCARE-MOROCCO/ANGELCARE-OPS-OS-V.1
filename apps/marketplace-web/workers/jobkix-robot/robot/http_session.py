"""Static-page lane using Scrapling's HTTP fetcher and the same public-only proxy."""

from __future__ import annotations
import asyncio, fnmatch, re
from urllib.parse import urljoin
from scrapling.fetchers import AsyncFetcher
from scrapling.parser import Selector
from .contracts import RobotFailure, DEFAULTS
from .security import permitted, public_url


class HttpLocator:
    def __init__(self, page, nodes):
        self.page, self.nodes = page, nodes

    @property
    def first(self):
        return self.nth(0)

    def nth(self, index):
        return HttpLocator(self.page, self.nodes[index : index + 1])

    async def count(self):
        return len(self.nodes)

    async def inner_text(self):
        return (
            self.nodes[0].get_all_text(separator=" ", strip=True) if self.nodes else ""
        )

    async def get_attribute(self, attr):
        return self.nodes[0].attrib.get(attr) if self.nodes else None

    async def is_disabled(self):
        return bool(
            self.nodes
            and (
                "disabled" in self.nodes[0].attrib
                or self.nodes[0].attrib.get("aria-disabled") == "true"
            )
        )

    async def evaluate(self, code):
        attrs = self.nodes[0].attrib if self.nodes else {}
        return (
            attrs.get("type") == "password"
            or re.search(
                r"password|secret|token|auth|cookie|session",
                attrs.get("name", ""),
                re.I,
            )
            is not None
        )

    async def click(self):
        href = await self.get_attribute("href")
        if not href:
            raise RobotFailure(
                "HTTP_INTERACTION_REQUIRES_BROWSER", "intervention_required"
            )
        await self.page.goto(urljoin(self.page.url, href))

    def locator(self, css):
        return HttpLocator(
            self.page,
            [
                n
                for root in self.nodes
                for n in (
                    root.xpath(css[6:]) if css.startswith("xpath=") else root.css(css)
                )
            ],
        )

    async def wait_for(self, **kwargs):
        if not self.nodes:
            raise RobotFailure("LOCATOR_DRIFT", "intervention_required")


class HttpPage:
    def __init__(self, session):
        self.session, self.url, self.html, self.tree = (
            session,
            "",
            "",
            Selector("<html></html>"),
        )

    def locator(self, css):
        return HttpLocator(
            self,
            list(
                self.tree.xpath(css[6:])
                if css.startswith("xpath=")
                else self.tree.css(css)
            ),
        )

    async def goto(self, url, **kwargs):
        permitted(
            url,
            self.session.domains,
            self.session.spec.get("includeRoutes"),
            self.session.spec.get("excludeRoutes", []),
        )
        for _ in range(6):
            response = await AsyncFetcher.get(
                url,
                proxy=f"http://127.0.0.1:{self.session.proxy.port}",
                follow_redirects=False,
                retries=1,
                timeout=self.session.controls["actionTimeoutMs"] / 1000,
            )
            if response.status in (301, 302, 303, 307, 308):
                url = urljoin(
                    url,
                    response.headers.get(
                        "location", response.headers.get("Location", "")
                    ),
                )
                permitted(
                    url,
                    self.session.domains,
                    self.session.spec.get("includeRoutes"),
                    self.session.spec.get("excludeRoutes", []),
                )
                continue
            if response.status in (401, 403, 429):
                raise RobotFailure(
                    "HUMAN_INTERVENTION_REQUIRED", "intervention_required"
                )
            if response.status >= 400:
                raise RobotFailure("UPSTREAM_HTTP_ERROR", "blocked")
            raw = response.body
            if len(raw) > 20 * 1024 * 1024:
                raise RobotFailure("HTML_RESPONSE_TOO_LARGE", "partial")
            self.html = (
                raw.decode("utf-8", "replace") if isinstance(raw, bytes) else str(raw)
            )
            self.tree = Selector(self.html)
            self.url = url
            self.session.epoch += 1
            return
        raise RobotFailure("REDIRECT_LIMIT", "blocked")

    async def content(self):
        return self.html

    async def title(self):
        return self.tree.css("title::text").get() or ""

    async def wait_for_load_state(self, *args, **kwargs):
        return

    async def close(self):
        if self in self.session.pages:
            self.session.pages.remove(self)


class HttpSession:
    def __init__(self, spec, proxy, profiles=None):
        self.spec, self.proxy = spec, proxy
        self.id, self.actor = spec["id"], spec["actor"]
        self.controls = {**DEFAULTS, **spec.get("controls", {})}
        self.domains = spec["allowedDomains"]
        self.lock = asyncio.Lock()
        self.events = []
        self.state = "opening"
        self.manual = False
        self.pages = []
        self.context = self
        self.epoch = 0
        self.task = None
        self.touched = 0

    async def new_page(self):
        page = HttpPage(self)
        self.pages.append(page)
        return page

    async def start(self):
        self.page = await self.new_page()
        await self.navigate(self.spec["url"])
        self.state = "active"
        return self

    async def navigate(self, url):
        await self.page.goto(url)

    async def detect_intervention(self):
        title = (await self.page.title()).lower()
        if any(x in title for x in ("captcha", "access denied", "just a moment")):
            raise RobotFailure("HUMAN_INTERVENTION_REQUIRED", "intervention_required")

    async def locator(self, target, root=None):
        for item in [target, *target.get("alternatives", [])]:
            if item["kind"] not in ("css", "xpath"):
                raise RobotFailure("HTTP_LOCATOR_REQUIRES_BROWSER")
            loc = (root or self.page).locator(
                ("xpath=" if item["kind"] == "xpath" else "") + item["value"]
            )
            if await loc.count():
                return loc
        raise RobotFailure("LOCATOR_DRIFT", "intervention_required")

    async def frame(self):
        raise RobotFailure("HTTP_MISSION_HAS_NO_BROWSER")

    async def control(self, body):
        raise RobotFailure("HTTP_MISSION_HAS_NO_BROWSER")

    async def close(self, save=True):
        self.state = "closed"
        self.pages.clear()
