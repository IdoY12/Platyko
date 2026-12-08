import { Router } from "express";
import * as push from "../controllers/push/pushHandlers.js";
import { authMiddleware } from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validateBody.js";
import { pushSettingsPatchSchema, registerPushTokenSchema } from "../validators/pushValidators.js";

/** Server push (SPEC 5.2): the device's Expo token, and which kinds of notification the learner wants. Accounts only. */
export const pushRouter = Router();
pushRouter.use(authMiddleware);

pushRouter.post("/tokens", validateBody(registerPushTokenSchema), push.postPushToken);
pushRouter.get("/settings", push.getPushSettings);
pushRouter.patch("/settings", validateBody(pushSettingsPatchSchema), push.patchPushSettings);
