import type { CSSProperties } from "react";

export interface OrdnanceFortNode {
  readonly id: "fort_point" | "point_lobos" | "presidio_battery" | "fort_alcatraz_citadel";
  readonly label: string;
  readonly ringDesignation: string;
  /** Coordinates in the joined chart viewBox (1000 × 700); halves stay registered in place. */
  readonly x: number;
  readonly y: number;
  readonly sheetHalf: "west" | "east";
}

export const ORDNANCE_1864_FORT_NODES: readonly OrdnanceFortNode[] = [
  {
    id: "fort_point",
    label: "Fort Point (South Barbette 10-in Columbiad)",
    ringDesignation: "Ring I — Bastion Ring (312° NW / +7.5°)",
    x: 414,
    y: 419,
    sheetHalf: "west",
  },
  {
    id: "point_lobos",
    label: "Point Lobos & Seal Rocks Signal Post",
    ringDesignation: "Ring II — Sea-Cliff Ring (Tide < 1.5 ft)",
    x: 130,
    y: 581,
    sheetHalf: "west",
  },
  {
    id: "presidio_battery",
    label: "The Presidio Coastal Depot & Battery",
    ringDesignation: "Ring III — Sentinel Ring (2:1 Pinion)",
    x: 469,
    y: 521,
    sheetHalf: "west",
  },
  {
    id: "fort_alcatraz_citadel",
    label: "Fort Alcatraz — 1859 Subterranean Brick Citadel",
    ringDesignation: "Columbiad Triad Treasury Vault",
    x: 770,
    y: 355,
    sheetHalf: "east",
  },
] as const;

/** Jagged central tear path in normalized `0..1000 x 0..700` chart space. */
export const ORDNANCE_MAP_TEAR_SEAM_PATH =
  "M 481 0 L 470 79 L 488 157 L 468 236 L 490 321 L 473 400 L 495 493 L 474 579 L 484 700";

export const ORDNANCE_MAP_PLATE_ASSETS = {
  full: {
    src: "/assets/art/plates/ordnance-map-1864-full.webp",
    alt: "Rejoined 1864 U.S. Corps of Engineers San Francisco Harbor Defense Triangle of Fire map annotated by Col. Silas {{hostClient.lastName}}.",
  },
  westHalf: {
    src: "/assets/art/plates/ordnance-map-1864-west-half.webp",
    alt: "Torn Western Sheet of the 1864 Harbor Defense Ordnance Map showing Point Lobos, Fort Point, and The Presidio.",
  },
  eastHalf: {
    src: "/assets/art/plates/ordnance-map-1864-east-half.webp",
    alt: "Torn Eastern Sheet of the 1864 Harbor Defense Ordnance Map showing Fort Alcatraz Citadel and Golden Gate submarine mine bearings.",
  },
} as const;

export interface OrdnanceMapPlateProps {
  readonly hasWestHalf?: boolean;
  readonly hasEastHalf?: boolean;
  readonly showTriadBearings?: boolean;
  readonly onInspectFort?: (fortId: OrdnanceFortNode["id"]) => void;
  readonly style?: CSSProperties;
}

/**
 * Interactive SVG + Linen-Plate Overlay for the 1864 Harbor Defense Ordnance Map Halves.
 */
export function OrdnanceMapPlate({
  hasWestHalf = true,
  hasEastHalf = true,
  showTriadBearings = true,
  onInspectFort,
  style,
}: OrdnanceMapPlateProps) {
  const joined = hasWestHalf && hasEastHalf;


  return (
    <div
      className="nd-ordnance-map-plate"
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "10 / 7",
        background: "#1b140d",
        borderRadius: 8,
        border: "2px solid #9e7740",
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          width: "100%",
          height: "100%",
        }}
      >
        <div style={{ position: "relative", overflow: "hidden", opacity: hasWestHalf ? 1 : 0.16 }}>
          <img
            src={ORDNANCE_MAP_PLATE_ASSETS.westHalf.src}
            alt={ORDNANCE_MAP_PLATE_ASSETS.westHalf.alt}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        </div>
        <div style={{ position: "relative", overflow: "hidden", opacity: hasEastHalf ? 1 : 0.16 }}>
          <img
            src={ORDNANCE_MAP_PLATE_ASSETS.eastHalf.src}
            alt={ORDNANCE_MAP_PLATE_ASSETS.eastHalf.alt}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        </div>
      </div>

      <svg
        viewBox="0 0 1000 700"
        aria-label="1864 Harbor Defense Triangle of Fire Bearings"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        {showTriadBearings && joined && (
          <g stroke="#8c1d18" strokeWidth="2.6" strokeDasharray="9 5" fill="none">
            <line x1="414" y1="419" x2="770" y2="355" />
            <line x1="130" y1="581" x2="770" y2="355" />
            <line x1="469" y1="521" x2="770" y2="355" />
            <polygon
              points="414,419 130,581 770,355"
              fill="rgba(168, 42, 30, 0.09)"
              stroke="rgba(140, 29, 24, 0.5)"
              strokeWidth="1.6"
            />
          </g>
        )}

        {ORDNANCE_1864_FORT_NODES.map((node) => {
          const visible =
            (node.sheetHalf === "west" && hasWestHalf) ||
            (node.sheetHalf === "east" && hasEastHalf);
          if (!visible) return null;
          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              role={onInspectFort ? "button" : undefined}
              tabIndex={onInspectFort ? 0 : undefined}
              aria-label={`${node.label} — ${node.ringDesignation}`}
              onClick={() => onInspectFort?.(node.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onInspectFort?.(node.id);
                }
              }}
              style={{ cursor: onInspectFort ? "pointer" : "default" }}
            >
              {/* SVG hit area scales with the displayed chart. */}
              <circle r="26" fill="transparent" />
              <circle r="11" fill="#f5e6c4" stroke="#5b2c14" strokeWidth="2.5" />
              <circle r="4.5" fill="#8c1d18" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
