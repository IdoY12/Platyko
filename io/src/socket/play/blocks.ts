import { prisma } from "@project/db";

/** Those of `otherIds` with a block between them and the user, in either direction (SPEC 6.4). */
export async function blockedAmong(userId: string, otherIds: string[]): Promise<Set<string>> {
  if (otherIds.length === 0) return new Set();
  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: userId, blockedId: { in: otherIds } }, { blockedId: userId, blockerId: { in: otherIds } }] },
    select: { blockerId: true, blockedId: true },
  });
  return new Set(blocks.map((block) => (block.blockerId === userId ? block.blockedId : block.blockerId)));
}

export async function blockedWithAnyone(userId: string, otherIds: string[]): Promise<boolean> {
  return (await blockedAmong(userId, otherIds)).size > 0;
}
