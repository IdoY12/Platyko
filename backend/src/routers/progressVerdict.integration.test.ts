import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@project/db";
import { XP_REWARDS } from "@project/xp-constants";
import { app } from "../app.js";
import { signAccessToken } from "../utils/sessionJwtTokens.js";

/**
 * SPEC 4.5: the server judges every lesson answer itself. A forged "correct" claim earns no XP,
 * no mastery and no streak, on `/progress/attempts` and on the guest merge. Runs against a real,
 * seeded database when INTEGRATION_DATABASE=1.
 */
const RUN = process.env.INTEGRATION_DATABASE === "1";
const PREFIX = `pv${Date.now().toString(36)}`;
const TODAY = new Date().toISOString().slice(0, 10);

let server: Server;
let base = "";
let item = { id: "", version: 1, lessonId: "", right: 0, wrong: 1 };
let userCount = 0;

async function newLearner(): Promise<{ id: string; token: string }> {
  userCount += 1;
  // Just signed in: the guest merge is open (SPEC 3.2).
  const user = await prisma.user.create({ data: { username: `${PREFIX}${userCount}`, email: `${PREFIX}${userCount}@example.test`, lastSignInAt: new Date() }, select: { id: true, tokenVersion: true } });
  return { id: user.id, token: signAccessToken({ userId: user.id, tokenVersion: user.tokenVersion }) };
}

async function post(token: string, path: string, body: unknown): Promise<Record<string, unknown>> {
  const response = await fetch(`${base}/api/progress${path}`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  expect(response.status).toBe(200);
  return (await response.json()) as Record<string, unknown>;
}

/** An attempt that claims to be right whatever the chosen option was. */
const claimedRight = (optionIndex: number) => ({
  clientAttemptId: `${PREFIX}-${Math.random().toString(36).slice(2, 10)}`,
  itemId: item.id,
  itemVersion: item.version,
  correct: true,
  attemptNo: 1,
  optionIndex: item.right,
  usedHint: 0,
  context: "LESSON",
  lessonId: item.lessonId,
  answeredAt: new Date().toISOString(),
  localDate: TODAY,
  answer: { kind: "option", optionIndex },
});

const batch = (attempts: unknown[], completedLessons: unknown[] = []) => ({ clientLocalDate: TODAY, attempts, completedLessons, dailyChallenges: [] });
const progressOf = (response: Record<string, unknown>) => response.progress as { xpTotal: number; streak: { current: number }; concepts: { score: number }[] };

describe.skipIf(!RUN)("the server's verdict on lesson answers", () => {
  beforeAll(async () => {
    server = app.listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const row = await prisma.item.findFirstOrThrow({ where: { format: "CONCEPT_MCQ", lessonId: { not: null } }, orderBy: { id: "asc" }, select: { id: true, version: true, lessonId: true, payload: true } });
    const right = (row.payload as { options: { correct: boolean }[] }).options.findIndex((option) => option.correct);
    item = { id: row.id, version: row.version, lessonId: row.lessonId ?? "", right, wrong: right === 0 ? 1 : 0 };
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
    server.close();
  });

  it("a forged \"correct\" on a wrong answer earns nothing and is stored as wrong", async () => {
    const learner = await newLearner();
    const forged = claimedRight(item.wrong);
    const response = await post(learner.token, "/attempts", batch([forged]));
    expect(response.xpEarned).toBe(0);
    expect(progressOf(response).xpTotal).toBe(0);
    expect(progressOf(response).streak.current).toBe(0);
    expect(progressOf(response).concepts.every((concept) => concept.score === 0)).toBe(true);
    const stored = await prisma.itemAttempt.findFirstOrThrow({ where: { userId: learner.id }, select: { correct: true, optionIndex: true } });
    expect(stored).toEqual({ correct: false, optionIndex: item.wrong });
  });

  it("a right answer pays even when the device claimed nothing about it", async () => {
    const learner = await newLearner();
    const response = await post(learner.token, "/attempts", batch([{ ...claimedRight(item.right), correct: false }]));
    expect(response.xpEarned).toBe(XP_REWARDS.itemCorrectFirstAttempt);
    expect(progressOf(response).streak.current).toBe(1);
  });

  it("a lesson with a forged answer gets no \"no mistakes\" bonus", async () => {
    const learner = await newLearner();
    const response = await post(learner.token, "/attempts", batch([claimedRight(item.wrong)], [{ lessonId: item.lessonId, flawless: true, accuracy: 100 }]));
    expect(response.xpEarned).toBe(XP_REWARDS.lessonCompleted);
  });

  it("a mistake sent in an earlier batch of the same lesson cancels the \"no mistakes\" bonus", async () => {
    const learner = await newLearner();
    await post(learner.token, "/attempts", batch([claimedRight(item.wrong)]));
    const finished = await post(learner.token, "/attempts", batch([{ ...claimedRight(item.right), attemptNo: 2 }], [{ lessonId: item.lessonId, flawless: true, accuracy: 100 }]));
    expect(finished.xpEarned).toBe(XP_REWARDS.itemCorrectSecondAttempt + XP_REWARDS.lessonCompleted);
  });

  it("a mistake from an earlier, finished play of the lesson does not cancel a later bonus", async () => {
    const learner = await newLearner();
    await post(learner.token, "/attempts", batch([claimedRight(item.wrong)], [{ lessonId: item.lessonId, flawless: false, accuracy: 0 }]));
    const replay = await post(learner.token, "/attempts", batch([claimedRight(item.right)], [{ lessonId: item.lessonId, flawless: true, accuracy: 100 }]));
    expect(replay.xpEarned).toBe(XP_REWARDS.itemCorrectFirstAttempt + XP_REWARDS.lessonWithoutMistakes);
  });

  it("the guest merge judges every answer too", async () => {
    const learner = await newLearner();
    const response = await post(learner.token, "/guest-merge", batch([claimedRight(item.wrong)]));
    expect(response.xpEarned).toBe(0);
    expect(progressOf(response).xpTotal).toBe(0);
  });
});
