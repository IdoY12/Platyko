import type { AppDispatch } from "@/redux/store";
import { removeAllSnapshotRows } from "@/utils/persistedSnapshot";
import { signOut } from "@/redux/session-slice";
import { resetProfile, setNotificationsEnabled } from "@/redux/profile-slice";
import { playSignedOut } from "@/redux/play-slice";
import { resetLearning } from "@/redux/learning-slice";
import { clearSecureSessionTokens } from "@/utils/secureSessionTokens";
import { syncDailyPracticeReminder } from "@/utils/dailyGoalNotificationCheck";

export function resetStoresAfterLogout(dispatch: AppDispatch): void {
  void clearSecureSessionTokens();
  dispatch(signOut());
  dispatch(resetProfile());
  // A logged-out device must not keep the 19:00 reminder; the guest toggle can re-enable it.
  dispatch(setNotificationsEnabled(false));
  dispatch(playSignedOut());
  dispatch(resetLearning());
  void syncDailyPracticeReminder();
}

/** The server says this account is gone (401, deleted): drop the on-disk snapshot too, then reset. */
export async function discardLocalAccount(dispatch: AppDispatch): Promise<void> {
  await removeAllSnapshotRows();
  resetStoresAfterLogout(dispatch);
}
