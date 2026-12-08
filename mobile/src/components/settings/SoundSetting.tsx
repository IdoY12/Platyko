import { useState } from "react";
import { Switch } from "react-native";
import { t } from "@/i18n/translate";
import { isSoundEnabled, setSoundEnabled } from "@/theme/sounds";
import { palette } from "@/theme/tokens";
import { SettingsRow } from "./SettingsRow";

/** The three short sounds on or off on this device (SPEC 8.6); the phone's silent switch mutes them either way. */
export function SoundSetting() {
  const [enabled, setEnabled] = useState(isSoundEnabled);
  const toggle = (next: boolean) => {
    setEnabled(next);
    void setSoundEnabled(next);
  };
  return (
    <SettingsRow
      icon="volume-high"
      label={t("settings.sound")}
      detail={t("settings.soundHint")}
      trailing={<Switch value={enabled} onValueChange={toggle} accessibilityLabel={t("settings.sound")} trackColor={{ true: palette.brand.primary }} />}
    />
  );
}
