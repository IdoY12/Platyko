import type { RefreshToken } from "@prisma/client";
import { prisma } from "@project/db";

/** How long after a rotation the previous refresh token may still be replayed once. */
const REFRESH_REPLAY_GRACE_MS = 30_000;
/**
 * A copy arriving sooner than this after the rotation is a concurrent duplicate of the request that
 * rotated (L-1), not a device whose reply was lost: it is refused without consuming anything.
 */
const CONCURRENT_COPY_MS = 2_000;

/**
 * What a replay of the already-used `stored` token may do. When its DIRECT successor (the next
 * token in the family) was never used, the client almost certainly never received the reply
 * (timeout, app killed): "consume" names that successor, which the caller consumes instead, so a
 * second replay of `stored`, any older token, or the orphaned successor itself is real reuse and
 * revokes everything. "concurrent": the rotation happened a moment ago, so this is a parallel copy.
 */
export async function graceReplay(stored: RefreshToken): Promise<{ consume: string } | "concurrent" | null> {
  const successor = await prisma.refreshToken.findFirst({
    where: { family: stored.family, createdAt: { gt: stored.createdAt } },
    orderBy: { createdAt: "asc" },
  });
  if (!successor || successor.used) return null;
  const age = Date.now() - successor.createdAt.getTime();
  if (age < CONCURRENT_COPY_MS) return "concurrent";
  return age <= REFRESH_REPLAY_GRACE_MS ? { consume: successor.id } : null;
}
