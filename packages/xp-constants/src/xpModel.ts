/**
 * The user-level XP model (SPEC 4.5). XP measures activity and persistence; it is paid once per
 * item, and the level curve rises so that a level means sustained practice.
 */

export const XP_REWARDS = {
  itemCorrectFirstAttempt: 10,
  itemCorrectSecondAttempt: 5,
  lessonCompleted: 20,
  lessonWithoutMistakes: 10,
  reviewItemCorrect: 5,
  dailyChallenge: 30,
  matchParticipation: 10,
  matchWin: 20,
} as const;

/** Unrated games (friend duels, rooms, ghost practice) pay XP for this many games a day (SPEC 6.1). */
export const UNRATED_MATCH_XP_GAMES_PER_DAY = 5;

/** Cumulative XP needed to reach `level`: 50 x n x (n + 1) / 2, with level 1 at zero. */
export function cumulativeXpForLevel(level: number): number {
  return level <= 1 ? 0 : (50 * level * (level + 1)) / 2;
}

export function levelForXp(xpTotal: number): number {
  let level = 1;
  while (cumulativeXpForLevel(level + 1) <= xpTotal) level += 1;
  return level;
}

/** Progress inside the current level, for the XP bar. */
export function levelProgress(xpTotal: number): { level: number; xpIntoLevel: number; xpForNextLevel: number } {
  const level = levelForXp(xpTotal);
  const floor = cumulativeXpForLevel(level);
  return { level, xpIntoLevel: xpTotal - floor, xpForNextLevel: cumulativeXpForLevel(level + 1) - floor };
}
