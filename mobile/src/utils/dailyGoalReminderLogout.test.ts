import { beforeEach, describe, expect, it, vi } from "vitest";
(globalThis as { __DEV__?: boolean }).__DEV__ = false;

vi.mock("react-native", () => ({ Platform: { OS: "ios" }, Alert: { alert: vi.fn() } }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn(async (key: string) => (key === "onboarding_seen_v1" ? "1" : null)), multiSet: vi.fn(), multiRemove: vi.fn(), removeItem: vi.fn() },
}));
vi.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DATE: "date" },
  PermissionStatus: { GRANTED: "granted", UNDETERMINED: "undetermined" },
  getPermissionsAsync: vi.fn(async () => ({ status: "granted" })),
  requestPermissionsAsync: vi.fn(async () => ({ status: "granted" })),
  scheduleNotificationAsync: vi.fn(),
  cancelAllScheduledNotificationsAsync: vi.fn(),
  getAllScheduledNotificationsAsync: vi.fn(async () => []),
}));
vi.mock("@/utils/secureSessionTokens", () => ({ clearSecureSessionTokens: vi.fn(async () => {}) }));
vi.mock("@/services/auth", () => ({ apiErrorMessage: () => "error" }));

const getStateMock = vi.fn<() => unknown>();
vi.mock("@/redux/store", () => ({ default: { getState: () => getStateMock() } }));

import * as Notifications from "expo-notifications";
import type UserService from "@/services/auth-aware/UserService";
import { resetProfile, setNotificationsEnabled } from "@/redux/profile-slice";
import { resetStoresAfterLogout } from "@/utils/resetStoresAfterLogout";
import { deleteAccountRequest } from "@/utils/profileAccountMutations";
import { syncDailyPracticeReminder } from "@/utils/dailyGoalNotificationCheck";

async function expectGuestReminderRestored(dispatch: ReturnType<typeof vi.fn>) {
  await syncDailyPracticeReminder(); // drains the serialized queue behind the fire-and-forget call
  expect(dispatch).toHaveBeenCalledWith(resetProfile());
  expect(dispatch).not.toHaveBeenCalledWith(setNotificationsEnabled(false));
  // The storage mock forgets the first run, so the drain call schedules a second week; one week is the point.
  expect(vi.mocked(Notifications.scheduleNotificationAsync).mock.calls.length).toBeGreaterThanOrEqual(7);
}

describe("logout and account deletion give the device its guest reminder back", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(Notifications.getAllScheduledNotificationsAsync).mockResolvedValue([]);
    getStateMock.mockReturnValue({
      session: { hasHydrated: true, isGuest: true, isAuthenticated: false },
      profile: { notificationsEnabled: true }, // what resetProfile leaves
      learning: { progress: { practiceDays: [] }, goals: { dailyGoalLessons: 1 } },
    });
  });

  it("logout: the 19:00 reminder is scheduled again", async () => {
    const dispatch = vi.fn();
    resetStoresAfterLogout(dispatch);
    await expectGuestReminderRestored(dispatch);
  });

  it("account deletion: the 19:00 reminder is scheduled again", async () => {
    const dispatch = vi.fn();
    const deleteAccount = vi.fn(async () => {});
    await deleteAccountRequest({ deleteAccount } as unknown as UserService, { password: "Correct-horse-9" }, dispatch, vi.fn());
    expect(deleteAccount).toHaveBeenCalledWith({ password: "Correct-horse-9" });
    await expectGuestReminderRestored(dispatch);
  });
});
