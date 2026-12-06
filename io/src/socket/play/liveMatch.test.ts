import type { Namespace } from "socket.io";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Item } from "@project/content-model";
import { LiveMatch } from "./liveMatch.js";

const emitted: { room: string; event: string }[] = [];
const play = { to: (room: string) => ({ emit: (event: string) => emitted.push({ room, event }) }) } as unknown as Namespace;
const handlers = { persist: async () => new Map(), ended: () => undefined };
const seats = ["ana", "ben"].map((userId) => ({ userId, username: userId, avatarUrl: null, isGhost: false, pingMs: 0 }));
const item = { id: "item", format: "CONCEPT_MCQ", options: [{ text: "a", correct: true, feedback: "" }], solution: {}, timeLimitSec: 20 } as unknown as Item;
const game = { mode: "room" as const, variant: "classic" as const, track: "BEGINNER" as const, roomCode: null };

beforeEach(() => {
  vi.useFakeTimers();
  emitted.length = 0;
});
afterEach(() => vi.useRealTimers());

describe("a live match's timers", () => {
  it("log a failing round instead of throwing out of the timer (C-1, H-1)", () => {
    const broken = new LiveMatch("m1", game, seats, [], play, handlers);
    broken.start();
    expect(() => vi.advanceTimersByTime(3500)).not.toThrow();
  });

  it("replace a player's grace timer instead of leaving the old one running (H-2)", () => {
    const match = new LiveMatch("m2", game, seats, [item, item], play, handlers);
    match.start();
    vi.advanceTimersByTime(3100);
    match.disconnected("ana");
    vi.advanceTimersByTime(10_000);
    match.disconnected("ana");
    match.reconnected("ana");
    vi.advanceTimersByTime(25_000);
    expect(match.hasLeft("ana")).toBe(false);
    expect(emitted.some((sent) => sent.event === "match:player-left")).toBe(false);
  });
});
