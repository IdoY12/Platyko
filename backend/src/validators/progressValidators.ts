import { z } from "zod";
import { MAX_ATTEMPTS_PER_BATCH, MAX_DAILY_CHALLENGES_PER_BATCH, MAX_GUEST_ATTEMPTS, MAX_JUDGED_SOURCE_LENGTH, MAX_LESSONS_PER_BATCH } from "@project/api-contract";
import { ATTEMPT_CONTEXTS, DAILY_CHALLENGE_LENGTH, HINT_LEVELS } from "@project/learning-logic";
import { CALENDAR_DATE_PATTERN } from "@project/streak-logic";
import { weeklyGoalDaysField } from "./userValidators.js";

const contentId = z.string().min(3).max(120).regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/);
const calendarDate = z.string().regex(CALENDAR_DATE_PATTERN);

/** Sizes are generous bounds, not authoring rules: a malformed answer is simply judged wrong. */
const shortList = <Entry extends z.ZodType>(entry: Entry) => z.array(entry).max(50);
const answerSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("option"), optionIndex: z.number().int().min(-1).max(20) }),
  z.object({ kind: z.literal("text"), value: z.string().max(1000) }),
  z.object({ kind: z.literal("order"), order: shortList(z.number().int().min(0).max(50)) }),
  z.object({ kind: z.literal("outputOrder"), lines: shortList(z.string().max(1000)) }),
  z.object({ kind: z.literal("blanks"), values: shortList(z.string().max(200)) }),
  z.object({ kind: z.literal("bugFix"), line: z.number().int().min(0).max(50), optionIndex: z.number().int().min(-1).max(20).nullable() }),
  z.object({ kind: z.literal("code"), source: z.string().max(MAX_JUDGED_SOURCE_LENGTH) }),
]);

/**
 * The device's own verdict (`correct`, `optionIndex`) is not read: unknown keys are stripped, and
 * the server judges `answer` itself (SPEC 4.5).
 */
const attemptSchema = z.object({
  clientAttemptId: z.string().min(8).max(64).regex(/^[A-Za-z0-9-]+$/),
  itemId: contentId,
  itemVersion: z.number().int().min(1).max(10_000),
  answer: answerSchema,
  attemptNo: z.number().int().min(1).max(4),
  usedHint: z.number().int().min(0).max(HINT_LEVELS),
  context: z.enum(ATTEMPT_CONTEXTS),
  lessonId: contentId.nullable(),
  answeredAt: z.iso.datetime(),
  localDate: calendarDate,
});

const completedLessonSchema = z.object({ lessonId: contentId, flawless: z.boolean(), accuracy: z.number().int().min(0).max(100) });

const dailyChallengeSchema = z.object({ date: calendarDate, grid: z.array(z.boolean()).min(1).max(DAILY_CHALLENGE_LENGTH) });

const progressBatch = (caps: { attempts: number; lessons: number; dailyChallenges: number }) =>
  z.object({
    clientLocalDate: calendarDate,
    attempts: z.array(attemptSchema).max(caps.attempts),
    completedLessons: z.array(completedLessonSchema).max(caps.lessons),
    dailyChallenges: z.array(dailyChallengeSchema).max(caps.dailyChallenges).default([]),
  });

export const submitProgressBodySchema = progressBatch({ attempts: MAX_ATTEMPTS_PER_BATCH, lessons: MAX_LESSONS_PER_BATCH, dailyChallenges: MAX_DAILY_CHALLENGES_PER_BATCH });
/** A guest's whole history in one request: every finished lesson and challenge comes with its own attempts, so the attempt cap bounds all three. */
export const guestProgressSchema = progressBatch({ attempts: MAX_GUEST_ATTEMPTS, lessons: MAX_GUEST_ATTEMPTS, dailyChallenges: MAX_GUEST_ATTEMPTS }).extend({
  weeklyGoalDays: weeklyGoalDaysField.optional(),
});

export const progressQuerySchema = z.object({ date: calendarDate.optional() });

/** The saved lesson is opaque to the server except for its size and its lesson id. */
export const saveResumeBodySchema = z.object({
  lessonId: contentId,
  session: z.object({
    lessonId: contentId,
    slots: z.array(z.union([z.object({ kind: z.literal("conceptCard") }), z.object({ kind: z.literal("item"), itemId: contentId, review: z.boolean() })])).max(40),
    position: z.number().int().min(0).max(40),
    items: z.record(
      contentId,
      z.object({
        attempts: z.number().int().min(0).max(4),
        firstVisit: z.enum(["correct", "retry", "reveal"]).nullable(),
        firstAttemptCorrect: z.boolean(),
        returned: z.boolean(),
      }),
    ),
  }),
});

export type SubmitProgressBody = z.infer<typeof submitProgressBodySchema>;
export type GuestProgressBody = z.infer<typeof guestProgressSchema>;
export type ProgressQuery = z.infer<typeof progressQuerySchema>;
export type SaveResumeBody = z.infer<typeof saveResumeBodySchema>;
