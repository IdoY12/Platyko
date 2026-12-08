import { Skia, type SkAnimatedImage } from "@shopify/react-native-skia";
import { Asset } from "expo-asset";
import { useEffect, useRef, useState } from "react";
import { runOnUI } from "react-native-reanimated";
import { CLIP_SOURCES } from "./mascotClips";
import type { MascotState } from "./mascotStates";

export type ClipImages = Partial<Record<MascotState, SkAnimatedImage>>;

const disposeImages = (images: SkAnimatedImage[]) => {
  "worklet";
  images.forEach((image) => image.dispose());
};

async function openClip(clip: MascotState): Promise<SkAnimatedImage | null> {
  const asset = await Asset.fromModule(CLIP_SOURCES[clip]).downloadAsync();
  const data = await Skia.Data.fromURI(asset.localUri ?? asset.uri);
  return Skia.AnimatedImage.MakeAnimatedImageFromEncoded(data);
}

/**
 * Keeps the clips in `needed` open and closes every other clip. Frames are decoded on the CPU:
 * Skia's video decoding crashed on iOS. Images are closed on the UI thread, which plays them.
 */
export function useMascotClipImages(needed: readonly MascotState[]): ClipImages {
  const images = useRef<ClipImages>({});
  const requested = useRef(new Set<MascotState>());
  const unmounted = useRef(false);
  const [, setOpenedCount] = useState(0);

  useEffect(() => {
    const opened = (clip: MascotState, image: SkAnimatedImage) => {
      if (unmounted.current || !requested.current.has(clip)) return runOnUI(disposeImages)([image]);
      images.current = { ...images.current, [clip]: image };
      setOpenedCount((count) => count + 1);
    };
    for (const clip of needed) {
      if (requested.current.has(clip)) continue;
      requested.current.add(clip);
      void openClip(clip).then((image) => image && opened(clip, image));
    }
    const stale = (Object.keys(images.current) as MascotState[]).filter((clip) => !needed.includes(clip));
    if (stale.length === 0) return;
    runOnUI(disposeImages)(stale.map((clip) => images.current[clip]!));
    stale.forEach((clip) => requested.current.delete(clip));
    images.current = Object.fromEntries(Object.entries(images.current).filter(([clip]) => !stale.includes(clip as MascotState)));
  }, [needed]);

  useEffect(
    () => () => {
      unmounted.current = true;
      runOnUI(disposeImages)(Object.values(images.current));
    },
    [],
  );

  return images.current;
}
