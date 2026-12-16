import { OVERCAST_KEY, MOON_KEY, NIGHT_FLOOR, enclosedZone } from "./shared.js";
import type { LevelAtmosphere } from "../types.js";

// Keep the gaslit room fill while letting the street and rear houses fade into the outdoor haze.
const upstairsWindowFog = {
  fog: { color: "#afbdc9", density: 0.022 },
  night: { fog: NIGHT_FLOOR.outdoor.fog },
};

/**
 * Hawthorne House: gaslit interiors filled like the approved Phase 1 parlor; the street chunk
 * brings the sky, ridge lines, downtown and the Golden Gate beyond the rooftops.
 *
 * Night (docs/11 A1): zone_1a covers the street and the ground floor, so its night look is the
 * shared outdoor night floor (the lamp bake and the ground pools in the glb do the rest); the
 * moon key models the facades and the street trees. The library and bedroom keep their
 * gaslight fill with time-of-day haze beyond the glass. The cellar and hidden stair use
 * enclosed looks with dark fog.
 */
export const level1HawthorneHouseAtmosphere: LevelAtmosphere = {
  environmentPreset: "victorianGaslit",
  environmentIntensity: 0.8,
  fog: { color: "#c6ced4", density: 0.026 },
  ambient: { color: "#f5ebe0", intensity: 1.05 },
  hemisphere: { sky: "#e8e4dc", ground: "#5c3a21", intensity: 0.85 },
  key: OVERCAST_KEY,
  night: {
    key: MOON_KEY,
    environmentIntensity: 0.6,
    ...NIGHT_FLOOR.outdoor,
  },
  zones: {
    zone_1b_turret_library: { ...enclosedZone({ fill: 0.7, tint: "#e6d2b0", environmentIntensity: 0.4 }), ...upstairsWindowFog },
    zone_1c_guest_bedroom: { ...enclosedZone({ fill: 0.7, tint: "#e2d4c0", environmentIntensity: 0.4 }), ...upstairsWindowFog },
    zone_1d_cellar_workshop: enclosedZone({ fill: 0.6, tint: "#dcc8a8", fog: { color: "#15110d", density: 0.02 }, environmentIntensity: 0.3 }),
    zone_1e_hidden_staircase: enclosedZone({ fill: 0.6, tint: "#d8c4a4", fog: { color: "#15110d", density: 0.02 }, environmentIntensity: 0.3 }),
  },
  exterior: { chunkIds: ["street"], skyPreset: "timeOfDay", backdropPreset: "alamoSquare" },
  colorGrade: "victorianGaslight",
};
