import { MAX_CODE_ANSWERS_PER_BATCH, type CompletedLessonReport, type SubmittedAttempt } from "@project/api-contract";
import { judgeCodeWrite } from "@project/code-sandbox";
import { checkItemAnswer, type Item } from "@project/content-model";
import { prisma } from "@project/db";
import { lessonAccuracy, type AttemptRecord } from "@project/learning-logic";

export type JudgedItem = { id: string; concept: string; version: number };
/** An attempt as received: the device's own verdict never reaches the server's rules. */
type ReceivedAttempt = Omit<SubmittedAttempt, "correct" | "optionIndex">;
/** The server's verdict, with the device's day of the answer (checked later against the drift rules). */
export type JudgedAttempt = AttemptRecord & { localDate: string };

/** Wall-clock time one request may spend running learner code; the code answers after it are skipped, like those past the cap. */
const CODE_JUDGING_BUDGET_MS = 10_000;

/** The server's verdict on one attempt (SPEC 4.5): the shared checker, or the sandbox for `CODE_WRITE`. */
export async function judgeAttempt(item: Item, attempt: ReceivedAttempt): Promise<JudgedAttempt> {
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
 * dropped, and the device's own `correct` is replaced by the server's verdict. Each `CODE_WRITE`
 * answer runs learner code in an isolate: the device sends at most `MAX_CODE_ANSWERS_PER_BATCH`
 * per request, and any beyond `maximumCodeAnswers`, or after `CODE_JUDGING_BUDGET_MS` of judging, are
 * skipped (not recorded), so a forged batch of endless loops cannot hold the sandbox for minutes. The guest merge raises the cap to its attempt cap.
 */
export async function judgeAttempts(
  attempts: readonly ReceivedAttempt[],
  maximumCodeAnswers = MAX_CODE_ANSWERS_PER_BATCH,
): Promise<{ judged: JudgedAttempt[]; itemsById: Map<string, JudgedItem> }> {
  const rows = await prisma.item.findMany({
    where: { id: { in: [...new Set(attempts.map((attempt) => attempt.itemId))] } },
    select: { id: true, concept: true, version: true, payload: true },
  });
  const payloads = new Map(rows.map((row) => [row.id, row.payload as unknown as Item]));
  const judged: JudgedAttempt[] = [];
  let codeAnswers = 0;
  const startedAt = Date.now();
  for (const attempt of attempts) {
    const item = payloads.get(attempt.itemId);
    if (!item) continue;
    if (attempt.answer.kind === "code" && (++codeAnswers > maximumCodeAnswers || Date.now() - startedAt > CODE_JUDGING_BUDGET_MS)) continue;
    judged.push(await judgeAttempt(item, attempt));
  }
  return { judged, itemsById: new Map(rows.map(({ id, concept, version }) => [id, { id, concept, version }])) };
}

/** What a finished lesson's report is checked against: the server's verdict on each attempt of the play. */
export type LessonAttempt = Pick<AttemptRecord, "lessonId" | "attemptNo" | "correct">;

/**
 * A finished lesson as the server can vouch for it: no "flawless" bonus when the server judged
 * one of the play's attempts wrong, and an accuracy no higher than the play's first attempts show.
 * `judged` holds the play's attempts stored earlier as well as the batch's (`storedLessonPlayAttempts`).
 */
export function judgedLessonReport(lesson: CompletedLessonReport, judged: readonly LessonAttempt[]): CompletedLessonReport {
  const ofLesson = judged.filter((attempt) => attempt.lessonId === lesson.lessonId);
  const firstAttempts = ofLesson.filter((attempt) => attempt.attemptNo === 1);
  const accuracy = firstAttempts.length === 0 ? lesson.accuracy : lessonAccuracy(firstAttempts.filter((attempt) => attempt.correct).length, firstAttempts.length);
  return {
    lessonId: lesson.lessonId,
    flawless: lesson.flawless && ofLesson.every((attempt) => attempt.correct),
    accuracy: Math.min(lesson.accuracy, accuracy),
  };
}
