import { randomBytes, randomInt } from "node:crypto";
import { comparePassword, hashPassword } from "../../utils/passwordHashing.js";

export const OTP_CODE_TTL_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

export type OtpFields = { codeHash: string; expiresAt: Date; attempts: number; lastSentAt: Date };

/**
 * Structural subset of the Prisma delegates that back OTP rows, generic over the
 * unique key: passwordReset ({ userId }) and pendingRegistration ({ email }).
 * Callers pass the key literally; NoInfer stops the delegate's wide Prisma
 * WhereUniqueInput from being picked as the key type.
 */
export type OtpDelegate<Where> = {
  findUnique(args: { where: Where }): PromiseLike<OtpFields | null>;
  updateMany(args: { where: Where & { attempts: { lt: number } }; data: { attempts: { increment: number } } }): PromiseLike<{ count: number }>;
};
/** Rows whose only columns are the key + OTP fields (passwordReset) can be created by createOtpCode. */
type OtpUpsertDelegate<Where> = OtpDelegate<Where> & {
  upsert(args: { where: Where; update: OtpFields; create: OtpFields & Where }): PromiseLike<unknown>;
};

export type OtpOutcome = "ok" | "invalid" | "expired" | "locked" | "missing";

export const OTP_OUTCOME_ERRORS: Record<Exclude<OtpOutcome, "ok">, string> = {
  invalid: "Incorrect code. Please try again.",
  expired: "This code has expired. Request a new one.",
  locked: "Too many wrong attempts. Request a new code.",
  missing: "No active code for this account. Request a new one.",
};

/**
 * A fresh 6-digit code (plaintext, to email) plus the columns that store it. A decoy row (sign-up
 * for an address that already has an account) stores the hash of a long random secret instead,
 * at the same cost, so no 6-digit guess can ever match it.
 */
export async function freshOtpFields(options: { decoy?: boolean } = {}): Promise<{ code: string; fields: OtpFields }> {
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const codeHash = await hashPassword(options.decoy ? randomBytes(24).toString("base64url") : code);
  const expiresAt = new Date(Date.now() + OTP_CODE_TTL_MINUTES * 60 * 1000);
  return { code, fields: { codeHash, expiresAt, attempts: 0, lastSentAt: new Date() } };
}

/** Creates (or replaces) the row's pending 6-digit code and returns the plaintext to email. */
export async function createOtpCode<Where>(codes: OtpUpsertDelegate<NoInfer<Where>>, where: Where): Promise<string> {
  const { code, fields } = await freshOtpFields();
  await codes.upsert({ where, update: fields, create: { ...fields, ...where } });
  return code;
}

/** The 429 every code-sending route answers inside the resend cooldown. */
export const otpCooldownReply = (seconds: number) => ({ error: `Please wait ${seconds}s before requesting another code`, retryAfterSeconds: seconds });

/** Seconds the caller must still wait before another code email may be sent. */
export async function otpResendCooldownSecondsLeft<Where>(codes: OtpDelegate<NoInfer<Where>>, where: Where): Promise<number> {
  const record = await codes.findUnique({ where });
  if (!record) return 0;
  const msLeft = record.lastSentAt.getTime() + OTP_RESEND_COOLDOWN_SECONDS * 1000 - Date.now();
  return msLeft > 0 ? Math.ceil(msLeft / 1000) : 0;
}

/**
 * Checks the submitted code; the caller consumes the row on "ok". Every guess claims an attempt in
 * one conditional UPDATE *before* the slow compare, so parallel requests cannot exceed the cap.
 */
export async function checkOtpCode<Where>(codes: OtpDelegate<NoInfer<Where>>, where: Where, code: string): Promise<OtpOutcome> {
  const record = await codes.findUnique({ where });
  if (!record) return "missing";
  if (record.expiresAt.getTime() < Date.now()) return "expired";
  const claim = await codes.updateMany({ where: { ...where, attempts: { lt: OTP_MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } } });
  if (claim.count === 0) return "locked";
  if (await comparePassword(code, record.codeHash)) return "ok";
  return record.attempts + 1 >= OTP_MAX_ATTEMPTS ? "locked" : "invalid";
}
