from __future__ import annotations
import datetime as dt, hashlib, json, os, uuid
from pathlib import Path
import httpx
from lxml import html
from .contracts import RobotFailure
from .security import permitted, safe_url


class EvidenceStore:
    def __init__(self, root: Path, proxy):
        self.root, self.proxy = root, proxy
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.lock = __import__("asyncio").Lock()

    def path(self, id):
        return self.root / str(uuid.UUID(id))

    async def capture(self, session, row, url, controls):
        mime = "image/png"
        if row["data"]["action"] == "download_evidence":
            permitted(url, session.domains)
            async with httpx.AsyncClient(
                proxy=f"http://127.0.0.1:{self.proxy.port}",
                trust_env=False,
                timeout=30,
                follow_redirects=False,
            ) as client:
                for _ in range(6):
                    async with client.stream("GET", url) as response:
                        if response.is_redirect:
                            from urllib.parse import urljoin

                            url = urljoin(url, response.headers.get("location", ""))
                            permitted(url, session.domains)
                            continue
                        response.raise_for_status()
                        mime = response.headers.get("content-type", "").split(";")[0]
                        if mime not in (
                            "application/pdf",
                            "image/png",
                            "image/jpeg",
                            "text/plain",
                            "text/html",
                        ):
                            raise RobotFailure("EVIDENCE_TYPE_UNSUPPORTED")
                        chunks, size = [], 0
                        async for chunk in response.aiter_bytes():
                            size += len(chunk)
                            if size > 20 * 1024 * 1024:
                                raise RobotFailure(
                                    "EVIDENCE_DOWNLOAD_TOO_LARGE", "partial"
                                )
                            chunks.append(chunk)
                        data = b"".join(chunks)
                        break
                else:
                    raise RobotFailure("REDIRECT_LIMIT", "blocked")
        elif row["data"].get("format") == "html":
            if not controls["recordHtml"]:
                raise RobotFailure("HTML_EVIDENCE_DISABLED")
            async with session.lock:
                data = (await session.page.content()).encode()
            mime = "text/html"
        else:
            async with session.lock:
                data = await session.screenshot("png")
        if mime == "text/html":
            tree = html.fromstring(data)
            for node in tree.xpath(
                "//script|//input|//textarea|//select|//iframe|//form|//meta"
            ):
                if node.getparent() is not None:
                    node.getparent().remove(node)
            for node in tree.iter():
                for attr in list(node.attrib):
                    if attr.lower().startswith("on") or any(
                        s in attr.lower()
                        for s in (
                            "token",
                            "secret",
                            "password",
                            "auth",
                            "cookie",
                            "session",
                        )
                    ):
                        del node.attrib[attr]
            data = html.tostring(tree)
        async with self.lock:
            self.cleanup(controls["evidenceDays"])
            used = sum(p.stat().st_size for p in self.root.iterdir() if p.is_file())
            if used + len(data) > controls["evidenceLimitMB"] * 1024 * 1024:
                raise RobotFailure("EVIDENCE_STORAGE_BUDGET_REACHED", "partial")
            id = str(uuid.uuid4())
            path = self.path(id)
            path.write_bytes(data)
            path.chmod(0o600)
        return dict(
            id=id,
            stepId=row["id"],
            url=safe_url(url),
            mime=mime,
            bytes=len(data),
            sha256=hashlib.sha256(data).hexdigest(),
            objectKey=id,
            expiresAt=(
                dt.datetime.now(dt.timezone.utc)
                + dt.timedelta(days=controls["evidenceDays"])
            ).isoformat(),
        )

    def cleanup(self, days):
        import time

        threshold = time.time() - days * 86400
        for p in self.root.iterdir():
            if p.is_file() and p.stat().st_mtime < threshold:
                p.unlink(missing_ok=True)
