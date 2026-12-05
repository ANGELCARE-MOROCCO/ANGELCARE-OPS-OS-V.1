/** Customer project preferences only. Never a catalogue amendment, price rule or capacity confirmation. */
export const B2B_SCHEMA_KEYS = [
  "school-managed-programme",
  "school-staff-reinforcement",
  "hospitality-kids-programme",
  "corporate-childcare-benefit",
  "health-adjacent-programme",
  "event-venue-programme",
  "partner-os-plan",
  "quality-check-assessment",
  "custom-managed-solution",
] as const;
export type B2BRequestScope = {
  contactRole?: string;
  siteCount?: number;
  population?: number;
  locations?: string;
  populationContext?: string;
  priorities?: string[];
  budget?: string;
  targetDate?: string;
  eligibility?: string;
  contribution?: string;
  objectives?: string;
  preparedDocuments?: string[];
};
const text = (v: unknown, n: number) =>
  typeof v === "string" ? v.trim().slice(0, n) : "";
const integer = (v: unknown, max: number) => {
  if (
    v === "" ||
    v === null ||
    v === undefined ||
    typeof v === "boolean" ||
    typeof v === "object"
  )
    return;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : undefined;
};
export function normalizeB2BRequest(value: unknown): B2BRequestScope {
  const raw =
      value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {},
    out: B2BRequestScope = {};
  for (const [key, max] of Object.entries({
    contactRole: 120,
    locations: 300,
    populationContext: 600,
    budget: 240,
    eligibility: 500,
    contribution: 500,
    objectives: 1000,
  })) {
    const v = text(raw[key], max);
    if (v) (out as Record<string, unknown>)[key] = v;
  }
  const sites = integer(raw.siteCount, 100000),
    population = integer(raw.population, 10000000);
  if (sites !== undefined) out.siteCount = sites;
  if (population !== undefined) out.population = population;
  const date = text(raw.targetDate, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const d = new Date(date + "T12:00:00Z");
    if (Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === date)
      out.targetDate = date;
  }
  for (const key of ["priorities", "preparedDocuments"] as const) {
    const values = raw[key];
    if (Array.isArray(values)) {
      const list = [
        ...new Set(
          values
            .filter((v): v is string => typeof v === "string")
            .map((v) => text(v, 180))
            .filter(Boolean),
        ),
      ].slice(0, 24);
      if (list.length) out[key] = list;
    }
  }
  return out;
}
export function isB2BSchema(schema: string) {
  return (B2B_SCHEMA_KEYS as readonly string[]).includes(schema);
}
