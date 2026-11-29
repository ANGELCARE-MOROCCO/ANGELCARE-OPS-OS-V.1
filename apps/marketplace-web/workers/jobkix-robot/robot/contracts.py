"""Execute the exact native editor contract; Python never invents a second DSL."""

from __future__ import annotations
import asyncio, json, os
from pathlib import Path
import patchright


class RobotFailure(Exception):
    def __init__(self, code: str, state: str = "failed"):
        self.code, self.state = code, state
        super().__init__(code)


ROOT = Path(__file__).resolve().parent
SHARED = Path(os.environ.get("JOBKIX_CONTRACT_ROOT", ROOT / "shared"))
if not SHARED.exists():
    SHARED = ROOT.parents[2] / "angelcare-marketplace/jobkix/supply/robot"
NODE = str(Path(patchright.__file__).parent / "driver/node")
REGISTRY = json.loads((SHARED / "registry.json").read_text())
DEFAULTS = {k: v["default"] for k, v in REGISTRY["settings"].items()}


async def validate(value: dict, action: str | None = None):
    data = value if action is None else {"action": action, **value}
    process = await asyncio.create_subprocess_exec(
        NODE,
        str(SHARED / "validate.cjs"),
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL,
    )
    try:
        output, _ = await asyncio.wait_for(
            process.communicate(json.dumps(data).encode()), 10
        )
    except BaseException:
        process.kill()
        await process.wait()
        raise
    try:
        result = json.loads(output)
    except (ValueError, TypeError):
        raise RobotFailure("CONTRACT_UNAVAILABLE") from None
    if process.returncode or result.get("issues"):
        raise RobotFailure(
            "RECIPE_INVALID" if action is None else "CONFIGURATION_INVALID"
        )
    return result


def metadata(recipe):
    return next(r["data"] for r in recipe["rows"] if r["type"] == "recipe")


def children(recipe, parent=None):
    return sorted(
        (
            r
            for r in recipe["rows"]
            if r.get("parent") == parent and r["type"] in ("step", "loop")
        ),
        key=lambda r: r["position"],
    )
