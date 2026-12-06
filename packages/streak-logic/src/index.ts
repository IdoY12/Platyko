/**
 * Shared pure streak rules.
 * Used by the shared learning rules, the backend and mobile — single source for rule math.
 */

/** YYYY-MM-DD, the only calendar-date shape clients may send. */
export const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function calendarDaysBetweenEarlierAndLater(earlierDateOnly: string, laterDateOnly: string): number {
  return (new Date(laterDateOnly).getTime() - new Date(earlierDateOnly).getTime()) / 86_400_000;
}

/** The drift rule's tolerance: two calendar dates at most one day apart, in either order. */
export function isWithinOneDay(left: string, right: string): boolean {
  return Math.abs(calendarDaysBetweenEarlierAndLater(left, right)) <= 1;
}

/**
 * Server-side guard for a client-supplied calendar date: a device may legitimately sit a day away
 * from UTC, anything further is replaced by the server's date, and a date before the last recorded
 * activity can never rewind the streak (so alternating dates cannot farm it).
 */
export function trustedCalendarDate(clientDate: string, lastActivityDate: string | null, now = new Date()): string {
  const serverDate = now.toISOString().slice(0, 10);
  const candidate = isWithinOneDay(serverDate, clientDate) ? clientDate : serverDate;
  return lastActivityDate !== null && candidate < lastActivityDate ? lastActivityDate : candidate;
}

/** True when a client date is a real date at most one day from the server's UTC date (the drift rule). */
export function isWithinDateDrift(clientDate: string, now = new Date()): boolean {
  if (!CALENDAR_DATE_PATTERN.test(clientDate)) return false;
  return isWithinOneDay(now.toISOString().slice(0, 10), clientDate);
}

/** How old an offline attempt may be and still count on its own day (SPEC 12.1). */
export const OFFLINE_ATTEMPT_DAYS = 7;

/**
 * The day an attempt counts on (streak, practice day, league week). An offline attempt keeps the
 * device's day when that day matches the answer time within a day, the answer is no older than
 * the offline window and not in the future; anything else counts on the batch's trusted day.
 * Never later than the batch's day.
 */
export function trustedAttemptDate(localDate: string, answeredAt: string, batchDate: string, now = new Date()): string {
  const answered = new Date(answeredAt).getTime();
  if (!CALENDAR_DATE_PATTERN.test(localDate) || Number.isNaN(answered)) return batchDate;
  const inWindow = answered <= now.getTime() + 86_400_000 && answered >= now.getTime() - OFFLINE_ATTEMPT_DAYS * 86_400_000;
  const matchesAnswer = isWithinOneDay(new Date(answered).toISOString().slice(0, 10), localDate);
  if (!inWindow || !matchesAnswer) return batchDate;
  return localDate > batchDate ? batchDate : localDate;
}

/** Guest snapshots arrive from the client: a date after tomorrow (server UTC) is pulled back to tomorrow. */
export function noLaterThanTomorrow(date: string, now = new Date()): string {
  const tomorrow = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);
  return date > tomorrow ? tomorrow : date;
}

/**
 * Streak with freezes (SPEC 5.7): one qualifying action a day extends the streak; a freeze is
 * earned at every seventh consecutive day, at most two are held, and a held freeze covers a
 * missed day automatically. The best streak is never rewritten by a freeze or a reset.
 */
export type StreakState = {
  current: number;
  best: number;
  freezes: number;
  lastActivityDate: string | null;
  lastCheckedDate: string | null;
};

export const EMPTY_STREAK: StreakState = { current: 0, best: 0, freezes: 0, lastActivityDate: null, lastCheckedDate: null };

export const STREAK_DAYS_PER_FREEZE = 7;
export const MAX_STREAK_FREEZES = 2;

/** Days with no activity between the last active day and `today` (0 when active yesterday). */
function missedDays(lastActivityDate: string, today: string): number {
  return Math.max(0, calendarDaysBetweenEarlierAndLater(lastActivityDate, today) - 1);
}

/** Opening the app: a gap the held freezes cannot cover ends the streak; a covered gap keeps it. */
export function streakOnAppOpen(state: StreakState, today: string): StreakState {
  if (state.lastActivityDate === null) return { ...state, lastCheckedDate: today };
  const missed = missedDays(state.lastActivityDate, today);
  const current = missed > state.freezes ? 0 : state.current;
  return { ...state, current, lastCheckedDate: today };
}

/** A qualifying action: extends the streak once per day, spending freezes for the days missed. */
export function streakOnActivity(state: StreakState, today: string): StreakState {
  if (state.lastActivityDate === today) return state;
  if (state.lastActivityDate !== null && today < state.lastActivityDate) return state;
  const missed = state.lastActivityDate === null ? 0 : missedDays(state.lastActivityDate, today);
  const covered = state.lastActivityDate !== null && state.current > 0 && missed <= state.freezes;
  const current = covered ? state.current + 1 : 1;
  const freezesLeft = covered ? state.freezes - missed : state.freezes;
  const earned = current % STREAK_DAYS_PER_FREEZE === 0 ? 1 : 0;
  return {
    current,
    best: Math.max(state.best, current),
    freezes: Math.min(MAX_STREAK_FREEZES, freezesLeft + earned),
    lastActivityDate: today,
    lastCheckedDate: today,
  };
}

/** True when the streak ends tonight unless the learner practises: no activity today and no freeze to cover it. */
export function isStreakAtRisk(state: StreakState, today: string): boolean {
  return state.current > 0 && state.lastActivityDate !== today && state.freezes === 0;
}
