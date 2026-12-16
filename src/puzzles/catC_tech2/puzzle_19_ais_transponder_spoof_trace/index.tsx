import { useState } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  Dial,
  MetalButton,
  Rig,
  feedback,
  useMechanism,
  useOutcome,
  useTechInput,
  wrap,
} from "../shared.js";
import {
  AIS_SEGMENTS,
  RSSI_STATIONS,
  aisSolved,
  initialAis,
  knots,
} from "./model.js";
export default function AisChart(p: PuzzleComponentProps) {
  const [s, set] = useMechanism(p, initialAis);
  const [selected, setSelected] = useState("timeline");
  const [message, msg] = useState(
    "Lay the wake log beside the satellite trace. The launch is rated for 18 knots.",
  );
  const amateur = p.sleuthMode === "amateur";
  const change = (key: string, n: number) => {
    feedback(p);
    if (key.startsWith("radius")) {
      const i = Number(key.at(-1));
      set((v) => ({ ...v, radii: v.radii.map((r, j) => (i === j ? n : r)) }));
    } else set((v) => ({ ...v, [key]: n }));
  };
  useTechInput(
    (d) => {
      if (selected === "timeline") change("frame", wrap(s.frame + d, 3));
      else if (selected.startsWith("radius"))
        change(
          selected,
          Math.max(
            10,
            Math.min(60, (s.radii[Number(selected.at(-1))] ?? 10) + d * 10),
          ),
        );
      else
        change(
          selected,
          Math.max(
            0,
            Math.min(
              selected === "speed" ? 60 : 100,
              s[selected as "x" | "y" | "speed"] +
                d * (selected === "speed" ? 2 : 5),
            ),
          ),
        );
    },
    (pad, dt) => {
      const x = pad.axes[0] ?? 0,
        y = pad.axes[1] ?? 0;
      if (Math.abs(x) > 0.2 || Math.abs(y) > 0.2)
        set((v) => ({
          ...v,
          x: Math.max(
            0,
            Math.min(100, v.x + (Math.abs(x) > 0.2 ? x * dt * 24 : 0)),
          ),
          y: Math.max(
            0,
            Math.min(100, v.y + (Math.abs(y) > 0.2 ? y * dt * 24 : 0)),
          ),
        }));
    },
  );
  useOutcome(p, aisSolved(s, p.sleuthMode));
  const segment = AIS_SEGMENTS[s.frame]!;
  return (
    <Rig
      title="Harbor survey / AIS recorder"
      note="Pin the impossible voyage, then lay three calibrated radio-range circles over the bay chart. Their intersection locates the transmitter."
      status={message}
      left={[0, 1]}
    >
      <div
        className="tech-screen"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          change(
            "x",
            Math.round((((e.clientX - r.left) / r.width) * 100) / 5) * 5,
          );
          change(
            "y",
            Math.round((((e.clientY - r.top) / r.height) * 100) / 5) * 5,
          );
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.buttons) {
            const r = e.currentTarget.getBoundingClientRect();
            change(
              "x",
              Math.max(
                0,
                Math.min(
                  100,
                  Math.round(((e.clientX - r.left) / r.width) * 20) * 5,
                ),
              ),
            );
            change(
              "y",
              Math.max(
                0,
                Math.min(
                  100,
                  Math.round(((e.clientY - r.top) / r.height) * 20) * 5,
                ),
              ),
            );
          }
        }}
        style={{ touchAction: "none" }}
      >
        <svg
          viewBox="0 0 600 360"
          aria-label="Backlit bay chart with three radio receiver circles and draggable divider pin"
        >
          <defs>
            <pattern
              id="ais-grid"
              width="30"
              height="30"
              patternUnits="userSpaceOnUse"
            >
              <path d="M30 0H0V30" fill="none" stroke="#255a4a" />
            </pattern>
          </defs>
          <rect width="600" height="360" fill="url(#ais-grid)" />
          <path d="M0 230Q150 220 240 295L600 310V360H0Z" fill="#294a38" />
          <path d="M100 0L165 60L90 120L0 100V0" fill="#294a38" />
          <text x="260" y="285">
            MARINA SHORE
          </text>
          <text x="12" y="45">
            GOLDEN GATE
          </text>
          <path
            d="M430 290L380 240L200 120L300 90"
            stroke={amateur && s.frame === 1 ? "#ff9776" : "#d6dc83"}
            strokeWidth="3"
            fill="none"
            strokeDasharray="8 5"
          />
          {RSSI_STATIONS.map((a, i) => (
            <g key={a.label}>
              <ellipse
                cx={a.x * 6}
                cy={a.y * 3.6}
                rx={(s.radii[i] ?? 10) * 6}
                ry={(s.radii[i] ?? 10) * 3.6}
                fill="none"
                stroke={["#72edcf", "#eac986", "#f899a4"][i]}
                strokeWidth="2"
              />
              <path
                d={`M${a.x * 6 - 7} ${a.y * 3.6}h14m-7 -7v14`}
                stroke="white"
              />
              <text x={a.x * 6 - 40} y={a.y * 3.6 + 24}>
                {a.label}
              </text>
            </g>
          ))}
          <g transform={`translate(${s.x * 6},${s.y * 3.6})`}>
            <circle r="12" fill="none" stroke="#fff" strokeWidth="3" />
            <path d="M-24 0H24M0 -24V24" stroke="#fff" />
          </g>
        </svg>
      </div>
      <div className="tech-ledger">
        <b>Coast Guard wake book / speed limit 18 kn</b>
        <table>
          <thead>
            <tr>
              <th>Track</th>
              <th>Distance</th>
              <th>Elapsed</th>
              <th>Observation</th>
            </tr>
          </thead>
          <tbody>
            {AIS_SEGMENTS.map((a, i) => (
              <tr
                key={a.to}
                style={{ background: s.frame === i ? "#b5c5a7" : undefined }}
              >
                <td>
                  {a.from} → {a.to}
                </td>
                <td>{a.distance} nmi</td>
                <td>{a.minutes} min</td>
                <td>
                  {a.wake}
                  {amateur && knots(a) > 18 ? " · IMPOSSIBLE: 42 kn" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Radio calibration: each −6 dBm doubles range. Receivers: Fort −66 dBm
          at 15 units; North −66 dBm at 20; Pier −66 dBm at 15. Current
          readings: all −72 dBm. Chart dividers use the printed survey grid.
        </p>
      </div>
      <div
        className="tech-row"
        onFocusCapture={(e) => {
          const label = e.target
            .closest("[data-dial]")
            ?.getAttribute("data-dial");
          if (label) setSelected(label);
        }}
      >
        <div data-dial="timeline">
          <Dial
            label="AIS timeline"
            value={s.frame}
            min={0}
            max={2}
            display={`${s.frame + 1}/3`}
            onChange={(v) => change("frame", v)}
          />
        </div>
        {!amateur && (
          <div data-dial="speed">
            <Dial
              label="Calculated knots"
              value={s.speed}
              min={0}
              max={60}
              step={2}
              onChange={(v) => change("speed", v)}
            />
          </div>
        )}
        <MetalButton
          onClick={() => {
            set((v) => ({ ...v, tagged: v.frame }));
            msg(
              s.frame === 1
                ? "Discontinuity pinned. Use the three radio receivers to locate its source."
                : "That track agrees with the wake book. Compare another interval.",
            );
            feedback(p);
          }}
        >
          Pin {segment.from} trace
        </MetalButton>
      </div>
      <div className="tech-row">
        {RSSI_STATIONS.map((a, i) => (
          <div key={a.label} onFocusCapture={() => setSelected(`radius${i}`)}>
            <Dial
              label={a.label}
              value={s.radii[i] ?? 10}
              min={10}
              max={60}
              step={10}
              onChange={(v) => change(`radius${i}`, v)}
            />
          </div>
        ))}
        {(["x", "y"] as const).map((k) => (
          <div key={k} onFocusCapture={() => setSelected(k)}>
            <Dial
              label={`Divider ${k.toUpperCase()}`}
              value={s[k]}
              display={s[k].toFixed(0)}
              min={0}
              max={100}
              step={5}
              onChange={(v) => change(k, v)}
            />
          </div>
        ))}
      </div>
    </Rig>
  );
}
export * from "./model.js";
