import { useFrame } from "@react-three/fiber";
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { Color, DataTexture, LinearFilter, RedFormat, RepeatWrapping, Vector4 } from "three";
import type { TimeOfDay } from "../../contracts/zones.js";
import type { BayWeather } from "../../state/bay-weather.js";
import { useSettings } from "../../state/settings.js";
import { tileableFbm } from "./noise.js";

// Optical depth of the high haze and low bank at 150 m, ceiling in level metres,
// and daylight scattered by the stratus. A break still leaves mist on the water.
export const MARINE_LOOKS = {
  morning:  { haze: 0,    bank: 0,    ceiling: 0,  overcast: 0 },
  breaks:   { haze: 0.10, bank: 0.58, ceiling: 4,  overcast: 0.23 },
  mist:     { haze: 0.26, bank: 1.25, ceiling: 9, overcast: 0.57 },
  bank:     { haze: 0.44, bank: 1.85, ceiling: 13, overcast: 0.72 },
  thick:    { haze: 0.94, bank: 2.95, ceiling: 22, overcast: 0.91 },
  crossing: { haze: 0.95, bank: 2.35, ceiling: 11, overcast: 0.9 },
  storm:    { haze: 0.35, bank: 1.18, ceiling: 8,  overcast: 0.9 },
} as const satisfies Record<BayWeather, { haze: number; bank: number; ceiling: number; overcast: number }>;

// One 64 KiB seamless field shared by sky, land and water. No transparent
// cards crossing the camera, depth captures, particle emitters or extra draws.
function mistField() {
  const size = 256;
  const pixels = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      pixels[y * size + x] = Math.round(255 * tileableFbm(x / size, y / size, 6, 6, 6, 1907, 0.57));
    }
  }
  const texture = new DataTexture(pixels, size, size, RedFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function marineUniforms(weather: BayWeather, time: TimeOfDay, field: DataTexture) {
  const { haze, bank, ceiling, overcast } = MARINE_LOOKS[weather];
  const tint = time === "night" ? "#4b5c75" : time === "storm_1907" ? "#85959f" : "#ced8de";
  return {
    uMarineField: { value: field },
    uMarineLook: { value: new Vector4(haze, bank, ceiling, overcast) },
    uMarineTint: { value: new Color(tint) },
    uMarineTime: { value: 0 },
  };
}

const MarineContext = createContext<ReturnType<typeof marineUniforms> | null>(null);
export const useMarineFog = () => useContext(MarineContext);

export function MarineLayer({ weather, time, children }: {
  readonly weather: BayWeather;
  readonly time: TimeOfDay;
  readonly children: ReactNode;
}) {
  const reduced = useSettings((s) => s.reduceMotion);
  const field = useMemo(mistField, []);
  useEffect(() => () => field.dispose(), [field]);
  // A new level or clock setting starts in the authored weather immediately.
  // Within a scene, let the bank advance gradually as evidence changes.
  const uniforms = useMemo(() => marineUniforms(weather, time, field), [time, field]);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const look = uniforms.uMarineLook.value;
    const target = MARINE_LOOKS[weather];
    const blend = reduced ? 1 : 1 - Math.exp(-dt / 4);
    look.x += (target.haze - look.x) * blend;
    look.y += (target.bank - look.y) * blend;
    look.z += (target.ceiling - look.z) * blend;
    look.w += (target.overcast - look.w) * blend;
    if (!reduced) uniforms.uMarineTime.value += dt;
  });
  return <MarineContext.Provider value={uniforms}>{children}</MarineContext.Provider>;
}

// All three surfaces sample the same two wind-driven layers along the world
// sightline. Clamp sampling to the surface so the near water stays clear.
// The tower crowns rise above the lower layer while their piers disappear.
export const MARINE_GLSL = /* glsl */ `
#ifdef MARINE_FOG
uniform sampler2D uMarineField;
uniform vec4 uMarineLook;
uniform vec3 uMarineTint;
uniform float uMarineTime;

vec3 marineFog(vec3 color, vec3 ray, float distanceM) {
  if (uMarineLook.x <= 0.0 || distanceM < 10.0) return color;
  float t = uMarineTime;
  vec3 p = cameraPosition + ray * min(distanceM, 95.0);
  vec2 wind = vec2(t * 0.0042, t * -0.0013);
  vec2 uv = p.xz / 295.0 - wind;
  float swell = texture2D(uMarineField, uv).r - 0.5;
  // Stretch the wisps horizontally and warp them with the broad layer.
  vec2 curl = p.xz / 112.0 + vec2(0.09, 0.031) * swell + vec2(0.0, p.y * 0.021);
  float fine = texture2D(uMarineField, curl - wind * 1.7).r - 0.5;
  float top = uMarineLook.z + 32.0 * swell + 13.0 * fine;
  float low = 1.0 - smoothstep(top - 8.0, top + 8.0, p.y);
  float wisp = 1.0 - smoothstep(0.4, 6.5, abs(p.y - top - 4.0 * fine));
  float bank = low * (0.83 + 0.55 * fine) + wisp * 0.46;
  float reach = min(1.7, (distanceM - 10.0) / 140.0);
  float depth = (uMarineLook.x + uMarineLook.y * bank) * reach;
  // Above the marine layer leave an opening in the sky. Headlights and
  // beacons keep their hue even when the shore behind them fades away.
  depth *= 1.0 - smoothstep(0.18, 0.68, ray.y) * 0.88;
  vec3 mist = uMarineTint * (0.89 + 0.16 * low + 0.19 * fine + 0.17 * swell);
  float emission = smoothstep(0.95, 2.5, max(color.r, max(color.g, color.b)));
  vec3 c = mix(sqrt(max(color, vec3(0.0))), sqrt(mist), 1.0 - exp(-depth * (1.0 - emission * 0.68)));
  return c * c;
}
#endif
`;
