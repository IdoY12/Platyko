import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@project/db";
import { app } from "../app.js";
import { issueSessionForUser } from "../services/auth/issueSessionForUser.js";
import { revokeAllSessionsForUser } from "../utils/revokeAllSessionsForUser.js";

/** Push registration (SPEC 5.2) against a real database; runs only with INTEGRATION_DATABASE=1. */
const RUN = process.env.INTEGRATION_DATABASE === "1";
const PREFIX = `ip${Date.now().toString(36)}`;
const PHONE = "ExponentPushToken[phone-0123456789]";
const TABLET = "ExponentPushToken[tablet-0123456789]";

let server: Server;
let base = "";

async function signedIn(name: string) {
  const user = await prisma.user.create({ data: { username: `${PREFIX}${name}`, email: `${PREFIX}${name}@example.test` } });
  return { id: user.id, ...(await issueSessionForUser(user)) };
}

async function call(accessToken: string, method: string, path: string, body?: unknown) {
  const response = await fetch(`${base}/api${path}`, { method, headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  return { status: response.status, json: text ? (JSON.parse(text) as unknown) : null };
}

const tokensOf = async (userId: string) => (await prisma.pushToken.findMany({ where: { userId }, orderBy: { token: "asc" } })).map((row) => row.token);

describe.skipIf(!RUN)("push tokens and settings", () => {
  beforeAll(() => {
    server = app.listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
    server.close();
  });

  it("registers a device with its time zone, refuses anything that is not an Expo token, and moves a token to whoever signs in on the phone", async () => {
    const ada = await signedIn("ada");
    expect((await call(ada.accessToken, "POST", "/push/tokens", { token: PHONE, platform: "ios", timeZone: "Asia/Jerusalem" })).status).toBe(204);
    expect((await call(ada.accessToken, "POST", "/push/tokens", { token: "not-a-token", platform: "ios", timeZone: "Asia/Jerusalem" })).status).toBe(400);
    expect((await call(ada.accessToken, "POST", "/push/tokens", { token: TABLET, platform: "ios", timeZone: "Nowhere/Land" })).status).toBe(400);
    expect(await tokensOf(ada.id)).toEqual([PHONE]);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: ada.id } })).timeZone).toBe("Asia/Jerusalem");
    const bob = await signedIn("bob");
    await call(bob.accessToken, "POST", "/push/tokens", { token: PHONE, platform: "android", timeZone: "Europe/London" });
    expect([await tokensOf(ada.id), await tokensOf(bob.id)]).toEqual([[], [PHONE]]);
    // Signing out with a token that is not one's own removes nothing.
    await call(ada.accessToken, "POST", "/auth/logout", { refreshToken: ada.refreshToken, pushToken: PHONE });
    expect(await tokensOf(bob.id)).toEqual([PHONE]);
  });

  it("keeps each kind of notification on by default and changes one at a time", async () => {
    const cy = await signedIn("cy");
    expect((await call(cy.accessToken, "GET", "/push/settings")).json).toEqual({ gameInvites: true, friendRequests: true, streakRisk: true, leagueResults: true });
    expect((await call(cy.accessToken, "PATCH", "/push/settings", { streakRisk: false })).json).toEqual({ gameInvites: true, friendRequests: true, streakRisk: false, leagueResults: true });
    expect((await call(cy.accessToken, "PATCH", "/push/settings", { sound: false })).status).toBe(400);
  });

  it("forgets this device's token on sign-out, every token when every device is signed out, and all of them with the account", async () => {
    const dee = await signedIn("dee");
    await call(dee.accessToken, "POST", "/push/tokens", { token: PHONE, platform: "ios", timeZone: "UTC" });
    await call(dee.accessToken, "POST", "/push/tokens", { token: TABLET, platform: "ios", timeZone: "UTC" });
    expect((await call(dee.accessToken, "POST", "/auth/logout", { refreshToken: dee.refreshToken, pushToken: PHONE })).status).toBe(200);
    expect(await tokensOf(dee.id)).toEqual([TABLET]);
    await revokeAllSessionsForUser(dee.id);
    expect(await tokensOf(dee.id)).toEqual([]);
    await prisma.pushToken.create({ data: { token: PHONE, userId: dee.id, platform: "ios" } });
    await prisma.user.delete({ where: { id: dee.id } });
    expect(await prisma.pushToken.count({ where: { token: PHONE } })).toBe(0);
  });
});
