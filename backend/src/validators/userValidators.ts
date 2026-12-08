import { z } from "zod";
import { PASSWORD_MAX_LEN } from "@project/user-credentials";
import { otpCodeField, passwordField, usernameField } from "./credentialFields.js";
import { LANGUAGES } from "@project/locales";
import { isWeeklyGoalDays } from "@project/api-contract";

/** 3, 5 or 7 practice days a week (SPEC 4.5). */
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

/** The password for an account that has one, else the emailed code (S-7). */
export const deleteAccountBodySchema = z.object({
  confirmation: z.literal("DELETE"),
  password: z.string().max(PASSWORD_MAX_LEN).optional(),
  code: otpCodeField.optional(),
});

export const patchAvatarBodySchema = z.object({ avatarUrl: z.string().max(2048).url() });

export type PatchProfileBody = z.infer<typeof patchProfileBodySchema>;
export type PostChangePasswordBody = z.infer<typeof postChangePasswordBodySchema>;
export type PatchPreferencesBody = z.infer<typeof patchPreferencesBodySchema>;
export type PatchAvatarBody = z.infer<typeof patchAvatarBodySchema>;
export type DeleteAccountBody = z.infer<typeof deleteAccountBodySchema>;
