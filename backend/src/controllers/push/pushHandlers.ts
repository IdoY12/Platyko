import type { Response } from "express";
import type { PushSettings, RegisterPushTokenRequest } from "@project/api-contract";
import type { AuthenticatedRequest } from "../../@types/auth.js";
import { pushSettingsOf, registerPushToken, updatePushSettings } from "../../services/push/pushDevices.js";

export async function postPushToken(request: AuthenticatedRequest, response: Response) {
  await registerPushToken(request.user!.userId, request.validatedBody as RegisterPushTokenRequest);
  response.status(204).end();
}

export async function getPushSettings(request: AuthenticatedRequest, response: Response) {
  response.json(await pushSettingsOf(request.user!.userId));
}

export async function patchPushSettings(request: AuthenticatedRequest, response: Response) {
  response.json(await updatePushSettings(request.user!.userId, request.validatedBody as Partial<PushSettings>));
}
