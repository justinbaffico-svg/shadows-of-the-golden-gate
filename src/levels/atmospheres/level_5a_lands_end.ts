import { OVERCAST_KEY, MOON_KEY, NIGHT_FLOOR, enclosedZone } from "./shared.js";
import type { LevelAtmosphere } from "../types.js";

/**
 * Open Pacific headland in marine fog: the foggy-bay IBL with a bright, cool sky fill so the
 * concrete terrace never sinks to black (the old version's complaint); fog thin enough that the
 * baths read from the clifftop and the sea stacks fade at ~80 m. The coast and tunnel chunks bring
 * the sky and the `pacificFromLandsEnd` backdrop (ocean at three.js -Z). The water planes are drawn
 * by the zones' Props (src/scenes/loc5_cliff_house/lands_end_level_props.tsx).
 */
export const level5aLandsEndAtmosphere: LevelAtmosphere = {
  environmentPreset: "foggyBay",
  environmentIntensity: 0.95,
  fog: { color: "#a9b7c0", density: 0.0085 },
  ambient: { color: "#d8e0e6", intensity: 0.56 },
  hemisphere: { sky: "#e2e9ee", ground: "#5f5a4c", intensity: 0.72 },
  key: OVERCAST_KEY,
  // Night (docs/11 A1): the shared night floor keeps cliff rock, lawn and the far headland above the black point;
  // the moon key models the stone, every lamp paints a ground pool and the lamp bake lights the rails, benches
  // and walls round each lamp. The haze is the level's own, a step brighter than the floor's so the sea and sky read as a horizon, not a void.
  night: {
    environmentIntensity: 0.55,
    ...NIGHT_FLOOR.outdoor,
    fog: { color: "#2d4163", density: 0.012 },
    key: MOON_KEY,
  },
  zones: {
    // The sea cave: lit by its two work lamps and the daylight at the blowhole and the tunnel, not by the sky.
    // Its basalt and floor are no longer near-black (Phase 4c), so a modest cool fill keeps walls and floor legible
    // without flattening the lamplight. At night the sky's environment light is almost gone, so the night values
    // put back the same overall level as by day (the cave is as dim at noon as at midnight).
    zone_5a3_basalt_sea_cave: {
      ...enclosedZone({ fill: 0.5, tint: "#a9cdc8", fog: { color: "#0f1a1c", density: 0.024 }, environmentIntensity: 0.26 }),
      night: {
        ambient: { color: "#a9cdc8", intensity: 1.0 },
        hemisphere: { sky: "#a9cdc8", ground: "#2a221c", intensity: 0.6 },
        environmentIntensity: 0.5,
      },
    },
  },
  exterior: { chunkIds: ["coast", "tunnel"], skyPreset: "timeOfDay", backdropPreset: "pacificFromLandsEnd" },
  colorGrade: "foggyWaterfront",
};
