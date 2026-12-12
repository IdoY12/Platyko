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
 * Registers this device for server push (SPEC 5.2) while an account is signed in, and again when
 * the token, the account or the time zone changes. A signed-in device that was never asked for the
 * OS permission (it skipped the reminder step, or signed in from the first screen) is asked once
 * here, because every kind is on by default and nothing could arrive otherwise.
 */
export function syncPushRegistration(): Promise<void> {
  syncQueue = syncQueue.then(runPushRegistration, runPushRegistration);
  return syncQueue;
}

/** The OS only ever shows its dialog while undecided; a denial is final until the learner changes it in the phone's settings. */
async function permissionAfterAsking(): Promise<Notifications.PermissionStatus> {
  const current = await Notifications.getPermissionsAsync();
  if (current.status !== Notifications.PermissionStatus.UNDETERMINED) return current.status;
  return (await Notifications.requestPermissionsAsync()).status;
}

async function runPushRegistration(): Promise<void> {
  const { session } = store.getState();
  const project = projectId();
  if (!session.isAuthenticated || !session.userId || !project) return;
  try {
    if ((await permissionAfterAsking()) !== Notifications.PermissionStatus.GRANTED) return;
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
