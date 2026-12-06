import { z } from "zod";
import { passwordField, usernameField } from "./credentialFields.js";
import { LANGUAGES } from "@project/locales";
import { isWeeklyGoalDays } from "@project/api-contract";

/** 3, 5 or 7 practice days a week (SPEC 5.7). */
export const weeklyGoalDaysField = z.number().refine(isWeeklyGoalDays);

export const patchProfileBodySchema = z.object({
  username: usernameField.optional(),
});

export const postChangePasswordBodySchema = z.object({
  currentPassword: passwordField,
  newPassword: passwordField,
});

export const patchPreferencesBodySchema = z
  .object({
    notificationsEnabled: z.boolean(),
    language: z.enum(LANGUAGES),
    weeklyGoalDays: weeklyGoalDaysField,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: "At least one preference field is required" });

export const deleteAccountBodySchema = z.object({ confirmation: z.literal("DELETE") });

export const patchAvatarBodySchema = z.object({ avatarUrl: z.string().max(2048).url() });

export type PatchProfileBody = z.infer<typeof patchProfileBodySchema>;
export type PostChangePasswordBody = z.infer<typeof postChangePasswordBodySchema>;
export type PatchPreferencesBody = z.infer<typeof patchPreferencesBodySchema>;
export type PatchAvatarBody = z.infer<typeof patchAvatarBodySchema>;
