import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AppLink } from "@/config/appLinks";
import type {
  AnswerResultEvent,
  InviteEvent,
  LobbyEvent,
  MatchEndEvent,
  MatchStartEvent,
  PlaySyncEvent,
  PoolSizes,
  PresenceEvent,
  PresenceStatus,
  ReactionEvent,
  QueueStatusEvent,
  RoundEndEvent,
  RoundProgressEvent,
  RoundStartEvent,
} from "@project/api-contract";

/** A duel invitation this learner sent and is waiting on. */
export type OutgoingInvite = { inviteId: string; username: string; expiresAt: number };
/** Why the game the app showed is gone: the server restarted, or the player was away past the grace (SPEC 6.7). */
type Interruption = "server-restarted" | "removed";

/**
 * Multiplayer as the server tells it (SPEC 6.1, 6.2, 6.3, 6.6, 6.7). Nothing here is persisted: a game lives on
 * the io server, which sends the whole picture again after a reconnect.
 */
type PlayState = {
  connected: boolean;
  queue: QueueStatusEvent | null;
  lobby: LobbyEvent | null;
  match: MatchStartEvent | null;
  round: RoundStartEvent | null;
  progress: RoundProgressEvent | null;
  lastAnswer: AnswerResultEvent | null;
  roundEnd: RoundEndEvent | null;
  end: MatchEndEvent | null;
  leftUserIds: string[];
  /** The game the app was showing is gone; the Play tab says why, once. */
  interruption: Interruption | null;
  /** Items per track and variant, from the server: a game needs one per round. Null until it says. */
  poolSizes: PoolSizes | null;
  /** Open invitations to this learner, newest first (the inbox, SPEC 5.6). */
  invites: InviteEvent[];
  outgoingInvite: OutgoingInvite | null;
  /** Friends who share their status and are not offline. */
  presence: Record<string, PresenceStatus>;
  /** A room or friend link opened before it could be acted on (a guest signs in first). */
  pendingLink: AppLink | null;
  /** Each player's latest reaction in the running game, with when it arrived. */
  reactions: Record<string, { reaction: ReactionEvent["reaction"]; at: number }>;
};

const initialState: PlayState = {
  connected: false,
  queue: null,
  lobby: null,
  match: null,
  round: null,
  progress: null,
  lastAnswer: null,
  roundEnd: null,
  end: null,
  leftUserIds: [],
  interruption: null,
  poolSizes: null,
  invites: [],
  outgoingInvite: null,
  presence: {},
  pendingLink: null,
  reactions: {},
};

/** Leaving a game keeps what belongs to the connection, not to the game, and a room reopened after it. */
const afterGame = (state: PlayState): PlayState => ({ ...initialState, connected: state.connected, invites: state.invites, presence: state.presence, lobby: state.lobby, pendingLink: state.pendingLink, poolSizes: state.poolSizes });

const playSlice = createSlice({
  name: "play",
  initialState,
  reducers: {
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.connected = action.payload;
    },
    queueStatus: (state, action: PayloadAction<QueueStatusEvent | null>) => {
      state.queue = action.payload;
      if (action.payload) state.interruption = null;
    },
    lobbyChanged: (state, action: PayloadAction<LobbyEvent | null>) => {
      state.lobby = action.payload;
      if (action.payload) state.interruption = null;
    },
    /**
     * After a reconnect: drop a game or room the server no longer holds. A game that ended during
     * the drop shows its real result; one that went on without the player says so (SPEC 6.7).
     */
    syncedWithServer: (state, action: PayloadAction<PlaySyncEvent>) => {
      const { inRoom, inMatch, lastGame } = action.payload;
      if (!inRoom) state.lobby = null;
      if (inMatch || !state.match || state.end) return;
      const sameGame = lastGame?.matchId === state.match.matchId;
      if (sameGame && lastGame.result) {
        state.end = lastGame.result;
        return;
      }
      return { ...afterGame(state), queue: state.queue, interruption: sameGame ? "removed" : "server-restarted" };
    },
    poolSizesChanged: (state, action: PayloadAction<PoolSizes>) => {
      state.poolSizes = action.payload;
    },
    /** A new game, or the same one again after a reconnect. */
    matchStarted: (state, action: PayloadAction<MatchStartEvent>) => {
      const sameGame = state.match?.matchId === action.payload.matchId;
      Object.assign(state, { queue: null, lobby: null, match: action.payload, end: null, interruption: null, outgoingInvite: null }, sameGame ? {} : { round: null, progress: null, lastAnswer: null, roundEnd: null, leftUserIds: [], reactions: {} });
    },
    roundStarted: (state, action: PayloadAction<RoundStartEvent>) => {
      Object.assign(state, { round: action.payload, progress: null, lastAnswer: null, roundEnd: null });
    },
    roundProgress: (state, action: PayloadAction<RoundProgressEvent>) => {
      state.progress = action.payload;
    },
    answerResult: (state, action: PayloadAction<AnswerResultEvent>) => {
      state.lastAnswer = action.payload;
    },
    roundEnded: (state, action: PayloadAction<RoundEndEvent>) => {
      state.roundEnd = action.payload;
    },
    playerLeft: (state, action: PayloadAction<string>) => {
      state.leftUserIds.push(action.payload);
    },
    /** Only the game on screen: a game the player was removed from may end after they started another. */
    matchEnded: (state, action: PayloadAction<MatchEndEvent>) => {
      if (action.payload.matchId === state.match?.matchId) state.end = action.payload;
    },
    /** Back to the Play tab: the finished game is cleared. */
    leavePlay: (state) => afterGame(state),
    /** Sign-out: nothing of the previous account stays. */
    playSignedOut: () => initialState,
    reactionReceived: {
      reducer: (state, action: PayloadAction<ReactionEvent & { at: number }>) => {
        if (action.payload.matchId === state.match?.matchId) state.reactions[action.payload.userId] = { reaction: action.payload.reaction, at: action.payload.at };
      },
      prepare: (event: ReactionEvent) => ({ payload: { ...event, at: Date.now() } }),
    },
    linkOpened: (state, action: PayloadAction<AppLink | null>) => {
      state.pendingLink = action.payload;
    },
    invitesListed: (state, action: PayloadAction<InviteEvent[]>) => {
      state.invites = action.payload;
    },
    inviteReceived: (state, action: PayloadAction<InviteEvent>) => {
      state.invites = [action.payload, ...state.invites.filter((invite) => invite.inviteId !== action.payload.inviteId)];
    },
    /** Answered, cancelled or expired, on either side. */
    inviteClosed: (state, action: PayloadAction<string>) => {
      state.invites = state.invites.filter((invite) => invite.inviteId !== action.payload);
      if (state.outgoingInvite?.inviteId === action.payload) state.outgoingInvite = null;
    },
    outgoingInviteChanged: (state, action: PayloadAction<OutgoingInvite | null>) => {
      state.outgoingInvite = action.payload;
    },
    presenceSnapshot: (state, action: PayloadAction<PresenceEvent[]>) => {
      state.presence = Object.fromEntries(action.payload.map((event) => [event.userId, event.status]));
    },
    presenceUpdated: (state, action: PayloadAction<PresenceEvent>) => {
      if (action.payload.status === "offline") delete state.presence[action.payload.userId];
      else state.presence[action.payload.userId] = action.payload.status;
    },
  },
});

export const {
  reactionReceived,
  linkOpened,
  invitesListed,
  inviteReceived,
  inviteClosed,
  outgoingInviteChanged,
  presenceSnapshot,
  presenceUpdated,
  playSignedOut,
  setConnected,
  queueStatus,
  lobbyChanged,
  syncedWithServer,
  poolSizesChanged,
  matchStarted,
  roundStarted,
  roundProgress,
  answerResult,
  roundEnded,
  playerLeft,
  matchEnded,
  leavePlay,
} = playSlice.actions;
export default playSlice.reducer;
