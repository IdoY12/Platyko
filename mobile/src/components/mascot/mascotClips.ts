import cheer from "../../../assets/mascot/clips/cheer.webp";
import comfort from "../../../assets/mascot/clips/comfort.webp";
import defeat from "../../../assets/mascot/clips/defeat.webp";
import glow from "../../../assets/mascot/clips/glow.webp";
import idle from "../../../assets/mascot/clips/idle.webp";
import sleep from "../../../assets/mascot/clips/sleep.webp";
import type { MascotState } from "./mascotStates";

/** One seamless loop per state (SPEC 9.1). All but `sleep` start on the logo's pose. */
export const CLIP_SOURCES: Record<MascotState, number> = { idle, cheer, comfort, glow, sleep, defeat };
