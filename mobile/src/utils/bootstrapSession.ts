import axios from "axios";
import type { AppDispatch } from "@/redux/store";
import store from "@/redux/store";
import UserService from "@/services/auth-aware/UserService";
import { isAuthFailure } from "@/services/auth";
import { adoptAccountLanguage } from "@/i18n/languagePreference";
import { logError } from "@/utils/logger";
import { setAuthChecked, setBootstrapProblem } from "@/redux/session-slice";
import { readTokensAgain } from "@/utils/secureSessionTokens";
import { identityOf, setNotificationsEnabled, setUserIdentity } from "@/redux/profile-slice";
import { discardLocalAccount, resetStoresAfterLogout } from "@/utils/resetStoresAfterLogout";

function isBootstrapServerError(error: unknown): boolean {
  const status = axios.isAxiosError(error) ? error.response?.status ?? 0 : 0;
  return status >= 500 && status < 600;
}

/** A slow or silent network must not hold the splash longer: the app opens on its cached data meanwhile. */
export const COLD_START_SPLASH_MAX_MS = 5000;

let _inflight: Promise<void> | null = null;

export function bootstrapSession(dispatch: AppDispatch): Promise<void> {
  if (_inflight) return _inflight;
  _inflight = _run(dispatch).finally(() => { _inflight = null; });
  return _inflight;
}

async function _run(dispatch: AppDispatch): Promise<void> {
  // The refresh token is what keeps the session alive; an empty access token is renewed on the first 401.
  const { isAuthenticated: isAuthed, refreshToken: hydratedRefreshToken } = store.getState().session;

  if (!isAuthed) { dispatch(setAuthChecked(true)); return; }
  const token = hydratedRefreshToken || (await readTokensAgain(dispatch));
  if (token === undefined) { dispatch(setAuthChecked(true)); return; }
  // Signed in on disk but the keychain is truly empty: drop the local copy so it can never be
  // migrated as "guest progress" into someone else's sign-up.
  if (!token) { resetStoresAfterLogout(dispatch); return; }
  const userService = new UserService();
  const splashLimit = setTimeout(() => dispatch(setAuthChecked(true)), COLD_START_SPLASH_MAX_MS);

  try {
    dispatch(setBootstrapProblem(null));
    const me = await userService.getMe();
    dispatch(setUserIdentity(identityOf(me)));
    // The account is confirmed: the app opens now, the preferences load behind it.
    dispatch(setAuthChecked(true));
    // The account's language wins over this device's: it follows the learner (SPEC 9.10).
    void adoptAccountLanguage(me.language);
    const { notificationsEnabled } = await userService.getPreferences();
    dispatch(setNotificationsEnabled(notificationsEnabled));
  } catch (error) {
    logError("[AUTH]", error, { phase: "bootstrap" });
    if (isBootstrapServerError(error)) {
      dispatch(setBootstrapProblem("server"));
    } else if (isAuthFailure(error)) await discardLocalAccount(dispatch, { notifyLearner: true });
    else {
      dispatch(setBootstrapProblem("offline"));
    }
  } finally {
    clearTimeout(splashLimit);
    dispatch(setAuthChecked(true));
  }
}
