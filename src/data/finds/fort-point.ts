import type { ClueId } from "../../contracts/clues.js";
import type { DialogueCondition } from "../../contracts/dialogue.js";
import type { ItemId } from "../../contracts/items.js";
import type { ZoneId } from "../../contracts/zones.js";
import type { StoryGate } from "../../scenes/types.js";

/**
 * Fort Point finds manifest and story timing (level_4_fort_point, zones 4a to 4d), to the
 * Round 4 standard in docs/specs/hawthorne-finds-manifest.md. The audit behind every entry is
 * docs/specs/fort-point-finds-manifest.md; tests/find-standard-fort-point.test.ts checks it.
 *
 *  - `FORT_STORY_NODES`: the glb's story-state nodes (built by tools/blender/levels/fort_point_clues.py),
 *    registered as `storyNodes` for the level. `LevelGeometry` hides a node while its gate is shut.
 *  - `FORT_FINDS`: every clue, item and close-up exhibit: what it is in the world, what it rests on,
 *    the line that names it, its story gate and the hotspots that sit on it.
 *  - `FORT_DECALS`: the painted cards of the historic decal atlas (fort-decals.webp), each seated on
 *    a ray-measured flat face. Laptop and Ultra only (`FortFinds.tsx`).
 * All positions are zone-local metres (the frame of the zone's hotspots and props).
 */

export type FortZone = "4a" | "4b" | "4c" | "4d";
export type Vec3 = readonly [number, number, number];

export const FORT_ZONES: Readonly<Record<FortZone, ZoneId>> = {
  "4a": "zone_4a_fort_courtyard",
  "4b": "zone_4b_powder_magazine",
  "4c": "zone_4c_barbette_roof",
  "4d": "zone_4d_counterscarp_gallery",
};

// ------------------------------------------------------------------ story beats (story-dag.json)
export const OVERLOOK_NODE = "act2_inspect_presidio_battery_overlook";
export const SHEAVE_NODE = "act2_puzzle_02_substation_sheave";
/** Tier II rack quoins; the beat lives in the powder magazine (zone 4b). */
export const QUOINS_NODE = "act2_fort_point_enter_and_search_casemate";
export const FOGHORN_NODE = "act2_puzzle_08_foghorn_rangefinder";
export const COLUMBIAD_NODE = "act2_puzzle_09_columbiad_cannon_sight";
export const RING_NODE = "act2_claim_bastion_ring_in_counterscarp";
export const AMBUSH_NODE = "act2_fort_magazine_ambush_trap";
export const ESCAPE_NODE = "act2_puzzle_10_magazine_escape";

export const QUOINS_ITEM = "item_wooden_elevation_quoins" satisfies ItemId;
export const KIT_ITEM = "item_civil_war_ramrod_hook_kit" satisfies ItemId;
export const RING_ITEM = "item_artifact_bastion_ring" satisfies ItemId;

// ------------------------------------------------------------------ story conditions
export const GUN_SIGHTED: DialogueCondition = { requiredFlags: ["solved_puzzle_09_columbiad_sight"] };
export const PASSAGE_OPEN: DialogueCondition = { requiredFlags: ["passage_4d_fort_counterscarp_open"] };
/** The grate is barred from outside: from the ambush until Puzzle 10 lifts the drop bar. */
export const MAGAZINE_TRAPPED: DialogueCondition = {
  requiredFlags: ["trapped_in_fort_point_magazine"],
  forbiddenFlags: ["escaped_fort_point_magazine"],
};
export const MAGAZINE_ESCAPED: DialogueCondition = { requiredFlags: ["escaped_fort_point_magazine"] };

// ------------------------------------------------------------------ story gates
/** In the fort from the first visit. */
export const FROM_ARRIVAL: StoryGate = {};
/** The roof Columbiad untrained (300 degrees, level, no quoins) until Puzzle 9 is solved. */
export const STOWED_GATE: StoryGate = { retireWhen: [GUN_SIGHTED] };
/** Trained on 312 degrees, +7.5 degrees, both quoins seated (Puzzle 9 solved). */
export const SIGHTED_GATE: StoryGate = { condition: GUN_SIGHTED };
/** Tier II rack quoins: once the Presidio plaque and the sheave vault send the sleuth here, until taken. */
export const RACK_QUOINS_GATE: StoryGate = { requiredNodeIds: [OVERLOOK_NODE, SHEAVE_NODE], untilAcquired: QUOINS_ITEM };
/** The escape rig on the copper bench: laid out once the ring is claimed, until the sleuth takes it. */
export const RIG_KIT_GATE: StoryGate = { requiredNodeIds: [RING_NODE], untilAcquired: KIT_ITEM };
/** Drop-bar scrape marks on the hall face of the cross wall, after the escape. */
export const SCUFFS_GATE: StoryGate = { condition: MAGAZINE_ESCAPED };
/** The brass reliquary stays closed under its unbroken War Department seal until the ring is taken. */
export const RELIQUARY_SEALED: StoryGate = { untilAcquired: RING_ITEM };
/** Taking the ring breaks the seal: the opened cylinder, lid and wax stay on the pedestal for good. */
export const RELIQUARY_OPENED: StoryGate = { requiredNodeIds: [RING_NODE] };
/** The ring objective is live in the gallery (Puzzle 9 opened the passage), until the ring is taken. */
export const RING_FIND_GATE: StoryGate = { condition: PASSAGE_OPEN, untilAcquired: RING_ITEM };

// ------------------------------------------------------------------ the magazine trap
/** Same-zone story door: its solid stays shut while the trap holds (src/levels/runtime/level-driver.ts). */
export const MAGAZINE_GRATE_DOOR = "magazine_grate_4b";
/** Camera node on the chamber side of the grate, under the vent: where the trap leaves the sleuth. */
export const MAGAZINE_TRAP_CAMERA_NODE = "node_4b_ventilation_embrasure";
/** Level doors the story holds shut, and while when (read by the game store). */
export const FORT_STORY_DOORS: Readonly<Record<string, DialogueCondition>> = {
  [MAGAZINE_GRATE_DOOR]: MAGAZINE_TRAPPED,
};

// ------------------------------------------------------------------ glb story nodes
export interface FortStoryNodeSpec extends StoryGate {
  readonly zone: FortZone;
  /** What the object is, and the line that names it. */
  readonly description: string;
  /** Hotspots that sit on this object: none may be live while the object is hidden. */
  readonly hotspotIds: readonly string[];
}

export const FORT_STORY_NODES = {
  FortColumbiadStowed: {
    zone: "4c",
    description: "Roof Columbiad at 300 degrees, level, empty quoin bed (the Puzzle 9 starting pose; bark_act2_fort_007).",
    hotspotIds: ["hotspot_4c_puzzle_columbiad_cannon_sight", "hotspot_4c_ten_inch_columbiad"],
    ...STOWED_GATE,
  },
  FortColumbiadSighted: {
    zone: "4c",
    description: "Roof Columbiad cranked to 312 degrees at +7.5 degrees, both oak quoins under the breech (act2_fort_009, act2_fort_010).",
    hotspotIds: ["hotspot_4c_ten_inch_columbiad_sighted", "hotspot_4c_clue_foghorn_triangulation_bearing"],
    ...SIGHTED_GATE,
  },
  FortMagazineRigKit: {
    zone: "4b",
    description: "Sponge-ramrod, block hook, copper wire and shot canister on the copper bench (act2_fort_023).",
    hotspotIds: ["hotspot_4b_item_civil_war_ramrod_hook_kit"],
    ...RIG_KIT_GATE,
  },
  FortDropBarScuffs: {
    zone: "4b",
    description: "Fresh scrape marks by the outer drop-bar keepers on the hall face of the cross wall (act2_fort_020).",
    hotspotIds: ["hotspot_4b_dropbar_scuffs"],
    ...SCUFFS_GATE,
  },
} as const satisfies Readonly<Record<string, FortStoryNodeSpec>>;

export type FortStoryNodeName = keyof typeof FORT_STORY_NODES;

// ------------------------------------------------------------------ finds
/**
 * What a find is or rests on. `glb`: a static level mesh (by its exported node name); `node`: a
 * glb story node above; `prop`: a story-reactive React mesh in src/scenes/loc4_fort_point.
 */
export interface FortSupport {
  readonly on: "glb" | "node" | "prop";
  readonly object: string;
  readonly kind: "wall" | "floor" | "table-top" | "shelf" | "pedestal" | "hardware" | "plaque" | "gun" | "curb";
}
const glb = (object: string, kind: FortSupport["kind"]): FortSupport => ({ on: "glb", object, kind });
const node = (object: FortStoryNodeName, kind: FortSupport["kind"]): FortSupport => ({ on: "node", object, kind });
const prop = (object: string, kind: FortSupport["kind"]): FortSupport => ({ on: "prop", object, kind });

export interface FortFind {
  readonly zone: FortZone;
  readonly clue?: ClueId;
  readonly item?: ItemId;
  /** The close-up plate this find opens (`EVIDENCE_PLATES` id). */
  readonly plate: string;
  /** The thing itself in the world (never a painted card: all of these have depth). */
  readonly object: FortSupport;
  /** What it rests on or is fixed to. */
  readonly support: FortSupport;
  /** The recorded line (id and words) that names it; the world has to match it. */
  readonly says: string;
  /** When the story reveals it. */
  readonly gate: StoryGate;
  /** Hotspots on this find; none may be live while the find is hidden. */
  readonly hotspotIds: readonly string[];
  /**
   * Only reread here: the clue is learned by another beat (taking the ring), and this spot only
   * reopens its close-up afterwards.
   */
  readonly rereadOnly?: boolean;
}

export const FORT_FINDS = {
  // ---------------------------------------------------------------- 4a courtyard
  fort_ashlar_masons_marks: {
    zone: "4a", plate: "fort_ashlar_masons_marks",
    object: glb("DOOR_counterscarp_ashlar_4d", "wall"), support: glb("STATIC_fort_mobile_pbr_concrete_aaa69c", "wall"),
    says: "act2_fort_003: every granite block along this lower wall carries a different 1858 mason's chisel mark.",
    // The pivoting keystone becomes the gallery door once Puzzle 9 opens the passage; its own hotspot takes over.
    gate: { retireWhen: [PASSAGE_OPEN] }, hotspotIds: ["hotspot_4a_ashlar_masons_marks"],
  },
  fort_keeper_plaque: {
    zone: "4a", plate: "fort_keeper_plaque",
    object: glb("STATIC_fort_mobile_pbr_brass", "plaque"), support: glb("STATIC_fort_mobile_pbr_redBrick_f4e8e0", "wall"),
    says: "Bronze keeper's plaque: 'FORT POINT LIGHT STATION & CASEMATE, EST. 1855, U.S. CORPS OF ENGINEERS' (docs/02 zone 4A).",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_4a_keeper_plaque"],
  },
  // ---------------------------------------------------------------- 4b powder magazine
  item_wooden_elevation_quoins: {
    zone: "4b", item: QUOINS_ITEM, plate: "item_wooden_elevation_quoins",
    object: prop("fort-4b-elevation-quoins", "shelf"), support: glb("STATIC_hall_mobile_pbr_varnishedWood_6a4a30", "shelf"),
    says: "act2_fort_005: a full set of 1861 ordnance oak elevation quoins, stamped in half-degree increments from one degree up to five.",
    gate: RACK_QUOINS_GATE, hotspotIds: ["hotspot_4b_item_wooden_elevation_quoins"],
  },
  item_civil_war_ramrod_hook_kit: {
    zone: "4b", item: KIT_ITEM, plate: "item_civil_war_ramrod_hook_kit",
    object: node("FortMagazineRigKit", "table-top"), support: glb("STATIC_hall_mobile_pbr_copper", "table-top"),
    says: "act2_fort_023: a wooden sponge-ramrod, an iron block-and-tackle hook, copper percussion-cap wire, and a heavy canister shot on the cartridge bench.",
    gate: RIG_KIT_GATE, hotspotIds: ["hotspot_4b_item_civil_war_ramrod_hook_kit"],
  },
  // ---------------------------------------------------------------- 4c barbette roof
  clue_foghorn_triangulation_bearing: {
    zone: "4c", clue: "clue_foghorn_triangulation_bearing", plate: "clue_foghorn_triangulation_bearing",
    object: node("FortColumbiadSighted", "gun"), support: node("FortColumbiadSighted", "gun"),
    says: "act2_fort_010: crosshairs fall dead-center on the granite ashlar stone carved with the mason's compass-rose keystone.",
    gate: { ...SIGHTED_GATE, requiredNodeIds: [COLUMBIAD_NODE] }, hotspotIds: ["hotspot_4c_clue_foghorn_triangulation_bearing"],
  },
  fort_columbiad_stamp: {
    zone: "4c", plate: "fort_columbiad_stamp",
    object: node("FortColumbiadStowed", "gun"), support: node("FortColumbiadStowed", "gun"),
    says: "bark_act2_fort_007: ten-inch Rodman Columbiad cannon, stamped 'FORT PITT FOUNDRY 1861'. The stamp is on the trunnion end; one hotspot per gun pose.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_4c_ten_inch_columbiad", "hotspot_4c_ten_inch_columbiad_sighted"],
  },
  fort_traverse_graduations: {
    zone: "4c", plate: "fort_traverse_graduations",
    object: glb("STATIC_gun_mobile_pbr_concrete_aaa69c", "curb"), support: glb("STATIC_gun_mobile_pbr_concrete_aaa69c", "curb"),
    says: "bark_act2_fort_008: faint degree notches chiseled directly into the curved granite traverse circle beneath the iron rail.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_4c_iron_traverse_arc"],
  },
  // ---------------------------------------------------------------- 4d counterscarp gallery
  fort_reliquary_seal: {
    zone: "4d", plate: "fort_reliquary_seal",
    object: prop("fort-4d-reliquary-wax", "hardware"), support: prop("fort-4d-reliquary-brass", "hardware"),
    says: "act2_fort_014: the wax War Department seal on this brass cylinder: 'Silas {{hostClient.lastName}}, U.S. Corps of Engineers, 1864.'",
    gate: RING_FIND_GATE, hotspotIds: ["hotspot_4d_reliquary_seal"],
  },
  item_artifact_bastion_ring: {
    zone: "4d", item: RING_ITEM, plate: "item_artifact_bastion_ring",
    object: prop("fort-4d-reliquary-brass", "pedestal"), support: glb("STATIC_gallery_mobile_pbr_castIron_6a6c70", "pedestal"),
    says: "act2_fort_016: Triad Artifact Number One, the Bastion Ring, sealed in the brass reliquary on the niche pedestal.",
    gate: RING_FIND_GATE, hotspotIds: ["hotspot_4d_item_artifact_bastion_ring"],
  },
  clue_bastion_ring_tidal_coordinates: {
    zone: "4d", clue: "clue_bastion_ring_tidal_coordinates", plate: "clue_bastion_ring_tidal_coordinates",
    object: prop("fort-4d-reliquary-brass", "pedestal"), support: glb("STATIC_gallery_mobile_pbr_castIron_6a6c70", "pedestal"),
    says: "act2_fort_017: micro-engraving inside the bevel. Reread at the opened reliquary the ring came out of.",
    gate: { condition: PASSAGE_OPEN, ...RELIQUARY_OPENED }, hotspotIds: ["hotspot_4d_clue_bastion_ring_tidal_coordinates"], rereadOnly: true,
  },
} as const satisfies Readonly<Record<string, FortFind>>;

export type FortFindId = keyof typeof FORT_FINDS;

// ------------------------------------------------------------------ painted decal cards
/**
 * A flat painted card seated on a ray-measured face (fort-point-geometry HANDOFF.md, "Decal backing
 * surfaces"). `centre` is the contact point on the surface; the card is drawn `PROUD` metres out
 * along `normal`. `up` and the derived right (`up x normal`) are as the reader sees the card.
 * `arc` bends a long card along a circle on its (horizontal) face, so painted graduations land on
 * the chiselled ones: the card's width runs along the circle, its height radially.
 */
export interface FortDecal {
  readonly zone: FortZone;
  /** Tile index in src/data/finds/fort-point-atlas.json. */
  readonly tile: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly up: Vec3;
  readonly size: readonly [width: number, height: number];
  readonly arc?: {
    readonly pivot: Vec3;
    /** Radius of the card's centre line. */
    readonly radius: number;
    /** Bearing (degrees, atan2 of z and x about the pivot) of the card's left and right edges. */
    readonly fromDeg: number;
    readonly toDeg: number;
    readonly segments: number;
  };
  readonly support: FortSupport;
  readonly says: string;
  readonly gate: StoryGate;
}

/** Cards sit 1.5 mm proud of their face (the probe allows up to 12 mm). */
export const PROUD = 0.0015;

/**
 * Traverse numerals (tile 6): the painted 300-to-320 strip, measured off the tile: 46.07 px per
 * degree, 300 at x 52.5 and 320 at x 974 of 1024. On the roof, bearing b about the pintle is
 * 40 + (azimuth - 310) degrees (HANDOFF: 310 at the card centre, 300 on the outboard reader's
 * right). The reader stands inboard, by the gun, so 300 reads on the left and the tick row
 * lies along the chiselled notches just inboard of the strip.
 */
const TRAVERSE_PIVOT: Vec3 = [0, 0, -2.4];
const TRAVERSE_PX_PER_DEGREE = 46.075;
const traverseBearing = (pixel: number) => 40 + (300 + (pixel - 52.5) / TRAVERSE_PX_PER_DEGREE - 310);
export const TRAVERSE_RADIUS = 3.05;
const TRAVERSE_HEIGHT = 128 / TRAVERSE_PX_PER_DEGREE * (TRAVERSE_RADIUS * Math.PI / 180);

export const FORT_DECALS: readonly FortDecal[] = [
  // ---------------------------------------------------------------- 4a courtyard and approach
  { zone: "4a", tile: 0, centre: [6.2, 1.6, -11.17], normal: [0, 0, 1], up: [0, 1, 0], size: [1.26, 0.86],
    support: glb("STATIC_fort_mobile_pbr_brass", "plaque"), says: "Keeper's plaque: FORT POINT LIGHT STATION & CASEMATE, EST. 1855.", gate: FROM_ARRIVAL },
  { zone: "4a", tile: 1, centre: [0, 5.375, 18.075], normal: [0, 0, 1], up: [0, 1, 0], size: [1.56, 0.39],
    support: glb("STATIC_fort_laptop_pbr_brass", "plaque"), says: "bark_act2_fort_001: built between 1853 and 1861 (sally-port tablet 'FORT POINT 1853-1861').", gate: FROM_ARRIVAL },
  { zone: "4a", tile: 2, centre: [0.6, 1.725, 27.84], normal: [0, 0, -1], up: [0, 1, 0], size: [0.9, 0.42],
    support: glb("STATIC_outside_mobile_pbr_paintedTimber_56604c", "plaque"), says: "Trail sign back to the Presidio: 'PRESIDIO COASTAL TRAIL, BATTERY OVERLOOK'.", gate: FROM_ARRIVAL },
  { zone: "4a", tile: 3, centre: [-19.5105, 1.067, 9.5], normal: [-0.5227, 0.8525, 0], up: [0.8525, 0.5227, 0], size: [0.86, 0.52],
    support: glb("STATIC_outside_mobile_pbr_paintedTimber_56604c", "plaque"), says: "Wayside lectern: Fort Point, 1853-1861, the brick casemates.", gate: FROM_ARRIVAL },
  { zone: "4a", tile: 4, centre: [-19.5105, 1.067, -15.0], normal: [-0.5227, 0.8525, 0], up: [0.8525, 0.5227, 0], size: [0.86, 0.52],
    support: glb("STATIC_outside_mobile_pbr_paintedTimber_56604c", "plaque"), says: "bark_act2_fort_003: Strauss's arch over the fort (wayside lectern 'The bridge arch').", gate: FROM_ARRIVAL },
  // ---------------------------------------------------------------- 4b powder magazine
  { zone: "4b", tile: 10, centre: [-1.9, 0.86, 3.3], normal: [0, 1, 0], up: [0, 0, -1], size: [0.38, 0.55],
    support: glb("STATIC_hall_mobile_pbr_linen_d8ccb0", "table-top"), says: "Magazine returns ledger, Fort Point 1864, open on the issue table.", gate: FROM_ARRIVAL },
  // ---------------------------------------------------------------- 4c barbette roof
  // Foundry stamp on the trunnion end: one card per gun pose, on that pose's story node.
  { zone: "4c", tile: 5, centre: [-0.1801, 1.45, -1.7881], normal: [-0.5, 0, 0.866], up: [0, 1, 0], size: [0.18, 0.18],
    support: node("FortColumbiadStowed", "gun"), says: "bark_act2_fort_007: stamped 'FORT PITT FOUNDRY 1861' (untrained pose).", gate: STOWED_GATE },
  { zone: "4c", tile: 5, centre: [-0.3034, 1.45, -1.8389], normal: [-0.6691, 0, 0.7431], up: [0, 1, 0], size: [0.18, 0.18],
    support: node("FortColumbiadSighted", "gun"), says: "bark_act2_fort_007: stamped 'FORT PITT FOUNDRY 1861' (sighted pose).", gate: SIGHTED_GATE },
  { zone: "4c", tile: 6, centre: [2.3367, 0.011, -0.4393], normal: [0, 1, 0], up: [0.766, 0, 0.6428], size: [0, TRAVERSE_HEIGHT],
    arc: { pivot: TRAVERSE_PIVOT, radius: TRAVERSE_RADIUS, fromDeg: traverseBearing(0), toDeg: traverseBearing(1024), segments: 16 },
    support: glb("STATIC_gun_mobile_pbr_concrete_aaa69c", "curb"), says: "bark_act2_fort_008: degree notches 300 to 320 chiselled into the granite traverse circle.", gate: FROM_ARRIVAL },
  // ---------------------------------------------------------------- 4d counterscarp gallery
  { zone: "4d", tile: 7, centre: [0, 0.62, -5.085], normal: [0, 0, 1], up: [0, 1, 0], size: [0.44, 0.24],
    support: glb("STATIC_gallery_mobile_pbr_brass", "plaque"), says: "Pedestal plate: 'U.S. WAR DEPARTMENT, CORPS OF ENGINEERS, 1864' (reliquary_niche).", gate: FROM_ARRIVAL },
  // On the unbroken seal of the closed reliquary (a 16-sided wax disc of radius 0.06).
  { zone: "4d", tile: 8, centre: [0, 1.398, -5.5], normal: [0, 1, 0], up: [0, 0, -1], size: [0.08, 0.08],
    support: prop("fort-4d-reliquary-wax", "hardware"), says: "act2_fort_014: the wax War Department seal on this brass cylinder.", gate: RELIQUARY_SEALED },
  { zone: "4d", tile: 9, centre: [-1.85, 0.81, -3.85], normal: [0, 1, 0], up: [-1, 0, 0], size: [0.86, 0.46],
    support: glb("STATIC_gallery_mobile_pbr_linen_d8ccb0", "table-top"), says: "1864 U.S. Coast Survey chart of the Golden Gate on the chart table (no puzzle answers).", gate: FROM_ARRIVAL },
];
