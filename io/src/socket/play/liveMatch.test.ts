import type { Namespace } from "socket.io";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveMatch } from "./liveMatch.js";
import type { PlayableItem } from "./playItems.js";

const emitted: { room: string; event: string; payload: unknown }[] = [];
const play = { to: (room: string) => ({ emit: (event: string, payload: unknown) => emitted.push({ room, event, payload }) }) } as unknown as Namespace;
const handlers = { persist: async () => new Map(), ended: () => undefined };
const seats = [["ana", "en"], ["ben", "he"]].map(([userId, language]) => ({ userId, username: userId, language, avatarUrl: null, isGhost: false, pingMs: 0 }));
const hebrew = { version: 1, prompt: "Translated question", explanation: "", hints: ["", "", ""] as [string, string, string], options: [{ text: "translated a", feedback: "" }] };
const item = {
  id: "item", version: 1, format: "CONCEPT_MCQ", prompt: "Question", options: [{ text: "a", correct: true, feedback: "" }], solution: {}, timeLimitSec: 20, translations: { he: hebrew },
} as unknown as PlayableItem;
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

describe("a live match's questions", () => {
  it("ask each player in their own language, and keep the language from the other players", () => {
    new LiveMatch("m3", game, seats, [item], play, handlers).start();
    vi.advanceTimersByTime(3100);
    const roundFor = (room: string) => emitted.find((sent) => sent.room === room && sent.event === "round:start")?.payload as { item: { prompt: string; options: { text: string }[] } };
    expect(roundFor("user:ana").item).toMatchObject({ prompt: "Question", options: [{ text: "a" }] });
    expect(roundFor("user:ben").item).toMatchObject({ prompt: "Translated question", options: [{ text: "translated a" }] });
    const start = emitted.find((sent) => sent.event === "match:start")?.payload as { seats: object[] };
    expect(start.seats.every((seat) => !("language" in seat))).toBe(true);
  });
});
