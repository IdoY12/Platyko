import { describe, expect, it } from "vitest";
import { localClock } from "./localClock.js";

describe("the learner's clock", () => {
  it("reads the date, hour and weekday in the learner's time zone", () => {
    // 23:30 UTC on Sunday is already 01:30 on Monday in Jerusalem (UTC+2 in December).
    expect(localClock("Asia/Jerusalem", new Date("2026-12-06T23:30:00Z"))).toEqual({ date: "2026-12-07", hour: 1, weekday: 1, quietHours: true });
    expect(localClock("America/New_York", new Date("2026-12-07T15:00:00Z"))).toEqual({ date: "2026-12-07", hour: 10, weekday: 1, quietHours: false });
  });

  it("keeps quiet from 22:00 until 08:00", () => {
    const hourIn = (utcHour: number) => localClock("UTC", new Date(Date.UTC(2026, 11, 7, utcHour))).quietHours;
    expect([21, 22, 3, 7, 8].map(hourIn)).toEqual([false, true, true, true, false]);
  });

  it("falls back to UTC for a missing or unknown zone", () => {
    const now = new Date("2026-12-07T12:00:00Z");
    expect(localClock(null, now)).toEqual(localClock("UTC", now));
    expect(localClock("Mars/Olympus", now)).toEqual(localClock("UTC", now));
  });
});
