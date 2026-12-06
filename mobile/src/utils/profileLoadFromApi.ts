import type { AppDispatch } from "@/redux/store";
import type UserService from "@/services/auth-aware/UserService";
import { logError } from "@/utils/logger";
import { setNotificationsEnabled, identityOf, setUserIdentity } from "@/redux/profile-slice";

export async function fetchAndApplyProfile(
  user: UserService,
  dispatch: AppDispatch,
  setDraftNotifications: (enabled: boolean) => void,
  isActive: () => boolean,
): Promise<void> {
  try {
    const profile = await user.getProfile();

    if (!isActive()) return;

    dispatch(setUserIdentity(identityOf(profile)));
    dispatch(setNotificationsEnabled(profile.notificationsEnabled));
    setDraftNotifications(profile.notificationsEnabled);
  } catch (error) {
    logError("[PROFILE]", error, { phase: "load-profile" });
  }
}
