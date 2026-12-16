import type { LandmarkId, TransitMode, ZoneId } from "../../contracts/zones.js";

/**
 * Pixel-calibrated SVG `viewBox="0 0 1600 900"` landmark pins, D-Pad directional
 * adjacency, transit splines and reveal masks, aligned directly to the "Option B" peninsula
 * painting `public/assets/art/plates/sf-transit-map.webp` and its two pixel-aligned reveal
 * variants (`__sketch`, `__undiscovered`). Measured landmark centres and containing radii live in
 * `docs/qa/transit-map/coordinates.json`.
 */

export const SF_TRANSIT_MAP_VIEWBOX = {
  width: 1600,
  height: 900,
} as const;

/** Top and bottom strips the HUD may cover; no pin or label sits inside them. */
export const SF_TRANSIT_MAP_SAFE_BAND = { top: 90, bottom: 110 } as const;

export type DpadDirection = "up" | "down" | "left" | "right";

export interface TransitMapLandmarkPin {
  readonly landmarkId: LandmarkId;
  readonly entryZoneId: ZoneId;
  /** Token-safe display title (`{{...}}` for any character/brand references). */
  readonly label: string;
  readonly subtitle: string;
  /** Pin centre in `1600 x 900` map space: beside the painted landmark, never on top of it. */
  readonly x: number;
  readonly y: number;
  /** Where the painted landmark itself is centred (coordinates.json). */
  readonly landmarkX: number;
  readonly landmarkY: number;
  /** Containing radius of the painted landmark (coordinates.json). */
  readonly landmarkRadius: number;
  /** Painted landmark bounds `[left, top, right, bottom]` (coordinates.json). */
  readonly landmarkBounds: readonly [number, number, number, number];
  /** Visible caption anchor (the caption's left or right edge, vertical centre). */
  readonly labelX: number;
  readonly labelY: number;
  readonly labelAlign: "start" | "end";
  readonly isThrowback1907?: boolean;
  /** PS5 DualSense / Keyboard Arrow directional neighbor graph, derived from pin geometry. */
  readonly dpadNeighbors: Readonly<Partial<Record<DpadDirection, LandmarkId>>>;
}

type PinSource = Omit<TransitMapLandmarkPin, "dpadNeighbors">;

const PIN_SOURCES: readonly PinSource[] = [
  {
    landmarkId: "loc_1_victorian",
    entryZoneId: "zone_1a_parlor",
    label: "{{hostClient.lastName}} House (Alamo Square)",
    subtitle: "1886 Painted Lady Base",
    x: 1085,
    y: 568,
    landmarkX: 1065,
    landmarkY: 677,
    landmarkRadius: 210,
    landmarkBounds: [873, 597, 1250, 747],
    labelX: 1115,
    labelY: 568,
    labelAlign: "start",
  },
  {
    landmarkId: "loc_2_presidio",
    entryZoneId: "zone_2a_military_archive",
    label: "The Presidio",
    subtitle: "Military Archive & Coastal Battery",
    x: 505,
    y: 458,
    landmarkX: 620,
    landmarkY: 378,
    landmarkRadius: 160,
    landmarkBounds: [475, 319, 758, 432],
    labelX: 475,
    labelY: 458,
    labelAlign: "end",
  },
  {
    landmarkId: "loc_3_wharf",
    entryZoneId: "zone_3a_cable_turnaround",
    label: "Fisherman's Wharf & Pier 43",
    subtitle: "Cable Turnaround & Penny Arcade",
    x: 1250,
    y: 440,
    landmarkX: 1335,
    landmarkY: 365,
    landmarkRadius: 255,
    landmarkBounds: [1120, 246, 1555, 488],
    labelX: 1190,
    labelY: 496,
    labelAlign: "start",
  },
  {
    landmarkId: "loc_4_fort_point",
    entryZoneId: "zone_4a_fort_courtyard",
    label: "Fort Point",
    subtitle: "Beneath the Golden Gate Bridge",
    x: 470,
    y: 262,
    landmarkX: 375,
    landmarkY: 235,
    landmarkRadius: 90,
    landmarkBounds: [298, 197, 448, 271],
    labelX: 500,
    labelY: 212,
    labelAlign: "start",
  },
  {
    landmarkId: "loc_5a_cliff_ruins",
    entryZoneId: "zone_5a1_lands_end_terrace",
    label: "Lands End & Sutro Ruins",
    subtitle: "Sutro Baths & Point Lobos Sea-Cave",
    x: 95,
    y: 495,
    landmarkX: 130,
    landmarkY: 550,
    landmarkRadius: 85,
    landmarkBounds: [57, 513, 198, 588],
    labelX: 60,
    labelY: 412,
    labelAlign: "start",
  },
  {
    landmarkId: "loc_5b_1907_cliff_house",
    entryZoneId: "zone_5b1_1907_ocean_parlor",
    label: "1907 Victorian Cliff House",
    subtitle: "{{throwbackProtagonist.era}} Stereoscope Flashback",
    x: 310,
    y: 605,
    landmarkX: 210,
    landmarkY: 575,
    landmarkRadius: 115,
    landmarkBounds: [134, 496, 290, 638],
    labelX: 340,
    labelY: 605,
    labelAlign: "start",
    isThrowback1907: true,
  },
  {
    landmarkId: "loc_6_palace_fine_arts",
    entryZoneId: "zone_6a_lagoon_pavilion",
    label: "Palace of Fine Arts",
    subtitle: "{{suspects.suspect_palace.companyName}} Lagoon & Whispering Dome",
    x: 835,
    y: 458,
    landmarkX: 950,
    landmarkY: 350,
    landmarkRadius: 165,
    landmarkBounds: [811, 262, 1045, 430],
    labelX: 865,
    labelY: 458,
    labelAlign: "start",
  },
  {
    landmarkId: "loc_7_alcatraz",
    entryZoneId: "zone_7a_alcatraz_powerhouse",
    label: "Alcatraz Island",
    subtitle: "The Rock & 1859 Brick Citadel",
    x: 1300,
    y: 222,
    landmarkX: 1310,
    landmarkY: 145,
    landmarkRadius: 180,
    landmarkBounds: [1137, 97, 1470, 194],
    labelX: 1330,
    labelY: 222,
    labelAlign: "start",
  },
];

/**
 * D-pad neighbour of `from` in `direction`: the nearest other pin whose offset lies inside the
 * 90 degree cone around that direction. Along-axis distance counts once and cross-axis distance
 * twice, so a pin straight ahead beats a nearer one off to the side.
 */
export function deriveDpadNeighbors(
  pins: readonly { readonly landmarkId: LandmarkId; readonly x: number; readonly y: number }[],
): Readonly<Record<LandmarkId, Readonly<Partial<Record<DpadDirection, LandmarkId>>>>> {
  const result = {} as Record<LandmarkId, Partial<Record<DpadDirection, LandmarkId>>>;
  for (const from of pins) {
    const neighbors: Partial<Record<DpadDirection, LandmarkId>> = {};
    for (const direction of ["up", "down", "left", "right"] as const) {
      let best: { id: LandmarkId; cost: number } | undefined;
      for (const to of pins) {
        if (to.landmarkId === from.landmarkId) continue;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const along = direction === "up" ? -dy : direction === "down" ? dy : direction === "left" ? -dx : dx;
        const across = direction === "up" || direction === "down" ? Math.abs(dx) : Math.abs(dy);
        if (along <= 0 || across > along) continue;
        const cost = along + 2 * across;
        if (!best || cost < best.cost) best = { id: to.landmarkId, cost };
      }
      if (best) neighbors[direction] = best.id;
    }
    result[from.landmarkId] = neighbors;
  }
  return result;
}

const DERIVED_NEIGHBORS = deriveDpadNeighbors(PIN_SOURCES);

export const SF_TRANSIT_LANDMARK_PINS: Readonly<Record<LandmarkId, TransitMapLandmarkPin>> =
  Object.fromEntries(
    PIN_SOURCES.map((pin) => [
      pin.landmarkId,
      { ...pin, dpadNeighbors: DERIVED_NEIGHBORS[pin.landmarkId] },
    ]),
  ) as Record<LandmarkId, TransitMapLandmarkPin>;

export const PRESENT_DAY_LANDMARK_IDS: readonly LandmarkId[] = [
  "loc_1_victorian",
  "loc_2_presidio",
  "loc_3_wharf",
  "loc_4_fort_point",
  "loc_5a_cliff_ruins",
  "loc_6_palace_fine_arts",
  "loc_7_alcatraz",
] as const;

/**
 * Reveal mask for one landmark: an ellipse, in `1600 x 900` space, covering the pixels that differ
 * between the colour map and the sketch and fog variants around that place. The fog bank spreads
 * well past the coordinates.json containment circles (Fort Point: radius 90 vs about 150 px of
 * fog), so these are fitted offline to the image differences, keeping out of the neighbouring
 * places' edited pixels as far as one ellipse can. The three images are identical outside the
 * edits, so an ellipse may reach over plain map freely. The overlay inflates each by
 * `REVEAL_MARGIN` and feathers the edge. Where two places sit close (Lands End and the 1907 Cliff
 * House, Wharf and Alcatraz) their fog banks touch, so a little of one shows when its neighbour is
 * revealed. The Alamo Square home base has no edited pixels, so it needs no mask.
 */
export interface LandmarkRevealMask {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
}

export const REVEAL_MARGIN = 30;
export const REVEAL_FEATHER = 30;

export const SF_TRANSIT_REVEAL_MASKS: Readonly<Partial<Record<LandmarkId, LandmarkRevealMask>>> = {
  loc_4_fort_point: { cx: 367, cy: 244, rx: 125, ry: 178 },
  loc_2_presidio: { cx: 626, cy: 400, rx: 175, ry: 150 },
  loc_6_palace_fine_arts: { cx: 966, cy: 343, rx: 177, ry: 212 },
  loc_3_wharf: { cx: 1378, cy: 377, rx: 295, ry: 139 },
  loc_7_alcatraz: { cx: 1251, cy: 166, rx: 280, ry: 103 },
  loc_5a_cliff_ruins: { cx: 111, cy: 471, rx: 73, ry: 187 },
  loc_5b_1907_cliff_house: { cx: 266, cy: 662, rx: 113, ry: 212 },
};

export const SF_TRANSIT_MAP_IMAGES = {
  colour: "/assets/art/plates/sf-transit-map.webp",
  sketch: "/assets/art/plates/sf-transit-map__sketch.webp",
  undiscovered: "/assets/art/plates/sf-transit-map__undiscovered.webp",
} as const;

export interface TransitRouteSpline {
  readonly routeId: string;
  readonly mode: Extract<
    TransitMode,
    | "powell_hyde_cable_car"
    | "wayfarer_autonomous_ev"
    | "coastal_trail"
    | "midnight_harbor_launch"
    | "stereoscope_1907_flashback"
  >;
  readonly fromLandmarkId: LandmarkId;
  readonly toLandmarkId: LandmarkId;
  readonly label: string;
  /** Cubic Bezier SVG `<path d="..." />` in `1600 x 900` map coordinates. */
  readonly svgPathD: string;
  readonly strokeColor: string;
  readonly strokeDasharray: string;
}

export const SF_TRANSIT_ROUTE_SPLINES: readonly TransitRouteSpline[] = [
  {
    routeId: "route_powell_hyde_cable_car",
    mode: "powell_hyde_cable_car",
    fromLandmarkId: "loc_1_victorian",
    toLandmarkId: "loc_3_wharf",
    label: "1873 Powell-Hyde Cable Car",
    svgPathD: "M 1085 568 C 1140 540, 1215 490, 1250 440",
    strokeColor: "#c8412b",
    strokeDasharray: "14 8",
  },
  {
    routeId: "route_wayfarer_alamo_to_presidio",
    mode: "wayfarer_autonomous_ev",
    fromLandmarkId: "loc_1_victorian",
    toLandmarkId: "loc_2_presidio",
    label: "{{seriesEasterEggs.autonomousTaxiBrand}} EV (Presidio Run)",
    svgPathD: "M 1085 568 C 900 640, 640 600, 505 458",
    strokeColor: "#00b8d4",
    strokeDasharray: "10 6",
  },
  {
    routeId: "route_wayfarer_alamo_to_lands_end",
    mode: "wayfarer_autonomous_ev",
    fromLandmarkId: "loc_1_victorian",
    toLandmarkId: "loc_5a_cliff_ruins",
    label: "{{seriesEasterEggs.autonomousTaxiBrand}} EV (Geary / Lands End)",
    svgPathD: "M 1085 568 C 760 620, 330 400, 95 495",
    strokeColor: "#00b8d4",
    strokeDasharray: "10 6",
  },
  {
    routeId: "route_wayfarer_presidio_to_palace",
    mode: "wayfarer_autonomous_ev",
    fromLandmarkId: "loc_2_presidio",
    toLandmarkId: "loc_6_palace_fine_arts",
    label: "{{seriesEasterEggs.autonomousTaxiBrand}} EV (Marina Lagoon)",
    svgPathD: "M 505 458 C 600 440, 720 440, 835 458",
    strokeColor: "#00b8d4",
    strokeDasharray: "10 6",
  },
  {
    routeId: "route_wayfarer_alamo_to_palace",
    mode: "wayfarer_autonomous_ev",
    fromLandmarkId: "loc_1_victorian",
    toLandmarkId: "loc_6_palace_fine_arts",
    label: "{{seriesEasterEggs.autonomousTaxiBrand}} EV (Divisadero Corridor)",
    svgPathD: "M 1085 568 C 1000 540, 900 500, 835 458",
    strokeColor: "#00b8d4",
    strokeDasharray: "10 6",
  },
  {
    routeId: "route_coastal_trail_fort_point",
    mode: "coastal_trail",
    fromLandmarkId: "loc_2_presidio",
    toLandmarkId: "loc_4_fort_point",
    label: "Presidio Battery Coastal Trail",
    svgPathD: "M 505 458 C 440 400, 450 320, 470 262",
    strokeColor: "#527a44",
    strokeDasharray: "6 6",
  },
  {
    routeId: "route_stereoscope_1907_cliff_house",
    mode: "stereoscope_1907_flashback",
    fromLandmarkId: "loc_5a_cliff_ruins",
    toLandmarkId: "loc_5b_1907_cliff_house",
    label: "1907 Brass Stereoscope Flashback",
    svgPathD: "M 95 495 C 30 650, 200 740, 310 605",
    strokeColor: "#d9822b",
    strokeDasharray: "4 6",
  },
  {
    routeId: "route_midnight_harbor_launch",
    mode: "midnight_harbor_launch",
    fromLandmarkId: "loc_3_wharf",
    toLandmarkId: "loc_7_alcatraz",
    label: "Midnight Harbor Launch (East Set)",
    svgPathD: "M 1250 440 C 1215 380, 1230 290, 1300 222",
    strokeColor: "#f3c65f",
    strokeDasharray: "16 10",
  },
] as const;
