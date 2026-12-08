import cheer from "../../../assets/mascot/clips/cheer.webp";
import comfort from "../../../assets/mascot/clips/comfort.webp";
import defeat from "../../../assets/mascot/clips/defeat.webp";
import dive from "../../../assets/mascot/clips/dive.webp";
import fallAsleep from "../../../assets/mascot/clips/fall-asleep.webp";
import glow from "../../../assets/mascot/clips/glow.webp";
import hide from "../../../assets/mascot/clips/hide.webp";
import idle from "../../../assets/mascot/clips/idle.webp";
import sense from "../../../assets/mascot/clips/sense.webp";
import sleep from "../../../assets/mascot/clips/sleep.webp";
import think from "../../../assets/mascot/clips/think.webp";
import victory from "../../../assets/mascot/clips/victory.webp";
import wakeUp from "../../../assets/mascot/clips/wake-up.webp";
import wave from "../../../assets/mascot/clips/wave.webp";
import type { MascotState } from "./mascotStates";

/** A clip of the mascot: one looping clip per state, plus going to sleep and waking up. */
export type MascotClip = MascotState | "fall-asleep" | "wake-up";

/**
 * The clips, animated from the logo (SPEC 9.1). A state clip plays forward then backward, so it
 * starts and ends on the logo frame; `fall-asleep` runs from the logo frame to the asleep frame the
 * `sleep` clip starts and ends on, and `wake-up` runs back. Changing clip only when one ends is
 * therefore always seamless.
 */
export const CLIP_SOURCES: Record<MascotClip, number> = {
  idle,
  wave,
  think,
  sense,
  cheer,
  comfort,
  dive,
  glow,
  hide,
  sleep,
  victory,
  defeat,
  "fall-asleep": fallAsleep,
  "wake-up": wakeUp,
};

/** The clip a state opens with: going to sleep before sleeping, otherwise its own loop. */
export function firstClip(state: MascotState): MascotClip {
  "worklet";
  return state === "sleep" ? "fall-asleep" : state;
}

/** The clip to play when `current` ends, on the way to `target`. */
export function nextClip(current: MascotClip, target: MascotState): MascotClip {
  "worklet";
  if (current === "fall-asleep") return target === "sleep" ? "sleep" : "wake-up";
  if (current === "sleep" && target !== "sleep") return "wake-up";
  return current === target ? current : firstClip(target);
}
