import type { DefaultEventsMap, Namespace, Socket } from "socket.io";
import { prisma } from "@project/db";
import { verifySocketAccessToken } from "../auth/verifySocketAccessToken.js";
import { logInfo } from "../utils/logger.js";

/** A socket that passed authentication carries its user's id and the token version it presented. */
export type AuthenticatedSocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, { authenticatedUserId?: string; tokenVersion?: number }>;

/** A few devices are plenty; more connections for one account only serve flooding (SPEC 6.9). */
const MAX_SOCKETS_PER_USER = 5;

/** Handshakes still waiting for the database count too, or a burst of parallel connects would pass the cap together. */
const handshakesInFlight = new Map<string, number>();

const socketCountOf = (namespace: Namespace, userId: string) =>
  [...namespace.sockets.values()].filter((socket) => (socket as AuthenticatedSocket).data.authenticatedUserId === userId).length + (handshakesInFlight.get(userId) ?? 0);

/**
 * Accepts a connection only with a valid access token whose `tokenVersion` still matches the
 * user (SPEC 6.9: a revoked session cannot keep playing), and at most a few per user. Used by
 * every namespace; `revalidateSessions` checks the version again while the connection lasts.
 */
export function attachSocketAuthentication(namespace: Namespace, logTag: string): void {
  // authenticate handles every outcome itself, so the returned promise is intentionally not awaited.
  namespace.use((socket, next) => void authenticate(namespace, socket as AuthenticatedSocket, next, logTag));
}

async function authenticate(namespace: Namespace, socket: AuthenticatedSocket, next: (err?: Error) => void, logTag: string): Promise<void> {
  const rawToken = (socket.handshake.auth as { token?: unknown } | undefined)?.token;
  const token = typeof rawToken === "string" ? rawToken : "";
  if (!token) {
    next(new Error("Authentication required"));
    return;
  }
  let reservedUserId: string | null = null;
  try {
    const decoded = verifySocketAccessToken(token);
    if (socketCountOf(namespace, decoded.userId) >= MAX_SOCKETS_PER_USER) {
      logInfo(logTag, "socket:too-many-connections", { userId: decoded.userId });
      next(new Error("Too many connections"));
      return;
    }
    reservedUserId = decoded.userId;
    handshakesInFlight.set(reservedUserId, (handshakesInFlight.get(reservedUserId) ?? 0) + 1);
    const user = await prisma.user.findUnique({ where: { id: decoded.userId }, select: { id: true, tokenVersion: true } });
    if (!user) {
      logInfo(logTag, "socket:user-not-found", { socketId: socket.id });
      next(new Error("Invalid token"));
      return;
    }
    if (user.tokenVersion !== decoded.tokenVersion) {
      logInfo(logTag, "socket:token-version-mismatch", { socketId: socket.id });
      next(new Error("Token revoked"));
      return;
    }
    socket.data.authenticatedUserId = decoded.userId;
    socket.data.tokenVersion = user.tokenVersion;
    next();
  } catch (error) {
    // Only a token problem is an auth failure; a DB outage must not look like one to the client.
    const tokenProblem = error instanceof Error && /token|jwt|signature|expired/i.test(error.name + error.message);
    logInfo(logTag, tokenProblem ? "socket:invalid-token" : "socket:auth-unavailable", { socketId: socket.id });
    next(new Error(tokenProblem ? "Invalid token" : "Service unavailable"));
  } finally {
    if (reservedUserId) {
      const remaining = (handshakesInFlight.get(reservedUserId) ?? 1) - 1;
      if (remaining > 0) handshakesInFlight.set(reservedUserId, remaining);
      else handshakesInFlight.delete(reservedUserId);
    }
  }
}
