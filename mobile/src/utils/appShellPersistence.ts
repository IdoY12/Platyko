import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import store from "@/redux/store";
import type { AppDispatch } from "@/redux/store";
import UserService from "@/services/auth-aware/UserService";
import { identityOf, setUserIdentity } from "@/redux/profile-slice";
import { createSnapshotSplitter, writeSnapshotParts } from "@/redux/persisted-snapshot";
import { persistTokens, waitForTokenWrites } from "@/utils/secureSessionTokens";
import { logError } from "@/utils/logger";
import { discardLocalAccount } from "@/utils/resetStoresAfterLogout";
import { isAuthFailure } from "@/services/auth";

const logSnapshotWriteFailure = (error: unknown) => logError("[APP]", error, { phase: "persist-snapshot" });

/** Writes the debounced snapshot at once; set while the store is mirrored to disk. */
let writePendingSnapshot: (() => Promise<void>) | null = null;

/** Puts the newest state and tokens on disk now, before something that restarts the app. */
export async function flushPersistedState(): Promise<void> {
  await writePendingSnapshot?.();
  await waitForTokenWrites();
}

/**
 * Mirrors Redux to disk: tokens go to SecureStore the moment they change (every sign-in, refresh
 * and re-login), everything else to AsyncStorage with the tokens zeroed out, debounced 500 ms.
 * Boot flags and the legacy curriculum cache are left out so every launch re-checks
 * the session and re-fetches content (server-side content fixes reach installed apps).
 */
export function subscribeStoreToHybridStorage(appStore: typeof store): () => void {
  const splitSnapshot = createSnapshotSplitter();
  const lastQueued: Record<string, string> = {};
  let unwrittenParts: Record<string, string> = {};
  // Seeded with what hydration produced: subscribing must never "write back" an unread (null) pair over the keychain.
  let previousTokens = `${appStore.getState().session.accessToken ?? ""}|${appStore.getState().session.refreshToken ?? ""}`;
  let writeTimer: ReturnType<typeof setTimeout> | null = null;
  const writeNow = async () => {
    if (writeTimer) clearTimeout(writeTimer);
    writeTimer = null;
    const batch = unwrittenParts;
    unwrittenParts = {};
    if (Object.keys(batch).length === 0) return;
    try {
      await writeSnapshotParts(batch);
    } catch (error) {
      unwrittenParts = { ...batch, ...unwrittenParts }; // the next change writes them again
      throw error;
    }
  };
  writePendingSnapshot = async () => { if (writeTimer) await writeNow(); };
  // A guest's last answer lives only on this device: never lose it to a kill inside the debounce window.
  const background = AppState.addEventListener("change", (next) => { if (next !== "active" && writeTimer) void writeNow().catch(logSnapshotWriteFailure); });
  const unsubscribe = appStore.subscribe(() => {
    const state = appStore.getState();
    const tokens = `${state.session.accessToken ?? ""}|${state.session.refreshToken ?? ""}`;
    if (tokens !== previousTokens) {
      previousTokens = tokens;
      persistTokens(state.session.accessToken, state.session.refreshToken);
    }
    const parts = splitSnapshot({
      session: { ...state.session, accessToken: null, refreshToken: null, hasHydrated: false, authChecked: false, bootstrapProblem: null },
      // The email is private and comes back from /auth/me at every launch, so it never rests in plain storage.
      profile: { ...state.profile, email: "" },
      // The map and opened lessons stay on disk so lessons keep working offline (SPEC 9.12).
      learning: state.learning,
      // A link opened before sign-in survives the restart that adopting the account's language may cause
      // right after it; a guest's waiting link is not kept, so a later launch does not ask to sign in again.
      pendingLink: state.session.isAuthenticated ? state.play.pendingLink : null,
    });
    const changedParts = Object.entries(parts).filter(([key, text]) => text !== lastQueued[key]);
    if (changedParts.length === 0) return;
    for (const [key, text] of changedParts) { lastQueued[key] = text; unwrittenParts[key] = text; }
    if (writeTimer) clearTimeout(writeTimer);
    writeTimer = setTimeout(() => void writeNow().catch(logSnapshotWriteFailure), 500);
  });
  return () => { if (writeTimer) { clearTimeout(writeTimer); writeTimer = null; } writePendingSnapshot = null; background.remove(); unsubscribe(); };
}

/**
 * Android 8+ needs the notification channel to exist before anything is scheduled on it. This never
 * prompts the user: the permission dialog is requested by syncDailyPracticeReminder, right when a
 * reminder is about to be scheduled (after onboarding, with notifications switched on).
 */
export async function ensureAppShellNotificationChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("practice-reminders", {
    name: "Practice reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/** Revalidates the session (renewing the access token when needed); true when it is usable right now. */
export async function refreshSessionOrLogoutOnForeground(dispatch: AppDispatch): Promise<boolean> {
  try {
    const me = await new UserService().getMe();
    dispatch(setUserIdentity(identityOf(me)));
    return true;
  } catch (error) {
    if (isAuthFailure(error)) await discardLocalAccount(dispatch, { notifyLearner: true });
    else logError("[AUTH]", error, { phase: "foreground-sync" });
    return false;
  }
}
