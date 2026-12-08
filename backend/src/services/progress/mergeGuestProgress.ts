import type { Prisma } from "@prisma/client";
import { prisma, runSerializableWithRetry } from "@project/db";
import { GUEST_MERGE_WINDOW_MINUTES, MAX_GUEST_ATTEMPTS, type SubmitProgressResponse } from "@project/api-contract";
import { applyAttempt, applyDailyChallenge, applyLessonCompletion, EMPTY_PROGRESS, levelOf, type ProgressSnapshot } from "@project/learning-logic";
import { calendarDaysBetweenEarlierAndLater, isWithinOneDay, OFFLINE_ATTEMPT_DAYS, trustedCalendarDate, type StreakState } from "@project/streak-logic";
import { knownLessonIds } from "../content/contentMap.js";
import { withPassedJumpTests } from "./jumpTestPass.js";
import { judgeAttempts, judgedLessonReport, type JudgedAttempt } from "./judgeAttempts.js";
import { freshAttempts, storedLessonPlayAttempts, verifiedDailyChallenges } from "./progressBatch.js";
import { recordAchievements } from "./recordAchievements.js";
import { answeredVersion, loadProgress, saveProgress, type RecordedAttempt } from "./progressStore.js";
import type { GuestProgressBody } from "../../validators/progressValidators.js";

/** A guest's attempt keeps its device day when that matches the answer time within a day, else the answer's UTC day; never a future one. */
function guestAttemptDate(attempt: JudgedAttempt, today: string): string {
  const answeredDay = attempt.answeredAt.slice(0, 10);
  const day = isWithinOneDay(answeredDay, attempt.localDate) ? attempt.localDate : answeredDay;
  return day > today ? today : day;
}

/** The streak still alive today: one whose last activity is today or yesterday. */
function isLive(streak: StreakState, today: string): boolean {
  return streak.lastActivityDate !== null && calendarDaysBetweenEarlierAndLater(streak.lastActivityDate, today) <= 1;
}

/**
 * The higher of the two live streaks, and the higher best (SPEC 3.2). The server cannot check a
 * guest's past days, so a guest streak counts for at most the offline window
 * (`OFFLINE_ATTEMPT_DAYS`), the same bound an account's offline attempts have.
 */
function mergedStreak(account: StreakState, guest: StreakState, today: string): StreakState {
  const verifiable = { ...guest, current: Math.min(guest.current, OFFLINE_ATTEMPT_DAYS), best: Math.min(guest.best, OFFLINE_ATTEMPT_DAYS) };
  const accountCurrent = isLive(account, today) ? account.current : 0;
  const guestCurrent = isLive(verifiable, today) ? verifiable.current : 0;
  const winner = guestCurrent > accountCurrent ? verifiable : account;
  return { ...winner, best: Math.max(account.best, verifiable.best), freezes: Math.max(account.freezes, verifiable.freezes) };
}

/** An account whose one guest merge is still open: never used, and signed in within `GUEST_MERGE_WINDOW_MINUTES`. */
const openGuestMerge = (userId: string): Prisma.UserWhereInput => ({
  id: userId,
  guestMergedAt: null,
  lastSignInAt: { gte: new Date(Date.now() - GUEST_MERGE_WINDOW_MINUTES * 60_000) },
});

/**
 * Claims the account's one guest merge (SPEC 3.2), so a backdated history cannot be uploaded again
 * and again. The same test runs before any code is judged: a closed account costs the sandbox nothing.
 */
async function claimGuestMerge(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
  const claimed = await tx.user.updateMany({ where: openGuestMerge(userId), data: { guestMergedAt: new Date() } });
  return claimed.count === 1;
}

/**
 * Brings a guest's device history into the account they signed in to, by any method (SPEC 3.2,
 * 20.4). Only attempts arrive, never an XP number: the server judges every answer again and
 * recomputes XP with the shared rules, so an item already done on the account pays nothing again.
 * Finished lessons and daily challenges count only with their own attempts. Completed items are
 * the union of both, and the streak is the higher of the two live ones. The device's weekly goal
 * comes along. "closed" when the account's merge was used or its window has passed.
 */
export async function mergeGuestProgress(userId: string, upload: GuestProgressBody): Promise<SubmitProgressResponse | "closed" | null> {
  if (!(await prisma.user.count({ where: openGuestMerge(userId) }))) return "closed";
  const lessonIds = await knownLessonIds();
  const { judged, itemsById } = await judgeAttempts(upload.attempts, MAX_GUEST_ATTEMPTS);
  return runSerializableWithRetry(prisma, async (tx) => {
    const stored = await loadProgress(tx, userId);
    if (!stored) return null;
    if (!(await claimGuestMerge(tx, userId))) return "closed";
    const today = trustedCalendarDate(upload.clientLocalDate, null);
    const fresh = await freshAttempts(tx, userId, judged);
    const dayOf = (attempt: JudgedAttempt) => guestAttemptDate(attempt, today);
    const lastDayOfLesson = new Map(fresh.map((attempt) => [attempt.lessonId, dayOf(attempt)]));

    let account = stored.snapshot;
    let guest: ProgressSnapshot = EMPTY_PROGRESS;
    const recorded: RecordedAttempt[] = [];
    for (const attempt of fresh) {
      const item = itemsById.get(attempt.itemId)!;
      const versioned = { ...attempt, itemVersion: answeredVersion(attempt.itemVersion, item.version) };
      const day = dayOf(attempt);
      const applied = applyAttempt(account, versioned, item.concept, day);
      account = applied.snapshot;
      guest = applyAttempt(guest, versioned, item.concept, day).snapshot;
      recorded.push({ attempt: versioned, xpAwarded: applied.xpEarned, localDate: day });
    }
    const reported = upload.completedLessons.filter((report) => lessonIds.has(report.lessonId) && lastDayOfLesson.has(report.lessonId));
    const playAttempts = [...(await storedLessonPlayAttempts(tx, userId, reported.map((report) => report.lessonId))), ...fresh];
    for (const completed of reported) {
      const lesson = judgedLessonReport(completed, playAttempts);
      const day = lastDayOfLesson.get(lesson.lessonId) ?? today;
      account = applyLessonCompletion(account, lesson, day).snapshot;
      guest = applyLessonCompletion(guest, lesson, day).snapshot;
    }
    const challengeDates = upload.dailyChallenges.map((result) => result.date).filter((date) => date <= today);
    for (const challenge of await verifiedDailyChallenges(tx, userId, challengeDates, fresh, dayOf)) {
      account = applyDailyChallenge(account, challenge, challenge.date).snapshot;
      guest = applyDailyChallenge(guest, challenge, challenge.date).snapshot;
    }
    account = { ...account, streak: mergedStreak(stored.snapshot.streak, guest.streak, today) };
    account = await withPassedJumpTests(tx, userId, account, fresh);

    await saveProgress(tx, userId, stored.snapshot, account, recorded);
    await recordAchievements(tx, userId, account);
    // The goal chosen on the device is the learner's latest choice (SPEC 4.5).
    const { weeklyGoalDays } = upload;
    if (weeklyGoalDays !== undefined) await tx.user.update({ where: { id: userId }, data: { weeklyGoalDays } });
    const goals = weeklyGoalDays === undefined ? stored.goals : { ...stored.goals, weeklyGoalDays };
    // Merged XP never counts toward the weekly league (SPEC 3.2).
    return { progress: account, level: levelOf(account), resume: stored.resume, goals, xpEarned: account.xpTotal - stored.snapshot.xpTotal };
  });
}
