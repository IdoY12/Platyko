import { describe, expect, it } from "vitest";
import { isWithinDateDrift, trustedAttemptDate } from "./index.js";

const serverNow = new Date("2026-11-07T12:00:00Z");

describe("trustedAttemptDate", () => {
  it("keeps the device's day of an offline attempt answered within the offline window", () => {
    expect(trustedAttemptDate("2026-11-05", "2026-11-05T20:00:00Z", "2026-11-07", serverNow)).toBe("2026-11-05");
    // A device east of UTC: the local day is one after the UTC day of the answer.
    expect(trustedAttemptDate("2026-11-06", "2026-11-05T23:30:00Z", "2026-11-07", serverNow)).toBe("2026-11-06");
  });

  it("uses the batch's day when the device day does not match the answer time", () => {
    expect(trustedAttemptDate("2026-11-01", "2026-11-05T20:00:00Z", "2026-11-07", serverNow)).toBe("2026-11-07");
  });

  it("uses the batch's day for an answer older than the offline window or in the future", () => {
    expect(trustedAttemptDate("2026-10-20", "2026-10-20T10:00:00Z", "2026-11-07", serverNow)).toBe("2026-11-07");
    expect(trustedAttemptDate("2026-11-09", "2026-11-09T10:00:00Z", "2026-11-07", serverNow)).toBe("2026-11-07");
  });

  it("never returns a day after the batch's day", () => {
    expect(trustedAttemptDate("2026-11-08", "2026-11-07T11:00:00Z", "2026-11-07", serverNow)).toBe("2026-11-07");
  });
});

describe("isWithinDateDrift", () => {
  it("accepts a date one day from the server's UTC date and nothing further", () => {
    expect(isWithinDateDrift("2026-11-06", serverNow)).toBe(true);
    expect(isWithinDateDrift("2026-11-08", serverNow)).toBe(true);
    expect(isWithinDateDrift("2026-11-05", serverNow)).toBe(false);
    expect(isWithinDateDrift("bad", serverNow)).toBe(false);
  });
});
