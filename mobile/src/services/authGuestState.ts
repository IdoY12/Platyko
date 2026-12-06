/**
 * The guest's preferences sent with register, Google and Apple sign-up. Progress is never sent
 * here as numbers: the guest's attempts go to the guest-merge endpoint after sign-in, and the
 * server recomputes XP and streak from them (PRD 10.2).
 */
import type { Language } from "@project/locales";
import { getActiveLanguage } from "@/i18n/translate";
import type { RootState } from "@/redux/store";

export type GuestLocalState = { notificationsEnabled?: boolean; language?: Language };

export function buildGuestLocalState({ profile }: RootState): GuestLocalState {
  return { notificationsEnabled: profile.notificationsEnabled, language: getActiveLanguage() };
}

export function guestStateRequestBody(local?: GuestLocalState) {
  return { notificationsEnabled: local?.notificationsEnabled, language: local?.language };
}
