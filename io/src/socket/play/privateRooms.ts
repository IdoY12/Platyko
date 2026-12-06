import { randomInt } from "node:crypto";
import type { Namespace } from "socket.io";
import type { CreateRoomRequest, LobbyEvent, PlayError, RoomPreview } from "@project/api-contract";
import { blockedWithAnyone, prisma } from "@project/db";
import { GAME_VARIANTS, roomCode } from "@project/match-engine";
import { runGuarded } from "../../utils/runGuarded.js";
import { revalidateSessions } from "../sessionRevalidation.js";
import { pickPlayItems, poolHasEnough } from "./playItems.js";
import { seatsFor, startMatch } from "./playRegistry.js";
import { leaveRankedQueue } from "./rankedQueue.js";

type Member = { userId: string; ready: boolean; joinedAt: number };
/** `removed`: players the host removed; they cannot come back into this room. */
type Room = CreateRoomRequest & { code: string; hostId: string; members: Member[]; removed: Set<string>; lastActivity: number };

const rooms = new Map<string, Room>();
/** A lobby closes after 10 minutes without activity (SPEC 7.6). */
const IDLE_CLOSE_MS = 10 * 60_000;
const MIN_PLAYERS = 2;
/** Codes a user may try in vain before joining is refused for a while, so codes cannot be scanned (SPEC 7.6). */
const FAILED_JOINS_ALLOWED = 10;
const FAILED_JOIN_WINDOW_MS = 10 * 60_000;
const failedJoinsByUser = new Map<string, number[]>();

const cryptoRandom = () => randomInt(0, 1_000_000) / 1_000_000;

export function roomOf(userId: string): Room | undefined {
  return [...rooms.values()].find((room) => room.members.some((member) => member.userId === userId));
}

/** Sends the room's current state to everyone in it, also after one of them reconnects (SPEC 7.7). */
export async function broadcastLobby(play: Namespace, room: Room): Promise<void> {
  room.lastActivity = Date.now();
  const seats = await seatsFor(room.members.map((member) => member.userId));
  const lobby: LobbyEvent = { code: room.code, hostId: room.hostId, track: room.track, variant: room.variant, rounds: room.rounds, maxPlayers: room.maxPlayers, players: seats.map((seat) => ({ ...seat, ready: room.members.find((member) => member.userId === seat.userId)?.ready ?? false })) };
  for (const member of room.members) play.to(`user:${member.userId}`).emit("room:lobby", lobby);
}

/** A room only opens when the track has an item for every round of its variant (SPEC 12.4). */
export async function createRoom(play: Namespace, hostId: string, settings: CreateRoomRequest): Promise<{ code: string } | { error: PlayError }> {
  if (!(await poolHasEnough(settings.track, settings.variant, settings.rounds))) return { error: "pool-too-small" };
  let code = roomCode(cryptoRandom);
  while (rooms.has(code)) code = roomCode(cryptoRandom);
  const room: Room = { ...settings, code, hostId, members: [{ userId: hostId, ready: false, joinedAt: Date.now() }], removed: new Set(), lastActivity: Date.now() };
  rooms.set(code, room);
  leaveRankedQueue(hostId);
  await broadcastLobby(play, room);
  return { code };
}

/** Whether the user tried too many codes in vain lately; each refused code counts once. */
function joinAttemptsExhausted(userId: string, failedNow: boolean): boolean {
  const recent = (failedJoinsByUser.get(userId) ?? []).filter((at) => Date.now() - at < FAILED_JOIN_WINDOW_MS);
  if (failedNow) recent.push(Date.now());
  if (recent.length === 0) failedJoinsByUser.delete(userId);
  else failedJoinsByUser.set(userId, recent);
  return recent.length > FAILED_JOINS_ALLOWED;
}

/**
 * The room a user may see or enter by its code, or why not. A room the host removed them from, or
 * one with a player either of them blocked, looks like no room at all, so nothing is given away.
 */
async function openRoomFor(userId: string, code: string): Promise<Room | PlayError> {
  if (joinAttemptsExhausted(userId, false)) return "too-many-attempts";
  const room = rooms.get(code);
  const others = room?.members.map((member) => member.userId).filter((memberId) => memberId !== userId) ?? [];
  if (!room || room.removed.has(userId) || (await blockedWithAnyone(prisma, userId, others))) {
    return joinAttemptsExhausted(userId, true) ? "too-many-attempts" : "room-not-found";
  }
  return room;
}

/** A room's settings before joining it, for the link preview (SPEC 7.6). */
export async function peekRoom(userId: string, code: string): Promise<RoomPreview | PlayError> {
  const room = await openRoomFor(userId, code);
  if (typeof room === "string") return room;
  return { code: room.code, track: room.track, variant: room.variant, rounds: room.rounds, players: room.members.length, maxPlayers: room.maxPlayers };
}

export async function joinRoom(play: Namespace, userId: string, code: string): Promise<PlayError | null> {
  const room = await openRoomFor(userId, code);
  if (typeof room === "string") return room;
  if (room.members.some((member) => member.userId === userId)) return null;
  if (roomOf(userId)) return "in-another-game";
  if (room.members.length >= room.maxPlayers) return "room-full";
  room.members.push({ userId, ready: false, joinedAt: Date.now() });
  leaveRankedQueue(userId);
  await broadcastLobby(play, room);
  return null;
}

export async function setReady(play: Namespace, userId: string, ready: boolean): Promise<void> {
  const room = roomOf(userId);
  const member = room?.members.find((candidate) => candidate.userId === userId);
  if (!room || !member) return;
  member.ready = ready;
  await broadcastLobby(play, room);
}

/** Leaving hands the host role to the player who has been there longest; an empty room closes. */
export async function leaveRoom(play: Namespace, userId: string): Promise<void> {
  const room = roomOf(userId);
  if (!room) return;
  room.members = room.members.filter((member) => member.userId !== userId);
  play.to(`user:${userId}`).emit("room:closed", { code: room.code });
  if (room.members.length === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === userId) room.hostId = [...room.members].sort((left, right) => left.joinedAt - right.joinedAt)[0].userId;
  await broadcastLobby(play, room);
}

/** The host removes a player of their own room, who cannot come back into it. */
export async function kickFromRoom(play: Namespace, hostId: string, userId: string): Promise<PlayError | null> {
  const room = roomOf(hostId);
  if (!room || room.hostId !== hostId) return "not-host";
  if (userId === hostId || !room.members.some((member) => member.userId === userId)) return null;
  room.removed.add(userId);
  await leaveRoom(play, userId);
  return null;
}

/**
 * The host starts once at least two players are in and everyone is ready, each with a session that
 * is still valid (SPEC 7.8); the room stays open when the game cannot start.
 */
export async function startRoom(play: Namespace, hostId: string): Promise<PlayError | null> {
  const room = roomOf(hostId);
  if (!room || room.hostId !== hostId) return "not-host";
  const enoughReady = () => room.members.length >= MIN_PLAYERS && room.members.every((member) => member.ready);
  if (!enoughReady()) return "not-enough-players";
  const userIds = room.members.map((member) => member.userId);
  const [valid, seats, items] = await Promise.all([revalidateSessions(play, userIds), seatsFor(userIds), pickPlayItems(room.track, room.rounds, userIds, GAME_VARIANTS[room.variant].format)]);
  // The lobby may have changed while the items were read.
  if (rooms.get(room.code) !== room || room.hostId !== hostId) return "not-host";
  if (!enoughReady() || userIds.some((userId) => !valid.has(userId)) || room.members.some((member) => !userIds.includes(member.userId))) return "not-enough-players";
  const game = { mode: "room" as const, variant: room.variant, track: room.track, roomCode: room.code };
  const started = startMatch(play, game, seats, items, room.rounds, (result) => reopenRoom(play, room, result.state.players));
  if (typeof started === "string") return started;
  rooms.delete(room.code);
  return null;
}

/**
 * After a room's game, the same room opens again for everyone who stayed, nobody ready, so the
 * results screen can lead "back to lobby" (SPEC 7.6). The host stays host if they stayed.
 */
async function reopenRoom(play: Namespace, room: Room, players: { id: string; left: boolean }[]): Promise<void> {
  const stayed = room.members.filter((member) => players.some((player) => player.id === member.userId && !player.left) && !roomOf(member.userId));
  if (stayed.length === 0 || rooms.has(room.code)) return;
  const hostId = stayed.some((member) => member.userId === room.hostId) ? room.hostId : stayed[0].userId;
  const reopened: Room = { ...room, hostId, members: stayed.map((member) => ({ ...member, ready: false })), lastActivity: Date.now() };
  rooms.set(room.code, reopened);
  await broadcastLobby(play, reopened);
}

/** Closes lobbies nobody touched for ten minutes. */
export function startRoomJanitor(play: Namespace): NodeJS.Timeout {
  return setInterval(
    () =>
      void runGuarded("room-janitor", () => {
        for (const room of [...rooms.values()]) {
          if (Date.now() - room.lastActivity < IDLE_CLOSE_MS) continue;
          rooms.delete(room.code);
          for (const member of room.members) play.to(`user:${member.userId}`).emit("room:closed", { code: room.code });
        }
      }),
    60_000,
  );
}
