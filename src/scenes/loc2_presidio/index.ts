import type { ZoneSceneParts } from "../types.js";
import { zone2aMilitaryArchiveScene } from "./zone_2a_military_archive.js";
import { zone2bBatteryOverlookScene } from "./zone_2b_battery_overlook.js";
import { zone2cPlottingBunkerScene } from "./zone_2c_plotting_bunker.js";

export * from "./kit.js";
export {
  zone2aMilitaryArchiveScene,
  zone2bBatteryOverlookScene,
  zone2cPlottingBunkerScene,
};

export const zone_2a_military_archive: ZoneSceneParts<"zone_2a_military_archive"> =
  zone2aMilitaryArchiveScene;
export const zone_2b_battery_overlook: ZoneSceneParts<"zone_2b_battery_overlook"> =
  zone2bBatteryOverlookScene;
export const zone_2c_plotting_bunker: ZoneSceneParts<"zone_2c_plotting_bunker"> =
  zone2cPlottingBunkerScene;

export const LOC2_PRESIDIO_SCENES = {
  zone_2a_military_archive: zone2aMilitaryArchiveScene,
  zone_2b_battery_overlook: zone2bBatteryOverlookScene,
  zone_2c_plotting_bunker: zone2cPlottingBunkerScene,
} as const;
