import { randomUUID } from "crypto";
import type { User } from "@prisma/client";
import { prisma } from "@project/db";
import { authAccountFields } from "../../utils/authAccountFields.js";
import { signAccessToken, signRefreshToken } from "../../utils/sessionJwtTokens.js";
import { storeRefreshToken } from "../../utils/storeRefreshToken.js";

/** Records the sign-in and builds the same session payload /auth/login returns. */
export async function issueSessionForUser(user: User) {
  const identities = await prisma.authIdentity.findMany({ where: { userId: user.id }, select: { provider: true }, orderBy: { createdAt: "asc" } });
  await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } });
  const tokenPayload = { userId: user.id, email: user.email, tokenVersion: user.tokenVersion };
  const accessToken = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken(tokenPayload);
  await storeRefreshToken(user.id, refreshToken, randomUUID());
  return {
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl,
      notificationsEnabled: user.notificationsEnabled,
      ...authAccountFields({ ...user, identities }),
    },
    accessToken,
    refreshToken,
  };
}
