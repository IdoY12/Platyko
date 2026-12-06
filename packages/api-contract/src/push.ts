/**
 * Server push (SPEC 6.2, 11.8), shared by the backend, io and the app. Paths are relative to
 * `/api/push`. A device registers its Expo push token while signed in, and signing out
 * (`POST /api/auth/logout` with `pushToken`) forgets it; each kind of notification can be turned
 * off on its own.
 */

/** What a notification tap opens in the app. */
export type PushTarget = { screen: "home" | "play" | "friends" | "league" } | { screen: "profile"; username: string };

export const PUSH_PLATFORMS = ["ios", "android"] as const;

/** `POST /tokens` — `timeZone` is the device's IANA zone, so quiet hours and the evening reminder follow the learner's clock. */
export type RegisterPushTokenRequest = { token: string; platform: (typeof PUSH_PLATFORMS)[number]; timeZone: string };

/** `GET /settings`, `PATCH /settings` (any subset) — every kind is on by default. */
export type PushSettings = { gameInvites: boolean; friendRequests: boolean; streakRisk: boolean; leagueResults: boolean };
export const PUSH_SETTING_KINDS = ["gameInvites", "friendRequests", "streakRisk", "leagueResults"] as const satisfies readonly (keyof PushSettings)[];
