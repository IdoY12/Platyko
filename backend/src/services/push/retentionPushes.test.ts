import { describe, expect, it } from "vitest";
import { EMPTY_STREAK } from "@project/streak-logic";
import { retentionPushFor, type RetentionFacts } from "./retentionPushes.js";

const TUESDAY_EVENING = { date: "2026-12-08", hour: 21, weekday: 2, quietHours: false };
const MONDAY_MORNING = { date: "2026-12-07", hour: 10, weekday: 1, quietHours: false };
const facts = (change: Partial<RetentionFacts> = {}): RetentionFacts => ({
  streak: { ...EMPTY_STREAK, current: 12, best: 12, lastActivityDate: "2026-12-07" },
  practisedToday: false,
  friendStreaks: [],
  lastWeekRank: null,
  ...change,
});

describe("which retention push a learner gets (SPEC 6.2)", () => {
  it("warns at 21:00 that a streak ends at midnight", () => {
    expect(retentionPushFor(facts(), TUESDAY_EVENING)).toEqual({ kind: "streakRisk", days: 12 });
    expect(retentionPushFor(facts(), { ...TUESDAY_EVENING, hour: 20 })).toBeNull();
  });

  it("stays silent when today already counts or a freeze will cover it", () => {
    expect(retentionPushFor(facts({ streak: { ...facts().streak, lastActivityDate: "2026-12-08" }, practisedToday: true }), TUESDAY_EVENING)).toBeNull();
    expect(retentionPushFor(facts({ streak: { ...facts().streak, freezes: 1 } }), TUESDAY_EVENING)).toBeNull();
  });

  it("names the longest Friend Streak at risk when the learner's own streak is not", () => {
    const friendStreaks = [{ username: "bob", days: 3 }, { username: "cy", days: 9 }, { username: "dee", days: 0 }];
    expect(retentionPushFor(facts({ streak: EMPTY_STREAK, friendStreaks }), TUESDAY_EVENING)).toEqual({ kind: "friendStreakRisk", friendUsername: "cy", days: 9 });
    expect(retentionPushFor(facts({ streak: EMPTY_STREAK, friendStreaks, practisedToday: true }), TUESDAY_EVENING)).toBeNull();
  });

  it("gives last week's league place on Monday morning", () => {
    expect(retentionPushFor(facts({ lastWeekRank: 4 }), MONDAY_MORNING)).toEqual({ kind: "leagueResults", rank: 4 });
    expect(retentionPushFor(facts(), MONDAY_MORNING)).toBeNull();
    expect(retentionPushFor(facts({ lastWeekRank: 4 }), { ...MONDAY_MORNING, weekday: 2 })).toBeNull();
  });
});
