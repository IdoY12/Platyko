import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@project/db";
import { XP_REWARDS } from "@project/xp-constants";
import { app } from "../app.js";
import { signAccessToken } from "../utils/sessionJwtTokens.js";

/**
 * What a batch may claim (SPEC 4.2, 5.9, 12.1): a daily challenge only for the current date and
 * with its own attempts, an offline attempt on its own day within the drift bounds, the item
 * version answered, and one guest merge per account shortly after signing in. Runs against a
 * real, seeded database when INTEGRATION_DATABASE=1.
 */
const RUN = process.env.INTEGRATION_DATABASE === "1";
const PREFIX = `pi${Date.now().toString(36)}`;
const DAY_MS = 86_400_000;
const dayOffset = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);
const TODAY = dayOffset(0);

let server: Server;
let base = "";
let item = { id: "", version: 1, right: 0 };
let userCount = 0;

async function newLearner(lastSignInAt: Date | null = new Date()): Promise<{ id: string; token: string }> {
  userCount += 1;
  const user = await prisma.user.create({ data: { username: `${PREFIX}${userCount}`, email: `${PREFIX}${userCount}@example.test`, lastSignInAt }, select: { id: true, tokenVersion: true } });
  return { id: user.id, token: signAccessToken({ userId: user.id, tokenVersion: user.tokenVersion }) };
}

async function post(token: string, path: string, body: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await fetch(`${base}/api/progress${path}`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

/** A right answer given `daysAgo` days ago on the device. */
const rightAnswer = (daysAgo: number, overrides: Record<string, unknown> = {}) => ({
  clientAttemptId: `${PREFIX}-${Math.random().toString(36).slice(2, 10)}`,
  itemId: item.id,
  itemVersion: item.version,
  correct: true,
  attemptNo: 1,
  optionIndex: item.right,
  usedHint: 0,
  context: "REVIEW",
  lessonId: null,
  answeredAt: new Date(Date.now() - daysAgo * DAY_MS).toISOString(),
  localDate: dayOffset(-daysAgo),
  answer: { kind: "option", optionIndex: item.right },
  ...overrides,
});
const challengeAnswer = (daysAgo: number) => rightAnswer(daysAgo, { context: "DAILY_CHALLENGE" });
const batch = (attempts: unknown[], dailyChallenges: unknown[] = []) => ({ clientLocalDate: TODAY, attempts, completedLessons: [], dailyChallenges });
const progressOf = (body: Record<string, unknown>) =>
  body.progress as { xpTotal: number; streak: { current: number; best: number }; practiceDays: { date: string }[]; dailyChallenges: { date: string; grid: boolean[] }[] };

describe.skipIf(!RUN)("what a progress batch may claim", () => {
  beforeAll(async () => {
    server = app.listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const row = await prisma.item.findFirstOrThrow({ where: { format: "CONCEPT_MCQ", lessonId: { not: null } }, orderBy: { id: "asc" }, select: { id: true, version: true, payload: true } });
    item = { id: row.id, version: row.version, right: (row.payload as { options: { correct: boolean }[] }).options.findIndex((option) => option.correct) };
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
    server.close();
  });

  it("pays today's challenge once, only with its own attempts, with the server's grid", async () => {
    const learner = await newLearner();
    const forgedGrid = [true, true, true, true, true];
    const withoutAttempts = await post(learner.token, "/attempts", batch([], [{ date: TODAY, grid: forgedGrid }]));
    expect(withoutAttempts.body.xpEarned).toBe(0);
    const played = await post(learner.token, "/attempts", batch([challengeAnswer(0)], [{ date: TODAY, grid: forgedGrid }]));
    expect(played.body.xpEarned).toBe(XP_REWARDS.dailyChallenge);
    expect(progressOf(played.body).dailyChallenges).toEqual([{ date: TODAY, grid: [true] }]);
    const again = await post(learner.token, "/attempts", batch([challengeAnswer(0)], [{ date: TODAY, grid: forgedGrid }]));
    expect(again.body.xpEarned).toBe(0);
  });

  it("never pays a challenge for a past date, even with attempts from that day", async () => {
    const learner = await newLearner();
    const response = await post(learner.token, "/attempts", batch([challengeAnswer(3)], [{ date: dayOffset(-3), grid: [true] }]));
    expect(response.body.xpEarned).toBe(0);
    expect(progressOf(response.body).dailyChallenges).toEqual([]);
  });

  it("counts an offline attempt on its own day, and a far older one on today", async () => {
    const learner = await newLearner();
    const response = await post(learner.token, "/attempts", batch([rightAnswer(2), rightAnswer(30, { localDate: dayOffset(-30) })]));
    expect(progressOf(response.body).practiceDays.map((day) => day.date)).toEqual([dayOffset(-2), TODAY]);
    const stored = await prisma.itemAttempt.findMany({ where: { userId: learner.id }, orderBy: { localDate: "asc" }, select: { localDate: true } });
    expect(stored.map((row) => row.localDate)).toEqual([dayOffset(-2), TODAY]);
  });

  it("pays a review answer only for a concept the server holds as due, once per due cycle", async () => {
    const learner = await newLearner();
    const forged = await post(learner.token, "/attempts", batch([rightAnswer(0), rightAnswer(0)]));
    expect(forged.body.xpEarned).toBe(0);
    const other = await newLearner();
    const learnedThenReviewed = [rightAnswer(2, { context: "LESSON" }), rightAnswer(0), rightAnswer(0), rightAnswer(0)];
    const response = await post(other.token, "/attempts", batch(learnedThenReviewed));
    expect(response.body.xpEarned).toBe(XP_REWARDS.itemCorrectFirstAttempt + XP_REWARDS.reviewItemCorrect);
    expect((await post(other.token, "/attempts", batch([rightAnswer(0)]))).body.xpEarned).toBe(0);
  });

  it("keeps the item version answered, never above the bank's", async () => {
    const learner = await newLearner();
    await post(learner.token, "/attempts", batch([rightAnswer(0, { itemVersion: item.version + 5 })]));
    expect(await prisma.itemAttempt.findFirstOrThrow({ where: { userId: learner.id }, select: { itemVersion: true } })).toEqual({ itemVersion: item.version });
  });

  it("takes one guest merge per account, only shortly after signing in", async () => {
    const stale = await newLearner(new Date(Date.now() - 2 * 60 * 60_000));
    expect((await post(stale.token, "/guest-merge", batch([rightAnswer(0)]))).status).toBe(409);
    const learner = await newLearner();
    expect((await post(learner.token, "/guest-merge", batch([rightAnswer(0)]))).status).toBe(200);
    expect((await post(learner.token, "/guest-merge", batch([rightAnswer(0)]))).status).toBe(409);
  });

  it("caps a backdated guest streak at the offline window and pays a guest challenge only with its attempts", async () => {
    const learner = await newLearner();
    const tenDays = Array.from({ length: 10 }, (_, daysAgo) => rightAnswer(daysAgo, { answeredAt: `${dayOffset(-daysAgo)}T12:00:00.000Z` }));
    const response = await post(learner.token, "/guest-merge", batch([...tenDays, challengeAnswer(1)], [{ date: dayOffset(-1), grid: [true] }, { date: dayOffset(-2), grid: [true] }]));
    expect(response.status).toBe(200);
    expect(progressOf(response.body).streak).toMatchObject({ current: 7, best: 7 });
    expect(progressOf(response.body).dailyChallenges.map((result) => result.date)).toEqual([dayOffset(-1)]);
  });
});
