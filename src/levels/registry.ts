import type { ZoneId } from "../contracts/zones.js";
import type { ColorGradeName } from "../engine/graphics/post/post-config.js";
import hawthorneHouseMarkers from "./data/level_1_hawthorne_house.markers.json";
// ---- Phase 4: level_2_presidio ----
import presidioMarkers from "./data/level_2_presidio.markers.json";
// ---- end level_2_presidio ----
import wharfMarkers from "./data/level_3_wharf.markers.json"; // Phase 4: level_3_wharf
// Phase 4: Lands End and the Sutro Baths (zones 5a1-5a3)
import landsEndMarkers from "./data/level_5a_lands_end.markers.json";
// --- Phase 4: Fort Point (level_4_fort_point) ---
import fortPointMarkers from "./data/level_4_fort_point.markers.json";
import { FORT_STORY_NODES } from "../data/finds/fort-point.js";
// --- end Phase 4: Fort Point ---
// ---- Phase 4: level_6_palace ----
import palaceMarkers from "./data/level_6_palace.markers.json";
// ---- end level_6_palace ----
// ---- Phase 4: level_5b_cliff_house_1907 ----
import cliffHouse1907Markers from "./data/level_5b_cliff_house_1907.markers.json";
// ---- end level_5b_cliff_house_1907 ----
// ---- Phase 4: level_7_alcatraz ----
import alcatrazMarkers from "./data/level_7_alcatraz.markers.json";
import { ALCATRAZ_STORY_NODES } from "../data/finds/alcatraz.js";
// ---- end level_7_alcatraz ----
import { parseLevelMarkersLenient } from "./schema.js";
import { HAWTHORNE_STORY_NODES } from "../data/finds/hawthorne-house.js";
import { WHARF_STORY_NODES } from "../data/finds/wharf.js";
import { PALACE_STORY_NODES } from "../data/finds/palace.js"; // Phase 4: level_6_palace
import { CLIFF_1907_STORY_NODES } from "../data/finds/cliff-house-1907.js";
import type { LevelAtmosphere, LevelDefinition, LevelVisibilityConfig } from "./types.js";
import { level1HawthorneHouseAtmosphere } from "./atmospheres/level_1_hawthorne_house.js";
import { level2PresidioAtmosphere } from "./atmospheres/level_2_presidio.js";
import { level3WharfAtmosphere } from "./atmospheres/level_3_wharf.js";
import { level5aLandsEndAtmosphere } from "./atmospheres/level_5a_lands_end.js";
import { level4FortPointAtmosphere } from "./atmospheres/level_4_fort_point.js";
import { level6PalaceAtmosphere } from "./atmospheres/level_6_palace.js";
import { level5bCliffHouse1907Atmosphere } from "./atmospheres/level_5b_cliff_house_1907.js";
import { level7AlcatrazAtmosphere } from "./atmospheres/level_7_alcatraz.js";

export { MOON_KEY, OVERCAST_KEY, enclosedZone } from "./atmospheres/shared.js";


/**
 * Level registry (spec §3).
 *
 *  - `LEVEL_ATMOSPHERES`: per-level baseline look, independent of the markers. Each level's look
 *    lives in its own file under `src/levels/atmospheres/` (one owner per file; shared key lights
 *    and the enclosed-zone helper are in `atmospheres/shared.ts`). Once a level
 *    hosts a zone, that zone's own kit no longer draws the room shell, fog or fill, so the
 *    level supplies them: environment (IBL) preset, fog, ambient + hemisphere fill, the sky and
 *    backdrop drawn only while an exterior chunk is visible, and the colour grade.
 *  - `LEVELS`: canonical levels hosting real `ZoneId`s. Adoption happens in
 *    `src/scenes/index.ts` (it owns the legacy modules). Phase 3: `level_1_hawthorne_house`
 *    hosts the five zone_1* zones; the other 24 zones stay legacy.
 *
 * The Phase 2 fixture (`level_0_fixture`, synthetic zone ids) is NOT a canonical level; tests
 * and the dev entry adopt it through `src/levels/fixture.ts`, which carries its atmosphere, and
 * its glb is left out of production builds (vite.config.ts).
 */

export const LEVEL_ATMOSPHERES: Readonly<Record<string, LevelAtmosphere>> = {
  level_1_hawthorne_house: level1HawthorneHouseAtmosphere,
  level_2_presidio: level2PresidioAtmosphere,
  level_3_wharf: level3WharfAtmosphere,
  level_5a_lands_end: level5aLandsEndAtmosphere,
  level_4_fort_point: level4FortPointAtmosphere,
  level_6_palace: level6PalaceAtmosphere,
  level_5b_cliff_house_1907: level5bCliffHouse1907Atmosphere,
  level_7_alcatraz: level7AlcatrazAtmosphere,
};

/**
 * Per-level visibility and collision tuning (see `LevelVisibilityConfig`). Hawthorne House:
 * the library and bedroom chunks and the parlor/bedroom props are only drawn from the floor
 * they are on (an upstairs room cannot be seen from the main floor), which is what keeps the
 * main floor within the Mobile draw-call budget with the street, props and a door peek.
 */
export const LEVEL_VISIBILITY: Readonly<Record<string, LevelVisibilityConfig>> = {
  level_1_hawthorne_house: {
    chunkEyeBands: { library: { minEyeY: 3.2 }, bedroom: { minEyeY: 3.2 } },
    propsEyeBands: {
      zone_1a_parlor: { minEyeY: -0.2, maxEyeY: 3.2 },
      zone_1c_guest_bedroom: { minEyeY: 3.2 },
      zone_1d_cellar_workshop: { maxEyeY: -0.3 },
    },
    doorPeekMeters: 8,
    // Laptop-only decor (level script `laptop_only()` blocks): its solids go on Mobile.
    mobileOmitSolids: [
      "parlor_lamp_table", "parlor_fern", "parlor_palm", "hall_coat_stand", "uphall_chair",
      "library_palm", "library_side_table", "bedroom_side_table", "robotaxi",
    ],
    shadowCastingChunks: {
      zone_1a_parlor: ["house"],
      zone_1b_turret_library: ["library"],
      zone_1c_guest_bedroom: ["bedroom"],
      zone_1d_cellar_workshop: ["cellar"],
      zone_1e_hidden_staircase: ["house", "cellar"],
    },
    storyNodes: HAWTHORNE_STORY_NODES,
  },
  // ---- Phase 4: level_2_presidio ----
  level_2_presidio: {
    doorPeekMeters: 8,
    // Laptop-only decor (level script `laptop_only()` blocks): its solids go on Mobile.
    mobileOmitSolids: ["office_side_table", "office_coat_stand", "entry_coat_stand", "entry_palm", "stacks_box_1", "stacks_box_2"],
    shadowCastingChunks: {
      zone_2a_military_archive: ["post"],
      zone_2b_battery_overlook: ["battery"],
      zone_2c_plotting_bunker: ["bunker"],
    },
  },
  // ---- end level_2_presidio ----
  // ---- Phase 4: level_3_wharf -------------------------------------------------------------------
  level_3_wharf: {
    mobileOmitSolids: ["wayfarer_hyde"],
    doorPeekMeters: 8,
    shadowCastingChunks: {
      zone_3a_cable_turnaround: ["waterfront"],
      zone_3b_pier43_boardwalk: ["waterfront"],
      zone_3c_penny_arcade: ["arcade"],
      zone_3d_chandlery_office: ["chandlery"],
      zone_3e_cable_sheave_vault: ["vault"],
    },
    storyNodes: WHARF_STORY_NODES,
  },
  // ---- end level_3_wharf ------------------------------------------------------------------------
  // ---- Phase 4: level_5a_lands_end ----
  // Open air: no eye bands. The flood door peeks the cave in from the tunnel (and the coast out of it)
  // when the tier budget allows. High/Ultra enable a tight ±18 m outdoor key shadow on the coast chunk
  // and a hero blowhole shadow spot in the sea cave; Mobile/Laptop keep zero dynamic shadows.
  level_5a_lands_end: {
    doorPeekMeters: 10,
    mobileOmitSolids: ["wayfarer_lands_end"],
    shadowCastingChunks: {
      zone_5a1_lands_end_terrace: ["coast"],
      zone_5a2_sutro_baths_ruins: ["coast"],
      zone_5a3_basalt_sea_cave: ["cave", "cave_sluice", "tunnel"],
    },
  },
  // ---- end Phase 4: level_5a_lands_end ----
  // --- Phase 4: Fort Point (level_4_fort_point) ---
  level_4_fort_point: {
    doorPeekMeters: 8,
    // one shadow spot per zone; its shadow pass renders only the chunk that light falls on
    shadowCastingChunks: {
      zone_4a_fort_courtyard: ["fort"],
      zone_4b_powder_magazine: ["hall"],
      // the roof Columbiad's two story-node poses live in the `gun` chunk
      zone_4c_barbette_roof: ["fort", "gun"],
      zone_4d_counterscarp_gallery: ["gallery"],
    },
    // gun poses, escape rig and drop-bar scuffs follow the story (src/data/finds/fort-point.ts)
    storyNodes: FORT_STORY_NODES,
  },
  // --- end Phase 4: Fort Point ---
  // ---- Phase 4: level_6_palace ----
  level_6_palace: {
    doorPeekMeters: 8,
    shadowCastingChunks: {
      zone_6a_lagoon_pavilion: ["grounds"],
      zone_6b_whispering_rotunda: ["rotunda"],
      zone_6c_sub_plinth_chamber: ["chamber"],
    },
    storyNodes: PALACE_STORY_NODES,
  },
  // ---- end level_6_palace ----
  // ---- Phase 4: level_5b_cliff_house_1907 ----
  level_5b_cliff_house_1907: {
    // the turret and its React props draw only from the upper stair flight and the turret itself; the
    // oracle only from the main floor; the dynamo props only from the cellar and the service stair
    chunkEyeBands: { turret: { minEyeY: 25.0 } },
    propsEyeBands: {
      zone_5b1_1907_ocean_parlor: { minEyeY: 15.5, maxEyeY: 21.5 },
      zone_5b2_1907_camera_obscura: { minEyeY: 25.0 },
      zone_5b3_1907_edison_dynamo: { maxEyeY: 19.5 },
    },
    doorPeekMeters: 8,
    // Laptop-only decor (level script `laptop_only()` blocks): its solids go on Mobile.
    mobileOmitSolids: ["parlor_palm_nw", "parlor_palm_sw", "arcade_palm", "gal_palm_0", "gal_palm_1", "hitching_rail"],
    shadowCastingChunks: {
      zone_5b1_1907_ocean_parlor: ["main", "parlor"],
      zone_5b2_1907_camera_obscura: ["tower", "turret"],
      zone_5b3_1907_edison_dynamo: ["cellar"],
    },
    storyNodes: CLIFF_1907_STORY_NODES,
  },
  // ---- end level_5b_cliff_house_1907 ----
  // ---- Phase 4: level_7_alcatraz ----
  // The cellhouse is drawn from the citadel only from the upper half of the stair (looking up through the
  // hatch); the citadel and the stair shaft are never drawn from outside. High/Ultra enable hero shadow
  // spotlights per zone (dock/powerhouse, Broadway catwalk, citadel assay/casemate); Mobile/Laptop keep 0.
  level_7_alcatraz: {
    doorPeekMeters: 10,
    chunkEyeBands: { cellhouse: { minEyeY: 7.0 } },
    shadowCastingChunks: {
      zone_7a_alcatraz_powerhouse: ["island"],
      zone_7b_cellhouse_broadway: ["cellhouse"],
      zone_7c_brick_citadel_vault: ["vault"],
    },
    // The moat portcullis and the treasury hoard (chests I-IV, ledger, Folio V) follow the story.
    storyNodes: ALCATRAZ_STORY_NODES,
  },
  // ---- end level_7_alcatraz ----
};

/** Build a level definition from raw markers JSON plus its registered (or given) atmosphere. */
export function defineLevel<Z extends string = ZoneId>(rawMarkers: unknown, unregistered?: LevelAtmosphere): LevelDefinition<Z> {
  const markers = parseLevelMarkersLenient(rawMarkers);
  const atmosphere = unregistered ?? LEVEL_ATMOSPHERES[markers.levelId];
  if (!atmosphere) throw new Error(`Level "${markers.levelId}" has no entry in LEVEL_ATMOSPHERES.`);
  const visibility = LEVEL_VISIBILITY[markers.levelId];
  return {
    levelId: markers.levelId,
    markers: markers as LevelDefinition<Z>["markers"],
    atmosphere,
    ...(visibility ? { visibility } : {}),
  };
}

/**
 * Canonical levels. To register one: import its markers JSON here and append
 * `defineLevel<ZoneId>(markersJson)` (see docs/specs/phase2-level-pipeline.md and AGENTS.md).
 */
export const LEVELS: readonly LevelDefinition<ZoneId>[] = [
  defineLevel<ZoneId>(hawthorneHouseMarkers),
  // ---- Phase 4: level_2_presidio ----
  defineLevel<ZoneId>(presidioMarkers),
  // ---- end level_2_presidio ----
  // ---- Phase 4: level_3_wharf ----
  defineLevel<ZoneId>(wharfMarkers),
  // ---- end level_3_wharf ----
  // Phase 4: Lands End and the Sutro Baths (zones 5a1-5a3)
  defineLevel<ZoneId>(landsEndMarkers),
  // --- Phase 4: Fort Point ---
  defineLevel<ZoneId>(fortPointMarkers),
  // --- end Phase 4: Fort Point ---
  // ---- Phase 4: level_6_palace ----
  defineLevel<ZoneId>(palaceMarkers),
  // ---- end level_6_palace ----
  // ---- Phase 4: level_5b_cliff_house_1907 ----
  defineLevel<ZoneId>(cliffHouse1907Markers),
  // ---- end level_5b_cliff_house_1907 ----
  // ---- Phase 4: level_7_alcatraz ----
  defineLevel<ZoneId>(alcatrazMarkers),
  // ---- end level_7_alcatraz ----
];

const levelByZone = new Map<string, LevelDefinition<ZoneId>>();
for (const level of LEVELS) {
  for (const zone of level.markers.zones) {
    if (levelByZone.has(zone.zoneId)) {
      throw new Error(`Zone "${zone.zoneId}" is hosted by two levels.`);
    }
    levelByZone.set(zone.zoneId, level);
  }
}

/** The canonical level hosting `zoneId`, or undefined for a legacy zone. */
export function levelForZone(zoneId: string): LevelDefinition<ZoneId> | undefined {
  return levelByZone.get(zoneId);
}

/** Colour grade for a hosted zone (the level's), or undefined for a legacy zone. */
export function levelGradeForZone(zoneId: string): ColorGradeName | undefined {
  return levelForZone(zoneId)?.atmosphere.colorGrade;
}
