/**
 * Express router for registration, login, token refresh, profile bootstrap, and logout.
 *
 * Responsibility: mount auth handlers with per-route rate limits and JWT gate for /me.
 * Layer: backend HTTP
 * Depends on: auth controllers, authMiddleware, authRateLimiters, validateBody middleware, validators/authValidators
 * Consumers: app.ts
 */

import { Router } from "express";
import { authAppleHandler } from "../controllers/auth/authAppleHandler.js";
import { authGitHubConfigHandler, authGitHubHandler } from "../controllers/auth/authGitHubHandler.js";
import { authGoogleHandler } from "../controllers/auth/authGoogleHandler.js";
import { authLoginHandler } from "../controllers/auth/authLoginHandler.js";
import { authLogoutHandler } from "../controllers/auth/authLogoutHandler.js";
import { authMeHandler } from "../controllers/auth/authMeHandler.js";
import { authPasswordResetConfirmHandler } from "../controllers/auth/authPasswordResetConfirmHandler.js";
import { authPasswordResetRequestHandler } from "../controllers/auth/authPasswordResetRequestHandler.js";
import { authRefreshHandler } from "../controllers/auth/authRefreshHandler.js";
import { authRegisterHandler } from "../controllers/auth/authRegisterHandler.js";
import { authResendVerificationHandler } from "../controllers/auth/authResendVerificationHandler.js";
import { authVerifyEmailHandler } from "../controllers/auth/authVerifyEmailHandler.js";
import { authMiddleware } from "../middlewares/auth.js";
import {
  authCodeIpRateLimiter,
  authIpRateLimiter,
  authLoginRateLimiter,
  authLogoutRateLimiter,
  authPasswordResetConfirmRateLimiter,
  authPasswordResetRequestRateLimiter,
  authRefreshRateLimiter,
  authRegisterRateLimiter,
  authResendVerificationRateLimiter,
  authSocialRateLimiter,
  authVerifyEmailRateLimiter,
  resetCodeLimiter,
  signUpCodeLimiter,
} from "../middlewares/authRateLimiters.js";
import { validateBody } from "../middlewares/validateBody.js";
import { appleAuthBodySchema } from "../validators/appleAuthValidators.js";
import { githubAuthBodySchema, googleAuthBodySchema, loginBodySchema, logoutBodySchema, refreshBodySchema, registerBodySchema } from "../validators/authValidators.js";
import { resendVerificationBodySchema, verifyEmailBodySchema } from "../validators/emailVerificationValidators.js";
import { confirmPasswordResetBodySchema, requestPasswordResetBodySchema } from "../validators/passwordResetValidators.js";

export const authRouter = Router();

// Routes with an email: a loose per-address cap first, then a tight one per address and email (S-9).
authRouter.post("/register", authCodeIpRateLimiter, validateBody(registerBodySchema), authRegisterRateLimiter, signUpCodeLimiter, authRegisterHandler);
authRouter.post("/verify-email", authIpRateLimiter, validateBody(verifyEmailBodySchema), authVerifyEmailRateLimiter, authVerifyEmailHandler);
authRouter.post("/verify-email/resend", authCodeIpRateLimiter, validateBody(resendVerificationBodySchema), authResendVerificationRateLimiter, signUpCodeLimiter, authResendVerificationHandler);
authRouter.post("/password-reset/request", authCodeIpRateLimiter, validateBody(requestPasswordResetBodySchema), authPasswordResetRequestRateLimiter, resetCodeLimiter, authPasswordResetRequestHandler);
authRouter.post("/password-reset/confirm", authIpRateLimiter, validateBody(confirmPasswordResetBodySchema), authPasswordResetConfirmRateLimiter, authPasswordResetConfirmHandler);
authRouter.post("/login", authIpRateLimiter, validateBody(loginBodySchema), authLoginRateLimiter, authLoginHandler);
authRouter.post("/google", authSocialRateLimiter, validateBody(googleAuthBodySchema), authGoogleHandler);
authRouter.get("/github/config", authGitHubConfigHandler);
authRouter.post("/github", authSocialRateLimiter, validateBody(githubAuthBodySchema), authGitHubHandler);
authRouter.post("/apple", authSocialRateLimiter, validateBody(appleAuthBodySchema), authAppleHandler);
authRouter.post("/refresh", authRefreshRateLimiter, validateBody(refreshBodySchema), authRefreshHandler);
authRouter.get("/me", authMiddleware, authMeHandler);
authRouter.post("/logout", authLogoutRateLimiter, validateBody(logoutBodySchema), authLogoutHandler);
