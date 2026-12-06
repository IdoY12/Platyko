import type { AppDispatch } from "@/redux/store";
import { hydrateSession, setBootstrapProblem, setHasHydrated } from "@/redux/session-slice";
import { hydrateProfile } from "@/redux/profile-slice";
import { hydrateLearning, type LearningState } from "@/redux/learning-slice";
import { linkOpened } from "@/redux/play-slice";
import type { AppLink } from "@/config/appLinks";
import { logAuth, logError } from "@/utils/logger";
import { EXPIRED_ACCESS_TOKEN } from "@/constants/secureStorageKeyConstants";
import { clearSecureSessionTokens, readSecureSessionTokens } from "@/utils/secureSessionTokens";
import { readPersistedSnapshot } from "@/redux/persisted-snapshot";

type PersistedReduxSnapshot = {
  session?: Record<string, unknown>;
  profile?: Record<string, unknown>;
  learning?: Partial<LearningState>;
  pendingLink?: AppLink | null;
};

/** Restores the saved state; false means it exists but was not read, so writing over it must not start. */
export async function hydrateStoreFromStorage(dispatch: AppDispatch): Promise<boolean> {
  let mayPersist = true;
  try {
    const result = await readPersistedSnapshot();

    if (result.kind === "unreadable") {
      mayPersist = result.backedUp;
      return mayPersist;
    }
    if (result.kind === "missing") {
      // The keychain outlives an iOS uninstall: with no saved state, a leftover refresh token belongs to no app data.
      await clearSecureSessionTokens();
      return mayPersist;
    }
    const parsed = result.snapshot as PersistedReduxSnapshot;

    if (!parsed.profile || !parsed.session) return mayPersist;

    // Progress first: a keychain hiccup below must never cost a guest their XP.
    dispatch(hydrateProfile(parsed.profile as never));
    if (parsed.learning) dispatch(hydrateLearning(parsed.learning));
    if (parsed.pendingLink) dispatch(linkOpened(parsed.pendingLink));
    let secure = { accessToken: null as string | null, refreshToken: null as string | null };
    try {
      secure = await readSecureSessionTokens();
    } catch (error) {
      logError("[APP]", error, { phase: "hydrate-secure-tokens" });
      if (parsed.session.isAuthenticated) dispatch(setBootstrapProblem("keychain"));
    }
    const accessToken = secure.accessToken ?? (parsed.session.isAuthenticated ? EXPIRED_ACCESS_TOKEN : null);
    dispatch(hydrateSession({ ...parsed.session, ...secure, accessToken }));
    return mayPersist;
  } catch (error) {
    logError("[APP]", error, { phase: "hydrate-redux" });
    return mayPersist;
  } finally {
    dispatch(setHasHydrated(true));
    logAuth("storage:hydrated", { value: true });
  }
}
