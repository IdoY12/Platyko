/**
 * Game modes as configurations of one engine (SPEC 6.1) and private-room codes (SPEC 6.6).
 */

export const GAME_MODES = {
  ranked: { players: [2, 2], rounds: [5], rated: true, dailyXpCap: false },
  friends: { players: [2, 2], rounds: [5], rated: false, dailyXpCap: true },
  room: { players: [2, 4], rounds: [5, 7, 10], rated: false, dailyXpCap: true },
} as const;
export type GameMode = keyof typeof GAME_MODES;

/** 31 characters with no look-alikes: no 0, O, 1, I or L. */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;

/** A room code from `random` (values in [0, 1)); the server passes a cryptographic source. */
export function roomCode(random: () => number): string {
  return Array.from({ length: ROOM_CODE_LENGTH }, () => ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)]).join("");
}

export function isRoomCode(text: string): boolean {
  return text.length === ROOM_CODE_LENGTH && [...text].every((character) => ROOM_CODE_ALPHABET.includes(character));
}

/**
 * Extra game modes as configurations of the same engine (SPEC 6.8): which item format a game
 * draws, and a fixed round timer when the variant sets one. Bug Hunt is judged on the tapped
 * line alone, so the first to find the bug scores the most. Reverse draws the `CODE_WRITE` items
 * a Reverse round can be derived from (content-model `reverseItemOf`) and gives the most time,
 * since three functions are read in a round.
 */
export const GAME_VARIANTS = {
  classic: { format: null, timerSec: null },
  "bug-hunt": { format: "FIX_BUG", timerSec: null },
  "output-race": { format: "PREDICT_OUTPUT", timerSec: 15 },
  reverse: { format: "CODE_WRITE", timerSec: 45 },
} as const;
export type GameVariant = keyof typeof GAME_VARIANTS;

export const isGameVariant = (value: unknown): value is GameVariant => typeof value === "string" && Object.hasOwn(GAME_VARIANTS, value);
