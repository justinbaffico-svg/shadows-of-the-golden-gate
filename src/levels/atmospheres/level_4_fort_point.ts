import { OVERCAST_KEY, MOON_KEY, NIGHT_FLOOR, enclosedZone } from "./shared.js";
import type { LevelAtmosphere } from "../types.js";

/**
 * Fort Point: a foggy strait under the bridge. The open chunks bring the sky and the Golden Gate
 * span aligned with the overhead road (north = three.js -Z); the gallery chunk is listed too because its loopholes
 * look straight out at the strait. The bay water itself is a 2-triangle plane in the zones'
 * reactive props (FortStoryProps.tsx), like the Presidio level.
 *
 * Night (docs/11 A1): the shared night floor keeps the brick, the roof setts and the strait haze above
 * the black point, the moon key models the masonry, every courtyard, sally-port, plaza, seawall and roof
 * lamp paints a ground pool, and the lamp bake in the glb lights the casemates, tower stairs and walls
 * round each lantern. The casemate bays share
 * zone 4a with the open courtyard; their darker floor and brick (in the level script) stand in for
 * the shade the key light cannot cast. The whitewashed magazine (4b) and counterscarp gallery (4d)
 * are enclosed: no key, their own short fog, a fill high enough that the whitewash still reads well
 * lit around their lanterns, the same by day and by night.
 */
export const level4FortPointAtmosphere: LevelAtmosphere = {
  environmentPreset: "foggyBay",
  environmentIntensity: 0.85,
  fog: { color: "#c3ccd3", density: 0.0125 },
  ambient: { color: "#f2ece4", intensity: 0.8 },
  hemisphere: { sky: "#e2e7ea", ground: "#5a4234", intensity: 0.75 },
  key: OVERCAST_KEY,
  night: {
    key: MOON_KEY,
    environmentIntensity: 0.55,
    ...NIGHT_FLOOR.outdoor,
  },
  zones: {
    // Barrel-vaulted hall behind the courtyard's tier II windows: whitewash, brick, timber floor.
    // Enclosed: the same by day and by night, the three hanging lanterns and the lamp bake carry the hall.
    zone_4b_powder_magazine: enclosedZone({ fill: 0.75, tint: "#efe4d2", fog: { color: "#17120e", density: 0.02 }, environmentIntensity: 0.45 }),
    // The counterscarp gallery and reliquary chamber under the sea wall: whitewash, lanterns every 4-5 m.
    zone_4d_counterscarp_gallery: enclosedZone({
      fill: 0.62,
      tint: "#e6dccb",
      fog: { color: "#121212", density: 0.026 },
      environmentIntensity: 0.4,
    }),
  },
  exterior: {
    chunkIds: ["fort", "outside", "bridge", "gallery"],
    skyPreset: "timeOfDay",
    backdropPreset: "fortPoint",
  },
  colorGrade: "foggyWaterfront",
};
