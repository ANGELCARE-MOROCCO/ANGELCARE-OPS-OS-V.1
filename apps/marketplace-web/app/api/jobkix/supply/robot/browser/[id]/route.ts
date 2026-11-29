import {
  browserControl,
  browserState,
  browserFrames,
  robotFailure,
} from "@/angelcare-marketplace/jobkix/supply/robot/server";
import {
  PRIVATE_HEADERS,
  requestJson,
} from "@/angelcare-marketplace/jobkix/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (new URL(request.url).searchParams.get("stream") === "1") {
      const r = await browserFrames(id, request.signal);
      return new Response(r.body, {
        headers: {
          ...PRIVATE_HEADERS,
          "Content-Type": "text/event-stream",
          "X-Accel-Buffering": "no",
          "Content-Encoding": "identity",
        },
      });
    }
    return Response.json(
      { ok: true, result: await browserState(id) },
      { headers: PRIVATE_HEADERS },
    );
  } catch (e) {
    return robotFailure(e);
  }
}
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    return Response.json(
      {
        ok: true,
        result: await browserControl(
          (await params).id,
          await requestJson(request),
        ),
      },
      { headers: PRIVATE_HEADERS },
    );
  } catch (e) {
    return robotFailure(e);
  }
}
