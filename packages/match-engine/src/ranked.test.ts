import { describe, expect, it } from "vitest";
import { isGhostOffered } from "./index.js";

describe("ghost offer", () => {
  it("opens after 25 seconds in the queue, not before", () => {
    expect([0, 24_999, 25_000, 60_000].map(isGhostOffered)).toEqual([false, false, true, true]);
  });
});
