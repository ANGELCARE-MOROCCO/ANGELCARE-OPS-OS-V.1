from __future__ import annotations
import asyncio, contextlib, hashlib, json, logging, os, secrets, time, uuid
from contextlib import asynccontextmanager
from pathlib import Path
import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse, FileResponse
from .contracts import RobotFailure, REGISTRY, DEFAULTS, validate, metadata
from .security import PublicProxy
from .browser import BrowserSession, ProfileStore
from .evidence import EvidenceStore
from .executor import Executor
from .recovery import RecoveryExecutor
from .http_session import HttpSession

logging.getLogger("scrapling").setLevel(logging.CRITICAL)
logging.getLogger("httpx").setLevel(logging.WARNING)
KEY = os.environ.get("JOBKIX_SUPPLY_WORKER_KEY", "")
BACKEND = os.environ.get("JOBKIX_MARKETPLACE_ORIGIN", "").rstrip("/")
WORKER = os.environ.get("JOBKIX_ROBOT_ID", "dell-robot-" + str(uuid.uuid4())[:8])
DATA = Path(os.environ.get("JOBKIX_ROBOT_DATA", "/data"))
SESSIONS, RUNS, OPENING = {}, {}, set()
LAST_CONTACT, CONTACT_CODE = 0.0, "NOT_CONTACTED"
PROXY, PROFILES, EVIDENCE, CLIENT = None, None, None, None
SHUTDOWN = asyncio.Event()
PROBE_LOCK = asyncio.Lock()
PROBE_AT, PROBE_OK = 0.0, False


async def callback(action, body=None):
    global LAST_CONTACT, CONTACT_CODE
    payload = {"action": action, "worker": WORKER, **(body or {})}
    last = None
    for attempt in range(3):
        try:
            response = await CLIENT.post(
                BACKEND + "/api/jobkix/supply/robot/worker",
                headers={"X-JobKix-Worker-Key": KEY},
                json=payload,
            )
            data = response.json()
            if not response.is_success or data.get("ok") is not True:
                raise RobotFailure(
                    data.get("error", {}).get("code", "BACKEND_UNAVAILABLE")
                )
            LAST_CONTACT, CONTACT_CODE = time.monotonic(), "OK"
            return data["result"]
        except RobotFailure:
            raise
        except (httpx.HTTPError, ValueError) as error:
            last = error
            if attempt < 2:
                await asyncio.sleep(2**attempt)
    CONTACT_CODE = "BACKEND_UNAVAILABLE"
    raise RobotFailure("BACKEND_UNAVAILABLE", "blocked") from None


async def _execute_mission(mission):
    id, fence = mission["id"], mission["robot_fence"]
    base = {"missionId": id, "fence": fence}
    recipe = (await validate(mission["robot_plan"]))["recipe"]
    bound = (
        await validate(
            {"recipe": recipe, "value": mission.get("robot_variables", {})}, "variables"
        )
    )["variables"]
    controls = (
        await validate(
            {"value": {**DEFAULTS, **(mission.get("robot_controls") or {})}}, "settings"
        )
    )["settings"]
    meta = metadata(recipe)
    session, executor, heart = None, None, None
    lease_lost = asyncio.Event()

    async def heartbeat():
        while True:
            await asyncio.sleep(controls["heartbeatSeconds"])
            try:
                result = await callback(
                    "heartbeat",
                    {
                        **base,
                        "progress": (
                            executor.progress
                            if executor
                            else {"step": "browser_starting"}
                        ),
                    },
                )
                state = result.get("state")
                if executor and state in ("pausing", "cancelling", "blocked"):
                    executor.stop_state = {
                        "pausing": "paused",
                        "cancelling": "cancelled",
                        "blocked": "blocked",
                    }[state]
            except RobotFailure:
                lease_lost.set()
                if executor:
                    executor.stop_state = "blocked"
                return

    async def owned(action, body):
        if lease_lost.is_set():
            raise RobotFailure("LEASE_LOST", "blocked")
        return await callback(action, {**base, **body})

    async def emit(items):
        token = uuid.uuid5(
            uuid.UUID(id), str(fence) + ":" + json.dumps(items, sort_keys=True)
        )
        result = await owned("batch", {"items": items, "key": str(token), "r28Streaming": True})
        return result

    async def save(checkpoint, progress):
        await owned("checkpoint", {"checkpoint": checkpoint, "progress": progress})

    async def capture(row, url):
        item = await EVIDENCE.capture(session, row, url, controls)
        await owned("evidence", {"evidence": item})

    heart = asyncio.create_task(heartbeat())
    try:
        source = mission["source"]
        from urllib.parse import urlsplit

        if not source.get("approved") or not source.get("enabled"):
            raise RobotFailure("SOURCE_UNAUTHORIZED", "blocked")
        if source.get("version") != mission.get("source_version") and source.get("executionCompatible") is not True:
            raise RobotFailure("SOURCE_REVERIFICATION_REQUIRED", "blocked")
        allowed = [
            urlsplit(source["endpoint"]).hostname,
            *(source.get("config") or {}).get("allowedDomains", []),
        ]
        if any(
            not any(
                domain == host or domain.endswith("." + host)
                for host in allowed
                if host
            )
            for domain in meta["allowedDomains"]
        ):
            raise RobotFailure("SOURCE_SCOPE_INVALID", "blocked")

        spec = dict(
            id=id,
            actor=mission["created_by"],
            sourceId=source["id"],
            profileId=mission.get("robot_profile_id"),
            allowedDomains=meta["allowedDomains"],
            controls=controls,
            includeRoutes=meta.get("includeRoutes", []),
            excludeRoutes=meta.get("excludeRoutes", []),
            readOnlyPostRoutes=meta.get("readOnlyPostRoutes", []),
            authenticationPostRoutes=source.get("config", {}).get(
                "authenticationPostRoutes", []
            ),
        )
        first = meta["startUrls"][0]
        if first.startswith("{{"):
            value = bound[first[2:-2]]
            first = value[0] if isinstance(value, list) else value
        spec["url"] = first
        session = (HttpSession if meta.get("mode") == "http" else BrowserSession)(
            spec, PROXY, PROFILES
        )
        session.manual = False
        SESSIONS[id] = session
        await session.start()
        await owned("session.started", {})
        targets=(mission.get("config_snapshot") or {}).get("r28_recovery")
        if isinstance(targets,list) and targets:
            async def recover(target,data,error):
                return await owned("recover.item",{"targetId":target,"record":data,"error":error})
            executor=RecoveryExecutor(session,targets,controls,mission.get("robot_checkpoint") or {},save,recover)
            result=await executor.run()
            await executor.persist(force=True)
            await owned("finish",{"state":"completed","checkpoint":executor.last_durable,"progress":executor.progress,"assertionsPassed":False})
            return
        executor = Executor(
            session,
            recipe,
            bound,
            controls,
            {
                **(mission.get("robot_checkpoint") or {}),
                "records": mission.get("accepted", 0),
            },
            mission.get("dictionaries"),
            emit,
            save,
            capture,
        )
        result = await executor.run()
        await executor.persist(force=True)
        await owned(
            "finish",
            {
                "state": "completed",
                "checkpoint": executor.checkpoint,
                "progress": executor.progress,
                "assertionsPassed": result["assertionsPassed"],
            },
        )
    except asyncio.CancelledError:
        with contextlib.suppress(Exception):
            await owned(
                "finish",
                {
                    "state": "queued",
                    "checkpoint": (
                        executor.last_durable
                        if executor
                        else mission.get("robot_checkpoint", {})
                    ),
                    "error": "WORKER_SHUTDOWN",
                },
            )
        raise
    except Exception as error:
        failure = (
            error
            if isinstance(error, RobotFailure)
            else RobotFailure("BROWSER_EXECUTION_FAILED", "intervention_required")
        )
        if (
            session
            and controls["screenshotOnError"]
            and executor
            and meta.get("mode") != "http"
        ):
            with contextlib.suppress(Exception):
                await capture(
                    {
                        "id": executor.progress.get("step", "failure"),
                        "data": {"action": "capture_evidence"},
                    },
                    session.page.url,
                )
        if not lease_lost.is_set():
            # If persistence fails, resume from the last acknowledged cursor.
            if executor and failure.state in ("queued", "partial", "intervention_required"):
                with contextlib.suppress(Exception):
                    await executor.persist(force=True)
            with contextlib.suppress(Exception):
                await owned(
                    "finish",
                    {
                        "state": failure.state,
                        "checkpoint": (
                            executor.last_durable
                            if executor
                            else mission.get("robot_checkpoint", {})
                        ),
                        "progress": executor.progress if executor else {},
                        "error": failure.code,
                        "assertionsPassed": bool(executor and getattr(executor,"qualified_records",0)>0 and failure.code in ("RESULT_BUDGET_REACHED","TIME_BUDGET_REACHED","PAGE_BUDGET_REACHED")),
                        "r28BoundedSuccess": bool(executor and getattr(executor,"qualified_records",0)>0 and failure.code in ("RESULT_BUDGET_REACHED","TIME_BUDGET_REACHED","PAGE_BUDGET_REACHED")),
                    },
                )
    finally:
        heart.cancel()
        await asyncio.gather(heart, return_exceptions=True)
        if session:
            with contextlib.suppress(Exception):
                await session.close()
        SESSIONS.pop(id, None)
        RUNS.pop(id, None)


async def execute_mission(mission):
    try:
        await _execute_mission(mission)
    except asyncio.CancelledError:
        raise
    except Exception as error:
        code = (
            error.code
            if isinstance(error, RobotFailure)
            else "MISSION_CONFIGURATION_INVALID"
        )
        with contextlib.suppress(Exception):
            await callback(
                "finish",
                {
                    "missionId": mission["id"],
                    "fence": mission["robot_fence"],
                    "state": "blocked",
                    "error": code,
                },
            )
    finally:
        RUNS.pop(mission["id"], None)


async def commercial_tick():
    while not SHUTDOWN.is_set():
        try:
            await callback("tick")
        except (RobotFailure, httpx.HTTPError):
            pass
        except Exception:
            logging.error("ROBOT_COMMERCIAL_TICK_FAILED")
        await asyncio.sleep(2)


async def supervise():
    last_persist = 0.0
    while not SHUTDOWN.is_set():
        try:
            if time.monotonic() - last_persist > 30:
                await callback(
                    "reconcile", {"sessionIds": list(set(SESSIONS) | OPENING)}
                )
                for session in list(SESSIONS.values()):
                    if (
                        hasattr(session, "persist_profile")
                        and session.state == "active"
                    ):
                        await session.persist_profile()
                last_persist = time.monotonic()
            # The transactional pool owns all capacity/fairness decisions.
            for _ in range(8):
                mission = await callback("claim")
                if not mission or mission["id"] in RUNS:
                    break
                task = asyncio.create_task(execute_mission(mission))
                RUNS[mission["id"]] = task
            for id, session in list(SESSIONS.items()):
                if (
                    id not in RUNS
                    and time.monotonic() - session.touched
                    > session.controls["sessionIdleMinutes"] * 60
                ):
                    await session.close()
                    SESSIONS.pop(id, None)
        except (RobotFailure, httpx.HTTPError):
            pass
        except Exception:
            logging.error("ROBOT_SUPERVISOR_ITERATION_FAILED")
        try:
            await asyncio.wait_for(SHUTDOWN.wait(), 2)
        except TimeoutError:
            pass


@asynccontextmanager
async def lifespan(app):
    global PROXY, PROFILES, EVIDENCE, CLIENT
    if len(KEY) < 32:
        raise RuntimeError("WORKER_KEY_REQUIRED")
    from urllib.parse import urlsplit

    u = urlsplit(BACKEND)
    if (
        u.scheme not in ("http", "https")
        or not u.hostname
        or u.username
        or u.password
        or u.path not in ("", "/")
        or u.query
    ):
        raise RuntimeError("MARKETPLACE_ORIGIN_INVALID")
    DATA.mkdir(mode=0o700, parents=True, exist_ok=True)
    PROFILES = ProfileStore(
        DATA / "profiles", os.environ.get("JOBKIX_ROBOT_PROFILE_KEY", "")
    )
    PROXY = await PublicProxy().start()
    EVIDENCE = EvidenceStore(DATA / "evidence", PROXY)
    CLIENT = httpx.AsyncClient(
        trust_env=False, timeout=httpx.Timeout(40, connect=10), follow_redirects=False
    )
    SHUTDOWN.clear()
    supervisor = asyncio.create_task(supervise())
    tick_task = asyncio.create_task(commercial_tick())
    try:
        yield
    finally:
        SHUTDOWN.set()
        tick_task.cancel()
        await asyncio.gather(tick_task, return_exceptions=True)
        supervisor.cancel()
        for task in list(RUNS.values()):
            task.cancel()
        await asyncio.gather(supervisor, *list(RUNS.values()), return_exceptions=True)
        for session in list(SESSIONS.values()):
            with contextlib.suppress(Exception):
                await session.close()
        await CLIENT.aclose()
        await PROXY.close()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def authenticate(request: Request, call_next):
    if request.url.path != "/health" and (
        len(KEY) < 32
        or not secrets.compare_digest(
            request.headers.get("x-jobkix-worker-key", ""), KEY
        )
    ):
        return JSONResponse({"code": "FORBIDDEN"}, status_code=403)
    length = request.headers.get("content-length", "0")
    try:
        if int(length) > 4_000_000:
            return JSONResponse({"code": "PAYLOAD_TOO_LARGE"}, status_code=413)
    except ValueError:
        return JSONResponse({"code": "INVALID_INPUT"}, status_code=400)
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(RobotFailure)
async def failure(request, exc):
    return JSONResponse(
        {"code": exc.code},
        status_code=(
            409 if exc.code in ("IDEMPOTENCY_CONFLICT", "STALE_BROWSER_FRAME") else 422
        ),
    )


async def body(request):
    total, chunks = 0, []
    async for chunk in request.stream():
        total += len(chunk)
        if total > 4_000_000:
            raise RobotFailure("PAYLOAD_TOO_LARGE")
        chunks.append(chunk)
    try:
        value = json.loads(b"".join(chunks))
    except ValueError:
        raise RobotFailure("INVALID_JSON") from None
    if not isinstance(value, dict):
        raise RobotFailure("INVALID_INPUT")
    return value


def owned(id, actor, touch=False):
    session = SESSIONS.get(id)
    if not session or session.actor != actor or session.state != "active":
        raise RobotFailure("SESSION_UNAVAILABLE")
    if touch:
        session.touched = time.monotonic()
    return session


@app.get("/health")
async def health():
    return {
        "ok": True,
        "service": "jobkix-supply-robot",
        "protocol": REGISTRY["protocol"],
    }


@app.get("/ready")
async def ready():
    global PROBE_AT, PROBE_OK
    result = await callback("health")
    async with PROBE_LOCK:
        if time.monotonic() - PROBE_AT > 60:
            from scrapling.fetchers import AsyncStealthySession

            options = {
                "headless": True,
                "proxy": f"http://127.0.0.1:{PROXY.port}",
                "google_search": False,
                "solve_cloudflare": False,
                "block_webrtc": True,
            }
            if os.environ.get("JOBKIX_BROWSER_EXECUTABLE"):
                options["executable_path"] = os.environ["JOBKIX_BROWSER_EXECUTABLE"]
            engine = AsyncStealthySession(**options)
            try:
                await engine.start()
                await engine.context.route("**/*", lambda route: route.abort())
                page = await engine.context.new_page()
                await page.set_content(
                    "<!doctype html><title>JobKix runtime probe</title>"
                )
                PROBE_OK = (await page.title()) == "JobKix runtime probe"
            except Exception:
                PROBE_OK = False
            finally:
                await engine.close()
                PROBE_AT = time.monotonic()
    contract_hash = hashlib.sha256(
        json.dumps(
            REGISTRY, sort_keys=True, separators=(",", ":"), ensure_ascii=False
        ).encode()
    ).hexdigest()
    ok = (
        result.get("protocol") == REGISTRY["protocol"]
        and result.get("contractHash") == contract_hash
        and PROBE_OK
        and os.access(DATA, os.W_OK)
    )
    return {
        "ok": ok,
        "code": "READY" if ok else "RUNTIME_UNAVAILABLE",
        "protocol": REGISTRY["protocol"],
        "browserLaunchVerified": PROBE_OK,
        "contractHash": contract_hash,
        "activeRuns": len(RUNS),
        "activeSessions": len(SESSIONS),
        "lastContactSeconds": round(time.monotonic() - LAST_CONTACT, 1),
    }


@app.post("/v1/sessions")
async def open_session(request: Request):
    spec = await body(request)
    try:
        id = str(uuid.UUID(spec["id"]))
        str(uuid.UUID(spec["actor"]))
    except (ValueError, KeyError):
        raise RobotFailure("INVALID_INPUT") from None
    if id in SESSIONS:
        session = owned(id, spec["actor"])
        if session.spec != spec:
            raise RobotFailure("IDEMPOTENCY_CONFLICT")
        return {"id": id, "state": session.state}
    if id in OPENING:
        raise RobotFailure("SESSION_OPENING")
    if any(
        s.spec.get("profileId") and s.spec.get("profileId") == spec.get("profileId")
        for s in SESSIONS.values()
    ):
        raise RobotFailure("PROFILE_BUSY")
    controls = (await validate({"value": spec.get("controls", {})}, "settings"))[
        "settings"
    ]
    # Teaching sessions share the operator-configured browser pool.
    if len(SESSIONS) + len(OPENING) >= controls["browserSlots"]:
        raise RobotFailure("POOL_BUSY")
    OPENING.add(id)
    session = BrowserSession(spec, PROXY, PROFILES)
    try:
        try:
            await session.start()
        except RobotFailure:
            raise
        except Exception:
            raise RobotFailure("BROWSER_SESSION_START_FAILED", "blocked") from None
        SESSIONS[id] = session
        return {"id": id, "state": "active"}
    finally:
        OPENING.discard(id)


@app.get("/v1/sessions/{id}")
async def session_state(id: str, actor: str):
    s = owned(id, actor)
    return {"id": id, "state": s.state, "manual": s.manual, "events": s.events[-250:]}


@app.delete("/v1/sessions/{id}")
async def close_session(id: str, request: Request):
    data = await body(request)
    s = owned(id, data.get("actor"))
    if id in RUNS:
        raise RobotFailure("MISSION_SESSION_USE_CANCEL")
    if s.task and not s.task.done():
        s.task.cancel()
        await asyncio.gather(s.task, return_exceptions=True)
    await s.close()
    SESSIONS.pop(id, None)
    return {"id": id, "state": "closed"}


@app.post("/v1/sessions/{id}/control")
async def control(id: str, request: Request):
    data = await body(request)
    s = owned(id, data.get("actor"), True)
    if data.get("action") == "replay":
        if id in RUNS or s.task and not s.task.done():
            raise RobotFailure("REPLAY_BUSY")
        recipe = (await validate(data["definition"]))["recipe"]
        variables = (
            await validate(
                {"recipe": recipe, "value": data.get("variables", {})}, "variables"
            )
        )["variables"]
        if any(
            not any(d == h or d.endswith("." + h) for h in s.domains)
            for d in metadata(recipe)["allowedDomains"]
        ):
            raise RobotFailure("SOURCE_SCOPE_INVALID")
        s.manual = False

        async def replay():
            original_spec, original_domains, original_posts = (
                dict(s.spec),
                s.domains,
                s.post_routes,
            )
            meta = metadata(recipe)
            s.spec = {
                **s.spec,
                **{
                    k: meta.get(k, [])
                    for k in ("includeRoutes", "excludeRoutes", "readOnlyPostRoutes")
                },
            }
            s.domains = meta["allowedDomains"]
            s.post_routes = meta.get("readOnlyPostRoutes", [])
            try:
                executor = Executor(s, recipe, variables, s.controls)
                result = await executor.run()
                s.events.append(
                    {
                        "action": "replay_completed",
                        "records": result["records"],
                        "samples": result["samples"],
                    }
                )
            except RobotFailure as e:
                s.events.append(
                    {"action": "replay_stopped", "code": e.code, "state": e.state}
                )
            except Exception:
                s.events.append(
                    {"action": "replay_stopped", "code": "BROWSER_ACTION_FAILED"}
                )
            finally:
                s.spec, s.domains, s.post_routes = (
                    original_spec,
                    original_domains,
                    original_posts,
                )
                s.manual = True

        s.task = asyncio.create_task(replay())
        return {"id": id, "state": "replaying"}
    try:
        return await s.control(data)
    except RobotFailure:
        raise
    except Exception:
        raise RobotFailure("BROWSER_ACTION_FAILED", "intervention_required") from None


@app.get("/v1/sessions/{id}/frames")
async def frames(id: str, actor: str, request: Request):
    s = owned(id, actor)

    async def stream():
        start = time.monotonic()
        while time.monotonic() - start < 25 and not await request.is_disconnected():
            if id not in SESSIONS or s.state != "active":
                return
            try:
                frame = await s.frame()
                yield "data: " + json.dumps(frame) + "\n\n"
            except Exception:
                return
            await asyncio.sleep(1 / s.controls["frameRate"])

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )


@app.get("/v1/evidence/{id}")
async def evidence_file(id: str):
    try:
        path = EVIDENCE.path(id)
    except ValueError:
        raise RobotFailure("INVALID_INPUT") from None
    if not path.is_file():
        raise RobotFailure("EVIDENCE_EXPIRED")
    return FileResponse(
        path, media_type="application/octet-stream", filename="jobkix-evidence-" + id
    )
