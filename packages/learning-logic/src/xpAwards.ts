import { XP_REWARDS } from "@project/xp-constants";
import type { AttemptContext } from "./attempts.js";

/**
 * XP for one attempt (SPEC 5.7). An item pays once in its lifetime: re-solving it pays only
 * through review, and a review answer pays only when it settles its concept's due review
 * (`settlesDueReview`), so once per due cycle. A wrong answer and a jump-test answer pay nothing.
 */
export function xpForAttempt(
  attempt: { correct: boolean; attemptNo: number; context: AttemptContext },
  itemAlreadyPaid: boolean,
  settlesDueReview: boolean,
): number {
  if (!attempt.correct) return 0;
  if (attempt.context === "REVIEW") return settlesDueReview ? XP_REWARDS.reviewItemCorrect : 0;
  if (attempt.context === "JUMP_TEST" || attempt.context === "DAILY_CHALLENGE") return 0;
  if (itemAlreadyPaid) return 0;
  return attempt.attemptNo === 1 ? XP_REWARDS.itemCorrectFirstAttempt : XP_REWARDS.itemCorrectSecondAttempt;
}

/**
 * XP for finishing a lesson: the completion reward the first time, and the no-mistakes bonus
 * the first time the lesson is finished without a wrong answer. Replays pay neither again.
 */
export function xpForLessonCompletion(lesson: { flawless: boolean }, earlier: { completed: boolean; flawless: boolean }): number {
  const completion = earlier.completed ? 0 : XP_REWARDS.lessonCompleted;
  const bonus = lesson.flawless && !earlier.flawless ? XP_REWARDS.lessonWithoutMistakes : 0;
  return completion + bonus;
}
