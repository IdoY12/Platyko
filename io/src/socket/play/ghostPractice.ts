import type { Namespace } from "socket.io";
import type { Track } from "@project/content-model";
import { prisma } from "@project/db";
import type { GhostScript } from "./liveMatch.js";
import { loadPlayItems } from "./playItems.js";
import { seatsFor, startMatch } from "./playRegistry.js";

/**
 * The latest real ranked game of the track by another player who did not leave, with its items; a
 * game with an anti-cheat flag is never replayed. Null when there is none, or when a recorded round
 * lost its item: no faithful replay (SPEC 6.4).
 */
export async function findRecording(userId: string, track: Track) {
  const recording = await prisma.matchParticipant.findFirst({
    where: { userId: { not: userId }, isGhost: false, left: false, match: { mode: "RANKED", track, antiCheatFlags: { none: {} } } },
    orderBy: { match: { endedAt: "desc" } },
    select: { id: true, userId: true, answers: true, match: { select: { itemIds: true } } },
  });
  if (!recording?.userId) return null;
  const items = await loadPlayItems(recording.match.itemIds);
  const ordered = recording.match.itemIds.flatMap((itemId) => items.filter((item) => item.id === itemId));
  if (ordered.length !== recording.match.itemIds.length) return null;
  return { participantId: recording.id, recordedUserId: recording.userId, answers: recording.answers as GhostScript["answers"], items: ordered };
}

/**
 * A practice game against a recording: the same items, that player's answers and times; clearly
 * labelled, unrated, participation XP only. False when it could not start.
 */
export async function startGhostGame(play: Namespace, userId: string, track: Track, stillWaiting: () => boolean): Promise<boolean> {
  const recording = await findRecording(userId, track);
  if (!recording) return false;
  const [human] = await seatsFor([userId]);
  const [recorded] = await seatsFor([recording.recordedUserId]);
  if (!human || !recorded || !stillWaiting()) return false;
  const ghost: GhostScript = { participantId: recording.participantId, answers: recording.answers };
  const started = startMatch(play, { mode: "ghost", variant: "classic", track, roomCode: null }, [
    human,
    { ...recorded, userId: `ghost:${recording.participantId}`, isGhost: true, ghost },
  ], recording.items, recording.items.length);
  return typeof started !== "string";
}
