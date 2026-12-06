import type { Request, Response } from "express";
import { prisma } from "@project/db";
import { logError, logInfo, logWarn } from "../../utils/logger.js";
import { unexpectedErrorReply } from "../../utils/dbErrors.js";
import type { ResendVerificationBody } from "../../validators/emailVerificationValidators.js";
import {
  findPendingRegistration,
  pendingResendCooldownSecondsLeft,
  refreshPendingRegistrationCode,
} from "../../services/auth/pendingRegistrations.js";
import { otpCooldownReply } from "../../services/auth/otpCodes.js";
import { EMAIL_SEND_FAILED_MESSAGE, sendVerificationCodeEmail } from "../../services/auth/sendVerificationEmail.js";
import { sendAccountExistsEmail } from "../../services/auth/sendAccountExistsEmail.js";
import { PENDING_MISSING_MESSAGE, PENDING_REPLACED_MESSAGE } from "./authVerifyEmailHandler.js";

/** A decoy pending row (the address has an account) gets a fresh decoy code and the owner another notice, never a code. */
export async function authResendVerificationHandler(request: Request, response: Response): Promise<void> {
  const { email, registrationToken } = request.validatedBody as ResendVerificationBody;
  logInfo("[AUTH]", "resend-verification:attempt", { email });
  try {
    const pending = await findPendingRegistration(email, registrationToken);
    if (pending === "missing" || pending === "replaced") {
      logWarn("[AUTH]", "resend-verification:no-pending", { email, reason: pending });
      response.status(pending === "missing" ? 404 : 409).json({ error: pending === "missing" ? PENDING_MISSING_MESSAGE : PENDING_REPLACED_MESSAGE });
      return;
    }
    const cooldownSeconds = await pendingResendCooldownSecondsLeft(email);
    if (cooldownSeconds > 0) {
      logWarn("[AUTH]", "resend-verification:cooldown", { email, cooldownSeconds });
      response.status(429).json(otpCooldownReply(cooldownSeconds));
      return;
    }
    const hasAccount = (await prisma.user.findUnique({ where: { email }, select: { id: true } })) !== null;
    const code = await refreshPendingRegistrationCode(email, { decoy: hasAccount });
    const emailSent = hasAccount ? await sendAccountExistsEmail(email) : await sendVerificationCodeEmail(email, code);
    if (!emailSent) {
      response.status(502).json({ error: EMAIL_SEND_FAILED_MESSAGE });
      return;
    }
    logInfo("[AUTH]", "resend-verification:sent", { email });
    response.locals.codeEmailQueued = true;
    response.json({ sent: true });
  } catch (error) {
    logError("[AUTH]", error, { phase: "resend-verification" });
    const reply = unexpectedErrorReply(error, "Could not resend the code");
    response.status(reply.status).json(reply.body);
  }
}
