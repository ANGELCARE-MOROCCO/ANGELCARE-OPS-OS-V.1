import asyncio, base64, importlib, json, os, tempfile, time, uuid
from pathlib import Path
import httpx
import pytest
from robot.contracts import RobotFailure, DEFAULTS
from robot.security import PublicProxy
from robot.http_session import HttpSession
from robot.executor import Executor
from test_engine import recipe, HTML


def test_static_http_lane_and_proxy():
    async def run():
        # Test-only resolver points a public fixture host to a local HTTP fixture.
        async def handle(reader, writer):
            request = await reader.readuntil(b"\r\n\r\n")
            n = 2 if b"page=2" in request else 1
            data = (
                HTML.format(
                    n=n,
                    next='<a class="next" href="?page=2">Next</a>' if n == 1 else "",
                )
                .replace("https://jobs.fixture.test", "http://jobs.fixture.test")
                .encode()
            )
            writer.write(
                b"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: "
                + str(len(data)).encode()
                + b"\r\nConnection: close\r\n\r\n"
                + data
            )
            await writer.drain()
            writer.close()

        server = await asyncio.start_server(handle, "127.0.0.1", 0)
        port = server.sockets[0].getsockname()[1]

        class FixtureProxy(PublicProxy):
            async def connect(self, host, destination):
                assert host == "jobs.fixture.test"
                assert destination == 80
                return await asyncio.open_connection("127.0.0.1", port)

        proxy = await FixtureProxy(port=0).start()
        controls = {**DEFAULTS, "paceMs": 0, "retryLimit": 0, "sliceSeconds": 120}
        spec = {
            "id": str(uuid.uuid4()),
            "actor": str(uuid.uuid4()),
            "url": "http://jobs.fixture.test/jobs",
            "allowedDomains": ["jobs.fixture.test"],
            "controls": controls,
        }
        session = HttpSession(spec, proxy)
        try:
            await session.start()
            definition = recipe("http")
            definition["rows"][0]["data"]["startUrls"] = [
                "http://jobs.fixture.test/jobs"
            ]
            executor = Executor(session, definition, {}, controls)
            result = await executor.run()
            assert result["records"] == 2
            assert result["samples"][1]["title"].endswith("2")
        finally:
            await session.close()
            await proxy.close()
            server.close()
            await server.wait_closed()

    asyncio.run(run())


def test_private_service_protocol_and_actual_readiness(monkeypatch, tmp_path):
    monkeypatch.setenv("JOBKIX_SUPPLY_WORKER_KEY", "x" * 48)
    monkeypatch.setenv("JOBKIX_MARKETPLACE_ORIGIN", "http://marketplace.test")
    monkeypatch.setenv("JOBKIX_ROBOT_PROFILE_KEY", base64.b64encode(b"k" * 32).decode())
    monkeypatch.setenv("JOBKIX_ROBOT_DATA", str(tmp_path))
    import robot.service as service

    service = importlib.reload(service)
    calls = []

    async def callback(action, body=None):
        calls.append((action, body))
        return (
            {
                "protocol": service.REGISTRY["protocol"],
                "contractHash": __import__("hashlib")
                .sha256(
                    json.dumps(
                        service.REGISTRY,
                        sort_keys=True,
                        separators=(",", ":"),
                        ensure_ascii=False,
                    ).encode()
                )
                .hexdigest(),
            }
            if action == "health"
            else None
        )

    monkeypatch.setattr(service, "callback", callback)

    async def run():
        async with service.lifespan(service.app):
            transport = httpx.ASGITransport(app=service.app)
            async with httpx.AsyncClient(
                transport=transport, base_url="http://robot.test"
            ) as client:
                assert (await client.get("/health")).status_code == 200
                assert (await client.get("/ready")).status_code == 403
                headers = {"X-JobKix-Worker-Key": "x" * 48}
                ready = await client.get("/ready", headers=headers)
                assert ready.json()["browserLaunchVerified"]
                assert ready.json()["ok"]
                assert (
                    await client.post("/v1/sessions", headers=headers, content="[]")
                ).status_code == 422
                assert (
                    await client.post(
                        "/v1/sessions", headers=headers, content=b"x" * 4_000_001
                    )
                ).status_code == 413
                assert (
                    await client.get("/v1/evidence/../../etc/passwd", headers=headers)
                ).status_code in (404, 422)
                assert (
                    await client.get(
                        "/v1/sessions/" + str(uuid.uuid4()),
                        params={"actor": str(uuid.uuid4())},
                        headers=headers,
                    )
                ).status_code == 422

    asyncio.run(run())


def test_retry_wait_remains_interruptible():
    async def run():
        class Session:
            page = None
            manual = False

        e = Executor(Session(), recipe(), {}, DEFAULTS)
        task = asyncio.create_task(e.nap(60))
        await asyncio.sleep(0.02)
        e.stop_state = "cancelled"
        with pytest.raises(RobotFailure, match="OPERATOR_CONTROL"):
            await asyncio.wait_for(task, 1)

    asyncio.run(run())


def test_mission_validation_failure_releases_claim(monkeypatch):
    import robot.service as service

    mission = {"id": str(uuid.uuid4()), "robot_fence": 1, "robot_plan": {}}
    results = []

    async def callback(action, body=None):
        results.append((action, body))
        return {}

    monkeypatch.setattr(service, "callback", callback)
    service.RUNS[mission["id"]] = object()
    asyncio.run(service.execute_mission(mission))
    assert mission["id"] not in service.RUNS
    assert results[-1][0] == "finish"
    assert results[-1][1]["state"] == "blocked"


def test_checkpoint_size_is_independent_of_collected_record_count():
    class Page:
        url = "https://jobs.fixture.test/jobs"

    class Session:
        page = Page()
        manual = False

    executor = Executor(Session(), recipe(), {}, DEFAULTS, {"records": 1_000_000})
    for index in range(10000):
        executor.remember_page("https://jobs.fixture.test/jobs?page=" + str(index))
    checkpoint = executor.snapshot()
    assert checkpoint["records"] == 1_000_000
    assert checkpoint["pageCount"] == 10000
    assert len(checkpoint["pageCache"]) <= 128
    assert len(json.dumps(checkpoint).encode()) < 16000
    assert "identities" not in checkpoint


def test_actual_private_teaching_replay_and_encrypted_profile_round_trip(
    monkeypatch, tmp_path
):
    monkeypatch.setenv("JOBKIX_SUPPLY_WORKER_KEY", "z" * 48)
    monkeypatch.setenv("JOBKIX_MARKETPLACE_ORIGIN", "http://marketplace.test")
    monkeypatch.setenv("JOBKIX_ROBOT_PROFILE_KEY", base64.b64encode(b"p" * 32).decode())
    monkeypatch.setenv("JOBKIX_ROBOT_DATA", str(tmp_path))
    import robot.service as service
    from robot.browser import BrowserSession

    service = importlib.reload(service)

    async def callback(action, body=None):
        return None

    monkeypatch.setattr(service, "callback", callback)
    original = BrowserSession.navigate

    async def navigate(self, url):
        if not getattr(self, "fixture_attached", False):

            async def route(route):
                if route.request.url.startswith("https://jobs.fixture.test/"):
                    n = 2 if "page=2" in route.request.url else 1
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

            await self.context.route("**/*", route)
            self.fixture_attached = True
        return await original(self, url)

    monkeypatch.setattr(BrowserSession, "navigate", navigate)

    async def run():
        actor, other, profile = str(uuid.uuid4()), str(uuid.uuid4()), str(uuid.uuid4())
        spec = {
            "id": str(uuid.uuid4()),
            "actor": actor,
            "url": "https://jobs.fixture.test/jobs",
            "sourceId": str(uuid.uuid4()),
            "profileId": profile,
            "allowedDomains": ["jobs.fixture.test"],
            "controls": {**DEFAULTS, "paceMs": 100},
        }
        headers = {"X-JobKix-Worker-Key": "z" * 48}
        async with service.lifespan(service.app):
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=service.app),
                base_url="http://robot.test",
            ) as client:
                response = await client.post("/v1/sessions", json=spec, headers=headers)
                assert response.status_code == 200, response.text
                session = service.SESSIONS[spec["id"]]
                await session.context.add_cookies(
                    [
                        {
                            "name": "jobkix_fixture",
                            "value": "encrypted-cookie-only",
                            "url": "https://jobs.fixture.test",
                        }
                    ]
                )
                chosen = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={
                        "actor": actor,
                        "action": "select_option",
                        "target": {"kind": "css", "value": "#location"},
                        "value": "fr",
                        "key": str(uuid.uuid4()),
                    },
                    headers=headers,
                )
                assert chosen.status_code == 200, chosen.text
                assert await session.page.locator("#location").input_value() == "fr"
                hovered = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={
                        "actor": actor,
                        "action": "hover",
                        "target": {"kind": "css", "value": "#location"},
                        "key": str(uuid.uuid4()),
                    },
                    headers=headers,
                )
                assert hovered.status_code == 200
                box = await session.page.locator("#location").bounding_box()
                marked = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={
                        "actor": actor,
                        "action": "mark",
                        "x": box["x"] + box["width"] / 2,
                        "y": box["y"] + box["height"] / 2,
                        "key": str(uuid.uuid4()),
                    },
                    headers=headers,
                )
                assert marked.status_code == 200, marked.text
                assert marked.json()["target"]["value"] == "#location"
                assert any(
                    o["value"] == "fr" and o["selected"]
                    for o in marked.json()["options"]
                )

                frame = await session.frame()
                assert len(frame["image"]) > 1000
                denied = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={"actor": other, "action": "takeover"},
                    headers=headers,
                )
                assert denied.status_code == 422
                key = str(uuid.uuid4())
                target = {"kind": "css", "value": "#password"}
                result = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={
                        "actor": actor,
                        "action": "fill",
                        "target": target,
                        "value": "do-not-record-this",
                        "key": key,
                        "epoch": session.epoch,
                    },
                    headers=headers,
                )
                assert result.status_code == 200, result.text
                replay = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={
                        "actor": actor,
                        "action": "fill",
                        "target": target,
                        "value": "do-not-record-this",
                        "key": key,
                        "epoch": session.epoch,
                    },
                    headers=headers,
                )
                assert replay.status_code == 200
                conflict = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={
                        "actor": actor,
                        "action": "fill",
                        "target": target,
                        "value": "different",
                        "key": key,
                        "epoch": session.epoch,
                    },
                    headers=headers,
                )
                assert conflict.status_code == 409
                invalid = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={
                        "actor": actor,
                        "action": "fill",
                        "target": {"kind": "css", "value": "##invalid"},
                        "value": "never-log-this",
                        "key": str(uuid.uuid4()),
                    },
                    headers=headers,
                )
                assert invalid.status_code == 422
                assert invalid.json()["code"] == "BROWSER_ACTION_FAILED"
                assert "never-log-this" not in invalid.text

                state = await client.get(
                    "/v1/sessions/" + spec["id"],
                    params={"actor": actor},
                    headers=headers,
                )
                assert "do-not-record-this" not in state.text
                request = await client.post(
                    "/v1/sessions/" + spec["id"] + "/control",
                    json={
                        "actor": actor,
                        "action": "replay",
                        "definition": recipe(),
                        "variables": {},
                    },
                    headers=headers,
                )
                assert request.status_code == 200, request.text
                await asyncio.wait_for(session.task, 10)
                assert (
                    session.events[-1]["action"] == "replay_completed"
                ), session.events[-1]
                assert session.events[-1]["records"] == 2
                closed = await client.request(
                    "DELETE",
                    "/v1/sessions/" + spec["id"],
                    json={"actor": actor},
                    headers=headers,
                )
                assert closed.status_code == 200, closed.text
                encrypted = service.PROFILES.path(profile).read_bytes()
                assert b"encrypted-cookie-only" not in encrypted
                spec["id"] = str(uuid.uuid4())
                opened = await client.post("/v1/sessions", json=spec, headers=headers)
                assert opened.status_code == 200, opened.text
                cookies = await service.SESSIONS[spec["id"]].context.cookies()
                assert any(
                    c["name"] == "jobkix_fixture"
                    and c["value"] == "encrypted-cookie-only"
                    for c in cookies
                )
                assert (
                    await client.request(
                        "DELETE",
                        "/v1/sessions/" + spec["id"],
                        json={"actor": actor},
                        headers=headers,
                    )
                ).status_code == 200

    asyncio.run(run())


def test_claimed_source_scope_is_rechecked_before_starting_a_browser(monkeypatch):
    import robot.service as service
    from robot.browser import BrowserSession

    started = []
    results = []

    async def start(self):
        started.append(self.id)
        raise AssertionError("A revoked scope must not open a browser")

    async def callback(action, body=None):
        results.append((action, body))
        return {}

    monkeypatch.setattr(BrowserSession, "start", start)
    monkeypatch.setattr(service, "callback", callback)

    async def run():
        base = {
            "id": str(uuid.uuid4()),
            "robot_fence": 1,
            "robot_plan": recipe(),
            "robot_controls": DEFAULTS,
            "robot_variables": {},
            "source_version": 1,
            "created_by": str(uuid.uuid4()),
            "source": {
                "id": str(uuid.uuid4()),
                "endpoint": "https://another.fixture.test",
                "config": {},
                "version": 1,
                "approved": True,
                "enabled": True,
            },
        }
        await service.execute_mission(base)
        assert results[-1][1]["error"] == "SOURCE_SCOPE_INVALID"
        assert results[-1][1]["state"] == "blocked"
        base["id"] = str(uuid.uuid4())
        base["source"]["version"] = 2
        await service.execute_mission(base)
        assert results[-1][1]["error"] == "SOURCE_REVERIFICATION_REQUIRED"
        base["id"] = str(uuid.uuid4())
        base["source"]["enabled"] = False
        await service.execute_mission(base)
        assert results[-1][1]["error"] == "SOURCE_UNAUTHORIZED"
        assert not started

    asyncio.run(run())
