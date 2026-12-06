import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "@project/db";

vi.mock("../services/auth/sendVerificationEmail.js", async (original) => ({ ...(await original<object>()), sendVerificationCodeEmail: vi.fn(async () => true) }));
vi.mock("../services/auth/sendAccountExistsEmail.js", () => ({ sendAccountExistsEmail: vi.fn(async () => true) }));
vi.mock("../services/auth/sendAccountDeletionEmail.js", () => ({ sendAccountDeletionCodeEmail: vi.fn(async () => true) }));

const { app } = await import("../app.js");
const { hashPassword } = await import("../utils/passwordHashing.js");
const { issueSessionForUser } = await import("../services/auth/issueSessionForUser.js");

/**
 * Account hardening (S-1, S-7, L-1, L-8): sign-up and sign-in reveal nothing about an address,
 * deletion needs fresh proof, one refresh token rotates once, and logout ends one device only.
 * Runs against a real database when INTEGRATION_DATABASE=1.
 */
const RUN = process.env.INTEGRATION_DATABASE === "1";
const PREFIX = `ah${Date.now().toString(36)}`;
const PASSWORD = "Correct-horse-9";
let server: Server;
let base = "";
let count = 0;

async function call(method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? (JSON.parse(text) as Record<string, unknown>) : {} };
}

async function newUser(withPassword = true) {
  count += 1;
  const user = await prisma.user.create({
    data: { username: `${PREFIX}${count}`, email: `${PREFIX}${count}@example.test`, hashedPassword: withPassword ? await hashPassword(PASSWORD) : null },
  });
  return { user, session: await issueSessionForUser(user) };
}

describe.skipIf(!RUN)("account hardening", () => {
  beforeAll(() => {
    server = app.listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await prisma.pendingRegistration.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await prisma.user.deleteMany({ where: { username: { startsWith: PREFIX } } });
    server.close();
  });

  it("answers sign-up and verification for a registered address exactly as for a new one", async () => {
    const { user } = await newUser();
    const fresh = `${PREFIX}new@example.test`;
    const [existing, unknown] = await Promise.all([
      call("POST", "/auth/register", { email: user.email, username: `${PREFIX}x1`, password: PASSWORD }),
      call("POST", "/auth/register", { email: fresh, username: `${PREFIX}x2`, password: PASSWORD }),
    ]);
    expect([existing.status, unknown.status]).toEqual([202, 202]);
    const [verifyExisting, verifyUnknown] = await Promise.all([
      call("POST", "/auth/verify-email", { email: user.email, code: "000000", registrationToken: existing.body.registrationToken }),
      call("POST", "/auth/verify-email", { email: fresh, code: "000000", registrationToken: unknown.body.registrationToken }),
    ]);
    expect(verifyExisting).toEqual(verifyUnknown);
    expect(verifyExisting.status).toBe(400);
  });

  it("refuses a taken username whatever address asks", async () => {
    const { user } = await newUser();
    expect((await call("POST", "/auth/register", { email: user.email, username: user.username, password: PASSWORD })).status).toBe(409);
    expect((await call("POST", "/auth/register", { email: `${PREFIX}other@example.test`, username: user.username, password: PASSWORD })).status).toBe(409);
  });

  it("gives a social-only account the same sign-in reply as a wrong password", async () => {
    const { user } = await newUser(false);
    expect(await call("POST", "/auth/login", { email: user.email, password: PASSWORD })).toEqual({ status: 401, body: { error: "Invalid credentials" } });
  });

  it("deletes an account only with its password, or the emailed code when it has none", async () => {
    const withPassword = await newUser();
    expect((await call("DELETE", "/user/account", { confirmation: "DELETE" }, withPassword.session.accessToken)).status).toBe(401);
    expect((await call("DELETE", "/user/account", { confirmation: "DELETE", password: "wrong-password-1" }, withPassword.session.accessToken)).status).toBe(401);
    expect((await call("DELETE", "/user/account", { confirmation: "DELETE", password: PASSWORD }, withPassword.session.accessToken)).status).toBe(204);

    const social = await newUser(false);
    expect((await call("DELETE", "/user/account", { confirmation: "DELETE", code: "000000" }, social.session.accessToken)).status).toBe(400);
    expect((await call("POST", "/user/account/deletion-code", undefined, social.session.accessToken)).status).toBe(200);
    await prisma.passwordReset.update({ where: { userId: social.user.id }, data: { codeHash: await hashPassword("123456") } });
    expect((await call("DELETE", "/user/account", { confirmation: "DELETE", code: "123456" }, social.session.accessToken)).status).toBe(204);
    expect(await prisma.user.findUnique({ where: { id: social.user.id } })).toBeNull();
  });

  it("lets only one of two concurrent refreshes with the same token succeed", async () => {
    const { session } = await newUser();
    const replies = await Promise.all([call("POST", "/auth/refresh", { refreshToken: session.refreshToken }), call("POST", "/auth/refresh", { refreshToken: session.refreshToken })]);
    expect(replies.filter((reply) => reply.status === 200)).toHaveLength(1);
  });

  it("signs out only the device that logs out", async () => {
    const { user, session: phone } = await newUser();
    const tablet = await issueSessionForUser(user);
    expect((await call("POST", "/auth/logout", { refreshToken: phone.refreshToken })).status).toBe(200);
    expect((await call("POST", "/auth/refresh", { refreshToken: phone.refreshToken })).status).toBe(401);
    expect((await call("POST", "/auth/refresh", { refreshToken: tablet.refreshToken })).status).toBe(200);
  });
});
