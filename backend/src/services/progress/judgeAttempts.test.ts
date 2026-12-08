import { describe, expect, it } from "vitest";
import type { SubmittedAttempt } from "@project/api-contract";
import type { Item } from "@project/content-model";
import { judgeAttempt } from "./judgeAttempts.js";

const options = [
  { text: "3", correct: true, feedback: "" },
  { text: "6", correct: false, feedback: "" },
];
const predict = { id: "beg.loops.sum.predict-01", format: "PREDICT_OUTPUT", options, solution: { expectedOutput: "3" } } as unknown as Item;
const codeWrite = {
  id: "beg.loops.sum.write-01",
  format: "CODE_WRITE",
  solution: { entry: { kind: "function", name: "double", params: ["n"] }, tests: [{ input: [2], expected: 4 }] },
} as unknown as Item;

const attempt = (itemId: string, answer: SubmittedAttempt["answer"], correct: boolean): SubmittedAttempt => ({
  clientAttemptId: "attempt-0001",
  itemId,
  itemVersion: 1,
  correct,
  attemptNo: 1,
  optionIndex: null,
  usedHint: 0,
  context: "LESSON",
  lessonId: null,
  answeredAt: "2026-12-06T10:00:00.000Z",
  localDate: "2026-12-06",
  answer,
});

describe("the server's verdict on an attempt (SPEC 4.5)", () => {
  it("replaces a forged \"correct\" claim with the checker's verdict", async () => {
    const judged = await judgeAttempt(predict, attempt(predict.id, { kind: "option", optionIndex: 1 }, true));
    expect(judged).toMatchObject({ correct: false, optionIndex: 1 });
    expect(judged).not.toHaveProperty("answer");
  });

  it("credits a right answer even when the device said it was wrong", async () => {
    expect((await judgeAttempt(predict, attempt(predict.id, { kind: "option", optionIndex: 0 }, false))).correct).toBe(true);
  });

  it("runs CODE_WRITE source in the sandbox, and never accepts another kind of answer for it", async () => {
    expect((await judgeAttempt(codeWrite, attempt(codeWrite.id, { kind: "code", source: "return n * 2;" }, false))).correct).toBe(true);
    expect((await judgeAttempt(codeWrite, attempt(codeWrite.id, { kind: "code", source: "return n;" }, true))).correct).toBe(false);
    expect((await judgeAttempt(codeWrite, attempt(codeWrite.id, { kind: "text", value: "" }, true))).correct).toBe(false);
    expect((await judgeAttempt(predict, attempt(predict.id, { kind: "code", source: "return 3;" }, true))).correct).toBe(false);
  });
});
