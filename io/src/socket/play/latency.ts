import type { Socket } from "socket.io";
import { measuredPingMs } from "@project/match-engine";

/** How often the server measures a `/play` connection's round trip, and how many samples it keeps. */
const PING_EVERY_MS = 5000;
const SAMPLES_KEPT = 5;
/** An echo slower than this is not waited for; the sample is simply missing. */
const ECHO_TIMEOUT_MS = 2000;

const samplesByUser = new Map<string, number[]>();

/**
 * Latency credit (SPEC 7.2, G8): the server times its own `play:ping` until the app echoes it, so
 * the ping is never a number the client reports. Measured at once on connection, then every 5 s.
 */
export function startLatencyProbe(socket: Socket, userId: string): () => void {
  const probe = () => {
    const sentAt = Date.now();
    socket.timeout(ECHO_TIMEOUT_MS).emit("play:ping", (timedOut: Error | null) => {
      if (timedOut) return;
      samplesByUser.set(userId, [...(samplesByUser.get(userId) ?? []), Date.now() - sentAt].slice(-SAMPLES_KEPT));
    });
  };
  probe();
  const timer = setInterval(probe, PING_EVERY_MS);
  return () => clearInterval(timer);
}

/** The user's measured ping, bounded by the credit cap; 0 for a ghost or before any echo. */
export function pingOf(userId: string): number {
  return measuredPingMs(samplesByUser.get(userId) ?? []);
}
