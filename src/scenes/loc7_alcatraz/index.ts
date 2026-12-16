import type { ZoneSceneParts } from "../types.js";
import { zone7aAlcatrazPowerhouseModule } from "./zone_7a_alcatraz_powerhouse.js";
import { zone7bCellhouseBroadwayModule } from "./zone_7b_cellhouse_broadway.js";
import { zone7cBrickCitadelVaultModule } from "./zone_7c_brick_citadel_vault.js";

export * from "./kit.js";
export {
  zone7aAlcatrazPowerhouseModule,
  zone7bCellhouseBroadwayModule,
  zone7cBrickCitadelVaultModule,
};

export const zone_7a_alcatraz_powerhouse: ZoneSceneParts<"zone_7a_alcatraz_powerhouse"> =
  zone7aAlcatrazPowerhouseModule;

export const zone_7b_cellhouse_broadway: ZoneSceneParts<"zone_7b_cellhouse_broadway"> =
  zone7bCellhouseBroadwayModule;

export const zone_7c_brick_citadel_vault: ZoneSceneParts<"zone_7c_brick_citadel_vault"> =
  zone7cBrickCitadelVaultModule;

export const LOC7_ALCATRAZ_SCENES = {
  zone_7a_alcatraz_powerhouse,
  zone_7b_cellhouse_broadway,
  zone_7c_brick_citadel_vault,
} as const;
