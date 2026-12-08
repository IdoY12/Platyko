import { z } from "zod";
import { PUSH_PLATFORMS, PUSH_SETTING_KINDS } from "@project/api-contract";

/** An Expo push token exactly as `getExpoPushTokenAsync` returns it (SPEC 5.2). */
export const expoPushTokenSchema = z.string().regex(/^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{8,200}\]$/);

const isTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

export const registerPushTokenSchema = z.object({ token: expoPushTokenSchema, platform: z.enum(PUSH_PLATFORMS), timeZone: z.string().max(64).refine(isTimeZone) });
export const pushSettingsPatchSchema = z.strictObject(Object.fromEntries(PUSH_SETTING_KINDS.map((kind) => [kind, z.boolean().optional()])) as Record<(typeof PUSH_SETTING_KINDS)[number], z.ZodOptional<z.ZodBoolean>>);
