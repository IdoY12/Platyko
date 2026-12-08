import type { MessageKey } from "@project/locales";
import type { MascotState } from "./mascotStates";

/** A bubble stays this long, enough to read its at most eight words (SPEC 9.3), then fades. */
export const SPEECH_SHOWN_MS = 4000;
/** It appears once the mascot has finished entering its state. */
export const SPEECH_DELAY_MS = 400;

/** What a bubble speaks about: the mascot's state, or an evening on which the streak would end. */
export type SpeechOccasion = MascotState | "streakAtRisk";

/** One short line per occasion, in the learner's language: warm, a little dry, never blaming. */
export const speechKeyOf = (state: SpeechOccasion): MessageKey => `mascot.say.${state}`;

/** Words as a reader counts them: runs of letters or digits in any script, joined by an apostrophe, a hyphen or a maqaf. */
export function speechWordCount(line: string): number {
  return line.match(/[\p{L}\p{N}'’\u05BE-]+/gu)?.filter((word) => /[\p{L}\p{N}]/u.test(word)).length ?? 0;
}
