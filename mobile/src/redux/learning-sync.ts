import axios from "axios";
import { getStreakCalendarDate } from "@/utils/streakCalendar";
import ProgressService from "@/services/auth-aware/ProgressService";
import ContentService from "@/services/auth-aware/ContentService";
import { logError } from "@/utils/logger";
import type { AppDispatch, RootState } from "./store";
import { applyServerProgress, setContentMap, setSyncRejected } from "./learning-slice";
import { progressBatches } from "./learning-sync-batches";

let syncInFlight: Promise<boolean> | null = null;

/** A request the server refused as invalid (4xx other than auth and rate limit): retrying it unchanged cannot succeed now. */
const isRejectedBatch = (error: unknown) => {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  return status !== undefined && status >= 400 && status < 500 && status !== 401 && status !== 429;
};

/**
 * Sends the queued attempts, finished lessons and daily challenges of a registered learner in
 * requests within the server's caps, then takes the server's progress. Runs at most once at a
 * time. A request that fails on the network stops the run (the queue stays for the next trigger:
 * a finished lesson, the app returning to the foreground, the network returning); a request the
 * server rejects stays queued, is flagged to the learner (`syncRejected`) and does not hold back
 * the others. Guests keep everything on the device until they sign up. Resolves true when nothing
 * is left unsynced.
 */
export function syncLearningProgress(dispatch: AppDispatch, getState: () => RootState): Promise<boolean> {
  if (syncInFlight) return syncInFlight;
  const { session, learning } = getState();
  if (!session.isAuthenticated || session.isGuest) return Promise.resolve(true);
  const batches = progressBatches({
    attempts: learning.pendingAttempts.map((pending) => pending.attempt),
    lessons: learning.pendingLessons.map((pending) => pending.lesson),
    dailyChallenges: learning.pendingDailyChallenges.map((pending) => pending.result),
  });
  const service = new ProgressService();
  const run = async (): Promise<boolean> => {
    let rejected = false;
    for (const batch of batches) {
      const isEmpty = batch.attempts.length + batch.completedLessons.length + batch.dailyChallenges.length === 0;
      try {
        const response = isEmpty ? await service.getProgress(getStreakCalendarDate()) : await service.submit({ clientLocalDate: getStreakCalendarDate(), ...batch });
        dispatch(
          applyServerProgress({
            response,
            sentAttemptIds: batch.attempts.map((attempt) => attempt.clientAttemptId),
            sentLessonIds: batch.completedLessons.map((lesson) => lesson.lessonId),
            sentChallengeDates: batch.dailyChallenges.map((result) => result.date),
          }),
        );
      } catch (error) {
        logError("[LEARN]", error, { phase: "sync-progress", attempts: batch.attempts.length });
        if (!isRejectedBatch(error)) return false;
        rejected = true;
      }
    }
    dispatch(setSyncRejected(rejected));
    return !rejected;
  };
  syncInFlight = run().finally(() => {
    syncInFlight = null;
  });
  return syncInFlight;
}

/** Refreshes the skill map; the cached copy stays in use when the network is down. */
export async function refreshContentMap(dispatch: AppDispatch): Promise<void> {
  try {
    dispatch(setContentMap(await new ContentService().getMap()));
  } catch (error) {
    logError("[LEARN]", error, { phase: "refresh-map" });
  }
}
