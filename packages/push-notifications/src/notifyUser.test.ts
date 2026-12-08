import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import english from "@project/locales/en.json" with { type: "json" };
import hebrew from "@project/locales/he.json" with { type: "json" };
import { createTranslator, type Dictionary } from "@project/locales";

type FakeUser = Record<string, unknown> & { id: string; pushTokens: { token: string }[] };
const db = vi.hoisted(() => ({ users: new Map<string, FakeUser>(), blocks: [] as [string, string][], deletedTokens: [] as string[] }));

vi.mock("@project/db", () => ({
  prisma: {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => db.users.get(where.id) ?? null,
      // The claim of the day's retention push: it succeeds only when the date is not already stored.
      updateMany: async ({ where, data }: { where: { id: string }; data: { lastRetentionPushDate: string } }) => {
        const user = db.users.get(where.id);
        if (!user || user.lastRetentionPushDate === data.lastRetentionPushDate) return { count: 0 };
        user.lastRetentionPushDate = data.lastRetentionPushDate;
        return { count: 1 };
      },
    },
    pushToken: {
      deleteMany: async ({ where }: { where: { token: { in: string[] } } }) => {
        db.deletedTokens.push(...where.token.in);
        return { count: where.token.in.length };
      },
    },
  },
  blockedWithAnyone: async (_db: unknown, userId: string, otherIds: string[]) => db.blocks.some(([one, other]) => (one === userId && otherIds.includes(other)) || (other === userId && otherIds.includes(one))),
}));

const { configurePushNotifications, notifyUser } = await import("./notifyUser.js");

type Sent = { to: string; title: string; body: string; data: unknown };
const sent: Sent[][] = [];
let ticketFor: (to: string) => unknown = (to) => ({ status: "ok", id: `ticket:${to}` });
let receiptFor: (id: string) => unknown = () => ({ status: "ok" });
const fakeFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
  const body: unknown = JSON.parse(String(init?.body));
  if (String(url).endsWith("/getReceipts")) {
    const ids = (body as { ids: string[] }).ids;
    return Response.json({ data: Object.fromEntries(ids.map((id) => [id, receiptFor(id)])) });
  }
  sent.push(body as Sent[]);
  return Response.json({ data: (body as Sent[]).map((message) => ticketFor(message.to)) });
}) as unknown as typeof fetch;

/** 19:00 in Jerusalem on a Tuesday (UTC+2 in December). */
const EVENING = new Date("2026-12-08T17:00:00Z");
const tokenOf = (name: string) => `ExponentPushToken[${name}]`;

function addUser(id: string, fields: Record<string, unknown> = {}): void {
  db.users.set(id, {
    id, language: "en", timeZone: "Asia/Jerusalem", lastRetentionPushDate: null,
    notifyGameInvites: true, notifyFriendRequests: true, notifyStreakRisk: true, notifyLeagueResults: true,
    pushTokens: [{ token: tokenOf(`${id}-phone`) }, { token: tokenOf(`${id}-tablet`) }], ...fields,
  });
}

beforeEach(() => {
  db.users.clear();
  db.blocks = [];
  db.deletedTokens = [];
  sent.length = 0;
  ticketFor = (to) => ({ status: "ok", id: `ticket:${to}` });
  receiptFor = () => ({ status: "ok" });
  configurePushNotifications({ enabled: true, accessToken: "", fetch: fakeFetch, receiptDelayMs: 1000 });
});

afterEach(() => vi.useRealTimers());

describe("a push to one learner (SPEC 5.2)", () => {
  it("does nothing while push is not configured", async () => {
    addUser("ada");
    configurePushNotifications({ enabled: false, accessToken: "" });
    expect(await notifyUser("ada", { kind: "friendRequest", fromUserId: "bob", fromUsername: "bob" }, EVENING)).toBe("disabled");
    expect(sent).toEqual([]);
  });

  it("reaches every device of the learner, in the learner's language, and opens the right screen", async () => {
    addUser("ada", { language: "he" });
    expect(await notifyUser("ada", { kind: "friendAccepted", fromUserId: "bob", fromUsername: "bob" }, EVENING)).toBe("sent");
    expect(sent[0].map((message) => message.to)).toEqual([tokenOf("ada-phone"), tokenOf("ada-tablet")]);
    expect(sent[0][0]).toMatchObject({ title: hebrew["push.friendAccepted.title"], body: createTranslator("he", hebrew as Dictionary, english as Dictionary)("push.friendAccepted.body", { name: "bob" }), data: { screen: "profile", username: "bob" } });
  });

  it("respects each kind's setting, quiet hours on the learner's clock and blocks", async () => {
    addUser("ada", { notifyGameInvites: false });
    expect(await notifyUser("ada", { kind: "gameInvite", fromUserId: "bob", fromUsername: "bob", room: false }, EVENING)).toBe("turned-off");
    expect(await notifyUser("ada", { kind: "friendRequest", fromUserId: "bob", fromUsername: "bob" }, new Date("2026-12-08T21:30:00Z"))).toBe("quiet-hours");
    db.blocks.push(["ada", "bob"]);
    expect(await notifyUser("ada", { kind: "friendRequest", fromUserId: "bob", fromUsername: "bob" }, EVENING)).toBe("blocked");
    expect(sent).toEqual([]);
  });

  it("sends at most one retention push a day, by the learner's calendar", async () => {
    addUser("ada");
    expect(await notifyUser("ada", { kind: "streakRisk", days: 12 }, EVENING)).toBe("sent");
    expect(sent[0][0]).toMatchObject({ body: english["push.streakRisk.body_other"].replace("{count}", "12"), data: { screen: "home" } });
    expect(await notifyUser("ada", { kind: "leagueResults", rank: 2 }, EVENING)).toBe("budget-spent");
    expect(await notifyUser("ada", { kind: "friendRequest", fromUserId: "bob", fromUsername: "bob" }, EVENING)).toBe("sent");
    expect(await notifyUser("ada", { kind: "streakRisk", days: 13 }, new Date("2026-12-09T17:00:00Z"))).toBe("sent");
  });

  it("reports a learner without a registered device", async () => {
    addUser("ada", { pushTokens: [] });
    expect(await notifyUser("ada", { kind: "streakRisk", days: 1 }, EVENING)).toBe("no-device");
    expect(await notifyUser("nobody", { kind: "streakRisk", days: 1 }, EVENING)).toBe("no-device");
  });

  it("forgets a device Expo no longer knows, from the ticket at once and from the receipt later", async () => {
    vi.useFakeTimers();
    addUser("ada");
    ticketFor = (to) => (to === tokenOf("ada-phone") ? { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } } : { status: "ok", id: `ticket:${to}` });
    receiptFor = (id) => (id === `ticket:${tokenOf("ada-tablet")}` ? { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } } : { status: "ok" });
    await notifyUser("ada", { kind: "friendRequest", fromUserId: "bob", fromUsername: "bob" }, EVENING);
    expect(db.deletedTokens).toEqual([tokenOf("ada-phone")]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(db.deletedTokens).toEqual([tokenOf("ada-phone"), tokenOf("ada-tablet")]);
  });
});
