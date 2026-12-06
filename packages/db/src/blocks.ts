import type { Prisma, PrismaClient } from "@prisma/client";

type Database = PrismaClient | Prisma.TransactionClient;

/** Those of `otherIds` with a block between them and the user, in either direction (SPEC 6.4). */
export async function blockedAmong(db: Database, userId: string, otherIds: readonly string[]): Promise<Set<string>> {
  if (otherIds.length === 0) return new Set();
  const blocks = await db.block.findMany({
    where: { OR: [{ blockerId: userId, blockedId: { in: [...otherIds] } }, { blockedId: userId, blockerId: { in: [...otherIds] } }] },
    select: { blockerId: true, blockedId: true },
  });
  return new Set(blocks.map((block) => (block.blockerId === userId ? block.blockedId : block.blockerId)));
}

/** Whether the user and any of `otherIds` have blocked each other, either way. */
export async function blockedWithAnyone(db: Database, userId: string, otherIds: readonly string[]): Promise<boolean> {
  return (await blockedAmong(db, userId, otherIds)).size > 0;
}
