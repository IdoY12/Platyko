import type { CompletedLessonReport, SubmittedAttempt } from "@project/api-contract";
import { judgeCodeWrite } from "@project/code-sandbox";
import { checkItemAnswer, type Item } from "@project/content-model";
import { prisma } from "@project/db";
import { lessonAccuracy, type AttemptRecord } from "@project/learning-logic";

/**
 * Each `CODE_WRITE` answer runs learner code in an isolate. An honest device makes at most one per
 * `/content/items/:id/judge` call (20 a minute), so a request never needs more; any beyond are
 * skipped (not recorded), which keeps a forged batch from turning into thousands of sandbox runs.
 */
const MAX_CODE_ANSWERS_JUDGED_PER_REQUEST = 50;

export type JudgedItem = { id: string; concept: string; version: number };
/** An attempt as received: the device's own verdict never reaches the server's rules. */
type ReceivedAttempt = Omit<SubmittedAttempt, "correct" | "optionIndex">;

/** The server's verdict on one attempt (SPEC 5.7): the shared checker, or the sandbox for `CODE_WRITE`. */
export async function judgeAttempt(item: Item, attempt: ReceivedAttempt): Promise<AttemptRecord> {
  const { answer, ...record } = attempt;
  if (answer.kind !== "code") {
    const verdict = checkItemAnswer(item, answer);
    return { ...record, correct: verdict.correct, optionIndex: verdict.optionIndex };
  }
  const { entry, tests } = item.solution;
  const passed = item.format === "CODE_WRITE" && entry !== undefined && tests !== undefined && (await judgeCodeWrite(entry, answer.source, tests)).passed;
  return { ...record, correct: passed, optionIndex: null };
}

/**
 * Judges a batch before it touches progress: attempts for items the bank does not hold are
 * dropped, and the device's own `correct` is replaced by the server's verdict.
 */
export async function judgeAttempts(attempts: readonly ReceivedAttempt[]): Promise<{ judged: AttemptRecord[]; itemsById: Map<string, JudgedItem> }> {
  const rows = await prisma.item.findMany({
    where: { id: { in: [...new Set(attempts.map((attempt) => attempt.itemId))] } },
    select: { id: true, concept: true, version: true, payload: true },
  });
  const payloads = new Map(rows.map((row) => [row.id, row.payload as unknown as Item]));
  const judged: AttemptRecord[] = [];
  let codeAnswers = 0;
  for (const attempt of attempts) {
    const item = payloads.get(attempt.itemId);
    if (!item) continue;
    if (attempt.answer.kind === "code" && ++codeAnswers > MAX_CODE_ANSWERS_JUDGED_PER_REQUEST) continue;
    judged.push(await judgeAttempt(item, attempt));
  }
  return { judged, itemsById: new Map(rows.map(({ id, concept, version }) => [id, { id, concept, version }])) };
}

/**
 * A finished lesson as the server can vouch for it: no "flawless" bonus when the server judged
 * one of its attempts wrong, and an accuracy no higher than its first attempts in the batch show.
 */
export function judgedLessonReport(lesson: CompletedLessonReport, judged: readonly AttemptRecord[]): CompletedLessonReport {
  const ofLesson = judged.filter((attempt) => attempt.lessonId === lesson.lessonId);
  const firstAttempts = ofLesson.filter((attempt) => attempt.attemptNo === 1);
  const accuracy = firstAttempts.length === 0 ? lesson.accuracy : lessonAccuracy(firstAttempts.filter((attempt) => attempt.correct).length, firstAttempts.length);
  return {
    lessonId: lesson.lessonId,
    flawless: lesson.flawless && ofLesson.every((attempt) => attempt.correct),
    accuracy: Math.min(lesson.accuracy, accuracy),
  };
}
