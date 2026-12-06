// Types static asset imports. Images: Metro bundles them as native image sources.
declare module "*.png" {
  import type { ImageSourcePropType } from "react-native";
  const source: ImageSourcePropType;
  export default source;
}

// Short UI sounds (SPEC 9.7): Metro bundles them as asset ids for expo-audio.
declare module "*.wav" {
  const source: number;
  export default source;
}
