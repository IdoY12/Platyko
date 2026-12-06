import type { GuestProgressUpload } from "@project/api-contract";

type GuestHistory = { attempts: GuestProgressUpload["attempts"]; lessons: GuestProgressUpload["completedLessons"]; dailyChallenges: GuestProgressUpload["dailyChallenges"] };

/** The whole history in one request; a finished lesson or challenge goes only with its own attempts (the server ignores it otherwise). */
export function guestUpload(history: GuestHistory, clientLocalDate: string, weeklyGoalDays: GuestProgressUpload["weeklyGoalDays"]): GuestProgressUpload {
  const lessonIds = new Set(history.attempts.map((attempt) => attempt.lessonId));
  const challengeDays = new Set(history.attempts.filter((attempt) => attempt.context === "DAILY_CHALLENGE").map((attempt) => attempt.localDate));
  return {
    clientLocalDate,
    attempts: history.attempts,
    completedLessons: history.lessons.filter((lesson) => lessonIds.has(lesson.lessonId)),
    dailyChallenges: history.dailyChallenges.filter((result) => challengeDays.has(result.date)),
    weeklyGoalDays,
  };
}
