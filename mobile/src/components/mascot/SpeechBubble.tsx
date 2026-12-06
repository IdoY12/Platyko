import { useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";
import { AppText } from "@/components/common/AppText/AppText";
import { t } from "@/i18n/translate";
import { duration, palette, radii, space } from "@/theme/tokens";
import type { MascotState } from "./mascotStates";
import { SPEECH_DELAY_MS, SPEECH_SHOWN_MS, speechKeyOf } from "./speechLines";

const TAIL_SIZE = 12;

/**
 * The mascot's speech bubble (SPEC 10.5): one short line for its state, shown under the mascot a
 * moment after it changes state, read out to a screen reader once, and faded after a few seconds
 * (a tap fades it at once). It keeps its place in the layout, so it never covers or moves the
 * content; it only fades, which Reduce Motion keeps. A separate component, so the mascot's own
 * interface stays the state and two inputs (SPEC 10.2).
 */
export function SpeechBubble({ state }: { state: MascotState }) {
  const line = t(speechKeyOf(state));
  const [shown, setShown] = useState(false);

  useEffect(() => {
    setShown(false);
    const appear = setTimeout(() => {
      setShown(true);
      AccessibilityInfo.announceForAccessibility(t("mascot.sayLabel", { line }));
    }, SPEECH_DELAY_MS);
    const fade = setTimeout(() => setShown(false), SPEECH_DELAY_MS + SPEECH_SHOWN_MS);
    return () => {
      clearTimeout(appear);
      clearTimeout(fade);
    };
  }, [line]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: withTiming(shown ? 1 : 0, { duration: duration.transition }) }), [shown]);

  return (
    <Animated.View style={[styles.place, fadeStyle]} pointerEvents={shown ? "auto" : "none"} importantForAccessibility={shown ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={!shown}>
      <View style={styles.tail} />
      <Pressable onPress={() => setShown(false)} accessible accessibilityRole="text" accessibilityLabel={t("mascot.sayLabel", { line })} style={styles.bubble}>
        <AppText variant="body" align="center">
          {line}
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { alignSelf: "center", alignItems: "center", maxWidth: "85%" },
  // A small diamond half-hidden under the bubble points up at the mascot.
  tail: { width: TAIL_SIZE, height: TAIL_SIZE, marginBottom: -TAIL_SIZE / 2, backgroundColor: palette.bg.raised, transform: [{ rotate: "45deg" }] },
  bubble: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radii.card, backgroundColor: palette.bg.raised, borderWidth: 1, borderColor: palette.line.subtle },
});
