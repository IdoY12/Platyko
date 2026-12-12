import { StyleSheet, View } from "react-native";
import { AppText } from "@/components/common/AppText/AppText";
import { LipButton } from "@/components/common/LipButton/LipButton";
import { OutlineButton } from "@/components/common/LipButton/OutlineButton";
import { MascotRoom } from "@/components/mascot/MascotRoom";
import { SpeechBubble } from "@/components/mascot/SpeechBubble";
import { LanguageSwitch } from "@/components/settings/LanguageSwitch";
import { t } from "@/i18n/translate";
import { palette } from "@/theme/tokens";

type Props = {
  onStart: () => void;
  onHaveAccount: () => void;
};

/** The first screen (SPEC 2.2): it never scrolls, the mascot takes the height the texts and buttons leave. */
export function WelcomeStep({ onStart, onHaveAccount }: Props) {
  return (
    <>
      <View style={styles.languageRow}>
        <LanguageSwitch />
      </View>
      <MascotRoom state="idle" widthShare={0.72} />
      <SpeechBubble state="idle" />
      <AppText variant="screenTitle" align="center" accessibilityRole="header">
        {t("onboarding.welcomeTitle")}
      </AppText>
      <AppText align="center" color={palette.text.secondary}>
        {t("onboarding.welcomeBody")}
      </AppText>
      <LipButton label={t("onboarding.start")} onPress={onStart} />
      <OutlineButton label={t("onboarding.haveAccount")} onPress={onHaveAccount} />
    </>
  );
}

const styles = StyleSheet.create({
  languageRow: { alignItems: "flex-end" },
});
