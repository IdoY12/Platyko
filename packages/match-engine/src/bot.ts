/**
 * The practice bot (SPEC 6.4): an opponent the server plays when no real one is free. It answers
 * each round once, right with a fixed chance, after a random share of the round's timer.
 */

/** Shown wherever the bot sits as a player. */
export const BOT_NAME = "Bot";
const BOT_ACCURACY = 0.7;
const FASTEST_SHARE = 0.3;
const SLOWEST_SHARE = 0.75;

/** The bot's answer to a round with `timerMs` on the clock; `random` gives values in [0, 1). */
export function botAnswer(timerMs: number, random: () => number): { correct: boolean; responseMs: number } {
  const share = FASTEST_SHARE + (SLOWEST_SHARE - FASTEST_SHARE) * random();
  return { correct: random() < BOT_ACCURACY, responseMs: Math.round(timerMs * share) };
}
