import { describe, expect, it } from "vitest";
import { botAnswer } from "./bot.js";

describe("the practice bot", () => {
  it("answers inside the round's timer", () => {
    expect(botAnswer(20_000, () => 0).responseMs).toBe(6000);
    expect(botAnswer(20_000, () => 0.999).responseMs).toBeLessThan(15_000);
  });

  it("is right most of the time, not always", () => {
    expect(botAnswer(20_000, () => 0.1).correct).toBe(true);
    expect(botAnswer(20_000, () => 0.9).correct).toBe(false);
  });
});
