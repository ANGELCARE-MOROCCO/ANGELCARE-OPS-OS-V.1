import { parseCron } from "../r3/schedule";
import { str, type Data, RobotError } from "./contracts";
type Parts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};
function parts(date: Date, formatter: Intl.DateTimeFormat): Parts {
  const p = Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((x) =>
        ["year", "month", "day", "hour", "minute"].includes(x.type),
      )
      .map((x) => [x.type, Number(x.value)]),
  );
  return p as Parts;
}
function wallTimes(p: Parts, formatter: Intl.DateTimeFormat): Date[] {
  const nominal = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute),
    offsets = new Set<number>();
  for (const delta of [-86400000, 0, 86400000]) {
    const at = nominal + delta,
      v = parts(new Date(at), formatter);
    offsets.add(Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute) - at);
  }
  return [...offsets]
    .map((offset) => new Date(nominal - offset))
    .filter((at) => {
      const v = parts(at, formatter);
      return Object.keys(p).every(
        (k) => v[k as keyof Parts] === p[k as keyof Parts],
      );
    })
    .sort((a, b) => a.getTime() - b.getTime());
}
/** Calendar dates are searched directly; a leap-day recipe has no one-year cutoff. */
export function calendarNext(p: Data, after: Date): Date {
  const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: str(p.timezone),
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }),
    start = parts(after, formatter),
    [hour, minute] = str(p.localTime).split(":").map(Number),
    cron = p.cadence === "cron" ? parseCron(str(p.cron)) : null;
  const hours = cron ? [...cron.hour].sort((a, b) => a - b) : [hour],
    minutes = cron ? [...cron.minute].sort((a, b) => a - b) : [minute],
    dayStart = Date.UTC(start.year, start.month - 1, start.day);
  // Gregorian dates repeat over 400 years. This is an impossibility check, not an execution quota.
  for (let offset = 0; offset <= 146097; offset++) {
    const date = new Date(dayStart + offset * 86400000),
      year = date.getUTCFullYear(),
      month = date.getUTCMonth() + 1,
      day = date.getUTCDate(),
      weekday = date.getUTCDay();
    if (p.endsAt && date.getTime() > Date.parse(str(p.endsAt)) + 86400000)
      break;
    if (cron) {
      const d = cron.day.has(day),
        w = cron.weekday.has(weekday);
      if (
        !cron.month.has(month) ||
        (cron.dayWildcard ? !w : cron.weekdayWildcard ? !d : !(d || w))
      )
        continue;
    } else if (
      (p.cadence === "weekly" && !(p.weekdays as number[]).includes(weekday)) ||
      (p.cadence === "monthly" && day !== Number(p.monthDay))
    )
      continue;
    let earliest: Date | null = null;
    for (const h of hours)
      for (const m of minutes) {
        for (const candidate of wallTimes(
          { year, month, day, hour: h, minute: m },
          formatter,
        )) {
          if (
            candidate.getTime() > after.getTime() &&
            (!earliest || candidate < earliest)
          )
            earliest = candidate;
        }
      }
    if (earliest) return earliest;
  }
  throw new RobotError(
    "SCHEDULE_INVALID",
    "No future calendar occurrence exists within a complete Gregorian cycle",
  );
}
