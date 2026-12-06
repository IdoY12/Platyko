import { randomUUID } from "node:crypto";
import type { Namespace } from "socket.io";
import type { PlaySeat } from "@project/api-contract";
import type { Item } from "@project/content-model";
import { prisma } from "@project/db";
import { LiveMatch, type GameSetup, type LiveSeat, type MatchResult } from "./liveMatch.js";
import { pingOf } from "./latency.js";
import { persistMatch } from "./persistMatch.js";

/** The one game each user is in (SPEC 7.8: one active game per user). In memory on the io process. */
const matchByUser = new Map<string, LiveMatch>();

export function activeMatchOf(userId: string): LiveMatch | undefined {
  const match = matchByUser.get(userId);
  return match && !match.isFinished ? match : undefined;
}

/** What other players see of a user. */
export async function seatsFor(userIds: string[]): Promise<PlaySeat[]> {
  const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, username: true, avatarUrl: true, level: true } });
  return userIds.flatMap((userId) => {
    const user = users.find((candidate) => candidate.id === userId);
    return user ? [{ userId, username: user.username, avatarUrl: user.avatarUrl, level: user.level, isGhost: false }] : [];
  });
}

/**
 * Starts a game for the seats and keeps it registered until it ends; `afterEnd` runs once it is
 * saved. Each seat's latency credit uses the ping the server measured at this moment (SPEC 7.2).
 */
export function startMatch(play: Namespace, game: GameSetup, seats: Omit<LiveSeat, "pingMs">[], items: Item[], afterEnd?: (result: MatchResult) => Promise<void>): LiveMatch {
  const measured = seats.map((seat) => ({ ...seat, pingMs: pingOf(seat.userId) }));
  const match = new LiveMatch(randomUUID(), game, measured, items, play, async (result) => {
    for (const userId of match.userIds) if (matchByUser.get(userId) === match) matchByUser.delete(userId);
    const rewards = await persistMatch(result);
    await afterEnd?.(result);
    return rewards;
  });
  for (const userId of match.userIds) matchByUser.set(userId, match);
  match.start();
  return match;
}
