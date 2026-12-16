import { useRef, useState, type CSSProperties } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Knob,
  Plate,
  PuzzleBoard,
  useAutoFocus,
  usePuzzleMachine,
  useRotate,
  useSignalPulse,
} from "../kit/index.js";
import {
  COLUMN_NUMERALS,
  COLUMN_TARGETS,
  PIGMENTS,
  PIGMENT_IDS,
  PROJECTORS,
  PROJECTOR_IDS,
  WHEEL_POSITIONS,
  columnBeams,
  columnMatches,
  describeBeams,
  isLit,
  litColumns,
  mixRgb,
  numeralList,
  rgbCss,
  searchlightLogic,
  suggestedControls,
  type PigmentId,
  type ProjectorId,
} from "./logic.js";
import "./styles.css";

/**
 * Puzzle 05 — 1915-Meets-2026 Keynote RGB Searchlight & Lagoon Sequencer (Act IV, lagoon pavilion).
 *
 * The Palace of Fine Arts colonnade at night, seen from the lighting console: six columns with
 * Greco-Roman frieze panels, four searchlights, four glass gobo wheels. Beams are drawn with
 * `mix-blend-mode: screen`, so overlapping colours really do add on the friezes.
 *
 *   Amateur — every column carries its target swatch, live blended swatch, pigment name and a
 *             tick once it matches.
 *   Master  — bare stone: read the mixed light itself against Maybeck's 1915 formulas.
 */

/** Scene coordinates are percentages of the board face (the SVG is stretched to fill it). */
const COLUMN_X: readonly number[] = [11, 26.6, 42.2, 57.8, 73.4, 89];
const PROJECTOR_X: Readonly<Record<ProjectorId, number>> = { red: 9.5, amber: 26.5, emerald: 73.5, cobalt: 90.5 };
const LENS_Y = 64.5;
const FRIEZE_TOP = 6.5;
const FRIEZE_BOTTOM = 17.5;
const FRIEZE_HALF = 5.6;
const DETENT_DEG = 360 / WHEEL_POSITIONS;

const STARS: readonly (readonly [number, number, number])[] = [
  [4, 3, 0.9],
  [18.5, 1.6, 0.6],
  [34, 2.8, 1],
  [49.5, 1.2, 0.7],
  [65.5, 2.6, 0.9],
  [81, 1.5, 0.6],
  [96, 3.4, 1],
  [19, 30, 0.6],
  [34.5, 36, 0.8],
  [50, 24, 0.6],
  [65.8, 33, 0.9],
  [81.5, 28, 0.6],
  [3.5, 40, 0.7],
  [96.5, 44, 0.8],
];

/** Point on the gobo wheel art: `angle` in degrees clockwise from straight up. */
function wheelPoint(radius: number, angle: number): string {
  const radians = (angle * Math.PI) / 180;
  return `${(50 + radius * Math.sin(radians)).toFixed(2)} ${(50 - radius * Math.cos(radians)).toFixed(2)}`;
}

function aperturePath(index: number): string {
  const from = index * DETENT_DEG - 23;
  const to = index * DETENT_DEG + 23;
  return [
    `M ${wheelPoint(13, from)}`,
    `L ${wheelPoint(31, from)}`,
    `A 31 31 0 0 1 ${wheelPoint(31, to)}`,
    `L ${wheelPoint(13, to)}`,
    `A 13 13 0 0 0 ${wheelPoint(13, from)}`,
    "Z",
  ].join(" ");
}

const APERTURES: readonly string[] = Array.from({ length: WHEEL_POSITIONS }, (_, index) => aperturePath(index));

/** The rotating part: brass rim, blued-steel disc, six apertures (glazed or blanked). */
function GoboWheel({ projector }: { readonly projector: ProjectorId }) {
  const spec = PROJECTORS[projector];
  const glass = rgbCss(spec.rgb);
  return (
    <svg viewBox="0 0 100 100" className="p05-wheel" aria-hidden="true">
      <circle cx="50" cy="50" r="36.5" className="p05-wheel__rim" />
      <circle cx="50" cy="50" r="33" className="p05-wheel__disc" />
      {APERTURES.map((path, index) =>
        spec.windows.includes(index) ? (
          <path key={index} d={path} className="p05-wheel__glass" style={{ fill: glass }} />
        ) : (
          <path key={index} d={path} className="p05-wheel__blank" />
        ),
      )}
      {APERTURES.map((path, index) =>
        spec.windows.includes(index) ? <path key={`g${index}`} d={path} className="p05-wheel__glint" /> : null,
      )}
      <circle cx="50" cy="50" r="10" className="p05-wheel__hub" />
      <circle cx="50" cy="50" r="3.2" className="p05-wheel__pin" />
      <path d="M46.6 46.6 L53.4 53.4 M53.4 46.6 L46.6 53.4" className="p05-wheel__slot" />
    </svg>
  );
}

/** The fixed bezel: one Roman numeral per column, so a window under "IV" lights frieze IV. */
function GoboBezel() {
  return (
    <svg viewBox="0 0 100 100" className="p05-bezel" aria-hidden="true">
      <circle cx="50" cy="50" r="48.5" className="p05-bezel__ring" />
      {COLUMN_NUMERALS.map((numeral, index) => {
        const [x, y] = wheelPoint(43.2, index * DETENT_DEG).split(" ").map(Number) as [number, number];
        return (
          <text key={numeral} x={x} y={y + 2.6} textAnchor="middle" className="p05-bezel__numeral">
            {numeral}
          </text>
        );
      })}
    </svg>
  );
}

function Swatch({ beams, title }: { readonly beams: readonly ProjectorId[]; readonly title: string }) {
  return (
    <span
      className={`p05-swatch${beams.length === 0 ? " is-dark" : ""}`}
      style={{ "--swatch": rgbCss(mixRgb(beams)) } as CSSProperties}
      title={title}
    />
  );
}

function friezesOf(pigment: PigmentId): readonly number[] {
  return COLUMN_TARGETS.flatMap((target, column) => (target === pigment ? [column] : []));
}

export default function KeynoteSearchlight(props: PuzzleComponentProps) {
  const { definition, inputModality, sleuthMode, hintSignal } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const { state, dispatch, caption } = usePuzzleMachine(searchlightLogic, props, {
    intro: "Four searchlights, six friezes. Turn each glass gobo until every frieze shows its 1915 colour.",
  });
  const amateur = sleuthMode === "amateur";
  const hinting = useSignalPulse(hintSignal) && amateur;
  const nudged = hinting ? suggestedControls(state) : [];
  const [selected, setSelected] = useState<ProjectorId>("red");

  // Wheels turn the short way round even across the 5 → 0 wrap: keep a cumulative angle.
  const spin = useRef<Record<ProjectorId, { position: number; angle: number }>>({
    red: { position: 0, angle: 0 },
    amber: { position: 0, angle: 0 },
    emerald: { position: 0, angle: 0 },
    cobalt: { position: 0, angle: 0 },
  });
  for (const projector of PROJECTOR_IDS) {
    const track = spin.current[projector];
    const position = state.wheels[projector];
    if (track.position !== position) {
      let delta = position - track.position;
      if (delta > WHEEL_POSITIONS / 2) delta -= WHEEL_POSITIONS;
      if (delta < -WHEEL_POSITIONS / 2) delta += WHEEL_POSITIONS;
      track.angle += delta * DETENT_DEG;
      track.position = position;
    }
  }

  const turn = (projector: ProjectorId, direction: -1 | 1) => {
    setSelected(projector);
    dispatch({ type: "rotate", projector, direction });
  };

  useAutoFocus(rootRef);
  useRotate(rootRef, (direction, ctl) => {
    const focused = ctl?.startsWith("gobo:") ? (ctl.slice(5) as ProjectorId) : selected;
    turn(focused, direction);
  });

  const solved = state.status === "solved";

  return (
    <PuzzleBoard
      ref={rootRef}
      label="Lagoon searchlight console"
      definition={definition}
      modality={inputModality}
      caption={caption}
      status={state.status}
      skin="iron"
      className={`p05${solved ? " is-solved" : ""}`}
      controlsNote={
        inputModality === "mouse_keyboard"
          ? "Drag a gobo round, click its left or right half, scroll over it, or use [ and ]."
          : undefined
      }
    >
      <svg className="p05-scene" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="p05-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#050a1f" />
            <stop offset="0.55" stopColor="#141a40" />
            <stop offset="1" stopColor="#3a2c50" />
          </linearGradient>
          <linearGradient id="p05-lagoon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a2a4c" />
            <stop offset="1" stopColor="#0a0e1e" />
          </linearGradient>
          <linearGradient id="p05-stone" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#5d5a66" />
            <stop offset="0.45" stopColor="#8f8a94" />
            <stop offset="1" stopColor="#3e3c48" />
          </linearGradient>
          <linearGradient id="p05-deck" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a2630" />
            <stop offset="1" stopColor="#0e0c12" />
          </linearGradient>
          {PROJECTOR_IDS.map((projector) => (
            <linearGradient key={projector} id={`p05-beam-${projector}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor={rgbCss(PROJECTORS[projector].rgb)} stopOpacity="0.62" />
              <stop offset="1" stopColor={rgbCss(PROJECTORS[projector].rgb)} stopOpacity="0.2" />
            </linearGradient>
          ))}
        </defs>

        <rect x="0" y="0" width="100" height="56" fill="url(#p05-sky)" />
        {STARS.map(([x, y, size], index) => (
          <rect key={index} x={x} y={y} width={size * 0.28} height={size * 0.5} className="p05-star" />
        ))}
        {/* The rotunda dome, a darker shape against the sky. */}
        <path d="M 30 53 L 30 33 Q 50 3 70 33 L 70 53 Z" className="p05-dome" />
        <rect x="0" y="52.5" width="100" height="8.5" fill="url(#p05-lagoon)" />
        <rect x="0" y="60.5" width="100" height="39.5" fill="url(#p05-deck)" />
        <rect x="0" y="60.3" width="100" height="0.7" className="p05-deck-rail" />

        {COLUMN_X.map((cx, column) => {
          const beams = columnBeams(state, column);
          const matched = columnMatches(state, column);
          return (
            <g key={column} className={`p05-column${matched ? " is-matched" : ""}`}>
              {/* Shaft, capital, base. */}
              <rect x={cx - 3.8} y="49.5" width="7.6" height="3" fill="url(#p05-stone)" />
              <rect x={cx - 2.8} y="23.5" width="5.6" height="26" fill="url(#p05-stone)" />
              {[-1.5, 0, 1.5].map((offset) => (
                <rect key={offset} x={cx + offset - 0.22} y="24.5" width="0.44" height="24" className="p05-flute" />
              ))}
              <path
                d={`M ${cx - 4.6} 19 L ${cx + 4.6} 19 L ${cx + 3} 23.5 L ${cx - 3} 23.5 Z`}
                fill="url(#p05-stone)"
              />
              <rect x={cx - 6.3} y="4.3" width="12.6" height="2.2" fill="url(#p05-stone)" />
              <rect x={cx - 6.1} y={FRIEZE_BOTTOM} width="12.2" height="1.6" fill="url(#p05-stone)" />
              {/* Frieze: dark stone, then one screen-blended wash per beam that reaches it. */}
              <rect
                x={cx - FRIEZE_HALF}
                y={FRIEZE_TOP}
                width={FRIEZE_HALF * 2}
                height={FRIEZE_BOTTOM - FRIEZE_TOP}
                className="p05-frieze"
              />
              {PROJECTOR_IDS.map((projector) => (
                <g key={projector} className={`p05-wash${beams.includes(projector) ? " is-on" : ""}`}>
                  <rect
                    x={cx - FRIEZE_HALF}
                    y={FRIEZE_TOP}
                    width={FRIEZE_HALF * 2}
                    height={FRIEZE_BOTTOM - FRIEZE_TOP}
                    fill={rgbCss(PROJECTORS[projector].rgb)}
                  />
                  <rect
                    x={cx - 2.8}
                    y="23.5"
                    width="5.6"
                    height="26"
                    fill={rgbCss(PROJECTORS[projector].rgb)}
                    opacity="0.2"
                  />
                </g>
              ))}
              {/* Relief: three robed figures and a dentil band, as shadow over the lit stone. */}
              {[-3.5, 0, 3.5].map((offset) => {
                const fx = cx + offset;
                return (
                  <g key={offset} className="p05-relief">
                    <ellipse cx={fx} cy="9.2" rx="0.62" ry="1" />
                    <path
                      d={`M ${fx - 1.05} 17.2 L ${fx - 0.7} 10.8 Q ${fx} 9.6 ${fx + 0.7} 10.8 L ${fx + 1.05} 17.2 Z`}
                    />
                  </g>
                );
              })}
              <path
                d={`M ${cx - 5.4} 7.3 H ${cx + 5.4}`}
                className="p05-relief-line"
                strokeDasharray="0.7 0.5"
                vectorEffect="non-scaling-stroke"
              />
              <rect
                x={cx - FRIEZE_HALF}
                y={FRIEZE_TOP}
                width={FRIEZE_HALF * 2}
                height={FRIEZE_BOTTOM - FRIEZE_TOP}
                className="p05-frieze-edge"
                vectorEffect="non-scaling-stroke"
              />
              {/* Reflection on the lagoon. */}
              <rect
                x={cx - 2.8}
                y="53.2"
                width="5.6"
                height="6.6"
                className="p05-reflection"
                style={{ fill: rgbCss(mixRgb(beams)), opacity: beams.length === 0 ? 0 : 0.34 }}
              />
            </g>
          );
        })}

        {/* Beams: every projector-to-column cone exists; only the glazed ones are lit. */}
        {PROJECTOR_IDS.map((projector) => {
          const px = PROJECTOR_X[projector];
          return (
            <g key={projector} className={`p05-beams${selected === projector ? " is-selected" : ""}`}>
              {COLUMN_X.map((cx, column) => (
                <polygon
                  key={column}
                  className={`p05-beam${isLit(state, projector, column) ? " is-on" : ""}`}
                  points={`${px - 0.9},${LENS_Y} ${px + 0.9},${LENS_Y} ${cx + FRIEZE_HALF},${FRIEZE_BOTTOM} ${cx - FRIEZE_HALF},${FRIEZE_BOTTOM}`}
                  fill={`url(#p05-beam-${projector})`}
                />
              ))}
              {/* Lamp house and glowing lens. */}
              <path
                d={`M ${px - 2.6} 67.4 L ${px + 2.6} 67.4 L ${px + 1.5} 63 L ${px - 1.5} 63 Z`}
                className="p05-hood"
                vectorEffect="non-scaling-stroke"
              />
              <ellipse cx={px} cy="63.3" rx="1.5" ry="0.9" fill={rgbCss(PROJECTORS[projector].rgb)} className="p05-lens" />
            </g>
          );
        })}
      </svg>

      {COLUMN_X.map((cx, column) => {
        const target = COLUMN_TARGETS[column] as PigmentId;
        const beams = columnBeams(state, column);
        const matched = columnMatches(state, column);
        return (
          <div key={column} className="p05-col" style={{ left: `${cx}%` }}>
            <span className="p05-col__numeral">{COLUMN_NUMERALS[column]}</span>
            {amateur && (
              <div
                className={`p05-col__info${matched ? " is-matched" : ""}`}
                role="img"
                aria-label={`Frieze ${COLUMN_NUMERALS[column]}: wants ${PIGMENTS[target].name}, now ${describeBeams(beams)}${matched ? ", matched" : ""}`}
              >
                <span className="p05-col__swatches">
                  <Swatch beams={PIGMENTS[target].recipe} title="1915 notes" />
                  <span className="p05-col__arrow">{matched ? "=" : "≠"}</span>
                  <Swatch beams={beams} title="On the frieze now" />
                </span>
                <span className="p05-col__name">{PIGMENTS[target].name}</span>
                {matched && <span className="p05-col__tick">✓</span>}
              </div>
            )}
          </div>
        );
      })}

      {PROJECTOR_IDS.map((projector, index) => {
        const spec = PROJECTORS[projector];
        const ctl = `gobo:${projector}`;
        return (
          <div
            key={projector}
            className={`p05-projector${selected === projector ? " is-selected" : ""}`}
            style={{ left: `${PROJECTOR_X[projector]}%`, "--beam": rgbCss(spec.rgb) } as CSSProperties}
            onFocusCapture={() => setSelected(projector)}
          >
            <Knob
              ctl={ctl}
              label={`${spec.colour} ${spec.source} gobo wheel`}
              valueText={`lighting friezes ${numeralList(litColumns(state, projector))}`}
              angle={spin.current[projector].angle}
              stepDeg={30}
              onStep={(direction) => turn(projector, direction)}
              autoFocus={index === 0}
              disabled={solved}
              className={`p05-gobo${nudged.includes(ctl) ? " tk-nudge" : ""}`}
              overlay={<GoboBezel />}
            >
              <GoboWheel projector={projector} />
            </Knob>
            <Plate tone="bakelite" className="p05-projector__plate">
              {spec.plate}
            </Plate>
          </div>
        );
      })}

      <div className="p05-notes">
        <p className="p05-notes__head">
          Maybeck · Scintillator Notes · <span>1915</span>
        </p>
        <ul className="p05-notes__list">
          {PIGMENT_IDS.map((pigment) => (
            <li key={pigment}>
              <strong>{PIGMENTS[pigment].name}</strong>
              <span className="p05-notes__recipe">
                {PIGMENTS[pigment].recipe.map((beam, index) => (
                  <span key={beam}>
                    {index > 0 && " + "}
                    <i style={{ background: rgbCss(PROJECTORS[beam].rgb) }} />
                    {PROJECTORS[beam].colour}
                  </span>
                ))}
              </span>
              <span className="p05-notes__friezes">friezes {numeralList(friezesOf(pigment)).replace(",", " &")}</span>
            </li>
          ))}
        </ul>
        <p className="p05-notes__foot">A glazed window under a numeral lights that frieze.</p>
      </div>

      {solved && <div className="p05-bloom" aria-hidden="true" />}
    </PuzzleBoard>
  );
}
