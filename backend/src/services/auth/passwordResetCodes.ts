import { prisma } from "@project/db";
import { hashPassword } from "../../utils/passwordHashing.js";
import { checkOtpCode, createOtpCode, otpResendCooldownSecondsLeft, type OtpOutcome } from "./otpCodes.js";

/** Creates (or replaces) the user's pending 6-digit reset code and returns the plaintext to email. */
export function createPasswordResetCode(userId: string): Promise<string> {
  return createOtpCode(prisma.passwordReset, { userId });
}

/** Seconds the user must still wait before another reset email may be sent. */
export function passwordResetCooldownSecondsLeft(userId: string): Promise<number> {
  return otpResendCooldownSecondsLeft(prisma.passwordReset, { userId });
}

/**
 * Checks the submitted code; on success sets the new password, revokes every
 * outstanding session (tokenVersion bump + refresh-token wipe), and deletes the
 * used code — one transaction so a consumed code can never be replayed.
 */
export async function consumePasswordResetCode(userId: string, code: string, newPassword: string): Promise<OtpOutcome> {
  const outcome = await checkOtpCode(prisma.passwordReset, { userId }, code);
  if (outcome !== "ok") return outcome;
  const hashedPassword = await hashPassword(newPassword);
  // The row is claimed first: a parallel confirm with the same code finds nothing and gets "missing", not a 500.
  const consumed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.passwordReset.deleteMany({ where: { userId } });
    if (count === 0) return false;
    await tx.user.update({ where: { id: userId }, data: { hashedPassword, tokenVersion: { increment: 1 } } });
    await tx.refreshToken.deleteMany({ where: { userId } });
    // Every device is signed out, so none keeps receiving push (SPEC 6.2).
    await tx.pushToken.deleteMany({ where: { userId } });
    return true;
  });
  return consumed ? "ok" : "missing";
}
