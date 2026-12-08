/** Push is never sent from 22:00 until 08:00 on the learner's clock (SPEC 5.2). */
const QUIET_FROM_HOUR = 22;
const QUIET_UNTIL_HOUR = 8;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The learner's calendar date ("YYYY-MM-DD"), hour (0–23) and weekday (0 = Sunday) in their time zone; UTC when it is unknown. */
export type LocalClock = { date: string; hour: number; weekday: number; quietHours: boolean };

function formatterFor(timeZone: string | null): Intl.DateTimeFormat {
  const options: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" };
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone: timeZone ?? "UTC" });
  } catch {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  }
}

export function localClock(timeZone: string | null, now: Date): LocalClock {
  const parts = Object.fromEntries(formatterFor(timeZone).formatToParts(now).map((part) => [part.type, part.value]));
  const hour = Number(parts.hour);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour, weekday: WEEKDAYS.indexOf(parts.weekday), quietHours: hour >= QUIET_FROM_HOUR || hour < QUIET_UNTIL_HOUR };
}
