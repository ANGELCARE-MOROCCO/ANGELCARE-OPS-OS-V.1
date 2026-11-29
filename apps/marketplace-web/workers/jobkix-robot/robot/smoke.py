"""Offline acceptance against the final, non-root container image."""

import asyncio, json, os, tempfile
from .contracts import NODE, SHARED, validate
from scrapling.fetchers import AsyncStealthySession


async def main():
    child = await asyncio.create_subprocess_exec(
        NODE,
        "-e",
        "process.stdout.write(JSON.stringify(require(process.argv[1]).exampleRecipe()))",
        str(SHARED / "recipe.cjs"),
        stdout=asyncio.subprocess.PIPE,
    )
    raw, _ = await child.communicate()
    assert child.returncode == 0
    assert not (await validate(json.loads(raw)))["issues"]
    with tempfile.TemporaryDirectory() as profile:
        options = {
            "headless": True,
            "user_data_dir": profile,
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
                "<!doctype html><title>JobKix image acceptance</title><h1>Ready</h1>"
            )
            assert await page.title() == "JobKix image acceptance"
            assert len(await page.screenshot()) > 100
        finally:
            await engine.close()
    print("WORKER_IMAGE_BROWSER_AND_SHARED_CONTRACT=PASS")


if __name__ == "__main__":
    asyncio.run(main())
