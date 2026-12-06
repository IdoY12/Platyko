/**
 * PATCH /api/user/preferences — updates the reminder switch, the UI language and the weekly goal.
 *
 * Responsibility: write notificationsEnabled, language and weeklyGoalDays on User.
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
    select: { notificationsEnabled: true, language: true, weeklyGoalDays: true },
  });

  return res.json(user);
}
