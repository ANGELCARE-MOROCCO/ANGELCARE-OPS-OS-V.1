"""One mandatory public egress proxy. DNS is checked and the validated IP is pinned."""

from __future__ import annotations
import asyncio, fnmatch, ipaddress, re, socket
from urllib.parse import urlsplit, urlunsplit
from .contracts import RobotFailure


async def public_addresses(host: str, port: int):
    try:
        results = await asyncio.get_running_loop().getaddrinfo(
            host, port, type=socket.SOCK_STREAM
        )
    except OSError:
        raise RobotFailure("DNS_UNAVAILABLE", "blocked") from None
    addresses = list(dict.fromkeys(item[4][0] for item in results))
    if not addresses or any(
        not ipaddress.ip_address(a).is_global or ipaddress.ip_address(a).is_multicast
        for a in addresses
    ):
        raise RobotFailure("PRIVATE_DESTINATION_BLOCKED", "blocked")
    return addresses


def public_url(value: str):
    try:
        u = urlsplit(value)
        if (
            u.scheme not in ("http", "https")
            or not u.hostname
            or u.username
            or u.password
            or (u.port or (443 if u.scheme == "https" else 80)) not in (80, 443)
        ):
            raise ValueError()
        host = u.hostname.lower().rstrip(".")
        if host == "localhost" or host.endswith((".local", ".internal", ".localhost")):
            raise ValueError()
        try:
            if not ipaddress.ip_address(host).is_global:
                raise ValueError()
        except ValueError:
            if re.match(r"^[0-9.:]+$", host) or ":" in host:
                raise
        return u
    except (ValueError, TypeError):
        raise RobotFailure("DESTINATION_BLOCKED", "blocked") from None


def permitted(url: str, domains: list[str], includes=(), excludes=()):
    u = public_url(url)
    host = u.hostname.lower().rstrip(".")
    if not any(host == d.lower() or host.endswith("." + d.lower()) for d in domains):
        raise RobotFailure("SOURCE_SCOPE_INVALID", "blocked")
    route = u.path + (("?" + u.query) if u.query else "")
    if includes and not any(
        fnmatch.fnmatchcase(route, p) or fnmatch.fnmatchcase(url, p) for p in includes
    ):
        raise RobotFailure("ROUTE_EXCLUDED", "blocked")
    if any(
        fnmatch.fnmatchcase(route, p) or fnmatch.fnmatchcase(url, p) for p in excludes
    ):
        raise RobotFailure("ROUTE_EXCLUDED", "blocked")
    return u


def safe_url(value):
    try:
        u = urlsplit(value)
        # Evidence and logs never retain search credentials or session query tokens.
        from urllib.parse import parse_qsl, urlencode

        q = [
            (
                k,
                (
                    "[REDACTED]"
                    if re.search(
                        r"password|token|secret|key|auth|session|code", k, re.I
                    )
                    else v
                ),
            )
            for k, v in parse_qsl(u.query, keep_blank_values=True)
        ]
        return urlunsplit((u.scheme, u.netloc, u.path, urlencode(q), ""))
    except ValueError:
        return "[INVALID_URL]"


class PublicProxy:
    def __init__(self, host="127.0.0.1", port=8766, resolver=public_addresses):
        self.host, self.port, self.resolver, self.server = host, port, resolver, None
        self.tasks = set()

    async def start(self):
        self.server = await asyncio.start_server(
            self.handle, self.host, self.port, limit=65536
        )
        self.port = self.server.sockets[0].getsockname()[1]
        return self

    async def close(self):
        if self.server:
            self.server.close()
            await self.server.wait_closed()
        for task in list(self.tasks):
            task.cancel()
        if self.tasks:
            await asyncio.gather(*self.tasks, return_exceptions=True)

    async def connect(self, host, port):
        ips = await self.resolver(host, port)
        for ip in ips:
            try:
                return await asyncio.wait_for(asyncio.open_connection(ip, port), 15)
            except (OSError, TimeoutError):
                continue
        raise RobotFailure("UPSTREAM_UNAVAILABLE", "blocked")

    async def handle(self, reader, writer):
        task = asyncio.current_task()
        self.tasks.add(task)
        upstream = None
        try:
            raw = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 15)
            if len(raw) > 32768:
                raise ValueError()
            lines = raw.decode("latin1").split("\r\n")
            method, target, version = lines[0].split(" ", 2)
            if method == "CONNECT":
                u = public_url("https://" + target)
                if (u.port or 443) != 443 or u.path not in ("", "/") or u.query:
                    raise ValueError()
                remote, upstream = await self.connect(u.hostname, 443)
                writer.write(b"HTTP/1.1 200 Connection Established\r\n\r\n")
            else:
                u = public_url(target)
                if u.scheme != "http" or version not in ("HTTP/1.0", "HTTP/1.1"):
                    raise ValueError()
                remote, upstream = await self.connect(u.hostname, u.port or 80)
                clean = [
                    line
                    for line in lines[1:]
                    if line
                    and line.split(":", 1)[0].lower()
                    not in (
                        "host",
                        "proxy-authorization",
                        "proxy-connection",
                        "connection",
                    )
                ]
                path = u.path or "/"
                if u.query:
                    path += "?" + u.query
                upstream.write(
                    (
                        f"{method} {path} HTTP/1.1\r\nHost: {u.netloc}\r\nConnection: close\r\n"
                        + "\r\n".join(clean)
                        + "\r\n\r\n"
                    ).encode("latin1")
                )
                await upstream.drain()
            await writer.drain()

            async def pipe(src, dst):
                while True:
                    chunk = await asyncio.wait_for(src.read(65536), 120)
                    if not chunk:
                        return
                    dst.write(chunk)
                    await dst.drain()

            pair = [
                asyncio.create_task(pipe(reader, upstream)),
                asyncio.create_task(pipe(remote, writer)),
            ]
            await asyncio.wait(pair, return_when=asyncio.FIRST_COMPLETED)
            for t in pair:
                t.cancel()
            await asyncio.gather(*pair, return_exceptions=True)
        except (Exception, asyncio.CancelledError):
            try:
                writer.write(
                    b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
                )
                await writer.drain()
            except (OSError, RuntimeError):
                pass
        finally:
            if upstream:
                upstream.close()
            writer.close()
            self.tasks.discard(task)
