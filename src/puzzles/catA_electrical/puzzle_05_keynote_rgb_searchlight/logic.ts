import type { SleuthMode } from "../../../contracts/puzzles.js";
import { NO_FX, type Fx, type MachineState, type PuzzleLogic } from "../kit/machine.js";

/**
 * Puzzle 05 — 1915-Meets-2026 Keynote RGB Searchlight & Lagoon Sequencer (pure logic).
 *
 * Four searchlights stand on the lagoon console: Red and Amber carbon-arcs, Emerald and Cobalt
 * lasers. Each throws a fan of six beams (one per rotunda column) through a rotating glass gobo
 * wheel with six apertures, some glazed and some blanked. Turning the wheel one detent walks
 * its glazed windows one column along (wrapping round the wheel), so a wheel's position decides
 * exactly which friezes that colour reaches.
 *
 * Light is additive: a frieze shows the mix of every beam that lands on it. Bernard Maybeck's
 * 1915 Scintillator notes (story-dag `hint_05_keynote_searchlight`) name the three mixes:
 *
 *   Terra Cotta Dawn = Red + Amber
 *   Lagoon Violet    = Red + Cobalt
 *   Gilded Ivory     = Amber + Emerald + Cobalt
 *
 * and assign two friezes to each. The window layouts have no rotational symmetry, so of the
 * 6^4 = 1,296 wheel settings exactly one lights all six friezes correctly (proved by brute force
 * in the tests).
 *
 *   Amateur — each column shows its target swatch, its live blended swatch and pigment name.
 *   Master  — the same mechanism; only the real mixed light and Maybeck's formulas to go on.
 */

export const COLUMN_COUNT = 6;
export const WHEEL_POSITIONS = 6;
export const COLUMN_NUMERALS = ["I", "II", "III", "IV", "V", "VI"] as const;

export const PROJECTOR_IDS = ["red", "amber", "emerald", "cobalt"] as const;
export type ProjectorId = (typeof PROJECTOR_IDS)[number];

export type Rgb = readonly [number, number, number];

export interface ProjectorSpec {
  /** Colour word used in formulas, e.g. "Red". */
  readonly colour: string;
  /** Engraved on the projector's nameplate. */
  readonly plate: string;
  readonly source: "carbon-arc" | "laser";
  readonly rgb: Rgb;
  /** Wheel apertures that are glazed, as aperture indices at wheel position 0. */
  readonly windows: readonly number[];
}

export const PROJECTORS: Readonly<Record<ProjectorId, ProjectorSpec>> = {
  red: { colour: "Red", plate: "Red Arc", source: "carbon-arc", rgb: [255, 64, 48], windows: [0, 1, 2, 4] },
  amber: { colour: "Amber", plate: "Amber Arc", source: "carbon-arc", rgb: [255, 176, 32], windows: [0, 2, 4, 5] },
  emerald: { colour: "Emerald", plate: "Emerald Laser", source: "laser", rgb: [40, 214, 120], windows: [0, 4] },
  cobalt: { colour: "Cobalt", plate: "Cobalt Laser", source: "laser", rgb: [56, 104, 255], windows: [2, 3, 4, 5] },
};

export const PIGMENT_IDS = ["terra_cotta_dawn", "lagoon_violet", "gilded_ivory"] as const;
export type PigmentId = (typeof PIGMENT_IDS)[number];

export interface PigmentSpec {
  readonly name: string;
  readonly recipe: readonly ProjectorId[];
}

export const PIGMENTS: Readonly<Record<PigmentId, PigmentSpec>> = {
  terra_cotta_dawn: { name: "Terra Cotta Dawn", recipe: ["red", "amber"] },
  lagoon_violet: { name: "Lagoon Violet", recipe: ["red", "cobalt"] },
  gilded_ivory: { name: "Gilded Ivory", recipe: ["amber", "emerald", "cobalt"] },
};

/** Maybeck's frieze assignments, column I to VI. */
export const COLUMN_TARGETS: readonly PigmentId[] = [
  "terra_cotta_dawn",
  "gilded_ivory",
  "lagoon_violet",
  "gilded_ivory",
  "lagoon_violet",
  "terra_cotta_dawn",
];

export interface SearchlightState extends MachineState {
  /** Detent each gobo wheel sits on, 0..5 (clockwise from its home mark). */
  readonly wheels: Readonly<Record<ProjectorId, number>>;
}

export type SearchlightAction = {
  readonly type: "rotate";
  readonly projector: ProjectorId;
  readonly direction: -1 | 1;
};

const mod = (value: number, n: number) => ((value % n) + n) % n;

/** Does this projector's wheel, at `position`, pass light to `column`? */
export function wheelLights(projector: ProjectorId, position: number, column: number): boolean {
  return PROJECTORS[projector].windows.includes(mod(column - position, WHEEL_POSITIONS));
}

export function isLit(state: SearchlightState, projector: ProjectorId, column: number): boolean {
  return wheelLights(projector, state.wheels[projector], column);
}

/** Columns a projector currently reaches, ascending. */
export function litColumns(state: SearchlightState, projector: ProjectorId): readonly number[] {
  return Array.from({ length: COLUMN_COUNT }, (_, column) => column).filter((column) =>
    isLit(state, projector, column),
  );
}

/** Beams landing on a column, in projector order. */
export function columnBeams(state: SearchlightState, column: number): readonly ProjectorId[] {
  return PROJECTOR_IDS.filter((projector) => isLit(state, projector, column));
}

function sameSet(a: readonly ProjectorId[], b: readonly ProjectorId[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

export function columnMatches(state: SearchlightState, column: number): boolean {
  const target = COLUMN_TARGETS[column];
  return target !== undefined && sameSet(columnBeams(state, column), PIGMENTS[target].recipe);
}

export function matchedCount(state: SearchlightState): number {
  let count = 0;
  for (let column = 0; column < COLUMN_COUNT; column += 1) if (columnMatches(state, column)) count += 1;
  return count;
}

/** Additive ("screen") mix of beams: each channel is 1 - Π(1 - c). No beams is darkness. */
export function mixRgb(beams: readonly ProjectorId[]): Rgb {
  const dark: [number, number, number] = [1, 1, 1];
  for (const beam of beams) {
    PROJECTORS[beam].rgb.forEach((channel, index) => {
      dark[index] = (dark[index] as number) * (1 - channel / 255);
    });
  }
  return [Math.round((1 - dark[0]) * 255), Math.round((1 - dark[1]) * 255), Math.round((1 - dark[2]) * 255)];
}

export function rgbCss(rgb: Rgb): string {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

/** "Red + Amber", or "darkness" when nothing reaches the frieze. */
export function describeBeams(beams: readonly ProjectorId[]): string {
  return beams.length === 0 ? "darkness" : beams.map((beam) => PROJECTORS[beam].colour).join(" + ");
}

export function numeralList(columns: readonly number[]): string {
  return columns.length === 0 ? "none" : columns.map((column) => COLUMN_NUMERALS[column]).join(", ");
}

/** The one wheel setting that satisfies Maybeck's notes. */
export const SOLVED_WHEELS: Readonly<Record<ProjectorId, number>> = { red: 4, amber: 1, emerald: 3, cobalt: 5 };

function reduce(state: SearchlightState, action: SearchlightAction): SearchlightState {
  if (state.status !== "open") return state;
  const wheels = {
    ...state.wheels,
    [action.projector]: mod(state.wheels[action.projector] + action.direction, WHEEL_POSITIONS),
  };
  const next: SearchlightState = { ...state, wheels, fx: NO_FX };
  const spec = PROJECTORS[action.projector];
  const reach = numeralList(litColumns(next, action.projector));
  const matched = matchedCount(next);
  const fx: Fx[] = [
    {
      cue: "sfx_wigwag_disc_click",
      rumble: "brass_tumbler_click",
      say:
        state.mode === "amateur"
          ? `Click. The ${spec.colour} gobo now lights friezes ${reach}. ${matched} of ${COLUMN_COUNT} friezes match the 1915 notes.`
          : `Click. The ${spec.colour} gobo now lights friezes ${reach}.`,
    },
  ];
  if (matched < COLUMN_COUNT) return { ...next, fx };
  fx.push({
    cue: "sfx_exposition_chime_harmonic",
    rumble: "default",
    say: "All six friezes glow in the 1915 Scintillator palette. {{suspects.suspect_palace.firstName}}'s rehearsal can begin.",
  });
  return { ...next, status: "solved", fx };
}

function create(mode: SleuthMode): SearchlightState {
  return {
    mode,
    status: "open",
    fx: NO_FX,
    // The stage crew left every wheel on its home mark.
    wheels: { red: 0, amber: 0, emerald: 0, cobalt: 0 },
  };
}

/** Turn each wheel the short way round to its solved detent. */
function solution(mode: SleuthMode): readonly SearchlightAction[] {
  const start = create(mode).wheels;
  const script: SearchlightAction[] = [];
  for (const projector of PROJECTOR_IDS) {
    const forward = mod(SOLVED_WHEELS[projector] - start[projector], WHEEL_POSITIONS);
    const direction: -1 | 1 = forward <= WHEEL_POSITIONS / 2 ? 1 : -1;
    const steps = direction === 1 ? forward : WHEEL_POSITIONS - forward;
    for (let step = 0; step < steps; step += 1) script.push({ type: "rotate", projector, direction });
  }
  return script;
}

/** Amateur hint shimmer: the first gobo that is not yet on its solved detent. */
export function suggestedControls(state: SearchlightState): readonly string[] {
  if (state.status !== "open") return [];
  const wrong = PROJECTOR_IDS.find((projector) => state.wheels[projector] !== SOLVED_WHEELS[projector]);
  return wrong ? [`gobo:${wrong}`] : [];
}

export const searchlightLogic: PuzzleLogic<SearchlightState, SearchlightAction> = {
  puzzleId: "puzzle_05_keynote_rgb_searchlight",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
