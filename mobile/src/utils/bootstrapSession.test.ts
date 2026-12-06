import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
(globalThis as { __DEV__?: boolean }).__DEV__ = false;

const { getMe, getPreferences, getState } = vi.hoisted(() => ({ getMe: vi.fn(), getPreferences: vi.fn(), getState: vi.fn() }));
vi.mock("@/redux/store", () => ({ default: { getState } }));
vi.mock("@/services/auth-aware/UserService", () => ({ default: class { getMe = getMe; getPreferences = getPreferences; } }));
vi.mock("@/services/auth", () => ({ isAuthFailure: () => false }));
vi.mock("@/i18n/languagePreference", () => ({ adoptAccountLanguage: vi.fn() }));
vi.mock("@/utils/secureSessionTokens", () => ({ readTokensAgain: vi.fn() }));
vi.mock("@/utils/resetStoresAfterLogout", () => ({ discardLocalAccount: vi.fn(), resetStoresAfterLogout: vi.fn() }));

import { setAuthChecked } from "@/redux/session-slice";
import { COLD_START_SPLASH_MAX_MS } from "@/utils/bootstrapSession";

const me = { username: "u", email: "e", hasPassword: true, authProvider: null, githubLogin: null, language: "en" };

describe("bootstrapSession on a signed-in cold start", () => {
  let bootstrapSession: typeof import("@/utils/bootstrapSession").bootstrapSession;
  beforeEach(async () => {
    vi.resetModules(); // each test starts without the previous run still in flight
    ({ bootstrapSession } = await import("@/utils/bootstrapSession"));
    vi.useFakeTimers();
    getState.mockReturnValue({ session: { isAuthenticated: true, refreshToken: "refresh" } });
  });
  afterEach(() => vi.useRealTimers());

  it("opens the app after the splash limit when the network stays silent", async () => {
    getMe.mockReturnValue(new Promise(() => undefined));
    const dispatch = vi.fn();
    void bootstrapSession(dispatch);
    await vi.advanceTimersByTimeAsync(COLD_START_SPLASH_MAX_MS - 1);
    expect(dispatch).not.toHaveBeenCalledWith(setAuthChecked(true));
    await vi.advanceTimersByTimeAsync(1);
    expect(dispatch).toHaveBeenCalledWith(setAuthChecked(true));
  });

  it("opens the app as soon as the account is confirmed, before the preferences arrive", async () => {
    getMe.mockResolvedValue(me);
    getPreferences.mockReturnValue(new Promise(() => undefined));
    const dispatch = vi.fn();
    void bootstrapSession(dispatch);
    await vi.advanceTimersByTimeAsync(0);
    expect(dispatch).toHaveBeenCalledWith(setAuthChecked(true));
  });
});
