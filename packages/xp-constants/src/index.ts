/** XP for one correct answer under the old per-answer model; only the mobile xp slice still reads it. */
const XP_PER_CORRECT_EXERCISE = 250;

/** Hard ceiling on xpTotal — no write path may exceed this. */
export const MAX_XP_TOTAL = 100_000;

export function levelFromXpTotal(xpTotal: number): number {
  return Math.max(1, Math.floor(xpTotal / XP_PER_CORRECT_EXERCISE) + 1);
}
export * from "./xpModel.js";
export * from "./league.js";
