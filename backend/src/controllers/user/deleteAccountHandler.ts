import type { Response } from "express";
import { prisma } from "@project/db";
import type { AuthenticatedRequest } from "../../@types/auth.js";
import { deleteAvatarObject, extractAvatarKeyFromUrl } from "../../utils/storage.js";
import { logWarn } from "../../utils/logger.js";
import { comparePassword } from "../../utils/passwordHashing.js";
import { revokeAppleGrant } from "../../services/auth/appleGrant.js";
import { checkOtpCode, OTP_OUTCOME_ERRORS, otpCooldownReply } from "../../services/auth/otpCodes.js";
import { createPasswordResetCode, passwordResetCooldownSecondsLeft } from "../../services/auth/passwordResetCodes.js";
import { sendAccountDeletionCodeEmail } from "../../services/auth/sendAccountDeletionEmail.js";
import { EMAIL_SEND_FAILED_MESSAGE } from "../../services/auth/sendVerificationEmail.js";
import type { DeleteAccountBody } from "../../validators/userValidators.js";

const CURRENT_PASSWORD_WRONG = { error: "Current password is incorrect" };
const PASSWORD_ACCOUNT_MESSAGE = "This account confirms deletion with its password.";

/**
 * Emails a social-only account the code that confirms its deletion (S-7). It is the account's
 * emailed one-time code (the password-reset row): either use proves the learner reads the mailbox.
 */
export async function postAccountDeletionCode(req: AuthenticatedRequest, res: Response) {
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId }, select: { id: true, email: true, hashedPassword: true } });
  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.hashedPassword) return res.status(400).json({ error: PASSWORD_ACCOUNT_MESSAGE });
  const cooldownSeconds = await passwordResetCooldownSecondsLeft(user.id);
  if (cooldownSeconds > 0) return res.status(429).json(otpCooldownReply(cooldownSeconds));
  const code = await createPasswordResetCode(user.id);
  if (!(await sendAccountDeletionCodeEmail(user.email, code))) return res.status(502).json({ error: EMAIL_SEND_FAILED_MESSAGE });
  return res.json({ sent: true });
}

/**
 * Deletes the account (SPEC 3.3) after a fresh proof that the owner asks: the password, or for an
 * account without one the code emailed by `postAccountDeletionCode`. A stolen access token alone
 * cannot delete an account.
 */
export async function deleteAccount(req: AuthenticatedRequest, res: Response) {
  const userId = req.user!.userId;
  const { password, code } = req.validatedBody as DeleteAccountBody;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, avatarUrl: true, hashedPassword: true },
  });

  if (!user) return res.status(404).json({ error: "User not found" });
  if (user.hashedPassword) {
    if (!password || !(await comparePassword(password, user.hashedPassword))) return res.status(401).json(CURRENT_PASSWORD_WRONG);
  } else {
    const outcome = code ? await checkOtpCode(prisma.passwordReset, { userId }, code) : "missing";
    if (outcome !== "ok") return res.status(400).json({ error: OTP_OUTCOME_ERRORS[outcome] });
  }

  const avatarKey = user.avatarUrl ? extractAvatarKeyFromUrl(user.avatarUrl) : null;
  const appleGrant = await prisma.authIdentity.findUnique({ where: { userId_provider: { userId, provider: "APPLE" } }, select: { providerRefreshToken: true } });

  // Every row the user owns cascades with the account.
  await prisma.user.delete({ where: { id: userId } });

  // Apple requires the Sign in with Apple grant to be revoked when the account is deleted.
  if (appleGrant?.providerRefreshToken) await revokeAppleGrant(appleGrant.providerRefreshToken);

  if (avatarKey) {
    try {
      await deleteAvatarObject(avatarKey);
    } catch (error) {
      logWarn("[USER]", "avatar:delete-failed-during-account-delete", {
        userId,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return res.status(204).send();
}
