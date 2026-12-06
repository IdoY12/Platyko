import type { MutableRefObject } from "react";
import NetInfo from "@react-native-community/netinfo";
import { AppState, type AppStateStatus } from "react-native";
import type { AppDispatch } from "@/redux/store";
import store from "@/redux/store";
import { refreshSessionOrLogoutOnForeground } from "@/utils/appShellPersistence";
import { syncDailyPracticeReminder } from "@/utils/dailyGoalNotificationCheck";
import { bootstrapSession } from "@/utils/bootstrapSession";
import { syncLearningProgress } from "@/redux/learning-sync";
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
      if (isAuthenticated && refreshToken) {
        void refreshSessionOrLogoutOnForeground(dispatch);
        void syncLearningProgress(dispatch, () => store.getState());
      }
      void syncDailyPracticeReminder();
    }
    appStateRef.current = next;
  });
  // Work queued offline goes out the moment the network is back (a guest has no queue: the sync ignores guests).
  let wasConnected: boolean | null = null;
  const unsubscribeNetwork = NetInfo.addEventListener((state) => {
    if (state.isConnected === true && wasConnected === false) void syncLearningProgress(dispatch, () => store.getState());
    if (state.isConnected !== null) wasConnected = state.isConnected;
  });
  return () => { sub.remove(); unsubscribeNetwork(); };
}
