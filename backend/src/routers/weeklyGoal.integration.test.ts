import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@project/db";
import { app } from "../app.js";
import { createSocialUser } from "../services/auth/createSocialUser.js";
import { signAccessToken } from "../utils/sessionJwtTokens.js";

/** SPEC 5.7 (G1): the weekly goal chosen as a guest reaches the account and can be changed later. */
const RUN = process.env.INTEGRATION_DATABASE === "1";
const PREFIX = `wg${Date.now().toString(36)}`;

let server: Server;
let base = "";

async function tokenFor(userId: string): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { tokenVersion: true } });
  return signAccessToken({ userId, tokenVersion: user.tokenVersion });
}

async function call(token: string, method: string, path: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await fetch(`${base}/api${path}`, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, json: (await response.json()) as Record<string, unknown> };
}

const goalsOf = async (token: string) => ((await call(token, "GET", "/progress")).json.goals as { weeklyGoalDays: number }).weeklyGoalDays;

describe.skipIf(!RUN)("weekly goal", () => {
  beforeAll(() => {
    server = app.listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
    server.close();
  });

  it("a new account starts with the goal the guest chose, and Settings changes it", async () => {
    const user = await createSocialUser({ provider: "GOOGLE", subject: `${PREFIX}-g` }, `${PREFIX}a@example.test`, `${PREFIX}a`, { weeklyGoalDays: 7 });
    const token = await tokenFor(user.id);
    expect(await goalsOf(token)).toBe(7);

    const saved = await call(token, "PATCH", "/user/preferences", { weeklyGoalDays: 3 });
    expect(saved.json.weeklyGoalDays).toBe(3);
    expect(await goalsOf(token)).toBe(3);
    expect((await call(token, "PATCH", "/user/preferences", { weeklyGoalDays: 4 })).status).toBe(400);
  });

  it("bringing a guest's history into an existing account brings the goal too", async () => {
    // Just signed in: the guest merge is open (SPEC 4.2).
    const user = await prisma.user.create({ data: { username: `${PREFIX}b`, email: `${PREFIX}b@example.test`, lastSignInAt: new Date() } });
    const token = await tokenFor(user.id);
    expect(await goalsOf(token)).toBe(5);
    const merged = await call(token, "POST", "/progress/guest-merge", { clientLocalDate: "2026-12-06", attempts: [], completedLessons: [], weeklyGoalDays: 7 });
    expect((merged.json.goals as { weeklyGoalDays: number }).weeklyGoalDays).toBe(7);
    expect(await goalsOf(token)).toBe(7);
  });
});
