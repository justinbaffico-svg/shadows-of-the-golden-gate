import type { ItemId } from "../../contracts/items.js";
import type { HotspotAnchor3D, StoryGate } from "../../scenes/types.js";
import type { StoryNodeSpec as HawthorneStoryNodeSpec } from "./hawthorne-house.js";

/**
 * Palace of Fine Arts story timing (owner rule, 2026-11-28: nothing is visible or clickable before
 * the story reveals it). Zone-local metres, Y up, in each zone's legacy frame (6a identity; 6b and
 * 6c rotated, see `level_6_palace.markers.json`).
 *
 * One set of gates serves the glb story nodes (`PALACE_STORY_NODES`, registered with the level),
 * the painted decals (`PalaceFindCards.tsx`), the story props (`PalaceStoryProps.tsx`) and every
 * hotspot on those objects (the zone files). `tests/find-standard-palace.test.ts` checks that the
 * three agree across the whole story; the audit is `docs/specs/palace-finds-manifest.md`.
 */

// ------------------------------------------------------------------------------------ story beats
export const P22_NODE = "act4_puzzle_22_deepfake_spectrogram";
/** Meeting the founder: she offers the searchlight job (the node id is kept for saves). */
export const MEET_NODE = "act4_palace_meet_mira_and_get_gobos";
export const COLLECT_GOBOS_NODE = "act4_palace_collect_scintillator_gobos";
export const INSPECT_CHART_NODE = "act4_palace_inspect_maybeck_chart";
export const P05_NODE = "act4_puzzle_05_keynote_searchlight_snoop_mira";
export const P23_NODE = "act4_puzzle_23_pythia_tensor_terminal";
export const INSPECT_PLINTHS_NODE = "act4_inspect_whispering_rotunda_plinths";
export const P12_NODE = "act4_puzzle_12_whispering_rotunda_resonance";
/** Taking the Sentinel Ring: the C9 ambush plays from this beat (C9.json trigger). */
export const CLAIM_RING_NODE = "act4_claim_sentinel_ring_and_drone_ambush";

const GOBOS: ItemId = "item_1915_scintillator_color_gobos";
const RING: ItemId = "item_artifact_sentinel_ring";

// ------------------------------------------------------------------------------------ gates
/** Neutral architecture, public signs and event dressing: there whenever the level is visited. */
export const FROM_ARRIVAL: StoryGate = {};
/** The founder's night keynote (her first talk and the staged enterprise exhibit). */
export const PALACE_NIGHT: StoryGate = { condition: { requiredFlags: ["time_is_night"] }, requiredNodeIds: [P22_NODE] };
/** She has offered the searchlight job: the chart and the crate are hers to point at. Durable (no night rule). */
export const MIRA_OFFER: StoryGate = { condition: { requiredFlags: ["met_mira_bellamy"] }, requiredNodeIds: [MEET_NODE] };
/** The crate of gobos on the console side shelf, until taken (or spent by an older save's P05). */
export const GOBOS_AVAILABLE: StoryGate = {
  ...MIRA_OFFER,
  untilAcquired: GOBOS,
  retireWhen: [{ requiredFlags: ["solved_puzzle_05_keynote_searchlight"] }],
};
/** The searchlight controls answer: gobos in hand, chart read, night, not yet solved. */
export const P05_OPERABLE: StoryGate = {
  condition: {
    requiredFlags: ["time_is_night", "met_mira_bellamy"],
    forbiddenFlags: ["solved_puzzle_05_keynote_searchlight"],
    requiredItems: [GOBOS],
    requiredClues: ["clue_maybeck_1915_color_notes"],
  },
  requiredNodeIds: [COLLECT_GOBOS_NODE, INSPECT_CHART_NODE],
};
/** The solved Scintillator colours, lit at night (white work light otherwise). */
export const P05_SOLVED_NIGHT: StoryGate = { condition: { requiredFlags: ["solved_puzzle_05_keynote_searchlight", "time_is_night"] } };
/** The VIP rack's guard shutter: down until the rehearsal pulls her onto the stage, gone for good after. */
export const VIP_GUARDED: StoryGate = { retireWhen: [{ requiredFlags: ["solved_puzzle_05_keynote_searchlight"] }] };
/** The rehearsal is on: the firewall face is live and the founder is at the podium mic. */
export const VIP_SNOOP: StoryGate = {
  condition: {
    requiredFlags: ["time_is_night", "snoop_mira_stage_rehearsal_active"],
    forbiddenFlags: ["snooped_mira_compute_terminal"],
  },
  requiredNodeIds: [P05_NODE],
};
/** The firewall is down: the decrypted logs stay on the screen (C8 reread). */
export const VIP_DECRYPTED: StoryGate = {
  condition: { requiredFlags: ["solved_puzzle_23_pythia_firewall", "snooped_mira_compute_terminal"] },
  requiredNodeIds: [P23_NODE],
};
/** After the emails name the rotunda: the plinth marks, bronze collars and the north socket. */
export const PLINTH_MARKS: StoryGate = {
  condition: {
    requiredFlags: ["solved_puzzle_23_pythia_firewall", "snooped_mira_compute_terminal"],
    requiredClues: ["clue_pythia_tessa_conspiracy_emails"],
  },
  requiredNodeIds: [P23_NODE],
};
/** The north socket device answers: marks read, chimes in hand, night, not yet solved. */
export const P12_OPERABLE: StoryGate = {
  condition: {
    requiredFlags: ["time_is_night", "solved_puzzle_23_pythia_firewall", "snooped_mira_compute_terminal"],
    forbiddenFlags: ["solved_puzzle_12_rotunda_resonance"],
    requiredItems: ["item_1915_brass_exposition_chimes"],
    requiredClues: ["clue_pythia_tessa_conspiracy_emails", "clue_weeping_maiden_plinth_inscriptions"],
  },
  requiredNodeIds: [INSPECT_PLINTHS_NODE],
};
/** The chord has opened the hatch: urn parked aside, chimes installed, chamber finds. */
export const PASSAGE_OPEN: StoryGate = {
  condition: { requiredFlags: ["passage_6c_palace_sub_plinth_open"] },
  requiredNodeIds: [P12_NODE],
};
/** The Sentinel Ring on its velvet cradle until it is taken (and never again after the snatch). */
export const RING_IN_CRADLE: StoryGate = {
  ...PASSAGE_OPEN,
  untilAcquired: RING,
  retireWhen: [
    { requiredFlags: ["culprit_snatched_sentinel_ring_at_palace"] },
    { requiredFlags: ["recovered_snatched_sentinel_ring"] },
  ],
};
/**
 * After the ambush: the snapped rotor, the boot scuffs and the empty cradle. Durable: the claim
 * beat stays complete after Act V clears the snatch flag.
 */
export const AMBUSH_AFTERMATH: StoryGate = { ...PASSAGE_OPEN, requiredNodeIds: [P12_NODE, CLAIM_RING_NODE] };

/** A hotspot that adds its own requirement on top of an object's gate (both must hold). */
export function withCondition(gate: StoryGate, extra: NonNullable<StoryGate["condition"]>): StoryGate {
  const base = gate.condition ?? {};
  const merge = <K extends "requiredFlags" | "forbiddenFlags" | "requiredItems" | "requiredClues">(key: K) =>
    [...new Set([...((base[key] ?? []) as string[]), ...((extra[key] ?? []) as string[])])];
  const condition = Object.fromEntries((["requiredFlags", "forbiddenFlags", "requiredItems", "requiredClues"] as const)
    .map(key => [key, merge(key)] as const).filter(([, list]) => list.length > 0));
  return { ...gate, condition: condition as StoryGate["condition"] };
}

/** Where the founder stands at the podium mic on the keynote stage (6a, deck y .75). */
export const PALACE_PODIUM_MARK = [0, 1.65, -4.6] as const;

// ------------------------------------------------------------------------------------ glb story nodes
export type PalaceZone = "6a" | "6b" | "6c";
export interface StoryNodeSpec extends Omit<HawthorneStoryNodeSpec, "zone"> {
  readonly zone: PalaceZone;
}

/**
 * The seven story-state nodes the level script exports on their own (`tools/blender/levels/
 * level_6_palace.py`; bounds in `~/personal/nancy-drew-lanes-logs/stills/palace-geometry/HANDOFF.md`).
 * `LevelGeometry` hides a node while its gate is closed; `PZLSTAND_*` nodes also hide while their
 * live puzzle model is mounted in their place.
 */
export const PALACE_STORY_NODES = {
  PalaceGoboCrate: {
    zone: "6a",
    description: "Reproduction crate of Red, Amber, Emerald and Cobalt glass gobos on the console side shelf (act4_mira_015).",
    hotspotIds: ["hotspot_6a_item_1915_scintillator_gobos"],
    ...GOBOS_AVAILABLE,
  },
  PalaceVipShutter: {
    zone: "6a",
    description: "The guard shutter over the VIP rack screen, down until the rehearsal (bark_act4_palace_005).",
    hotspotIds: ["hotspot_6a_backstage_compute_terminal"],
    ...VIP_GUARDED,
  },
  PZLSTAND_puzzle_23_pythia_tensor_firewall: {
    zone: "6a",
    description: "The idle firewall keypad and rails on the VIP rack screen, live during the rehearsal (act4_terminal_004).",
    hotspotIds: ["hotspot_6a_puzzle_23_tensor_firewall"],
    ...VIP_SNOOP,
    hiddenWhileMounted: "puzzle_23_pythia_tensor_firewall",
  },
  PZLSTAND_puzzle_05_keynote_rgb_searchlight: {
    zone: "6a",
    description: "The Scintillator control panel on the searchlight cabinet: idle from arrival (bark_act4_palace_003).",
    hotspotIds: ["hotspot_6a_puzzle_05_rgb_searchlight"],
    ...FROM_ARRIVAL,
    hiddenWhileMounted: "puzzle_05_keynote_rgb_searchlight",
  },
  PalaceAcousticCollars: {
    zone: "6b",
    description: "Four threaded bronze collars on the cardinal plinths (bark_act4_palace_011), revealed with the marks.",
    hotspotIds: ["hotspot_6b_plinth_chime_socket"],
    ...PLINTH_MARKS,
  },
  PZLSTAND_puzzle_12_whispering_rotunda_resonance: {
    zone: "6b",
    description: "The master socket and striker on the true north plinth (act4_rotunda_003), until the chord is struck.",
    hotspotIds: ["hotspot_6b_puzzle_12_rotunda_resonance"],
    ...PLINTH_MARKS,
    retireWhen: [{ requiredFlags: ["solved_puzzle_12_rotunda_resonance"] }],
    hiddenWhileMounted: "puzzle_12_whispering_rotunda_resonance",
  },
  PalaceChimesMounted: {
    zone: "6b",
    description: "The four 1915 chimes installed in their cardinal collars after the chord (act4_rotunda_005).",
    hotspotIds: [],
    ...PASSAGE_OPEN,
  },
} as const satisfies Readonly<Record<string, StoryNodeSpec>>;

export type PalaceStoryNodeName = keyof typeof PALACE_STORY_NODES;

// ------------------------------------------------------------------------------------ finds
/**
 * What a find physically rests on: a level script object (static batch or story node) or a React
 * prop in `src/scenes/loc6_palace/`. `model`: the find IS that glb story node.
 */
export interface Support {
  readonly on: "level" | "prop" | "model";
  readonly object: string;
  readonly kind: "table-top" | "floor" | "wall" | "casing" | "screen" | "plinth" | "statue" | "shelf" | "hardware" | "vehicle" | "rail" | "sign" | "banner";
}
export const level = (object: string, kind: Support["kind"]): Support => ({ on: "level", object, kind });
export const prop = (object: string, kind: Support["kind"]): Support => ({ on: "prop", object, kind });
export const model = (object: string, kind: Support["kind"]): Support => ({ on: "model", object, kind });

export interface Find {
  readonly zone: PalaceZone;
  /** The aim point: on the object's real face, a few centimetres proud of it. */
  readonly position: readonly [number, number, number];
  /** Out of the face the player must stand in front of. */
  readonly normal: readonly [number, number, number];
  readonly halfAngleDeg?: number;
  readonly radius: number;
  readonly item?: ItemId;
  readonly support: Support;
  /** The line (id and words) that names this thing; the room has to match it. */
  readonly says: string;
  readonly gate: StoryGate;
}

const n3 = (x: number, y: number, z: number): readonly [number, number, number] => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};
/** Maybeck's chart lies in the sloped tray beside the console (HANDOFF: backing centre and normal). */
export const CHART_CENTRE = [-4.6, 1.235, 2.135] as const;
export const CHART_NORMAL = n3(0, 0.3750086, 0.9270213);
const proud = (point: readonly number[], normal: readonly number[], by: number) =>
  [point[0]! + normal[0]! * by, point[1]! + normal[1]! * by, point[2]! + normal[2]! * by] as const;

/**
 * Every Palace find, keyed by its evidence id (clue, item or exhibit plate). Each one's hotspot
 * sits at `position` with the same gate (`palaceFindAnchor`).
 */
export const PALACE_FINDS = {
  // ------------------------------------------------------------------ 6a lagoon pavilion
  clue_maybeck_1915_color_notes: { zone: "6a", position: proud(CHART_CENTRE, CHART_NORMAL, .02), normal: CHART_NORMAL, radius: 2.0,
    support: level("PalaceMaybeckChartTray", "table-top"),
    says: "act4_mira_015 / bark_act4_palace_004: Maybeck's original Scintillator color chart beside the console.", gate: MIRA_OFFER },
  item_1915_scintillator_color_gobos: { zone: "6a", position: [-5.12, 1.19, 2.894], normal: [0, 0, 1], radius: 2.1, item: GOBOS,
    support: model("PalaceGoboCrate", "shelf"),
    says: "act4_mira_015: the crate of reproduction Red, Amber, Emerald and Cobalt carbon-arc glass gobos.", gate: GOBOS_AVAILABLE },
  palace_scintillator_console: { zone: "6a", position: [-6.19, 1.46, 2.45], normal: [0, 0, 1], radius: 2.2,
    support: level("PalaceScintillatorHeadFace02", "hardware"),
    says: "bark_act4_palace_003: projector mounts aimed across the lagoon, filter wheels empty.",
    gate: { retireWhen: [{ requiredFlags: ["solved_puzzle_05_keynote_searchlight"] }] } },
  palace_hologram_1906: { zone: "6a", position: [5.8, 0.99, 2.8], normal: [0, 0, 1], radius: 2.3,
    support: level("PalaceHoloBezelFace", "casing"), says: "bark_act4_palace_001: the 1906 Market Street hologram, three blocks duplicated.",
    gate: FROM_ARRIVAL },
  palace_matcha_bar: { zone: "6a", position: [8.8, 1.46, 6.883], normal: [0, 0, 1], halfAngleDeg: 75, radius: 2.2,
    support: level("PalaceMatchaMenuFace", "casing"), says: "bark_act4_palace_002: whisks, oat milk and decks stamped CONFIDENTIAL—SERIES B BRIDGE.",
    gate: FROM_ARRIVAL },
  palace_sdr_tripod: { zone: "6a", position: [10.57, 1.08, 4.5], normal: [1, 0, 0], halfAngleDeg: 75, radius: 2.1,
    support: level("PalaceSdrReceiverFace", "hardware"), says: "bark_act4_palace_006: a directional VHF marine antenna behind the catering tent.",
    gate: { condition: { requiredClues: ["clue_ais_marina_sdr_spoofer_log"] } } },
  palace_drone_unit_two: { zone: "6a", position: [10.4, 0.48, -1.7], normal: [0, 0, 1], radius: 2.1,
    support: level("PalaceDroneDockFace", "casing"), says: "bark_act4_palace_008: perimeter quadcopters; Unit Two's tether manually overridden.",
    gate: FROM_ARRIVAL },
  palace_wayfarer_pickup: { zone: "6a", position: [4.5, 0.8, 13.27], normal: [0, 0, -1], halfAngleDeg: 78, radius: 2.6,
    support: level("STATIC_kerb_mobile_pbr_carPaint_ece9e2", "vehicle"), says: "bark_act4_palace_007: the Wayfarer EVs at the curb, roof domes spinning.",
    gate: FROM_ARRIVAL },
  clue_pythia_tessa_conspiracy_emails: { zone: "6a", position: [9.3, 1.25, -3.02], normal: [0, 0, 1], radius: 2.2,
    support: level("PalaceVipScreenRecess", "screen"), says: "act4_terminal_006-010: the decrypted enclave logs on the VIP rack screen.",
    gate: VIP_DECRYPTED },
  // ------------------------------------------------------------------ 6b whispering rotunda
  clue_weeping_maiden_plinth_inscriptions: { zone: "6b", position: [8.18, 0.55, -0.08], normal: [-1, 0, 0], halfAngleDeg: 75, radius: 2.2,
    support: level("PalacePlinthNorthFace", "plinth"), says: "act4_rotunda_002: Roman numerals chiselled along the inward plinth mouldings.",
    gate: PLINTH_MARKS },
  palace_rotunda_acoustic_dome: { zone: "6b", position: proud([1.08, 1.22, -2.9], n3(0, .5, .8660254), .02), normal: n3(0, .5, .8660254), radius: 2.6,
    support: level("PalaceDomeLecternFace", "casing"), says: "bark_act4_palace_009: the coffered dome focuses a finger snap into the opposite arch.",
    gate: FROM_ARRIVAL },
  palace_rotunda_urn_seam: { zone: "6b", position: [0, 0.83, 1.06], normal: [0, 0, 1], radius: 2.4,
    support: prop("prop-travertine_urn_pedestal", "plinth"), says: "bark_act4_palace_012: hairline scrapes; the urn pedestal slides sideways.",
    gate: { retireWhen: [{ requiredFlags: ["passage_6c_palace_sub_plinth_open"] }] } },
  // ------------------------------------------------------------------ 6c sub-plinth chamber
  item_artifact_sentinel_ring: { zone: "6c", position: [0, 1.47, -3.03], normal: n3(0, .6, .8), radius: 2.1, item: RING,
    support: prop("palace-sentinel-ring", "table-top"), says: "act4_rotunda_006: Triad Artifact Number Three, the Sentinel Ring, in its velvet cradle.",
    gate: RING_IN_CRADLE },
  palace_empty_sentinel_cradle: { zone: "6c", position: [0, 1.4, -2.96], normal: n3(0, .6, .8), radius: 2.1,
    support: level("PalaceSentinelVelvetCradle", "table-top"), says: "act4_rotunda_008: the ring wrenched out of the sub-plinth cradle.",
    gate: AMBUSH_AFTERMATH },
  palace_transformer_plate: { zone: "6c", position: [2.98, 0.98, -0.41], normal: [-1, 0, 0], radius: 2.1,
    support: level("PalaceTransformerInspectionFace", "casing"), says: "bark_act4_palace_014: the signed copper inspection plate on the 1915 transformer.",
    gate: PASSAGE_OPEN },
  palace_reed_lock: { zone: "6c", position: [-3.24, 1.27, 0.03], normal: [1, 0, 0], radius: 2.1,
    support: level("reed_bench", "hardware"), says: "bark_act4_palace_015: four steel tuning forks on a counterweighted brass pawl.",
    gate: PASSAGE_OPEN },
  palace_vault_dedication: { zone: "6c", position: [0, 1.1, -2.35], normal: [0, 0, 1], radius: 2.1,
    support: level("PalaceVaultDedicationFace", "casing"), says: "bark_act4_palace_016: the dedication engraved in brass beneath the velvet cradle.",
    gate: PASSAGE_OPEN },
  palace_drone_aftermath: { zone: "6c", position: [2.6, 0.04, -2.7], normal: n3(-.6, 0, .8), halfAngleDeg: 80, radius: 2.0,
    support: prop("palace-drone-wreck", "floor"), says: "bark_act4_palace_017: a snapped carbon-fibre propeller and fresh boot scuffs.",
    gate: AMBUSH_AFTERMATH },
} as const satisfies Readonly<Record<string, Find>>;

export type PalaceFindId = keyof typeof PALACE_FINDS;
const finds: Readonly<Record<PalaceFindId, Find>> = PALACE_FINDS;

/** Position, aim, front cone and story gate of a find, for the hotspot on it. */
export function palaceFindAnchor(id: PalaceFindId, extra?: NonNullable<StoryGate["condition"]>):
  Pick<HotspotAnchor3D, "position" | "markerPosition" | "interactionRadiusMeters" | "facing" | "condition" | "requiredNodeIds" | "retireWhen"> {
  const { position, normal, radius, halfAngleDeg } = finds[id];
  const gate = extra ? withCondition(finds[id].gate, extra) : finds[id].gate;
  return { ...gateFields(gate), ...anchorAt(position, normal, radius, halfAngleDeg) };
}

/** A hotspot's aim and front cone on a real face (no story gate). */
export function anchorAt(position: readonly [number, number, number], normal: readonly [number, number, number], radius: number, halfAngleDeg = 70):
  Pick<HotspotAnchor3D, "position" | "markerPosition" | "interactionRadiusMeters" | "facing"> {
  return { position, markerPosition: position, interactionRadiusMeters: radius, facing: { normal, halfAngleDeg } };
}

/** The hotspot fields of a story gate (`untilAcquired` is the item target's own rule). */
export function gateFields(gate: StoryGate): Pick<HotspotAnchor3D, "condition" | "requiredNodeIds" | "retireWhen"> {
  return {
    ...(gate.condition ? { condition: gate.condition } : {}),
    ...(gate.requiredNodeIds ? { requiredNodeIds: gate.requiredNodeIds } : {}),
    ...(gate.retireWhen ? { retireWhen: gate.retireWhen } : {}),
  };
}
