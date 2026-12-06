import { Alert } from "react-native";
import { logError } from "@/utils/logger";
import store from "@/redux/store";
import type { AppDispatch } from "@/redux/store";
import { syncLearningProgress } from "@/redux/learning-sync";
import { t } from "@/i18n/translate";
import UserService from "@/services/auth-aware/UserService";
import { registeredPushToken } from "@/utils/pushRegistration";
import { resetStoresAfterLogout } from "@/utils/resetStoresAfterLogout";

/** Resolves true only when the learner chooses to sign out although some progress never reached the account. */
function confirmLosingUnsyncedProgress(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      t("settings.unsyncedTitle"),
      t("settings.unsyncedBody"),
      [
        { text: t("common.cancel"), style: "cancel", onPress: () => resolve(false) },
        { text: t("settings.unsyncedConfirm"), style: "destructive", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** Signs out on purpose: queued learning work is sent first, and the learner is warned if it cannot be. */
export async function confirmLogout(
  dispatch: AppDispatch,
  accessToken: string | null,
  refreshToken: string | null,
): Promise<void> {
  const everythingSynced = await syncLearningProgress(dispatch, () => store.getState());
  if (!everythingSynced && !(await confirmLosingUnsyncedProgress())) return;
  try {
    if (accessToken) {
      await new UserService().logout(refreshToken ?? "", await registeredPushToken());
    }
  } catch (error) {
    // Still clear the local session when the network call fails.
    logError("[AUTH]", error, { phase: "logout" });
  } finally {
    resetStoresAfterLogout(dispatch, { notifyLearner: false });
  }
}
