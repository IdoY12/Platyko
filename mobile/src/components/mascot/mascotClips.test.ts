import { describe, expect, it } from "vitest";
import { CLIP_SOURCES, firstClip, nextClip } from "./mascotClips";
import { MASCOT_STATES } from "./mascotStates";

describe("mascot clips", () => {
  it("defines exactly the twelve SPEC 9.2 states, each with a clip", () => {
    expect([...MASCOT_STATES].sort()).toEqual(
      ["cheer", "comfort", "defeat", "dive", "glow", "hide", "idle", "sense", "sleep", "think", "victory", "wave"],
    );
    for (const state of MASCOT_STATES) expect(CLIP_SOURCES[state]).toBeDefined();
  });

  it("keeps looping a state's clip while the state stays", () => {
    for (const state of MASCOT_STATES) expect(nextClip(state, state)).toBe(state);
  });

  it("goes straight from one state's clip to the next state's clip", () => {
    expect(nextClip("idle", "cheer")).toBe("cheer");
    expect(nextClip("victory", "defeat")).toBe("defeat");
  });

  it("falls asleep before sleeping and wakes up before anything else", () => {
    expect(firstClip("sleep")).toBe("fall-asleep");
    expect(nextClip("idle", "sleep")).toBe("fall-asleep");
    expect(nextClip("fall-asleep", "sleep")).toBe("sleep");
    expect(nextClip("sleep", "wave")).toBe("wake-up");
    expect(nextClip("wake-up", "wave")).toBe("wave");
  });

  it("wakes up when the state changes while it is still falling asleep", () => {
    expect(nextClip("fall-asleep", "idle")).toBe("wake-up");
    expect(nextClip("wake-up", "sleep")).toBe("fall-asleep");
  });
});
