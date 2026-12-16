import type { CSSProperties } from "react";

export const ORACLE_PRIME_CAM_TEETH = [17, 11, 23, 13, 19] as const;

export const DEFAULT_ORACLE_MARQUEE_SRC =
  "/assets/art/plates/golden-gate-oracle-marquee.webp";

export interface GoldenGateOracleMarqueeProps {
  readonly src?: string;
  /** Whether the hidden 850nm IR camera behind the left eye is still active. */
  readonly irCameraActive?: boolean;
  /** Whether the lower 1907 5-cam brass apron is unlocked. */
  readonly maintenanceBypassOpen?: boolean;
  readonly camTeeth?: readonly number[];
  readonly style?: CSSProperties;
}

/**
 * Diegetic 1907-Meets-2026 "Golden Gate Oracle" Fortune-Teller Marquee Plate & SVG Overlay
 * (`puzzle_18_hacked_golden_gate_oracle`).
 */
export function GoldenGateOracleMarquee({
  src = DEFAULT_ORACLE_MARQUEE_SRC,
  irCameraActive = true,
  maintenanceBypassOpen = false,
  camTeeth = ORACLE_PRIME_CAM_TEETH,
  style,
}: GoldenGateOracleMarqueeProps) {
  return (
    <div
      className="nd-oracle-marquee-plate"
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "3 / 4",
        borderRadius: 10,
        overflow: "hidden",
        background: "#180f0a",
        border: "2.5px solid #c89d54",
        boxShadow: "0 16px 40px rgba(0, 0, 0, 0.78)",
        ...style,
      }}
    >
      <img
        src={src}
        alt="1907 Cliff House coin-operated fortune-teller cabinet 'The Golden Gate Oracle', secretly retrofitted with {{suspects.suspect_palace.companyName}} edge-vision sensors."
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />

      <svg
        viewBox="0 0 900 1200"
        aria-label="Golden Gate Oracle Marquee Overlay"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      >
        {/* Subtle 850nm infrared pinhole camera glint over the automaton's left iris when unblinded */}
        {irCameraActive && (
          <g>
            <circle cx="473" cy="462" r="14" fill="rgba(255, 42, 92, 0.30)" />
            <circle cx="473" cy="462" r="4.2" fill="#ff3b6b" />
          </g>
        )}

        {/* 1907 Five-Spindle Brass Cam Window (visible once solenoid maintenance apron opens) */}
        {maintenanceBypassOpen && (
          <g transform="translate(170, 965)">
            <rect
              x="0"
              y="0"
              width="560"
              height="108"
              rx="10"
              fill="rgba(28, 16, 9, 0.92)"
              stroke="#d99a4e"
              strokeWidth="3"
            />
            {camTeeth.slice(0, 5).map((teeth, idx) => {
              const cx = 64 + idx * 108;
              return (
                <g key={`spindle-${idx}`} transform={`translate(${cx}, 54)`}>
                  <circle r="32" fill="#b8843b" stroke="#ffe19c" strokeWidth="2.5" />
                  <circle r="10" fill="#2a190d" />
                  <text
                    y="5"
                    textAnchor="middle"
                    fill="#fff3d1"
                    fontSize="15"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {teeth}
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
