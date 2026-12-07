import { describe, expect, it } from "vitest";
import { EMPTY_PROGRESS } from "@project/learning-logic";
import type { ProgressResponse, SubmittedAttempt } from "@project/api-contract";
import reducer, { hydrateLearning, applyServerProgress, recordAttempt, recordLessonCompletion, saveResume, setContentMap, cacheLesson, setWeeklyGoal, startAccountSession } from "./learning-slice";

const attempt = (clientAttemptId: string, itemId = "item-a"): SubmittedAttempt => ({
  clientAttemptId,
  itemId,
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
});

const serverAnswer = (xpTotal: number): ProgressResponse => ({
  progress: { ...EMPTY_PROGRESS, xpTotal, paidItemIds: ["item-a"] },
  level: 1,
  resume: null,
  goals: { weeklyGoalDays: 3, dailyGoalLessons: 2 },
});

describe("learning slice", () => {
  it("applies an attempt at once and queues it; a guest also keeps it for the sign-up upload", () => {
    const state = reducer(undefined, recordAttempt({ attempt: attempt("a-1"), concept: "loops", today: "2026-11-14", isGuest: true }));
    expect(state.progress.xpTotal).toBe(10);
    expect(state.pendingAttempts).toHaveLength(1);
    expect(state.guestHistory.attempts).toHaveLength(1);
    const registered = reducer(undefined, recordAttempt({ attempt: attempt("a-1"), concept: "loops", today: "2026-11-14", isGuest: false }));
    expect(registered.guestHistory.attempts).toHaveLength(0);
  });

  it("takes the server's progress and replays what was answered while the request was in flight", () => {
    let state = reducer(undefined, recordAttempt({ attempt: attempt("a-1"), concept: "loops", today: "2026-11-14", isGuest: false }));
    state = reducer(state, recordAttempt({ attempt: attempt("a-2", "item-b"), concept: "loops", today: "2026-11-14", isGuest: false }));
    state = reducer(state, applyServerProgress({ response: serverAnswer(10), sentAttemptIds: ["a-1"], sentLessonIds: [], sentChallengeDates: [] }));
    expect(state.pendingAttempts.map((pending) => pending.attempt.clientAttemptId)).toEqual(["a-2"]);
    expect(state.progress.xpTotal).toBe(20);
    expect(state.goals).toEqual({ weeklyGoalDays: 3, dailyGoalLessons: 2 });
  });

  it("clears the resume point when its lesson is finished", () => {
    let state = reducer(undefined, { type: "learning/saveResume", payload: { lessonId: "unit.lesson-1", session: { lessonId: "unit.lesson-1", slots: [], position: 0, items: {} } } });
    state = reducer(state, recordLessonCompletion({ lesson: { lessonId: "unit.lesson-1", flawless: true, accuracy: 100 }, today: "2026-11-14", isGuest: true }));
    expect(state.resume).toBeNull();
    expect(state.progress.xpTotal).toBe(30);
  });

  it("drops cached lessons when the bank or the language changes", () => {
    let state = reducer(undefined, setContentMap({ bankHash: "one", language: "en", units: [], explainMistakeAvailable: false }));
    state = reducer(state, cacheLesson({ lessonId: "unit.lesson-1", unit: "unit", conceptCard: null, conceptCardTrace: null, items: [] }));
    expect(Object.keys(state.lessons)).toEqual(["unit.lesson-1"]);
    expect(Object.keys(reducer(state, setContentMap({ bankHash: "one", language: "en", units: [], explainMistakeAvailable: false })).lessons)).toEqual(["unit.lesson-1"]);
    expect(reducer(state, setContentMap({ bankHash: "two", language: "en", units: [], explainMistakeAvailable: false })).lessons).toEqual({});
    expect(reducer(state, setContentMap({ bankHash: "one", language: "he", units: [], explainMistakeAvailable: false })).lessons).toEqual({});
  });

  it("keeps the weekly goal chosen as a guest until the account's own arrives from the server", () => {
    let state = reducer(undefined, setWeeklyGoal(7));
    expect(state.goals.weeklyGoalDays).toBe(7);
    state = reducer(state, startAccountSession());
    expect(state.goals.weeklyGoalDays).toBe(7);
    state = reducer(state, applyServerProgress({ response: serverAnswer(0), sentAttemptIds: [], sentLessonIds: [], sentChallengeDates: [] }));
    expect(state.goals.weeklyGoalDays).toBe(3);
  });

  it("drops queued attempts saved before answers were sent, which the server could never judge", () => {
    const { answer: _answer, ...withoutAnswer } = attempt("old-1");
    const pending = [{ attempt: withoutAnswer as SubmittedAttempt, concept: "loops", today: "2026-11-14" }, { attempt: attempt("new-1"), concept: "loops", today: "2026-11-14" }];
    const state = reducer(undefined, hydrateLearning({ pendingAttempts: pending, guestHistory: { attempts: [withoutAnswer as SubmittedAttempt, attempt("new-2")], lessons: [], dailyChallenges: [], weeklyGoalDays: null } }));
    expect(state.pendingAttempts.map((queued) => queued.attempt.clientAttemptId)).toEqual(["new-1"]);
    expect(state.guestHistory.attempts.map((kept) => kept.clientAttemptId)).toEqual(["new-2"]);
  });

  it("stamps each queued attempt with the day it was answered on, and fills it in for an older device's queue", () => {
    const { localDate: _ignored, ...withoutDay } = attempt("a-1");
    const state = reducer(undefined, recordAttempt({ attempt: withoutDay, concept: "loops", today: "2026-11-15", isGuest: false }));
    expect(state.pendingAttempts[0].attempt.localDate).toBe("2026-11-15");
    const hydrated = reducer(undefined, hydrateLearning({ pendingAttempts: [{ attempt: withoutDay as typeof state.pendingAttempts[0]["attempt"], concept: "loops", today: "2026-11-13" }] }));
    expect(hydrated.pendingAttempts[0].attempt.localDate).toBe("2026-11-13");
  });

  it("drops a place the server no longer holds, unless this device has unsent work in that lesson", () => {
    const resume = { lessonId: "unit.lesson-1", session: { lessonId: "unit.lesson-1", slots: [], position: 0, items: {} } };
    let state = reducer(undefined, saveResume(resume));
    state = reducer(state, applyServerProgress({ response: serverAnswer(0), sentAttemptIds: [], sentLessonIds: [], sentChallengeDates: [] }));
    expect(state.resume).toBeNull();
    state = reducer(reducer(undefined, saveResume(resume)), recordAttempt({ attempt: attempt("a-1"), concept: "loops", today: "2026-11-14", isGuest: false }));
    state = reducer(state, applyServerProgress({ response: serverAnswer(10), sentAttemptIds: ["a-1"], sentLessonIds: [], sentChallengeDates: [] }));
    expect(state.resume).toEqual(resume);
  });
});
