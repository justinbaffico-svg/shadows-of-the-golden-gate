import { useState, type CSSProperties } from "react";
import type { ZoneId } from "../../contracts/zones.js";

export interface StereoscopeHotspot {
  readonly id: string;
  readonly targetZoneId: Extract<
    ZoneId,
    "zone_5b1_1907_ocean_parlor" | "zone_5b2_1907_camera_obscura" | "zone_5b3_1907_edison_dynamo"
  >;
  readonly label: string;
  /** Normalized coordinates (0..100) within a single stereogram card half. */
  readonly cardX: number;
  readonly cardY: number;
}

export const STEREOSCOPE_1907_HOTSPOTS: readonly StereoscopeHotspot[] = [
  {
    id: "turret_obscura",
    targetZoneId: "zone_5b2_1907_camera_obscura",
    label: "8th-Story Turret Camera Obscura (192 ft)",
    cardX: 65,
    cardY: 23,
  },
  {
    id: "ocean_parlor",
    targetZoneId: "zone_5b1_1907_ocean_parlor",
    label: "1907 Grand Ocean Parlor & Automaton Promenade",
    cardX: 63,
    cardY: 43,
  },
  {
    id: "edison_dynamo",
    targetZoneId: "zone_5b3_1907_edison_dynamo",
    label: "Cliffside Edison Bipolar Dynamo Gallery",
    cardX: 66,
    cardY: 53,
  },
] as const;

export interface StereoscopeCardPlateProps {
  readonly src?: string;
  readonly alt?: string;
  /** 0 = side-by-side double stereograph card; 1 = converged binocular throwback view. */
  readonly initialConvergence?: number;
  readonly onSelectZone?: (zoneId: StereoscopeHotspot["targetZoneId"]) => void;
  readonly style?: CSSProperties;
}

export const DEFAULT_STEREOSCOPE_PLATE_SRC =
  "/assets/art/plates/cliff-house-1907-stereoscope.webp";

/**
 * Diegetic Sept 6, 1907 Victorian Gingerbread Cliff House Stereoscope Double-Card Plate
 * with brass Holmes-viewer SVG lens hood and convergence control.
 */
export function StereoscopeCardPlate({
  src = DEFAULT_STEREOSCOPE_PLATE_SRC,
  alt = "September 6, 1907 double stereograph card of the eight-story Victorian Cliff House above Seal Rocks, archived by {{throwbackProtagonist.fullName}}.",
  initialConvergence = 0,
  onSelectZone,
  style,
}: StereoscopeCardPlateProps) {
  const [convergence, setConvergence] = useState<number>(() =>
    Math.min(1, Math.max(0, initialConvergence)),
  );

  return (
    <figure
      className="nd-stereoscope-plate"
      style={{
        margin: 0,
        position: "relative",
        borderRadius: 10,
        overflow: "hidden",
        background: "#1c120a",
        border: "2px solid #b86b43",
        boxShadow: "0 14px 36px rgba(0, 0, 0, 0.72)",
        ...style,
      }}
    >
      <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9" }}>
        <img
          src={src}
          alt={alt}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
            filter: `sepia(${(0.18 + convergence * 0.15).toFixed(2)}) contrast(1.05)`,
            transform: `scale(${(1 + convergence * 0.06).toFixed(3)})`,
            transition: "transform 220ms ease, filter 220ms ease",
          }}
        />

        <svg
          viewBox="0 0 1600 900"
          aria-label="1907 Cliff House Stereopticon Viewer Overlay"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
        >
          <defs>
            <radialGradient id="nd-stereo-vignette" cx="50%" cy="50%" r="65%">
              <stop offset="68%" stopColor="#1b0f06" stopOpacity="0" />
              <stop offset="100%" stopColor="#120903" stopOpacity="0.72" />
            </radialGradient>
          </defs>

          {/* Curved buff-cardboard stereograph frame & septum divider */}
          <rect
            x="24"
            y="24"
            width="1552"
            height="852"
            rx="28"
            fill="url(#nd-stereo-vignette)"
            stroke="#d7995b"
            strokeWidth="4"
          />
          <line
            x1="800"
            y1="44"
            x2="800"
            y2="856"
            stroke="#c88446"
            strokeOpacity={1 - convergence * 0.75}
            strokeWidth="3"
            strokeDasharray="10 6"
          />

          {/* Archival margin captions */}
          <text
            x="56"
            y="848"
            fill="#f4e2c1"
            fontSize="21"
            fontFamily="Georgia, serif"
            letterSpacing="2"
          >
            POINT LOBOS ARCHIVE — SEPT. 6, 1907 (11:00 P.M.)
          </text>
          <text
            x="1544"
            y="848"
            textAnchor="end"
            fill="#f4e2c1"
            fontSize="21"
            fontFamily="Georgia, serif"
            letterSpacing="2"
          >
            SUTRO HEADLAND STEREOPTICON SERIES NO. 7
          </text>
        </svg>

        {onSelectZone &&
          STEREOSCOPE_1907_HOTSPOTS.map((spot) => {
            // Position pin on left stereograph frame (and drift toward center as stereo converges)
            const leftPct = spot.cardX * 0.5 * (1 - convergence) + spot.cardX * convergence;
            return (
              <button
                key={spot.id}
                type="button"
                onClick={() => onSelectZone(spot.targetZoneId)}
                aria-label={spot.label}
                title={spot.label}
                style={{
                  position: "absolute",
                  left: `${leftPct}%`,
                  top: `${spot.cardY}%`,
                  transform: "translate(-50%, -50%)",
                  minWidth: 44,
                  minHeight: 44,
                  borderRadius: "999px",
                  border: "2px solid #ffd27d",
                  background: "rgba(38, 21, 10, 0.82)",
                  color: "#ffe4ad",
                  cursor: "pointer",
                  boxShadow: "0 0 12px rgba(255, 184, 77, 0.55)",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                ✦
              </button>
            );
          })}
      </div>

      <figcaption
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "8px 14px",
          background: "#26160c",
          color: "#f3e5c8",
          fontSize: 13,
        }}
      >
        <span> Brass Stereoscope Focus</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={convergence}
          aria-label="Stereoscope binocular convergence"
          onChange={(e) => setConvergence(Number(e.currentTarget.value))}
          style={{ minHeight: 44, accentColor: "#d9822b" }}
        />
      </figcaption>
    </figure>
  );
}
