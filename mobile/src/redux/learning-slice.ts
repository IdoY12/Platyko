import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { CompletedLessonReport, ContentMapResponse, LearningGoals, LessonContentResponse, LessonResume, ProgressResponse, SubmittedAttempt, WeeklyGoalDays } from "@project/api-contract";
import { DEFAULT_WEEKLY_GOAL_DAYS, MAX_GUEST_ATTEMPTS } from "@project/api-contract";
import type { Track } from "@project/content-model";
import { applyAttempt, applyDailyChallenge, applyLessonCompletion, EMPTY_PROGRESS, withJumpedTrack, type DailyChallengeResult, type ProgressSnapshot } from "@project/learning-logic";

/**
 * Everything the learning screens read. Attempts apply here at once with the same rules the
 * server uses, so feedback is instant and works offline; the queue is sent when the network
 * allows, and the server's answer then replaces the local progress (it is the source of truth
 * for a registered learner). A guest keeps the full attempt history, which is uploaded when the
 * guest registers or logs in (SPEC 4.2).
 */
export type LearningState = {
  map: ContentMapResponse | null;
  /** Lessons opened before, kept for offline use (SPEC 9.12). */
  lessons: Record<string, LessonContentResponse>;
  progress: ProgressSnapshot;
  resume: LessonResume | null;
  goals: LearningGoals;
  /** The track the learner said they know in onboarding; a jump test is offered for any but the first. */
  startingTrack: Track | null;
  /** Not yet accepted by the server, with what is needed to apply them again on top of its answer. */
  pendingAttempts: PendingAttempt[];
  pendingLessons: PendingLesson[];
  pendingDailyChallenges: PendingDailyChallenge[];
  /**
   * A guest's every attempt, finished lesson and daily challenge, for the upload on sign-up, and
   * the weekly goal the guest had when signing in (the account's own replaces `goals` on sync).
   */
  guestHistory: { attempts: SubmittedAttempt[]; lessons: CompletedLessonReport[]; dailyChallenges: DailyChallengeResult[]; weeklyGoalDays: WeeklyGoalDays | null };
  lastSyncedAt: string | null;
  /** The server refused part of the queue: it stays queued and Home says so (it is not lost silently). */
  syncRejected: boolean;
};

type PendingAttempt = { attempt: SubmittedAttempt; concept: string; today: string };
type PendingLesson = { lesson: CompletedLessonReport; today: string };
type PendingDailyChallenge = { result: DailyChallengeResult; today: string };

const MAX_CACHED_LESSONS = 40;

/** An attempt saved by an older version carries no answer; the server judges answers only, so it is dropped. */
const hasAnswer = (attempt: SubmittedAttempt) => attempt.answer !== undefined;
/** An attempt saved by an older version carries no device day: the day it was queued for, else the day of its answer time. */
const withLocalDate = (attempt: SubmittedAttempt, today?: string): SubmittedAttempt => ({ ...attempt, localDate: attempt.localDate ?? today ?? attempt.answeredAt.slice(0, 10) });

/** Applies attempts, finished lessons and challenges that the server has not seen yet, in the order they happened. */
function replayPending(progress: ProgressSnapshot, state: Pick<LearningState, "pendingAttempts" | "pendingLessons" | "pendingDailyChallenges">): ProgressSnapshot {
  const afterAttempts = state.pendingAttempts.reduce((current, pending) => applyAttempt(current, pending.attempt, pending.concept, pending.today).snapshot, progress);
  const afterLessons = state.pendingLessons.reduce((current, pending) => applyLessonCompletion(current, pending.lesson, pending.today).snapshot, afterAttempts);
  return state.pendingDailyChallenges.reduce((current, pending) => applyDailyChallenge(current, pending.result, pending.today).snapshot, afterLessons);
}

const initialState: LearningState = {
  map: null,
  lessons: {},
  progress: EMPTY_PROGRESS,
  resume: null,
  goals: { weeklyGoalDays: DEFAULT_WEEKLY_GOAL_DAYS, dailyGoalLessons: 1 },
  startingTrack: null,
  pendingAttempts: [],
  pendingLessons: [],
  pendingDailyChallenges: [],
  guestHistory: { attempts: [], lessons: [], dailyChallenges: [], weeklyGoalDays: null },
  lastSyncedAt: null,
  syncRejected: false,
};

/** The attempt takes `today` as its device day (SPEC 12.1: an offline attempt counts on its own day). */
type RecordAttemptPayload = { attempt: Omit<SubmittedAttempt, "localDate">; concept: string; today: string; isGuest: boolean };
type RecordLessonPayload = { lesson: CompletedLessonReport; today: string; isGuest: boolean };

const learningSlice = createSlice({
  name: "learning",
  initialState,
  reducers: {
    // Fields added in later versions start from their defaults when an older device's state is read.
    hydrateLearning: (state, action: PayloadAction<Partial<LearningState>>) => ({
      ...state,
      ...action.payload,
      progress: { ...EMPTY_PROGRESS, ...action.payload.progress },
      pendingAttempts: (action.payload.pendingAttempts ?? []).filter((pending) => hasAnswer(pending.attempt)).map((pending) => ({ ...pending, attempt: withLocalDate(pending.attempt, pending.today) })),
      pendingDailyChallenges: action.payload.pendingDailyChallenges ?? [],
      guestHistory: { ...initialState.guestHistory, ...action.payload.guestHistory, attempts: (action.payload.guestHistory?.attempts ?? []).filter(hasAnswer).map((attempt) => withLocalDate(attempt)) },
    }),
    resetLearning: () => initialState,
    setContentMap: (state, action: PayloadAction<ContentMapResponse>) => {
      // A new bank invalidates every cached lesson (item ids or answers may have changed), and so does
      // another language: cached lessons hold their text in the language they were fetched in.
      if (state.map && (state.map.bankHash !== action.payload.bankHash || state.map.language !== action.payload.language)) state.lessons = {};
      state.map = action.payload;
    },
    cacheLesson: (state, action: PayloadAction<LessonContentResponse>) => {
      state.lessons[action.payload.lessonId] = action.payload;
      const cachedIds = Object.keys(state.lessons);
      for (const staleId of cachedIds.slice(0, Math.max(0, cachedIds.length - MAX_CACHED_LESSONS))) delete state.lessons[staleId];
    },
    recordAttempt: (state, action: PayloadAction<RecordAttemptPayload>) => {
      const { concept, today, isGuest } = action.payload;
      const attempt = { ...action.payload.attempt, localDate: today };
      state.progress = applyAttempt(state.progress, attempt, concept, today).snapshot;
      state.pendingAttempts.push({ attempt, concept, today });
      if (isGuest && state.guestHistory.attempts.length < MAX_GUEST_ATTEMPTS) state.guestHistory.attempts.push(attempt);
    },
    recordLessonCompletion: (state, action: PayloadAction<RecordLessonPayload>) => {
      const { lesson, today, isGuest } = action.payload;
      state.progress = applyLessonCompletion(state.progress, lesson, today).snapshot;
      state.pendingLessons.push({ lesson, today });
      if (isGuest) state.guestHistory.lessons.push(lesson);
      if (state.resume?.lessonId === lesson.lessonId) state.resume = null;
    },
    setOnboardingChoices: (state, action: PayloadAction<{ startingTrack: Track; weeklyGoalDays: WeeklyGoalDays }>) => {
      state.startingTrack = action.payload.startingTrack;
      state.goals.weeklyGoalDays = action.payload.weeklyGoalDays;
    },
    /** A guest's goal lives here; an account's is saved on the server first (SPEC 5.7). */
    setWeeklyGoal: (state, action: PayloadAction<WeeklyGoalDays>) => {
      state.goals.weeklyGoalDays = action.payload;
    },
    /** A finished daily challenge pays once per day; an account's is queued for the server. */
    recordDailyChallenge: (state, action: PayloadAction<{ result: DailyChallengeResult; today: string; isGuest: boolean }>) => {
      const { result, today, isGuest } = action.payload;
      state.progress = applyDailyChallenge(state.progress, result, today).snapshot;
      if (isGuest) state.guestHistory.dailyChallenges.push(result);
      else state.pendingDailyChallenges.push({ result, today });
    },
    /** A passed jump test opens its track at once; for an account the server confirms it on sync. */
    recordJumpTestPass: (state, action: PayloadAction<Track>) => {
      state.progress = withJumpedTrack(state.progress, action.payload);
    },
    saveResume: (state, action: PayloadAction<LessonResume | null>) => {
      state.resume = action.payload;
    },
    /** The server accepted a batch: its progress replaces the local one, and the sent items leave the queue. */
    applyServerProgress: (state, action: PayloadAction<{ response: ProgressResponse; sentAttemptIds: string[]; sentLessonIds: string[]; sentChallengeDates: string[] }>) => {
      const { response, sentAttemptIds, sentLessonIds, sentChallengeDates } = action.payload;
      const sentAttempts = new Set(sentAttemptIds);
      const sentLessons = new Set(sentLessonIds);
      // The local place survives only while this device holds work of that lesson the server has not seen.
      const localResumeWork = state.resume !== null && state.pendingAttempts.some((pending) => pending.attempt.lessonId === state.resume?.lessonId);
      state.pendingAttempts = state.pendingAttempts.filter((pending) => !sentAttempts.has(pending.attempt.clientAttemptId));
      state.pendingLessons = state.pendingLessons.filter((pending) => !sentLessons.has(pending.lesson.lessonId));
      state.pendingDailyChallenges = state.pendingDailyChallenges.filter((pending) => !sentChallengeDates.includes(pending.result.date));
      // Attempts made while the request was in flight are applied again on top of the server's state.
      state.progress = replayPending({ ...EMPTY_PROGRESS, ...response.progress }, state);
      state.resume = localResumeWork ? state.resume : response.resume;
      state.goals = response.goals;
      state.lastSyncedAt = new Date().toISOString();
    },
    /**
     * A guest signed in: the guest's progress leaves the screen and the queue (the server's
     * progress replaces it on the next sync), but the history stays until the learner decides
     * whether to bring it into the account.
     */
    startAccountSession: (state) => {
      state.guestHistory.weeklyGoalDays = state.goals.weeklyGoalDays;
      state.progress = EMPTY_PROGRESS;
      state.resume = null;
      state.pendingAttempts = [];
      state.pendingLessons = [];
      state.pendingDailyChallenges = [];
      state.lastSyncedAt = null;
    },
    setSyncRejected: (state, action: PayloadAction<boolean>) => {
      state.syncRejected = action.payload;
    },
    /** After a guest's history reached the account, or the learner declined, it is no longer needed. */
    clearGuestHistory: (state) => {
      state.guestHistory = initialState.guestHistory;
    },
  },
});

export const {
  hydrateLearning,
  resetLearning,
  setContentMap,
  cacheLesson,
  recordAttempt,
  recordLessonCompletion,
  setOnboardingChoices,
  setWeeklyGoal,
  recordDailyChallenge,
  recordJumpTestPass,
  saveResume,
  applyServerProgress,
  setSyncRejected,
  startAccountSession,
  clearGuestHistory,
} = learningSlice.actions;

export default learningSlice.reducer;
