import { useEffect, useRef } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Dial,
  MetalButton,
  Rig,
  feedback,
  useMechanism,
  useOutcome,
  useTechInput,
  clamp,
} from "../shared.js";
import {
  initialRadar,
  stepRadar,
  tidalDrift,
  patrolAt,
  BUOYS,
} from "./model.js";
export default function BayRadar(p: PuzzleComponentProps) {
  const [s, set] = useMechanism(p, initialRadar);
  const drag = useRef<number | null>(null);
  const focused = useRef<"helm" | "throttle">("helm");
  const sample = useRef(s);
  const cue = useRef(p.playCue);
  cue.current = p.playCue;
  const ping = useRef(-1);
  const amateur = p.sleuthMode === "amateur";
  const steer = (n: number) =>
    set((v) => ({ ...v, heading: clamp(n, -60, 60) }));
  const throttle = (n: number) => {
    set((v) => ({ ...v, throttle: clamp(n, 0, 4), started: true }));
    feedback(p);
  };
  useTechInput(
    (d) => {
      if (focused.current === "throttle") throttle(s.throttle + d);
      else steer(s.heading + d * 5);
    },
    (pad, dt) => {
      const x = pad.axes[0] ?? 0;
      if (Math.abs(x) > 0.2)
        set((v) => ({
          ...v,
          heading: clamp(v.heading + x * dt * 40, -60, 60),
        }));
    },
  );
  useEffect(() => {
    let frame = 0,
      last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      if (!document.hidden) set((v) => stepRadar(v, dt));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    const sweep = Math.floor(s.time / 2);
    if (s.started && sweep !== ping.current) {
      ping.current = sweep;
      cue.current("sfx_radar_crt_ping");
      p.rumble("foghorn_bass_swell");
    }
  }, [s.time, s.started, p.rumble]);
  useEffect(() => {
    let frame = 0;
    let previous = [false, false];
    const poll = () => {
      const pad = Array.from(navigator.getGamepads?.() ?? []).find(
        (v) => v?.connected && v.mapping === "standard",
      );
      if (pad) {
        const current = [
          (pad.buttons[6]?.value ?? 0) > 0.5,
          (pad.buttons[7]?.value ?? 0) > 0.5,
        ];
        if (current[0] && !previous[0])
          set((v) => ({ ...v, throttle: Math.max(0, v.throttle - 1) }));
        if (current[1] && !previous[1])
          set((v) => ({
            ...v,
            throttle: Math.min(4, v.throttle + 1),
            started: true,
          }));
        previous = current;
      }
      frame = requestAnimationFrame(poll);
    };
    frame = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "KeyW" || e.code === "KeyS") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.repeat) return;
        const notch = e.code === "KeyW" ? 1 : -1;
        set((v) => ({
          ...v,
          throttle: clamp(v.throttle + notch, 0, 4),
          started: v.started || notch > 0,
        }));
      }
      if (e.code === "KeyA" || e.code === "KeyD") {
        e.preventDefault();
        e.stopImmediatePropagation();
        set((v) => ({
          ...v,
          heading: clamp(v.heading + (e.code === "KeyD" ? 5 : -5), -60, 60),
        }));
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  useOutcome(p, s.solved, s.failed);
  const sweepAngle = s.time * 180;
  if (
    Math.floor(s.time / 2) !== Math.floor(sample.current.time / 2) ||
    !s.started
  )
    sample.current = s;
  const measured = amateur ? s : sample.current;
  const patrol = patrolAt(measured.time);
  return (
    <Rig
      title="Midnight crossing / marine radar"
      note="Keep the bell buoys to the center of the scope. Compensate for the east-setting tide; remain clear of the shoal sectors, searchlight arc, and moving patrol return."
      status={s.message}
      left={[0, 2]}
    >
      <div className="tech-screen">
        <svg
          viewBox="0 0 600 420"
          role="img"
          aria-label="Green marine CRT radar with launch, buoy bearings, shoals, searchlight, patrol and service dock"
        >
          <defs>
            <radialGradient id="radar-glow">
              <stop stopColor="#145736" />
              <stop offset="1" stopColor="#021b10" />
            </radialGradient>
          </defs>
          <rect width="600" height="420" fill="url(#radar-glow)" />
          {[60, 120, 180].map((r) => (
            <circle
              key={r}
              cx="300"
              cy="210"
              r={r}
              fill="none"
              stroke="#2c754d"
            />
          ))}
          <path d="M100 210H500M300 10V410" stroke="#2c754d" />
          <path
            d="M100 60H220V380H100ZM380 60H500V380H380Z"
            fill="#43803955"
            stroke="#75a950"
            strokeDasharray="4 6"
          />
          <text x="105" y="200">
            SHOAL
          </text>
          <text x="425" y="200">
            SHOAL
          </text>
          <path
            d={`M300 210l${Math.sin((sweepAngle * Math.PI) / 180) * 190} ${Math.cos((sweepAngle * Math.PI) / 180) * 190}`}
            stroke="#80ff8d"
            opacity=".6"
            strokeWidth="2"
          />
          <circle cx="188" cy="192" r="56" fill="#b5cf3c33" stroke="#bac95a" />
          <text x="140" y="184">
            SEARCHLIGHT
          </text>
          {BUOYS.map((b, i) => (
            <g key={i}>
              <circle
                cx={100 + b.x * 4}
                cy={b.y * 4}
                r="7"
                fill={s.buoys > i ? "#d9ffad" : "#49f991"}
              />
              <text x={112 + b.x * 4} y={b.y * 4 + 4}>
                B{i + 1}
              </text>
            </g>
          ))}
          <circle
            cx={100 + patrol.x * 4}
            cy={patrol.y * 4}
            r="28"
            fill="none"
            stroke="#ffb76d"
            strokeWidth="3"
          />
          <text x={100 + patrol.x * 4} y={patrol.y * 4 - 18}>
            PATROL
          </text>
          <rect x="266" y="24" width="68" height="18" fill="#8ed6a4" />
          <text x="300" y="16" textAnchor="middle">
            SERVICE DOCK
          </text>
          <g
            transform={`translate(${100 + measured.x * 4},${measured.y * 4}) rotate(${measured.heading})`}
          >
            <path d="M0 -12L-7 8L0 4L7 8Z" fill="#eaffcf" />
          </g>
          {amateur && (
            <g>
              <path
                d={`M${100 + s.x * 4} ${s.y * 4 + 18}h${tidalDrift(s.time) * 28}l-8 -5m8 5l-8 5`}
                fill="none"
                stroke="#fff081"
                strokeWidth="3"
              />
              <text x="210" y="405">
                EAST SET {tidalDrift(s.time).toFixed(1)}
              </text>
            </g>
          )}
          <text x="15" y="30">
            PING {Math.floor(s.time / 2)}
          </text>
        </svg>
      </div>
      <div
        className="tech-row"
        onFocusCapture={(e) => {
          focused.current = e.target.closest("[data-throttle]")
            ? "throttle"
            : "helm";
        }}
      >
        <MetalButton onClick={() => steer(s.heading - 5)}>Port −5°</MetalButton>
        <MetalButton
          className="tech-wheel"
          aria-label="Drag brass helm"
          onPointerDown={(e) => {
            drag.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag.current !== null) {
              steer(s.heading + (e.clientX - drag.current) * 0.3);
              drag.current = e.clientX;
            }
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          ☸
        </MetalButton>
        <MetalButton onClick={() => steer(s.heading + 5)}>
          Starboard +5°
        </MetalButton>
        <div data-throttle>
          <Dial
            label="Throttle notch"
            value={s.throttle}
            min={0}
            max={4}
            onChange={throttle}
          />
        </div>
        <MetalButton onClick={() => throttle(0)}>Engine idle</MetalButton>
      </div>
      <div className="tech-ledger">
        <b>Bearing card / no running lights</b>
        <p>
          Buoys B1, B2, B3 and dock bear due north on chart X=50. Full throttle:
          8 chart units/second. Tide sets east at 1.0–1.4 units/second. Port
          compensation ≈ arcsin(tide / speed). Use successive two-second radar
          sweeps to correct drift.
        </p>
        <p>
          Helm {s.heading.toFixed(0)}° · throttle {s.throttle}/4 · buoy bearings{" "}
          {BUOYS.map(
            (b) =>
              `${((Math.atan2(b.x - measured.x, measured.y - b.y) * 180) / Math.PI).toFixed(0)}°`,
          ).join(" / ")}
          .{" "}
          {p.inputModality === "ps5_dualsense"
            ? "R2/L2 change throttle; left stick steers."
            : p.inputModality === "mouse_keyboard" && "Keys: A/D steer, W/S throttle."}
        </p>
      </div>
    </Rig>
  );
}
export * from "./model.js";
