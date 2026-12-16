import { useEffect, useMemo, useState, type ReactElement } from "react";
import * as THREE from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { ItemId } from "../../contracts/items.js";
import type { EvidenceId } from "../../data/examine/evidence.js";
import wharfAtlas from "../../data/finds/wharf-atlas.json";
import { CHOWDER_RUSH_NODE, DANTE_CONFRONTED_NODE, FOG_BELL_SNOOP_NODE, WHARF_STORY_NODES, type WharfFindZone } from "../../data/finds/wharf.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";
import type { HotspotAnchor3D, StoryGate } from "../types.js";

/**
 * Fisherman's Wharf finds manifest (zone-local metres, the frame of each zone's hotspots). Every
 * find and every painted card says what it physically rests on (`support`), the line that names
 * it (`says`) and when the story reveals it (`gate`). `tests/find-standard-wharf.test.ts` ray-casts
 * each card against `level_3_wharf.glb` and walks the whole story against every gate;
 * `docs/specs/wharf-finds-manifest.md` has the audit.
 *
 * Painted cards only for flat things (labels, plaques, signs, pages, a chart under glass). Each
 * card lies 0.5 mm proud of a support plane measured by the geometry lane
 * (`wharf-geometry/HANDOFF.md`, flat decal supports), inside its outline with a 1 mm margin.
 * Things with depth are glb story nodes (`src/data/finds/wharf.ts`) or React props
 * (`WharfOracle.tsx`, `WharfStoryProps.tsx`). Cards are one merged draw per zone on Laptop and
 * Ultra and are skipped on Mobile (the Mobile tier keeps its draw-call headroom).
 */

type XYZ = readonly [number, number, number];
export type WharfTile = keyof typeof wharfAtlas.tiles;
/** Interior pixel rectangle of a tile: left, top, width, height from the atlas's upper left. */
const rectOf = (tile: WharfTile) => wharfAtlas.tiles[tile].rect as unknown as readonly [number, number, number, number];

/** What a find or card physically rests on: a glb object (`level`), a glb story node (`model`) or a React prop. */
export interface WharfSupport {
  readonly on: "level" | "model" | "prop";
  /** Level script object or builder, story node name, or React mesh name. */
  readonly object: string;
  readonly kind: "table-top" | "floor" | "wall" | "casing" | "canvas" | "sign" | "page" | "hardware" | "glass";
}
const level = (object: string, kind: WharfSupport["kind"]): WharfSupport => ({ on: "level", object, kind });
const model = (object: keyof typeof WHARF_STORY_NODES, kind: WharfSupport["kind"]): WharfSupport => ({ on: "model", object, kind });
const prop = (object: string, kind: WharfSupport["kind"]): WharfSupport => ({ on: "prop", object, kind });

/** There from the first visit (the arrival on the Wharf in Act II). */
export const FROM_ARRIVAL: StoryGate = {};
const SNOOP: StoryGate = { requiredNodeIds: [FOG_BELL_SNOOP_NODE] };
const MET_OTIS: StoryGate = { condition: { requiredFlags: ["met_otis_kowalski"] } };
const ORACLE_OPEN: StoryGate = { condition: { requiredFlags: ["solved_puzzle_18_hacked_oracle"] } };
const ALLIED: StoryGate = { condition: { requiredFlags: ["dante_allied_for_alcatraz"] } };
const VAULT_OPEN: StoryGate = { condition: { requiredFlags: ["passage_3e_wharf_sheave_vault_open"] } };

// ------------------------------------------------------------------------------------------- finds
export interface WharfFind {
  readonly zone: WharfFindZone;
  /** The hotspot spot: on the object's front, clear of its collider. */
  readonly position: XYZ;
  /** Out of the object's front: the side the player clicks from. */
  readonly normal: XYZ;
  readonly halfAngleDeg?: number;
  readonly radius: number;
  readonly item?: ItemId;
  readonly support: WharfSupport;
  /** The line (id and words) that names this thing; the room has to match it. */
  readonly says: string;
  /** When the story reveals the object. */
  readonly gate: StoryGate;
  /** A stricter gate for the hotspot alone (the object is staged before it can be used). */
  readonly hotspotGate?: StoryGate;
}

export const WHARF_FINDS = {
  // ---------------------------------------------------------------- 3a cable car turnaround
  item_otis_substation_wrench: { zone: "3a", position: [-5.11, 1.035, -2.46], normal: [1, 0, 0], radius: 1.6, item: "item_otis_substation_wrench",
    support: model("WharfSubstationWrench", "table-top"), says: "act2_otis_014: the insulated substation wrench, the bell-rhythm prize.",
    gate: WHARF_STORY_NODES.WharfSubstationWrench },
  item_brass_bell_charm: { zone: "3a", position: [4.69, 1.10, -1.0], normal: [-1, 0, 0], radius: 1.6, item: "item_brass_bell_charm",
    support: model("WharfBellCharm", "casing"), says: "bark_act2_turnaround_004: a gleaming bell charm in the prize case.",
    gate: WHARF_STORY_NODES.WharfBellCharm, hotspotGate: { ...MET_OTIS, untilAcquired: "item_brass_bell_charm" } },
  wharf_substation_wire_schedule: { zone: "3a", position: [-5.2, 0.998, -3.0], normal: [1, 0, 0], radius: 1.6,
    support: model("WharfOtisJournal", "table-top"), says: "doc_2026_otis_journal_001: the mechanic's log with the 600-volt switching order.",
    gate: WHARF_STORY_NODES.WharfOtisJournal },
  wharf_bell_contest_plaque: { zone: "3a", position: [4.40, 1.316, -1.0], normal: [-1, 0, 0], radius: 1.8,
    support: level("bell_contest_plaque", "casing"), says: "bark_act2_turnaround_004: the bell-ringing champion's plaque over the prize case.",
    gate: FROM_ARRIVAL },
  // ---------------------------------------------------------------- 3b Pier 43 boardwalk
  item_coco_fog_crisp_bar: { zone: "3b", position: [-5.30, 1.122, -0.55], normal: [0, 0, 1], radius: 1.6, item: "item_coco_fog_crisp_bar",
    support: model("WharfCocoFogBar", "table-top"), says: "act2_dante_018: take a snack bar off the counter.",
    gate: WHARF_STORY_NODES.WharfCocoFogBar },
  item_silver_wharf_quarters: { zone: "3b", position: [-4.88, 1.108, -0.515], normal: [0, 0, 1], radius: 1.6, item: "item_silver_wharf_quarters",
    support: model("WharfQuarterRoll", "table-top"), says: "act2_dante_027: a roll of vintage Wharf silver quarters out of the tip jar.",
    gate: WHARF_STORY_NODES.WharfQuarterRoll },
  wharf_fog_bell_delivery_post: { zone: "3b", position: [-4.34, 1.45, -6.44], normal: [0.707107, 0, 0.707107], radius: 2.0,
    support: level("fog_bell_delivery_plate", "casing"), says: "bark_act2_wharf_007: the bronze delivery bell at the end of Pier 43.",
    gate: FROM_ARRIVAL },
  clue_bay_shoal_radar_vectors: { zone: "3b", position: [5.6, 1.30, -0.585], normal: [0, 0, 1], radius: 1.8,
    support: level("charter_radar_easel", "casing"), says: "doc_2026_alcatraz_radar_chart_001: the laminated shoal-and-radar chart on the charter easel.",
    gate: ALLIED },
  // ---------------------------------------------------------------- 3c penny arcade
  item_otis_cabinet_hex_key: { zone: "3c", position: [-1.32, 0.668, -2.36], normal: [0, 0, 1], radius: 1.7, item: "item_otis_cabinet_hex_key",
    support: model("WharfOtisHexKey", "table-top"), says: "act2_oracle_016: the brass cabinet hex key, left on the stool.",
    gate: WHARF_STORY_NODES.WharfOtisHexKey },
  item_artifact_sea_cliff_ring: { zone: "3c", position: [0.0, 0.40, -2.39], normal: [0, 0, 1], radius: 1.7, item: "item_artifact_sea_cliff_ring",
    support: prop("prop-golden_gate_oracle", "table-top"), says: "act3_oracle_003: the Sea-Cliff Ring behind the five brass cams.",
    gate: { ...ORACLE_OPEN, untilAcquired: "item_artifact_sea_cliff_ring" } },
  clue_oracle_edge_ai_board_serial: { zone: "3c", position: [0.42, 0.712, -2.465], normal: [0, 0, 1], radius: 1.8,
    support: prop("oracleBoardParts", "hardware"), says: "doc_2026_oracle_pcb_001: the neural board bolted beside the cam train.",
    gate: ORACLE_OPEN },
  clue_automaton_cloned_voice_warning: { zone: "3c", position: [0.0, 1.72, -2.52], normal: [0, 0, 1], radius: 1.8,
    support: prop("prop-golden_gate_oracle", "hardware"), says: "act2_oracle_009: a real-time voice clone behind the glass, wired into her brass throat horn.",
    gate: { condition: { requiredFlags: ["witnessed_oracle_cloned_voice"] } } },
  // ---------------------------------------------------------------- 3d chandlery office
  clue_ais_marina_sdr_spoofer_log: { zone: "3d", position: [0.92, 0.99, -1.03], normal: [0, 0, 1], radius: 1.8,
    support: model("WharfHarborBinder", "table-top"), says: "doc_2026_dante_ais_log_001: the binder of impossible forty-two-knot AIS tracks.",
    gate: SNOOP },
  clue_ship_watch_bells_cipher: { zone: "3d", position: [0.88, 1.62, -6.62], normal: [0, 0, 1], radius: 1.8,
    support: model("WharfWatchBellFrame", "wall"), says: "act4_deepfake_002: a harbor watch-bell log beside the clipper painting.",
    gate: SNOOP },
  item_cloned_voicemail_microcassette: { zone: "3d", position: [2.2, 1.56, -6.47], normal: [0, 0, 1], radius: 1.7, item: "item_cloned_voicemail_microcassette",
    support: prop("PZLSTAND_puzzle_21_clipper_ship_safe", "table-top"), says: "Puzzle 21: the 1:30 AM harbor dispatch tape in the open safe.",
    gate: { condition: { requiredFlags: ["solved_puzzle_21_clipper_safe"] }, untilAcquired: "item_cloned_voicemail_microcassette" } },
  // ---------------------------------------------------------------- 3e cable sheave vault
  item_rogue_lora_transceiver: { zone: "3e", position: [-5.60, 1.34, -0.95], normal: [1, 0, 0], radius: 1.75, item: "item_rogue_lora_transceiver",
    support: model("WharfLoRaTransceiver", "hardware"), says: "bark_act2_vault_003: the matte-black 915-megahertz LoRa relay on the rack.",
    gate: WHARF_STORY_NODES.WharfLoRaTransceiver },
  item_pier43_fog_bell_mallet: { zone: "3e", position: [2.8, 0.70, 3.60], normal: [0, 1, 0], radius: 1.75, item: "item_pier43_fog_bell_mallet",
    support: model("WharfFogBellMallet", "table-top"), says: "act2_vault_006: the leather-wrapped fog-bell striker by the rowboat mooring.",
    gate: WHARF_STORY_NODES.WharfFogBellMallet },
  clue_substation_lora_wiretap: { zone: "3e", position: [-5.60, 1.49, -1.0], normal: [1, 0, 0], radius: 1.8,
    support: level("busbar_rack", "hardware"), says: "act2_vault_005: the LoRa tap siphoning traction power off feeder #402-DC.",
    gate: { condition: { requiredFlags: ["solved_puzzle_02_substation_sheave"] } } },
} as const satisfies Partial<Record<EvidenceId, WharfFind>>;
export type WharfFindId = keyof typeof WHARF_FINDS;
const finds: Record<WharfFindId, WharfFind> = WHARF_FINDS;

/** Gates that `requiredNodeIds`/`condition`/`retireWhen` on a hotspot can carry (`untilAcquired` is the item rule itself). */
function hotspotGateFields(gate: StoryGate): Pick<HotspotAnchor3D, "condition" | "retireWhen" | "requiredNodeIds"> {
  return {
    ...(gate.condition ? { condition: gate.condition } : {}),
    ...(gate.retireWhen ? { retireWhen: gate.retireWhen } : {}),
    ...(gate.requiredNodeIds ? { requiredNodeIds: gate.requiredNodeIds } : {}),
  };
}

/**
 * A find's spot for its hotspot: the front of the object, answering only from that side, with
 * the find's story gate. A hotspot that sets its own `condition` must still include the find's.
 */
export function wharfFindAnchor(id: WharfFindId): Pick<HotspotAnchor3D,
  "position" | "markerPosition" | "interactionRadiusMeters" | "facing" | "condition" | "retireWhen" | "requiredNodeIds"> {
  const { position, normal, radius, gate, hotspotGate, halfAngleDeg } = finds[id];
  const upward = normal[0] === 0 && normal[2] === 0;
  return {
    position, markerPosition: position, interactionRadiusMeters: radius,
    ...(upward ? {} : { facing: { normal, halfAngleDeg: halfAngleDeg ?? 75 } }),
    ...hotspotGateFields(hotspotGate ?? gate),
  };
}

// ------------------------------------------------------------------------------------------- cards
/**
 * A flat painted card on a measured support plane. `centre` is on the plane; the card is drawn
 * 0.5 mm out along `normal`. `u` runs left to right as the card is read and `normal x u` is up.
 * `size` is the support's usable outline along `u` and up; the tile is fitted inside it, aspect
 * kept, with a 1 mm margin. `crop` uses part of the tile (the two pages of a spread).
 */
export interface WharfCard {
  readonly zone: WharfFindZone;
  readonly tile: WharfTile;
  readonly centre: XYZ;
  readonly normal: XYZ;
  readonly u: XYZ;
  readonly size: readonly [number, number];
  /** Part of the tile, as fractions [left, right, top, bottom] (the two pages of a spread). */
  readonly crop?: readonly [number, number, number, number];
  /** Width over height of a picture that is not an atlas tile (the radar chart's own plate). */
  readonly aspect?: number;
  readonly support: WharfSupport;
  readonly says: string;
  readonly gate: StoryGate;
  /** The evidence plate this card shows, when it is a find's own painted face. */
  readonly find?: WharfFindId;
}
const card = (zone: WharfFindZone, tile: WharfTile, centre: XYZ, normal: XYZ, u: XYZ, size: readonly [number, number],
  support: WharfSupport, says: string, gate: StoryGate = FROM_ARRIVAL, extra: Partial<WharfCard> = {}): WharfCard =>
  ({ zone, tile, centre, normal, u, size, support, says, gate, ...extra });

/** The neural board's face (3 mm board on 3 mm stand-offs over the apron at z -2.48, `WharfOracle.tsx`). */
export const ORACLE_BOARD_FACE_Z = -2.48 + 0.006;

const EAST: XYZ = [1, 0, 0], WEST: XYZ = [-1, 0, 0], SOUTH: XYZ = [0, 0, 1], UP: XYZ = [0, 1, 0];
const ALONG_X: XYZ = [1, 0, 0], ALONG_Z: XYZ = [0, 0, 1], AGAINST_Z: XYZ = [0, 0, -1];

export const WHARF_CARDS: readonly WharfCard[] = [
  // 3a: the champion's plaque over the prize case, the vault hatch collar, the journal spread, the arcade's street fascia.
  card("3a", "bell_contest_plaque", [4.409, 1.316, -1.0], WEST, ALONG_Z, [0.42, 0.192], level("bell_contest_plaque", "casing"),
    "bark_act2_turnaround_004: the Union Square bell-ringing champion's plaque.", FROM_ARRIVAL, { find: "wharf_bell_contest_plaque" }),
  card("3a", "hatch_collar_plate", [2.9875, 0.013, 4.89], UP, ALONG_Z, [0.66, 0.255], level("substation_hatch_collar_plate", "floor"),
    "bark_act2_turnaround_003: the stamped collar of the substation hatch."),
  // The log lies open at the back of the bench, spine across, read from the bench front: far page on top.
  card("3a", "otis_journal_page", [-5.283, 0.992, -3.01], UP, AGAINST_Z, [0.392, 0.148], model("WharfOtisJournal", "page"),
    "doc_2026_otis_journal_001: the upper page of the switching schedule.", MET_OTIS, { crop: [0, 1, 0, 0.5], find: "wharf_substation_wire_schedule" }),
  card("3a", "otis_journal_page", [-5.117, 0.992, -3.01], UP, AGAINST_Z, [0.392, 0.148], model("WharfOtisJournal", "page"),
    "doc_2026_otis_journal_001: the lower page of the switching schedule.", MET_OTIS, { crop: [0, 1, 0.5, 1], find: "wharf_substation_wire_schedule" }),
  card("3a", "arcade_fascia_sign", [-24.0, 3.025, -9.65], SOUTH, ALONG_X, [11.98, 0.53], level("arcade_sign", "sign"),
    "The penny arcade's street fascia, seen from the turnaround."),
  // 3b: chowder stand boards, the delivery plate on the fog-bell post, the crate stencil, the three storefront fascias.
  card("3b", "ferry_arch_sign", [0, 6.975, -8.98], SOUTH, ALONG_X, [5.2, 0.85], level("ferry_arch", "sign"), "The Pier 43 ferry arch cartouche."),
  card("3b", "chowder_menu_board", [-6.7, 2.175, -1.58], SOUTH, ALONG_X, [1.2, 0.45], level("chowder_stand", "sign"),
    "bark_act2_wharf_002: the chowder and sourdough menu board."),
  ...[-0.22, 0, 0.22].map((dx) => card("3b", "chowder_order_ticket", [-5.81 + dx, 1.2225, -0.515], SOUTH, ALONG_X, [0.22, 0.165],
    level("chowder_stand", "page"), "bark_act2_wharf_003: clipped order tickets on the pass rail.")),
  card("3b", "chowder_help_wanted", [-6.92, 1.99, -0.604], SOUTH, ALONG_X, [0.652, 0.4], level("chowder_stand", "page"),
    "bark_act2_wharf_005: the HELP WANTED card pinned on the cork board."),
  card("3b", "fog_bell_delivery_plate", [-4.35575, 1.45, -6.45575], [0.707107, 0, 0.707107], [0.707107, 0, -0.707107], [0.196, 0.164],
    level("fog_bell_delivery_plate", "casing"), "bark_act2_wharf_007: the night-delivery code stamped under the fog bell.", FROM_ARRIVAL,
    { find: "wharf_fog_bell_delivery_post" }),
  card("3b", "crate_white_squirrel_stencil", [4.257339, 0.36, -3.24201], [0.139173, 0, 0.990268], [0.990268, 0, -0.139173], [0.82, 0.454],
    level("shipping_crate_stencil", "casing"), "bark_act2_wharf_008: the 1854 assay stencil on the pine crate."),
  card("3b", "arcade_fascia_sign", [-11.65, 3.15, -0.2], EAST, AGAINST_Z, [3.18, 0.48], level("arcade_sign_e", "sign"),
    "The penny arcade's pier-side fascia."),
  card("3b", "chandlery_fascia_sign", [11.66, 3.44, -1.1], WEST, ALONG_Z, [4.38, 0.58], level("chn_sign", "sign"),
    "The chandlery's pier-side fascia."),
  // 3c: the Oracle's provenance plate, the calliope nameplate, the mutoscope and pennant-pitch marquees, the board's label.
  card("3c", "oracle_provenance_plate", [0, 0.69, -2.466], SOUTH, ALONG_X, [0.52, 0.12], level("oracle_provenance_plate", "casing"),
    "The 1907 maker's plate on the Oracle's mahogany apron."),
  card("3c", "calliope_plate", [-5.2, 1.6, -1.935], SOUTH, ALONG_X, [0.7, 0.18], level("steam_calliope_nameplate", "casing"),
    "bark_act2_arcade_001: the Cliff House calliope's nameplate."),
  // The viewer hood stands 18 mm proud of the marquee's lowest 2 cm: the card keeps above it.
  card("3c", "mutoscope_marquee", [4.8, 1.61, -1.518], SOUTH, ALONG_X, [0.466, 0.22], level("mutoscope_marquee", "sign"),
    "bark_act2_arcade_002: the Seal Rocks and Sutro Baths reel card."),
  card("3c", "baseball_pitch_marquee", [-2.18, 1.925, -3.007], SOUTH, ALONG_X, [0.68, 0.17], level("pennant_pitch_marquee_and_target", "sign"),
    "act3_otis_001: the 1912 baseball pitch machine's marquee."),
  card("3c", "oracle_pcb_label", [0.42, 0.712, ORACLE_BOARD_FACE_Z], SOUTH, ALONG_X, [0.118, 0.078], prop("oracleBoardParts", "hardware"),
    "doc_2026_oracle_pcb_001: the silkscreen on the neural board.", ORACLE_OPEN, { find: "clue_oracle_edge_ai_board_serial" }),
  // 3d: the AIS chart under the table glass and the framed watch-bell log (the clipper canvas and dial face are on WharfStoryProps).
  card("3d", "ais_chart_surface", [-0.335, 0.952, -1.2], UP, ALONG_X, [1.69, 1.3], level("chn_ais_chart_plate", "glass"),
    "bark_act4_chandlery_002: the backlit SF Bay AIS chart on the table.", SNOOP, { find: "clue_ais_marina_sdr_spoofer_log" }),
  card("3d", "watch_bell_log_framed", [0.88, 1.62, -6.657], SOUTH, ALONG_X, [0.428, 0.466], model("WharfWatchBellFrame", "page"),
    "act4_deepfake_002: the framed 1851 watch-bell log.", SNOOP, { find: "clue_ship_watch_bells_cipher" }),
  // 3e: the danger sign on the busbar cage.
  card("3e", "busbar_danger_sign", [-5.29, 2.04, -1.8], EAST, AGAINST_Z, [0.92, 0.24], level("busbar_rack", "sign"),
    "bark_act2_vault_002: DANGER, 600 VOLTS DC TRACTION BUS."),
];

/** Width and height of a card: its tile fitted inside the support outline, 1 mm in from every edge. */
export function cardSize(card: Pick<WharfCard, "tile" | "size" | "crop" | "aspect">): readonly [number, number] {
  const [, , w, h] = rectOf(card.tile);
  const [x0, x1, y0, y1] = card.crop ?? [0, 1, 0, 1];
  const aspect = card.aspect ?? (w * (x1 - x0)) / (h * (y1 - y0));
  const width = card.size[0] - 0.002, height = card.size[1] - 0.002;
  return width / height > aspect ? [height * aspect, height] : [width, width / aspect];
}

const vec = (v: XYZ) => new THREE.Vector3(...v);
/** The card's painted side direction. */
export function cardNormal(card: Pick<WharfCard, "normal">): THREE.Vector3 {
  return vec(card.normal).normalize();
}
/** Zone-local centre of the drawn card (0.5 mm out from the support). */
export function cardCentre(card: Pick<WharfCard, "centre" | "normal">): THREE.Vector3 {
  return vec(card.centre).addScaledVector(cardNormal(card), 0.0005);
}
/** Zone-local corners, lower left, lower right, upper left, upper right. */
export function cardCorners(card: WharfCard): THREE.Vector3[] {
  const [w, h] = cardSize(card);
  const n = cardNormal(card);
  const u = vec(card.u).normalize();
  const up = n.clone().cross(u).normalize();
  const centre = cardCentre(card);
  return ([[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]] as const).map(([x, y]) =>
    centre.clone().addScaledVector(u, x * w).addScaledVector(up, y * h));
}

/** UV rectangle of a tile (bottom-origin UVs of the flipped atlas). */
export function tileUv(tile: WharfTile, crop: readonly [number, number, number, number] = [0, 1, 0, 1]) {
  const [left, top, width, height] = rectOf(tile);
  const [x0, x1, y0, y1] = crop;
  return {
    u0: (left + x0 * width + 0.5) / wharfAtlas.atlasWidth, u1: (left + x1 * width - 0.5) / wharfAtlas.atlasWidth,
    v0: 1 - (top + y1 * height - 0.5) / wharfAtlas.atlasHeight, v1: 1 - (top + y0 * height + 0.5) / wharfAtlas.atlasHeight,
  };
}

function makeCards(cards: readonly WharfCard[]): THREE.BufferGeometry {
  const vertices: number[] = [], uv: number[] = [], normals: number[] = [], indices: number[] = [];
  for (const entry of cards) {
    const base = vertices.length / 3;
    const { u0, u1, v0, v1 } = tileUv(entry.tile, entry.crop);
    const n = cardNormal(entry);
    cardCorners(entry).forEach((corner, i) => {
      vertices.push(corner.x, corner.y, corner.z);
      normals.push(n.x, n.y, n.z);
      uv.push(i % 2 ? u1 : u0, i >> 1 ? v1 : v0);
    });
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** One decal atlas texture for every Wharf zone (Laptop and Ultra mount all five zones' props at once). */
const sharedAtlas: { texture: THREE.Texture | null; loaded: boolean; users: number; waiting: Set<() => void> } =
  { texture: null, loaded: false, users: 0, waiting: new Set() };

/** The decal atlas, or null until it has loaded (a failed fetch leaves the rooms without their painted labels). */
export function useWharfAtlas(enabled = true): THREE.Texture | null {
  const [atlas, setAtlas] = useState<THREE.Texture | null>(sharedAtlas.loaded ? sharedAtlas.texture : null);
  useEffect(() => {
    if (!enabled || typeof document === "undefined") return;
    const ready = () => setAtlas(sharedAtlas.texture);
    sharedAtlas.users += 1;
    if (!sharedAtlas.texture) {
      const texture = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}${wharfAtlas.atlas.replace(/^\//, "")}`,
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

/** One unshadowed draw of every painted card in the zone that the story shows now. */
export function WharfFindCards({ zone, graphicsTier }: { zone: WharfFindZone; graphicsTier: GraphicsTierId }): ReactElement | null {
  const atlas = useWharfAtlas(graphicsTier !== "mobile");
  const shownKey = useGameStore((state) => WHARF_CARDS.map((entry, i) => entry.zone === zone && storyGateOpen(state.progress, entry.gate) ? i : -1)
    .filter((i) => i >= 0).join(","));
  const geometry = useMemo(() => makeCards(shownKey ? shownKey.split(",").map((i) => WHARF_CARDS[Number(i)]!) : []), [shownKey]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (graphicsTier === "mobile" || !atlas || !shownKey) return null;
  return (
    <mesh name={`wharf-painted-cards-${zone}`} geometry={geometry} userData={{ skipWorldUv: true }}>
      <meshLambertMaterial map={atlas} emissive="white" emissiveMap={atlas} emissiveIntensity={0.11}
        alphaTest={0.45} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

// ------------------------------------------------------------------------------------- radar chart
/**
 * The laminated shoal-and-radar chart on the charter easel (its own 1200 x 900 painted plate, not an
 * atlas tile), standing on the easel's lip (the lip's top is at 1.02 m).
 */
export const RADAR_CHART: WharfCard = card("3b", "ais_chart_surface", [5.6, 1.30, -0.595], SOUTH, ALONG_X, [0.9, 0.55],
  level("charter_radar_easel", "casing"), "doc_2026_alcatraz_radar_chart_001: the laminated radar vector chart on the easel.", ALLIED,
  { find: "clue_bay_shoal_radar_vectors", aspect: 1200 / 900 });

/** Shows once the charter captain has prepared it (`act5_ally_with_dante_at_pier43`). */
export function Pier43RadarChart(): ReactElement | null {
  const shown = useGameStore((state) => storyGateOpen(state.progress, RADAR_CHART.gate));
  const [map, setMap] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!shown || typeof document === "undefined") return;
    let active = true;
    const texture = new THREE.TextureLoader().load(
      `${import.meta.env.BASE_URL}assets/art/plates/docs/doc_2026_dante_alcatraz_shoal_radar_chart.webp`,
      (loaded) => { if (active) setMap(loaded); }, undefined, () => {});
    texture.colorSpace = THREE.SRGBColorSpace;
    return () => { active = false; texture.dispose(); };
  }, [shown]);
  if (!shown) return null;
  const [w, h] = cardSize(RADAR_CHART);
  const centre = cardCentre(RADAR_CHART);
  return (
    <mesh name="pier43-radar-chart" position={[centre.x, centre.y, centre.z]} userData={{ skipWorldUv: true }}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={map} color={map ? "#ffffff" : "#c9c4ad"} roughness={0.94} />
    </mesh>
  );
}

// ------------------------------------------------------------------------------------------- GPU
const NO_GPU: ZoneGpuDescriptor["mobile"] = {
  pointLights: [], nonInstancedTriangles: 0, nonInstancedDrawCalls: 0, instancedMeshes: [], shadowCasterCount: 0, shadowPassTrianglesPerLight: 0,
};
/** Every card in the zone could show at once: two triangles each, one draw (Laptop and Ultra only). */
export function wharfCardsGpu(zone: WharfFindZone, base: ZoneGpuDescriptor["mobile"] = NO_GPU): ZoneGpuDescriptor {
  const count = WHARF_CARDS.filter((entry) => entry.zone === zone).length;
  const painted = { ...base, pointLights: [], instancedMeshes: [],
    nonInstancedTriangles: base.nonInstancedTriangles + count * 2, nonInstancedDrawCalls: base.nonInstancedDrawCalls + (count ? 1 : 0) };
  return { mobile: { ...base, pointLights: [], instancedMeshes: [] }, laptop: painted, ultra: painted };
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

export { CHOWDER_RUSH_NODE, DANTE_CONFRONTED_NODE, FOG_BELL_SNOOP_NODE };
