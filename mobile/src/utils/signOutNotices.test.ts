import { beforeEach, describe, expect, it, vi } from "vitest";
(globalThis as { __DEV__?: boolean }).__DEV__ = false;

const { alert, getState, syncLearningProgress, logout } = vi.hoisted(() => ({ alert: vi.fn(), getState: vi.fn(), syncLearningProgress: vi.fn(), logout: vi.fn(async () => undefined) }));
vi.mock("react-native", () => ({ Platform: { OS: "ios" }, Alert: { alert } }));
vi.mock("@react-native-async-storage/async-storage", () => ({ default: {} }));
vi.mock("@/redux/store", () => ({ default: { getState } }));
vi.mock("@/redux/learning-sync", () => ({ syncLearningProgress }));
vi.mock("@/services/auth-aware/UserService", () => ({ default: class { logout = logout; } }));
vi.mock("@/utils/secureSessionTokens", () => ({ clearSecureSessionTokens: vi.fn(async () => undefined) }));
vi.mock("@/utils/dailyGoalNotificationCheck", () => ({ syncDailyPracticeReminder: vi.fn() }));
vi.mock("@/utils/pushRegistration", () => ({ registeredPushToken: async () => "ExponentPushToken[device]", forgetPushRegistration: vi.fn(async () => undefined) }));

import { t } from "@/i18n/translate";
import { confirmLogout } from "@/utils/confirmLogout";
import { resetStoresAfterLogout } from "@/utils/resetStoresAfterLogout";

const pressButton = (label: string) => {
  const buttons = alert.mock.calls.at(-1)?.[2] as { text: string; onPress: () => void }[];
  buttons.find((button) => button.text === label)?.onPress();
};

describe("sign-out notices", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getState.mockReturnValue({ session: { isAuthenticated: true } });
  });

  it("a forced reset tells the signed-in learner once", () => {
    resetStoresAfterLogout(vi.fn());
    expect(alert).toHaveBeenCalledWith(t("shell.signedOutTitle"), t("shell.signedOutBody"));
  });

  it("a reset of a guest stays silent", () => {
    getState.mockReturnValue({ session: { isAuthenticated: false } });
    resetStoresAfterLogout(vi.fn());
    expect(alert).not.toHaveBeenCalled();
  });

  it("signs out without a warning when everything was synced", async () => {
    syncLearningProgress.mockResolvedValue(true);
    const dispatch = vi.fn();
    await confirmLogout(dispatch, "access", "refresh");
    expect(alert).not.toHaveBeenCalled();
    // The device's push token goes with the session (SPEC 6.2).
    expect(logout).toHaveBeenCalledWith("refresh", "ExponentPushToken[device]");
    expect(dispatch).toHaveBeenCalled();
  });

  it("keeps the learner signed in when they cancel the unsynced-progress warning", async () => {
    syncLearningProgress.mockResolvedValue(false);
    const dispatch = vi.fn();
    const done = confirmLogout(dispatch, "access", "refresh");
    await vi.waitFor(() => expect(alert).toHaveBeenCalled());
    pressButton(t("common.cancel"));
    await done;
    expect(logout).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("signs out after the learner accepts losing the unsynced progress", async () => {
    syncLearningProgress.mockResolvedValue(false);
    const dispatch = vi.fn();
    const done = confirmLogout(dispatch, "access", "refresh");
    await vi.waitFor(() => expect(alert).toHaveBeenCalled());
    pressButton(t("settings.unsyncedConfirm"));
    await done;
    expect(logout).toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalled();
  });
});
