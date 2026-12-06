import type { Namespace } from "socket.io";
import { prisma } from "@project/db";
import { runGuarded } from "../utils/runGuarded.js";
import { logInfo } from "../utils/logger.js";
import type { AuthenticatedSocket } from "./authenticateSocket.js";

/** How often every connection's session is checked again, so a revoked one is closed within this time. */
const REVALIDATE_EVERY_MS = 15_000;

/**
 * Closes every connection of `userIds` (all connected users when omitted) whose session was revoked
 * since it connected: logout, a password change or reset bumps `tokenVersion`, and a deleted
 * account has no row (SPEC 7.8). It reads the database, so it works whichever process revoked the
 * session. Returns the users that still have at least one valid connection.
 */
export async function revalidateSessions(namespace: Namespace, userIds?: string[]): Promise<Set<string>> {
  const sockets = [...namespace.sockets.values()] as AuthenticatedSocket[];
  const checked = sockets.filter((socket) => socket.data.authenticatedUserId && (!userIds || userIds.includes(socket.data.authenticatedUserId)));
  const ids = [...new Set(checked.map((socket) => socket.data.authenticatedUserId!))];
  if (ids.length === 0) return new Set();
  const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, tokenVersion: true } });
  const currentVersion = new Map(users.map((user) => [user.id, user.tokenVersion]));
  const valid = new Set<string>();
  for (const socket of checked) {
    const userId = socket.data.authenticatedUserId!;
    if (currentVersion.get(userId) === socket.data.tokenVersion) {
      valid.add(userId);
      continue;
    }
    logInfo("[PLAY]", "socket:session-revoked", { userId });
    socket.disconnect(true);
  }
  return valid;
}

/** Whether this user still holds a valid session; checked before they enter a queue, a room or a game. */
export async function hasValidSession(namespace: Namespace, userId: string): Promise<boolean> {
  return (await revalidateSessions(namespace, [userId])).has(userId);
}

export function startSessionRevalidation(namespace: Namespace): NodeJS.Timeout {
  return setInterval(() => void runGuarded("session-revalidation", () => revalidateSessions(namespace)), REVALIDATE_EVERY_MS).unref();
}
