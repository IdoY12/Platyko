import type { Request, Response } from "express";
import { prisma } from "@project/db";
import { logError, logInfo, logWarn } from "../../utils/logger.js";
import { unexpectedErrorReply } from "../../utils/dbErrors.js";
import { verifyRefreshToken } from "../../utils/sessionJwtTokens.js";
import { hashRefreshToken } from "../../utils/storeRefreshToken.js";
import type { LogoutBody } from "../../validators/authValidators.js";

/**
 * Signs out this device only (L-8): the refresh-token family the device holds is deleted, so it can
 * never refresh again, and its access token lapses within its 15 minutes; the device's push token
 * goes with it. Other devices stay signed
 * in; "sign out everywhere" is what a password change or reset does.
 */
export async function authLogoutHandler(request: Request, response: Response): Promise<void> {
  const body = request.validatedBody as LogoutBody | undefined;
  const refreshTokenValue = body?.refreshToken ?? "";
  let claims: { userId: string } | null = null;
  try {
    claims = refreshTokenValue ? verifyRefreshToken(refreshTokenValue) : null;
  } catch {
    /* invalid token */
  }
  try {
    const stored = claims ? await prisma.refreshToken.findUnique({ where: { tokenHash: hashRefreshToken(refreshTokenValue) }, select: { userId: true, family: true } }) : null;
    if (!claims || !stored || stored.userId !== claims.userId) {
      logWarn("[AUTH]", "logout:invalid-credentials");
      response.status(401).json({ error: "Invalid credentials" });
      return;
    }
    await prisma.$transaction([
      prisma.refreshToken.deleteMany({ where: { userId: stored.userId, family: stored.family } }),
      ...(body?.pushToken ? [prisma.pushToken.deleteMany({ where: { userId: stored.userId, token: body.pushToken } })] : []),
    ]);
    logInfo("[AUTH]", "logout:success", { userId: stored.userId });
    response.json({ ok: true });
  } catch (error) {
    logError("[AUTH]", error, { phase: "logout" });
    const reply = unexpectedErrorReply(error, "Logout failed");
    response.status(reply.status).json(reply.body);
  }
}
