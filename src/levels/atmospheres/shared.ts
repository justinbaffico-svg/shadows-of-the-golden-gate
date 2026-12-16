import type { AtmosphereLook, ZoneAtmosphere } from "../types.js";

/**
 * Key lights every outdoor level shares (never shadow-casting; see `AtmosphereLook.key`):
 * a soft overcast sun from the south-east by day, a cool moon from the north-west by night.
 * A level may restate direction or strength, but starts from these so the seven landmarks
 * read as one city under one sky.
 */
export const OVERCAST_KEY: NonNullable<AtmosphereLook["key"]> = { color: "#fff1de", intensity: 0.9, direction: [-0.5, -0.76, -0.42] };
export const MOON_KEY: NonNullable<AtmosphereLook["key"]> = { color: "#a9bfe6", intensity: 1.5, direction: [0.46, -0.8, 0.38] };
const KEY_OFF: NonNullable<AtmosphereLook["key"]> = { color: "#ffffff", intensity: 0 };

/**
 * Night floor (docs/11 A1): the least flat light a lamplit night keeps, so nothing a player has
 * to read falls under the black point between lamps. The lamp bake and the ground pools put the
 * warm light on top; the floor only stops walls, lawns and far facades from crushing to black.
 * Every level atmosphere takes these as its night defaults (spread `NIGHT_FLOOR.outdoor` into
 * `night`, or use `NIGHT_FLOOR.interior` for a level that is indoors at night) and may go
 * brighter, not darker. Colours are a cool moonlit blue outdoors and a warm lamp cream indoors.
 */
export const NIGHT_FLOOR = {
  outdoor: {
    ambient: { color: "#6d7694", intensity: 1.25 },
    hemisphere: { sky: "#5f76a6", ground: "#3d3228", intensity: 1.2 },
    // Night haze a step above the black point: the sky dome takes this as its horizon colour, so
    // trees and roofs stand as silhouettes against it and distant ground fades to haze, not black.
    fog: { color: "#222e4a", density: 0.014 },
  },
  interior: {
    ambient: { color: "#e6d3b6", intensity: 1.1 },
  },
} as const satisfies Record<string, AtmosphereLook>;

/** The least `fill` an enclosed zone may ask for (docs/11 A1). */
export const ENCLOSED_MIN_FILL = 0.5;

/**
 * Look of a zone that is not open to the sky (cave, cellar, vault, bunker, casemate): no key
 * light, little sky fill, its own short dark fog, so the zone's lamps do the lighting.
 * `fill` scales how much flat light remains (0.5 = dim cellar, 0.65 = whitewashed room; values
 * under `ENCLOSED_MIN_FILL` are raised to it); the same values hold by day and by night, and the
 * lamps, their glass and the lamp bake are fully on at any hour (`lampGlow` 1).
 */
export function enclosedZone(options: {
  readonly fill: number;
  readonly tint?: string;
  readonly fog?: { readonly color: string; readonly density: number };
  readonly environmentIntensity?: number;
}): ZoneAtmosphere {
  const tint = options.tint ?? "#e9dcc8";
  const fill = Math.max(ENCLOSED_MIN_FILL, options.fill);
  return {
    key: KEY_OFF,
    lampGlow: 1,
    ambient: { color: tint, intensity: fill },
    hemisphere: { sky: tint, ground: "#2a221c", intensity: fill * 0.6 },
    environmentIntensity: options.environmentIntensity ?? 0.35,
    fog: options.fog ?? { color: "#14110f", density: 0.02 },
  };
}
