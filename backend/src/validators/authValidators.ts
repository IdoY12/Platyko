import { z } from "zod";
import { expoPushTokenSchema } from "./pushValidators.js";
import { emailField, passwordField, usernameField } from "./credentialFields.js";
import { LANGUAGES } from "@project/locales";
import { weeklyGoalDaysField } from "./userValidators.js";

/**
 * The guest's preferences, shared by register, Google, Apple and GitHub sign-up bodies. Progress is
 * never taken from the client here: the guest's attempts are merged after sign-in and the server
 * computes XP and streak from them (SPEC 4.2, SPEC 13.4).
 */
export const guestSnapshotShape = {
  notificationsEnabled: z.boolean().optional(),
  language: z.enum(LANGUAGES).optional(),
  weeklyGoalDays: weeklyGoalDaysField.optional(),
};

/** The guest's preferences carried into a newly created account; progress arrives through the guest merge. */
export type GuestSnapshot = z.infer<z.ZodObject<typeof guestSnapshotShape>>;

export const registerBodySchema = z.object({
  email: emailField,
  username: usernameField,
  password: passwordField,
  ...guestSnapshotShape,
});

export const loginBodySchema = z.object({
  email: emailField,
  password: passwordField,
});

export const refreshBodySchema = z.object({
  refreshToken: z.string().min(1, { message: "Refresh token is required" }).max(4096),
});

/** Logout names the device by its refresh token; the body is optional and may carry an empty one (then nothing is revoked). */
export const logoutBodySchema = z.object({
  refreshToken: z.string().max(4096).optional(),
  /** This device's push token: signing out stops its notifications too (SPEC 6.2). */
  pushToken: expoPushTokenSchema.optional(),
});

/** GitHub's authorization code, exchanged on the server with the PKCE verifier (SPEC 6.9). */
export const githubAuthBodySchema = z.object({
  code: z.string().min(1).max(512),
  codeVerifier: z.string().min(43).max(128),
  redirectUri: z.string().min(1).max(512),
  ...guestSnapshotShape,
});
export type GitHubAuthBody = z.infer<typeof githubAuthBodySchema>;

export const googleAuthBodySchema = z.object({
  idToken: z.string().min(1, { message: "ID token is required" }).max(8192),
  ...guestSnapshotShape,
});

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type RefreshBody = z.infer<typeof refreshBodySchema>;
export type LogoutBody = z.infer<typeof logoutBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
export type GoogleAuthBody = z.infer<typeof googleAuthBodySchema>;
