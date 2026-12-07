import type { ConceptCard, Item, ItemAnswer, ItemTrace } from "@project/content-model";
import type { AttemptRecord, DailyChallengeResult, LessonSession, MapUnit, ProgressSnapshot } from "@project/learning-logic";

/**
 * Request and response shapes of the learning API, shared by the backend and the app so the two
 * cannot drift. Paths are relative to `/api`.
 */

/** `GET /content/map` — the whole skill map without item content (SPEC 11.10). Public. */
export type ContentMapResponse = {
  /** Hash of the loaded bank; the app drops its cached lessons when it changes. */
  bankHash: string;
  /** The language of the titles here and of the lessons and items fetched with the same language (SPEC 9.10). */
  language: string;
  units: MapUnit[];
  /** "Explain my mistake" is switched on and has a provider (SPEC 5.13); the app hides the button otherwise. */
  explainMistakeAvailable: boolean;
};

/** `GET /content/lessons/:lessonId` — one lesson's concept card and new items. Public. */
export type LessonContentResponse = {
  lessonId: string;
  unit: string;
  /** Null for a unit's summary lesson. */
  conceptCard: ConceptCard | null;
  conceptCardTrace: ItemTrace | null;
  items: Item[];
};

/** `GET /content/items?ids=a,b` — items by id, for review, summary lessons and the daily challenge. Public. */
export type ItemsResponse = { items: Item[] };
export const MAX_ITEMS_PER_REQUEST = 24;

/** `POST /content/items/:itemId/judge` — runs a `CODE_WRITE` answer in the server sandbox. Public, rate limited. */
export type JudgeCodeRequest = { source: string };
export type JudgeCodeResponse = {
  passed: boolean;
  /** 0-based index of the first failed test; null when all passed. */
  failedTestIndex: number | null;
  failure: "wrong-result" | "runtime-error" | "timeout" | "syntax-error" | null;
};
export const MAX_JUDGED_SOURCE_LENGTH = 4000;

export type CompletedLessonReport = { lessonId: string; flawless: boolean; accuracy: number };

/** A lesson left half-way, so "Continue" returns to the same item (SPEC 12.1). */
export type LessonResume = { lessonId: string; session: LessonSession };

/** The weekly goal's choices: practice days a week (SPEC 5.7, R3). The account's choice lives on `User`. */
export const WEEKLY_GOAL_DAYS_CHOICES = [3, 5, 7] as const;
export type WeeklyGoalDays = (typeof WEEKLY_GOAL_DAYS_CHOICES)[number];
export const isWeeklyGoalDays = (value: unknown): value is WeeklyGoalDays => (WEEKLY_GOAL_DAYS_CHOICES as readonly unknown[]).includes(value);
/** Until the learner chooses; matches the `User.weeklyGoalDays` column default. */
export const DEFAULT_WEEKLY_GOAL_DAYS: WeeklyGoalDays = 5;

export type LearningGoals = { weeklyGoalDays: WeeklyGoalDays; dailyGoalLessons: number };

/** `GET /progress` — a registered learner's progress. */
export type ProgressResponse = {
  progress: ProgressSnapshot;
  level: number;
  resume: LessonResume | null;
  goals: LearningGoals;
};

/** What the learner answered: an answer for the shared checker, or `CODE_WRITE` source for the sandbox. */
export type SubmittedAnswer = ItemAnswer | { kind: "code"; source: string };

/**
 * One attempt as the device records and sends it. The server judges `answer` again and ignores
 * the device's own verdict (`correct`, `optionIndex`): XP, mastery and the streak follow only the
 * server's verdict (SPEC 5.7).
 */
export type SubmittedAttempt = AttemptRecord & {
  answer: SubmittedAnswer;
  /** The device's calendar day when it was answered, YYYY-MM-DD: an offline attempt counts on its own day (SPEC 12.1). */
  localDate: string;
};

/**
 * `POST /progress/attempts` — a batch of attempts, sent at the end of a lesson or when the
 * network returns. The server recomputes XP, mastery, review dates and the streak from it;
 * attempts already stored (same `clientAttemptId`) are ignored.
 */
export type SubmitProgressRequest = {
  /** The device's calendar date, YYYY-MM-DD. */
  clientLocalDate: string;
  attempts: SubmittedAttempt[];
  completedLessons: CompletedLessonReport[];
  /**
   * Daily challenges finished since the last batch. One counts only for a date within a day of the
   * server's, once per date, and only with its own attempts (sent now or before); the server
   * rebuilds the grid from its own verdicts.
   */
  dailyChallenges: DailyChallengeResult[];
};
export type SubmitProgressResponse = ProgressResponse & { xpEarned: number };
/** Per `/progress/attempts` request: the device sends a longer queue in chunks within these caps. */
export const MAX_ATTEMPTS_PER_BATCH = 200;
export const MAX_CODE_ANSWERS_PER_BATCH = 50;
export const MAX_LESSONS_PER_BATCH = 200;
export const MAX_DAILY_CHALLENGES_PER_BATCH = 31;

/** `PUT /progress/resume` stores the lesson in progress; `DELETE /progress/resume` clears it. */
export type SaveResumeRequest = LessonResume;

/**
 * `POST /progress/guest-merge` — what a guest's device sends after the guest registers or logs in by any method (SPEC 4.2):
 * the attempts and finished lessons, never an XP number. The server recomputes everything and
 * merges it into the account. One request carries the whole history (finished lessons and
 * challenges only with their attempts); an account takes one merge, within
 * `GUEST_MERGE_WINDOW_MINUTES` of signing in (409 otherwise).
 */
export type GuestProgressUpload = SubmitProgressRequest & {
  /** The weekly goal chosen on the device; it replaces the account's (SPEC 5.7). */
  weeklyGoalDays?: WeeklyGoalDays;
};
export const MAX_GUEST_ATTEMPTS = 3000;
export const GUEST_MERGE_WINDOW_MINUTES = 30;

/** `POST /content/items/:itemId/feedback` — a vote after the explanation, or a report (SPEC 8.11). Registered users. */
export const ITEM_REPORT_REASONS = ["WRONG_ANSWER", "UNCLEAR", "TYPO", "OTHER"] as const;
export type ItemReportReason = (typeof ITEM_REPORT_REASONS)[number];
/** `POST /content/items/:itemId/explain` (body: JudgeCodeRequest): null means "show the pre-written explanation". */
export type ExplainMistakeResponse = { explanation: string | null };
/** "Explain my mistake" limits (SPEC 5.13). */
export const EXPLANATION_MAX_WORDS = 80;
export const EXPLANATIONS_PER_DAY = 10;

export type ItemFeedbackRequest = { vote?: 1 | -1; reportReason?: ItemReportReason };
