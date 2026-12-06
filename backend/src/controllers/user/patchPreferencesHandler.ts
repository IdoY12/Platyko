/**
 * PATCH /api/user/preferences — updates the reminder switch and the UI language.
 *
 * Responsibility: write notificationsEnabled and language on User.
 * Layer: backend user HTTP handlers
 * Consumers: user router
 */

import type { Response } from "express";
import { prisma } from "@project/db";
import type { AuthenticatedRequest } from "../../@types/auth.js";
import { logInfo } from "../../utils/logger.js";
import type { PatchPreferencesBody } from "../../validators/userValidators.js";

export async function patchPreferences(req: AuthenticatedRequest, res: Response) {
  logInfo("[AUTH]", "preferences:update-attempt", { userId: req.user?.userId });
  const data = req.validatedBody as PatchPreferencesBody;

  const user = await prisma.user.update({
    where: { id: req.user!.userId },
    data,
    select: { notificationsEnabled: true, language: true },
  });

  return res.json(user);
}
