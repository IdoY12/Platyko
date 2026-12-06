import { Alert } from "react-native";
import store from "@/redux/store";
import { t } from "@/i18n/translate";
import type { AppDispatch } from "@/redux/store";
import { removeAllSnapshotRows } from "@/redux/persisted-snapshot";
import { signOut } from "@/redux/session-slice";
import { resetProfile, setNotificationsEnabled } from "@/redux/profile-slice";
import { playSignedOut } from "@/redux/play-slice";
import { resetLearning } from "@/redux/learning-slice";
import { clearSecureSessionTokens } from "@/utils/secureSessionTokens";
import { syncDailyPracticeReminder } from "@/utils/dailyGoalNotificationCheck";
import { forgetPushRegistration } from "@/utils/pushRegistration";

type ResetOptions = {
  /** True (the default) for a reset the learner did not ask for: the session was revoked, the password changed elsewhere, the account is gone. */
  notifyLearner?: boolean;
};

/** Signs the account out locally. A reset the learner did not ask for tells them so, once (the next reset finds a guest). */
export function resetStoresAfterLogout(dispatch: AppDispatch, { notifyLearner = true }: ResetOptions = {}): void {
  if (notifyLearner && store.getState().session.isAuthenticated) Alert.alert(t("shell.signedOutTitle"), t("shell.signedOutBody"));
  void clearSecureSessionTokens();
  dispatch(signOut());
  dispatch(resetProfile());
  // A logged-out device must not keep the 19:00 reminder; the guest toggle can re-enable it.
  dispatch(setNotificationsEnabled(false));
  dispatch(playSignedOut());
  dispatch(resetLearning());
  void syncDailyPracticeReminder();
  void forgetPushRegistration();
}

/** The account is gone (deleted, or the server rejected the session): drop the on-disk snapshot too, then reset. Silent unless asked to notify. */
export async function discardLocalAccount(dispatch: AppDispatch, { notifyLearner = false }: ResetOptions = {}): Promise<void> {
  await removeAllSnapshotRows();
  resetStoresAfterLogout(dispatch, { notifyLearner });
}
