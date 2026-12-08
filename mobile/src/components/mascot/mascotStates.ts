/** The mascot's six states (SPEC 9.2). Screens ask for a state; each one has its own looping clip. */
export const MASCOT_STATES = ["idle", "cheer", "comfort", "glow", "sleep", "defeat"] as const;

export type MascotState = (typeof MASCOT_STATES)[number];
