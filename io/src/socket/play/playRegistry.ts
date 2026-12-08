import { randomUUID } from "node:crypto";
import type { Namespace } from "socket.io";
import type { LastGame, PlayError, PlaySeat } from "@project/api-contract";
import { prisma } from "@project/db";
import { LiveMatch, type GameSetup, type LiveSeat, type MatchResult } from "./liveMatch.js";
import { pingOf } from "./latency.js";
import { persistMatch } from "./persistMatch.js";
import type { PlayableItem } from "./playItems.js";
import { runGuarded } from "../../utils/runGuarded.js";

/** The one game each user is in (SPEC 6.9: one active game per user). In memory on the io process. */
const matchByUser = new Map<string, LiveMatch>();
/** Each player's finished game, kept a while so a reconnect after the end still shows the result (SPEC 6.7). */
const finishedGameByUser = new Map<string, { game: LastGame; at: number }>();
const FINISHED_GAME_KEPT_MS = 10 * 60_000;

/** The game the user is playing; a game they left, or ran out of grace in, no longer counts. */
export function activeMatchOf(userId: string): LiveMatch | undefined {
  const match = matchByUser.get(userId);
  return match && !match.isFinished && !match.hasLeft(userId) ? match : undefined;
}

/** The user's latest game once they are out of it: still running without them, or finished lately. */
export function lastGameOf(userId: string): LastGame | null {
  const running = matchByUser.get(userId);
  if (running && !running.isFinished && running.hasLeft(userId)) return { matchId: running.id, result: null };
  const finished = finishedGameByUser.get(userId);
  return finished && Date.now() - finished.at < FINISHED_GAME_KEPT_MS ? finished.game : null;
}

function rememberFinished(userId: string, game: LastGame): void {
  for (const [otherId, kept] of finishedGameByUser) if (Date.now() - kept.at >= FINISHED_GAME_KEPT_MS) finishedGameByUser.delete(otherId);
  finishedGameByUser.set(userId, { game, at: Date.now() });
}

/**
 * What other players see of a user: name and picture, nothing a private profile hides (SPEC 10.10);
 * and, for the server only, the language the user's questions are asked in.
 */
export async function seatsFor(userIds: string[]): Promise<(PlaySeat & { language: string })[]> {
  const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, username: true, avatarUrl: true, language: true } });
  return userIds.flatMap((userId) => {
    const user = users.find((candidate) => candidate.id === userId);
    return user ? [{ userId, username: user.username, avatarUrl: user.avatarUrl, isGhost: false, language: user.language }] : [];
  });
}

/**
 * Starts a game for the seats and keeps it registered until it ends; `afterEnd` runs once it is
 * saved. Refused when the items cannot fill every round, or when a player is already in a game;
 * the registry is never overwritten. Each seat's latency credit uses the ping the server measured
 * at this moment (SPEC 6.2).
 */
export function startMatch(play: Namespace, game: GameSetup, seats: Omit<LiveSeat, "pingMs">[], items: PlayableItem[], rounds: number, afterEnd?: (result: MatchResult) => Promise<void>): LiveMatch | PlayError {
  if (rounds < 1 || items.length < rounds) return "pool-too-small";
  if (seats.some((seat) => !seat.isGhost && activeMatchOf(seat.userId))) return "in-another-game";
  const measured = seats.map((seat) => ({ ...seat, pingMs: pingOf(seat.userId) }));
  const match = new LiveMatch(randomUUID(), game, measured, items.slice(0, rounds), play, {
    persist: async (result) => {
      for (const userId of match.userIds) if (matchByUser.get(userId) === match) matchByUser.delete(userId);
      const rewards = await persistMatch(result);
      if (afterEnd) await runGuarded("after-match", () => afterEnd(result));
      return rewards;
    },
    ended: (userId, event) => {
      if (matchByUser.get(userId) === match) matchByUser.delete(userId);
      rememberFinished(userId, { matchId: match.id, result: event });
    },
  });
  for (const userId of match.userIds) matchByUser.set(userId, match);
  match.start();
  return match;
}
