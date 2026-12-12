import { randomUUID } from "node:crypto";
import type { Namespace } from "socket.io";
import type { Track } from "@project/content-model";
import { BOT_NAME, GAME_MODES } from "@project/match-engine";
import { pickPlayItems } from "./playItems.js";
import { seatsFor, startMatch } from "./playRegistry.js";

const ROUNDS = GAME_MODES.ranked.rounds[0];

/**
 * A practice game against the bot (SPEC 6.4): the track's items, the bot answering on its own;
 * unrated, participation XP only. False when it could not start.
 */
export async function startBotGame(play: Namespace, userId: string, track: Track, stillWaiting: () => boolean): Promise<boolean> {
  const [human] = await seatsFor([userId]);
  const items = await pickPlayItems(track, ROUNDS, [userId]);
  if (!human || !stillWaiting()) return false;
  const bot = { userId: `bot:${randomUUID()}`, username: BOT_NAME, avatarUrl: null, isGhost: true, language: "en" };
  const started = startMatch(play, { mode: "ghost", variant: "classic", track, roomCode: null }, [human, bot], items, ROUNDS);
  return typeof started !== "string";
}
