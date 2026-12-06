import { useCallback, useEffect } from "react";
import { useRemoteData } from "@/components/common/RemoteStatus/useRemoteData";
import { useAppDispatch } from "@/redux/hooks";
import { identityOf, setNotificationsEnabled, setUserIdentity } from "@/redux/profile-slice";
import { applyNotificationsToggle } from "@/utils/profileUiAndPreferences";
import { useAuthenticatedService } from "@/hooks/useAuthenticatedService";
import UserServiceClass from "@/services/auth-aware/UserService";
import { useProfileAccountHandlers } from "./useProfileAccountHandlers";
import { useProfileAvatarHandlers } from "./useProfileAvatarHandlers";
import { useProfileDraftState } from "./useProfileDraftState";
import { useProfileRedux } from "./useProfileRedux";

/** Everything the Settings screen reads and does with the account; guests get the local parts. */
export function useAccountSettings() {
  const dispatch = useAppDispatch();
  const user = useAuthenticatedService(UserServiceClass);
  const profileRedux = useProfileRedux();
  const profileDraft = useProfileDraftState(profileRedux);
  const { setDraftUsername, setDraftNotifications } = profileDraft;

  useEffect(() => setDraftUsername(profileRedux.username), [profileRedux.username, setDraftUsername]);

  // Only signed-in vs. guest matters here; a token rotation must not refetch and overwrite drafts.
  const hasSession = Boolean(profileRedux.accessToken);
  const loadProfile = useCallback(() => user.getProfile(), [user]);
  const { state: profileLoad, reload: reloadProfile } = useRemoteData(loadProfile, "load-profile");
  useEffect(() => {
    if (hasSession) reloadProfile();
  }, [hasSession, reloadProfile]);
  useEffect(() => {
    if (profileLoad.status !== "ready") return;
    dispatch(setUserIdentity(identityOf(profileLoad.data)));
    dispatch(setNotificationsEnabled(profileLoad.data.notificationsEnabled));
    setDraftNotifications(profileLoad.data.notificationsEnabled);
  }, [profileLoad, dispatch, setDraftNotifications]);

  const handlers = useProfileAccountHandlers(profileRedux, profileDraft, user);
  const { onAvatarPress } = useProfileAvatarHandlers(profileRedux, profileDraft, user);

  const onNotificationsEnabledChange = useCallback(
    (notificationsEnabled: boolean) => applyNotificationsToggle(notificationsEnabled, user, dispatch, setDraftNotifications, profileRedux),
    [dispatch, profileRedux, setDraftNotifications, user],
  );

  return { ...profileRedux, ...profileDraft, profileLoadStatus: profileLoad.status, reloadProfile, onAvatarPress, onNotificationsEnabledChange, ...handlers };
}

export type AccountSettings = ReturnType<typeof useAccountSettings>;
