import { useRef } from "react";
import type { PuzzleComponentProps } from "../../types.js";
import {
  MetalButton,
  Rig,
  feedback,
  useMechanism,
  useOutcome,
  useTechInput,
} from "../shared.js";
import { useWheelSteps } from "../../wheel.js";
import {
  initialSafe,
  rotateSafe,
  seatSafe,
} from "./model.js";
import { WATCH_RULE, WatchLog } from "./WatchLog.js";

export default function ClipperSafe(p: PuzzleComponentProps) {
  const [s, set] = useMechanism(p, initialSafe);
  const drag = useRef<number | null>(null);
  const dragged = useRef(false);
  const rotate = (d: number) => {
    set((v) => rotateSafe(v, d));
    feedback(p);
  };
  const wheel = useRef<HTMLButtonElement>(null);
  useWheelSteps(wheel, rotate);
  useTechInput(rotate);
  useOutcome(p, s.stage === 3);
  return (
    <Rig
      title="Flying Cloud / Captain’s strongbox"
      brass
      note={WATCH_RULE}
      status={s.message}
      left={[0, 2]}
    >
      <div className="tech-screen">
        <svg
          viewBox="0 0 600 300"
          role="img"
          aria-label={`Safe dial ${s.dial}, ${s.stage} of three tumblers seated`}
        >
          <rect
            x="60"
            y="18"
            width="480"
            height="265"
            rx="20"
            fill="#292e29"
            stroke="#b49750"
            strokeWidth="10"
          />
          <circle
            cx="300"
            cy="150"
            r="104"
            fill="#695332"
            stroke="#d5ba70"
            strokeWidth="9"
          />
          {Array.from({ length: 24 }, (_, i) => {
            const a = ((i - s.dial) * Math.PI) / 12;
            return (
              <text
                key={i}
                x={300 + Math.sin(a) * 82}
                y={155 - Math.cos(a) * 82}
                textAnchor="middle"
              >
                {i}
              </text>
            );
          })}
          <circle
            cx="300"
            cy="150"
            r="46"
            fill="#33392f"
            stroke="#af9252"
            strokeWidth="6"
          />
          <path d="M289 20H311L300 41Z" fill="#f4df98" />
          {[0, 1, 2].map((i) => (
            <circle
              key={i}
              cx={460}
              cy={90 + i * 58}
              r="13"
              fill={s.stage > i ? "#a4ffd0" : "#121e19"}
              stroke="#d2b56e"
            />
          ))}
          <text x="300" y="156" textAnchor="middle">
            {s.dial}
          </text>
        </svg>
      </div>
      <div className="tech-row">
        <MetalButton onClick={() => rotate(-1)}>↶ PORT / Left</MetalButton>
        <MetalButton
          ref={wheel}
          className="tech-wheel"
          aria-label="Drag brass safe dial"
          onPointerDown={(e) => {
            dragged.current = false;
            drag.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (
              drag.current !== null &&
              Math.abs(e.clientX - drag.current) > 12
            ) {
              dragged.current = true;
              rotate(Math.sign(e.clientX - drag.current));
              drag.current = e.clientX;
            }
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onClick={() => {
            if (!dragged.current) rotate(s.direction || -1);
            dragged.current = false;
          }}
        >
          ⚓
        </MetalButton>
        <MetalButton onClick={() => rotate(1)}>STARBOARD / Right ↷</MetalButton>
        <MetalButton
          onClick={() => {
            set(seatSafe);
            feedback(p);
          }}
        >
          Seat tumbler {Math.min(s.stage + 1, 3)}
        </MetalButton>
      </div>
      <div className="tech-ledger">
        <WatchLog mode={p.sleuthMode} />
      </div>
    </Rig>
  );
}
export * from "./model.js";
