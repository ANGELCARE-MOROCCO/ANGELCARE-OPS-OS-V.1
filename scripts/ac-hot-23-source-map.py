#!/usr/bin/env python3
"""Read-only, secret-scrubbed AC-HOT published workflow source export."""
import hashlib
import json
import os
import pwd
from pathlib import Path
import re
import sqlite3
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

DATABASE = "/mnt/enterprise-ai/state/n8n/database.sqlite"
WORKFLOW = "AC-HOT-B2B-MAR-2027"
OUTPUT = Path("/home/angelcareops/AC-HOT-23-published-source.json")
NODES = {
    "Morocco Campaign Configuration",
    "B2B Partnership Prospect Registry",
    "Territorial and Commercial Eligibility",
    "Native Contact Resolution",
    "Individual Recipient Deduplication",
    "Native Campaign History",
    "Communication Authorization Gate",
    "Eligibility Report",
    "Native Template Request Register",
    "Native Email OS Template Retrieval",
    "Template Authority and Version Control",
    "Protected Enrollment Request Register",
    "AC17 Enrollment Candidate Gate",
    "Native Recipient Enrollment RPC",
    "Persistent Enrollment Certification",
    "AC16 Execution Context",
    "AC16 Lifecycle Controller",
    "AC16 Controller Response Gate",
    "AC16 Exclusive Dispatch Reservation",
    "AC16 Reservation Gate",
    "AC16 Published Template Retrieval",
    "AC16 Exact Published Content",
    "AC16 Published Content Gate",
    "AC16 Immutable Message Registration",
    "AC16 Manifest Gate",
    "AC16 Final Dispatch Authorization",
    "AC16 Final Authorization Gate",
    "AC16 Single Attempt Payload",
    "AC16 Native Email OS Transmission",
    "AC16 Provider CRM Finalization",
    "AC16 Final Execution Report",
}
SECRET_KEY = re.compile(
    r"credential|authorization|password|passphrase|secret|token|cookie|"
    r"api[_-]?key|client[_-]?secret|private[_-]?key|smtp", re.I
)
ASSIGNMENT = re.compile(
    r"(?i)^\s*(?:const|let|var)?\s*[\w.]*"
    r"(?:secret|password|api[_-]?key|access[_-]?token|bearer|authorization)"
    r"[\w.]*\s*[:=]"
)

def scrub_text(value):
    value = re.sub(r"(?i)Bearer\s+[^\s\"']+", "Bearer [REDACTED]", value)
    value = re.sub(
        r"(?im)^.*(?:'|\")?(?:password|secret|access[_-]?token|api[_-]?key)"
        r"(?:'|\")?\s*[:=]\s*(?:'|\")[^\n]*$",
        "[REDACTED_CREDENTIAL_ASSIGNMENT]", value
    )
    value = "\n".join(
        "[REDACTED_CREDENTIAL_ASSIGNMENT]" if ASSIGNMENT.search(line) else line
        for line in value.split("\n")
    )
    if value.startswith(("https://", "http://")):
        try:
            u = urlsplit(value)
            if u.username or u.password:
                return "[REDACTED_URL_USERINFO]"
            params = [
                (k, "[REDACTED]" if SECRET_KEY.search(k) else v)
                for k, v in parse_qsl(u.query, keep_blank_values=True)
            ]
            return urlunsplit((u.scheme, u.netloc, u.path, urlencode(params), u.fragment))
        except ValueError:
            return "[REDACTED_INVALID_URL]"
    return value

def scrub(value, key=""):
    if SECRET_KEY.search(key):
        return "[REDACTED]"
    if isinstance(value, dict):
        return {k: scrub(v, str(k)) for k,v in value.items()}
    if isinstance(value, list):
        return [scrub(v, key) for v in value]
    if isinstance(value, str):
        return scrub_text(value)
    return value

db = sqlite3.connect("file:" + DATABASE + "?mode=ro", uri=True, timeout=5)
db.execute("PRAGMA query_only=ON")
db.row_factory = sqlite3.Row
w = db.execute(
    "SELECT activeVersionId, nodes, connections FROM workflow_entity WHERE id=?",
    (WORKFLOW,)
).fetchone()
assert w, "WORKFLOW_NOT_FOUND"
assert w["activeVersionId"], "NO_PUBLISHED_VERSION"
columns = {r[1] for r in db.execute("PRAGMA table_info(workflow_history)")}
assert {"versionId", "nodes", "connections"} <= columns, "PUBLISHED_HISTORY_UNAVAILABLE"
h = db.execute(
    "SELECT nodes, connections FROM workflow_history WHERE versionId=?",
    (w["activeVersionId"],)
).fetchone()
assert h, "PUBLISHED_VERSION_NOT_FOUND"
nodes = json.loads(h["nodes"])
edges = json.loads(h["connections"])
selected = []
for n in nodes:
    if n.get("name") not in NODES:
        continue
    selected.append({
        "name": n.get("name"),
        "type": n.get("type"),
        "disabled": bool(n.get("disabled", False)),
        "parameters": scrub(n.get("parameters", {})),
    })
missing = sorted(NODES - {n["name"] for n in selected})
graph = []
for origin, groups in edges.items():
    for group in groups.values():
        for branch in group:
            for item in branch:
                graph.append({"from": origin, "to": item.get("node")})
payload = {
    "workflow": WORKFLOW,
    "publishedVersion": w["activeVersionId"],
    "selectedNodeCount": len(selected),
    "missingNodes": missing,
    "nodes": selected,
    "connections": graph,
    "credentialScrubbing": "best_effort_review_before_sharing",
    "writes": 0,
    "emailSends": 0,
    "serviceRestarts": 0,
}
db.close()
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
old_umask = os.umask(0o077)
try:
    OUTPUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    OUTPUT.chmod(0o600)
    if os.geteuid() == 0:
        owner = pwd.getpwnam("angelcareops")
        os.chown(OUTPUT, owner.pw_uid, owner.pw_gid)
finally:
    os.umask(old_umask)
print("===== AC-HOT-23 PUBLISHED SOURCE MAP =====")
print("OUTPUT:", OUTPUT)
print("PUBLISHED_VERSION:", payload["publishedVersion"])
print("SELECTED_NODES:", len(selected))
print("MISSING_NODES:", missing)
print("SHA256:", hashlib.sha256(OUTPUT.read_bytes()).hexdigest())
print("DATABASE_WRITES: ZERO")
print("EMAILS_SENT: ZERO")
print("SERVICES_RESTARTED: ZERO")
print("REVIEW_EXPORT_FOR_SECRETS_BEFORE_SHARING: REQUIRED")
