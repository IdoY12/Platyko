import rateLimit from "express-rate-limit";
import { raw, Router } from "express";
import {
  deleteAccount,
  postAccountDeletionCode,
  deleteGitHubLink,
  postGitHubLink,
  getAchievements,
  getGameRecord,
  getPreferences,
  getProfile,
  patchAvatar,
  patchPreferences,
  patchProfile,
  postChangePassword,
  putAvatarDirectUpload,
} from "../controllers/user/index.js";
import { changePasswordRateLimiter } from "../middlewares/authRateLimiters.js";
import { authMiddleware } from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validateBody.js";
import { githubAuthBodySchema } from "../validators/authValidators.js";
import {
  deleteAccountBodySchema,
  patchAvatarBodySchema,
  patchPreferencesBodySchema,
  patchProfileBodySchema,
  postChangePasswordBodySchema,
} from "../validators/userValidators.js";

const userLimiter = rateLimit({ windowMs: 60_000, max: 60, standardHeaders: true, legacyHeaders: false });
// Uploads are 5 MB each: a much tighter cap than the general user limiter.
const avatarUploadLimiter = rateLimit({ windowMs: 15 * 60_000, max: 10, standardHeaders: true, legacyHeaders: false });

export const userRouter = Router();
userRouter.use(userLimiter);
userRouter.use(authMiddleware);

userRouter.get("/profile", getProfile);
userRouter.get("/game-record", getGameRecord);
userRouter.get("/achievements", getAchievements);
userRouter.post("/github", validateBody(githubAuthBodySchema), postGitHubLink);
userRouter.delete("/github", deleteGitHubLink);
userRouter.patch("/profile", validateBody(patchProfileBodySchema), patchProfile);
// raw() parses the binary image body as a Buffer for this route only.
// The app-level JSON parser skips non-application/json content types.
userRouter.put("/avatar/upload", avatarUploadLimiter, raw({ type: "image/*", limit: "5mb" }), putAvatarDirectUpload);
userRouter.patch("/avatar", validateBody(patchAvatarBodySchema), patchAvatar);
userRouter.get("/preferences", getPreferences);
userRouter.patch("/preferences", validateBody(patchPreferencesBodySchema), patchPreferences);
userRouter.post("/change-password", changePasswordRateLimiter, validateBody(postChangePasswordBodySchema), postChangePassword);
// A password guess like change-password; the emailed code has its own attempt limit and cooldown.
userRouter.post("/account/deletion-code", changePasswordRateLimiter, postAccountDeletionCode);
userRouter.delete("/account", changePasswordRateLimiter, validateBody(deleteAccountBodySchema), deleteAccount);
