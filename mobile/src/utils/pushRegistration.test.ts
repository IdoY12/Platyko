import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => new Map<string, string>());
const permission = vi.hoisted(() => ({ status: "granted" }));
const session: { isAuthenticated: boolean; userId: string | null } = vi.hoisted(() => ({ isAuthenticated: true, userId: "ada" }));
const registerToken = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: async (key: string) => storage.get(key) ?? null,
    setItem: async (key: string, value: string) => void storage.set(key, value),
    removeItem: async (key: string) => void storage.delete(key),
  },
}));
vi.mock("expo-constants", () => ({ default: { expoConfig: { extra: { eas: { projectId: "project-1" } } } } }));
vi.mock("expo-notifications", () => ({
  PermissionStatus: { GRANTED: "granted", UNDETERMINED: "undetermined" },
  getPermissionsAsync: vi.fn(async () => ({ status: permission.status })),
  requestPermissionsAsync: vi.fn(async () => ({ status: permission.status === "undetermined" ? "granted" : permission.status })),
  getExpoPushTokenAsync: vi.fn(async () => ({ data: "ExponentPushToken[device-1]" })),
}));
vi.mock("@/redux/store", () => ({ default: { getState: () => ({ session }) } }));
vi.mock("@/services/auth-aware/PushService", () => ({ default: class { registerToken = registerToken; } }));
vi.mock("@/utils/logger", () => ({ logError: vi.fn() }));

import * as Notifications from "expo-notifications";
import { forgetPushRegistration, registeredPushToken, syncPushRegistration } from "./pushRegistration";

beforeEach(() => {
  storage.clear();
  registerToken.mockClear();
  permission.status = "granted";
  session.isAuthenticated = true;
  session.userId = "ada";
});

describe("push registration (SPEC 5.2)", () => {
  it("registers a signed-in device once, with its time zone, and again for another account", async () => {
    await syncPushRegistration();
    await syncPushRegistration();
    expect(registerToken).toHaveBeenCalledTimes(1);
    expect(registerToken).toHaveBeenCalledWith({ token: "ExponentPushToken[device-1]", platform: "ios", timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    session.userId = "bob";
    await syncPushRegistration();
    expect(registerToken).toHaveBeenCalledTimes(2);
  });

  it("asks a signed-in device that was never asked, once, and registers when it is allowed", async () => {
    permission.status = "undetermined";
    await syncPushRegistration();
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(registerToken).toHaveBeenCalledTimes(1);
  });

  it("does not ask again after a denial, and does nothing for a guest", async () => {
    vi.mocked(Notifications.requestPermissionsAsync).mockClear();
    permission.status = "denied";
    await syncPushRegistration();
    permission.status = "granted";
    session.isAuthenticated = false;
    await syncPushRegistration();
    expect(registerToken).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it("hands the token to sign-out, and registers afresh after any sign-out", async () => {
    await syncPushRegistration();
    expect(await registeredPushToken()).toBe("ExponentPushToken[device-1]");
    await forgetPushRegistration();
    expect(await registeredPushToken()).toBeUndefined();
    await syncPushRegistration();
    expect(registerToken).toHaveBeenCalledTimes(2);
  });
});
