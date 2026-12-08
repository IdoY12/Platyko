import { useImage } from "@shopify/react-native-skia";
import { useEffect, useState } from "react";
import { AppState, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import asleepFrame from "../../../assets/mascot/asleep.png";
import logoFrame from "../../../assets/splash-icon.png";
import { MascotCanvas } from "./MascotCanvas";
import type { MascotState } from "./mascotStates";
import { MascotPlayer } from "./MascotPlayer";

type Props = {
  /** One of the twelve states of SPEC 9.2. */
  state: MascotState;
  /** Days in the current streak. */
  streakLength: number;
  /** The learner's recent run of answers: -1 struggling, 0 neutral, 1 breezing through. */
  mood: number;
};

/** The clips' frame: width divided by height. */
const ASPECT_RATIO = 4 / 5;

function useAppIsActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => setActive(next === "active"));
    return () => subscription.remove();
  }, []);
  return active;
}

/** Under Reduce Motion the mascot holds the frame its clips start on: the logo, or asleep. */
function MascotStill({ state, width, height }: { state: MascotState; width: number; height: number }) {
  const image = useImage((state === "sleep" ? asleepFrame : logoFrame) as number);
  return <MascotCanvas image={image} width={width} height={height} glow={state === "glow"} />;
}

/**
 * The Platyko mascot: the logo platypus, alive. It fills the width of its parent at the clips'
 * proportions, is never mirrored, and is hidden from the accessibility tree. The interface is the
 * state and the two inputs and nothing else, so the artwork can change without touching any screen.
 */
export function Mascot({ state }: Props) {
  const [width, setWidth] = useState(0);
  const reduceMotion = useReducedMotion();
  const playing = useAppIsActive();
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const height = width / ASPECT_RATIO;

  return (
    <View style={styles.frame} onLayout={onLayout} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
      {width === 0 ? null : reduceMotion ? (
        <MascotStill state={state} width={width} height={height} />
      ) : (
        <MascotPlayer state={state} width={width} height={height} playing={playing} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The mascot is artwork, not layout: it is never mirrored in right-to-left languages.
  frame: { width: "100%", aspectRatio: ASPECT_RATIO, direction: "ltr" },
});
