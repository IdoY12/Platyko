import type { WeeklyGoalDays } from "@project/api-contract";
import type { Language } from "@project/locales";

/** Response from GET and PATCH /user/preferences. */
export default interface UserPreferences {
  notificationsEnabled: boolean;
  language: Language;
  weeklyGoalDays: WeeklyGoalDays;
}
