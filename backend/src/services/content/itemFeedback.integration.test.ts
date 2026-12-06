import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@project/db";
import { MAX_REPORTS_PER_DAY, recordItemFeedback, REPORTS_TO_FLAG } from "./itemFeedback.js";

/**
 * Reports take an item out of service only from learners who answered it, with a per-learner daily
 * limit (S-8, SPEC 8.11). Runs against a real, seeded database when INTEGRATION_DATABASE=1.
 */
const RUN = process.env.INTEGRATION_DATABASE === "1";
const PREFIX = `if${Date.now().toString(36)}`;
const WEEK_AGO = new Date(Date.now() - 8 * 24 * 60 * 60_000);
let item = { id: "", version: 1, status: "DRAFT" as "DRAFT" | "LIVE" | "FLAGGED" | "RETIRED" };
let count = 0;

async function reporter(answered: boolean): Promise<string> {
  count += 1;
  const user = await prisma.user.create({ data: { username: `${PREFIX}${count}`, email: `${PREFIX}${count}@example.test`, createdAt: WEEK_AGO } });
  if (answered) {
    await prisma.itemAttempt.create({
      data: { userId: user.id, itemId: item.id, itemVersion: item.version, correct: false, attemptNo: 1, context: "LESSON", localDate: "2026-12-06", clientAttemptId: `${PREFIX}${count}` },
    });
  }
  return user.id;
}

const statusOf = async () => (await prisma.item.findUniqueOrThrow({ where: { id: item.id }, select: { status: true } })).status;

describe.skipIf(!RUN)("item reports", () => {
  beforeAll(async () => {
    const row = await prisma.item.findFirstOrThrow({ where: { format: "CONCEPT_MCQ" }, orderBy: { id: "desc" }, select: { id: true, version: true, status: true } });
    item = row;
    await prisma.item.update({ where: { id: item.id }, data: { status: "LIVE" } });
  });

  afterAll(async () => {
    await prisma.item.update({ where: { id: item.id }, data: { status: item.status, flaggedAt: null } });
    await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
  });

  it("ignores reports from learners who never answered the item", async () => {
    for (let index = 0; index < REPORTS_TO_FLAG + 2; index += 1) {
      expect(await recordItemFeedback(await reporter(false), item.id, { reportReason: "WRONG_ANSWER" })).toBe("recorded");
    }
    expect(await statusOf()).toBe("LIVE");
  });

  it("flags the item once enough learners who answered it report it", async () => {
    for (let index = 0; index < REPORTS_TO_FLAG - 1; index += 1) await recordItemFeedback(await reporter(true), item.id, { reportReason: "WRONG_ANSWER" });
    expect(await statusOf()).toBe("LIVE");
    await recordItemFeedback(await reporter(true), item.id, { reportReason: "WRONG_ANSWER" });
    expect(await statusOf()).toBe("FLAGGED");
  });

  it("limits how many items one learner reports a day", async () => {
    const userId = await reporter(false);
    const others = await prisma.item.findMany({ where: { id: { not: item.id } }, take: MAX_REPORTS_PER_DAY + 1, select: { id: true } });
    const outcomes = [];
    for (const other of others) outcomes.push(await recordItemFeedback(userId, other.id, { reportReason: "TYPO" }));
    expect(outcomes.at(-1)).toBe("report-limit");
    expect(outcomes.slice(0, -1).every((outcome) => outcome === "recorded")).toBe(true);
    expect(await recordItemFeedback(userId, others[0].id, { vote: 1 })).toBe("recorded");
  });
});
