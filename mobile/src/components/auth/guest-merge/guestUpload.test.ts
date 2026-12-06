import { describe, expect, it } from "vitest";
import type { SubmittedAttempt } from "@project/api-contract";
import { guestUpload } from "./guestUpload";

const attempt = (overrides: Partial<SubmittedAttempt>): SubmittedAttempt => ({
  clientAttemptId: "attempt-0001",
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

describe("guestUpload", () => {
  it("sends every attempt, and lessons and challenges only with their own attempts", () => {
    const attempts = [attempt({}), attempt({ clientAttemptId: "attempt-0002", context: "DAILY_CHALLENGE", lessonId: null, localDate: "2026-11-15" })];
    const upload = guestUpload(
      {
        attempts,
        lessons: [
          { lessonId: "unit.lesson-1", flawless: true, accuracy: 100 },
          { lessonId: "unit.lesson-2", flawless: true, accuracy: 100 },
        ],
        dailyChallenges: [
          { date: "2026-11-15", grid: [true] },
          { date: "2026-10-01", grid: [true] },
        ],
      },
      "2026-11-16",
      5,
    );
    expect(upload).toEqual({
      clientLocalDate: "2026-11-16",
      attempts,
      completedLessons: [{ lessonId: "unit.lesson-1", flawless: true, accuracy: 100 }],
      dailyChallenges: [{ date: "2026-11-15", grid: [true] }],
      weeklyGoalDays: 5,
    });
  });
});
