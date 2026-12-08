import config from "config";
import { prisma, type ItemStatus, type Prisma } from "@project/db";
import type { PoolSizes } from "@project/api-contract";
import { reverseItemOf, TRACKS, type Item, type ItemTranslation, type StoredTranslations, type Track } from "@project/content-model";
import { GAME_VARIANTS, type GameVariant } from "@project/match-engine";

/** Items a player saw in this many recent games are not picked again (SPEC 6.9). */
const RECENT_GAMES = 20;
/** The bank changes only with a new seed; counting it again this often is plenty. */
const POOL_SIZES_CACHE_MS = 60_000;
let cachedPoolSizes: { value: PoolSizes; expiresAt: number } | null = null;

/** An item with its stored translations, so each player is asked it in their own language (SPEC 8.8). */
export type PlayableItem = Item & { translations: StoredTranslations<ItemTranslation> };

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
 * The items a variant draws (SPEC 6.8): duel-eligible items, only of the variant's format when it
 * names one; Reverse draws the `CODE_WRITE` items the seed proved a Reverse round can come from.
 */
function itemsOfVariant(variant: GameVariant): Prisma.ItemWhereInput {
  if (variant === "reverse") return { reverseTestIndex: { not: null } };
  const format = GAME_VARIANTS[variant].format;
  return { duelEligible: true, ...(format ? { format } : {}) };
}

/** `count` items of the track for the variant in a random order, avoiding what the players saw lately. */
export async function pickPlayItems(track: Track, count: number, userIds: string[], variant: GameVariant = "classic"): Promise<PlayableItem[]> {
  const [rows, seen] = await Promise.all([
    prisma.item.findMany({ where: { track, status: { in: servedStatuses() }, ...itemsOfVariant(variant) }, select: { id: true } }),
    recentItemIds(userIds),
  ]);
  const shuffled = (list: { id: string }[]) => list.map((row) => ({ id: row.id, order: Math.random() })).sort((left, right) => left.order - right.order);
  // Unseen items first; only when the pool runs short (a small bank, a very active player) do seen ones fill the rest.
  const chosen = [...shuffled(rows.filter((row) => !seen.has(row.id))), ...shuffled(rows.filter((row) => seen.has(row.id)))].slice(0, count);
  const items = await loadPlayItems(chosen.map((row) => row.id), variant);
  return chosen.flatMap((row) => items.filter((item) => item.id === row.id));
}

/** How many items each track has for each game variant. */
export async function poolSizes(): Promise<PoolSizes> {
  if (cachedPoolSizes && cachedPoolSizes.expiresAt > Date.now()) return cachedPoolSizes.value;
  const variants = Object.keys(GAME_VARIANTS) as GameVariant[];
  const counts = await Promise.all(variants.map((variant) => prisma.item.groupBy({ by: ["track"], where: { status: { in: servedStatuses() }, ...itemsOfVariant(variant) }, _count: { _all: true } })));
  const countOf = (track: Track, variantIndex: number) => counts[variantIndex].find((row) => row.track === track)?._count._all ?? 0;
  const value = Object.fromEntries(TRACKS.map((track) => [track, Object.fromEntries(variants.map((variant, index) => [variant, countOf(track, index)]))])) as PoolSizes;
  cachedPoolSizes = { value, expiresAt: Date.now() + POOL_SIZES_CACHE_MS };
  return value;
}

/** Whether a game of `rounds` rounds of this track and variant can be filled with items (SPEC 6.1). */
export async function poolHasEnough(track: Track, variant: GameVariant, rounds: number): Promise<boolean> {
  return (await poolSizes())[track][variant] >= rounds;
}

/**
 * Items by id, in no particular order; for Reverse, the rounds derived from them. A Reverse round
 * asks its one question in the app's language, so it carries no translation.
 */
export async function loadPlayItems(itemIds: string[], variant: GameVariant = "classic"): Promise<PlayableItem[]> {
  const rows = await prisma.item.findMany({ where: { id: { in: itemIds } }, select: { payload: true, translations: true, reverseTestIndex: true, reverseWrongSolutions: true } });
  return rows.map((row) => {
    const item = row.payload as unknown as Item;
    if (variant !== "reverse" || row.reverseTestIndex === null) return { ...item, translations: row.translations as StoredTranslations<ItemTranslation> };
    const [first, second] = row.reverseWrongSolutions;
    return { ...item, ...reverseItemOf(item, { testIndex: row.reverseTestIndex, wrongSolutionIndexes: [first, second] }), translations: {} };
  });
}
