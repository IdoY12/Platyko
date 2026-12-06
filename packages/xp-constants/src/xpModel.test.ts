import { describe, expect, it } from "vitest";
import { cumulativeXpForLevel, levelForXp, levelProgress } from "./xpModel.js";

describe("level curve", () => {
  it("matches the SPEC 5.7 anchors: level 2 at 150 XP and level 10 at 2,750 XP", () => {
    expect(cumulativeXpForLevel(2)).toBe(150);
    expect(cumulativeXpForLevel(10)).toBe(2750);
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(149)).toBe(1);
    expect(levelForXp(150)).toBe(2);
    expect(levelForXp(2749)).toBe(9);
    expect(levelForXp(2750)).toBe(10);
  });

  it("reports progress inside the current level", () => {
    expect(levelProgress(200)).toEqual({ level: 2, xpIntoLevel: 50, xpForNextLevel: 150 });
  });
});
