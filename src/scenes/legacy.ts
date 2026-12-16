/**
 * The pre-level procedural rooms, for tests, verifiers and tools ONLY. Nothing under src/ that the
 * app imports may import this file or a `*.legacy.tsx` (tests/zone-scene-split.test.ts).
 */
import { Zone1aParlorScene } from "./loc1_victorian/zone_1a_parlor.legacy.js";
import { Zone1bTurretLibraryScene } from "./loc1_victorian/zone_1b_turret_library.legacy.js";
import { Zone1cGuestBedroomScene } from "./loc1_victorian/zone_1c_guest_bedroom.legacy.js";
import { Zone1dCellarWorkshopScene } from "./loc1_victorian/zone_1d_cellar_workshop.legacy.js";
import { Zone1eHiddenStaircaseScene } from "./loc1_victorian/zone_1e_hidden_staircase.legacy.js";
import { Zone2aMilitaryArchiveScene } from "./loc2_presidio/zone_2a_military_archive.legacy.js";
import { Zone2bBatteryOverlookScene } from "./loc2_presidio/zone_2b_battery_overlook.legacy.js";
import { Zone2cPlottingBunkerScene } from "./loc2_presidio/zone_2c_plotting_bunker.legacy.js";
import { Zone3aCableTurnaroundScene } from "./loc3_wharf/Zone3aCableTurnaround.legacy.js";
import { Zone3bPier43BoardwalkScene } from "./loc3_wharf/Zone3bPier43Boardwalk.legacy.js";
import { Zone3cPennyArcadeScene } from "./loc3_wharf/Zone3cPennyArcade.legacy.js";
import { Zone3dChandleryOfficeScene } from "./loc3_wharf/Zone3dChandleryOffice.legacy.js";
import { Zone3eCableSheaveVaultScene } from "./loc3_wharf/Zone3eCableSheaveVault.legacy.js";
import { Zone4AFortCourtyardScene } from "./loc4_fort_point/zone_4a_fort_courtyard.legacy.js";
import { Zone4BPowderMagazineScene } from "./loc4_fort_point/zone_4b_powder_magazine.legacy.js";
import { Zone4CBarbetteRoofScene } from "./loc4_fort_point/zone_4c_barbette_roof.legacy.js";
import { Zone4DCounterscarpGalleryScene } from "./loc4_fort_point/zone_4d_counterscarp_gallery.legacy.js";
import { LandsEndTerraceScene } from "./loc5_cliff_house/zone_5a1_lands_end_terrace.legacy.js";
import { SutroBathsRuinsScene } from "./loc5_cliff_house/zone_5a2_sutro_baths_ruins.legacy.js";
import { BasaltSeaCaveScene } from "./loc5_cliff_house/zone_5a3_basalt_sea_cave.legacy.js";
import { OceanParlor1907Scene } from "./loc5_cliff_house/zone_5b1_1907_ocean_parlor.legacy.js";
import { CameraObscura1907Scene } from "./loc5_cliff_house/zone_5b2_1907_camera_obscura.legacy.js";
import { EdisonDynamo1907Scene } from "./loc5_cliff_house/zone_5b3_1907_edison_dynamo.legacy.js";
import { Zone6ALagoonPavilionScene } from "./loc6_palace/zone_6a_lagoon_pavilion.legacy.js";
import { Zone6BWhisperingRotundaScene } from "./loc6_palace/zone_6b_whispering_rotunda.legacy.js";
import { Zone6CSubPlinthChamberScene } from "./loc6_palace/zone_6c_sub_plinth_chamber.legacy.js";
import { Zone7aAlcatrazPowerhouseScene } from "./loc7_alcatraz/zone_7a_alcatraz_powerhouse.legacy.js";
import { Zone7bCellhouseBroadwayScene } from "./loc7_alcatraz/zone_7b_cellhouse_broadway.legacy.js";
import { Zone7cBrickCitadelVaultScene } from "./loc7_alcatraz/zone_7c_brick_citadel_vault.legacy.js";
import type { ZoneId } from "../contracts/zones.js";
import { ZONE_PARTS } from "./index.js";
import type { ZoneSceneProps, ZoneSceneRegistration } from "./types.js";
import type { ComponentType } from "react";

const LEGACY_ROOMS: Readonly<Record<ZoneId, ComponentType<ZoneSceneProps>>> = {
  zone_1a_parlor: Zone1aParlorScene,
  zone_1b_turret_library: Zone1bTurretLibraryScene,
  zone_1c_guest_bedroom: Zone1cGuestBedroomScene,
  zone_1d_cellar_workshop: Zone1dCellarWorkshopScene,
  zone_1e_hidden_staircase: Zone1eHiddenStaircaseScene,
  zone_2a_military_archive: Zone2aMilitaryArchiveScene,
  zone_2b_battery_overlook: Zone2bBatteryOverlookScene,
  zone_2c_plotting_bunker: Zone2cPlottingBunkerScene,
  zone_3a_cable_turnaround: Zone3aCableTurnaroundScene,
  zone_3b_pier43_boardwalk: Zone3bPier43BoardwalkScene,
  zone_3c_penny_arcade: Zone3cPennyArcadeScene,
  zone_3d_chandlery_office: Zone3dChandleryOfficeScene,
  zone_3e_cable_sheave_vault: Zone3eCableSheaveVaultScene,
  zone_4a_fort_courtyard: Zone4AFortCourtyardScene,
  zone_4b_powder_magazine: Zone4BPowderMagazineScene,
  zone_4c_barbette_roof: Zone4CBarbetteRoofScene,
  zone_4d_counterscarp_gallery: Zone4DCounterscarpGalleryScene,
  zone_5a1_lands_end_terrace: LandsEndTerraceScene,
  zone_5a2_sutro_baths_ruins: SutroBathsRuinsScene,
  zone_5a3_basalt_sea_cave: BasaltSeaCaveScene,
  zone_5b1_1907_ocean_parlor: OceanParlor1907Scene,
  zone_5b2_1907_camera_obscura: CameraObscura1907Scene,
  zone_5b3_1907_edison_dynamo: EdisonDynamo1907Scene,
  zone_6a_lagoon_pavilion: Zone6ALagoonPavilionScene,
  zone_6b_whispering_rotunda: Zone6BWhisperingRotundaScene,
  zone_6c_sub_plinth_chamber: Zone6CSubPlinthChamberScene,
  zone_7a_alcatraz_powerhouse: Zone7aAlcatrazPowerhouseScene,
  zone_7b_cellhouse_broadway: Zone7bCellhouseBroadwayScene,
  zone_7c_brick_citadel_vault: Zone7cBrickCitadelVaultScene,
};

/** Zone-local modules as authored (parts plus procedural room), before any level adoption. */
export const LEGACY_ZONE_SCENES = Object.fromEntries(
  Object.entries(ZONE_PARTS).map(([zoneId, parts]) => [zoneId, parts && { ...parts, Scene: LEGACY_ROOMS[zoneId as ZoneId] }]),
) as unknown as ZoneSceneRegistration;
