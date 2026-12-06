/**
 * The guest's preferences (reminder, language, weekly goal) sent with register, Google, Apple and GitHub sign-up. Progress is never sent
 * here as numbers: the guest's attempts go to the guest-merge endpoint after sign-in, and the
 * server recomputes XP and streak from them (SPEC 4.2).
 */
import type { WeeklyGoalDays } from "@project/api-contract";
import type { Language } from "@project/locales";
import { getActiveLanguage } from "@/i18n/translate";
import type { RootState } from "@/redux/store";

export type GuestLocalState = { notificationsEnabled?: boolean; language?: Language; weeklyGoalDays?: WeeklyGoalDays };

export function buildGuestLocalState({ profile, learning }: RootState): GuestLocalState {
  return { notificationsEnabled: profile.notificationsEnabled, language: getActiveLanguage(), weeklyGoalDays: learning.goals.weeklyGoalDays };
}

export function guestStateRequestBody(local?: GuestLocalState) {
  return { notificationsEnabled: local?.notificationsEnabled, language: local?.language, weeklyGoalDays: local?.weeklyGoalDays };
}
