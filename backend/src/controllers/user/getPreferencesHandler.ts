/**
 * GET /api/user/preferences — returns the account's settings for the settings UI.
 *
 * Responsibility: read the reminder switch, UI language and weekly goal from User.
 * Layer: backend user HTTP handlers
 * Consumers: user router
 */

import type { Response } from "express";
import { prisma } from "@project/db";
import type { AuthenticatedRequest } from "../../@types/auth.js";

export async function getPreferences(req: AuthenticatedRequest, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: { notificationsEnabled: true, language: true, weeklyGoalDays: true },
  });

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  return res.json(user);
}
