import http from "node:http";
import type { AddressInfo } from "node:net";
import { Server } from "socket.io";
import { io as connectClient } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { attachSocketAuthentication } from "./authenticateSocket.js";

vi.mock("../auth/verifySocketAccessToken.js", () => ({ verifySocketAccessToken: (token: string) => ({ userId: token, tokenVersion: 0 }) }));
// A slow database lookup keeps every handshake of a burst in flight together.
vi.mock("@project/db", () => ({ prisma: { user: { findUnique: async ({ where }: { where: { id: string } }) => (await new Promise((resolve) => setTimeout(resolve, 100)), { id: where.id, tokenVersion: 0 }) } } }));

let server: http.Server;
let url: string;
let playServer: Server;

beforeAll(async () => {
  server = http.createServer();
  playServer = new Server(server);
  attachSocketAuthentication(playServer.of("/play"), "[TEST]");
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}/play`;
});
afterAll(async () => {
  await playServer.close();
});

describe("connections per user", () => {
  it("keeps at most five of a parallel burst of ten handshakes", async () => {
    const clients = Array.from({ length: 10 }, () => connectClient(url, { auth: { token: "burst-user" }, transports: ["websocket"], reconnection: false }));
    const outcomes = await Promise.all(clients.map((client) => new Promise<string>((resolve) => {
      client.on("connect", () => resolve("connected"));
      client.on("connect_error", (error) => resolve(error.message));
    })));
    expect(outcomes.filter((outcome) => outcome === "connected")).toHaveLength(5);
    expect(outcomes.filter((outcome) => outcome === "Too many connections")).toHaveLength(5);
    clients.forEach((client) => client.close());
  });
});
