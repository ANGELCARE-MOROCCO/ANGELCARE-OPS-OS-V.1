import { parseCron } from "../r3/schedule";
import { calendarNext } from "./calendar";
import { record, str, RobotError, type Data } from "./contracts";

export function scheduleSpec(input: unknown): Data {
  const p = record(input),
    cadence = str(p.cadence) || "interval",
    timezone = str(p.timezone) || "Africa/Casablanca";
  if (
    ![
      "interval",
      "continuous",
      "hourly",
      "daily",
      "weekly",
      "monthly",
      "cron",
    ].includes(cadence)
  )
    throw new RobotError("SCHEDULE_INVALID", "Choose a supported recurrence");
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    throw new RobotError("SCHEDULE_INVALID", "Choose an IANA timezone");
  }
  const intervalMinutes = Number(p.intervalMinutes ?? 60);
  if (!Number.isFinite(intervalMinutes) || intervalMinutes < 1 / 60)
    throw new RobotError(
      "SCHEDULE_INVALID",
      "Revisit intervals must be at least one second",
    );
  const localTime = str(p.localTime) || "09:00";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(localTime))
    throw new RobotError("SCHEDULE_INVALID", "Use HH:MM");
  const weekdays = Array.isArray(p.weekdays) ? p.weekdays.map(Number) : [1];
  if (weekdays.some((v) => !Number.isInteger(v) || v < 0 || v > 6))
    throw new RobotError("SCHEDULE_INVALID", "Choose valid weekdays");
  const monthDay = Number(p.monthDay ?? 1);
  if (!Number.isInteger(monthDay) || monthDay < 1 || monthDay > 31)
    throw new RobotError("SCHEDULE_INVALID", "Choose day 1–31");
  if (cadence === "cron") parseCron(str(p.cron));
  for (const key of ["startsAt", "endsAt"])
    if (p[key] && Number.isNaN(Date.parse(str(p[key]))))
      throw new RobotError("SCHEDULE_INVALID", "Invalid " + key);
  if (
    p.startsAt &&
    p.endsAt &&
    Date.parse(str(p.startsAt)) >= Date.parse(str(p.endsAt))
  )
    throw new RobotError("SCHEDULE_INVALID", "End must follow start");
  const retryLimit = Number(p.retryLimit ?? 2);
  if (!Number.isInteger(retryLimit) || retryLimit < 0 || retryLimit > 12)
    throw new RobotError(
      "SCHEDULE_INVALID",
      "Use 0–12 schedule recovery attempts",
    );
  const blackouts = Array.isArray(p.blackouts) ? p.blackouts.map(record) : [];
  for (const b of blackouts)
    if (
      !str(b.from) ||
      !str(b.to) ||
      !Number.isFinite(Date.parse(str(b.from))) ||
      !Number.isFinite(Date.parse(str(b.to))) ||
      Date.parse(str(b.from)) >= Date.parse(str(b.to))
    )
      throw new RobotError(
        "SCHEDULE_INVALID",
        "Each blackout needs a valid from/to range",
      );
  return {
    cadence,
    timezone,
    intervalMinutes,
    localTime,
    weekdays: [...new Set(weekdays)],
    monthDay,
    cron: str(p.cron),
    missedPolicy: p.missedPolicy === "skip" ? "skip" : "once",
    overlap: p.overlap === "skip" ? "skip" : "coalesce",
    startsAt: p.startsAt || null,
    endsAt: p.endsAt || null,
    blackouts,
    retryLimit,
    enabled: false,
  };
}
export function nextDue(input: unknown, after = new Date()): Date | null {
  const p = scheduleSpec(input),
    starts = p.startsAt ? Date.parse(str(p.startsAt)) : 0,
    ends = p.endsAt ? Date.parse(str(p.endsAt)) : Infinity;
  let base = new Date(Math.max(after.getTime(), starts - 1000));
  for (let pass = 0; pass <= (p.blackouts as Data[]).length; pass++) {
    let due: Date;
    if (["interval", "continuous", "hourly"].includes(str(p.cadence)))
      due = new Date(
        base.getTime() +
          (p.cadence === "hourly"
            ? 3600000
            : Number(p.intervalMinutes) * 60000),
      );
    else due = calendarNext({ ...p, enabled: true }, base);
    if (due.getTime() < starts) due = new Date(starts);
    if (due.getTime() > ends) return null;
    const blackout = (p.blackouts as Data[]).find(
      (b) =>
        Date.parse(str(b.from)) <= due.getTime() &&
        due.getTime() < Date.parse(str(b.to)),
    );
    if (!blackout) return due;
    base = new Date(Date.parse(str(blackout.to)) - 1);
  }
  throw new RobotError(
    "SCHEDULE_INVALID",
    "Blackout ranges prevent a finite next occurrence",
  );
}
export function previewSchedule(input: unknown, from = new Date()): string[] {
  let date = from;
  const result: string[] = [];
  for (let i = 0; i < 10; i++) {
    const next = nextDue(input, date);
    if (!next) break;
    result.push(next.toISOString());
    date = next;
  }
  return result;
}
