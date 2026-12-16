import { OVERCAST_KEY, MOON_KEY, NIGHT_FLOOR, enclosedZone } from "./shared.js";
import type { LevelAtmosphere } from "../types.js";

/**
 * Alcatraz at midnight (Act V, night only; the day values are reference only). Phase 4c: the
 * moon key gives the cliffs, trees and walls their form, and the 20 pooled outdoor lamps (dock, road,
 * forecourt, parade ground, the cellhouse door) paint their ground pools.
 * Night (docs/11 A1): the shared night floor keeps the dock, road and walls above the black point
 * and the lamp bake in the glb lights the powerhouse, the cell fronts and the door reveals.
 * The cellhouse (7b) is roofed, so it gets its own look without the moon key (its Broadway lamps
 * and pale paint do the lighting); the citadel (7c) is underground and lit by its lanterns.
 * The island and yard chunks bring the night sky and the bay; the island's own panorama (city,
 * bridges, Marin) is drawn by the 7a / 7b Props (alcatraz_level_props.tsx). Its centre and
 * bearings are specific to the island, including the reflections on the water.
 */
export const level7AlcatrazAtmosphere: LevelAtmosphere = {
  environmentPreset: "foggyBay",
  environmentIntensity: 0.8,
  fog: { color: "#a9b6c0", density: 0.012 },
  ambient: { color: "#e2e6ea", intensity: 0.8 },
  hemisphere: { sky: "#dfe6ea", ground: "#5a4a3a", intensity: 0.75 },
  key: OVERCAST_KEY,
  night: {
    // the shared moon, a little softer: the pale dock and parade concrete read near-white at 1.5
    key: { ...MOON_KEY, intensity: 1.15 },
    environmentIntensity: 0.6,
    ...NIGHT_FLOOR.outdoor,
  },
  zones: {
    // Broadway: roofed, lit by its pendant lamps and the frosted clerestory; no moon on the floor.
    zone_7b_cellhouse_broadway: enclosedZone({
      fill: 0.9,
      tint: "#a9b2bc",
      fog: { color: "#11161c", density: 0.011 },
      environmentIntensity: 0.45,
    }),
    // The 1859 brick citadel under the cellhouse: lanterns and brick, a damp dark fog. Underground,
    // so the same look by day and by night (docs/11 B4 item 4): enclosedZone() holds one value for
    // both, fill 0.5 (the floor for a dim cellar) and lampGlow 1.
    zone_7c_brick_citadel_vault: enclosedZone({
      fill: 0.5,
      tint: "#d8c4a8",
      fog: { color: "#120e0b", density: 0.022 },
      // the sky environment map is brighter by day than by night, so any reflection of it would make the vault
      // change with the clock: none here, the lanterns and the lamp bake light it the same at any hour
      environmentIntensity: 0,
    }),
  },
  exterior: {
    chunkIds: ["island", "yard"],
    skyPreset: "timeOfDay",
    water: { bayView: "alcatraz", y: -1.4, center: [-15, -35], size: [820, 820] },
  },
  colorGrade: "foggyWaterfront",
};
