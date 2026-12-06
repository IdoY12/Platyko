import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import store from "@/redux/store";
import PushService from "@/services/auth-aware/PushService";
import { logError } from "@/utils/logger";

/** What this device last registered, so an unchanged token is not sent again on every launch. */
const REGISTRATION_KEY = "pushRegistration";
type Registration = { userId: string; token: string; timeZone: string };

/** The EAS project the Expo push token belongs to; a build without one cannot receive push (DEPLOY.md). */
function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? (Constants.easConfig as { projectId?: string } | null | undefined)?.projectId;
}

async function storedRegistration(): Promise<Registration | null> {
  return JSON.parse((await AsyncStorage.getItem(REGISTRATION_KEY)) ?? "null") as Registration | null;
}

let syncQueue: Promise<void> = Promise.resolve();

/**
 * Registers this device for server push (SPEC 6.2) while an account is signed in, and again when
 * the token, the account or the time zone changes. It never asks for the OS permission: that is
 * asked with the first reminder or when a notification kind is turned on in Settings.
 */
export function syncPushRegistration(): Promise<void> {
  syncQueue = syncQueue.then(runPushRegistration, runPushRegistration);
  return syncQueue;
}

async function runPushRegistration(): Promise<void> {
  const { session } = store.getState();
  const project = projectId();
  if (!session.isAuthenticated || !session.userId || !project) return;
  try {
    if ((await Notifications.getPermissionsAsync()).status !== Notifications.PermissionStatus.GRANTED) return;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: project })).data;
    const registration: Registration = { userId: session.userId, token, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    const stored = await storedRegistration();
    if (stored && stored.userId === registration.userId && stored.token === token && stored.timeZone === registration.timeZone) return;
    await new PushService().registerToken({ token, platform: Platform.OS === "ios" ? "ios" : "android", timeZone: registration.timeZone });
    await AsyncStorage.setItem(REGISTRATION_KEY, JSON.stringify(registration));
  } catch (error) {
    logError("[PUSH]", error, { phase: "register" });
  }
}

/** The token this device registered, sent with sign-out so the server forgets it. */
export async function registeredPushToken(): Promise<string | undefined> {
  return (await storedRegistration())?.token;
}

/** Every sign-out, asked for or not, ends the registration: the next sign-in registers afresh. */
export async function forgetPushRegistration(): Promise<void> {
  await AsyncStorage.removeItem(REGISTRATION_KEY);
}
