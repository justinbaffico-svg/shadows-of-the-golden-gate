import { OVERCAST_KEY, NIGHT_FLOOR, enclosedZone } from "./shared.js";
import type { LevelAtmosphere } from "../types.js";

/**
 * Storm key for the 1907 evening: a soft, cool grey light from the low storm sky over the ocean
 * (three.js -Z), travelling inland and down. It is the light of a grey dusk, not moonlight, and it
 * is weak on purpose: zone 5b1 mixes the gaslit parlor, arcade and bar with the veranda and the
 * forecourt, and the key (no shadows) falls on the interior floors too, so anything stronger lifts
 * the rugs and flattens the gaslight (Phase 4c stills: the shared 1.5 moon key and even 0.4 visibly
 * lifted the bar rug and the arcade floor over the key-less pre-4c look, 0.22 a little; 0.16 does not).
 */
const STORM_KEY = { color: "#c3cbd2", intensity: 0.16, direction: [0.22, -0.82, 0.53] as const };

/**
 * The 1907 Cliff House on the storm evening of the throwback (the era has only the "storm_1907" time,
 * which takes the night overrides, so the `night` block below IS the story look and the top-level
 * values are a day the player never sees): gaslit interiors, a grey storm sky (not the night sky, so
 * the sea, Seal Rocks and the beach stay readable from every window), wind-blown haze thin enough to
 * see the rocks offshore at ~170 m, and the Pacific as the shared animated water at the rock foot.
 * The storm backdrop omits the modern bridge and city even where there is no bluff to hide them.
 * The lamps glow at 0.85 against a grey evening, their ground pools softer than a night plaza's.
 */
export const level5bCliffHouse1907Atmosphere: LevelAtmosphere = {
  environmentPreset: "victorianGaslit",
  environmentIntensity: 0.75,
  fog: { color: "#66727c", density: 0.0075 },
  ambient: { color: "#e6d3b6", intensity: 1.05 },
  hemisphere: { sky: "#9aa6b2", ground: "#4a3424", intensity: 0.75 },
  key: OVERCAST_KEY,
  night: {
    key: STORM_KEY,
    lampGlow: 0.85,
    environmentIntensity: 0.7,
    fog: { color: "#5e6a74", density: 0.0072 },
    // docs/11 A1: the shared night floor. The level is mostly indoors, so it takes the warm interior ambient; the
    // hemisphere keeps the storm-grey sky colour at the floor intensity, and the lamp bake in the glb puts the
    // gaslight on the walls, ceilings and furniture round every lamp (the table bake source lights the turret).
    ambient: NIGHT_FLOOR.interior.ambient,
    hemisphere: { sky: "#8e9aa8", ground: "#3e2c1e", intensity: NIGHT_FLOOR.outdoor.hemisphere.intensity },
  },
  zones: {
    // The dynamo cellar is cut into the rock under the terrace: lit by its arc lamps and the grey
    // light of three small sea windows, not by the sky. Fill kept close to the pre-4c level (brick
    // and machinery must stay readable between the arc lamps), with its own short warm-dark haze.
    zone_5b3_1907_edison_dynamo: enclosedZone({
      fill: 0.62,
      tint: "#e2d4be",
      fog: { color: "#1c1814", density: 0.018 },
      environmentIntensity: 0.45,
    }),
  },
  exterior: {
    chunkIds: ["shell"],
    skyPreset: "foggyDay",
    backdropPreset: "pacificFromLandsEnd",
    water: { y: -3.0, center: [0, -120], size: [900, 760] },
  },
  colorGrade: "throwback1907",
};
