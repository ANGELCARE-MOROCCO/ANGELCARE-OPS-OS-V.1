"""Pure helpers for conservative JobKix browser request handling.

Never permit cross-domain requests here: BrowserSession.guard first calls
security.permitted for write methods and navigations.
"""
from __future__ import annotations

import fnmatch
import re
from urllib.parse import urlsplit

READ_METHODS = frozenset(("GET", "HEAD", "OPTIONS"))


def allowed_http_method(method: str, path: str, post_routes: list[str]) -> bool:
    """Allow reads and narrowly scoped declared read-only POST endpoints only."""
    if method in READ_METHODS:
        return True
    if method != "POST":
        return False
    return any(
        isinstance(pattern, str)
        and pattern.startswith("/")
        and pattern not in ("/*", "/**")
        and fnmatch.fnmatchcase(path, pattern)
        for pattern in post_routes
    )


def safe_blocked_request(method: str, url: str, code: str, navigation: bool) -> dict:
    """Diagnostic without URL query strings, fragments, credentials or long IDs."""
    parsed = urlsplit(url)
    segments = (parsed.path or "/").split("/")
    clean = []
    for item in segments:
        if (
            len(item) > 32
            or re.fullmatch(r"[0-9a-fA-F]{16,}", item)
            or re.search(r"(?i)(token|secret|password|session|auth|api[_-]?key)", item)
        ):
            clean.append("[redacted]")
        else:
            clean.append(re.sub(r"[^a-zA-Z0-9._~%+@=:\-]", "_", item))
    return {
        "action": "request_blocked",
        "method": method[:16],
        "host": parsed.hostname or "",
        "path": "/".join(clean)[:180] or "/",
        "code": code,
        "navigation": bool(navigation),
    }
