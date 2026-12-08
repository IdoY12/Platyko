import { Alert } from "react-native";
import { isWeeklyGoalDays, WEEKLY_GOAL_DAYS_CHOICES, type WeeklyGoalDays } from "@project/api-contract";
import { SegmentedChoice } from "@/components/common/SegmentedChoice/SegmentedChoice";
import { useAuthenticatedService } from "@/hooks/useAuthenticatedService";
import { localizedError } from "@/i18n/localizedMessage";
import { t } from "@/i18n/translate";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setWeeklyGoal } from "@/redux/learning-slice";
import UserService from "@/services/auth-aware/UserService";
import { logError } from "@/utils/logger";

/**
 * The weekly goal chosen in onboarding, changed later (SPEC 4.5). A guest's goal stays on the
 * device; an account's is saved on the server first, which is its only store.
 */
export function WeeklyGoalSetting() {
  const dispatch = useAppDispatch();
  const isSignedIn = useAppSelector((state) => state.session.isAuthenticated);
  const weeklyGoalDays = useAppSelector((state) => state.learning.goals.weeklyGoalDays);
  const user = useAuthenticatedService(UserService);

  const choose = async (choice: string) => {
    const days = Number(choice);
    if (!isWeeklyGoalDays(days) || days === weeklyGoalDays) return;
    let saved: WeeklyGoalDays = days;
    if (isSignedIn) {
      try {
        saved = (await user.patchPreferences({ weeklyGoalDays: days })).weeklyGoalDays;
      } catch (error) {
        logError("[PROFILE]", error, { phase: "save-weekly-goal" });
        Alert.alert(t("settings.weeklyGoal"), localizedError(error));
        return;
      }
    }
    dispatch(setWeeklyGoal(saved));
  };

  return (
    <SegmentedChoice
      options={WEEKLY_GOAL_DAYS_CHOICES.map((days) => ({ value: String(days), label: t("settings.weeklyGoalDays", { count: days }) }))}
      selected={String(weeklyGoalDays)}
      onSelect={(choice) => void choose(choice)}
    />
  );
}
