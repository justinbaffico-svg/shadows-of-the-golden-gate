import { z } from "zod";

/**
 * Canonical 3D Zone, Landmark, Transit, Era, and Acoustic Space Contracts
 * (`docs/02-locations-and-world-map.md`).
 *
 * Note on Zone Count:
 * `docs/02-locations-and-world-map.md` Section 2 explicitly enumerates 29 numbered
 * room codes (`1. Zone 1A` through `29. Zone 7C` — 26 present-day zones across 7 SF
 * landmarks + 3 playable September 6, 1907 Cliff House throwback zones, including
 * 7 `[HIDDEN PASSAGEWAY]` entries; the prose header says "28" because `29. Zone 7C`
 * was split out beneath `28. Zone 7B`'s floor hatch). All 29 canonical rooms from
 * `docs/02` are preserved 1:1 here so no room or puzzle location is omitted.
 */

export const ERA_IDS = ["2026", "1907"] as const;
export type EraId = (typeof ERA_IDS)[number];
export const EraIdSchema = z.enum(ERA_IDS);

export const TIME_OF_DAY_IDS = ["day", "night", "storm_1907"] as const;
export type TimeOfDay = (typeof TIME_OF_DAY_IDS)[number];
export const TimeOfDaySchema = z.enum(TIME_OF_DAY_IDS);

export const LANDMARK_IDS = [
  "loc_1_victorian",
  "loc_2_presidio",
  "loc_3_wharf",
  "loc_4_fort_point",
  "loc_5a_cliff_ruins",
  "loc_5b_1907_cliff_house",
  "loc_6_palace_fine_arts",
  "loc_7_alcatraz",
] as const;

export type LandmarkId = (typeof LANDMARK_IDS)[number];
export const LandmarkIdSchema = z.enum(LANDMARK_IDS);

export const TRANSIT_MODES = [
  "walk",
  "powell_hyde_cable_car",
  "wayfarer_autonomous_ev",
  "hatch_climb",
  "coastal_trail",
  "stereoscope_1907_flashback",
  "midnight_harbor_launch",
] as const;

export type TransitMode = (typeof TRANSIT_MODES)[number];
export const TransitModeSchema = z.enum(TRANSIT_MODES);

export const ROOM_IMPULSE_REVERB_IDS = [
  "victorian_wood_parlor",
  "victorian_turret_glass",
  "victorian_brick_cellar",
  "narrow_wainscot_passage",
  "presidio_archive_hall",
  "coastal_open_air_fog",
  "concrete_bunker_echo",
  "wharf_pier_boardwalk",
  "penny_arcade_wooden_hall",
  "underground_cable_vault",
  "fort_point_brick_casemate",
  "basalt_sea_cave_surf",
  "cliff_house_1907_parlor",
  "turret_camera_obscura_1907",
  "rotunda_whispering_dome",
  "alcatraz_steel_cellhouse",
  "citadel_flooded_masonry",
  "phone_speaker_filter",
] as const;

export type RoomImpulseReverbId = (typeof ROOM_IMPULSE_REVERB_IDS)[number];
export const RoomImpulseReverbIdSchema = z.enum(ROOM_IMPULSE_REVERB_IDS);

export const ZONE_IDS = [
  // Location 1: Hawthorne House — 1886 "Painted Lady" Victorian (Alamo Square)
  "zone_1a_parlor",
  "zone_1b_turret_library",
  "zone_1c_guest_bedroom",
  "zone_1d_cellar_workshop",
  "zone_1e_hidden_staircase",
  // Location 2: The Presidio — Military Archives & Coastal Battery
  "zone_2a_military_archive",
  "zone_2b_battery_overlook",
  "zone_2c_plotting_bunker",
  // Location 3: Fisherman's Wharf & Cable Car Turnaround
  "zone_3a_cable_turnaround",
  "zone_3b_pier43_boardwalk",
  "zone_3c_penny_arcade",
  "zone_3d_chandlery_office",
  "zone_3e_cable_sheave_vault",
  // Location 4: Fort Point — Beneath the Golden Gate Bridge
  "zone_4a_fort_courtyard",
  "zone_4b_powder_magazine",
  "zone_4c_barbette_roof",
  "zone_4d_counterscarp_gallery",
  // Location 5A: The Cliff House & Sutro Baths Ruins (Present Day)
  "zone_5a1_lands_end_terrace",
  "zone_5a2_sutro_baths_ruins",
  "zone_5a3_basalt_sea_cave",
  // Location 5B: THROWBACK CHAPTER — The 1907 Victorian Gingerbread Cliff House
  "zone_5b1_1907_ocean_parlor",
  "zone_5b2_1907_camera_obscura",
  "zone_5b3_1907_edison_dynamo",
  // Location 6: Palace of Fine Arts (Marina District — Pythia AI Night Keynote)
  "zone_6a_lagoon_pavilion",
  "zone_6b_whispering_rotunda",
  "zone_6c_sub_plinth_chamber",
  // Location 7: Alcatraz Island — The Rock & The Buried 1859 Brick Citadel
  "zone_7a_alcatraz_powerhouse",
  "zone_7b_cellhouse_broadway",
  "zone_7c_brick_citadel_vault",
] as const;

export type ZoneId = (typeof ZONE_IDS)[number];
export const ZoneIdSchema = z.enum(ZONE_IDS);

export const ZONE_CODES = [
  "1A",
  "1B",
  "1C",
  "1D",
  "1E",
  "2A",
  "2B",
  "2C",
  "3A",
  "3B",
  "3C",
  "3D",
  "3E",
  "4A",
  "4B",
  "4C",
  "4D",
  "5A-1",
  "5A-2",
  "5A-3",
  "5B-1",
  "5B-2",
  "5B-3",
  "6A",
  "6B",
  "6C",
  "7A",
  "7B",
  "7C",
] as const;

export type ZoneCode = (typeof ZONE_CODES)[number];
export const ZoneCodeSchema = z.enum(ZONE_CODES);

export const TransitLinkSchema = z.object({
  targetZoneId: ZoneIdSchema,
  mode: TransitModeSchema,
  requiresTransitPass: z.boolean(),
});

export type TransitLink = z.infer<typeof TransitLinkSchema>;

export const ZoneDefinitionSchema = z.object({
  zoneId: ZoneIdSchema,
  catalogIndex: z.number().int().min(1).max(29),
  zoneCode: ZoneCodeSchema,
  landmarkId: LandmarkIdSchema,
  displayTitle: z.string().min(1),
  atmosphereSummary: z.string().min(1),
  era: EraIdSchema,
  isHiddenPassageway: z.boolean(),
  isOutdoor: z.boolean(),
  supportedTimesOfDay: z.array(TimeOfDaySchema).min(1),
  curatedCameraNodeRange: z.tuple([z.number().int().min(4), z.number().int().max(12)]),
  adjacentWalkableZones: z.array(ZoneIdSchema),
  transitLinks: z.array(TransitLinkSchema),
  defaultReverbImpulse: RoomImpulseReverbIdSchema,
});

export type ZoneDefinition = z.infer<typeof ZoneDefinitionSchema>;

export const CANONICAL_ZONES: Readonly<Record<ZoneId, ZoneDefinition>> = {
  zone_1a_parlor: {
    zoneId: "zone_1a_parlor",
    catalogIndex: 1,
    zoneCode: "1A",
    landmarkId: "loc_1_victorian",
    displayTitle: "{{hostClient.lastName}} House — Eastlake Parlor & Entry Hall",
    atmosphereSummary:
      "Ornate redwood wainscoting, stained-glass bay windows, smashed Civil War display case, restoration workbench, and drafty pocket door.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 9],
    adjacentWalkableZones: [
      "zone_1b_turret_library",
      "zone_1c_guest_bedroom",
      "zone_1d_cellar_workshop",
      "zone_1e_hidden_staircase",
    ],
    transitLinks: [
      { targetZoneId: "zone_2a_military_archive", mode: "wayfarer_autonomous_ev", requiresTransitPass: true },
      { targetZoneId: "zone_3a_cable_turnaround", mode: "powell_hyde_cable_car", requiresTransitPass: true },
      { targetZoneId: "zone_5a1_lands_end_terrace", mode: "wayfarer_autonomous_ev", requiresTransitPass: true },
      { targetZoneId: "zone_6a_lagoon_pavilion", mode: "wayfarer_autonomous_ev", requiresTransitPass: true },
    ],
    defaultReverbImpulse: "victorian_wood_parlor",
  },
  zone_1b_turret_library: {
    zoneId: "zone_1b_turret_library",
    catalogIndex: 2,
    zoneCode: "1B",
    landmarkId: "loc_1_victorian",
    displayTitle: "{{hostClient.lastName}} House — Turret Library & Bay Observatory",
    atmosphereSummary:
      "Octagonal bay window overlooking foggy San Francisco, vintage desk lamp, locked rolltop desk, and family portrait gallery.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 7],
    adjacentWalkableZones: ["zone_1a_parlor", "zone_1c_guest_bedroom"],
    transitLinks: [],
    defaultReverbImpulse: "victorian_turret_glass",
  },
  zone_1c_guest_bedroom: {
    zoneId: "zone_1c_guest_bedroom",
    catalogIndex: 3,
    zoneCode: "1C",
    landmarkId: "loc_1_victorian",
    displayTitle: "{{hostClient.lastName}} House — Sleuth's Guest Bedroom",
    atmosphereSummary:
      "Four-poster Victorian bed, antique brass Day/Night alarm clock, Detective Trunk, forensics workbench, and side-alley window.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 6],
    adjacentWalkableZones: ["zone_1a_parlor", "zone_1b_turret_library"],
    transitLinks: [],
    defaultReverbImpulse: "victorian_wood_parlor",
  },
  zone_1d_cellar_workshop: {
    zoneId: "zone_1d_cellar_workshop",
    catalogIndex: 4,
    zoneCode: "1D",
    landmarkId: "loc_1_victorian",
    displayTitle: "{{hostClient.lastName}} House — Cellar Workshop & Knob-and-Tube Fuse Room",
    atmosphereSummary:
      "Brick seismic foundation, porcelain knife-switch fuse panel, stained-glass sorting table, and dumbwaiter pulley housing.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 8],
    adjacentWalkableZones: ["zone_1a_parlor", "zone_1e_hidden_staircase"],
    transitLinks: [],
    defaultReverbImpulse: "victorian_brick_cellar",
  },
  zone_1e_hidden_staircase: {
    zoneId: "zone_1e_hidden_staircase",
    catalogIndex: 5,
    zoneCode: "1E",
    landmarkId: "loc_1_victorian",
    displayTitle: "The 1886 Servant & Smuggler Staircase",
    atmosphereSummary:
      "Tight spiral passage behind parlor wainscoting linking the cellar, {{hostClient.firstName}}'s secret study niche, and locked blueprint closet.",
    era: "2026",
    isHiddenPassageway: true,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 7],
    adjacentWalkableZones: ["zone_1a_parlor", "zone_1d_cellar_workshop"],
    transitLinks: [],
    defaultReverbImpulse: "narrow_wainscot_passage",
  },
  zone_2a_military_archive: {
    zoneId: "zone_2a_military_archive",
    catalogIndex: 6,
    zoneCode: "2A",
    landmarkId: "loc_2_presidio",
    displayTitle: "The Presidio — Golden Gate Military Archive & Reading Room",
    atmosphereSummary:
      "Red-brick 1860s barracks reading room, curator desk, Signal Corps telegraph exhibit, locked ordnance drawers, and 1864 harbor relief table.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 8],
    adjacentWalkableZones: ["zone_2b_battery_overlook"],
    transitLinks: [
      { targetZoneId: "zone_1a_parlor", mode: "wayfarer_autonomous_ev", requiresTransitPass: true },
      { targetZoneId: "zone_4a_fort_courtyard", mode: "coastal_trail", requiresTransitPass: false },
      { targetZoneId: "zone_6a_lagoon_pavilion", mode: "wayfarer_autonomous_ev", requiresTransitPass: true },
    ],
    defaultReverbImpulse: "presidio_archive_hall",
  },
  zone_2b_battery_overlook: {
    zoneId: "zone_2b_battery_overlook",
    catalogIndex: 7,
    zoneCode: "2B",
    landmarkId: "loc_2_presidio",
    displayTitle: "The Presidio — Concrete Coastal Battery Overlook",
    atmosphereSummary:
      "Windswept eucalyptus-lined gun pit overlooking the Golden Gate narrows, disappearing-carriage bolts, and encrypted US Army azimuth plaque.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 7],
    adjacentWalkableZones: ["zone_2a_military_archive", "zone_2c_plotting_bunker"],
    transitLinks: [
      { targetZoneId: "zone_4a_fort_courtyard", mode: "coastal_trail", requiresTransitPass: false },
    ],
    defaultReverbImpulse: "coastal_open_air_fog",
  },
  zone_2c_plotting_bunker: {
    zoneId: "zone_2c_plotting_bunker",
    catalogIndex: 8,
    zoneCode: "2C",
    landmarkId: "loc_2_presidio",
    displayTitle: "Signal Corps Plotting Bunker",
    atmosphereSummary:
      "Hidden steel blast-door chamber behind a sliding battery map rack housing vintage coastal artillery relays and stolen archive crates.",
    era: "2026",
    isHiddenPassageway: true,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 8],
    adjacentWalkableZones: ["zone_2b_battery_overlook"],
    transitLinks: [],
    defaultReverbImpulse: "concrete_bunker_echo",
  },
  zone_3a_cable_turnaround: {
    zoneId: "zone_3a_cable_turnaround",
    catalogIndex: 9,
    zoneCode: "3A",
    landmarkId: "loc_3_wharf",
    displayTitle: "Fisherman's Wharf — Wooden Cable Car Turnaround & Gripman Kiosk",
    atmosphereSummary:
      "Iconic wooden Powell-Hyde turntable above Aquatic Park, mechanic's tool bench, grip-lever trainer rig, and locked iron manhole hatch.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 8],
    adjacentWalkableZones: ["zone_3b_pier43_boardwalk", "zone_3e_cable_sheave_vault"],
    transitLinks: [
      { targetZoneId: "zone_1a_parlor", mode: "powell_hyde_cable_car", requiresTransitPass: true },
    ],
    defaultReverbImpulse: "wharf_pier_boardwalk",
  },
  zone_3b_pier43_boardwalk: {
    zoneId: "zone_3b_pier43_boardwalk",
    catalogIndex: 10,
    zoneCode: "3B",
    landmarkId: "loc_3_wharf",
    displayTitle: "Pier 43 Boardwalk, Chowder & Startup Cold-Brew Stand",
    atmosphereSummary:
      "Steaming sourdough chowder & oat-matcha counter, harbor telescope, souvenir snack rack, fog-bell post, and charter boat booth.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 9],
    adjacentWalkableZones: [
      "zone_3a_cable_turnaround",
      "zone_3c_penny_arcade",
      "zone_3d_chandlery_office",
    ],
    transitLinks: [
      { targetZoneId: "zone_7a_alcatraz_powerhouse", mode: "midnight_harbor_launch", requiresTransitPass: false },
    ],
    defaultReverbImpulse: "wharf_pier_boardwalk",
  },
  zone_3c_penny_arcade: {
    zoneId: "zone_3c_penny_arcade",
    catalogIndex: 11,
    zoneCode: "3C",
    landmarkId: "loc_3_wharf",
    displayTitle: "Wharf Penny Arcade — Historic Cliff House Automaton Hall",
    atmosphereSummary:
      "Clanking 1900s coin-operated Cliff House carnival machines retrofitted behind bevelled glass with hidden edge-AI cameras and neural speakers.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 8],
    adjacentWalkableZones: ["zone_3b_pier43_boardwalk"],
    transitLinks: [],
    defaultReverbImpulse: "penny_arcade_wooden_hall",
  },
  zone_3d_chandlery_office: {
    zoneId: "zone_3d_chandlery_office",
    catalogIndex: 12,
    zoneCode: "3D",
    landmarkId: "loc_3_wharf",
    displayTitle: "{{suspects.suspect_wharf.lastName}} Maritime Chandlery Office",
    atmosphereSummary:
      "Brass ship telegraphs, backlit SF Bay AIS chart table, VHF marine radio, coiled anchor rope trapdoor, and clipper-ship wall safe.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 7],
    adjacentWalkableZones: ["zone_3b_pier43_boardwalk", "zone_3e_cable_sheave_vault"],
    transitLinks: [],
    defaultReverbImpulse: "victorian_wood_parlor",
  },
  zone_3e_cable_sheave_vault: {
    zoneId: "zone_3e_cable_sheave_vault",
    catalogIndex: 13,
    zoneCode: "3E",
    landmarkId: "loc_3_wharf",
    displayTitle: "Underground Cable Sheave Vault & Gold Rush Tidal Slip",
    atmosphereSummary:
      "Spinning 12-foot underground haulage sheaves, 600V DC busbars, Shanghaiing trapdoor ladder, and secret rowboat mooring beneath Pier 43 pilings.",
    era: "2026",
    isHiddenPassageway: true,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 8],
    adjacentWalkableZones: ["zone_3a_cable_turnaround", "zone_3d_chandlery_office"],
    transitLinks: [
      { targetZoneId: "zone_3a_cable_turnaround", mode: "hatch_climb", requiresTransitPass: false },
      { targetZoneId: "zone_7a_alcatraz_powerhouse", mode: "midnight_harbor_launch", requiresTransitPass: false },
    ],
    defaultReverbImpulse: "underground_cable_vault",
  },
  zone_4a_fort_courtyard: {
    zoneId: "zone_4a_fort_courtyard",
    catalogIndex: 14,
    zoneCode: "4A",
    landmarkId: "loc_4_fort_point",
    displayTitle: "Fort Point — Courtyard & Sally Port",
    atmosphereSummary:
      "Massive iron-studded oak sally port beneath the Golden Gate Bridge, stacked cannonballs, mason's marks, and spiral granite stairwells.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 9],
    adjacentWalkableZones: [
      "zone_4b_powder_magazine",
      "zone_4c_barbette_roof",
      "zone_4d_counterscarp_gallery",
    ],
    transitLinks: [
      { targetZoneId: "zone_2a_military_archive", mode: "coastal_trail", requiresTransitPass: false },
    ],
    defaultReverbImpulse: "fort_point_brick_casemate",
  },
  zone_4b_powder_magazine: {
    zoneId: "zone_4b_powder_magazine",
    catalogIndex: 15,
    zoneCode: "4B",
    landmarkId: "loc_4_fort_point",
    displayTitle: "Fort Point — Casemate Tier II & Powder Magazine",
    atmosphereSummary:
      "Vaulted Civil War brick arches, damp saltpetre masonry, ordnance cartridge benches, and heavy iron-grated munition chamber.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 8],
    adjacentWalkableZones: ["zone_4a_fort_courtyard", "zone_4c_barbette_roof"],
    transitLinks: [],
    defaultReverbImpulse: "fort_point_brick_casemate",
  },
  zone_4c_barbette_roof: {
    zoneId: "zone_4c_barbette_roof",
    catalogIndex: 16,
    zoneCode: "4C",
    landmarkId: "loc_4_fort_point",
    displayTitle: "Fort Point — Barbette Roof Tier & Columbiad Cannon Mount",
    atmosphereSummary:
      "Directly beneath the vibrating Golden Gate Bridge steel belly; 10-inch Civil War Columbiad cannon on iron traverse rails with foghorn acoustics.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 8],
    adjacentWalkableZones: ["zone_4a_fort_courtyard", "zone_4b_powder_magazine"],
    transitLinks: [],
    defaultReverbImpulse: "coastal_open_air_fog",
  },
  zone_4d_counterscarp_gallery: {
    zoneId: "zone_4d_counterscarp_gallery",
    catalogIndex: 17,
    zoneCode: "4D",
    landmarkId: "loc_4_fort_point",
    displayTitle: "Sea-Wall Counterscarp Gallery",
    atmosphereSummary:
      "Narrow 1858 brick drainage and harbor-mining gallery concealed behind a movable granite ashlar block.",
    era: "2026",
    isHiddenPassageway: true,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 6],
    adjacentWalkableZones: ["zone_4a_fort_courtyard"],
    transitLinks: [],
    defaultReverbImpulse: "fort_point_brick_casemate",
  },
  zone_5a1_lands_end_terrace: {
    zoneId: "zone_5a1_lands_end_terrace",
    catalogIndex: 18,
    zoneCode: "5A-1",
    landmarkId: "loc_5a_cliff_ruins",
    displayTitle: "Lands End Observation Terrace & Cliffside Facade",
    atmosphereSummary:
      "Crashing Seal Rocks surf, historic Cliff House timeline plaques, coin binocular post, and stone steps descending to the tidal ruins.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 7],
    adjacentWalkableZones: ["zone_5a2_sutro_baths_ruins"],
    transitLinks: [
      { targetZoneId: "zone_1a_parlor", mode: "wayfarer_autonomous_ev", requiresTransitPass: true },
    ],
    defaultReverbImpulse: "coastal_open_air_fog",
  },
  zone_5a2_sutro_baths_ruins: {
    zoneId: "zone_5a2_sutro_baths_ruins",
    catalogIndex: 19,
    zoneCode: "5A-2",
    landmarkId: "loc_5a_cliff_ruins",
    displayTitle: "Sutro Baths Ruins & Tidal Sluice Pools",
    atmosphereSummary:
      "Moss-covered concrete seawalls open to Pacific swells feeding geometric tidal basins controlled by rusted iron sluice gates.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 8],
    adjacentWalkableZones: ["zone_5a1_lands_end_terrace", "zone_5a3_basalt_sea_cave"],
    transitLinks: [],
    defaultReverbImpulse: "coastal_open_air_fog",
  },
  zone_5a3_basalt_sea_cave: {
    zoneId: "zone_5a3_basalt_sea_cave",
    catalogIndex: 20,
    zoneCode: "5A-3",
    landmarkId: "loc_5a_cliff_ruins",
    displayTitle: "Point Lobos Basalt Sea-Cave",
    atmosphereSummary:
      "Wave-carved 1896 headland tunnel housing Victorian tidal survey marks and {{throwbackProtagonist.fullName}}'s sealed copper stereoscope chest.",
    era: "2026",
    isHiddenPassageway: true,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 6],
    adjacentWalkableZones: ["zone_5a2_sutro_baths_ruins"],
    transitLinks: [
      { targetZoneId: "zone_5b1_1907_ocean_parlor", mode: "stereoscope_1907_flashback", requiresTransitPass: false },
    ],
    defaultReverbImpulse: "basalt_sea_cave_surf",
  },
  zone_5b1_1907_ocean_parlor: {
    zoneId: "zone_5b1_1907_ocean_parlor",
    catalogIndex: 21,
    zoneCode: "5B-1",
    landmarkId: "loc_5b_1907_cliff_house",
    displayTitle: "1907 Victorian Cliff House — Grand Ocean Parlor & Arcade Promenade",
    atmosphereSummary:
      "Sepia-amber gasoliers and crackling Edison arc lamps over renovation scaffolding, brass registers, and the original 1907 Golden Gate Oracle automaton.",
    era: "1907",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["storm_1907"],
    curatedCameraNodeRange: [6, 9],
    adjacentWalkableZones: ["zone_5b2_1907_camera_obscura", "zone_5b3_1907_edison_dynamo"],
    transitLinks: [
      { targetZoneId: "zone_5a3_basalt_sea_cave", mode: "stereoscope_1907_flashback", requiresTransitPass: false },
    ],
    defaultReverbImpulse: "cliff_house_1907_parlor",
  },
  zone_5b2_1907_camera_obscura: {
    zoneId: "zone_5b2_1907_camera_obscura",
    catalogIndex: 22,
    zoneCode: "5B-2",
    landmarkId: "loc_5b_1907_cliff_house",
    displayTitle: "1907 Victorian Cliff House — Eighth-Story Turret Camera Obscura",
    atmosphereSummary:
      "Darkened circular turret optical chamber projecting live storm-tossed Seal Rocks and offshore cutter flashes onto a concave white table.",
    era: "1907",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["storm_1907"],
    curatedCameraNodeRange: [5, 7],
    adjacentWalkableZones: ["zone_5b1_1907_ocean_parlor"],
    transitLinks: [],
    defaultReverbImpulse: "turret_camera_obscura_1907",
  },
  zone_5b3_1907_edison_dynamo: {
    zoneId: "zone_5b3_1907_edison_dynamo",
    catalogIndex: 23,
    zoneCode: "5B-3",
    landmarkId: "loc_5b_1907_cliff_house",
    displayTitle: "1907 Victorian Cliff House — Cliffside Edison Dynamo & Pneumatics Room",
    atmosphereSummary:
      "Marble switchboards, copper knife switches, spinning bipolar DC brass flywheels, pneumatic tubes, and emergency stair to the Sutro sea-cave.",
    era: "1907",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["storm_1907"],
    curatedCameraNodeRange: [5, 8],
    adjacentWalkableZones: ["zone_5b1_1907_ocean_parlor"],
    transitLinks: [],
    defaultReverbImpulse: "victorian_brick_cellar",
  },
  zone_6a_lagoon_pavilion: {
    zoneId: "zone_6a_lagoon_pavilion",
    catalogIndex: 24,
    zoneCode: "6A",
    landmarkId: "loc_6_palace_fine_arts",
    displayTitle: "Palace of Fine Arts — Lagoon Walkway & {{suspects.suspect_palace.companyName}} Pavilion",
    atmosphereSummary:
      "Golden 1915 floodlights meeting cyan LiDAR beams across the mirror lagoon, holographic SF displays, RGB searchlight rig, and backstage compute terminal.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 9],
    adjacentWalkableZones: ["zone_6b_whispering_rotunda"],
    transitLinks: [
      { targetZoneId: "zone_1a_parlor", mode: "wayfarer_autonomous_ev", requiresTransitPass: true },
      { targetZoneId: "zone_2a_military_archive", mode: "wayfarer_autonomous_ev", requiresTransitPass: true },
    ],
    defaultReverbImpulse: "coastal_open_air_fog",
  },
  zone_6b_whispering_rotunda: {
    zoneId: "zone_6b_whispering_rotunda",
    catalogIndex: 25,
    zoneCode: "6B",
    landmarkId: "loc_6_palace_fine_arts",
    displayTitle: "Palace of Fine Arts — The Great Whispering Rotunda",
    atmosphereSummary:
      "Soaring octagonal Greco-Roman dome and weeping-maiden colonnade plinths acting as parabolic diagonal acoustic mirrors.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: true,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [6, 8],
    adjacentWalkableZones: ["zone_6a_lagoon_pavilion", "zone_6c_sub_plinth_chamber"],
    transitLinks: [],
    defaultReverbImpulse: "rotunda_whispering_dome",
  },
  zone_6c_sub_plinth_chamber: {
    zoneId: "zone_6c_sub_plinth_chamber",
    catalogIndex: 26,
    zoneCode: "6C",
    landmarkId: "loc_6_palace_fine_arts",
    displayTitle: "1915 Exposition Sub-Plinth Chamber",
    atmosphereSummary:
      "Forgotten 1915 Panama-Pacific World's Fair illumination transformer and time-capsule chamber wired by {{throwbackProtagonist.fullName}} beneath an urn pedestal.",
    era: "2026",
    isHiddenPassageway: true,
    isOutdoor: false,
    supportedTimesOfDay: ["day", "night"],
    curatedCameraNodeRange: [5, 6],
    adjacentWalkableZones: ["zone_6b_whispering_rotunda"],
    transitLinks: [],
    defaultReverbImpulse: "concrete_bunker_echo",
  },
  zone_7a_alcatraz_powerhouse: {
    zoneId: "zone_7a_alcatraz_powerhouse",
    catalogIndex: 27,
    zoneCode: "7A",
    landmarkId: "loc_7_alcatraz",
    displayTitle: "Alcatraz Island — Boat Dock & Coastal Powerhouse",
    atmosphereSummary:
      "Midnight bay fog swept by beacon light, rusting brick powerhouse, three-phase switchgear, steam gauges, and cliffside guard walk.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["night"],
    // Dock and powerhouse (7) plus the island road's four landings and the cellhouse forecourt (5).
    curatedCameraNodeRange: [6, 12],
    adjacentWalkableZones: ["zone_7b_cellhouse_broadway"],
    transitLinks: [],
    defaultReverbImpulse: "underground_cable_vault",
  },
  zone_7b_cellhouse_broadway: {
    zoneId: "zone_7b_cellhouse_broadway",
    catalogIndex: 28,
    zoneCode: "7B",
    landmarkId: "loc_7_alcatraz",
    displayTitle: "Alcatraz Main Cellhouse ('Broadway') & Citadel Floor Hatch",
    atmosphereSummary:
      "Deserted three-tier concrete penitentiary aisle with the historic iron floor grating in central Broadway descending into the 1859 brick fortress.",
    era: "2026",
    isHiddenPassageway: true,
    isOutdoor: false,
    supportedTimesOfDay: ["night"],
    curatedCameraNodeRange: [6, 9],
    adjacentWalkableZones: ["zone_7a_alcatraz_powerhouse", "zone_7c_brick_citadel_vault"],
    transitLinks: [],
    defaultReverbImpulse: "alcatraz_steel_cellhouse",
  },
  zone_7c_brick_citadel_vault: {
    zoneId: "zone_7c_brick_citadel_vault",
    catalogIndex: 29,
    zoneCode: "7C",
    landmarkId: "loc_7_alcatraz",
    displayTitle: "The 1859 Civil War Brick Citadel & Triad Treasury Vault",
    atmosphereSummary:
      "Subterranean brick casemate arches, dry moat, iron gunports, creeping tidal cistern, and Col. Silas {{hostClient.lastName}}'s 1864 Columbiad Treasury Door.",
    era: "2026",
    isHiddenPassageway: false,
    isOutdoor: false,
    supportedTimesOfDay: ["night"],
    curatedCameraNodeRange: [6, 9],
    adjacentWalkableZones: ["zone_7b_cellhouse_broadway"],
    transitLinks: [],
    defaultReverbImpulse: "citadel_flooded_masonry",
  },
};
