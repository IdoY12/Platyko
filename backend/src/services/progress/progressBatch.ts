import type { Prisma } from "@prisma/client";
import { DAILY_CHALLENGE_LENGTH, type DailyChallengeResult } from "@project/learning-logic";
import { storedAttemptId } from "./progressStore.js";
import type { JudgedAttempt, LessonAttempt } from "./judgeAttempts.js";

type Transaction = Prisma.TransactionClient;

const byAnswerTime = (left: JudgedAttempt, right: JudgedAttempt) =>
  left.answeredAt < right.answeredAt ? -1 : left.answeredAt > right.answeredAt ? 1 : left.attemptNo - right.attemptNo;

/** Adds XP to a per-day tally, so the league credits each day's XP to that day's week. */
export function addDayXp(tally: Map<string, number>, day: string, xp: number): void {
  if (xp > 0) tally.set(day, (tally.get(day) ?? 0) + xp);
}

/** The batch's attempts the account does not hold yet, each once, in the order they were answered. */
export async function freshAttempts(tx: Transaction, userId: string, judged: readonly JudgedAttempt[]): Promise<JudgedAttempt[]> {
  const submittedIds = judged.map((attempt) => storedAttemptId(userId, attempt.clientAttemptId));
  const alreadyStored = await tx.itemAttempt.findMany({ where: { clientAttemptId: { in: submittedIds } }, select: { clientAttemptId: true } });
  const seen = new Set(alreadyStored.map((row) => row.clientAttemptId));
  return judged
    .filter((attempt) => {
      const id = storedAttemptId(userId, attempt.clientAttemptId);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .sort(byAnswerTime);
}

/**
 * The stored attempts of each finished lesson's current play (SPEC 5.7): those recorded since the
 * lesson was last completed, so a mistake sent in an earlier batch of the same play still counts.
 */
export async function storedLessonPlayAttempts(tx: Transaction, userId: string, lessonIds: readonly string[]): Promise<LessonAttempt[]> {
  if (lessonIds.length === 0) return [];
  const [completions, stored] = await Promise.all([
    tx.lessonCompletion.findMany({ where: { userId, lessonId: { in: [...lessonIds] } }, select: { lessonId: true, lastCompletedAt: true } }),
    tx.itemAttempt.findMany({ where: { userId, lessonId: { in: [...lessonIds] } }, select: { lessonId: true, attemptNo: true, correct: true, createdAt: true } }),
  ]);
  const lastCompleted = new Map(completions.map((row) => [row.lessonId, row.lastCompletedAt]));
  return stored
    .filter((row) => row.createdAt > (lastCompleted.get(row.lessonId ?? "") ?? new Date(0)))
    .map(({ lessonId, attemptNo, correct }) => ({ lessonId, attemptNo, correct }));
}

/**
 * The daily challenges a batch may record (SPEC 5.9): never a date the account already holds, and
 * only with the challenge's own attempts, sent now or in an earlier batch, answered on that day.
 * The device's grid is ignored: it is rebuilt from the server's verdicts on those attempts.
 */
export async function verifiedDailyChallenges(
  tx: Transaction,
  userId: string,
  dates: readonly string[],
  fresh: readonly JudgedAttempt[],
  dayOf: (attempt: JudgedAttempt) => string,
): Promise<DailyChallengeResult[]> {
  const wanted = [...new Set(dates)];
  if (wanted.length === 0) return [];
  const [recorded, storedAttempts] = await Promise.all([
    tx.dailyChallengeResult.findMany({ where: { userId, date: { in: wanted } }, select: { date: true } }),
    tx.itemAttempt.findMany({
      where: { userId, context: "DAILY_CHALLENGE", attemptNo: 1, localDate: { in: wanted } },
      orderBy: { createdAt: "asc" },
      select: { localDate: true, correct: true },
    }),
  ]);
  const recordedDates = new Set(recorded.map((row) => row.date));
  return wanted
    .filter((date) => !recordedDates.has(date))
    .map((date) => ({
      date,
      grid: [
        ...storedAttempts.filter((row) => row.localDate === date).map((row) => row.correct),
        ...fresh.filter((attempt) => attempt.context === "DAILY_CHALLENGE" && attempt.attemptNo === 1 && dayOf(attempt) === date).map((attempt) => attempt.correct),
      ].slice(0, DAILY_CHALLENGE_LENGTH),
    }))
    .filter((result) => result.grid.length > 0);
}
