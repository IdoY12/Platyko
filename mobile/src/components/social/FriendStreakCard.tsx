import { useCallback } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppText } from "@/components/common/AppText/AppText";
import { TextButton } from "@/components/common/LipButton/TextButton";
import { RemoteStatus } from "@/components/common/RemoteStatus/RemoteStatus";
import { useRemoteData } from "@/components/common/RemoteStatus/useRemoteData";
import { Surface } from "@/components/common/Surface/Surface";
import { localizedError } from "@/i18n/localizedMessage";
import { t } from "@/i18n/translate";
import SocialService from "@/services/auth-aware/SocialService";
import { palette, space } from "@/theme/tokens";
import { getStreakCalendarDate } from "@/utils/streakCalendar";

/**
 * A Friend Streak with one friend (SPEC 5.5): how long it runs, and the switch to start or stop
 * it. `days` is undefined while the streak is off.
 */
export function FriendStreakCard({ friendId }: { friendId: string }) {
  const load = useCallback(async () => (await new SocialService().getFriends(getStreakCalendarDate())).streaks[friendId], [friendId]);
  const { state, reload } = useRemoteData(load, "friend-streak");
  useFocusEffect(reload);
  const toggle = async (enabled: boolean) => {
    try {
      await new SocialService().setFriendStreak(friendId, enabled);
      reload();
    } catch (error) {
      Alert.alert(t("friends.streak"), localizedError(error));
    }
  };
  if (state.status !== "ready") {
    return (
      <Surface style={styles.card}>
        <RemoteStatus status={state.status} onRetry={reload} />
      </Surface>
    );
  }
  const days = state.data;

  return (
    <Surface style={styles.card}>
      <View style={styles.header}>
        <MaterialCommunityIcons name="fire" size={22} color={days === undefined ? palette.text.muted : palette.brand.primary} />
        <AppText variant="cardTitle">{days ? t("friends.streakDays", { days }) : t("friends.streak")}</AppText>
      </View>
      <AppText color={palette.text.secondary}>{t("friends.streakBody")}</AppText>
      <TextButton label={days === undefined ? t("friends.streakStart") : t("friends.streakStop")} onPress={() => void toggle(days === undefined)} />
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  header: { flexDirection: "row", alignItems: "center", gap: space.sm },
});
