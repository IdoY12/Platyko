import type { SkImage } from "@shopify/react-native-skia";
import { useEffect, useMemo, useState } from "react";
import { runOnJS, useFrameCallback, useSharedValue } from "react-native-reanimated";
import { firstClip, nextClip, type MascotClip } from "./mascotClips";
import { MascotCanvas } from "./MascotCanvas";
import type { MascotState } from "./mascotStates";
import { useMascotClipImages } from "./useMascotClipImages";

type Props = { state: MascotState; width: number; height: number; playing: boolean };

const FRAME_MS = 1000 / 24;

/**
 * Plays the mascot's clips on the UI thread, 24 frames a second. A new state never cuts in: the
 * clip on screen plays to its last frame, which every clip shares with the next one, and only then
 * does the next clip start. The next clip is opened ahead of time; until it is, the shared frame holds.
 */
export function MascotPlayer({ state, width, height, playing }: Props) {
  const [active, setActive] = useState<MascotClip>(() => firstClip(state));
  const needed = useMemo(() => [active, nextClip(active, state)], [active, state]);
  const images = useMascotClipImages(needed);
  const target = useSharedValue(state);
  const onScreen = useSharedValue(active);
  /** The frame each open clip is on; a clip without an entry is freshly opened, on its first frame. */
  const positions = useSharedValue<Partial<Record<MascotClip, number>>>({});
  const frame = useSharedValue<SkImage | null>(null);
  const lastTick = useSharedValue(-1);

  useEffect(() => {
    target.value = state;
  }, [state, target]);

  useEffect(() => {
    positions.value = Object.fromEntries(Object.entries(positions.value).filter(([clip]) => images[clip as MascotClip]));
  }, [images, positions]);

  useFrameCallback(({ timestamp }) => {
    let clip = onScreen.value;
    let image = images[clip];
    if (!image || !playing || timestamp - lastTick.value < FRAME_MS) return;
    lastTick.value = timestamp;
    let position = positions.value[clip] ?? 0;
    if (position < image.getFrameCount() - 1) {
      image.decodeNextFrame();
      position += 1;
    } else {
      const next = nextClip(clip, target.value);
      const nextImage = images[next];
      if (!nextImage) return;
      if (next !== clip) runOnJS(setActive)(next);
      onScreen.value = clip = next;
      image = nextImage;
      // A clip that already played is on its last frame; one more step brings it back to the first.
      if ((positions.value[clip] ?? 0) !== 0) image.decodeNextFrame();
      position = 0;
    }
    positions.value = { ...positions.value, [clip]: position };
    const previous = frame.value;
    frame.value = image.getCurrentFrame();
    previous?.dispose();
  });

  return <MascotCanvas image={frame} width={width} height={height} glow={active === "glow"} />;
}
