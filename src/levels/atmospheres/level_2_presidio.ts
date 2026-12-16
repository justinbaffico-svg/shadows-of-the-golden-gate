import { OVERCAST_KEY, MOON_KEY, NIGHT_FLOOR, enclosedZone } from "./shared.js";
import type { LevelAtmosphere } from "../types.js";

/**
 * Presidio: a foggy-bay sky over the post, the trail and the battery; light fog so the strait,
 * the far shore and the bridge read from the overlook (the battery sits at the world origin, where
 * the `goldenGateStrait` panorama is centred). Interiors are lit brightly by their own lamps.
 *
 * Night (docs/11 A1): both night looks start from the shared night floor (the lamp bake in the glb and the
 * ground pools put the warm light on top) so lawn, brick, woods and the archive walls stay above the black point.
 *
 * Phase 4c: the shared overcast key by day. Zone 2a is the archive interior AND the front grounds, and
 * the key is not shadowed, so it reaches the reading room too: by night 2a keeps the old fills and a
 * moon at 0.3 (the full moon washed the reading room's east wall blue); its lawn and road read by
 * the street-lamp ground pools. Zone 2b (trail, apron, battery: all open air) gets the full moon and
 * brighter cool fills so paths, walls and steps read between the lamps. Zone 2c (vestibule, stair
 * tunnel, plotting bunker) is underground: no key, little fill, its cage lamps do the lighting.
 */
export const level2PresidioAtmosphere: LevelAtmosphere = {
  environmentPreset: "foggyBay",
  environmentIntensity: 0.85,
  fog: { color: "#b9c4cc", density: 0.011 },
  ambient: { color: "#eef0ec", intensity: 0.95 },
  hemisphere: { sky: "#dfe6ea", ground: "#5a4a3a", intensity: 0.8 },
  key: OVERCAST_KEY,
  night: {
    key: { ...MOON_KEY, intensity: 0.3 },
    environmentIntensity: 0.5,
    ...NIGHT_FLOOR.outdoor,
  },
  zones: {
    // Trail, apron and battery deck: open air, so the full moon and readable night fills.
    zone_2b_battery_overlook: {
      night: {
        key: MOON_KEY,
        environmentIntensity: 0.55,
        ...NIGHT_FLOOR.outdoor,
        hemisphere: { sky: "#526890", ground: "#3d3228", intensity: 1.25 },
      },
    },
    // The plotting bunker under the east emplacement: lit by its cage lamps, not by the sky.
    zone_2c_plotting_bunker: enclosedZone({ fill: 0.34, tint: "#d6cebd", fog: { color: "#0f0e0d", density: 0.03 }, environmentIntensity: 0.3 }),
  },
  exterior: { chunkIds: ["post", "front", "battery"], skyPreset: "timeOfDay", backdropPreset: "goldenGateStrait" },
  colorGrade: "foggyWaterfront",
};
