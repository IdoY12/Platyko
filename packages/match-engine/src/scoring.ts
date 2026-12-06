/**
 * Scoring for every multiplayer mode (SPEC 7.2), after Kahoot's documented formula: a right
 * answer earns 500 to 1,000 points by speed, half that on the second attempt, nothing for a
 * wrong or missing answer. Time is measured on the server and forgiven half the player's ping
 * (measured by the server, too), up to a cap, so a slow connection does not cost points.
 */

export const MAX_ATTEMPTS_PER_ROUND = 2;
const FULL_POINTS = 1000;
export const MAX_LATENCY_CREDIT_MS = 250;

/** The response time that counts: server time minus half the ping, never below zero. */
export function countedResponseMs(serverResponseMs: number, pingMs: number): number {
  return Math.max(0, serverResponseMs - Math.min(pingMs / 2, MAX_LATENCY_CREDIT_MS));
}

/**
 * A player's ping as the server measured it (SPEC 7.2, G8): the median of recent round trips of
 * the server's own `play:ping`, so one slow sample does not count, and never more than the ping
 * whose half is the largest credit. A player can only delay their echo, which gains at most the cap.
 */
export function measuredPingMs(roundTripsMs: readonly number[]): number {
  const valid = roundTripsMs.filter((sample) => Number.isFinite(sample) && sample >= 0).sort((left, right) => left - right);
  if (valid.length === 0) return 0;
  const middle = Math.floor(valid.length / 2);
  const median = valid.length % 2 === 1 ? valid[middle] : (valid[middle - 1] + valid[middle]) / 2;
  return Math.min(median, 2 * MAX_LATENCY_CREDIT_MS);
}

export function pointsForAnswer(answer: { correct: boolean; attemptNo: number; responseMs: number; timerMs: number }): number {
  if (!answer.correct || answer.attemptNo > MAX_ATTEMPTS_PER_ROUND) return 0;
  const share = Math.min(1, Math.max(0, answer.responseMs / answer.timerMs));
  const points = Math.round(FULL_POINTS * (1 - share / 2));
  return answer.attemptNo === 1 ? points : Math.round(points / 2);
}

export type PlayerTotals = { playerId: string; points: number; correct: number; correctTimeMs: number; left: boolean };
export type Placement = PlayerTotals & { place: number };

/**
 * Final places (SPEC 7.2 tie-breakers): points, then right answers, then less time spent on right
 * answers; players still equal share a place. A player who left is ranked after everyone else.
 */
export function placements(players: readonly PlayerTotals[]): Placement[] {
  const order = (left: PlayerTotals, right: PlayerTotals) =>
    Number(left.left) - Number(right.left) || right.points - left.points || right.correct - left.correct || left.correctTimeMs - right.correctTimeMs;
  const sorted = [...players].sort(order);
  return sorted.map((player, index) => {
    const firstEqual = sorted.findIndex((other) => order(other, player) === 0);
    return { ...player, place: (firstEqual === -1 ? index : firstEqual) + 1 };
  });
}
