import { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet } from "react-native";
import type { BlockedUser } from "@project/api-contract";
import { AppText } from "@/components/common/AppText/AppText";
import { TextButton } from "@/components/common/LipButton/TextButton";
import { RemoteStatus } from "@/components/common/RemoteStatus/RemoteStatus";
import { useRemoteData } from "@/components/common/RemoteStatus/useRemoteData";
import { Screen } from "@/components/common/Screen/Screen";
import { ScreenHeader } from "@/components/common/Screen/ScreenHeader";
import { Surface } from "@/components/common/Surface/Surface";
import { t } from "@/i18n/translate";
import SocialService from "@/services/auth-aware/SocialService";
import { palette, space } from "@/theme/tokens";
import { logError } from "@/utils/logger";
import { UserRow } from "./UserRow";

/**
 * The users the learner blocked (SPEC 6.4), each with Unblock behind a confirmation. Only the
 * username is shown: a block hides the other's profile, so nothing beyond what the learner already
 * knew is fetched. Unblocking lifts the block only; a friendship that the block ended stays ended.
 */
export function BlockedUsersScreen() {
  const load = useCallback(() => new SocialService().getBlocked(), []);
  const { state, reload } = useRemoteData(load, "load-blocked-users");
  const [unblocked, setUnblocked] = useState<ReadonlySet<string>>(new Set());
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  useEffect(reload, [reload]);

  const unblock = (user: BlockedUser) => {
    setBusyUserId(user.id);
    new SocialService().unblock(user.id).then(
      () => setUnblocked((current) => new Set(current).add(user.id)),
      (error: unknown) => {
        logError("[SOCIAL]", error, { phase: "unblock" });
        Alert.alert(t("privacy.blocked"), t("privacy.unblockFailed"));
      },
    ).finally(() => setBusyUserId(null));
  };
  const confirmUnblock = (user: BlockedUser) =>
    Alert.alert(user.username, t("privacy.unblockConfirm", { name: user.username }), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("privacy.unblock"), onPress: () => unblock(user) },
    ]);

  const users = state.status === "ready" ? state.data.filter((user) => !unblocked.has(user.id)) : [];
  return (
    <Screen scrollable contentStyle={styles.content}>
      <ScreenHeader title={t("privacy.blocked")} />
      <AppText color={palette.text.secondary}>{t("privacy.blockedBody")}</AppText>
      <RemoteStatus status={state.status} onRetry={reload} />
      {state.status === "ready" && users.length === 0 ? <AppText color={palette.text.muted}>{t("privacy.blockedEmpty")}</AppText> : null}
      {users.length > 0 ? (
        <Surface style={styles.list}>
          {users.map((user) => (
            <UserRow
              key={user.id}
              user={{ username: user.username, avatarUrl: null, level: null }}
              actions={<TextButton label={t("privacy.unblock")} accessibilityLabel={t("privacy.unblockLabel", { name: user.username })} disabled={busyUserId === user.id} onPress={() => confirmUnblock(user)} />}
            />
          ))}
        </Surface>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.lg },
  list: { gap: space.xs, paddingHorizontal: space.lg, paddingVertical: space.sm },
});
