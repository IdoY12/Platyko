import { describe, expect, it, vi } from "vitest";
import { createMatch } from "@project/match-engine";
import type { Item } from "@project/content-model";
import type { MatchResult } from "./liveMatch.js";

const paidUnratedGames = vi.hoisted(() => ({ count: 0 }));
vi.mock("@project/db", () => {
  const user = { id: "", rating: 1500, ratingDeviation: 350, ratingVolatility: 0.06, xpTotal: 0 };
  const writes = { match: { create: async () => ({ id: "m" }) }, matchParticipant: { create: async () => ({}) }, antiCheatFlag: { create: async () => ({}) }, user: { update: async () => ({ rating: 1500, ratedGamesPlayed: 0 }) } };
  return {
    prisma: {
      user: { findMany: async ({ where }: { where: { id: { in: string[] } } }) => where.id.in.map((id) => ({ ...user, id })) },
      match: { count: async () => 3 },
      matchParticipant: { count: async () => paidUnratedGames.count },
      $transaction: async (run: (tx: unknown) => Promise<void>) => run(writes),
    },
    creditLeagueXp: async () => undefined,
  };
});
vi.mock("./gameAchievements.js", () => ({ recordGameAchievements: async () => undefined }));

const { persistMatch } = await import("./persistMatch.js");

const items = [{ id: "i1", timeLimitSec: 30 }] as Item[];
/** Ranked between two players whose pair already reached its rated limit: saved unrated. */
function rankedResult(): MatchResult {
  const state = createMatch([{ id: "winner", pingMs: 0 }, { id: "other", pingMs: 0 }], [{ id: "i1", timeLimitMs: 30_000 }]);
  const seats = ["winner", "other"].map((userId) => ({ userId, username: userId, avatarUrl: null, isGhost: false, pingMs: 0 }));
  return { matchId: "x", mode: "ranked", variant: "classic", track: "BEGINNER", roomCode: null, items, state, seats, startedAt: new Date() };
}

describe("persistMatch XP cap", () => {
  it("pays a ranked game saved unrated until the daily unrated cap is reached", async () => {
    paidUnratedGames.count = 4;
    expect((await persistMatch(rankedResult())).get("winner")?.xpEarned).toBe(10);
    paidUnratedGames.count = 5;
    expect((await persistMatch(rankedResult())).get("winner")?.xpEarned).toBe(0);
  });
});
