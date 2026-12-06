import config from "config";
import { prisma, type ItemFormat, type ItemStatus } from "@project/db";
import type { PoolSizes } from "@project/api-contract";
import { TRACKS, type Item, type Track } from "@project/content-model";
import { GAME_VARIANTS, type GameVariant } from "@project/match-engine";

/** Items a player saw in this many recent games are not picked again (SPEC 7.8). */
const RECENT_GAMES = 20;
/** The bank changes only with a new seed; counting it again this often is plenty. */
const POOL_SIZES_CACHE_MS = 60_000;
let cachedPoolSizes: { value: PoolSizes; expiresAt: number } | null = null;

function servedStatuses(): ItemStatus[] {
  return config.get<boolean>("content.serveDrafts") ? ["LIVE", "DRAFT"] : ["LIVE"];
}

/** Items each of the given players met in their own last games: one busy player never crowds out another's history. */
async function recentItemIds(userIds: string[]): Promise<Set<string>> {
  const perPlayer = await Promise.all(
    userIds.map((userId) =>
      prisma.matchParticipant.findMany({ where: { userId }, orderBy: { match: { endedAt: "desc" } }, take: RECENT_GAMES, select: { match: { select: { itemIds: true } } } }),
    ),
  );
  return new Set(perPlayer.flat().flatMap((row) => row.match.itemIds));
}

/**
 * `count` duel-eligible items of the track in a random order, avoiding what the players saw lately;
 * only items of `format` when a game variant asks for one (SPEC 7.9).
 */
export async function pickPlayItems(track: Track, count: number, userIds: string[], format: ItemFormat | null = null): Promise<Item[]> {
  const [rows, seen] = await Promise.all([
    prisma.item.findMany({ where: { track, duelEligible: true, status: { in: servedStatuses() }, ...(format ? { format } : {}) }, select: { id: true } }),
    recentItemIds(userIds),
  ]);
  const shuffled = (list: { id: string }[]) => list.map((row) => ({ id: row.id, order: Math.random() })).sort((left, right) => left.order - right.order);
  // Unseen items first; only when the pool runs short (a small bank, a very active player) do seen ones fill the rest.
  const chosen = [...shuffled(rows.filter((row) => !seen.has(row.id))), ...shuffled(rows.filter((row) => seen.has(row.id)))].slice(0, count);
  const items = await loadPlayItems(chosen.map((row) => row.id));
  return chosen.flatMap((row) => items.filter((item) => item.id === row.id));
}

/** How many duel-eligible items each track has for each game variant. */
export async function poolSizes(): Promise<PoolSizes> {
  if (cachedPoolSizes && cachedPoolSizes.expiresAt > Date.now()) return cachedPoolSizes.value;
  const counts = await prisma.item.groupBy({ by: ["track", "format"], where: { duelEligible: true, status: { in: servedStatuses() } }, _count: { _all: true } });
  const countOf = (track: Track, format: ItemFormat | null) => counts.filter((row) => row.track === track && (format === null || row.format === format)).reduce((sum, row) => sum + row._count._all, 0);
  const variants = Object.keys(GAME_VARIANTS) as GameVariant[];
  const value = Object.fromEntries(TRACKS.map((track) => [track, Object.fromEntries(variants.map((variant) => [variant, countOf(track, GAME_VARIANTS[variant].format)]))])) as PoolSizes;
  cachedPoolSizes = { value, expiresAt: Date.now() + POOL_SIZES_CACHE_MS };
  return value;
}

/** Whether a game of `rounds` rounds of this track and variant can be filled with items (SPEC 12.4). */
export async function poolHasEnough(track: Track, variant: GameVariant, rounds: number): Promise<boolean> {
  return (await poolSizes())[track][variant] >= rounds;
}

/** Items by id, in no particular order. */
export async function loadPlayItems(itemIds: string[]): Promise<Item[]> {
  const rows = await prisma.item.findMany({ where: { id: { in: itemIds } }, select: { payload: true } });
  return rows.map((row) => row.payload as unknown as Item);
}
