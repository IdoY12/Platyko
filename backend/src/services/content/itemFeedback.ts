import { prisma } from "@project/db";
import type { ItemFeedbackRequest } from "@project/api-contract";
import { logWarn } from "../../utils/logger.js";

/**
 * Reports from this many different learners inside the window take an item out of service
 * (SPEC 8.11). Only learners who answered the item, with accounts older than a few days, count:
 * a handful of fresh accounts cannot switch items off (S-8).
 */
export const REPORTS_TO_FLAG = 5;
const REPORT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const REPORTER_ACCOUNT_MIN_AGE_MS = 3 * 24 * 60 * 60 * 1000;
/** Items one learner may report in a day; votes are not limited. */
export const MAX_REPORTS_PER_DAY = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Stores one user's vote or report on an item. Enough reports from learners who answered it
 * flag the item, which removes it from lessons and from the duel pool at once and logs an alert
 * for review; it returns only through a new clean verification run.
 */
export async function recordItemFeedback(userId: string, itemId: string, feedback: ItemFeedbackRequest): Promise<"recorded" | "item-not-found" | "report-limit"> {
  const item = await prisma.item.findUnique({ where: { id: itemId }, select: { status: true } });
  if (!item) return "item-not-found";
  const reported = feedback.reportReason !== undefined;
  if (reported) {
    const reportsToday = await prisma.itemFeedback.count({ where: { userId, itemId: { not: itemId }, reportedAt: { gte: new Date(Date.now() - DAY_MS) } } });
    if (reportsToday >= MAX_REPORTS_PER_DAY) return "report-limit";
  }
  const data = {
    ...(feedback.vote !== undefined ? { vote: feedback.vote } : {}),
    ...(reported ? { reportReason: feedback.reportReason, reportedAt: new Date() } : {}),
  };
  await prisma.itemFeedback.upsert({ where: { itemId_userId: { itemId, userId } }, create: { itemId, userId, ...data }, update: data });
  if (reported && item.status === "LIVE") {
    const countedReports = await prisma.itemFeedback.count({
      where: {
        itemId,
        reportedAt: { gte: new Date(Date.now() - REPORT_WINDOW_MS) },
        user: { createdAt: { lte: new Date(Date.now() - REPORTER_ACCOUNT_MIN_AGE_MS) }, itemAttempts: { some: { itemId } } },
      },
    });
    if (countedReports >= REPORTS_TO_FLAG) {
      const flagged = await prisma.item.updateMany({ where: { id: itemId, status: "LIVE" }, data: { status: "FLAGGED", flaggedAt: new Date() } });
      if (flagged.count > 0) logWarn("[CONTENT]", "item:auto-flagged", { itemId, reports: countedReports, alert: "review the item" });
    }
  }
  return "recorded";
}
