import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert } from "react-native";
import { t } from "@/i18n/translate";

const CONSENT_KEY = "aiExplainConsent";

/**
 * App Store guideline 5.1.2(i): the learner's code goes to a third-party AI provider only after
 * explicit permission. Asked once per device; a refusal sends nothing and asks again next time.
 */
export async function confirmAiExplainConsent(): Promise<boolean> {
  if ((await AsyncStorage.getItem(CONSENT_KEY).catch(() => null)) === "1") return true;
  return new Promise((resolve) => {
    Alert.alert(t("feedback.aiConsentTitle"), t("feedback.aiConsentBody"), [
      { text: t("common.cancel"), style: "cancel", onPress: () => resolve(false) },
      { text: t("feedback.aiConsentAccept"), onPress: () => void AsyncStorage.setItem(CONSENT_KEY, "1").catch(() => undefined).then(() => resolve(true)) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
