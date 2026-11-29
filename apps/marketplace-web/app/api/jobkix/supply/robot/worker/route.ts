import {
  robotWorker,
  robotFailure,
} from "@/angelcare-marketplace/jobkix/supply/robot/server";
import { workerAuthorized } from "@/angelcare-marketplace/jobkix/supply/server";
import { RobotError } from "@/angelcare-marketplace/jobkix/supply/robot/contracts";
import { PRIVATE_HEADERS } from "@/angelcare-marketplace/jobkix/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const key = request.headers.get("x-jobkix-worker-key") || "";
    if (!workerAuthorized(key)) throw new RobotError("FORBIDDEN");
    if (
      !request.headers.get("content-type")?.startsWith("application/json") ||
      !request.body
    )
      throw new RobotError("INVALID_INPUT");
    const reader = request.body.getReader(),
      chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const r = await reader.read();
        if (r.done) break;
        size += r.value.byteLength;
        if (size > 2_000_000) {
          await reader.cancel();
          throw new RobotError("PAYLOAD_TOO_LARGE");
        }
        chunks.push(r.value);
      }
    } finally {
      reader.releaseLock();
    }
    const joined = new Uint8Array(size);
    let offset = 0;
    for (const c of chunks) {
      joined.set(c, offset);
      offset += c.byteLength;
    }
    const body = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(joined),
    );
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw new RobotError("INVALID_INPUT");
    return Response.json(
      { ok: true, result: await robotWorker(key, body) },
      { headers: PRIVATE_HEADERS },
    );
  } catch (e) {
    return robotFailure(e);
  }
}
