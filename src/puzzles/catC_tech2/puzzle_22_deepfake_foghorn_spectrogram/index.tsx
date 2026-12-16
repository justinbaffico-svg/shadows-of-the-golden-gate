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
  clamp,
} from "../shared.js";
import {
  initialSpectral,
  tagSeam,
  matchProfile,
  frequencyY,
  yFrequency,
  spectralEnergy,
  SEAMS,
  PROFILES,
} from "./model.js";
export default function Spectrogram(p: PuzzleComponentProps) {
  const [s, set] = useMechanism(p, initialSpectral);
  const [selected, select] = useState<"time" | "hz" | "gain" | "notch">("time");
  const amateur = p.sleuthMode === "amateur";
  const change = (key: typeof selected, n: number) =>
    set((v) => ({ ...v, [key]: n }));
  useTechInput(
    (d) => {
      const step =
        selected === "time"
          ? 0.2
          : selected === "hz"
            ? 500
            : selected === "gain"
              ? 6
              : 100;
      const max =
        selected === "time"
          ? 6
          : selected === "hz"
            ? 12000
            : selected === "gain"
              ? 30
              : 1200;
      change(
        selected,
        Math.round(clamp(s[selected] + d * step, 0, max) * 10) / 10,
      );
      feedback(p);
    },
    (pad, dt) => {
      const x = pad.axes[0] ?? 0,
        y = pad.axes[1] ?? 0;
      if (Math.abs(x) > 0.2 || Math.abs(y) > 0.2)
        set((v) => ({
          ...v,
          time: clamp(v.time + (Math.abs(x) > 0.2 ? x * dt * 1.2 : 0), 0, 6),
          hz: clamp(v.hz - (Math.abs(y) > 0.2 ? y * dt * 5000 : 0), 0, 12000),
        }));
    },
  );
  useOutcome(p, s.solved);
  const ready = s.gain === 24 && s.notch === 200;
  return (
    <Rig
      title={p.resolveText(
        "{{suspects.suspect_palace.companyName}} / Mel spectral bench",
      )}
      note="Recovered voicemail · 01:30 AM. Phase seams appear as brief vertical breaks in otherwise continuous harmonics. Log three distinct seams before matching the background."
      status={s.message}
      left={[0, 3]}
      noteLeft={!amateur}
    >
      <div
        className="tech-screen"
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          change(
            "time",
            Math.round(clamp(((e.clientX - r.left) / r.width) * 6, 0, 6) * 5) /
              5,
          );
          change(
            "hz",
            Math.round(
              clamp(
                yFrequency(((e.clientY - r.top) / r.height) * 300),
                0,
                12000,
              ) / 500,
            ) * 500,
          );
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.buttons) {
            const r = e.currentTarget.getBoundingClientRect();
            change(
              "time",
              Math.round(
                clamp(((e.clientX - r.left) / r.width) * 6, 0, 6) * 5,
              ) / 5,
            );
            change(
              "hz",
              Math.round(
                clamp(
                  yFrequency(((e.clientY - r.top) / r.height) * 300),
                  0,
                  12000,
                ) / 500,
              ) * 500,
            );
          }
        }}
      >
        <svg
          viewBox="0 0 600 300"
          aria-label="Mel spectrogram with time and frequency crosshair; three short high-frequency vertical discontinuities"
        >
          {Array.from({ length: 60 }, (_, x) =>
            Array.from({ length: 30 }, (_, y) => {
              const hz = yFrequency((y / 30) * 260),
                energy = Math.min(
                  1,
                  spectralEnergy(x / 10, hz) +
                    (hz < 900
                      ? Math.max(0, 1 - Math.abs(s.notch - 200) / 500) *
                        (s.gain / 30) *
                        (0.3 + 0.25 * Math.sin(x * 0.7))
                      : 0),
                );
              return (
                <rect
                  key={`${x}-${y}`}
                  x={x * 10}
                  y={(y / 30) * 260}
                  width="10.5"
                  height="9.2"
                  fill={`hsl(${190 - energy * 155} 85% ${8 + energy * 48}%)`}
                />
              );
            }),
          )}
          {amateur && (
            <rect
              x="0"
              y="0"
              width="600"
              height={frequencyY(8000)}
              fill="#ffcd6340"
              stroke="#f7d66b"
            />
          )}
          {SEAMS.map((a, i) => (
            <g key={a.time}>
              {s.seams.includes(i) && (
                <circle
                  cx={a.time * 100}
                  cy={frequencyY(a.hz)}
                  r="16"
                  stroke="#bfffaa"
                  strokeWidth="3"
                  fill="none"
                />
              )}
            </g>
          ))}
          <path
            d={`M${s.time * 100} 0V260M0 ${frequencyY(s.hz)}H600`}
            stroke="white"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
          {[1000, 4000, 8000, 12000].map((h) => (
            <text key={h} x="8" y={Math.max(14, frequencyY(h))}>
              {h / 1000} kHz
            </text>
          ))}
          <text x="20" y="285">
            0 s
          </text>
          <text x="265" y="285">
            3 s
          </text>
          <text x="550" y="285">
            6 s
          </text>
        </svg>
      </div>
      <div className="tech-row">
        {(
          [
            {
              key: "time",
              label: "Tape scrub",
              min: 0,
              max: 6,
              step: 0.2,
              display: `${s.time.toFixed(1)} s`,
            },
            {
              key: "hz",
              label: "Frequency cursor",
              min: 0,
              max: 12000,
              step: 500,
              display: `${s.hz / 1000} kHz`,
            },
            {
              key: "gain",
              label: "Noise-floor gain",
              min: 0,
              max: 30,
              step: 6,
              display: `+${s.gain} dB`,
            },
            {
              key: "notch",
              label: "Voice-rejection notch",
              min: 0,
              max: 1200,
              step: 100,
              display: `${s.notch} Hz`,
            },
          ] as const
        ).map(({ key, ...dialProps }) => (
          <div key={key} onFocusCapture={() => select(key)}>
            <Dial {...dialProps} value={s[key]} onChange={(n) => change(key, n)} />
          </div>
        ))}
      </div>
      <div className="tech-row">
        <MetalButton
          onClick={() => {
            set(tagSeam);
            feedback(p);
          }}
        >
          Tag phase seam ({s.seams.length}/3)
        </MetalButton>
        <MetalButton
          onClick={() => {
            p.playCue("foghorn_gg_south_tower");
            if (ready) {
              p.playCue("foghorn_gg_mid_span");
              p.playCue("amb_presidio_eucalyptus_wind_surf");
            }
            p.rumble("foghorn_bass_swell");
            set((v) => ({
              ...v,
              message: ready
                ? "Visual monitor: low B♭ boom — double blast — broad leaf-rustle band."
                : "Noise-floor signal remains masked. Consult the filter calibration card.",
            }));
          }}
        >
          Monitor filtered background
        </MetalButton>
      </div>
      <div className="tech-ledger">
        Filter calibration: speech fundamental masks the 200 Hz notch;
        background is 24 dB below the voice.{" "}
        {amateur ? "Amber band marks anomalous frequencies above 8 kHz." : ""}
        <p>
          Background meter:{" "}
          {Math.round(
            ((Math.max(0, 1 - Math.abs(s.notch - 200) / 500) * s.gain) / 30) *
              100,
          )}
          % separation.
        </p>
        <p>
          {ready
            ? "Recovered visual signature: B♭ low boom | double pulse | irregular leaf-rustle spectrum."
            : "Background monitor: below detection floor."}
        </p>
        {amateur &&
          PROFILES.map((a) => (
            <p key={a.name}>
              {a.name}: {a.signature}
            </p>
          ))}
      </div>
      <div className="tech-grid">
        {PROFILES.map((a, i) => (
          <MetalButton
            key={a.name}
            aria-pressed={s.profile === i}
            onClick={() => {
              changeProfile(i);
            }}
          >
            {a.name}
            {!amateur && (
              <small style={{ display: "block" }}>{a.signature}</small>
            )}
          </MetalButton>
        ))}
      </div>
      <MetalButton
        onClick={() => {
          set(matchProfile);
          feedback(p);
        }}
      >
        Compare archive profile
      </MetalButton>
    </Rig>
  );
  function changeProfile(profile: number) {
    set((v) => ({ ...v, profile }));
    feedback(p);
  }
}
export * from "./model.js";
