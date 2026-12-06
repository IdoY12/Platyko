import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { attachAppShellForegroundInfrastructure } from "@/utils/appShellForegroundSetup";
import { attachAppShellSessionForegroundSync } from "@/utils/appShellSessionForeground";
import store from "@/redux/store";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { bootstrapSession } from "@/utils/bootstrapSession";
import { hydrateStoreFromStorage } from "@/utils/hydrateStore";
import { getStreakCalendarDate } from "@/utils/streakCalendar";
import { logAuth } from "@/utils/logger";
import { subscribeStoreToHybridStorage } from "@/utils/appShellPersistence";
import { isDailyGoalMet, syncDailyPracticeReminder } from "@/utils/dailyGoalNotificationCheck";
import { forgetPushRegistration, syncPushRegistration } from "@/utils/pushRegistration";
import * as Notifications from "expo-notifications";
import { setBootstrapProblem } from "@/redux/session-slice";
import { playService } from "@/services/playSocket";

export function useAppShell() {
  const dispatch = useAppDispatch();
  const bootstrapProblem = useAppSelector((s) => s.session.bootstrapProblem);
  const [isConnected, setIsConnected] = useState(true);
  const hasHydrated = useAppSelector((s) => s.session.hasHydrated);
  const authChecked = useAppSelector((s) => s.session.authChecked);
  const isAuthenticated = useAppSelector((s) => s.session.isAuthenticated);
  const isGuest = useAppSelector((s) => s.session.isGuest);
  // Meeting the day's goal removes today's reminder at once.
  const dailyGoalMet = useAppSelector((s) => isDailyGoalMet(s, getStreakCalendarDate()));
  const notificationsEnabled = useAppSelector((s) => s.profile.notificationsEnabled);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  const retryBootstrap = useCallback(() => {
    dispatch(setBootstrapProblem(null));
    void bootstrapSession(dispatch);
  }, [dispatch]);
  const dismissBootstrapProblem = useCallback(() => dispatch(setBootstrapProblem(null)), [dispatch]);

  useEffect(() => attachAppShellForegroundInfrastructure(setIsConnected), []);

  // Writing starts only after the saved state was read (or safely backed up): never over unread data.
  const [mayPersist, setMayPersist] = useState(false);
  useEffect(() => {
    void hydrateStoreFromStorage(dispatch).then(setMayPersist);
  }, [dispatch]);

  useEffect(() => {
    if (!hasHydrated) return;
    // Read the token from the store directly: it is only logged here, and selecting
    // it would re-run this bootstrap effect on every token refresh.
    logAuth("bootstrap:start", { isAuthenticated, hasAccessToken: Boolean(store.getState().session.accessToken) });
    void bootstrapSession(dispatch);
  }, [dispatch, hasHydrated, isAuthenticated, isGuest]);

  useEffect(() => {
    if (!hasHydrated || !mayPersist) return;
    return subscribeStoreToHybridStorage(store);
  }, [hasHydrated, mayPersist]);

  // The game connection opens once the session is confirmed, wherever the learner is, so a game
  // that was running when the app closed resumes (SPEC 7.7). It belongs to the signed-in account:
  // signing out, by any path, closes it.
  useEffect(() => {
    if (!authChecked) return;
    if (isAuthenticated) playService.connect();
    else playService.disconnect();
  }, [authChecked, isAuthenticated]);

  // The reminder may just have been granted the OS permission, which push registration then uses.
  useEffect(() => {
    if (!hasHydrated) return;
    void syncDailyPracticeReminder().then(syncPushRegistration);
  }, [hasHydrated, isGuest, isAuthenticated, dailyGoalMet, notificationsEnabled]);

  // A signed-in device registers for push, again when the OS rotates its token (SPEC 6.2). Any
  // sign-out, asked for or not, ends the registration, so the next sign-in registers afresh.
  useEffect(() => {
    if (!authChecked) return;
    if (!isAuthenticated) {
      void forgetPushRegistration();
      return;
    }
    void syncPushRegistration();
    const subscription = Notifications.addPushTokenListener(() => void syncPushRegistration());
    return () => subscription.remove();
  }, [authChecked, isAuthenticated]);

  useEffect(() => {
    if (!hasHydrated) return;
    return attachAppShellSessionForegroundSync(appStateRef, dispatch);
  }, [hasHydrated, dispatch]);

  return { isConnected, bootstrapProblem, retryBootstrap, dismissBootstrapProblem };
}
