// Types static asset imports. Images: Metro bundles them as native image sources.
declare module "*.png" {
  import type { ImageSourcePropType } from "react-native";
  const source: ImageSourcePropType;
  export default source;
}

// Mascot clips (SPEC 9.1), animated WebP: Metro bundles them as asset ids for expo-asset.
declare module "*.webp" {
  const source: number;
  export default source;
}

// Short UI sounds (SPEC 8.6): Metro bundles them as asset ids for expo-audio.
declare module "*.wav" {
  const source: number;
  export default source;
}
