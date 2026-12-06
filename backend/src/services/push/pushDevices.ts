import type { PushSettings, RegisterPushTokenRequest } from "@project/api-contract";
import { prisma } from "@project/db";

/** Each push setting and the User column that stores it (SPEC 6.2). */
const SETTING_COLUMNS = {
  gameInvites: "notifyGameInvites",
  friendRequests: "notifyFriendRequests",
  streakRisk: "notifyStreakRisk",
  leagueResults: "notifyLeagueResults",
} as const satisfies Record<keyof PushSettings, string>;

const SETTINGS_SELECT = { notifyGameInvites: true, notifyFriendRequests: true, notifyStreakRisk: true, notifyLeagueResults: true } as const;

const settingsOf = (row: Record<(typeof SETTING_COLUMNS)[keyof PushSettings], boolean>): PushSettings =>
  Object.fromEntries(Object.entries(SETTING_COLUMNS).map(([kind, column]) => [kind, row[column]])) as PushSettings;

/**
 * A signed-in device registers (or refreshes) its token. A token that belonged to another account
 * moves to this one: the phone now belongs to whoever signed in on it. The device's time zone sets
 * the learner's quiet hours and evening.
 */
export async function registerPushToken(userId: string, { token, platform, timeZone }: RegisterPushTokenRequest): Promise<void> {
  await prisma.$transaction([
    prisma.pushToken.upsert({ where: { token }, create: { token, userId, platform }, update: { userId, platform } }),
    prisma.user.update({ where: { id: userId }, data: { timeZone } }),
  ]);
}

export async function pushSettingsOf(userId: string): Promise<PushSettings> {
  return settingsOf(await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: SETTINGS_SELECT }));
}

export async function updatePushSettings(userId: string, change: Partial<PushSettings>): Promise<PushSettings> {
  const data = Object.fromEntries(Object.entries(change).map(([kind, enabled]) => [SETTING_COLUMNS[kind as keyof PushSettings], enabled]));
  return settingsOf(await prisma.user.update({ where: { id: userId }, data, select: SETTINGS_SELECT }));
}
