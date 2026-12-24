import {
  useEffect,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type { PuzzleComponentProps } from "../types.js";
import type { SoundCueId } from "../../contracts/audio.js";
import {
  COASTAL_GRID,
  FLASH_ORDER,
  HORN_SAMPLES,
  TELEGRAPH,
  hazardLimit,
  initialHistory,
  OBSCURA_PX_PER_DEGREE,
  opticalError,
  opticalFocus,
  cutterFlashVisible,
  rangePosition,
  reduceHistory,
  type HistoryAction,
  type HistoryNumber,
  type HistoryState,
} from "./model.js";
import "./history.css";
import { sleuthCursorStore } from "../../ui/focus-nav.js";
import { CipherDisc } from "./Instruments.js";
import { Part, Dial, type Controls } from "./HistoryControls.js";

const CUES: Record<HistoryNumber, SoundCueId> = {
  7: "sfx_wigwag_disc_click",
  8: "sfx_safe_tumbler_click",
  9: "sfx_cannon_traverse_crank",
  10: "sfx_dumbwaiter_pulley_glide",
  11: "sfx_camera_obscura_lens_slide",
  12: "sfx_exposition_chime_harmonic",
  13: "sfx_gold_slug_water_plunge",
};
export const HISTORY_TOUCH_TARGET_PX = 56;
export const HISTORY_GAMEPAD_HOOKS = [
  "dpad_snap_via_hud",
  "cross_via_hud",
  "circle_via_host",
  "l1",
  "r1",
  "r2_magazine",
] as const;
function useHistory(props: PuzzleComponentProps, number: HistoryNumber) {
  const [s, dispatch] = useReducer(
    (state: HistoryState, action: HistoryAction | { type: "reset" }) =>
      action.type === "reset"
        ? initialHistory(number, props.sleuthMode)
        : reduceHistory(state, action),
    undefined,
    () => initialHistory(number, props.sleuthMode),
  );
  const root = useRef<HTMLDivElement>(null);
  const notified = useRef(false);
  const resetting = useRef(false);
  const echoPlayed = useRef(false);
  const live = useRef({ props, s });
  live.current = { props, s };
  useEffect(() => {
    notified.current = false;
    resetting.current = true;
    dispatch({ type: "reset" });
  }, [props.resetSignal, props.sleuthMode, number]);
  useEffect(() => {
    if (resetting.current) {
      if (s.status === "playing") resetting.current = false;
      return;
    }
    if (s.status === "playing" || notified.current) return;
    notified.current = true;
    if (s.status === "solved") live.current.props.onSolved();
    else live.current.props.onFailed();
  }, [s.status, props.resetSignal, props.sleuthMode, number]);
  useEffect(() => {
    if (number !== 8) return;
    if (!s.running) {
      echoPlayed.current = false;
      return;
    }
    const sample = HORN_SAMPLES[s.values[0]!]!;
    if (s.elapsed >= sample.delay && !echoPlayed.current) {
      echoPlayed.current = true;
      live.current.props.playCue(sample.cue);
      live.current.props.rumble("foghorn_bass_swell");
    }
  }, [number, s.running, s.elapsed, s.values]);
  useEffect(() => {
    if (number !== 11) return;
    // Lens sticks own analog input in this close-up. D-Pad/Cross/Circle remain
    // with the existing host; preserve the user's optional cursor preference.
    const previousEnabled = sleuthCursorStore.getState().enabled;
    const disableCursor = () =>
      sleuthCursorStore.setState({
        enabled: false,
        visible: false,
        captured: false,
      });
    disableCursor();
    const unsubscribe = sleuthCursorStore.subscribe((state) => {
      if (state.enabled) disableCursor();
    });
    return () => {
      unsubscribe();
      sleuthCursorStore.setState({ enabled: previousEnabled });
    };
  }, [number]);
  const previousDetent = useRef(0);
  useEffect(() => {
    if (number !== 10) return;
    const detent = Math.floor(s.values[4]!);
    if (detent > previousDetent.current) {
      live.current.props.rumble("cannon_gear_grind");
      live.current.props.playCue("sfx_dumbwaiter_pulley_glide");
    }
    previousDetent.current = detent;
  }, [number, s.values]);
  useEffect(() => {
    let previous = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const ms = now - previous;
      previous = now;
      if (!document.hidden) dispatch({ type: "tick", ms });
    }, 40);
    return () => window.clearInterval(timer);
  }, []);
  const send = (action: HistoryAction) => {
    const current = live.current;
    if (current.s.status !== "playing") return;
    current.props.rumble();
    if (
      number === 8 &&
      action.type === "press" &&
      action.index === 3 &&
      !current.s.running
    )
      current.props.playCue("sfx_safe_tumbler_click");
    else if (action.type !== "tick") current.props.playCue(CUES[number]);
    dispatch(action);
  };
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    let raf = 0;
    let previous: boolean[] | undefined;
    let previousTime = performance.now();
    const stickRepeat = [0, 0];
    const poll = () => {
      const now = performance.now();
      const dt = Math.min(100, now - previousTime);
      previousTime = now;
      let pad: Gamepad | undefined;
      try {
        pad = [...navigator.getGamepads()].find(
          (p): p is Gamepad => !!p && p.connected && p.mapping === "standard",
        );
      } catch {
        /* unavailable controller API */
      }
      if (pad) {
        const pressed = pad.buttons.map((b) => b.pressed || b.value > 0.5);
        // D-Pad / Cross / Circle belong to EngineRuntime's HUD adapter. Only consume
        // shoulders and R2, which the host does not dispatch in close-up context.
        if (previous) {
          const focused = document.activeElement as HTMLElement | null;
          const index =
            focused && root.current?.contains(focused)
              ? Number(focused.dataset.historyIndex)
              : NaN;
          if (Number.isFinite(index))
            for (const [button, delta] of [
              [4, -1],
              [5, 1],
            ] as const)
              if (pressed[button] && !previous[button])
                sendRef.current({ type: "turn", index, delta });
          if (number === 11 && (index === 1 || index === 2)) {
            // Lens sticks are active only while a lens vernier has HUD focus.
            // The optional host cursor is suspended while these lens sticks own input.
            for (const [stick, axis, lens] of [
              [0, 1, 1],
              [1, 3, 2],
            ] as const) {
              const value = pad.axes[axis] ?? 0;
              if (Math.abs(value) < 0.55) stickRepeat[stick] = 0;
              else if (now >= stickRepeat[stick]!) {
                sendRef.current({
                  type: "turn",
                  index: lens,
                  delta: value < 0 ? 1 : -1,
                });
                stickRepeat[stick] = now + 220;
              }
            }
          }
          if (
            number === 10 &&
            !document.hidden &&
            (pad.buttons[7]?.value ?? 0) >= 0.15
          )
            dispatch({
              type: "pull",
              strength: pad.buttons[7]?.value ?? 0,
              ms: dt,
            });
        }
        previous = pressed;
      } else previous = undefined;
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [number]);
  return { s, send, root };
}
function Note({ children }: { children: ReactNode }) {
  return <aside className="hist-note">{children}</aside>;
}
function Plate({ children }: { children: ReactNode }) {
  return <div className="hist-plate">{children}</div>;
}
function Cipher({ c }: { c: Controls }) {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const decode = c.s.values
    .slice(0, 3)
    .map((n) => ["HGYZOUT", "YUAZN", "ZOKX"][n])
    .join("—")
    .replace(
      /[A-Z]/g,
      (letter) =>
        letters[
          (letters.indexOf(letter) - c.s.values[4]! + c.s.values[3]! + 26) % 26
        ]!,
    );
  const drag = useRef<number | null>(null);
  return (
    <>
      <Note>
        <b>Union Signal Corps · 1864</b>
        <p>
          Match the torn grain from left margin to right.{" "}
          {c.amateur
            ? "The plaque index is G. Set outer A opposite inner G, then read the tape."
            : "The Signal Corps protocol uses outer A as zero. The recovered plaque rubbing bears G. Deduce the relative ring offset."}
        </p>
        {c.amateur && (
          <small>
            Morse: B −••• · A •− · S ••• · T − · I •• · O −−− · N −• · U ••− · H
            •••• · E • · R •−•
          </small>
        )}
      </Note>
      <div className="hist-lightbox">
        {c.s.values.slice(0, 3).map((strip, slot) => (
          <div
            key={slot}
            onPointerDown={() => {
              drag.current = slot;
            }}
            onPointerUp={() => {
              if (drag.current !== null && drag.current !== slot)
                c.send({ type: "swap", from: drag.current, to: slot });
              drag.current = null;
            }}
          >
            <Part
              c={c}
              index={slot}
              selected={c.s.selected === slot}
              className={`hist-paper hist-paper--${strip}`}
            >
              <span className="hist-grain">
                {
                  [
                    "┌╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱",
                    "╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱",
                    "╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱╱┐",
                  ][strip]
                }
              </span>
              <code>{TELEGRAPH[strip]}</code>
              <span>{["H G Y Z O U T", "Y U A Z N", "Z O K X"][strip]}</span>
              {c.amateur && (
                <small>
                  Alignment guide:{" "}
                  {["left edge", "center", "right edge"][strip]}
                </small>
              )}
            </Part>
          </div>
        ))}
      </div>
      <CipherDisc outer={c.s.values[3]!} inner={c.s.values[4]!} />
      <div className="hist-row">
        <Dial
          c={c}
          index={3}
          label={`Outer ring · ${letters[c.s.values[3]!]}`}
          value={c.s.values[3]!}
          unit=" teeth"
        />
        <Dial
          c={c}
          index={4}
          label={`Inner ring · ${letters[c.s.values[4]!]}`}
          value={c.s.values[4]!}
          unit=" teeth"
        />
        <Plate>
          <small>DISC READING WINDOW</small>
          <strong>{decode}</strong>
          <Part c={c} index={5}>
            Press brass reading latch
          </Part>
        </Plate>
      </div>
    </>
  );
}
function Foghorn({ c }: { c: Controls }) {
  const sample = HORN_SAMPLES[c.s.values[0]!]!;
  const echo =
    c.s.running &&
    c.s.elapsed >= sample.delay &&
    c.s.elapsed - sample.delay < (c.amateur ? 260 : 140);
  const position = rangePosition(c.s);
  return (
    <>
      <Note>
        <b>Coastal acoustic survey · v = 1,105 ft/s</b>
        <p>
          Reflection range r = delay × 1,105 ÷ 2. Tune the resonator by pitch
          and cadence. Start on the beacon; capture the masonry echo peak. The
          visual resonator pulse carries the same timing as the sound.
        </p>
        <p>
          58.27 Hz / single 2 s / 18 s: South Tower · 77.78 Hz / double / 20 s:
          Mid-Span · 98 Hz / 1.5 s / 15 s: Lime Point
        </p>
      </Note>
      <div className="hist-fog">
        <svg viewBox="0 0 560 160" aria-label="Fog signal visual transcript">
          <path
            d="M0 130 H560 M80 130V30H95V130 M435 130V30H450V130 M90 40Q270 170 442 40"
            fill="none"
            stroke="#a4bfc3"
            strokeWidth="6"
          />
          <circle
            cx="90"
            cy="26"
            r={c.s.running && c.s.elapsed < 240 ? 15 : 7}
            fill="#ffe6a0"
          />
          <path
            d={`M0 145 ${Array.from({ length: 56 }, (_, i) => `L${i * 10} ${145 - Math.sin(i * 2) * (echo ? 18 : 3)}`).join(" ")}`}
            stroke="#caeaca"
            fill="none"
          />
        </svg>
        <div className={`hist-echo ${echo ? "hist-echo--lit" : ""}`}>
          {c.s.running && c.s.elapsed < 240
            ? "BEACON FLASH"
            : echo
              ? c.amateur
                ? "MASONRY ECHO PEAK"
                : "RESONATOR PULSE"
              : `${sample.hz} Hz · ${sample.cadence}`}
        </div>
      </div>
      <div className="hist-row">
        <Part c={c} index={0} rotate>
          Signal drum {c.s.values[0]! + 1}
          <strong>{c.amateur ? sample.station : `${sample.hz} Hz`}</strong>
        </Part>
        <Part c={c} index={1} rotate>
          Resonator tuning
          <strong>
            {c.amateur
              ? HORN_SAMPLES[c.s.values[1]!]!.station
              : `Chart station ${["S", "M", "L"][c.s.values[1]!]}`}
          </strong>
        </Part>
        <Part c={c} index={3} className="hist-stopwatch">
          <b>{(c.s.elapsed / 1000).toFixed(2)} s</b>
          {c.s.running ? "Capture echo / stop" : "Replay beacon / start"}
        </Part>
        <Dial c={c} index={2} label="Chart bearing" value={c.s.values[2]!} />
      </div>
      <div className="hist-row">
        <Plate>
          <b>Instrument survey baseline · feet</b>
          <p>S = (0, 0) · M = (1000, 0) · L = (0, 1000)</p>
          <p>
            x = (rS² − rM² + 1,000,000) ÷ 2,000
            <br />y = (rS² − rL² + 1,000,000) ÷ 2,000
          </p>
          <p>
            NW quadrant: bearing = 360° − atan(|x| ÷ y). Round to the nearest
            degree.
          </p>
          <div>
            Chronograph ledger:{" "}
            {c.s.marked
              .map(
                (n) =>
                  `${HORN_SAMPLES[n]!.hz} Hz: ${(HORN_SAMPLES[n]!.delay / 1000).toFixed(4)} s${c.amateur ? ` / ${c.s.values[3 + n]!.toFixed(1)} ft` : ""}`,
              )
              .join(" · ") || "No echoes recorded"}
          </div>
        </Plate>
        <div className="hist-chart">
          <svg
            viewBox="0 0 340 280"
            aria-label="Survey chart with three reflection circles and rotatable bearing sight"
          >
            <rect width="340" height="280" fill="#b7b28c" />
            {Array.from({ length: 11 }, (_, i) => (
              <path
                key={i}
                d={`M${i * 30} 0V280 M0 ${i * 30}H340`}
                stroke="#777e64"
                opacity=".4"
              />
            ))}
            {[
              [150, 190],
              [270, 190],
              [150, 70],
            ].map(([x, y], i) => (
              <g key={i}>
                <circle cx={x} cy={y} r="5" fill="#2e443c" />
                <text x={x! + 8} y={y! - 8} fill="#192e27">
                  {["S", "M", "L"][i]}
                </text>
                {c.amateur && c.s.marked.includes(i) && (
                  <circle
                    cx={x}
                    cy={y}
                    r={c.s.values[3 + i]! * 0.12}
                    fill="none"
                    stroke="#345f55"
                  />
                )}
              </g>
            ))}
            <path
              d="M150 190V50"
              stroke="#893c25"
              strokeWidth="3"
              transform={`rotate(${c.s.values[2]} 150 190)`}
            />
            {c.amateur && position && (
              <>
                <circle
                  cx={150 + position.x * 0.12}
                  cy={190 - position.y * 0.12}
                  r="7"
                  fill="#9a3e25"
                />
                <text x="16" y="258" fill="#23372f">
                  Intersection bearing: {Math.round(position.bearing)}° NW
                </text>
              </>
            )}
            <text x="155" y="20" fill="#23372f">
              N
            </text>
          </svg>
        </div>
      </div>
      <Part c={c} index={4}>
        Clamp triangulated sightline
      </Part>
    </>
  );
}
function Cannon({ c }: { c: Controls }) {
  const elevation = c.s.values[1]! * 5 + c.s.values[2]! * 2.5;
  return (
    <>
      <Note>
        <b>1864 ordnance table</b>
        <p>
          {c.amateur
            ? "Traverse 312° NW · breech +7.5°. Use the 5° and 2.5° oak quoins. This decommissioned cannon is a pointer."
            : "This decommissioned cannon is a pointer. The Battery Overlook table in the Notebook gives its traverse and breech elevation; the oak quoins stack."}
        </p>
      </Note>
      <div className="hist-cannon">
        <svg
          viewBox="0 0 600 250"
          aria-label="Iron cannon and graduated traverse arc"
        >
          <path
            d="M70 210Q300 100 530 210"
            stroke="#ba9b65"
            strokeWidth="20"
            fill="none"
          />
          {Array.from({ length: 21 }, (_, i) => (
            <g key={i}>
              <path
                d={`M${90 + i * 20} ${198 - Math.sin((i / 20) * Math.PI) * 50}v18`}
                stroke="#28231e"
              />
              <text
                x={90 + i * 20}
                y={232 - Math.sin((i / 20) * Math.PI) * 50}
                fill="#f1deb2"
                fontSize="10"
              >
                {300 + i}
              </text>
            </g>
          ))}
          <g transform={`rotate(${-elevation} 240 130)`}>
            <path
              d="M160 105Q140 90 130 120Q130 150 160 145L460 130V110Z"
              fill="#242e2d"
              stroke="#8a9890"
              strokeWidth="4"
            />
            <circle
              cx="220"
              cy="135"
              r="32"
              fill="#333"
              stroke="#ab956b"
              strokeWidth="5"
            />
          </g>
          <path d="M120 180L185 150V180Z" fill="#9a6536" />
          <path d="M190 180L250 165V180Z" fill="#b9844d" />
          <path
            d={`M${90 + (c.s.values[0]! - 300) * 20} 240v-30`}
            stroke="#f7dc86"
            strokeWidth="3"
          />
        </svg>
        {c.amateur && (
          <output className="hist-sight">
            AZ {c.s.values[0]}° · EL +{elevation}°
          </output>
        )}
      </div>
      <div className="hist-row">
        <Dial
          c={c}
          index={0}
          label="Iron traverse vernier"
          value={c.s.values[0]!}
        />
        <Part c={c} index={1} selected={!!c.s.values[1]} className="hist-quoin">
          Oak quoin · 5°
          <b>{c.s.values[1] ? "Seated under breech" : "On rack"}</b>
        </Part>
        <Part c={c} index={2} selected={!!c.s.values[2]} className="hist-quoin">
          Oak quoin · 2.5°
          <b>{c.s.values[2] ? "Seated under breech" : "On rack"}</b>
        </Part>
        <Part c={c} index={3} className="hist-stopwatch">
          Peer through brass bore-sight
        </Part>
      </div>
    </>
  );
}
/** Longer than either mode's "rapid pull" window, so scrolling the cord is always a gentle pull. */
export const CORD_WHEEL_INTERVAL_MS = 500;
function Magazine({ c }: { c: Controls }) {
  return (
    <>
      <Note>
        <b>Emergency embrasure rig</b>
        <p>
          {c.amateur
            ? "The percussion-cap wire binds the ramrod; the ramrod carries the hook to the exterior ringbolt. Suspend the shot canister only after the hook is seated."
            : "A ringbolt sits outside the high ventilation embrasure. The thin wire cannot span it alone, and the shot canister needs a secured pulley before it can carry a load."}{" "}
          Take up six gentle detents, pausing between pulls. Jerking the cord
          can snap the lash.
          {c.modality === "ps5_dualsense" && " With R2, hold below 80% pressure."}
        </p>
      </Note>
      <div className="hist-grate">
        <svg
          viewBox="0 0 580 230"
          aria-label="Ventilation embrasure and outer drop-bar"
        >
          <rect
            x="20"
            y="20"
            width="540"
            height="190"
            rx="70"
            fill="#101512"
            stroke="#705c48"
            strokeWidth="20"
          />
          {Array.from({ length: 8 }, (_, i) => (
            <path
              key={i}
              d={`M${80 + i * 60} 25V205`}
              stroke="#59615d"
              strokeWidth="10"
            />
          ))}
          <path
            d={`M40 ${150 - c.s.values[4]! * 12}H540`}
            stroke="#b28a5b"
            strokeWidth="14"
          />
          {c.s.stage >= 1 && (
            <path
              d="M80 185L280 60L450 60V155"
              fill="none"
              stroke="#d4c39a"
              strokeWidth="3"
            />
          )}
          {c.s.stage >= 3 && (
            <circle
              cx="450"
              cy="60"
              r="17"
              fill="none"
              stroke="#cbb88b"
              strokeWidth="6"
            />
          )}
          {c.s.stage >= 4 && (
            <rect
              x="425"
              y={155 + c.s.values[4]! * 3}
              width="50"
              height="40"
              fill="#8b6550"
            />
          )}
        </svg>
      </div>
      <div className="hist-row">
        {[
          "Bind cap wire",
          "Seat ramrod",
          "Hook ringbolt",
          "Suspend shot canister",
        ].map((label, i) => (
          <Part
            c={c}
            index={i}
            key={i}
            selected={!!c.s.values[i]}
            className={
              c.amateur && c.s.stage === i && c.s.running ? "hist-guided" : ""
            }
          >
            {label}
            <b>{c.s.values[i] ? "Attached" : "Loose"}</b>
          </Part>
        ))}
      </div>
      <div className="hist-row">
        <Part c={c} index={5}>
          Engage escape · start clock
        </Part>
        <Part c={c} index={4} rotate wheelIntervalMs={CORD_WHEEL_INTERVAL_MS}>
          Counterweight cord · pull gently
          <b>{c.s.values[4]!.toFixed(1)}/6 tension detents</b>
          <span>Strain: {Math.round((c.s.values[6]! / 3) * 100)}%</span>
        </Part>
        <Part c={c} index={6}>
          Release suspended canister
        </Part>
      </div>
    </>
  );
}
function Camera({ c }: { c: Controls }) {
  const focused = opticalFocus(c.s);
  const visible = cutterFlashVisible(c.s);
  const coordinate = COASTAL_GRID[FLASH_ORDER[c.s.stage] ?? 0];
  const { panDegrees, softness } = opticalError(c.s);
  return (
    <>
      <Note>
        <b>Seal Rocks periscope · 1907</b>
        <p>
          {c.amateur
            ? "Turn the roof mirror to 258° WSW to bring the cutter under the crosshair. Then sharpen the picture with the two lenses: the upper one goes up as the lower one goes down."
            : "Bring the cutter under the crosshair with the roof mirror, then balance the two lenses by eye. The turret calibration sheet in the Notebook has the settings."}{" "}
          Plot each of the five cutter signals on the coastal grid.
        </p>
        {c.amateur && <p>The lamp shows OPTICAL LOCK when all three agree.</p>}
      </Note>
      {c.modality === "ps5_dualsense" && (
        <p className="hist-instructions">
          Controller: focus either lens vernier, then use left stick for upper
          and right stick for lower. R3 disables the optional cursor during fine
          focus.
        </p>
      )}
      <div className="hist-projection">
        <svg
          viewBox="0 0 520 250"
          role="img"
          aria-label={
            visible
              ? `Projected cutter signal ${coordinate}`
              : "Diffuse coastal projection; shutter closed or lenses unfocused"
          }
        >
          <clipPath id="obscura-field">
            <ellipse cx="260" cy="125" rx="240" ry="115" />
          </clipPath>
          <ellipse cx="260" cy="125" rx="240" ry="115" fill="#bfd4b2" />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M${80 + i * 45} 40V210 M50 ${45 + i * 20}H470`}
              stroke="#55715c"
              opacity=".5"
            />
          ))}
          <g clipPath="url(#obscura-field)">
            {/* The mirror pans the coast; the lenses soften it. Both answer every notch. */}
            <g
              data-testid="obscura-scene"
              transform={`translate(${(-panDegrees * OBSCURA_PX_PER_DEGREE).toFixed(1)} 0)`}
              style={{ filter: softness > 0 ? `blur(${softness.toFixed(1)}px)` : undefined }}
            >
              <path
                d="M-900 160L-640 130L-420 160L-260 120L-120 160L40 150L110 95L150 160L360 150L420 90L470 160L640 125L800 160L1000 140L1200 160V170H-900Z"
                fill="#3b514b"
              />
              <path
                d="M220 180H295L280 200H230Z M255 180V130L285 170H255"
                fill="#304542"
              />
            </g>
            <path
              d="M260 104V128M260 152V176M224 140H248M272 140H296"
              stroke="#7a2f1d"
              strokeWidth="2"
              opacity=".75"
            />
            {visible && (
              <text
                x="260"
                y="95"
                textAnchor="middle"
                fontSize="32"
                fill="#fff4bd"
              >
                {coordinate}
              </text>
            )}
          </g>
        </svg>
        {c.amateur && (
          <span className="hist-sight">
            {focused ? "● OPTICAL LOCK" : "○ OUT OF FOCUS"}
          </span>
        )}
      </div>
      <div className="hist-row">
        <Dial c={c} index={0} label="Roof mirror" value={c.s.values[0]!} />
        <Dial
          c={c}
          index={1}
          label="Upper meniscus"
          value={c.s.values[1]!}
          unit=" mm"
        />
        <Dial
          c={c}
          index={2}
          label="Lower meniscus"
          value={c.s.values[2]!}
          unit=" mm"
        />
        <Part c={c} index={3}>
          Open cutter shutter / replay
        </Part>
      </div>
      <Plate>
        <b>Coastal plotting pins · {c.s.stage}/5 fixed</b>
        <div className="hist-row">
          {COASTAL_GRID.map((point, i) => (
            <Part
              c={c}
              key={point}
              index={4 + i}
              selected={c.s.marked.includes(i)}
            >
              {point}
            </Part>
          ))}
        </div>
      </Plate>
    </>
  );
}
function Rotunda({ c }: { c: Controls }) {
  const tones = ["I · C4", "II · E4", "III · G4", "IV · C5"];
  return (
    <>
      <Note>
        <b>1915 acoustic memorandum</b>
        <p>
          {c.amateur
            ? "Face the north dedication stone. Ascending C4, E4, G4, C5 chimes follow the inward-facing maidens clockwise."
            : "The north dedication begins a clockwise rising chord: C4, E4, G4, C5. Only sculptures looking into the dome face a diagonal focal partner."}{" "}
          Each focuses across the 120-foot diagonal onto its twin.
        </p>
      </Note>
      <div className="hist-rotunda">
        <svg viewBox="0 0 400 400" aria-hidden="true">
          <circle
            cx="200"
            cy="200"
            r="160"
            fill="#536056"
            stroke="#baa57c"
            strokeWidth="20"
          />
          <circle cx="200" cy="200" r="90" fill="#263b38" />
          {c.amateur &&
            c.s.stage > 0 &&
            [0, 2, 4, 6].map((n) => {
              const a = (n * Math.PI) / 4 - Math.PI / 2;
              return (
                <path
                  key={n}
                  d={`M${200 + 140 * Math.cos(a)} ${200 + 140 * Math.sin(a)}Q200 200 ${200 - 140 * Math.cos(a)} ${200 - 140 * Math.sin(a)}`}
                  stroke="#f6d68c"
                  fill="none"
                  strokeWidth="3"
                />
              );
            })}
          <circle
            cx="200"
            cy="200"
            r={35 + (c.s.stage % 3) * 10}
            fill="none"
            stroke="#e8cf8a"
            opacity=".6"
          />
        </svg>
        {c.s.values.map((tone, i) => {
          const a = (i * Math.PI) / 4 - Math.PI / 2;
          return (
            <Part
              c={c}
              index={i}
              key={i}
              rotate
              className="hist-plinth"
              style={{
                left: `${50 + 34 * Math.cos(a)}%`,
                top: `${50 + 34 * Math.sin(a)}%`,
              }}
            >
              <small>
                {["N", "NE", "E", "SE", "S", "SW", "W", "NW"][i]} ·{" "}
                {c.amateur
                  ? i % 2 === 0
                    ? "↓ inward"
                    : "↑ outward"
                  : i % 2 === 0
                    ? "◉ ↘"
                    : "↖ ◉"}
              </small>
              <b>{tone < 0 ? "Empty" : tones[tone]}</b>
            </Part>
          );
        })}
      </div>
      <div className="hist-row">
        {tones.map((tone, i) => (
          <Part
            c={c}
            index={8 + i}
            key={tone}
            selected={c.s.selected === 8 + i}
            className="hist-chime"
          >
            {tone}
          </Part>
        ))}
        <Part c={c} index={12}>
          Strike master chime
        </Part>
      </div>
    </>
  );
}
type HistoryMechanism = (props: { c: Controls }) => ReactNode;
const MECHANISMS = { 7: Cipher, 8: Foghorn, 9: Cannon, 10: Magazine, 11: Camera, 12: Rotunda };

export function HistoryPuzzle(props: PuzzleComponentProps & { number: keyof typeof MECHANISMS }) {
  return <HistoryFrame {...props} mechanism={MECHANISMS[props.number]}
    className={`hist-workbench hist-workbench--${props.number}`} />;
}

export function HistoryFrame(
  props: PuzzleComponentProps & { number: HistoryNumber; mechanism: HistoryMechanism; className: string },
) {
  const { s, send, root } = useHistory(props, props.number);
  const c = { s, send, amateur: props.sleuthMode === "amateur", modality: props.inputModality };
  const Mechanism = props.mechanism;
  const hazard = props.number === 10 || props.number === 13;
  return (
    <div
      ref={root}
      className={props.className}
      data-history-puzzle={props.number}
      onKeyDown={(event) => {
        if (event.code !== "KeyQ" && event.code !== "KeyE") return;
        const index = Number(
          (event.target as HTMLElement).dataset.historyIndex,
        );
        if (!Number.isFinite(index)) return;
        event.preventDefault();
        event.stopPropagation();
        send({ type: "turn", index, delta: event.code === "KeyQ" ? -1 : 1 });
      }}
    >
      <p className="hist-instructions">
        {props.inputModality === "ps5_dualsense"
          ? "D-Pad: focus · ✕: use · L1/R1: turn · ○: step back"
          : props.inputModality === "mobile_touch"
            ? "Tap: use · drag: turn"
            : "Click: use · drag or scroll: turn · Tab: focus · Q/E: turn · Esc: step back"}
      </p>
      {hazard && (
        <div
          className="hist-tide"
          role="timer"
          aria-label="Remaining escape time"
        >
          <span
            style={{
              width: `${Math.min(100, (s.elapsed / hazardLimit(s)) * 100)}%`,
            }}
          />
          {s.running
            ? `${Math.max(0, Math.ceil((hazardLimit(s) - s.elapsed) / 1000))} s remaining`
            : "Clock starts when the mechanism is engaged"}
        </div>
      )}
      <Mechanism c={c} />
      <p className="hist-status" role="status">
        {s.message}
      </p>
      {props.hintSignal > 0 && c.amateur && (
        <Note>
          {props.definition.difficultyRules.amateurSummary} Follow the engraved
          reference card and the illuminated instrument marks.
        </Note>
      )}
    </div>
  );
}
