/**
 * Location 4: Civil War Fort Point & Golden Gate Bridge Underside (4 Zones)
 *
 * Exports the shared Fort Point Masonry & Golden Gate Bridge Underside Steel Arch kit
 * plus all 4 canonical ZoneScenePartss (`zone_4a_fort_courtyard` through `zone_4d_counterscarp_gallery`).
 */

import type { ZoneSceneParts } from '../types.js';
import { zone_4a_fort_courtyard } from './zone_4a_fort_courtyard.js';
import { zone_4b_powder_magazine } from './zone_4b_powder_magazine.js';
import { zone_4c_barbette_roof } from './zone_4c_barbette_roof.js';
import { zone_4d_counterscarp_gallery } from './zone_4d_counterscarp_gallery.js';

export * from './kit.js';
export {
  zone_4a_fort_courtyard,
  zone_4b_powder_magazine,
  zone_4c_barbette_roof,
  zone_4d_counterscarp_gallery
};

export const LOC4_FORT_POINT_ZONES: readonly ZoneSceneParts[] = [
  zone_4a_fort_courtyard,
  zone_4b_powder_magazine,
  zone_4c_barbette_roof,
  zone_4d_counterscarp_gallery
] as const;
