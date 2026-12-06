/**
 * GET /api/user/profile — returns the authenticated user's core profile fields.
 *
 * Responsibility: read the user for the client shell.
 * Layer: backend user HTTP handlers
 * Consumers: user router
 */

import type { Response } from "express";
import { prisma } from "@project/db";
import type { AuthenticatedRequest } from "../../@types/auth.js";
import { AUTH_ACCOUNT_SELECT, authAccountFields } from "../../utils/authAccountFields.js";

export async function getProfile(req: AuthenticatedRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true,
      email: true,
      username: true,
      avatarUrl: true,
      createdAt: true,
      notificationsEnabled: true,
      ...AUTH_ACCOUNT_SELECT,
    },
  });

  if (!user) return res.status(404).json({ error: "User not found" });

  // Never echo the credential/provider columns — only the derived flags leave the server.
  const { hashedPassword: _hash, identities: _identities, githubLogin: _github, ...publicUser } = user;
  return res.json({
    ...publicUser,
    ...authAccountFields(user),
  });
}
