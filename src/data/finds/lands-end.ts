import type { ZoneId } from "../../contracts/zones.js";
import type { StoryGate } from "../../scenes/types.js";
import atlas from "./lands-end-atlas.json";

export const LANDS_END_ZONES = {
  terrace: "zone_5a1_lands_end_terrace",
  baths: "zone_5a2_sutro_baths_ruins",
  cave: "zone_5a3_basalt_sea_cave",
} as const satisfies Record<string, ZoneId>;

export type LandsEndZoneId = (typeof LANDS_END_ZONES)[keyof typeof LANDS_END_ZONES];
type Vec3 = readonly [number, number, number];

export const LANDS_END_ATLAS = atlas;
export const SLUICE_SOLVED = "solved_puzzle_17_sutro_sluice";
export const BINOCULARS_USED = "used_lands_end_coin_binoculars";
export const CHEST_OPENED = "opened_sea_cave_copper_chest";
export const SLUICE_WHEEL = "item_rusted_sluice_valve_wheel";
export const STEREOSCOPE = "item_ada_copper_stereoscope";
export const TIDE_TABLE = "clue_sutro_1896_tide_table";
export const DIARY = "clue_ada_vance_1907_diary";

const FROM_ARRIVAL: StoryGate = {};
export const CULVERT_WHEEL_GATE = {
  condition: { requiredFlags: [BINOCULARS_USED], forbiddenFlags: [SLUICE_SOLVED] },
  untilAcquired: SLUICE_WHEEL,
} as const satisfies StoryGate;
export const REFITTED_WHEEL_GATE = { condition: { requiredFlags: [SLUICE_SOLVED] } } as const satisfies StoryGate;
export const CHEST_CONTENTS_GATE = { condition: { requiredFlags: [CHEST_OPENED] } } as const satisfies StoryGate;
export const STEREOSCOPE_GATE = { ...CHEST_CONTENTS_GATE, untilAcquired: STEREOSCOPE } as const satisfies StoryGate;

export interface LandsEndDecal {
  readonly id: string;
  readonly zone: LandsEndZoneId;
  readonly tile: keyof typeof atlas.tiles;
  readonly support: string;
  readonly backingMesh?: string;
  readonly reference: string;
  readonly center: Vec3;
  readonly size: readonly [number, number];
  readonly normal: Vec3;
  readonly right: Vec3;
  readonly offset: number;
  readonly gate: StoryGate;
}

const BRASS = "STATIC_coast_mobile_pbr_brass_8f7446";
const TIMBER = "STATIC_coast_mobile_pbr_paintedTimber_4e6a5a";
const { terrace, baths, cave } = LANDS_END_ZONES;

// Centres, dimensions and axes were measured on the shipping GLB. Coordinates are zone-local.
const GLB_BACKINGS: readonly (Omit<LandsEndDecal, "offset" | "gate" | "backingMesh"> & { readonly backingMesh: string })[] = [
  { id: "tide_table_plaque", zone: terrace, tile: "tide_table_plaque", support: "tide_table_plaque", backingMesh: BRASS, reference: "act3_terrace_008", center: [-2.4, 0.68, -7.3199999], size: [0.90, 0.54], normal: [0, 0, 1], right: [1, 0, 0] },
  { id: "cliff_house_1907_photo", zone: terrace, tile: "cliff_house_1907_photo", support: "tide_table_photo_frame", backingMesh: BRASS, reference: "act3_terrace_009", center: [-1.58, 0.68, -7.3199997], size: [0.52, 0.44], normal: [0, 0, 1], right: [1, 0, 0] },
  { id: "timeline_tablet", zone: terrace, tile: "timeline_tablet", support: "timeline_tablet", backingMesh: BRASS, reference: "Lands End survey §2.5", center: [-1.65, 1.0144167, -5.7941167], size: [0.96, 0.66], normal: [0, 0.9805807, 0.1961161], right: [1, 0, 0] },
  { id: "cliff_house_plaque", zone: terrace, tile: "cliff_house_plaque", support: "cliff_house_plaque", backingMesh: BRASS, reference: "bark_act3_sutro_003", center: [6.3700001, 1.45, -2.2], size: [1.40, 0.90], normal: [-1, 0, 0], right: [0, 0, 1] },
  { id: "trail_lectern", zone: terrace, tile: "trail_lectern", support: "trail_lectern", backingMesh: TIMBER, reference: "Lands End survey §6.3", center: [-10.5, 1.435, 6.5], size: [1.04, 0.63], normal: [0, 0.6216579, -0.7832889], right: [-1, 0, 0] },
  { id: "wayfarer_curb_kiosk", zone: terrace, tile: "wayfarer_curb_kiosk", support: "wayfarer_curb_kiosk", backingMesh: BRASS, reference: "bark_act3_sutro_004", center: [5.7, 1.15, 6.553], size: [0.48, 0.70], normal: [0, 0, -1], right: [-1, 0, 0] },
  { id: "coast_signs", zone: terrace, tile: "coast_trail_caution", support: "coast_signs", backingMesh: TIMBER, reference: "Lands End survey §6.3", center: [-55, 1.3, -6.7799997], size: [0.78, 0.48], normal: [0, 0, 1], right: [1, 0, 0] },
  { id: "headland_signs_1", zone: terrace, tile: "coast_trail_caution", support: "headland_signs", backingMesh: TIMBER, reference: "Lands End survey §6.3", center: [25.1300011, 1.325, 12.5], size: [0.88, 0.53], normal: [-1, 0, 0], right: [0, 0, 1] },
  { id: "headland_signs_2", zone: terrace, tile: "sutro_stairs_sign", support: "headland_signs", backingMesh: TIMBER, reference: "Lands End survey §6.3", center: [46.3300018, 3.58, 0.85], size: [0.48, 0.40], normal: [-1, 0, 0], right: [0, 0, 1] },
  { id: "sign_l2", zone: baths, tile: "sutro_stairs_sign", support: "sign_l2", backingMesh: TIMBER, reference: "Lands End survey §6.3", center: [13.7899999, 8.3600001, 26.34], size: [0.96, 0.36], normal: [-0.5263546, 0.8502651, 0], right: [0, 0, 1] },
  { id: "headland_bay_plaque", zone: terrace, tile: "headland_bay_plaque", support: "headland_bay_plaque", backingMesh: BRASS, reference: "Lands End survey §6.3", center: [54, 3.16, -27.3699989], size: [1.06, 0.48], normal: [0, 0, 1], right: [1, 0, 0] },
  { id: "tide_gauge_staff", zone: baths, tile: "tide_gauge_staff", support: "tide_gauge", backingMesh: BRASS, reference: "bark_act3_sutro_007", center: [-0.2, 0.35, -5.7999992], size: [0.22, 2.20], normal: [0, 0, 1], right: [1, 0, 0] },
  { id: "portal_keystone_marks", zone: baths, tile: "portal_keystone_marks", support: "portal_tunnel", backingMesh: "STATIC_tunnel_mobile_pbr_concrete_a19c8f", reference: "act3_sluice_006", center: [1.8, 2.79, -8.6199989], size: [0.56, 0.32], normal: [0, 0, 1], right: [1, 0, 0] },
  { id: "survey_benchmark", zone: cave, tile: "survey_benchmark_basalt", support: "survey_benchmark", backingMesh: "STATIC_cave_mobile_pbr_rock_4a4e4c", reference: "bark_act3_sutro_010", center: [2.8200008, 1.32, -2.6], size: [0.84, 0.34], normal: [-1, 0, 0], right: [0, 0, 1] },
];

export const LANDS_END_GLB_DECALS = GLB_BACKINGS.map(decal => ({
  ...decal,
  offset: 0.004,
  gate: decal.id === "portal_keystone_marks" ? REFITTED_WHEEL_GATE : FROM_ARRIVAL,
}));

export const CHEST_ORIGIN: Vec3 = [0, 0, -6.2];
export const CHEST_HINGE: Vec3 = [0, 1.29, -0.26];
export const DIARY_PAGE_TOP = 1.229;
export const DIARY_Z = -6.22;
export const DIARY_DECAL: LandsEndDecal = {
  id: "diary_open_spread", zone: cave, tile: "diary_open_spread", support: "open-diary-paper",
  reference: "act3_seacave_006", center: [-0.18, DIARY_PAGE_TOP, DIARY_Z], size: [0.212, 0.148],
  normal: [0, 1, 0], right: [1, 0, 0], offset: 0.001, gate: CHEST_CONTENTS_GATE,
};

export const LANDS_END_DECALS = [...LANDS_END_GLB_DECALS, DIARY_DECAL];

export const LANDS_END_FINDS = [
  { zone: terrace, hotspotId: "hotspot_5a1_tide_table_plaque", support: "tide_table_plaque", reference: "act3_terrace_008", gate: FROM_ARRIVAL },
  { zone: terrace, hotspotId: "hotspot_5a1_sutro_monument_tablet", support: "timeline_tablet", reference: "Lands End survey §2.5", gate: FROM_ARRIVAL },
  { zone: terrace, hotspotId: "hotspot_cliff_house_timeline_plaque", support: "cliff_house_plaque", reference: "bark_act3_sutro_003", gate: FROM_ARRIVAL },
  { zone: terrace, hotspotId: "hotspot_5a1_rusted_valve_wheel", support: "needle_litter", reference: "act3_terrace_006", gate: CULVERT_WHEEL_GATE },
  { zone: baths, support: "sluice_gate_4", reference: "act3_sluice_005", gate: REFITTED_WHEEL_GATE },
  { zone: baths, hotspotId: "hotspot_sutro_drained_arch_marks", support: "portal_tunnel", reference: "act3_sluice_006", gate: REFITTED_WHEEL_GATE },
  { zone: cave, support: "chest_ledge", reference: "act3_seacave_001", gate: FROM_ARRIVAL },
  { zone: cave, hotspotId: "hotspot_seacave_1896_benchmark", support: "survey_benchmark", reference: "bark_act3_sutro_010", gate: FROM_ARRIVAL },
  { zone: cave, hotspotId: "hotspot_5a3_ada_1907_diary", support: "cedar-wool-bed", reference: "act3_seacave_006", gate: CHEST_CONTENTS_GATE },
  { zone: cave, hotspotId: "hotspot_5a3_copper_stereoscope", support: "cedar-wool-bed", reference: "act3_seacave_006", gate: STEREOSCOPE_GATE },
] as const;
