import type { ZoneSceneParts } from '../types.js';
import { zone3aCableTurnaroundModule } from './Zone3aCableTurnaround.js';
import { zone3bPier43BoardwalkModule } from './Zone3bPier43Boardwalk.js';
import { zone3cPennyArcadeModule } from './Zone3cPennyArcade.js';
import { zone3dChandleryOfficeModule } from './Zone3dChandleryOffice.js';
import { zone3eCableSheaveVaultModule } from './Zone3eCableSheaveVault.js';

export * from './kit.js';
export {
  zone3aCableTurnaroundModule,
  zone3bPier43BoardwalkModule,
  zone3cPennyArcadeModule,
  zone3dChandleryOfficeModule,
  zone3eCableSheaveVaultModule,
};

export const zone_3a_cable_turnaround = zone3aCableTurnaroundModule;
export const zone_3b_pier43_boardwalk = zone3bPier43BoardwalkModule;
export const zone_3c_penny_arcade = zone3cPennyArcadeModule;
export const zone_3d_chandlery_office = zone3dChandleryOfficeModule;
export const zone_3e_cable_sheave_vault = zone3eCableSheaveVaultModule;

export type Loc3WharfZoneId =
  | 'zone_3a_cable_turnaround'
  | 'zone_3b_pier43_boardwalk'
  | 'zone_3c_penny_arcade'
  | 'zone_3d_chandlery_office'
  | 'zone_3e_cable_sheave_vault';

export const LOC3_WHARF_SCENE_MODULES: Record<Loc3WharfZoneId, ZoneSceneParts> = {
  zone_3a_cable_turnaround: zone3aCableTurnaroundModule,
  zone_3b_pier43_boardwalk: zone3bPier43BoardwalkModule,
  zone_3c_penny_arcade: zone3cPennyArcadeModule,
  zone_3d_chandlery_office: zone3dChandleryOfficeModule,
  zone_3e_cable_sheave_vault: zone3eCableSheaveVaultModule,
};

export const LOC3_WHARF_SCENES: readonly ZoneSceneParts[] = [
  zone3aCableTurnaroundModule,
  zone3bPier43BoardwalkModule,
  zone3cPennyArcadeModule,
  zone3dChandleryOfficeModule,
  zone3eCableSheaveVaultModule,
];
