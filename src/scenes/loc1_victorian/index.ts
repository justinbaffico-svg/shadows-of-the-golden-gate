export * from "./kit.js";
export * from "./zone_1a_parlor.js";
export * from "./zone_1b_turret_library.js";
export * from "./zone_1c_guest_bedroom.js";
export * from "./zone_1d_cellar_workshop.js";
export * from "./zone_1e_hidden_staircase.js";

import { zone1aParlorScene } from "./zone_1a_parlor.js";
import { zone1bTurretLibraryScene } from "./zone_1b_turret_library.js";
import { zone1cGuestBedroomScene } from "./zone_1c_guest_bedroom.js";
import { zone1dCellarWorkshopScene } from "./zone_1d_cellar_workshop.js";
import { zone1eHiddenStaircaseScene } from "./zone_1e_hidden_staircase.js";

export const LOC1_VICTORIAN_SCENES = {
  zone_1a_parlor: zone1aParlorScene,
  zone_1b_turret_library: zone1bTurretLibraryScene,
  zone_1c_guest_bedroom: zone1cGuestBedroomScene,
  zone_1d_cellar_workshop: zone1dCellarWorkshopScene,
  zone_1e_hidden_staircase: zone1eHiddenStaircaseScene,
} as const;
