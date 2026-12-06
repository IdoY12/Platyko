import type { AppDispatch } from "@/redux/store";
import { signIn } from "@/redux/session-slice";
import { identityOf, setNotificationsEnabled, setUserIdentity } from "@/redux/profile-slice";
import { startAccountSession } from "@/redux/learning-slice";
import { logAuth } from "@/utils/logger";
import { adoptAccountLanguage } from "@/i18n/languagePreference";
import type User from "@/models/User";

export function dispatchSignInSuccess(
  dispatch: AppDispatch,
  user: User,
  accessToken: string,
  refreshToken: string,
): void {
  logAuth("signin:store-session", { userId: user.id });
  dispatch(
    signIn({
      userId: user.id,
      accessToken,
      refreshToken,
    }),
  );
  dispatch(setUserIdentity(identityOf(user)));

  dispatch(setNotificationsEnabled(user.notificationsEnabled));
  dispatch(startAccountSession());
  void adoptAccountLanguage(user.language);
}
