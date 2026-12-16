import { OVERCAST_KEY, MOON_KEY, enclosedZone } from "./shared.js";
import type { LevelAtmosphere } from "../types.js";

/**
 * Fisherman's Wharf: foggy bay daylight / sodium-and-neon night outside; the arcade, chandlery
 * and vault are lit by their own marker lights. The exterior chunk (seen from every zone through
 * a window, a door or the tidal slip) brings the sky, the north-waterfront skyline and the bay.
 *
 * Phase 4c: a brighter, bluer moonlit night (sky fill and fog thin enough that the asphalt, kerbs
 * and shop fronts read between the lamp pools); the sheave vault has its own enclosed look.
 */
export const level3WharfAtmosphere: LevelAtmosphere = {
  environmentPreset: "foggyBay",
  environmentIntensity: 0.85,
  fog: { color: "#b8c7d4", density: 0.02 },
  ambient: { color: "#eef2f6", intensity: 0.85 },
  hemisphere: { sky: "#dfe8f0", ground: "#5a4a3a", intensity: 0.8 },
  key: OVERCAST_KEY,
  night: {
    key: MOON_KEY,
    environmentIntensity: 0.6,
    fog: { color: "#14202f", density: 0.02 },
    ambient: { color: "#5a6a8e", intensity: 1.05 },
    hemisphere: { sky: "#5c7299", ground: "#3a2e24", intensity: 0.9 },
  },
  zones: {
    // Pier-shed hall under a board roof: the sky only reaches it through the windows, so the outdoor
    // key and fill drop and the pendants and lit machines carry the room (it read flat and blue before).
    zone_3c_penny_arcade: {
      key: { color: "#fff1de", intensity: 0.3 },
      ambient: { color: "#efe4d4", intensity: 0.66 },
      hemisphere: { sky: "#e6dccb", ground: "#4a3626", intensity: 0.55 },
      environmentIntensity: 0.6,
      fog: { color: "#b9b2a6", density: 0.008 },
      night: {
        key: { color: "#a9bfe6", intensity: 0.7 },
        ambient: { color: "#6a6270", intensity: 0.95 },
        hemisphere: { sky: "#5e6680", ground: "#2e231a", intensity: 0.5 },
        environmentIntensity: 0.32,
        fog: { color: "#131118", density: 0.012 },
      },
    },
    // Panelled office: warm and low, its pendants and the east windows do the work.
    zone_3d_chandlery_office: {
      key: { color: "#fff1de", intensity: 0.3 },
      ambient: { color: "#f0e2cc", intensity: 0.62 },
      hemisphere: { sky: "#e8dcc6", ground: "#3a2818", intensity: 0.5 },
      environmentIntensity: 0.55,
      fog: { color: "#b6ad9e", density: 0.008 },
      night: {
        key: { color: "#a9bfe6", intensity: 0.7 },
        ambient: { color: "#6e6266", intensity: 1.05 },
        hemisphere: { sky: "#5c6078", ground: "#2e2216", intensity: 0.58 },
        environmentIntensity: 0.3,
        fog: { color: "#14100e", density: 0.012 },
      },
    },
    // Under the street: no sky, work bulbs and the cold glow off the slip water do the lighting.
    zone_3e_cable_sheave_vault: enclosedZone({ fill: 0.6, tint: "#d2c8b6", fog: { color: "#101214", density: 0.028 }, environmentIntensity: 0.32 }),
  },
  exterior: {
    chunkIds: ["waterfront"],
    skyPreset: "timeOfDay",
    backdropPreset: "sfNorthWaterfront",
    // north of the street only (three.js z <= 10, Blender y >= -10): the bay, the cove, the tidal slip
    water: { bayView: "wharf", y: -3.6, center: [0, -270], size: [700, 560] },
  },
  colorGrade: "foggyWaterfront",
};
