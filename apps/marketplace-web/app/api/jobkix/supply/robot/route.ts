import {
  robotRead,
  robotCommand,
  robotFailure,
} from "@/angelcare-marketplace/jobkix/supply/robot/server";
import {
  PRIVATE_HEADERS,
  requestJson,
} from "@/angelcare-marketplace/jobkix/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const u = new URL(request.url);
    return Response.json(
      {
        ok: true,
        result: await robotRead(
          u.searchParams.get("view") || "overview",
          u.searchParams,
        ),
      },
      { headers: PRIVATE_HEADERS },
    );
  } catch (e) {
    return robotFailure(e);
  }
}
export async function POST(request: Request) {
  try {
    return Response.json(
      {
        ok: true,
        result: await robotCommand(await requestJson(request, 4_000_000)),
      },
      { headers: PRIVATE_HEADERS },
    );
  } catch (e) {
    return robotFailure(e);
  }
}
