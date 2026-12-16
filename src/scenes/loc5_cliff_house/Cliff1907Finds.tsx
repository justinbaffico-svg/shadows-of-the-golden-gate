import { useEffect, useMemo, useState, type ReactElement } from "react";
import * as THREE from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { ItemId } from "../../contracts/items.js";
import type { EvidenceId } from "../../data/examine/evidence.js";
import cliff1907Atlas from "../../data/finds/cliff-house-1907-atlas.json";
import {
  CLIFF_1907_STORY_NODES, ENTER_1907_NODE, PUZZLE_04_FLAG, PUZZLE_04_NODE, PUZZLE_11_NODE, TAKE_RING_NODE,
  type Cliff1907FindZone,
} from "../../data/finds/cliff-house-1907.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { HotspotAnchor3D, StoryGate } from "../types.js";
import { ORACLE_1907_APRON_GATE, ORACLE_1907_MARQUEE, ORACLE_1907_POSITION, oracle1907SchematicFace } from "./kit_1907_gingerbread.js";

/**
 * Cliff House 1907 finds manifest (zone-local metres, the frame of each zone's hotspots). Every find
 * and every painted card says what it physically rests on (`support`), the line that names it (`says`)
 * and when the story reveals it (`gate`). `tests/find-standard-cliff-house-1907.test.ts` ray-casts each
 * card against `level_5b_cliff_house_1907.glb` on all three tiers and walks the whole story against
 * every gate; `docs/specs/cliff-house-1907-finds-manifest.md` has the audit.
 *
 * Painted cards only for flat things (labels, tags, pages, a chart on the bench, dial faces, the
 * projected picture). Each card lies 0.5 mm proud of a support plane measured by the geometry lane
 * (`cliff-house-1907-geometry/HANDOFF.md`, flat decal backings), inside its outline with a 1 mm margin.
 * Round things (the projected table picture, the Weston dial faces) are disc cards with disc UVs, so
 * no square corner overhangs. Things with depth are glb story nodes (`src/data/finds/cliff-house-1907.ts`)
 * or React props (the Oracle booth, satchel and knife in `kit_1907_gingerbread.tsx`; the ring, flash
 * spot, periscope lens and gauges in the zone files). Cards are one merged draw per zone on every tier.
 */

type XYZ = readonly [number, number, number];
export type Cliff1907Tile = keyof typeof cliff1907Atlas.tiles;
/** Interior pixel rectangle of a tile: left, top, width, height from the atlas's upper left. */
const rectOf = (tile: Cliff1907Tile) => cliff1907Atlas.tiles[tile] as unknown as readonly [number, number, number, number];
const ATLAS_URL = "assets/art/clues/cliff1907-decals.webp";

/** What a find or card physically rests on: a glb object (`level`), a glb story node (`model`) or a React prop. */
export interface Cliff1907Support {
  readonly on: "level" | "model" | "prop";
  /** Level script builder or object, story node name, or React mesh/group name. */
  readonly object: string;
  readonly kind: "table-top" | "floor" | "wall" | "casing" | "sign" | "page" | "hardware" | "glass" | "projection";
}
const level = (object: string, kind: Cliff1907Support["kind"]): Cliff1907Support => ({ on: "level", object, kind });
const model = (object: keyof typeof CLIFF_1907_STORY_NODES, kind: Cliff1907Support["kind"]): Cliff1907Support => ({ on: "model", object, kind });
const prop = (object: string, kind: Cliff1907Support["kind"]): Cliff1907Support => ({ on: "prop", object, kind });

/** There from the first moment of the flashback. */
export const FROM_ARRIVAL: StoryGate = { requiredNodeIds: [ENTER_1907_NODE] };
/** Puzzle 04 done: both dynamos on the 115 V bus. */
export const AFTER_P04: StoryGate = { requiredNodeIds: [PUZZLE_04_NODE] };
const BEFORE_P04: StoryGate = { ...FROM_ARRIVAL, retireWhen: [{ requiredFlags: [PUZZLE_04_FLAG] }] };
/** Puzzle 11 done: the picture is sharp and the cutter's code is read. */
export const AFTER_P11: StoryGate = { requiredNodeIds: [PUZZLE_11_NODE] };

// ------------------------------------------------------------------------------------------- finds
export interface Cliff1907Find {
  readonly zone: Cliff1907FindZone;
  /** The hotspot spot: on the object's front, clear of its collider. */
  readonly position: XYZ;
  /** Out of the object's front: the side the player clicks from (straight up for a top surface). */
  readonly normal: XYZ;
  readonly halfAngleDeg?: number;
  readonly radius: number;
  readonly item?: ItemId;
  readonly support: Cliff1907Support;
  /** The line (id and words) that names this thing; the room has to match it. */
  readonly says: string;
  /** When the story reveals the object. */
  readonly gate: StoryGate;
  /** A stricter gate for the hotspot alone (the object is staged before it can be used). */
  readonly hotspotGate?: StoryGate;
  /** Hotspots that sit on this find (a clue reread from the notebook may be reached through another object). */
  readonly hotspotIds: readonly string[];
}

const UP: XYZ = [0, 1, 0];
const EAST: XYZ = [1, 0, 0], WEST: XYZ = [-1, 0, 0], SOUTH: XYZ = [0, 0, 1], NORTH: XYZ = [0, 0, -1];
const ALONG_X: XYZ = [1, 0, 0], AGAINST_X: XYZ = [-1, 0, 0], ALONG_Z: XYZ = [0, 0, 1], AGAINST_Z: XYZ = [0, 0, -1];

/** Zone-local centre of the Sea-Cliff Ring on the niche floor (floor y 1.22, ray-checked by the geometry lane). */
export const SEA_CLIFF_RING_SEAT: XYZ = [0, 1.22, -1.52];
/** Zone-local Weston voltmeter faces on the marble switchboard (React cylinders, front face z -5.47). */
export const WESTON_GAUGES = { xs: [-1.4, 1.4] as const, y: 2.15, z: -5.51, radius: 0.28, depth: 0.08 } as const;
/** Zone-local flash spot on the focused table, filling the hole in `Cliff1907ObscuraSharp`. */
export const CUTTER_FLASH_SPOT = { centre: [-0.38, 1.0165, -0.42] as XYZ, radius: 0.18 } as const;

const schematic = oracle1907SchematicFace();

export const CLIFF_1907_FINDS = {
  // ---------------------------------------------------------------- 5b1 ocean parlor
  item_1907_commutator_brush_set: { zone: "5b1", position: [-5.75, 0.95, -1.2], normal: EAST, radius: 1.9, item: "item_1907_commutator_brush_set",
    support: model("Cliff1907BrushBox", "table-top"), says: "act3_1907_parlor_004: the copper-plated carbon brushes left on the scaffold trestle.",
    gate: CLIFF_1907_STORY_NODES.Cliff1907BrushBox, hotspotIds: ["hotspot_5b1_commutator_brush_set_item"] },
  cliff1907_barbary_note: { zone: "5b1", position: [1.55, 1.45, 6.785], normal: NORTH, radius: 1.8,
    support: level("STATIC_parlor_mobile_pbr_wallpaper_8a6a4e", "wall"), says: "doc_1907_barbary_note_001: the warning pinned by a case-knife to the vestibule.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_5b1_exhibit_barbary_note"] },
  cliff1907_blueprints: { zone: "5b1", position: [-6.03, 0.92, -0.575], normal: UP, radius: 1.9,
    support: level("STATIC_parlor_mobile_pbr_linen_3a6a9a", "table-top"), says: "bark_act3_1907_cliff_003: the linen feeder schematics on the trestle.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_1907_drafting_trestle"] },
  cliff1907_dray_tag: { zone: "5b1", position: [5.62, 0.55, 1.7], normal: WEST, radius: 1.9,
    support: level("STATIC_parlor_mobile_pbr_paintedTimber_e8dcc4", "casing"), says: "bark_act3_1907_cliff_005: the Lot 4 shipping tag signed for six o'clock.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_1907_dray_wagon_tags"] },
  clue_1907_oracle_cam_tooth_ratios: { zone: "5b1", position: [ORACLE_1907_POSITION[0], 0.5, ORACLE_1907_POSITION[2] + 0.418], normal: SOUTH, radius: 2.0,
    support: prop("prop-golden_gate_oracle_1907", "hardware"), says: "act3_1907_arcade_002: five prime brass cams, seventeen, eleven, twenty-three, thirteen, nineteen.",
    gate: ORACLE_1907_APRON_GATE, hotspotGate: { requiredNodeIds: [TAKE_RING_NODE] }, hotspotIds: ["hotspot_5b1_oracle_ring_hide_dialogue"] },
  cliff1907_oracle_apron: { zone: "5b1", position: [schematic.centre[0] + schematic.normal[0] * 0.004, schematic.centre[1], schematic.centre[2] + schematic.normal[2] * 0.004],
    normal: schematic.normal, radius: 1.9,
    support: prop("prop-golden_gate_oracle_1907", "page"), says: "doc_1907_oracle_patent_001: the lower cabinet apron and its five-cam schematic.",
    gate: ORACLE_1907_APRON_GATE, hotspotIds: ["hotspot_5b1_exhibit_oracle_schematic"] },
  // ---------------------------------------------------------------- 5b2 turret camera obscura
  clue_1907_cutter_semaphore_coords: { zone: "5b2", position: [0, 1.016, 0], normal: UP, radius: 2.1,
    support: model("Cliff1907ObscuraSharp", "projection"), says: "doc_1907_obscura_log_001: the cutter's lantern right across the projection table.",
    gate: AFTER_P11, hotspotIds: ["hotspot_5b2_cutter_semaphore_clue"] },
  item_1907_sea_cliff_ring: { zone: "5b2", position: [0, 1.25, -1.47], normal: SOUTH, radius: 2.2, item: "item_1907_sea_cliff_ring",
    support: prop("seaCliffRingParts", "floor"), says: "act3_1907_obscura_006: the Sea-Cliff Ring from the concealed azimuth collar.",
    gate: { ...AFTER_P11, untilAcquired: "item_1907_sea_cliff_ring" }, hotspotIds: ["hotspot_5b2_sea_cliff_ring_item"] },
  cliff1907_sketchbook: { zone: "5b2", position: [3.24, 0.83, 2.08], normal: UP, radius: 1.95,
    support: level("STATIC_turret_mobile_pbr_paintedTimber_e8dcc4", "page"), says: "bark_act3_1907_cliff_018: every wire gauge and gear ratio logged in India ink.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_1907_ada_engineering_ledger"] },
  // ---------------------------------------------------------------- 5b3 dynamo cellar
  item_1907_meniscus_lens: { zone: "5b3", position: [4.41, 1.4, -2.7], normal: WEST, radius: 2.0, item: "item_1907_meniscus_lens",
    support: model("Cliff1907LensCarrierArrived", "hardware"), says: "act3_1907_dynamo_003: the carrier just delivered the brass-rimmed meniscus lens.",
    gate: CLIFF_1907_STORY_NODES.Cliff1907LensCarrierArrived, hotspotIds: ["hotspot_5b3_meniscus_lens_item"] },
  cliff1907_dynamo_chart: { zone: "5b3", position: [7.51, 0.926, 4.34], normal: UP, radius: 1.9,
    support: level("STATIC_cellar_mobile_pbr_varnishedWood_7a4a2e", "table-top"), says: "doc_1907_dynamo_chart_001: the paralleling chart on the cellar bench.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_5b3_exhibit_dynamo_chart"] },
  cliff1907_chalk_slate: { zone: "5b3", position: [-3.2, 1.36, -5.884], normal: SOUTH, radius: 1.95,
    support: level("STATIC_cellar_mobile_pbr_paintedTimber_2e3b37", "wall"), says: "bark_act3_1907_cliff_010: the apprentice's chalk log on the slate.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_1907_apprentice_chalk_slate"] },
  cliff1907_dynamo_gauges: { zone: "5b3", position: [-1.4, 2.15, -5.464], normal: SOUTH, radius: 2.0,
    support: prop("westonGaugeParts", "glass"), says: "bark_act3_1907_cliff_008: twin Weston illuminated dials on the marble.",
    gate: FROM_ARRIVAL, hotspotIds: ["hotspot_1907_marble_weston_gauges"] },
} as const satisfies Partial<Record<EvidenceId, Cliff1907Find>>;
export type Cliff1907FindId = keyof typeof CLIFF_1907_FINDS;
const finds: Record<Cliff1907FindId, Cliff1907Find> = CLIFF_1907_FINDS;

/** Gates that `requiredNodeIds`/`condition`/`retireWhen` on a hotspot can carry (`untilAcquired` is the item rule itself). */
function hotspotGateFields(gate: StoryGate): Pick<HotspotAnchor3D, "condition" | "retireWhen" | "requiredNodeIds"> {
  return {
    ...(gate.condition ? { condition: gate.condition } : {}),
    ...(gate.retireWhen ? { retireWhen: gate.retireWhen } : {}),
    ...(gate.requiredNodeIds ? { requiredNodeIds: gate.requiredNodeIds } : {}),
  };
}

/**
 * A find's spot for its hotspot: the front of the object, answering only from that side, with the
 * find's story gate. A hotspot that sets its own `condition` must still include the find's.
 */
export function cliff1907FindAnchor(id: Cliff1907FindId): Pick<HotspotAnchor3D,
  "position" | "markerPosition" | "interactionRadiusMeters" | "facing" | "condition" | "retireWhen" | "requiredNodeIds"> {
  const { position, normal, radius, gate, hotspotGate, halfAngleDeg } = finds[id];
  const upward = normal[0] === 0 && normal[2] === 0;
  // A top surface (a page, the table picture) answers from every side; its spot may sit inside a coarse
  // furniture collider, which the sight line allows only when the aim is the position itself.
  return {
    position, interactionRadiusMeters: radius,
    ...(upward ? {} : { markerPosition: position, facing: { normal, halfAngleDeg: halfAngleDeg ?? 75 } }),
    ...hotspotGateFields(hotspotGate ?? gate),
  };
}

// ------------------------------------------------------------------------------------------- cards
/**
 * A flat painted card on a measured support plane. `centre` is on the plane; the card is drawn 0.5 mm
 * out along `normal`. `u` runs left to right as the card is read and `normal x u` is up. `size` is the
 * support's usable outline along `u` and up; the tile is fitted inside it, aspect kept, with a 1 mm
 * margin. A `disc` card is the circle inscribed in that fit, mapped with disc UVs; `hole` cuts a
 * round hole at a card-local (u, up) offset.
 */
export interface Cliff1907Card {
  readonly zone: Cliff1907FindZone;
  readonly tile: Cliff1907Tile;
  readonly centre: XYZ;
  readonly normal: XYZ;
  readonly u: XYZ;
  readonly size: readonly [number, number];
  readonly shape?: "rect" | "disc";
  readonly hole?: { readonly at: readonly [number, number]; readonly radius: number };
  readonly support: Cliff1907Support;
  readonly says: string;
  readonly gate: StoryGate;
  /** The evidence plate this card shows, when it is a find's own painted face. */
  readonly find?: Cliff1907FindId;
}
const card = (zone: Cliff1907FindZone, tile: Cliff1907Tile, centre: XYZ, normal: XYZ, u: XYZ, size: readonly [number, number],
  support: Cliff1907Support, says: string, gate: StoryGate = FROM_ARRIVAL, extra: Partial<Cliff1907Card> = {}): Cliff1907Card =>
  ({ zone, tile, centre, normal, u, size, support, says, gate, ...extra });

const MARQUEE_CENTRE: XYZ = [ORACLE_1907_POSITION[0] + ORACLE_1907_MARQUEE.centre[0], ORACLE_1907_POSITION[1] + ORACLE_1907_MARQUEE.centre[1],
  ORACLE_1907_POSITION[2] + ORACLE_1907_MARQUEE.centre[2]];
const GAUGE_FACE_Z = WESTON_GAUGES.z + WESTON_GAUGES.depth / 2;

export const CLIFF_1907_CARDS: readonly Cliff1907Card[] = [
  // 5b1: the Barbary note, the trestle plan, the crate tags and the Oracle's tag, the guest register and
  // its till flag, the two story-door plates, the Oracle's marquee.
  card("5b1", "barbary-note", [1.55, 1.45, 6.8], NORTH, AGAINST_X, [0.2, 0.26], level("STATIC_parlor_mobile_pbr_wallpaper_8a6a4e", "wall"),
    "doc_1907_barbary_note_001: the warning pinned to the vestibule wallpaper.", FROM_ARRIVAL, { find: "cliff1907_barbary_note" }),
  card("5b1", "trestle-blueprint", [-6.03, 0.912, -0.575], UP, AGAINST_Z, [0.85, 0.58], level("STATIC_parlor_mobile_pbr_linen_3a6a9a", "page"),
    "bark_act3_1907_cliff_003: the white-line Sutro estate feeder plan on the trestle linen.", FROM_ARRIVAL, { find: "cliff1907_blueprints" }),
  card("5b1", "dray-tag", [5.628, 0.55, 1.7], WEST, ALONG_Z, [0.2, 0.14], level("STATIC_parlor_mobile_pbr_paintedTimber_e8dcc4", "casing"),
    "bark_act3_1907_cliff_005: Lot 4, Sutro Mechanical Arcade Automatons, 6 A.M.", FROM_ARRIVAL, { find: "cliff1907_dray_tag" }),
  card("5b1", "dray-tag", [5.778, 0.6, 3.4], WEST, ALONG_Z, [0.2, 0.14], level("STATIC_parlor_mobile_pbr_paintedTimber_e8dcc4", "casing"),
    "bark_act3_1907_cliff_005: the second crate's shipping tag.", FROM_ARRIVAL, { find: "cliff1907_dray_tag" }),
  card("5b1", "oracle-dray-tag", [4.95, 1.45, -2.808], SOUTH, ALONG_X, [0.16, 0.1], model("Cliff1907OracleAlcoveTag", "sign"),
    "act3_1907_parlor_005: the Oracle's cabinet tagged for the first dray wagon.", CLIFF_1907_STORY_NODES.Cliff1907OracleAlcoveTag),
  card("5b1", "register-left", [-1.595, 1.142, 2.8], UP, ALONG_X, [0.27, 0.36], level("STATIC_parlor_mobile_pbr_paintedTimber_e8dcc4", "page"),
    "The guest register's September 1907 page."),
  card("5b1", "register-right", [-1.305, 1.142, 2.8], UP, ALONG_X, [0.27, 0.36], level("STATIC_parlor_mobile_pbr_paintedTimber_e8dcc4", "page"),
    "The register's facing page: closed for rewiring."),
  card("5b1", "register-no-sale", [0.05, 1.602, 2.772], SOUTH, ALONG_X, [0.24, 0.08], level("STATIC_parlor_mobile_pbr_paintedTimber_e8dcc4", "sign"),
    "bark_act3_1907_cliff_004: the till's NO SALE flag over the open drawer."),
  card("5b1", "plate-tower-stair", [-8.6, 2.7, 5.8], EAST, AGAINST_Z, [0.55, 0.12], level("STATIC_parlor_mobile_pbr_wallpaper_8a6a4e", "sign"),
    "The plate over the stair-tower door: camera obscura."),
  card("5b1", "plate-engine-stair", [8.6, 2.7, 5.8], WEST, ALONG_Z, [0.55, 0.12], level("STATIC_parlor_mobile_pbr_wallpaper_8a6a4e", "sign"),
    "The plate over the service-stair door: engine room."),
  card("5b1", "oracle-marquee", MARQUEE_CENTRE, SOUTH, ALONG_X, [ORACLE_1907_MARQUEE.size[0] - 0.06, ORACLE_1907_MARQUEE.size[1] - 0.04],
    prop("prop-golden_gate_oracle_1907", "sign"), "act3_1907_parlor_010: 'The Golden Gate Oracle', her marquee over the beveled glass."),
  // 5b2: Ada's ledger spread (read from the room side, so the left page is nearer the stair), the azimuth
  // arc on the pedestal, the focused picture with the cutter's flash groups (Puzzle 11).
  card("5b2", "sketchbook-left", [3.24, 0.822, 1.865], UP, ALONG_Z, [0.2, 0.28], level("STATIC_turret_mobile_pbr_paintedTimber_e8dcc4", "page"),
    "bark_act3_1907_cliff_018: the ledger's wire-gauge table.", FROM_ARRIVAL, { find: "cliff1907_sketchbook" }),
  card("5b2", "sketchbook-right", [3.24, 0.822, 2.08], UP, ALONG_Z, [0.2, 0.28], level("STATIC_turret_mobile_pbr_paintedTimber_e8dcc4", "page"),
    "bark_act3_1907_cliff_018: five gear studies without numbers.", FROM_ARRIVAL, { find: "cliff1907_sketchbook" }),
  card("5b2", "azimuth-arc", [0, 1.54, -1.64], UP, ALONG_X, [0.56, 0.56], level("STATIC_turret_mobile_pbr_brass", "hardware"),
    "doc_1907_obscura_log_001 section I: the brass degree arc, 258 WSW an ordinary graduation."),
  card("5b2", "table-signal-grid", [0, 1.013, 0], UP, ALONG_X, [2.4, 2.4], model("Cliff1907ObscuraSharp", "projection"),
    "bark_act3_1907_cliff_015: the focused picture, the cutter and her five flash groups on the grid.", AFTER_P11,
    { shape: "disc", hole: { at: [CUTTER_FLASH_SPOT.centre[0], -CUTTER_FLASH_SPOT.centre[2]], radius: CUTTER_FLASH_SPOT.radius },
      find: "clue_1907_cutter_semaphore_coords" }),
  // 5b3: the chart on the bench, the slate, the switchboard nameplate and the two Weston dials (dead until
  // Puzzle 04, live after), the dynamo plates, the sea-cave door board.
  card("5b3", "dynamo-chart", [7.51, 0.92, 4.34], UP, ALONG_Z, [0.6, 0.45], level("STATIC_cellar_mobile_pbr_varnishedWood_7a4a2e", "page"),
    "doc_1907_dynamo_chart_001: the 115 V bus paralleling chart on the cellar bench.", FROM_ARRIVAL, { find: "cliff1907_dynamo_chart" }),
  card("5b3", "magda-slate", [-3.2, 1.36, -5.89], SOUTH, ALONG_X, [0.92, 0.6], level("STATIC_cellar_mobile_pbr_paintedTimber_2e3b37", "wall"),
    "bark_act3_1907_cliff_010: blower packed with whale-oil tallow, 5:30 PM.", FROM_ARRIVAL, { find: "cliff1907_chalk_slate" }),
  card("5b3", "switch-nameplate", [0.35, 2.44, -5.515], SOUTH, ALONG_X, [1.0, 0.12], level("STATIC_cellar_mobile_pbr_brass", "sign"),
    "doc_1907_dynamo_chart_001: EDISON TYPE-H BIPOLAR, 115 V D.C."),
  ...WESTON_GAUGES.xs.flatMap((x) => [
    card("5b3", "weston-dial-dead", [x, WESTON_GAUGES.y, GAUGE_FACE_Z], SOUTH, ALONG_X, [0.52, 0.52], prop("westonGaugeParts", "glass"),
      "bark_act3_1907_cliff_008: the dials before the bus is live, needles low.", BEFORE_P04, { shape: "disc", find: "cliff1907_dynamo_gauges" }),
    card("5b3", "weston-dial-live", [x, WESTON_GAUGES.y, GAUGE_FACE_Z], SOUTH, ALONG_X, [0.52, 0.52], prop("westonGaugeParts", "glass"),
      "bark_act3_1907_cliff_008: both needles settled squarely on 115 volts.", AFTER_P04, { shape: "disc", find: "cliff1907_dynamo_gauges" }),
  ]),
  card("5b3", "dynamo-plate-no1", [-2.8, 0.12, 1.35], SOUTH, ALONG_X, [0.22, 0.08], level("STATIC_cellar_mobile_pbr_paintedTimber_3e4a44", "casing"),
    "act3_1907_dynamo_001: DYNAMO A on the seaward bedplate."),
  card("5b3", "dynamo-plate-no2", [2.8, 0.12, 1.35], SOUTH, ALONG_X, [0.22, 0.08], level("STATIC_cellar_mobile_pbr_paintedTimber_3e4a44", "casing"),
    "act3_1907_dynamo_001: DYNAMO B on the landward bedplate."),
  card("5b3", "seacave-board", [-6.815, 1.7, -3.4], EAST, AGAINST_Z, [0.6, 0.3], level("STATIC_cellar_mobile_pbr_paintedTimber_e8dcc4", "sign"),
    "bark_act3_1907_cliff_012: the hand-painted warning over the sea-cave stair door."),
];

/** The cards of one zone, or all of them. */
export function cliff1907Cards(zone?: Cliff1907FindZone): readonly Cliff1907Card[] {
  return zone ? CLIFF_1907_CARDS.filter((entry) => entry.zone === zone) : CLIFF_1907_CARDS;
}

/** Width and height of a card: its tile fitted inside the support outline, 1 mm in from every edge. */
export function cardSize(entry: Pick<Cliff1907Card, "tile" | "size">): readonly [number, number] {
  const [, , w, h] = rectOf(entry.tile);
  const aspect = w / h;
  const width = entry.size[0] - 0.002, height = entry.size[1] - 0.002;
  return width / height > aspect ? [height * aspect, height] : [width, width / aspect];
}

const vec = (v: XYZ) => new THREE.Vector3(...v);
export function cardNormal(entry: Pick<Cliff1907Card, "normal">): THREE.Vector3 {
  return vec(entry.normal).normalize();
}
/** Zone-local centre of the drawn card (0.5 mm out from the support). */
export function cardCentre(entry: Pick<Cliff1907Card, "centre" | "normal">): THREE.Vector3 {
  return vec(entry.centre).addScaledVector(cardNormal(entry), 0.0005);
}
function cardAxes(entry: Cliff1907Card) {
  const n = cardNormal(entry);
  const u = vec(entry.u).normalize();
  return { n, u, up: n.clone().cross(u).normalize() };
}

/**
 * Zone-local test points of a card. A rectangle: its corners lower left, lower right, upper left,
 * upper right. A disc: four rim points (left, right, bottom, top).
 */
export function cliff1907CardCorners(entry: Cliff1907Card): THREE.Vector3[] {
  const [w, h] = cardSize(entry);
  const { u, up } = cardAxes(entry);
  const centre = cardCentre(entry);
  const offsets = entry.shape === "disc"
    ? ([[-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5]] as const)
    : ([[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const);
  return offsets.map(([x, y]) => centre.clone().addScaledVector(u, x * w).addScaledVector(up, y * h));
}

/** UV rectangle of a tile (bottom-origin UVs of the flipped atlas), half a texel in from every edge. */
export function tileUv(tile: Cliff1907Tile) {
  const [left, top, width, height] = rectOf(tile);
  return {
    u0: (left + 0.5) / cliff1907Atlas.atlasWidth, u1: (left + width - 0.5) / cliff1907Atlas.atlasWidth,
    v0: 1 - (top + height - 0.5) / cliff1907Atlas.atlasHeight, v1: 1 - (top + 0.5) / cliff1907Atlas.atlasHeight,
  };
}

/** Segments around a disc card (the dial faces and the projected picture). */
const DISC_SEGMENTS = { small: 24, large: 48 } as const;

/** Vertices of one card in card-local (x along u, y along up) with tile UVs. */
function cardOutline(entry: Cliff1907Card): { readonly points: [number, number][]; readonly triangles: [number, number, number][] } {
  const [w, h] = cardSize(entry);
  if (entry.shape !== "disc") {
    return { points: [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]], triangles: [[0, 1, 2], [2, 1, 3]] };
  }
  const radius = Math.min(w, h) / 2;
  const segments = radius > 0.5 ? DISC_SEGMENTS.large : DISC_SEGMENTS.small;
  const outer = new THREE.Shape();
  outer.absarc(0, 0, radius, 0, Math.PI * 2, false);
  if (entry.hole) {
    const hole = new THREE.Path();
    hole.absarc(entry.hole.at[0], entry.hole.at[1], entry.hole.radius, 0, Math.PI * 2, true);
    outer.holes.push(hole);
  }
  const { shape, holes } = outer.extractPoints(segments);
  const contour = shape.map((p) => [p.x, p.y] as [number, number]);
  const holePoints = holes.map((path) => path.map((p) => [p.x, p.y] as [number, number]));
  const faces = THREE.ShapeUtils.triangulateShape(contour.map(([x, y]) => new THREE.Vector2(x, y)),
    holePoints.map((path) => path.map(([x, y]) => new THREE.Vector2(x, y))));
  return { points: [...contour, ...holePoints.flat()], triangles: faces.map(([a, b, c]) => [a!, b!, c!]) };
}

/** One merged geometry for a list of cards (zone-local). */
export function makeCliff1907Cards(cards: readonly Cliff1907Card[]): THREE.BufferGeometry {
  const vertices: number[] = [], uv: number[] = [], normals: number[] = [], indices: number[] = [];
  for (const entry of cards) {
    const base = vertices.length / 3;
    const { u0, u1, v0, v1 } = tileUv(entry.tile);
    const { n, u, up } = cardAxes(entry);
    const centre = cardCentre(entry);
    const [w, h] = cardSize(entry);
    const size = entry.shape === "disc" ? Math.min(w, h) : 0;
    const { points, triangles } = cardOutline(entry);
    for (const [x, y] of points) {
      const p = centre.clone().addScaledVector(u, x).addScaledVector(up, y);
      vertices.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      const fx = entry.shape === "disc" ? x / size + 0.5 : x / w + 0.5;
      const fy = entry.shape === "disc" ? y / size + 0.5 : y / h + 0.5;
      uv.push(u0 + (u1 - u0) * fx, v0 + (v1 - v0) * fy);
    }
    for (const [a, b, c] of triangles) {
      // Keep every face front-facing along the card normal.
      const pa = new THREE.Vector2(...points[a]!), pb = new THREE.Vector2(...points[b]!), pc = new THREE.Vector2(...points[c]!);
      const ccw = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x) > 0;
      indices.push(base + a, base + (ccw ? b : c), base + (ccw ? c : b));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** Triangles a card draws. */
export function cardTriangles(entry: Cliff1907Card): number {
  return cardOutline(entry).triangles.length;
}

/** One decal atlas texture for all three 1907 zones (Laptop and Ultra can mount several zones' props at once). */
const sharedAtlas: { texture: THREE.Texture | null; loaded: boolean; users: number; waiting: Set<() => void> } =
  { texture: null, loaded: false, users: 0, waiting: new Set() };

/** The decal atlas, or null until it has loaded (a failed fetch leaves the rooms without their painted labels). */
export function useCliff1907Atlas(enabled = true): THREE.Texture | null {
  const [atlas, setAtlas] = useState<THREE.Texture | null>(sharedAtlas.loaded ? sharedAtlas.texture : null);
  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    const ready = () => setAtlas(sharedAtlas.texture);
    sharedAtlas.users += 1;
    if (!sharedAtlas.texture) {
      const texture = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}${ATLAS_URL}`,
        () => {
          sharedAtlas.loaded = true;
          for (const notify of sharedAtlas.waiting) notify();
        }, undefined, () => {});
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      sharedAtlas.texture = texture;
    }
    if (sharedAtlas.loaded) ready(); else sharedAtlas.waiting.add(ready);
    return () => {
      sharedAtlas.waiting.delete(ready);
      sharedAtlas.users -= 1;
      if (sharedAtlas.users === 0) {
        sharedAtlas.texture?.dispose();
        Object.assign(sharedAtlas, { texture: null, loaded: false });
      }
    };
  }, [enabled]);
  return enabled ? atlas : null;
}

/** One unshadowed draw of every painted card in the zone that the story shows now (every tier). */
export function Cliff1907FindCards({ zone }: { zone: Cliff1907FindZone; graphicsTier: GraphicsTierId }): ReactElement | null {
  const atlas = useCliff1907Atlas();
  const shownKey = useGameStore((state) => CLIFF_1907_CARDS.map((entry, i) => entry.zone === zone && storyGateOpen(state.progress, entry.gate) ? i : -1)
    .filter((i) => i >= 0).join(","));
  const geometry = useMemo(() => makeCliff1907Cards(shownKey ? shownKey.split(",").map((i) => CLIFF_1907_CARDS[Number(i)]!) : []), [shownKey]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (!atlas || !shownKey) return null;
  return (
    <mesh name={`cliff1907-painted-cards-${zone}`} geometry={geometry} userData={{ skipWorldUv: true }}>
      <meshLambertMaterial map={atlas} emissive="white" emissiveMap={atlas} emissiveIntensity={0.11}
        alphaTest={0.45} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

// ------------------------------------------------------------------------------------------- GPU
export const NO_GPU: ZoneGpuDescriptor["mobile"] = {
  pointLights: [], nonInstancedTriangles: 0, nonInstancedDrawCalls: 0, instancedMeshes: [], shadowCasterCount: 0, shadowPassTrianglesPerLight: 0,
};
/** Every card in the zone counted as if shown at once: its triangles, one draw (every tier). */
export function cliff1907CardsGpu(zone: Cliff1907FindZone): ZoneGpuDescriptor {
  const cards = cliff1907Cards(zone);
  const tier = { ...NO_GPU, pointLights: [], instancedMeshes: [],
    nonInstancedTriangles: cards.reduce((sum, entry) => sum + cardTriangles(entry), 0), nonInstancedDrawCalls: cards.length ? 1 : 0 };
  return { mobile: tier, laptop: { ...tier }, ultra: { ...tier } };
}

/** Sum of descriptors (zone props built from several components). */
export function addGpu(...parts: readonly ZoneGpuDescriptor[]): ZoneGpuDescriptor {
  const sum = (tier: keyof ZoneGpuDescriptor) => parts.reduce<ZoneGpuDescriptor["mobile"]>((total, part) => ({
    ...total,
    nonInstancedTriangles: total.nonInstancedTriangles + part[tier].nonInstancedTriangles,
    nonInstancedDrawCalls: total.nonInstancedDrawCalls + part[tier].nonInstancedDrawCalls,
  }), { ...NO_GPU });
  return { mobile: sum("mobile"), laptop: sum("laptop"), ultra: sum("ultra") };
}

/** A descriptor with the same cost on every tier (one batch list counted from real geometry). */
export function flatGpu(triangles: number, drawCalls: number): ZoneGpuDescriptor {
  const tier = { ...NO_GPU, pointLights: [], instancedMeshes: [], nonInstancedTriangles: triangles, nonInstancedDrawCalls: drawCalls };
  return { mobile: tier, laptop: { ...tier }, ultra: { ...tier } };
}

/** Triangles of a geometry (indexed or not). */
export function trianglesOf(geometry: THREE.BufferGeometry): number {
  return (geometry.index?.count ?? geometry.getAttribute("position").count) / 3;
}
