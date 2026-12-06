import { AppState, type NativeEventSubscription } from "react-native";
import { io, type Socket } from "socket.io-client";
import type {
  AnswerResultEvent,
  CreateRoomRequest,
  InviteClosedEvent,
  InviteEvent,
  LobbyEvent,
  MatchEndEvent,
  MatchStartEvent,
  PlayError,
  PlaySyncEvent,
  PoolSizes,
  PresenceEvent,
  Reaction,
  ReactionEvent,
  QueueStatusEvent,
  RoundEndEvent,
  RoundProgressEvent,
  RoundStartEvent,
  RoomPreview,
  SubmitPlayAnswer,
} from "@project/api-contract";
import type { Track } from "@project/content-model";
import { PLAY_SOCKET_URL } from "@/config/network";
import store from "@/redux/store";
import UserService from "@/services/auth-aware/UserService";
import {
  answerResult,
  inviteClosed,
  inviteReceived,
  invitesListed,
  lobbyChanged,
  matchEnded,
  matchStarted,
  playerLeft,
  poolSizesChanged,
  presenceSnapshot,
  presenceUpdated,
  queueStatus,
  reactionReceived,
  roundEnded,
  roundProgress,
  roundStarted,
  setConnected,
  syncedWithServer,
} from "@/redux/play-slice";

let socket: Socket | null = null;
let appStateSubscription: NativeEventSubscription | null = null;
/** The track being searched, so a reconnect can rejoin the queue the server dropped. */
let queuedTrack: Track | null = null;
/** The last answer the server has not acknowledged; resent on reconnect (the server never counts an attempt twice). */
let unacknowledgedAnswer: SubmitPlayAnswer | null = null;
/** Handshakes refused in a row: the first is retried at once, later ones after a pause. */
let refusalsInARow = 0;
const REPLY_TIMEOUT_MS = 8000;
const ANSWER_TIMEOUT_MS = 4000;
const RETRY_AFTER_REFUSAL_MS = 5000;
/** SPEC 12.4: an app in the background this long counts as disconnected; the game's grace starts. */
const BACKGROUND_DISCONNECT_MS = 5000;
/** A token this close to its expiry is renewed before a handshake, so the handshake is not refused. */
const TOKEN_RENEW_MARGIN_MS = 15_000;

/** When an access token expires, in milliseconds; null when it cannot be read. */
function tokenExpiresAt(token: string): number | null {
  try {
    const base64 = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))) as { exp?: unknown };
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * The access token for a handshake (SPEC 7.8 checks it on every connection). An expired one is
 * renewed first: any authenticated request renews it, or signs out when the session is gone.
 */
async function handshakeToken(): Promise<string> {
  const current = store.getState().session.accessToken ?? "";
  const expiresAt = tokenExpiresAt(current);
  if (current && expiresAt !== null && expiresAt - Date.now() > TOKEN_RENEW_MARGIN_MS) return current;
  await new UserService().getMe().catch(() => undefined);
  return store.getState().session.accessToken ?? "";
}

/**
 * socket.io does not retry a handshake the server refused (most often a token that expired) or a
 * connection the server closed (a revoked session). Try again with a renewed token, unless this
 * connection was closed meanwhile; the first time at once, then after a pause.
 */
function retryAfterRefusal(created: Socket): void {
  const delayMs = refusalsInARow === 0 ? 0 : RETRY_AFTER_REFUSAL_MS;
  refusalsInARow += 1;
  setTimeout(() => {
    if (socket !== created || !store.getState().session.isAuthenticated) return;
    // Any authenticated request renews the session, or signs out when it was revoked (which closes this connection).
    void new UserService()
      .getMe()
      .catch(() => undefined)
      .finally(() => socket === created && store.getState().session.isAuthenticated && created.connect());
  }, delayMs);
}

/**
 * The OS may freeze a backgrounded app's connection without closing it (SPEC 12.4): after five
 * seconds away the app disconnects, and on return opens a fresh connection, so the server
 * resends the whole game instead of the app trusting a dead socket.
 */
function watchAppState(created: Socket): NativeEventSubscription {
  let backgroundedAt: number | null = null;
  let disconnectTimer: ReturnType<typeof setTimeout> | undefined;
  return AppState.addEventListener("change", (next) => {
    if (next === "background" && backgroundedAt === null) {
      backgroundedAt = Date.now();
      disconnectTimer = setTimeout(() => created.disconnect(), BACKGROUND_DISCONNECT_MS);
      return;
    }
    if (next !== "active" || backgroundedAt === null) return;
    clearTimeout(disconnectTimer);
    const awayMs = Date.now() - backgroundedAt;
    backgroundedAt = null;
    if (awayMs >= BACKGROUND_DISCONNECT_MS && created.connected) created.disconnect();
    if (socket === created && !created.connected) created.connect();
  });
}

/** Sends an answer and resolves to the server's verdict; rejects when no acknowledgement came in time. */
async function sendAnswer(created: Socket, submission: SubmitPlayAnswer): Promise<AnswerResultEvent> {
  unacknowledgedAnswer = submission;
  const result = (await created.timeout(ANSWER_TIMEOUT_MS).emitWithAck("match:answer", submission)) as AnswerResultEvent;
  if (unacknowledgedAnswer === submission) unacknowledgedAnswer = null;
  return result;
}

/** The one `/play` connection of the signed-in learner; it presents a valid token on every (re)connect. */
function playSocket(): Socket {
  if (socket) {
    if (!socket.active) socket.connect();
    return socket;
  }
  const created = io(PLAY_SOCKET_URL, { transports: ["websocket"], auth: (send) => void handshakeToken().then((token) => send({ token })) });
  const { dispatch } = store;
  created.on("connect", () => {
    refusalsInARow = 0;
    dispatch(setConnected(true));
    if (queuedTrack && store.getState().play.queue?.searching) created.emit("queue:join", { track: queuedTrack });
    // An answer that may have been lost in the drop: the server judges it if its round is still open.
    if (unacknowledgedAnswer && unacknowledgedAnswer.matchId === store.getState().play.match?.matchId) void sendAnswer(created, unacknowledgedAnswer).catch(() => undefined);
    // The inbox is read again on every connection: invitations may have arrived while offline.
    void request("invite:list").then((reply) => dispatch(invitesListed(reply.invites ?? [])), () => undefined);
  });
  // The server times this echo for the latency credit (SPEC 7.2); answering at once is all it needs.
  created.on("play:ping", (echo?: () => void) => echo?.());
  created.on("presence:snapshot", (events: PresenceEvent[]) => dispatch(presenceSnapshot(events)));
  created.on("presence:update", (event: PresenceEvent) => dispatch(presenceUpdated(event)));
  created.on("invite:received", (event: InviteEvent) => dispatch(inviteReceived(event)));
  created.on("invite:closed", (event: InviteClosedEvent) => dispatch(inviteClosed(event.inviteId)));
  created.on("play:sync", (event: PlaySyncEvent) => dispatch(syncedWithServer(event)));
  created.on("play:pools", (sizes: PoolSizes) => dispatch(poolSizesChanged(sizes)));
  created.on("disconnect", (reason: Socket.DisconnectReason) => {
    dispatch(setConnected(false));
    if (reason === "io server disconnect") retryAfterRefusal(created);
  });
  created.on("connect_error", () => {
    if (!created.active) retryAfterRefusal(created);
  });
  created.on("queue:status", (event: QueueStatusEvent) => dispatch(queueStatus(event)));
  created.on("room:lobby", (event: LobbyEvent) => dispatch(lobbyChanged(event)));
  created.on("room:closed", () => dispatch(lobbyChanged(null)));
  created.on("match:start", (event: MatchStartEvent) => dispatch(matchStarted(event)));
  created.on("round:start", (event: RoundStartEvent) => dispatch(roundStarted(event)));
  created.on("round:progress", (event: RoundProgressEvent) => dispatch(roundProgress(event)));
  created.on("answer:result", (event: AnswerResultEvent) => dispatch(answerResult(event)));
  created.on("round:end", (event: RoundEndEvent) => dispatch(roundEnded(event)));
  created.on("match:reaction", (event: ReactionEvent) => dispatch(reactionReceived(event)));
  created.on("match:player-left", (event: { userId: string }) => dispatch(playerLeft(event.userId)));
  created.on("match:end", (event: MatchEndEvent) => dispatch(matchEnded(event)));
  socket = created;
  appStateSubscription = watchAppState(created);
  return created;
}

type Reply = { ok?: boolean; code?: string; error?: PlayError | null; inviteId?: string; expiresAt?: number; invites?: InviteEvent[]; room?: RoomPreview };

/** Sends a request and waits for the server's acknowledgement. */
function request(event: string, payload: unknown = {}): Promise<Reply> {
  return playSocket().timeout(REPLY_TIMEOUT_MS).emitWithAck(event, payload) as Promise<Reply>;
}

export const playService = {
  connect: () => void playSocket(),
  disconnect: () => {
    appStateSubscription?.remove();
    appStateSubscription = null;
    unacknowledgedAnswer = null;
    socket?.disconnect();
    socket = null;
  },
  joinQueue: (track: Track) => {
    queuedTrack = track;
    return request("queue:join", { track });
  },
  leaveQueue: () => {
    queuedTrack = null;
    playSocket().emit("queue:leave");
  },
  playGhost: () => request("queue:ghost"),
  createRoom: (settings: CreateRoomRequest) => request("room:create", settings),
  peekRoom: (code: string) => request("room:peek", { code }),
  joinRoom: (code: string) => request("room:join", { code }),
  setReady: (ready: boolean) => playSocket().emit("room:ready", { ready }),
  leaveRoom: () => playSocket().emit("room:leave"),
  kick: (userId: string) => request("room:kick", { userId }),
  startRoom: () => request("room:start"),
  answer: (submission: SubmitPlayAnswer) => sendAnswer(playSocket(), submission),
  leaveMatch: () => playSocket().emit("match:leave"),
  react: (reaction: Reaction) => playSocket().emit("match:react", { reaction }),
  inviteToDuel: (userId: string, track: Track) => request("invite:duel", { userId, track }),
  inviteToRoom: (userId: string) => request("invite:room", { userId }),
  cancelInvite: () => playSocket().emit("invite:cancel"),
  answerInvite: (inviteId: string, accept: boolean) => request("invite:answer", { inviteId, accept }),
};

/**
 * Development only: a fast refresh runs this module again. The connection of the replaced copy, and
 * its retry timer, must close with it; left running, its requests refresh the session with their own
 * single-flight guard, and two refreshes with one token revoke the session as a reuse.
 */
(module as { hot?: { dispose: (callback: () => void) => void } }).hot?.dispose(() => playService.disconnect());
