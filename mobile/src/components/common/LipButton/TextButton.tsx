import { StyleSheet } from "react-native";
import { AppText } from "@/components/common/AppText/AppText";
import { PressableScale } from "@/components/common/PressableScale/PressableScale";
import { MIN_TOUCH_TARGET, palette } from "@/theme/tokens";

/** `accessibilityLabel`: when the visible label alone is ambiguous in a list ("Unblock" beside each name). */
type Props = { label: string; onPress: () => void; disabled?: boolean; accessibilityLabel?: string };

/** The quietest action: a line of orange text with a full-size touch target. */
export function TextButton({ label, onPress, disabled = false, accessibilityLabel = label }: Props) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.button}>
      <AppText variant="bodyStrong" align="center" color={disabled ? palette.text.muted : palette.brand.primary}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" },
});
