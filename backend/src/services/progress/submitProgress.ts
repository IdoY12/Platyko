import { creditLeagueXp, prisma, runSerializableWithRetry } from "@project/db";
import type { ProgressResponse, SubmitProgressResponse } from "@project/api-contract";
import { applyAttempt, applyDailyChallenge, applyLessonCompletion, levelOf, type ProgressSnapshot } from "@project/learning-logic";
import { isWithinDateDrift, streakOnAppOpen, trustedAttemptDate, trustedCalendarDate } from "@project/streak-logic";
import { knownLessonIds } from "../content/contentCatalog.js";
import { withPassedJumpTests } from "./jumpTestPass.js";
import { judgeAttempts, judgedLessonReport, type JudgedAttempt } from "./judgeAttempts.js";
import { addDayXp, freshAttempts, storedLessonPlayAttempts, verifiedDailyChallenges } from "./progressBatch.js";
import { recordAchievements } from "./recordAchievements.js";
import { answeredVersion, loadProgress, saveProgress, type RecordedAttempt, type StoredProgress } from "./progressStore.js";
import type { SubmitProgressBody } from "../../validators/progressValidators.js";

const toResponse = (stored: StoredProgress, snapshot: ProgressSnapshot): ProgressResponse => ({
  progress: snapshot,
  level: levelOf(snapshot),
  resume: stored.resume,
  goals: stored.goals,
});

/**
 * Applies a batch of attempts and finished lessons to a user's progress with the shared rules,
 * in one serialisable transaction. Every answer is judged again here first (the device's verdict
 * is ignored); attempts already stored, or for items the bank does not hold, are skipped; the XP
 * is always computed here and never taken from the client. Each attempt counts on its own device
 * day within the drift rules (`trustedAttemptDate`), and keeps the item version it answered.
 */
export async function submitProgress(userId: string, request: SubmitProgressBody): Promise<SubmitProgressResponse | null> {
  const lessonIds = await knownLessonIds();
  const { judged, itemsById } = await judgeAttempts(request.attempts);
  return runSerializableWithRetry(prisma, async (tx) => {
    const stored = await loadProgress(tx, userId);
    if (!stored) return null;
    const today = trustedCalendarDate(request.clientLocalDate, stored.snapshot.streak.lastActivityDate);
    const fresh = await freshAttempts(tx, userId, judged);
    const dayOf = (attempt: JudgedAttempt) => trustedAttemptDate(attempt.localDate, attempt.answeredAt, today);

    let snapshot = stored.snapshot;
    const xpByDay = new Map<string, number>();
    const recorded: RecordedAttempt[] = [];
    for (const attempt of fresh) {
      const item = itemsById.get(attempt.itemId)!;
      const versioned = { ...attempt, itemVersion: answeredVersion(attempt.itemVersion, item.version) };
      const day = dayOf(attempt);
      const applied = applyAttempt(snapshot, versioned, item.concept, day);
      snapshot = applied.snapshot;
      addDayXp(xpByDay, day, applied.xpEarned);
      recorded.push({ attempt: versioned, xpAwarded: applied.xpEarned, localDate: day });
    }
    // A finished lesson always arrives with new attempts from it; one that does not is a re-sent batch.
    const lastDayOfLesson = new Map(fresh.map((attempt) => [attempt.lessonId, dayOf(attempt)]));
    const reported = request.completedLessons.filter((completed) => lessonIds.has(completed.lessonId) && lastDayOfLesson.has(completed.lessonId));
    const playAttempts = [...(await storedLessonPlayAttempts(tx, userId, reported.map((completed) => completed.lessonId))), ...fresh];
    const finishedLessons = reported.map((completed) => judgedLessonReport(completed, playAttempts));
    for (const lesson of finishedLessons) {
      const day = lastDayOfLesson.get(lesson.lessonId) ?? today;
      const applied = applyLessonCompletion(snapshot, lesson, day);
      snapshot = applied.snapshot;
      addDayXp(xpByDay, day, applied.xpEarned);
    }

    // A challenge counts only for a date within a day of the server's (never a past or future day), once.
    const challengeDates = request.dailyChallenges.map((result) => result.date).filter((date) => isWithinDateDrift(date));
    for (const challenge of await verifiedDailyChallenges(tx, userId, challengeDates, fresh, dayOf)) {
      const applied = applyDailyChallenge(snapshot, challenge, challenge.date);
      snapshot = applied.snapshot;
      addDayXp(xpByDay, challenge.date, applied.xpEarned);
    }
    snapshot = await withPassedJumpTests(tx, userId, snapshot, fresh);
    await saveProgress(tx, userId, stored.snapshot, snapshot, recorded);
    await recordAchievements(tx, userId, snapshot);
    for (const [day, xp] of xpByDay) await creditLeagueXp(tx, userId, xp, day);
    const finishedResume = stored.resume !== null && finishedLessons.some((lesson) => lesson.lessonId === stored.resume?.lessonId);
    if (finishedResume) await tx.lessonResume.delete({ where: { userId } });
    const xpEarned = [...xpByDay.values()].reduce((sum, xp) => sum + xp, 0);
    return { ...toResponse({ ...stored, resume: finishedResume ? null : stored.resume }, snapshot), xpEarned };
  });
}

/** Reads a user's progress; opening the app also settles the streak for the days since the last visit. */
export async function readProgress(userId: string, clientLocalDate: string | undefined): Promise<ProgressResponse | null> {
  return runSerializableWithRetry(prisma, async (tx) => {
    const stored = await loadProgress(tx, userId);
    if (!stored) return null;
    if (!clientLocalDate) return toResponse(stored, stored.snapshot);
    const today = trustedCalendarDate(clientLocalDate, stored.snapshot.streak.lastActivityDate);
    const snapshot = { ...stored.snapshot, streak: streakOnAppOpen(stored.snapshot.streak, today) };
    await saveProgress(tx, userId, stored.snapshot, snapshot, []);
    return toResponse(stored, snapshot);
  });
}
