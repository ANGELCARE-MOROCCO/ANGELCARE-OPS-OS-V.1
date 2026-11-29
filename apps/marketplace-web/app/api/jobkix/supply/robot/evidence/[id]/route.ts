import {
  evidenceResponse,
  robotFailure,
} from "@/angelcare-marketplace/jobkix/supply/robot/server";
import { PRIVATE_HEADERS } from "@/angelcare-marketplace/jobkix/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const r = await evidenceResponse((await params).id);
    return new Response(r.body, {
      headers: {
        ...PRIVATE_HEADERS,
        "Content-Type":
          r.headers.get("content-type") || "application/octet-stream",
        "Content-Disposition": 'attachment; filename="jobkix-evidence.bin"',
      },
    });
  } catch (e) {
    return robotFailure(e);
  }
}
