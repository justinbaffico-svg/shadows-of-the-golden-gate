import { useEffect, useMemo, useState } from "react";
import { BufferGeometry, Float32BufferAttribute, SRGBColorSpace, TextureLoader, Vector3, type Texture } from "three";
import atlas from "../../data/finds/palace-atlas.json";
import {
  AMBUSH_AFTERMATH, CHART_CENTRE, CHART_NORMAL, FROM_ARRIVAL, MIRA_OFFER, PASSAGE_OPEN, PLINTH_MARKS, VIP_DECRYPTED,
  VIP_GUARDED, VIP_SNOOP, level, model, type PalaceZone, type Support,
} from "../../data/finds/palace.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { StoryGate } from "../types.js";

/**
 * Painted Palace signs and labels (`/assets/art/clues/palace-decals.webp`, rects in
 * `src/data/finds/palace-atlas.json`). Each card is flat paint on a real flat face that the level
 * script built for it and the geometry lane ray-measured (HANDOFF "Decal seating"): centre, normal
 * and size come from that table, the card sits `CARD_LIFT` proud of its backing, and it shares its
 * story gate with the find or story node it labels. Everything with depth is geometry (the glb, or
 * `PalaceStoryProps.tsx`). One merged draw per zone and story state.
 */

export type TileId = keyof typeof atlas.tiles;
type V3 = readonly [number, number, number];

export interface PalaceCard {
  readonly zone: PalaceZone;
  readonly tile: TileId;
  /** A point on the backing face (zone-local metres). */
  readonly centre: V3;
  /** Out of the painted side. */
  readonly normal: V3;
  /** In-plane "up" of the painting; defaults to world up projected onto the face. */
  readonly up?: V3;
  /** Width, height (metres); the tile's aspect ratio, inside the measured backing. */
  readonly size: readonly [number, number];
  readonly support: Support;
  readonly says: string;
  readonly gate: StoryGate;
}

/** Cards sit 0.8 mm proud of their backing (the 0.5-1 mm seating rule). */
export const CARD_LIFT = 0.0008;

const card = (zone: PalaceZone, tile: TileId, centre: V3, normal: V3, size: readonly [number, number], support: Support,
  says: string, gate: StoryGate = FROM_ARRIVAL, up?: V3): PalaceCard => ({ zone, tile, centre, normal, size, support, says, gate, ...(up ? { up } : {}) });
const PLUS_Z: V3 = [0, 0, 1];
const MINUS_Z: V3 = [0, 0, -1];
const PLUS_X: V3 = [1, 0, 0];
const MINUS_X: V3 = [-1, 0, 0];
const PLUS_Y: V3 = [0, 1, 0];
const ROMAN = ["i", "ii", "iii", "iv", "v", "vi"] as const;
const DOME_NORMAL: V3 = [0, .5, .8660254];
const AIS_CLUE: StoryGate = { condition: { requiredClues: ["clue_ais_marina_sdr_spoofer_log"] } };

export const PALACE_CARDS: readonly PalaceCard[] = [
  // ------------------------------------------------------------------ 6a lagoon pavilion
  card("6a", "maybeck_chart", CHART_CENTRE, CHART_NORMAL, [.48, .36], level("PalaceMaybeckChartTray", "table-top"),
    "act4_mira_015: Maybeck's original Scintillator color chart (Terra Cotta Dawn, Lagoon Violet, Gilded Ivory).", MIRA_OFFER),
  card("6a", "keynote_banner", [-5.625, 4.55, -3.70], MINUS_X, [.86, 4.587], level("PalaceStageBannerWest", "banner"),
    "act4_mira_001: the keynote banner, LIVING CITY."),
  card("6a", "keynote_banner", [5.625, 4.55, -3.70], PLUS_X, [.86, 4.587], level("PalaceStageBannerEast", "banner"),
    "act4_mira_001: the keynote banner, LIVING CITY."),
  card("6a", "lectern_brand", [0, 1.20, -5.32], PLUS_Z, [.68, .17], level("PalaceLecternFascia", "casing"),
    "act4_mira_001: the founder's keynote lectern."),
  card("6a", "vip_access", [7.85, 1.50, -2.54], PLUS_Z, [.57, .19], level("PalaceVipCurtainSign", "sign"),
    "act4_mira_024: her backstage compute rack behind that curtain (VIP PAVILION · STAFF ONLY)."),
  card("6a", "vip_guarded", [9.30, 1.25, -3.013], PLUS_Z, [.58, .38], model("PalaceVipShutter", "screen"),
    "bark_act4_palace_005: the guarded rack screen, TENSOR-GATE-01 / STANDBY.", VIP_GUARDED),
  card("6a", "vip_active", [9.30, 1.25, -3.04], PLUS_Z, [.58, .38], level("PalaceVipScreenRecess", "screen"),
    "act4_terminal_004: the live firewall, TENSOR-GATE-01 / PACKET AUTHENTICATION.", VIP_SNOOP),
  card("6a", "vip_decrypted", [9.30, 1.25, -3.04], PLUS_Z, [.58, .38], level("PalaceVipScreenRecess", "screen"),
    "act4_terminal_006: DECRYPTED ENCLAVE LOGS / SERIES B · CLAUSE 4B · FERRYMAN-SF.", VIP_DECRYPTED),
  ...(["proj_red", "proj_amber", "proj_emerald", "proj_cobalt"] as const).map((tile, i) =>
    card("6a", tile, [-6.75 + i * .56, 1.46, 2.43], PLUS_Z, [.228, .076], level(`PalaceScintillatorHeadFace0${i + 1}`, "hardware"),
      "bark_act4_palace_003: the projector heads; act4_mira_015: Red, Amber, Emerald and Cobalt.")),
  ...ROMAN.map((numeral, i) =>
    card("6a", `frieze_${numeral}` as TileId, [-4.5 + i * 1.8, 3.10, -9.95], PLUS_Z, [.54, .18], level(`PalaceFriezeFace0${i + 1}`, "casing"),
      "act4_mira_015: lock all six columns in (the searchlight targets I to VI).")),
  card("6a", "holo_market1906", [5.80, .99, 2.78], PLUS_Z, [.37, .123], level("PalaceHoloBezelFace", "casing"),
    "bark_act4_palace_001: a floating LiDAR hologram of 1906 Market Street."),
  card("6a", "matcha_menu", [8.80, 1.46, 6.87], PLUS_Z, [.60, .25], level("PalaceMatchaMenuFace", "sign"),
    "act4_mira_005 / bark_act4_palace_002: single-cultivar Uji, single-origin oat milk."),
  card("6a", "matcha_pitch_deck", [9.25, 1.05, 6.60], PLUS_Y, [.18, .24], level("PalaceMatchaCounter", "table-top"),
    "bark_act4_palace_002: pitch decks stamped 'CONFIDENTIAL—SERIES B BRIDGE.'", FROM_ARRIVAL, MINUS_Z),
  card("6a", "drone_unit_two", [10.40, .48, -1.715], PLUS_Z, [.48, .16], level("PalaceDroneDockFace", "casing"),
    "bark_act4_palace_008: the perimeter drone dock; Unit Two's tether."),
  card("6a", "sdr_tag", [10.55, 1.08, 4.50], PLUS_X, [.31, .103], level("PalaceSdrReceiverFace", "hardware"),
    "bark_act4_palace_006: a directional VHF marine antenna (VHF / MARINE AIS).", AIS_CLUE),
  ...([["wayfarer_alamo", -1.8, "West"], ["wayfarer_presidio", 1.8, "East"]] as const).flatMap(([tile, x, side]) => [
    card("6a", tile, [x, 2.30, 12.688], MINUS_Z, [.56, .56], level(`PalacePickupPost${side}Face`, "sign"),
      "bark_act4_palace_007: the Wayfarer pickup posts at the curb."),
    card("6a", tile, [x, 2.30, 12.812], PLUS_Z, [.56, .56], level(`PalacePickupPost${side}Reverse`, "sign"),
      "bark_act4_palace_007: the Wayfarer pickup posts, road side."),
  ]),
  card("6a", "gate_rotunda", [-22.70, 2.20, -3.19], PLUS_Z, [.34, .567], level("PalaceGatePylonSouthFace", "sign"),
    "The precinct gate to the Whispering Rotunda."),
  // ------------------------------------------------------------------ 6b whispering rotunda
  card("6b", "gate_lagoon", [-23.988, 1.90, 2.30], PLUS_X, [.34, .567], level("PalaceGatePylonNorthFace", "sign"),
    "The precinct gate back to the Lagoon Pavilion."),
  card("6b", "dome_acoustics", [1.08, 1.22, -2.90], DOME_NORMAL, [.42, .28], level("PalaceDomeLecternFace", "casing"),
    "bark_act4_palace_009 / act4_rotunda_001: the coffered dome's whispering echo."),
  ...([["rotunda_n", [8.2, .55, 0], MINUS_X, "North"], ["rotunda_e", [1.55, .55, 8.2], MINUS_Z, "East"],
    ["rotunda_s", [-8.2, .55, 0], PLUS_X, "South"], ["rotunda_w", [0, .55, -8.2], PLUS_Z, "West"]] as const).map(([tile, centre, normal, side]) =>
    card("6b", tile, centre, normal, [.40, .16], level(`PalacePlinth${side}Face`, "plinth"),
      "act4_rotunda_002: Roman numerals chiselled along the inward plinth mouldings.", PLINTH_MARKS)),
  card("6b", "lagoon_rail", [0, 1.04, 12.57], MINUS_Z, [.52, .13], level("PalaceTerraceRailFace", "rail"),
    "bark_act4_palace_013: travertine arches reflected in the black lagoon."),
  card("6b", "hatch_access", [1.0, 1.02, -6.15], PLUS_Z, [.34, .113], level("PalaceHatchRailFace", "rail"),
    "act4_rotunda_005: the stair down to the 1915 vault.", PASSAGE_OPEN),
  // ------------------------------------------------------------------ 6c sub-plinth chamber
  card("6c", "chamber_exit", [.58, 1.32, 4.70], MINUS_Z, [.28, .093], level("PalaceStairReturnFace", "rail"),
    "The stair back up to the rotunda."),
  card("6c", "transformer_sign", [3.00, .98, -.41], MINUS_X, [.40, .2095], level("PalaceTransformerInspectionFace", "casing"),
    "bark_act4_palace_014: the signed copper inspection plate.", PASSAGE_OPEN),
  card("6c", "capsule_dedication", [0, 1.10, -2.37], PLUS_Z, [.59, .209], level("PalaceVaultDedicationFace", "casing"),
    "bark_act4_palace_016: 'FOR THE GUARDIANS OF THE GATE—LEST GOLD OUTWEIGH HONOR.'", PASSAGE_OPEN),
  card("6c", "chamber_scuffs", [2.20, 0, -2.40], PLUS_Y, [.95, .38], level("STATIC_chamber_shell_mobile_pbr_concrete_6e6a62", "floor"),
    "bark_act4_palace_017: fresh rubber boot scuffs heading for the stair.", AMBUSH_AFTERMATH, PLUS_Z),
];

// ------------------------------------------------------------------------------------ geometry
/** The painted side's right and up directions. */
export function cardAxes(card: Pick<PalaceCard, "normal" | "up">): { right: Vector3; up: Vector3; normal: Vector3 } {
  const normal = new Vector3(...card.normal).normalize();
  const up = card.up
    ? new Vector3(...card.up)
    : new Vector3(0, 1, 0).addScaledVector(normal, -normal.y);
  up.addScaledVector(normal, -up.dot(normal)).normalize();
  const right = new Vector3().crossVectors(up, normal).normalize();
  return { right, up, normal };
}

/** Zone-local centre of the painted quad (lifted off its backing). */
export function cardCentre(card: Pick<PalaceCard, "centre" | "normal">): Vector3 {
  return new Vector3(...card.centre).addScaledVector(new Vector3(...card.normal).normalize(), CARD_LIFT);
}

/** Zone-local corners: lower left, lower right, upper left, upper right of the painting. */
export function cardCorners(card: PalaceCard): Vector3[] {
  const { right, up } = cardAxes(card);
  const centre = cardCentre(card);
  return ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([x, y]) =>
    centre.clone().addScaledVector(right, x * card.size[0] / 2).addScaledVector(up, y * card.size[1] / 2));
}

function tileUv(tile: TileId, x: 0 | 1, y: 0 | 1): [number, number] {
  const [left, top, width, height] = atlas.tiles[tile].rect as [number, number, number, number];
  return [(left + .5 + x * (width - 1)) / atlas.atlasWidth, 1 - (top + .5 + (1 - y) * (height - 1)) / atlas.atlasHeight];
}

export function cardGeometry(cards: readonly PalaceCard[]): BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], normals: number[] = [], index: number[] = [];
  for (const entry of cards) {
    const base = positions.length / 3;
    const { normal } = cardAxes(entry);
    cardCorners(entry).forEach((corner, i) => {
      positions.push(corner.x, corner.y, corner.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(...tileUv(entry.tile, (i % 2) as 0 | 1, (i >> 1) as 0 | 1));
    });
    index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

const CARDS_BY_ZONE: Readonly<Record<PalaceZone, readonly PalaceCard[]>> = {
  "6a": PALACE_CARDS.filter(entry => entry.zone === "6a"),
  "6b": PALACE_CARDS.filter(entry => entry.zone === "6b"),
  "6c": PALACE_CARDS.filter(entry => entry.zone === "6c"),
};
export function zoneCards(zone: PalaceZone): readonly PalaceCard[] {
  return CARDS_BY_ZONE[zone];
}

// ------------------------------------------------------------------------------------ component
const NONE: readonly TileId[] = [];
/** The atlas is loaded once and shared by the three zones; until it arrives no card is drawn. */
let sharedAtlas: Promise<Texture> | null = null;
function loadAtlas(): Promise<Texture> {
  sharedAtlas ??= new Promise<Texture>((resolve, reject) => {
    new TextureLoader().load("/assets/art/clues/palace-decals.webp", texture => {
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      resolve(texture);
    }, undefined, error => { sharedAtlas = null; reject(error); });
  });
  return sharedAtlas;
}

function useAtlas(): Texture | null {
  const [texture, setTexture] = useState<Texture | null>(null);
  useEffect(() => {
    if (typeof document === "undefined") return;
    let alive = true;
    loadAtlas().then(loaded => { if (alive) setTexture(loaded); }, () => {});
    return () => { alive = false; };
  }, []);
  return texture;
}

/** `hidden`: tiles kept off for a moment (the ambush scuffs while the ambush itself plays). */
export function PalaceFindCards({ zone, hidden = NONE }: { readonly zone: PalaceZone; readonly hidden?: readonly TileId[] }) {
  const texture = useAtlas();
  const cards = zoneCards(zone);
  const key = useGameStore(state => cards.map(entry => storyGateOpen(state.progress, entry.gate) && !hidden.includes(entry.tile) ? "1" : "0").join(""));
  const geometry = useMemo(() => cardGeometry(cards.filter((_, i) => key[i] === "1")), [cards, key]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (!texture || !key.includes("1")) return null;
  return <mesh name={`palace-${zone}-painted-signs`} geometry={geometry} renderOrder={1}>
    {/* Blended: the boot scuffs are soft alpha (at most ~0.6) on bare concrete; every sign is opaque paint. */}
    <meshLambertMaterial map={texture} emissive="#ffffff" emissiveMap={texture} emissiveIntensity={.16}
      transparent alphaTest={.02} depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
  </mesh>;
}

/** Every zone's cards are one draw; two triangles a card (all of them, the upper bound). */
export function palaceCardsGpu(zone: PalaceZone): { readonly triangles: number; readonly drawCalls: number } {
  return { triangles: zoneCards(zone).length * 2, drawCalls: 1 };
}
