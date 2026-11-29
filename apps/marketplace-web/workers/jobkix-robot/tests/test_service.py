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
