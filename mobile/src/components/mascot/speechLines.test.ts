import { describe, expect, it } from "vitest";
import english from "@project/locales/en.json";
import hebrew from "@project/locales/he.json";
import { MASCOT_STATES } from "./mascotStates";
import { SPEECH_SHOWN_MS, speechKeyOf, speechWordCount } from "./speechLines";

describe("the mascot's speech bubbles (SPEC 9.3)", () => {
  it("have a line for every state and for a streak at risk, in both languages, of at most eight words", () => {
    for (const state of [...MASCOT_STATES, "streakAtRisk" as const]) {
      for (const dictionary of [english, hebrew] as Record<string, string>[]) {
        const line = dictionary[speechKeyOf(state)];
        expect(line, `${state}`).toBeTruthy();
        expect(speechWordCount(line), line).toBeLessThanOrEqual(8);
      }
    }
  });

  it("count words as a reader does, ignoring punctuation", () => {
    expect(speechWordCount("Close. The next one is yours!")).toBe(6);
    expect(speechWordCount("…")).toBe(0);
  });

  it("stay long enough to read eight words, and then go", () => {
    expect(SPEECH_SHOWN_MS).toBeGreaterThanOrEqual(3000);
    expect(SPEECH_SHOWN_MS).toBeLessThanOrEqual(6000);
  });
});
