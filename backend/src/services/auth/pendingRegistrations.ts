import { randomBytes } from "node:crypto";
import { prisma, type PendingRegistration, type User } from "@project/db";
import { EMAIL_TAKEN_MESSAGE, USERNAME_TAKEN_MESSAGE } from "@project/user-credentials";
import { isUniqueConstraintError, isUsernameTakenError } from "../../utils/dbErrors.js";
import { hashPassword } from "../../utils/passwordHashing.js";
import type { GuestSnapshot } from "../../validators/authValidators.js";
import { checkOtpCode, freshOtpFields, otpResendCooldownSecondsLeft, type OtpOutcome } from "./otpCodes.js";
import { DEFAULT_LANGUAGE } from "@project/locales";

/** A pending row nobody re-sent a code for within this window is purged (opportunistically, on register). */
const PENDING_REGISTRATION_TTL_HOURS = 24;

export type PendingInput = { email: string; username: string; password: string; snapshot: GuestSnapshot };

export function purgeStalePendingRegistrations(): Promise<unknown> {
  const cutoff = new Date(Date.now() - PENDING_REGISTRATION_TTL_HOURS * 60 * 60 * 1000);
  return prisma.pendingRegistration.deleteMany({ where: { lastSentAt: { lt: cutoff } } });
}

/**
 * Creates or replaces the address's pending registration; returns the plaintext code and the
 * device token. A decoy (the address already has an account, SPEC 4.3) is stored the same way, but
 * its code can never verify.
 */
export async function createPendingRegistration(input: PendingInput, options: { decoy?: boolean } = {}): Promise<{ code: string; registrationToken: string }> {
  const { code, fields } = await freshOtpFields(options);
  const registrationToken = randomBytes(24).toString("base64url");
  const data = {
    username: input.username,
    passwordHash: await hashPassword(input.password),
    registrationToken,
    guestSnapshot: input.snapshot,
    ...fields,
  };
  await prisma.pendingRegistration.upsert({ where: { email: input.email }, update: data, create: { email: input.email, ...data } });
  return { code, registrationToken };
}

/** "replaced" = a row exists but was re-created by a later register (its token differs from the caller's). */
export async function findPendingRegistration(email: string, registrationToken: string): Promise<PendingRegistration | "missing" | "replaced"> {
  const pending = await prisma.pendingRegistration.findUnique({ where: { email } });
  if (!pending) return "missing";
  return pending.registrationToken === registrationToken ? pending : "replaced";
}

export function pendingResendCooldownSecondsLeft(email: string): Promise<number> {
  return otpResendCooldownSecondsLeft(prisma.pendingRegistration, { email });
}

/** Issues a fresh code on the existing row (resend) and returns the plaintext to email; a decoy's code never verifies. */
export async function refreshPendingRegistrationCode(email: string, options: { decoy?: boolean } = {}): Promise<string> {
  const { code, fields } = await freshOtpFields(options);
  await prisma.pendingRegistration.update({ where: { email }, data: fields });
  return code;
}

/** Checks the code; on "ok" creates the User and deletes the pending row in one transaction. */
export async function consumePendingRegistration(pending: PendingRegistration, code: string): Promise<{ outcome: OtpOutcome; user: User | null }> {
  const outcome = await checkOtpCode(prisma.pendingRegistration, { email: pending.email }, code);
  if (outcome !== "ok") return { outcome, user: null };
  const snapshot = pending.guestSnapshot as GuestSnapshot;
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: pending.email,
        username: pending.username,
        hashedPassword: pending.passwordHash,
        notificationsEnabled: snapshot.notificationsEnabled ?? true,
        language: snapshot.language ?? DEFAULT_LANGUAGE,
        weeklyGoalDays: snapshot.weeklyGoalDays,
      },
    });
    await tx.pendingRegistration.delete({ where: { email: pending.email } });
    return created;
  });
  return { outcome, user };
}

/** Maps a User unique-constraint failure (email/username taken meanwhile) to the client message, else null. */
export function registrationConflictMessage(error: unknown): string | null {
  if (isUsernameTakenError(error)) return USERNAME_TAKEN_MESSAGE;
  if (isUniqueConstraintError(error, "email")) return EMAIL_TAKEN_MESSAGE;
  return null;
}
