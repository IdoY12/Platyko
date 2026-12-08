import { Canvas, Circle, Image, RadialGradient, RuntimeShader, Skia, vec, type SkImage } from "@shopify/react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import { palette, scene } from "@/theme/tokens";

type Props = { image: SkImage | SharedValue<SkImage | null> | null; width: number; height: number; glow: boolean };

/**
 * The clips are drawn on the app background colour. This shader keys that colour out (softly, so
 * the logo's warm glow fades into whatever is behind the mascot), un-blends the edge pixels so over
 * the app background every frame looks as it was rendered, and fades an oval around the character and
 * the bust cut at the bottom, so no edge or corner of the clip ever shows.
 */
const backgroundKey = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float3 background;
uniform float2 size;
half4 main(float2 position) {
  half4 colour = image.eval(position);
  float3 distance = abs(colour.rgb - background);
  float2 place = position / size;
  float reach = length((place - float2(0.5, 0.46)) / float2(0.5, 0.54));
  // The face is never keyed: its dark eyes and brows would let whatever is behind show through.
  float face = 1.0 - smoothstep(0.45, 0.65, reach);
  float key = max(face, clamp((max(max(distance.r, distance.g), distance.b) - 0.1) / 0.22, 0.0, 1.0));
  float edges = (1.0 - smoothstep(0.55, 1.0, reach)) * smoothstep(0.0, 0.16, 1.0 - place.y);
  return half4(colour.rgb - background * (1.0 - key), key) * edges;
}`)!;

const backgroundColour = Array.from(Skia.Color(palette.bg.base).slice(0, 3));

/** One frame of the mascot, keyed onto the screen; `glow` adds the cyan halo of a flawless lesson. */
export function MascotCanvas({ image, width, height, glow }: Props) {
  return (
    <Canvas style={{ width, height }}>
      {glow ? (
        <Circle cx={width / 2} cy={height * 0.45} r={width * 0.5}>
          <RadialGradient c={vec(width / 2, height * 0.45)} r={width * 0.5} colors={[palette.brand.glow, scene.cyanFade]} />
        </Circle>
      ) : null}
      <Image image={image} x={0} y={0} width={width} height={height} fit="cover">
        <RuntimeShader source={backgroundKey} uniforms={{ background: backgroundColour, size: [width, height] }} />
      </Image>
    </Canvas>
  );
}
