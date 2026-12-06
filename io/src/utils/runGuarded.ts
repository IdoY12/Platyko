import { logError } from "./logger.js";

/**
 * Runs an event handler, timer or loop step so that a thrown error or a rejected promise is logged
 * and never takes the game server down with every game on it. Returns whether it finished cleanly.
 */
export async function runGuarded(context: string, action: () => unknown): Promise<boolean> {
  try {
    await action();
    return true;
  } catch (error) {
    logError("[PLAY]", error, { context });
    return false;
  }
}
