import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Mascot, MASCOT_ASPECT_RATIO } from "./Mascot";
import type { MascotState } from "./mascotStates";

type Props = {
  state: MascotState;
  /** The widest the mascot may be, as a share of the free width. */
  widthShare: number;
};

/** The mascot at the largest size that fits the height its parent has left, so the screen never has to scroll. */
export function MascotRoom({ state, widthShare }: Props) {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  return (
    <View style={styles.room} onLayout={(event) => setRoom(event.nativeEvent.layout)}>
      <View style={{ width: Math.min(room.width * widthShare, room.height * MASCOT_ASPECT_RATIO) }}>
        <Mascot state={state} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, alignItems: "center", justifyContent: "center" },
});
