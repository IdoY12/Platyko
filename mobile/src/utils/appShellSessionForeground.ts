import type { MutableRefObject } from "react";
import { AppState, type AppStateStatus } from "react-native";
import type { AppDispatch } from "@/redux/store";
import store from "@/redux/store";
import { refreshSessionOrLogoutOnForeground } from "@/utils/appShellPersistence";
import { syncDailyPracticeReminder } from "@/utils/dailyGoalNotificationCheck";
import { bootstrapSession } from "@/utils/bootstrapSession";
import { retryUnsavedTokens } from "@/utils/secureSessionTokens";

export function attachAppShellSessionForegroundSync(
  appStateRef: MutableRefObject<AppStateStatus>,
  dispatch: AppDispatch,
): () => void {
  const sub = AppState.addEventListener("change", (next) => {
    if (appStateRef.current !== "active" && next === "active") {
      retryUnsavedTokens();
      const { refreshToken, isAuthenticated } = store.getState().session;
      if (isAuthenticated && !refreshToken) void bootstrapSession(dispatch); // keychain unreadable at launch: try again
      if (isAuthenticated && refreshToken) void refreshSessionOrLogoutOnForeground(dispatch);
      void syncDailyPracticeReminder();
    }
    appStateRef.current = next;
  });
  return () => sub.remove();
}
