import type { Namespace } from "socket.io";
import type { Track } from "@project/content-model";
import { blockedWithAnyone, prisma } from "@project/db";
import type { PlayError } from "@project/api-contract";
import { canMatch, GAME_MODES, GHOST_OFFER_AFTER_MS, LEAVE_WINDOW_MS, leaverCooldownMs } from "@project/match-engine";
import { logInfo } from "../../utils/logger.js";
import { runGuarded } from "../../utils/runGuarded.js";
import { revalidateSessions } from "../sessionRevalidation.js";
import { findRecording, startGhostGame } from "./ghostPractice.js";
import { pickPlayItems, poolHasEnough } from "./playItems.js";
import { seatsFor, startMatch } from "./playRegistry.js";

type Waiting = { userId: string; track: Track; rating: number; joinedAt: number };
const queue = new Map<string, Waiting>();
const TICK_MS = 1000;
const ROUNDS = GAME_MODES.ranked.rounds[0];

/** Whether recent leaves of ranked games still keep this player out of the queue (SPEC 6.7). */
async function inLeaverCooldown(userId: string): Promise<boolean> {
  const leaves = await prisma.matchParticipant.findMany({
    where: { userId, left: true, match: { mode: "RANKED", endedAt: { gte: new Date(Date.now() - LEAVE_WINDOW_MS) } } },
    orderBy: { match: { endedAt: "desc" } },
    select: { match: { select: { endedAt: true } } },
  });
  return leaves.length > 0 && leaves[0].match.endedAt.getTime() + leaverCooldownMs(leaves.length) > Date.now();
}

export async function joinRankedQueue(userId: string, track: Track): Promise<PlayError | null> {
  if (!(await poolHasEnough(track, "classic", ROUNDS))) return "pool-too-small";
  if (await inLeaverCooldown(userId)) return "cooldown";
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { rating: true } });
  queue.set(userId, { userId, track, rating: user?.rating ?? 1500, joinedAt: Date.now() });
  return null;
}

export function leaveRankedQueue(userId: string): void {
  queue.delete(userId);
}

/**
 * Starts a ranked game for two waiting players whose sessions are still valid (SPEC 6.9). Both
 * leave the queue only when the game started; a revoked player's connection is closed instead.
 */
async function startRankedPair(play: Namespace, first: Waiting, second: Waiting): Promise<boolean> {
  const userIds = [first.userId, second.userId];
  const [valid, seats, items] = await Promise.all([revalidateSessions(play, userIds), seatsFor(userIds), pickPlayItems(first.track, ROUNDS, userIds)]);
  if (!userIds.every((userId) => valid.has(userId) && queue.get(userId)?.track === first.track)) return false;
  const started = startMatch(play, { mode: "ranked", variant: "classic", track: first.track, roomCode: null }, seats, items, ROUNDS);
  if (typeof started === "string") {
    logInfo("[PLAY]", "ranked:not-started", { reason: started, track: first.track });
    return false;
  }
  for (const userId of userIds) queue.delete(userId);
  return true;
}

/** One pass over the queue: pairs who it can, then tells everyone still waiting how long they have waited. */
async function matchmakingTick(play: Namespace): Promise<void> {
  const now = Date.now();
  const waiting = [...queue.values()].sort((left, right) => left.joinedAt - right.joinedAt);
  const paired = new Set<string>();
  for (const first of waiting) {
    if (paired.has(first.userId)) continue;
    for (const second of waiting) {
      if (second.userId === first.userId || paired.has(second.userId) || second.track !== first.track) continue;
      if (!canMatch({ rating: first.rating, waitedMs: now - first.joinedAt }, { rating: second.rating, waitedMs: now - second.joinedAt }, await blockedWithAnyone(prisma, first.userId, [second.userId]))) continue;
      if (!(await startRankedPair(play, first, second))) continue;
      paired.add(first.userId).add(second.userId);
      break;
    }
  }
  for (const entry of queue.values()) {
    const waitedMs = now - entry.joinedAt;
    const ghostOffered = waitedMs >= GHOST_OFFER_AFTER_MS && (await findRecording(entry.userId, entry.track)) !== null;
    // The player may have left while the recording was looked up: a late status would bring the queue back.
    if (queue.get(entry.userId) !== entry) continue;
    play.to(`user:${entry.userId}`).emit("queue:status", { searching: true, waitedMs, ghostOffered });
  }
}

/**
 * Pairs waiting players of the same track inside each other's widening window, never across a
 * block (SPEC 6.3); reports the wait to each player and, after 25 seconds, offers a ghost if one exists.
 */
export function startRankedMatchmaking(play: Namespace): NodeJS.Timeout {
  let busy = false;
  return setInterval(() => {
    if (busy) return;
    busy = true;
    void runGuarded("ranked-matchmaking", () => matchmakingTick(play)).finally(() => {
      busy = false;
    });
  }, TICK_MS);
}

/** Moves a waiting player into a practice game against a recording (SPEC 6.4). */
export async function startGhostMatch(play: Namespace, userId: string): Promise<boolean> {
  const waiting = queue.get(userId);
  if (!waiting) return false;
  const started = await startGhostGame(play, userId, waiting.track, () => queue.has(userId));
  if (started) queue.delete(userId);
  return started;
}
