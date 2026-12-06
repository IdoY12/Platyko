import { describe, expect, it } from "vitest";
import { registerBodySchema } from "./authValidators.js";
import { patchPreferencesBodySchema } from "./userValidators.js";

describe("sign-up body", () => {
  it("keeps the guest's preferences and drops any progress number the client sends (SPEC 13.4)", () => {
    const body = registerBodySchema.parse({
      email: "learner@example.test",
      username: "learner",
      password: "Correct-horse-9",
      language: "he",
      weeklyGoalDays: 3,
      xpTotal: 99_999,
      streakCurrent: 365,
    });
    expect(body).toMatchObject({ language: "he", weeklyGoalDays: 3 });
    expect(body).not.toHaveProperty("xpTotal");
    expect(body).not.toHaveProperty("streakCurrent");
  });
});

describe("weekly goal (SPEC 5.7)", () => {
  const signUp = (weeklyGoalDays: unknown) => registerBodySchema.safeParse({ email: "learner@example.test", username: "learner", password: "Correct-horse-9", weeklyGoalDays });

  it("accepts only 3, 5 or 7 practice days, at sign-up and in the settings", () => {
    expect(signUp(7).success).toBe(true);
    expect(signUp(4).success).toBe(false);
    expect(signUp(70).success).toBe(false);
    expect(patchPreferencesBodySchema.parse({ weeklyGoalDays: 5 })).toEqual({ weeklyGoalDays: 5 });
    expect(patchPreferencesBodySchema.safeParse({ weeklyGoalDays: 0 }).success).toBe(false);
  });
});

describe("credential fields (L-2, L-3)", () => {
  const signUp = (username: string, password: string) => registerBodySchema.safeParse({ email: "learner@example.test", username, password });

  it("refuse a username with a bidi override or a zero-width character", () => {
    expect(signUp("ab\u202Ecd", "Correct-horse-9").success).toBe(false);
    expect(signUp("ab\u200Bcd", "Correct-horse-9").success).toBe(false);
  });

  it("refuse a password bcrypt would cut at 72 bytes", () => {
    expect(signUp("learner", String.fromCodePoint(0x05d0).repeat(40)).success).toBe(false);
    expect(signUp("learner", String.fromCodePoint(0x05d0).repeat(36)).success).toBe(true);
  });
});
