import { OVERCAST_KEY, MOON_KEY, NIGHT_FLOOR, enclosedZone } from "./shared.js";
import type { LevelAtmosphere } from "../types.js";

/**
 * Palace of Fine Arts: soft Marina daylight / moonlit, lamplit night. Both exterior chunks bring the
 * sky and the Marina panorama (bridge to the north-west); the lagoon is the level water plane,
 * kept east of the rotunda precinct so it never cuts through the hatch stair or the chamber.
 * Night (docs/11 A1): the shared night floor keeps travertine, lawn and the far houses above the
 * black point, the moon key models the stone, every lamp paints a ground pool, and the lamp bake
 * in the glb lights the columns, walls and props round each lamp.
 * The rotunda is an open dome on piers (zone 6b stays outdoors); the sub-plinth chamber (6c) is
 * underground and lit by its own pendants, the same by day and by night.
 */
export const level6PalaceAtmosphere: LevelAtmosphere = {
  environmentPreset: "foggyBay",
  environmentIntensity: 0.9,
  fog: { color: "#c4ccd2", density: 0.008 },
  ambient: { color: "#f4eee4", intensity: 0.95 },
  hemisphere: { sky: "#e4e8ec", ground: "#5a4a38", intensity: 0.85 },
  key: OVERCAST_KEY,
  night: {
    key: MOON_KEY,
    environmentIntensity: 0.7,
    ...NIGHT_FLOOR.outdoor,
    // a step above the shared floor: the dark leaf cards and hedge that replaced the pale crowns read as black without it
    ambient: { color: "#7b84a2", intensity: 1.5 },
    hemisphere: { sky: "#6a82b4", ground: "#4a3e32", intensity: 1.45 },
    // lighter night haze: the sky dome takes the fog colour as its horizon, which is most of the dark pixels in a street still
    fog: { color: "#465a90", density: 0.012 },
  },
  zones: {
    // The vault under the rotunda: warm stone lit by four caged pendants, no sky.
    zone_6c_sub_plinth_chamber: enclosedZone({ fill: 0.55, tint: "#dcc8a8", fog: { color: "#15110d", density: 0.03 }, environmentIntensity: 0 }),
  },
  exterior: {
    chunkIds: ["grounds", "rotunda"],
    skyPreset: "timeOfDay",
    backdropPreset: "marinaPalace",
    // the lagoon only (Blender x -12.2 .. 42.6, y 3.5 .. 46.3): east of the precinct, north of the promenade
    water: { y: -0.5, center: [15.2, -24.9], size: [54.8, 42.8] },
  },
  colorGrade: "foggyWaterfront",
};
