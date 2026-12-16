import { zone_6a_lagoon_pavilion } from "./zone_6a_lagoon_pavilion.js";
import { zone_6b_whispering_rotunda } from "./zone_6b_whispering_rotunda.js";
import { zone_6c_sub_plinth_chamber } from "./zone_6c_sub_plinth_chamber.js";

export * from "./kit.js";
export { zone_6a_lagoon_pavilion };
export { zone_6b_whispering_rotunda };
export { zone_6c_sub_plinth_chamber };

/**
 * Location 6 — Palace of Fine Arts (1915 Panama-Pacific Exposition & 2026 Keynote Pavilion)
 * Canonical 3-zone scene parts dictionary.
 */
export const LOC6_PALACE_ZONES = {
  zone_6a_lagoon_pavilion,
  zone_6b_whispering_rotunda,
  zone_6c_sub_plinth_chamber,
} as const;
