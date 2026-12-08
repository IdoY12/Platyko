/** The mascot's twelve states (SPEC 9.2). Screens ask for a state; each one has its own clip. */
export const MASCOT_STATES = [
  "idle",
  "wave",
  "think",
  "sense",
  "cheer",
  "comfort",
  "dive",
  "glow",
  "hide",
  "sleep",
  "victory",
  "defeat",
] as const;

export type MascotState = (typeof MASCOT_STATES)[number];
