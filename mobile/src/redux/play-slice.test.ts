import { describe, expect, it } from "vitest";
import type { LobbyEvent, MatchEndEvent, MatchStartEvent } from "@project/api-contract";
import reducer, { lobbyChanged, matchEnded, matchStarted, syncedWithServer } from "./play-slice";

const match: MatchStartEvent = { matchId: "m1", mode: "ranked", variant: "classic", track: "BEGINNER", seats: [], rounds: 5, startsAt: 0 };
const lobby: LobbyEvent = { code: "ABCDEF", hostId: "u1", track: "BEGINNER", variant: "classic", rounds: 5, maxPlayers: 4, players: [] };
const result: MatchEndEvent = { matchId: "m1", standings: [], ratingChange: 12, xpEarned: 30 };
const initial = reducer(undefined, { type: "init" });
const nothingHeld = { inMatch: false, inRoom: false, lastGame: null };

describe("play slice after a reconnect", () => {
  it("drops a running game the server no longer holds and says the server restarted", () => {
    const state = reducer(reducer(initial, matchStarted(match)), syncedWithServer(nothingHeld));
    expect(state.match).toBeNull();
    expect(state.interruption).toBe("server-restarted");
  });

  it("keeps a game the server still runs, and a finished game's results", () => {
    const running = reducer(initial, matchStarted(match));
    expect(reducer(running, syncedWithServer({ inMatch: true, inRoom: false, lastGame: null })).match).toEqual(match);
    const finished = reducer(running, matchEnded(result));
    expect(reducer(finished, syncedWithServer(nothingHeld)).end?.matchId).toBe("m1");
  });

  it("shows the real result of a game that ended during the drop (M-9)", () => {
    const state = reducer(reducer(initial, matchStarted(match)), syncedWithServer({ ...nothingHeld, lastGame: { matchId: "m1", result } }));
    expect(state.match).toEqual(match);
    expect(state.end).toEqual(result);
    expect(state.interruption).toBeNull();
  });

  it("says the player was out too long when the game goes on without them", () => {
    const state = reducer(reducer(initial, matchStarted(match)), syncedWithServer({ ...nothingHeld, lastGame: { matchId: "m1", result: null } }));
    expect(state.match).toBeNull();
    expect(state.interruption).toBe("removed");
  });

  it("ignores the end of a game the app is not showing", () => {
    const state = reducer(initial, matchEnded(result));
    expect(state.end).toBeNull();
  });

  it("drops a room the server closed", () => {
    const state = reducer(reducer(initial, lobbyChanged(lobby)), syncedWithServer(nothingHeld));
    expect(state.lobby).toBeNull();
    expect(state.interruption).toBeNull();
  });
});
