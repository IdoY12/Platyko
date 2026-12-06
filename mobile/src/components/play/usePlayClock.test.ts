import { describe, expect, it } from "vitest";
import { localDeadlineFor } from "./usePlayClock";

const ROUND_MS = 30_000;

describe("localDeadlineFor", () => {
  it("counts the time the server gives, on the monotonic clock", () => {
    expect(localDeadlineFor(1_000_000 + 20_000, ROUND_MS, 1_000_000, 500)).toBe(500 + 20_000);
  });

  it("never shows more than the round's length when the phone clock runs behind", () => {
    expect(localDeadlineFor(1_000_000 + 600_000, ROUND_MS, 1_000_000, 500)).toBe(500 + ROUND_MS);
  });

  it("does not lock a fresh round when the phone clock runs ahead of the server's", () => {
    expect(localDeadlineFor(1_000_000, ROUND_MS, 1_000_000 + 120_000, 500)).toBe(500 + ROUND_MS);
  });
});
