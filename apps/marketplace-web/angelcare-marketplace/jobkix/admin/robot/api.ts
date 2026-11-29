import { canonical, type Data } from "../../supply/robot/contracts";
const keys = new Map<string, string>();
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public issues: Data[] = [],
  ) {
    super(message);
  }
}
export async function read(
  view: string,
  params: Data = {},
  signal?: AbortSignal,
): Promise<Data> {
  const q = new URLSearchParams({ view });
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  return request("/api/jobkix/supply/robot?" + q, undefined, signal);
}
export async function request(
  url: string,
  body?: Data,
  signal?: AbortSignal,
): Promise<Data> {
  const r = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: signal || AbortSignal.timeout(60000),
  });
  const p = await r
    .json()
    .catch(() => ({ ok: false, error: { code: "RESPONSE_UNAVAILABLE" } }));
  if (!r.ok || p.ok !== true)
    throw new ApiError(
      p.error?.code || "REQUEST_FAILED",
      [
        p.error?.message || p.error?.code || "Request failed",
        p.error?.requestId,
      ]
        .filter(Boolean)
        .join(" · "),
      p.error?.issues || [],
    );
  return p.result;
}
export async function command(body: Data): Promise<Data> {
  const id = canonical(body),
    key = keys.get(id) || crypto.randomUUID();
  keys.set(id, key);
  const r = await request("/api/jobkix/supply/robot", { ...body, key });
  keys.delete(id);
  return r;
}
export async function browserCommand(id: string, body: Data): Promise<Data> {
  return request(
    "/api/jobkix/supply/robot/browser/" + encodeURIComponent(id),
    body,
  );
}
export async function download(kind: string, extra: Data = {}) {
  const r = await command({ action: "download", kind, ...extra }),
    blob = new Blob([String(r.content)], { type: String(r.mime) }),
    url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = String(r.filename);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const entries = (value: unknown): Data[] =>
  Array.isArray(value) ? (value as Data[]) : [];
export const text = (v: unknown) =>
  typeof v === "string" ? v : v === undefined || v === null ? "" : String(v);
export const number = (v: unknown) =>
  new Intl.NumberFormat("en-US").format(Number(v) || 0);
export const lines = (v: unknown) =>
  Array.isArray(v) ? v.map(text).join("\n") : text(v);
export const list = (v: string) =>
  v
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
export function copy(locale: string, en: string, fr: string, ar: string) {
  return locale === "ar" ? ar : locale === "fr" ? fr : en;
}
