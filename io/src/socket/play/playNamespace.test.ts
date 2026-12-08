import http from "node:http";
import type { AddressInfo } from "node:net";
import { Server, type Namespace } from "socket.io";
import { io as connectClient, type Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Item } from "@project/content-model";

/**
 * The `/play` namespace end to end: a real Socket.IO server and real clients, with the database
 * replaced by the small in-memory one below. Covers the audit's multiplayer findings (C-1, H-1,
 * H-2, H-3, S-2 to S-5, L-7, M-8, M-9).
 */

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  users: new Map<string, Row>(),
  items: [] as Row[],
  blocks: [] as Row[],
  participants: [] as Row[],
  friendships: [] as Row[],
  invites: [] as Row[],
}));

const pushes = vi.hoisted(() => [] as { userId: string; event: Record<string, unknown> }[]);
vi.mock("@project/push-notifications", () => ({
  notifyUserInBackground: (userId: string, event: Record<string, unknown>) => pushes.push({ userId, event }),
}));

vi.mock("../../auth/verifySocketAccessToken.js", () => ({
  verifySocketAccessToken: (token: string) => {
    const [userId, version] = token.split(":");
    return { userId, email: "", tokenVersion: Number(version) };
  },
}));

vi.mock("@project/db", () => {
  /** A Prisma `where` on plain rows: equality, `in`, `gt`/`gte`, `not` and `OR`. */
  const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([key, condition]) => {
      if (condition === undefined) return true;
      if (key === "OR") return (condition as Row[]).some((alternative) => matches(row, alternative));
      if (condition && typeof condition === "object" && !(condition instanceof Date)) {
        const { in: oneOf, not, gt } = condition as { in?: unknown[]; not?: unknown; gt?: Date };
        if (oneOf) return oneOf.includes(row[key]);
        if (gt) return (row[key] as Date) > gt;
        if ("not" in (condition as Row)) return row[key] !== not;
        return true;
      }
      return row[key] === condition;
    });
  const user = {
    findUnique: async ({ where }: { where: Row }) => db.users.get(where.id as string) ?? null,
    findMany: async ({ where }: { where: Row }) => [...db.users.values()].filter((row) => matches(row, where)),
    update: async ({ where, data }: { where: Row; data: Row }) => {
      const row = db.users.get(where.id as string);
      if (!row) throw new Error("Foreign key constraint failed");
      row.xpTotal = data.xpTotal;
      return { rating: row.rating, ratedGamesPlayed: 0 };
    },
  };
  const prisma = {
    user,
    item: {
      findMany: async ({ where }: { where: Row }) => {
        const rows = db.items.filter((row) => matches(row, { ...where, status: undefined }));
        return where.id ? rows.map((row) => ({ payload: row.payload, translations: {}, reverseTestIndex: row.reverseTestIndex, reverseWrongSolutions: row.reverseWrongSolutions })) : rows.map((row) => ({ id: row.id }));
      },
      groupBy: async ({ by, where }: { by: string[]; where: Row }) => {
        const groups = new Map<string, Row>();
        for (const row of db.items.filter((item) => matches(item, { ...where, status: undefined }))) {
          const key = by.map((field) => row[field] as string).join("/");
          const group = groups.get(key) ?? { ...Object.fromEntries(by.map((field) => [field, row[field]])), _count: { _all: 0 } };
          (group._count as { _all: number })._all += 1;
          groups.set(key, group);
        }
        return [...groups.values()];
      },
    },
    matchParticipant: { findMany: async () => [], findFirst: async () => null, count: async () => 0 },
    match: { count: async () => 0 },
    block: { findMany: async ({ where }: { where: Row }) => db.blocks.filter((row) => matches(row, where)) },
    friendship: { findMany: async () => [], findFirst: async ({ where }: { where: Row }) => db.friendships.find((row) => matches(row, where)) ?? null },
    gameInvite: {
      findMany: async () => [],
      updateMany: async () => ({ count: 0 }),
      create: async ({ data }: { data: Row }) => {
        const invite = { id: `invite-${db.invites.length + 1}`, ...data };
        db.invites.push(invite);
        return invite;
      },
    },
    $transaction: async (work: (tx: unknown) => Promise<void>) =>
      work({
        user,
        match: { create: async () => ({ id: "saved-match" }) },
        matchParticipant: {
          create: async ({ data }: { data: Row }) => {
            if (data.userId && !db.users.has(data.userId as string)) throw new Error("Foreign key constraint failed");
            db.participants.push(data);
          },
        },
        antiCheatFlag: { create: async () => undefined },
        achievement: { createMany: async () => undefined },
      }),
  };
  /** The shared block lookup, over the fake rows: blocks either way between the user and `otherIds`. */
  const blockedAmong = async (_db: unknown, userId: string, otherIds: readonly string[]) =>
    new Set(db.blocks.flatMap((row) => (row.blockerId === userId ? [row.blockedId] : row.blockedId === userId ? [row.blockerId] : [])).filter((id) => otherIds.includes(id as string)));
  const blockedWithAnyone = async (_db: unknown, userId: string, otherIds: readonly string[]) => (await blockedAmong(_db, userId, otherIds)).size > 0;
  return { prisma, blockedAmong, blockedWithAnyone, creditLeagueXp: async () => undefined, firstPlacesOf: async () => [] };
});

const { attachPlayNamespace } = await import("./attachPlayNamespace.js");
const { activeMatchOf } = await import("./playRegistry.js");
const { roomOf } = await import("./privateRooms.js");
const { revalidateSessions } = await import("../sessionRevalidation.js");

const mcq = (index: number, track: string): Row => {
  const payload = {
    id: `${track}.item-${index}`, format: "CONCEPT_MCQ", difficulty: 1, prompt: `Question ${index}`, code: [], concept: "c", prerequisites: [],
    options: [{ text: "right", correct: true, feedback: "" }, { text: "wrong", correct: false, feedback: "" }],
    solution: {}, explanation: "", hints: ["", "", ""], reference: { title: "", url: "", source: "MDN" }, duelEligible: true, timeLimitSec: 30, author: "", version: 1, track, unit: "u",
  } as unknown as Item;
  return { id: payload.id, track, format: "CONCEPT_MCQ", duelEligible: true, reverseTestIndex: null, reverseWrongSolutions: [], status: "LIVE", payload };
};

/** A CODE_WRITE item the seed proved fit for Reverse: test 0 is shown, wrong solutions 0 and 1 are offered. */
const codeWrite = (index: number, track: string): Row => {
  const payload = {
    id: `${track}.write-${index}`, format: "CODE_WRITE", difficulty: 1, prompt: `Write the secret task ${index}`, concept: "c", prerequisites: [],
    solution: { entry: { kind: "function", name: "double", params: ["n"] }, tests: [{ input: [2], expected: 4 }, { input: [0], expected: 0 }], reference: ["return n * 2;"], wrongSolutions: [["return n + 2;"], ["return n * n + 1;"], ["return n;"]] },
    explanation: "", hints: ["", "", ""], reference: { title: "", url: "", source: "MDN" }, duelEligible: false, author: "", version: 1, track, unit: "u",
  } as unknown as Item;
  return { id: payload.id, track, format: "CODE_WRITE", duelEligible: false, reverseTestIndex: 0, reverseWrongSolutions: [0, 1], status: "LIVE", payload };
};

let server: http.Server;
let ioServer: Server;
let play: Namespace;
let url = "";
const clients: Socket[] = [];
let userCounter = 0;

function addUser(): string {
  userCounter += 1;
  const id = `user-${userCounter}`;
  db.users.set(id, { id, username: id, avatarUrl: null, language: "en", tokenVersion: 0, rating: 1500, ratingDeviation: 350, ratingVolatility: 0.06, xpTotal: 0, presenceVisibility: "FRIENDS" });
  return id;
}

/** Connects a device of the user and waits for the server's first picture of their state. */
async function connect(userId: string): Promise<Socket> {
  const client = connectClient(`${url}/play`, { auth: { token: `${userId}:0` }, transports: ["websocket"], forceNew: true, reconnection: false });
  clients.push(client);
  client.on("play:ping", (echo?: () => void) => echo?.());
  await new Promise<void>((resolve, reject) => {
    client.once("play:sync", () => resolve());
    client.once("connect_error", reject);
  });
  return client;
}

const next = <T>(client: Socket, event: string) => new Promise<T>((resolve) => client.once(event, resolve));
const request = (client: Socket, event: string, payload: unknown = {}) => client.timeout(3000).emitWithAck(event, payload) as Promise<Record<string, unknown>>;
const settle = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));

/** Closes a device and waits until the server has handled its disconnect. */
async function drop(client: Socket): Promise<void> {
  client.disconnect();
  await vi.waitFor(() => expect([...play.sockets.values()].some((socket) => socket.id === client.id)).toBe(false));
  await settle(50);
}

/** Two players in a running room game; resolves when both have the first round. */
async function startedGame(): Promise<{ host: string; guest: string; hostSocket: Socket; guestSocket: Socket; matchId: string; roundToken: string }> {
  const [host, guest] = [addUser(), addUser()];
  const [hostSocket, guestSocket] = [await connect(host), await connect(guest)];
  const { code } = await request(hostSocket, "room:create", { track: "BEGINNER", variant: "classic", rounds: 5, maxPlayers: 2 });
  await request(guestSocket, "room:join", { code });
  hostSocket.emit("room:ready", { ready: true });
  guestSocket.emit("room:ready", { ready: true });
  await settle(400);
  const started = next<{ matchId: string }>(hostSocket, "match:start");
  const firstRound = next<{ item: { roundToken: string } }>(hostSocket, "round:start");
  expect((await request(hostSocket, "room:start")).error).toBeNull();
  const { matchId } = await started;
  await vi.advanceTimersByTimeAsync(3100);
  const { item } = await firstRound;
  return { host, guest, hostSocket, guestSocket, matchId, roundToken: item.roundToken };
}

beforeAll(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  for (let index = 0; index < 12; index += 1) db.items.push(mcq(index, "BEGINNER"));
  for (let index = 0; index < 6; index += 1) db.items.push(codeWrite(index, "BEGINNER"));
  server = http.createServer();
  ioServer = new Server(server, { pingInterval: 120_000, pingTimeout: 120_000 });
  play = attachPlayNamespace(ioServer);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  for (const client of clients.splice(0)) client.disconnect();
});

afterAll(async () => {
  await ioServer.close();
  vi.useRealTimers();
});

describe("a game whose items cannot fill every round (C-1)", () => {
  it("is refused with a typed error, and the app is told the pool sizes", async () => {
    const host = addUser();
    const pools = new Promise<Record<string, Record<string, number>>>((resolve) => {
      const client = connectClient(`${url}/play`, { auth: { token: `${host}:0` }, transports: ["websocket"], forceNew: true, reconnection: false });
      clients.push(client);
      client.once("play:pools", resolve);
    });
    expect((await pools).BEGINNER).toEqual({ classic: 12, "bug-hunt": 0, "output-race": 0, reverse: 6 });
    const socket = clients[clients.length - 1];
    expect(await request(socket, "room:create", { track: "BEGINNER", variant: "bug-hunt", rounds: 5, maxPlayers: 4 })).toEqual({ error: "pool-too-small" });
    await settle(160);
    expect(await request(socket, "room:create", { track: "EXPERT", variant: "classic", rounds: 5, maxPlayers: 4 })).toEqual({ error: "pool-too-small" });
    expect(await request(socket, "queue:join", { track: "EXPERT" })).toEqual({ error: "pool-too-small" });
    expect(roomOf(host)).toBeUndefined();
  });
});

describe("live play never sends the item's id (H-3)", () => {
  it("sends an opaque round token instead", async () => {
    const { roundToken } = await startedGame();
    expect(roundToken).toMatch(/^[0-9a-f-]{36}$/);
    expect(db.items.some((row) => row.id === roundToken)).toBe(false);
  });
});

describe("Reverse (SPEC 6.8)", () => {
  it("shows a call and its result with three functions, judges the reference right, and keeps the task secret", async () => {
    const [host, guest] = [addUser(), addUser()];
    const [hostSocket, guestSocket] = [await connect(host), await connect(guest)];
    const { code } = await request(hostSocket, "room:create", { track: "BEGINNER", variant: "reverse", rounds: 5, maxPlayers: 2 });
    await request(guestSocket, "room:join", { code });
    hostSocket.emit("room:ready", { ready: true });
    guestSocket.emit("room:ready", { ready: true });
    await settle(400);
    const started = next<{ matchId: string; variant: string }>(hostSocket, "match:start");
    const firstRound = next<{ item: { variant: string; code: string[]; options: { text: string }[]; timeLimitSec: number } }>(hostSocket, "round:start");
    expect((await request(hostSocket, "room:start")).error).toBeNull();
    const { matchId, variant } = await started;
    expect(variant).toBe("reverse");
    await vi.advanceTimersByTimeAsync(3100);
    const { item } = await firstRound;
    expect(item).toMatchObject({ variant: "REVERSE", code: ["double(2)", "// → 4"], timeLimitSec: 45 });
    expect(item.options.map((option) => option.text).sort()).toEqual(["function double(n) {\n  return n * 2;\n}", "function double(n) {\n  return n * n + 1;\n}", "function double(n) {\n  return n + 2;\n}"]);
    expect(JSON.stringify(item)).not.toContain("secret task");
    const right = item.options.findIndex((option) => option.text.includes("n * 2"));
    const result = await request(hostSocket, "match:answer", { matchId, round: 0, attempt: 1, answer: { kind: "option", optionIndex: right } });
    expect(result.outcome).toBe("correct");
  });
});

describe("an invitation to a friend away from the app (SPEC 5.2, 5.6)", () => {
  it("reaches them by push, and a friend in the app by the banner only", async () => {
    const [host, away, here] = [addUser(), addUser(), addUser()];
    for (const friend of [away, here]) db.friendships.push({ requesterId: host, addresseeId: friend, status: "ACCEPTED" });
    for (const friend of [away, here]) db.users.get(friend)!.gameInvitePolicy = "FRIENDS";
    const [hostSocket] = [await connect(host), await connect(here)];
    pushes.length = 0;
    expect(await request(hostSocket, "invite:duel", { userId: away, track: "BEGINNER" })).toHaveProperty("inviteId");
    await settle(200);
    expect(await request(hostSocket, "invite:duel", { userId: here, track: "BEGINNER" })).toHaveProperty("inviteId");
    expect(pushes).toEqual([{ userId: away, event: { kind: "gameInvite", fromUserId: host, fromUsername: host, room: false } }]);
  });
});

describe("a late disconnect of an old socket (H-2)", () => {
  it("does not forfeit a player who already reconnected on a new socket", async () => {
    const { host, hostSocket, guestSocket } = await startedGame();
    const leftEvents: unknown[] = [];
    guestSocket.on("match:player-left", (event) => leftEvents.push(event));
    await connect(host);
    await drop(hostSocket);
    await vi.advanceTimersByTimeAsync(21_000);
    expect(activeMatchOf(host)).toBeDefined();
    expect(leftEvents).toEqual([]);
  });

  it("still forfeits a player whose only connection dropped, after the grace", async () => {
    const { host, hostSocket, guestSocket } = await startedGame();
    const left = next<{ userId: string }>(guestSocket, "match:player-left");
    await drop(hostSocket);
    await vi.advanceTimersByTimeAsync(21_000);
    expect((await left).userId).toBe(host);
  });

  it("keeps the second device of a player in the game when the first one closes", async () => {
    const { host, hostSocket, guestSocket } = await startedGame();
    const secondDevice = await connect(host);
    await drop(hostSocket);
    const nextRound = next<{ round: number }>(secondDevice, "round:start");
    await vi.advanceTimersByTimeAsync(30_000 + 3600);
    expect((await nextRound).round).toBe(1);
    expect(activeMatchOf(host)).toBeDefined();
    void guestSocket;
  });

  it("keeps the queue entry", async () => {
    const [first, second] = [addUser(), addUser()];
    const oldSocket = await connect(first);
    expect(await request(oldSocket, "queue:join", { track: "BEGINNER" })).toEqual({ ok: true });
    const newSocket = await connect(first);
    await drop(oldSocket);
    const started = next<{ matchId: string }>(newSocket, "match:start");
    expect(await request(await connect(second), "queue:join", { track: "BEGINNER" })).toEqual({ ok: true });
    await vi.advanceTimersByTimeAsync(1500);
    expect((await started).matchId).toBeTruthy();
  });

  it("keeps the lobby seat past the lobby grace", async () => {
    const host = addUser();
    const oldSocket = await connect(host);
    await request(oldSocket, "room:create", { track: "BEGINNER", variant: "classic", rounds: 5, maxPlayers: 4 });
    await connect(host);
    await drop(oldSocket);
    await vi.advanceTimersByTimeAsync(16_000);
    expect(roomOf(host)).toBeDefined();
  });
});

describe("an account deleted mid-game (H-1)", () => {
  it("does not crash io, and the other player's result is saved and sent", async () => {
    const { host, guest, hostSocket, guestSocket } = await startedGame();
    db.users.delete(guest);
    await revalidateSessions(play);
    await vi.waitFor(() => expect(guestSocket.connected).toBe(false));
    const ended = next<{ xpEarned: number }>(hostSocket, "match:end");
    await vi.advanceTimersByTimeAsync(21_000 + 3600);
    expect((await ended).xpEarned).toBeGreaterThan(0);
    const saved = db.participants.slice(-2);
    expect(saved.map((row) => row.userId)).toEqual([host, null]);
    expect(play.sockets.size).toBeGreaterThan(0);
  });
});

describe("a revoked session (S-2)", () => {
  it("is disconnected by the periodic check and at queue join", async () => {
    const [first, second] = [addUser(), addUser()];
    const [firstSocket, secondSocket] = [await connect(first), await connect(second)];
    db.users.get(first)!.tokenVersion = 1;
    await vi.advanceTimersByTimeAsync(15_500);
    await vi.waitFor(() => expect(firstSocket.connected).toBe(false));
    db.users.get(second)!.tokenVersion = 1;
    secondSocket.emit("queue:join", { track: "BEGINNER" });
    await vi.waitFor(() => expect(secondSocket.connected).toBe(false));
  });
});

describe("rooms (S-3, S-4, S-5, L-7)", () => {
  it("lets a host remove only a member of their own room, who cannot come back", async () => {
    const [host, otherHost, member] = [addUser(), addUser(), addUser()];
    const [hostSocket, otherSocket, memberSocket] = [await connect(host), await connect(otherHost), await connect(member)];
    const { code } = await request(otherSocket, "room:create", { track: "BEGINNER", variant: "classic", rounds: 5, maxPlayers: 4 });
    await request(hostSocket, "room:create", { track: "BEGINNER", variant: "classic", rounds: 5, maxPlayers: 4 });
    await request(memberSocket, "room:join", { code });
    await request(hostSocket, "room:kick", { userId: member });
    expect(roomOf(member)?.code).toBe(code);
    await request(otherSocket, "room:kick", { userId: member });
    expect(roomOf(member)).toBeUndefined();
    await settle(160);
    expect(await request(memberSocket, "room:join", { code })).toEqual({ error: "room-not-found" });
  });

  it("keeps out a player blocked by a member", async () => {
    const [host, blocked] = [addUser(), addUser()];
    const { code } = await request(await connect(host), "room:create", { track: "BEGINNER", variant: "classic", rounds: 5, maxPlayers: 4 });
    db.blocks.push({ blockerId: host, blockedId: blocked });
    const blockedSocket = await connect(blocked);
    expect(await request(blockedSocket, "room:peek", { code })).toEqual({ error: "room-not-found" });
    expect(await request(blockedSocket, "room:join", { code })).toEqual({ error: "room-not-found" });
  });

  it("takes a player out of the ranked queue when they enter a room", async () => {
    const [first, second] = [addUser(), addUser()];
    const firstSocket = await connect(first);
    await request(firstSocket, "queue:join", { track: "BEGINNER" });
    await request(firstSocket, "room:create", { track: "BEGINNER", variant: "classic", rounds: 5, maxPlayers: 4 });
    const secondSocket = await connect(second);
    let started = false;
    secondSocket.on("match:start", () => (started = true));
    await request(secondSocket, "queue:join", { track: "BEGINNER" });
    await vi.advanceTimersByTimeAsync(2500);
    expect(started).toBe(false);
  });

  it("shows a room before joining it, and refuses code scanning", async () => {
    const [host, scanner] = [addUser(), addUser()];
    const { code } = await request(await connect(host), "room:create", { track: "BEGINNER", variant: "classic", rounds: 7, maxPlayers: 3 });
    const scannerSocket = await connect(scanner);
    expect(await request(scannerSocket, "room:peek", { code })).toEqual({ room: { code, track: "BEGINNER", variant: "classic", rounds: 7, players: 1, maxPlayers: 3 } });
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect(await request(scannerSocket, "room:join", { code: "ZZZZZ" + "23456789"[attempt % 8] })).toEqual({ error: "room-not-found" });
      await settle(160);
    }
    await settle(160);
    expect(await request(scannerSocket, "room:join", { code: "ZZZZZZ" })).toEqual({ error: "too-many-attempts" });
    await settle(160);
    expect(await request(scannerSocket, "room:join", { code })).toEqual({ error: "too-many-attempts" });
  });

  it("refuses a sixth connection of one user", async () => {
    const user = addUser();
    for (let device = 0; device < 5; device += 1) await connect(user);
    await expect(connect(user)).rejects.toThrow("Too many connections");
  });
});

describe("answers across a drop (M-8, M-9)", () => {
  it("acknowledges an answer and does not count a resent attempt twice", async () => {
    const { hostSocket, matchId } = await startedGame();
    const answer = { matchId, round: 0, attempt: 1, answer: { kind: "option", optionIndex: 0 } };
    const first = await request(hostSocket, "match:answer", answer);
    await settle(200);
    const again = await request(hostSocket, "match:answer", answer);
    expect(again).toEqual(first);
    expect(["correct", "retry"]).toContain(first.outcome);
  });

  it("tells a player who returns after the game ended its real result", async () => {
    const { host, hostSocket, guestSocket, matchId } = await startedGame();
    await drop(hostSocket);
    guestSocket.emit("match:leave");
    await vi.advanceTimersByTimeAsync(500);
    const client = connectClient(`${url}/play`, { auth: { token: `${host}:0` }, transports: ["websocket"], forceNew: true, reconnection: false });
    clients.push(client);
    const sync = await next<{ inMatch: boolean; lastGame: { matchId: string; result: { standings: unknown[] } | null } }>(client, "play:sync");
    expect(sync.inMatch).toBe(false);
    expect(sync.lastGame?.matchId).toBe(matchId);
    expect(sync.lastGame?.result?.standings).toHaveLength(2);
  });
});
