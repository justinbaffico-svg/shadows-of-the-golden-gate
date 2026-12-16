import { LOC1_VICTORIAN_SCENES } from "./loc1_victorian/index.js";
import {
  zone_2a_military_archive,
  zone_2b_battery_overlook,
  zone_2c_plotting_bunker,
} from "./loc2_presidio/index.js";
import {
  zone_3a_cable_turnaround,
  zone_3b_pier43_boardwalk,
  zone_3c_penny_arcade,
  zone_3d_chandlery_office,
  zone_3e_cable_sheave_vault,
} from "./loc3_wharf/index.js";
import {
  zone_4a_fort_courtyard,
  zone_4b_powder_magazine,
  zone_4c_barbette_roof,
  zone_4d_counterscarp_gallery,
} from "./loc4_fort_point/index.js";
import {
  zone_5a1_lands_end_terrace,
  zone_5a2_sutro_baths_ruins,
  zone_5a3_basalt_sea_cave,
  zone_5b1_1907_ocean_parlor,
  zone_5b2_1907_camera_obscura,
  zone_5b3_1907_edison_dynamo,
} from "./loc5_cliff_house/index.js";
import {
  zone_6a_lagoon_pavilion,
  zone_6b_whispering_rotunda,
  zone_6c_sub_plinth_chamber,
} from "./loc6_palace/index.js";
import {
  zone_7a_alcatraz_powerhouse,
  zone_7b_cellhouse_broadway,
  zone_7c_brick_citadel_vault,
} from "./loc7_alcatraz/index.js";
import type { ZoneId } from "../contracts/zones.js";
import { loadZoneGraphicsBudgets } from "../engine/graphics/PerformanceGovernor.js";
import { hostLevel } from "../levels/host.js";
import { LEVELS } from "../levels/registry.js";
import type { AdoptedLevel, LevelZoneParts } from "../levels/types.js";
import type { ZonePartsRegistration, ZoneSceneModule, ZoneSceneRegistration } from "./types.js";

/**
 * Zone-local metadata and reactive `Props` as authored, before any level adoption. No rooms: the
 * procedural `Scene` trees live in `*.legacy.tsx` and are composed by `./legacy.ts` for tests and
 * tools only, so they never reach the production bundle.
 */
export const ZONE_PARTS: ZonePartsRegistration = {
  zone_1a_parlor: LOC1_VICTORIAN_SCENES.zone_1a_parlor,
  zone_1b_turret_library: LOC1_VICTORIAN_SCENES.zone_1b_turret_library,
  zone_1c_guest_bedroom: LOC1_VICTORIAN_SCENES.zone_1c_guest_bedroom,
  zone_1d_cellar_workshop: LOC1_VICTORIAN_SCENES.zone_1d_cellar_workshop,
  zone_1e_hidden_staircase: LOC1_VICTORIAN_SCENES.zone_1e_hidden_staircase,
  zone_2a_military_archive,
  zone_2b_battery_overlook,
  zone_2c_plotting_bunker,
  zone_3a_cable_turnaround,
  zone_3b_pier43_boardwalk,
  zone_3c_penny_arcade,
  zone_3d_chandlery_office,
  zone_3e_cable_sheave_vault,
  zone_4a_fort_courtyard,
  zone_4b_powder_magazine,
  zone_4c_barbette_roof,
  zone_4d_counterscarp_gallery,
  zone_5a1_lands_end_terrace,
  zone_5a2_sutro_baths_ruins,
  zone_5a3_basalt_sea_cave,
  zone_5b1_1907_ocean_parlor,
  zone_5b2_1907_camera_obscura,
  zone_5b3_1907_edison_dynamo,
  zone_6a_lagoon_pavilion,
  zone_6b_whispering_rotunda,
  zone_6c_sub_plinth_chamber,
  zone_7a_alcatraz_powerhouse,
  zone_7b_cellhouse_broadway,
  zone_7c_brick_citadel_vault,
};

/**
 * Phase 2 continuous levels: every zone hosted by a registered level (src/levels/registry.ts)
 * gets its level-space module (same ids, targets, conditions; positions transformed by the zone
 * origin). All canonical zones are hosted (tests/zone-scene-split.test.ts). A zone no level
 * hosts has no room here and registers as null.
 */
function adoptRegisteredLevels(): {
  scenes: ZoneSceneRegistration;
  levels: Readonly<Record<string, AdoptedLevel<ZoneId>>>;
} {
  const scenes = Object.fromEntries(Object.keys(ZONE_PARTS).map((zoneId) => [zoneId, null])) as Record<string, ZoneSceneModule | null>;
  const levels: Record<string, AdoptedLevel<ZoneId>> = {};
  for (const definition of LEVELS) {
    const parts: Partial<Record<ZoneId, LevelZoneParts<ZoneId>>> = {};
    for (const zone of definition.markers.zones) {
      const module = ZONE_PARTS[zone.zoneId];
      if (module) parts[zone.zoneId] = module as LevelZoneParts<ZoneId>;
    }
    const adopted = hostLevel(definition, parts, {
      budgetFor: (zoneId) => loadZoneGraphicsBudgets().zones.find((budget) => budget.zoneId === zoneId),
    });
    levels[definition.levelId] = adopted;
    for (const zoneId of adopted.zoneIds) scenes[zoneId] = adopted.modules[zoneId] as ZoneSceneModule;
  }
  return { scenes: scenes as ZoneSceneRegistration, levels };
}

const ADOPTION = adoptRegisteredLevels();

export const ZONE_SCENES: ZoneSceneRegistration = ADOPTION.scenes;

/** Adopted canonical levels by level id. */
export const ADOPTED_LEVELS: Readonly<Record<string, AdoptedLevel<ZoneId>>> = ADOPTION.levels;

/** The adopted level hosting `zoneId`, or undefined for an unhosted zone. */
export function adoptedLevelForZone(zoneId: ZoneId): AdoptedLevel<ZoneId> | undefined {
  const levelId = ZONE_SCENES[zoneId]?.level?.levelId;
  return levelId ? ADOPTED_LEVELS[levelId] : undefined;
}
