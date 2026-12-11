import { useCallback, useEffect, useState } from "react";
import { Alert, AppState, Linking, StyleSheet, Switch, View } from "react-native";
import * as Notifications from "expo-notifications";
import { PUSH_SETTING_KINDS, type PushSettings } from "@project/api-contract";
import { AppText } from "@/components/common/AppText/AppText";
import { TextButton } from "@/components/common/LipButton/TextButton";
import { RemoteStatus } from "@/components/common/RemoteStatus/RemoteStatus";
import { useRemoteData } from "@/components/common/RemoteStatus/useRemoteData";
import { t } from "@/i18n/translate";
import PushService from "@/services/auth-aware/PushService";
import { palette, space } from "@/theme/tokens";
import { syncPushRegistration } from "@/utils/pushRegistration";
import { SettingsRow, SettingsSection } from "./SettingsRow";

type IconName = React.ComponentProps<typeof SettingsRow>["icon"];
const ICONS: Record<keyof PushSettings, IconName> = { gameInvites: "sword-cross", friendRequests: "account-plus-outline", streakRisk: "bell-outline", leagueResults: "trophy-outline" };

/**
 * Server push per kind (SPEC 5.2), accounts only. Turning a kind on is the moment the OS permission
 * may be asked, never before; when the phone has notifications off for the app, the section says so
 * and opens the phone's settings.
 */
export function PushSettingsSection() {
  const load = useCallback(() => new PushService().getSettings(), []);
  const { state, reload } = useRemoteData(load, "load-push-settings");
  const [settings, setSettings] = useState<PushSettings | null>(null);
  const [permission, setPermission] = useState<Notifications.PermissionStatus | null>(null);
  useEffect(reload, [reload]);
  useEffect(() => {
    if (state.status === "ready") setSettings(state.data);
  }, [state]);
  // The learner may come back from the phone's settings with notifications turned on.
  useEffect(() => {
    const readPermission = () => void Notifications.getPermissionsAsync().then((current) => setPermission(current.status));
    readPermission();
    const subscription = AppState.addEventListener("change", (next) => next === "active" && readPermission());
    return () => subscription.remove();
  }, []);

  const change = async (kind: keyof PushSettings, enabled: boolean) => {
    if (!settings) return;
    const previous = settings;
    setSettings({ ...settings, [kind]: enabled });
    if (enabled && permission === Notifications.PermissionStatus.UNDETERMINED) {
      const asked = await Notifications.requestPermissionsAsync();
      setPermission(asked.status);
      void syncPushRegistration();
    }
    new PushService().updateSettings({ [kind]: enabled }).then(setSettings, () => {
      setSettings(previous);
      Alert.alert(t("settings.push"), t("settings.pushFailed"));
    });
  };

  return (
    <SettingsSection title={t("settings.push")}>
      <AppText variant="label" color={palette.text.muted} style={styles.hint}>
        {t("settings.pushHint")}
      </AppText>
      {permission === Notifications.PermissionStatus.DENIED ? (
        <View style={styles.blocked}>
          <AppText variant="label" color={palette.text.secondary}>
            {t("settings.pushBlocked")}
          </AppText>
          <TextButton label={t("settings.pushOpenSettings")} onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}
      {settings ? (
        PUSH_SETTING_KINDS.map((kind) => (
          <SettingsRow
            key={kind}
            icon={ICONS[kind]}
            label={t(`settings.push.${kind}`)}
            trailing={<Switch value={settings[kind]} onValueChange={(enabled) => void change(kind, enabled)} accessibilityLabel={t(`settings.push.${kind}`)} trackColor={{ true: palette.brand.primary }} />}
          />
        ))
      ) : (
        <RemoteStatus status={state.status} onRetry={reload} />
      )}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  hint: { paddingTop: space.sm },
  blocked: { gap: space.xs, alignItems: "flex-start", paddingTop: space.sm },
});
