import {
  MAX_ATTEMPTS_PER_BATCH,
  MAX_CODE_ANSWERS_PER_BATCH,
  MAX_DAILY_CHALLENGES_PER_BATCH,
  MAX_LESSONS_PER_BATCH,
  type CompletedLessonReport,
  type SubmittedAttempt,
} from "@project/api-contract";
import type { DailyChallengeResult } from "@project/learning-logic";

export type ProgressBatch = { attempts: SubmittedAttempt[]; completedLessons: CompletedLessonReport[]; dailyChallenges: DailyChallengeResult[] };

/** Attempts that must travel together: a lesson's (its completion is judged on them) or a day's challenge. */
function groupKey(attempt: SubmittedAttempt): string {
  if (attempt.lessonId !== null) return `lesson:${attempt.lessonId}`;
  if (attempt.context === "DAILY_CHALLENGE") return `challenge:${attempt.localDate}`;
  return `single:${attempt.clientAttemptId}`;
}

const codeAnswers = (attempts: readonly SubmittedAttempt[]) => attempts.filter((attempt) => attempt.answer.kind === "code").length;

/**
 * Splits the queue into requests within the server's caps (SPEC 12.1: a long offline queue still
 * syncs). A lesson's attempts stay in one request with its completion, a challenge with its day's
 * attempts; a completion or challenge whose attempts were sent before goes in the first request.
 */
export function progressBatches(queue: { attempts: SubmittedAttempt[]; lessons: CompletedLessonReport[]; dailyChallenges: DailyChallengeResult[] }): ProgressBatch[] {
  const groups = new Map<string, SubmittedAttempt[]>();
  for (const attempt of queue.attempts) groups.set(groupKey(attempt), [...(groups.get(groupKey(attempt)) ?? []), attempt]);

  const batches: ProgressBatch[] = [{ attempts: [], completedLessons: [], dailyChallenges: [] }];
  const batchOfGroup = new Map<string, ProgressBatch>();
  for (const [key, attempts] of groups) {
    const current = batches[batches.length - 1];
    const fits =
      current.attempts.length + attempts.length <= MAX_ATTEMPTS_PER_BATCH && codeAnswers(current.attempts) + codeAnswers(attempts) <= MAX_CODE_ANSWERS_PER_BATCH;
    const target = fits || current.attempts.length === 0 ? current : { attempts: [], completedLessons: [], dailyChallenges: [] };
    if (target !== current) batches.push(target);
    target.attempts.push(...attempts);
    batchOfGroup.set(key, target);
  }

  /** Its own attempts' request when that has room, else the first request with room, else a new one. */
  const place = <Entry>(entry: Entry, key: string, list: (batch: ProgressBatch) => Entry[], cap: number) => {
    const preferred = batchOfGroup.get(key) ?? batches[0];
    let target = list(preferred).length < cap ? preferred : batches.find((batch) => list(batch).length < cap);
    if (!target) {
      target = { attempts: [], completedLessons: [], dailyChallenges: [] };
      batches.push(target);
    }
    list(target).push(entry);
  };
  for (const lesson of queue.lessons) place(lesson, `lesson:${lesson.lessonId}`, (batch) => batch.completedLessons, MAX_LESSONS_PER_BATCH);
  for (const result of queue.dailyChallenges) place(result, `challenge:${result.date}`, (batch) => batch.dailyChallenges, MAX_DAILY_CHALLENGES_PER_BATCH);
  return batches.filter((batch, index) => index === 0 || batch.attempts.length + batch.completedLessons.length + batch.dailyChallenges.length > 0);
}
