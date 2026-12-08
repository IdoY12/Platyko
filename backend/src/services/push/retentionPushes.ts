import { prisma } from "@project/db";
import { localClock, notifyUser, type PushEvent } from "@project/push-notifications";
import { isStreakAtRisk, streakOnAppOpen, type StreakState } from "@project/streak-logic";
import { leagueWeekStart } from "@project/xp-constants";
import { friendStreaksFor } from "../social/friendStreaks.js";
import { logError, logInfo } from "../../utils/logger.js";

/**
 * Retention push (SPEC 5.2): at 21:00 on the learner's clock, a streak (or else the longest Friend
 * Streak) that ends at midnight; on Monday at 10:00, last week's league place. `notifyUser` keeps
 * the budget of one retention push a day, the learner's settings and quiet hours.
 */

const EVENING_HOUR = 21;
const LEAGUE_HOUR = 10;
const MONDAY = 1;
/** Every quarter of an hour, so each learner's hour is met whatever their time zone's offset. */
const TICK_MS = 15 * 60_000;

export type RetentionFacts = {
  streak: StreakState;
  /** An item answered today, which also keeps every Friend Streak. */
  practisedToday: boolean;
  friendStreaks: { username: string; days: number }[];
  /** The learner's place in last week's league group, or null when they were in none. */
  lastWeekRank: number | null;
};

export function retentionPushFor(facts: RetentionFacts, clock: ReturnType<typeof localClock>): PushEvent | null {
  if (clock.weekday === MONDAY && clock.hour === LEAGUE_HOUR) return facts.lastWeekRank === null ? null : { kind: "leagueResults", rank: facts.lastWeekRank };
  if (clock.hour !== EVENING_HOUR) return null;
  const streak = streakOnAppOpen(facts.streak, clock.date);
  if (isStreakAtRisk(streak, clock.date)) return { kind: "streakRisk", days: streak.current };
  const longest = [...facts.friendStreaks].sort((left, right) => right.days - left.days)[0];
  return !facts.practisedToday && longest && longest.days > 0 ? { kind: "friendStreakRisk", friendUsername: longest.username, days: longest.days } : null;
}

async function lastWeekRankOf(userId: string, today: string): Promise<number | null> {
  const membership = await prisma.leagueMembership.findUnique({ where: { userId_weekStart: { userId, weekStart: leagueWeekStart(today, 1) } }, select: { groupId: true, weeklyXp: true } });
  if (!membership) return null;
  return 1 + (await prisma.leagueMembership.count({ where: { groupId: membership.groupId, weeklyXp: { gt: membership.weeklyXp } } }));
}

type Candidate = { id: string; streakCurrent: number; streakBest: number; streakFreezes: number; streakLastActivityDate: string | null; streakLastCheckedDate: string | null; leagueOptOut: boolean };

async function factsOf(user: Candidate, today: string): Promise<RetentionFacts> {
  const [practisedToday, friendships, lastWeekRank] = await Promise.all([
    prisma.practiceDay.count({ where: { userId: user.id, date: today, itemsAnswered: { gt: 0 } } }),
    prisma.friendship.findMany({
      where: { status: "ACCEPTED", streakEnabled: true, OR: [{ requesterId: user.id }, { addresseeId: user.id }] },
      select: { requester: { select: { id: true, username: true } }, addressee: { select: { id: true, username: true } } },
    }),
    user.leagueOptOut ? null : lastWeekRankOf(user.id, today),
  ]);
  const friends = friendships.map((friendship) => (friendship.requester.id === user.id ? friendship.addressee : friendship.requester));
  const days = await friendStreaksFor(user.id, friends.map((friend) => friend.id), today);
  return {
    streak: { current: user.streakCurrent, best: user.streakBest, freezes: user.streakFreezes, lastActivityDate: user.streakLastActivityDate, lastCheckedDate: user.streakLastCheckedDate },
    practisedToday: practisedToday > 0,
    friendStreaks: friends.map((friend) => ({ username: friend.username, days: days[friend.id] ?? 0 })),
    lastWeekRank,
  };
}

/** One pass: only learners with a device, at one of the two hours, who have not had today's retention push. */
async function sendRetentionPushes(now = new Date()): Promise<number> {
  const users = await prisma.user.findMany({
    where: { pushTokens: { some: {} }, OR: [{ notifyStreakRisk: true }, { notifyLeagueResults: true }] },
    select: { id: true, timeZone: true, lastRetentionPushDate: true, streakCurrent: true, streakBest: true, streakFreezes: true, streakLastActivityDate: true, streakLastCheckedDate: true, leagueOptOut: true },
  });
  let sent = 0;
  for (const user of users) {
    const clock = localClock(user.timeZone, now);
    const due = clock.hour === EVENING_HOUR || (clock.weekday === MONDAY && clock.hour === LEAGUE_HOUR);
    if (!due || user.lastRetentionPushDate === clock.date) continue;
    const event = retentionPushFor(await factsOf(user, clock.date), clock);
    if (event && (await notifyUser(user.id, event, now)) === "sent") sent += 1;
  }
  return sent;
}

export function scheduleRetentionPushes(): void {
  setInterval(() => {
    sendRetentionPushes().then(
      (sent) => sent > 0 && logInfo("[PUSH]", "retention-sent", { sent }),
      (error: unknown) => logError("[PUSH]", error, { phase: "retention" }),
    );
  }, TICK_MS).unref();
}
