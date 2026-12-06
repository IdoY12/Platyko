import { describe, expect, it } from "vitest";
import { MAX_ATTEMPTS_PER_BATCH, MAX_CODE_ANSWERS_PER_BATCH, type SubmittedAttempt } from "@project/api-contract";
import { progressBatches } from "./learning-sync-batches";

let counter = 0;
const attempt = (overrides: Partial<SubmittedAttempt> = {}): SubmittedAttempt => ({
  clientAttemptId: `attempt-${(counter += 1)}`,
  itemId: "item-a",
  itemVersion: 1,
  correct: true,
  attemptNo: 1,
  optionIndex: 0,
  usedHint: 0,
  context: "LESSON",
  lessonId: "unit.lesson-1",
  answeredAt: "2026-11-14T10:00:00Z",
  localDate: "2026-11-14",
  answer: { kind: "option", optionIndex: 0 },
  ...overrides,
});

const lessonOf = (lessonId: string, size: number) => Array.from({ length: size }, () => attempt({ lessonId }));

describe("progressBatches", () => {
  it("sends a small queue as one batch", () => {
    const attempts = lessonOf("unit.lesson-1", 3);
    const batches = progressBatches({ attempts, lessons: [{ lessonId: "unit.lesson-1", flawless: true, accuracy: 100 }], dailyChallenges: [] });
    expect(batches).toHaveLength(1);
    expect(batches[0]).toMatchObject({ attempts, completedLessons: [{ lessonId: "unit.lesson-1" }] });
  });

  it("splits a long queue within the server's caps, keeping each lesson whole and with its completion", () => {
    const lessons = Array.from({ length: 30 }, (_, index) => `unit.lesson-${index}`);
    const attempts = lessons.flatMap((lessonId) => lessonOf(lessonId, 15));
    const batches = progressBatches({ attempts, lessons: lessons.map((lessonId) => ({ lessonId, flawless: false, accuracy: 50 })), dailyChallenges: [] });
    expect(batches.length).toBeGreaterThan(1);
    expect(batches.every((batch) => batch.attempts.length <= MAX_ATTEMPTS_PER_BATCH)).toBe(true);
    expect(batches.flatMap((batch) => batch.attempts)).toEqual(attempts);
    for (const batch of batches) {
      for (const completed of batch.completedLessons) expect(batch.attempts.some((sent) => sent.lessonId === completed.lessonId)).toBe(true);
      const lessonIds = new Set(batch.attempts.map((sent) => sent.lessonId));
      for (const lessonId of lessonIds) expect(batches.filter((other) => other.attempts.some((sent) => sent.lessonId === lessonId))).toHaveLength(1);
    }
  });

  it("keeps the code answers of a batch within the sandbox cap", () => {
    const attempts = Array.from({ length: MAX_CODE_ANSWERS_PER_BATCH + 5 }, () => attempt({ lessonId: null, context: "REVIEW", answer: { kind: "code", source: "return 1;" } }));
    const batches = progressBatches({ attempts, lessons: [], dailyChallenges: [] });
    expect(batches).toHaveLength(2);
    expect(batches.every((batch) => batch.attempts.filter((sent) => sent.answer.kind === "code").length <= MAX_CODE_ANSWERS_PER_BATCH)).toBe(true);
  });

  it("sends a daily challenge with its own attempts, and one whose attempts were sent before in the first batch", () => {
    const review = Array.from({ length: MAX_ATTEMPTS_PER_BATCH }, () => attempt({ lessonId: null, context: "REVIEW" }));
    const challenge = Array.from({ length: 5 }, () => attempt({ lessonId: null, context: "DAILY_CHALLENGE", localDate: "2026-11-15" }));
    const batches = progressBatches({
      attempts: [...review, ...challenge],
      lessons: [],
      dailyChallenges: [
        { date: "2026-11-15", grid: [true, true, true, true, true] },
        { date: "2026-11-14", grid: [true] },
      ],
    });
    expect(batches).toHaveLength(2);
    expect(batches[0].dailyChallenges.map((result) => result.date)).toEqual(["2026-11-14"]);
    expect(batches[1].dailyChallenges.map((result) => result.date)).toEqual(["2026-11-15"]);
    expect(batches[1].attempts).toEqual(challenge);
  });

  it("sends finished lessons and challenges without attempts when nothing else is queued", () => {
    const batches = progressBatches({ attempts: [], lessons: [{ lessonId: "unit.lesson-1", flawless: true, accuracy: 100 }], dailyChallenges: [] });
    expect(batches).toEqual([{ attempts: [], completedLessons: [{ lessonId: "unit.lesson-1", flawless: true, accuracy: 100 }], dailyChallenges: [] }]);
  });
});
