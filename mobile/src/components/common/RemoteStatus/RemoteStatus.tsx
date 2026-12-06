import { ActivityIndicator, StyleSheet, View } from "react-native";
import { AppText } from "@/components/common/AppText/AppText";
import { OutlineButton } from "@/components/common/LipButton/OutlineButton";
import { t } from "@/i18n/translate";
import { palette, space } from "@/theme/tokens";
import type { RemoteState } from "./useRemoteData";

type Props = {
  status: RemoteState<unknown>["status"];
  onRetry: () => void;
  /** What a 404 / 403 says; without it that case reads like any other failure. */
  notFoundText?: string;
  /** The failure line, when the screen has a more specific one than "could not load". */
  failedText?: string;
};

/** The spinner, the "could not load" line with a Retry, or the not-found text; nothing once the data is ready. */
export function RemoteStatus({ status, onRetry, notFoundText, failedText = t("common.loadFailed") }: Props) {
  if (status === "ready") return null;
  if (status === "loading") return <ActivityIndicator color={palette.brand.primary} accessibilityLabel={t("shell.loading")} style={styles.spinner} />;
  if (status === "notFound" && notFoundText) return <AppText color={palette.text.secondary}>{notFoundText}</AppText>;
  return (
    <View style={styles.failed}>
      <AppText color={palette.text.secondary}>{failedText}</AppText>
      <OutlineButton label={t("common.retry")} onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  spinner: { paddingVertical: space.xl },
  failed: { gap: space.md },
});
