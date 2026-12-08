import type { Namespace, Server } from "socket.io";
import { REACTIONS, type PlayError, type PlaySyncEvent, type Reaction } from "@project/api-contract";
import { GAME_MODES, isGameVariant, isRoomCode } from "@project/match-engine";
import { TRACKS, type ItemAnswer, type Track } from "@project/content-model";
import { isThrottled } from "../../utils/socketThrottle.js";
import { logError, logInfo } from "../../utils/logger.js";
import { runGuarded } from "../../utils/runGuarded.js";
import { attachSocketAuthentication, type AuthenticatedSocket } from "../authenticateSocket.js";
import { hasValidSession, startSessionRevalidation } from "../sessionRevalidation.js";
import { activeMatchOf, lastGameOf } from "./playRegistry.js";
import { broadcastLobby, createRoom, joinRoom, kickFromRoom, leaveRoom, peekRoom, roomOf, setReady, startRoom, startRoomJanitor } from "./privateRooms.js";
import { joinRankedQueue, leaveRankedQueue, startGhostMatch, startRankedMatchmaking } from "./rankedQueue.js";
import { answerInvite, cancelDuelInvites, inviteToDuel, inviteToRoom, openInvitesFor } from "./gameInvites.js";
import { poolSizes } from "./playItems.js";
import { isOnline, presenceSnapshotFor, startPresenceSweep } from "./presence.js";
import { startLatencyProbe } from "./latency.js";

/** A lobby keeps a disconnected player this long (SPEC 6.7). */
const LOBBY_GRACE_MS = 15_000;
const MIN_EVENT_INTERVAL_MS = 150;
const REACTION_INTERVAL_MS = 2000;
const UNAVAILABLE: { error: PlayError } = { error: "unavailable" };

const isTrack = (value: unknown): value is Track => typeof value === "string" && (TRACKS as readonly string[]).includes(value);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const ANSWER_KINDS = ["option", "text", "order", "outputOrder", "blanks", "bugFix"];

/** Accepts only the answer shapes the shared checker knows, with sane sizes. */
function isAnswer(value: unknown): value is ItemAnswer {
  if (!isRecord(value) || typeof value.kind !== "string" || !ANSWER_KINDS.includes(value.kind)) return false;
  return JSON.stringify(value).length < 4000;
}

/** What a (re)connected player is told first: what the server still holds for them (SPEC 6.7). */
function syncFor(userId: string): PlaySyncEvent {
  return { inMatch: activeMatchOf(userId) !== undefined, inRoom: roomOf(userId) !== undefined, lastGame: activeMatchOf(userId) ? null : lastGameOf(userId) };
}

/**
 * The `/play` namespace (SPEC 6.1, 6.2, 6.3, 6.6, 6.7, 6.9): ranked queue with ghost practice, private rooms, and the
 * game itself. Each user joins a room named after them, so a reconnect on a new socket keeps
 * receiving their game. Every payload is checked; anything malformed is ignored. No handler, loop
 * or timer can take the server down: each one runs guarded and a failed request is answered.
 */
export function attachPlayNamespace(io: Server): Namespace {
  const play = io.of("/play");
  attachSocketAuthentication(play, "[PLAY]");
  startRankedMatchmaking(play);
  startRoomJanitor(play);
  startPresenceSweep(play);
  startSessionRevalidation(play);
  const lobbyGrace = new Map<string, NodeJS.Timeout>();
  const clearLobbyGrace = (userId: string) => {
    clearTimeout(lobbyGrace.get(userId));
    lobbyGrace.delete(userId);
  };

  play.on("connection", (socket: AuthenticatedSocket) => {
    const userId = socket.data.authenticatedUserId ?? "";
    const stopLatencyProbe = startLatencyProbe(socket, userId);
    void socket.join(`user:${userId}`);
    clearLobbyGrace(userId);
    void runGuarded("connection", async () => {
      activeMatchOf(userId)?.reconnected(userId);
      socket.emit("play:sync", syncFor(userId));
      const room = roomOf(userId);
      if (room) await broadcastLobby(play, room);
      socket.emit("play:pools", await poolSizes());
      socket.emit("presence:snapshot", await presenceSnapshotFor(play, userId));
    });
    logInfo("[PLAY]", "socket:connected", { userId });

    const on = (event: string, handler: (payload: unknown, reply: (response: unknown) => void) => unknown) =>
      socket.on(event, (payload: unknown, ack?: unknown) => {
        if (isThrottled(socket, event, MIN_EVENT_INTERVAL_MS)) return;
        const reply = typeof ack === "function" ? (ack as (response: unknown) => void) : () => undefined;
        void Promise.resolve()
          .then(() => handler(payload, reply))
          .catch((error: unknown) => {
            logError("[PLAY]", error, { context: event });
            reply(UNAVAILABLE);
          });
      });
    const busy = () => activeMatchOf(userId) !== undefined || roomOf(userId) !== undefined;
    /** Entering a queue, room or game ends every other way into a game (SPEC 6.9: one at a time). */
    const enteredGame = () => cancelDuelInvites(play, userId);

    on("queue:join", async (payload, reply) => {
      if (!isRecord(payload) || !isTrack(payload.track)) return;
      if (busy()) return reply({ error: "in-another-game" });
      if (!(await hasValidSession(play, userId))) return;
      const refused = await joinRankedQueue(userId, payload.track);
      if (!refused) await enteredGame();
      reply(refused ? { error: refused } : { ok: true });
    });
    on("queue:leave", () => leaveRankedQueue(userId));
    on("queue:ghost", async (_payload, reply) => reply({ ok: await startGhostMatch(play, userId) }));

    on("room:create", async (payload, reply) => {
      const rounds = Number(isRecord(payload) ? payload.rounds : NaN);
      const maxPlayers = Number(isRecord(payload) ? payload.maxPlayers : NaN);
      const { players, rounds: allowedRounds } = GAME_MODES.room;
      if (!isRecord(payload) || !isTrack(payload.track) || !(allowedRounds as readonly number[]).includes(rounds) || maxPlayers < players[0] || maxPlayers > players[1]) return;
      const variant = payload.variant === undefined ? "classic" : payload.variant;
      if (!isGameVariant(variant)) return;
      if (busy()) return reply({ error: "in-another-game" });
      if (!(await hasValidSession(play, userId))) return;
      const created = await createRoom(play, userId, { track: payload.track, variant, rounds, maxPlayers });
      if ("code" in created) await enteredGame();
      reply(created);
    });
    const roomCodeOf = (payload: unknown) => (isRecord(payload) && typeof payload.code === "string" && isRoomCode(payload.code.toUpperCase()) ? payload.code.toUpperCase() : null);
    on("room:peek", async (payload, reply) => {
      const code = roomCodeOf(payload);
      const preview = code ? await peekRoom(userId, code) : "room-not-found";
      reply(typeof preview === "string" ? { error: preview } : { room: preview });
    });
    on("room:join", async (payload, reply) => {
      const code = roomCodeOf(payload);
      if (!code) return reply({ error: "room-not-found" });
      if (activeMatchOf(userId)) return reply({ error: "in-another-game" });
      if (!(await hasValidSession(play, userId))) return;
      const error = await joinRoom(play, userId, code);
      if (!error) await enteredGame();
      reply(error ? { error } : { ok: true });
    });
    on("room:ready", (payload) => (isRecord(payload) && typeof payload.ready === "boolean" ? setReady(play, userId, payload.ready) : undefined));
    on("room:leave", () => leaveRoom(play, userId));
    on("room:kick", async (payload, reply) => (isRecord(payload) && typeof payload.userId === "string" ? reply({ error: await kickFromRoom(play, userId, payload.userId) }) : undefined));
    on("room:start", async (_payload, reply) => reply({ error: await startRoom(play, userId) }));

    on("match:answer", (payload, reply) => {
      if (!isRecord(payload) || typeof payload.matchId !== "string" || typeof payload.round !== "number" || typeof payload.attempt !== "number" || !isAnswer(payload.answer)) return;
      const match = activeMatchOf(userId);
      reply(match?.id === payload.matchId ? match.answer(userId, payload.round, payload.attempt, payload.answer) : { round: payload.round, outcome: "closed", points: 0, responseMs: null });
    });
    on("match:leave", () => activeMatchOf(userId)?.leave(userId));
    on("match:react", (payload) => {
      // At most one reaction every two seconds, on top of the general event limit.
      if (!isRecord(payload) || !(REACTIONS as readonly unknown[]).includes(payload.reaction) || isThrottled(socket, "match:react:cooldown", REACTION_INTERVAL_MS)) return;
      activeMatchOf(userId)?.react(userId, payload.reaction as Reaction);
    });

    on("invite:duel", async (payload, reply) => {
      if (!isRecord(payload) || typeof payload.userId !== "string" || !isTrack(payload.track)) return;
      reply(await inviteToDuel(play, userId, payload.userId, payload.track));
    });
    on("invite:room", async (payload, reply) => (isRecord(payload) && typeof payload.userId === "string" ? reply({ error: await inviteToRoom(play, userId, payload.userId) }) : undefined));
    on("invite:cancel", () => cancelDuelInvites(play, userId));
    on("invite:list", async (_payload, reply) => reply({ invites: await openInvitesFor(userId) }));
    on("invite:answer", async (payload, reply) => {
      if (!isRecord(payload) || typeof payload.inviteId !== "string" || typeof payload.accept !== "boolean") return;
      if (payload.accept && !(await hasValidSession(play, userId))) return;
      reply({ error: await answerInvite(play, userId, payload.inviteId, payload.accept) });
    });

    // Only the user's last connection going away counts: an old socket of a phone that already
    // reconnected, or a second device, must not forfeit a game the player is still in (SPEC 6.7).
    socket.on("disconnect", () =>
      void runGuarded("disconnect", () => {
        stopLatencyProbe();
        if (isOnline(play, userId)) return;
        leaveRankedQueue(userId);
        activeMatchOf(userId)?.disconnected(userId);
        clearLobbyGrace(userId);
        if (roomOf(userId)) lobbyGrace.set(userId, setTimeout(() => void runGuarded("lobby-grace", () => leaveRoom(play, userId)), LOBBY_GRACE_MS));
      }),
    );
  });
  return play;
}
