import asyncio, base64, json, tempfile, uuid
from pathlib import Path
import pytest
from robot.contracts import validate, DEFAULTS, RobotFailure
from robot.security import PublicProxy, public_url, permitted, public_addresses
from robot.browser import BrowserSession, ProfileStore
from robot.http_session import HttpSession
from robot.executor import Executor

HTML = """<!doctype html><title>Fixture jobs</title><input id="search"><select id="location"><option value="ma">Morocco</option><option value="fr">France</option></select><input id="password" name="password" type="password"><article class="job"><h2>Early childhood educator {n}</h2><a href="https://jobs.fixture.test/detail/{n}">Details</a><span class="employer">Fixture nursery</span></article>{next}"""


def recipe(mode="browser"):
    return {
        "schema": "jobkix.robot.recipe/1",
        "key": "fixture.collect",
        "rows": [
            {
                "id": "recipe",
                "type": "recipe",
                "parent": None,
                "position": 0,
                "data": {
                    "name": "Fixture collector",
                    "startUrls": ["https://jobs.fixture.test/jobs"],
                    "allowedDomains": ["jobs.fixture.test"],
                    "mode": mode,
                    "requiredFields": ["title", "url"],
                },
            },
            {
                "id": "open",
                "type": "step",
                "parent": None,
                "position": 0,
                "data": {"action": "open_url", "url": "{{startUrl}}"},
            },
            {
                "id": "pages",
                "type": "loop",
                "parent": None,
                "position": 1,
                "data": {
                    "mode": "pagination",
                    "target": {"kind": "css", "value": "article.job"},
                    "next": {"kind": "css", "value": "a.next"},
                },
            },
            {
                "id": "offers",
                "type": "loop",
                "parent": "pages",
                "position": 0,
                "data": {
                    "mode": "elements",
                    "target": {"kind": "css", "value": "article.job"},
                },
            },
            {
                "id": "collect",
                "type": "step",
                "parent": "offers",
                "position": 0,
                "data": {"action": "extract_record"},
            },
            {
                "id": "title",
                "type": "field",
                "parent": "collect",
                "position": 0,
                "data": {
                    "destination": "title",
                    "target": {"kind": "css", "value": "h2"},
                    "required": True,
                },
            },
            {
                "id": "url",
                "type": "field",
                "parent": "collect",
                "position": 1,
                "data": {
                    "destination": "url",
                    "target": {"kind": "css", "value": "a"},
                    "attribute": "href",
                    "transforms": ["url"],
                    "required": True,
                },
            },
        ],
    }


def test_shared_contract():
    async def run():
        assert not (await validate(recipe()))["issues"]
        bad = recipe()
        bad["rows"].append(
            {
                "id": "secret",
                "type": "variable",
                "parent": None,
                "position": 0,
                "data": {"name": "password", "type": "string", "default": "forbidden"},
            }
        )
        with pytest.raises(RobotFailure):
            await validate(bad)
        bad = recipe("http")
        bad["rows"][1]["data"] = {
            "action": "fill",
            "target": {"kind": "css", "value": "input"},
            "value": "x",
        }
        with pytest.raises(RobotFailure):
            await validate(bad)

    asyncio.run(run())


def test_security():
    for url in [
        "file:///etc/passwd",
        "http://127.0.0.1/",
        "http://169.254.169.254/",
        "http://localhost",
        "http://[::1]",
        "https://user:pass@public.example.com",
        "http://public.example.com:8080",
    ]:
        with pytest.raises(RobotFailure):
            public_url(url)
    with pytest.raises(RobotFailure):
        permitted("https://evilfixture.test", ["fixture.test"])
    with pytest.raises(RobotFailure):
        permitted(
            "https://jobs.fixture.test/admin", ["fixture.test"], excludes=["/admin*"]
        )
    with pytest.raises(RobotFailure):
        asyncio.run(public_addresses("127.0.0.1", 80))


def test_encrypted_profile():
    with tempfile.TemporaryDirectory() as root:
        store = ProfileStore(Path(root), base64.b64encode(b"x" * 32).decode())
        id = str(uuid.uuid4())
        data = {"cookies": [{"value": "sensitive-cookie"}]}
        store.save(id, data)
        assert store.load(id) == data
        assert b"sensitive-cookie" not in store.path(id).read_bytes()
        with pytest.raises(ValueError):
            store.load("../../etc/passwd")


def test_real_scrapling_browser():
    async def run():
        proxy = await PublicProxy(port=0).start()
        controls = {**DEFAULTS, "paceMs": 0, "sliceSeconds": 120, "retryLimit": 0}
        spec = {
            "id": str(uuid.uuid4()),
            "actor": str(uuid.uuid4()),
            "url": "https://jobs.fixture.test/jobs",
            "allowedDomains": ["jobs.fixture.test"],
            "controls": controls,
        }
        # Route interception supplies deterministic public fixtures, never an egress bypass in the shipped service.
        original = BrowserSession.navigate

        async def navigation(self, url):
            if not getattr(self, "fixture_attached", False):

                async def fixture(route):
                    p = route.request.url
                    if p.startswith("https://jobs.fixture.test/"):
                        if getattr(self, "dynamic_fixture", False):
                            await route.fulfill(
                                status=200,
                                content_type="text/html",
                                body="""<title>Fixture dynamic jobs</title><article class=job><h2>Nursery educator 1</h2><a href=https://jobs.fixture.test/detail/1>Details</a></article><button class=next onclick="setTimeout(()=>{window.n=(window.n||1)+1;document.querySelector('h2').textContent='Nursery educator '+window.n;document.querySelector('article a').href='https://jobs.fixture.test/detail/'+window.n;if(window.n===3)this.disabled=true;},30)">Next</button>""",
                            )
                            return
                        n = 2 if "page=2" in p else 1
                        await route.fulfill(
                            status=200,
                            content_type="text/html",
                            body=HTML.format(
                                n=n,
                                next=(
                                    '<a class="next" href="?page=2">Next</a>'
                                    if n == 1
                                    else ""
                                ),
                            ),
                        )
                    else:
                        await self.guard(route)

                await self.context.route("**/*", fixture)
                self.fixture_attached = True
            return await original(self, url)

        BrowserSession.navigate = navigation
        session = BrowserSession(spec, proxy)
        try:
            await session.start()
            frame = await session.frame()
            assert len(frame["image"]) > 1000
            assert frame["viewport"]["width"] == 1440
            result = await session.control(
                {
                    "action": "fill",
                    "target": {"kind": "css", "value": "#password"},
                    "value": "do-not-retain",
                    "key": str(uuid.uuid4()),
                    "epoch": session.epoch,
                }
            )
            assert "do-not-retain" not in json.dumps(session.events)
            collected = []
            session.manual = False
            executor = Executor(
                session,
                (await validate(recipe()))["recipe"],
                {},
                controls,
                emit=lambda items: emit(collected, items),
            )
            result = await executor.run()
            assert result["records"] == 2
            assert len(collected) == 2
            assert "educator 2" in collected[1]["title"]
            assert result["assertionsPassed"]
            # Browser-side pagination may replace results without changing the URL.
            session.dynamic_fixture = True
            dynamic = recipe()
            dynamic["rows"][2]["data"]["next"] = {"kind": "css", "value": "button.next"}
            result = await Executor(
                session, (await validate(dynamic))["recipe"], {}, controls
            ).run()
            assert result["records"] == 3
            assert result["samples"][2]["title"].endswith("3")
            session.dynamic_fixture = False
            # Reusable, typed block calls must not deadlock the browser lock or drop parameters.
            block = recipe()
            block["rows"][4]["parent"] = "extractBlock"
            block["rows"] += [
                {
                    "id": "extractBlock",
                    "type": "block",
                    "parent": None,
                    "position": 0,
                    "data": {"name": "Mapped extraction", "inputs": {"town": "string"}},
                },
                {
                    "id": "callExtract",
                    "type": "step",
                    "parent": "offers",
                    "position": 0,
                    "data": {
                        "action": "call_block",
                        "block": "extractBlock",
                        "inputs": {"town": "Rabat"},
                    },
                },
                {
                    "id": "townField",
                    "type": "field",
                    "parent": "collect",
                    "position": 2,
                    "data": {"destination": "city", "value": "{{town}}"},
                },
            ]
            result = await asyncio.wait_for(
                Executor(
                    session, (await validate(block))["recipe"], {}, controls
                ).run(),
                10,
            )
            assert result["records"] == 2
            assert all(sample["city"] == "Rabat" for sample in result["samples"])
            # Stale frame coordinates cannot act on a new document.
            session.manual = True
            with pytest.raises(RobotFailure, match="STALE_BROWSER_FRAME"):
                await session.control(
                    {
                        "action": "click",
                        "x": 10,
                        "y": 10,
                        "epoch": -1,
                        "key": str(uuid.uuid4()),
                    }
                )
            print(
                "ACTUAL_SCRAPLING_BROWSER=PASS; FINAL_PAGE_COLLECTED=YES; LIVE_FRAMES=YES"
            )
        finally:
            BrowserSession.navigate = original
            await session.close()
            await proxy.close()

    async def emit(target, items):
        target.extend(items)

    asyncio.run(run())
