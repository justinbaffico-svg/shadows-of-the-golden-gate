import type { CSSProperties } from "react";

export type StainedGlassJewelColor = "ruby" | "amber" | "emerald" | "cobalt";

export const STAINED_GLASS_COLOR_HEX: Readonly<Record<StainedGlassJewelColor, string>> = {
  ruby: "rgba(188, 34, 52, 0.68)",
  amber: "rgba(232, 162, 38, 0.68)",
  emerald: "rgba(32, 146, 94, 0.68)",
  cobalt: "rgba(38, 96, 188, 0.68)",
};

export interface FanlightShardRegion {
  readonly shardId: string;
  readonly svgPath: string;
  readonly labelX: number;
  readonly labelY: number;
  readonly adjacentShardIds: readonly string[];
  /** Canonical valid 4-color solution assignment (`adjacentShardIds` never share a color). */
  readonly canonicalSolutionColor: StainedGlassJewelColor;
}

/**
 * Semi-circular Eastlake Victorian Stained-Glass Fanlight SVG Regions (`viewBox="0 0 800 440"`),
 * The 11 regions are puzzle groups, not individual painted glass panes. Their shared
 * arch is registered to the artwork (1600 × 900): left (290, 610),
 * crown (800, 245), right (1310, 610). Decorative lead lines subdivide them.
 *
 * Pre-verified planar graph for `puzzle_15_stained_glass_transom` (Four-Color Theorem).
 */
export const FANLIGHT_ARTWORK_REGISTRATION = {
  width: 1600,
  height: 900,
  translateX: 233.33,
  translateY: 204.44,
  scaleX: 1.4167,
  scaleY: 1.014,
} as const;

export const FANLIGHT_SHARD_REGIONS: readonly FanlightShardRegion[] = [
  {
    shardId: "center_sunburst",
    svgPath: "M 305 400 A 95 95 0 0 1 495 400 Z",
    labelX: 400,
    labelY: 362,
    adjacentShardIds: ["inner_1", "inner_2", "inner_3", "inner_4"],
    canonicalSolutionColor: "amber",
  },
  {
    shardId: "inner_1",
    svgPath: "M 180 400 A 220 220 0 0 1 244.4 244.4 L 332.8 332.8 A 95 95 0 0 0 305 400 Z",
    labelX: 248,
    labelY: 344,
    adjacentShardIds: ["center_sunburst", "inner_2", "outer_1", "outer_2"],
    canonicalSolutionColor: "ruby",
  },
  {
    shardId: "inner_2",
    svgPath: "M 244.4 244.4 A 220 220 0 0 1 400 180 L 400 305 A 95 95 0 0 0 332.8 332.8 Z",
    labelX: 338,
    labelY: 256,
    adjacentShardIds: ["center_sunburst", "inner_1", "inner_3", "outer_2", "outer_3"],
    canonicalSolutionColor: "emerald",
  },
  {
    shardId: "inner_3",
    svgPath: "M 400 180 A 220 220 0 0 1 555.6 244.4 L 467.2 332.8 A 95 95 0 0 0 400 305 Z",
    labelX: 462,
    labelY: 256,
    adjacentShardIds: ["center_sunburst", "inner_2", "inner_4", "outer_4", "outer_5"],
    canonicalSolutionColor: "cobalt",
  },
  {
    shardId: "inner_4",
    svgPath: "M 555.6 244.4 A 220 220 0 0 1 620 400 L 495 400 A 95 95 0 0 0 467.2 332.8 Z",
    labelX: 552,
    labelY: 344,
    adjacentShardIds: ["center_sunburst", "inner_3", "outer_5", "outer_6"],
    canonicalSolutionColor: "ruby",
  },
  {
    shardId: "outer_1",
    svgPath: "M 40 400 A 360 360 0 0 1 88.2 220 L 209.5 290 A 220 220 0 0 0 180 400 Z",
    labelX: 122,
    labelY: 334,
    adjacentShardIds: ["inner_1", "outer_2"],
    canonicalSolutionColor: "emerald",
  },
  {
    shardId: "outer_2",
    svgPath: "M 88.2 220 A 360 360 0 0 1 220 88.2 L 290 209.5 A 220 220 0 0 0 209.5 290 Z",
    labelX: 196,
    labelY: 196,
    adjacentShardIds: ["outer_1", "inner_1", "inner_2", "outer_3"],
    canonicalSolutionColor: "cobalt",
  },
  {
    shardId: "outer_3",
    svgPath: "M 220 88.2 A 360 360 0 0 1 400 40 L 400 180 A 220 220 0 0 0 290 209.5 Z",
    labelX: 326,
    labelY: 118,
    adjacentShardIds: ["outer_2", "inner_2", "outer_4"],
    canonicalSolutionColor: "amber",
  },
  {
    shardId: "outer_4",
    svgPath: "M 400 40 A 360 360 0 0 1 580 88.2 L 510 209.5 A 220 220 0 0 0 400 180 Z",
    labelX: 474,
    labelY: 118,
    adjacentShardIds: ["outer_3", "inner_3", "outer_5"],
    canonicalSolutionColor: "ruby",
  },
  {
    shardId: "outer_5",
    svgPath: "M 580 88.2 A 360 360 0 0 1 711.8 220 L 590.5 290 A 220 220 0 0 0 510 209.5 Z",
    labelX: 604,
    labelY: 196,
    adjacentShardIds: ["outer_4", "inner_3", "inner_4", "outer_6"],
    canonicalSolutionColor: "amber",
  },
  {
    shardId: "outer_6",
    svgPath: "M 711.8 220 A 360 360 0 0 1 760 400 L 620 400 A 220 220 0 0 0 590.5 290 Z",
    labelX: 678,
    labelY: 334,
    adjacentShardIds: ["outer_5", "inner_4"],
    canonicalSolutionColor: "emerald",
  },
] as const;

export const DEFAULT_STAINED_GLASS_PLATE_SRC =
  "/assets/art/plates/victorian-stained-glass-fanlight.webp";

export interface StainedGlassFanlightOverlayProps {
  readonly src?: string;
  readonly shardColors?: Readonly<Partial<Record<string, StainedGlassJewelColor>>>;
  readonly activeShardId?: string;
  readonly onSelectShard?: (shardId: string) => void;
  readonly style?: CSSProperties;
}

/**
 * Illuminated Eastlake Victorian Stained-Glass Fanlight Plate + Copper-Foil SVG Mesh (`puzzle_15`).
 */
export function StainedGlassFanlightOverlay({
  src = DEFAULT_STAINED_GLASS_PLATE_SRC,
  shardColors,
  activeShardId,
  onSelectShard,
  style,
}: StainedGlassFanlightOverlayProps) {
  return (
    <div
      className="nd-stained-glass-plate"
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: "16 / 9",
        borderRadius: 8,
        overflow: "hidden",
        background: "#1c120d",
        border: "2px solid #c89d54",
        ...style,
      }}
    >
      <img
        src={src}
        alt="1886 Eastlake Victorian stained-glass fanlight on a backlit workbench."
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
      <svg
        viewBox="0 0 1600 900"
        aria-label="Victorian Stained-Glass Transom Lead-Came Mesh"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        <g transform={`translate(${FANLIGHT_ARTWORK_REGISTRATION.translateX} ${FANLIGHT_ARTWORK_REGISTRATION.translateY}) scale(${FANLIGHT_ARTWORK_REGISTRATION.scaleX} ${FANLIGHT_ARTWORK_REGISTRATION.scaleY})`}>
        {FANLIGHT_SHARD_REGIONS.map((shard) => {
          const assigned = shardColors?.[shard.shardId];
          const isSelected = activeShardId === shard.shardId;
          return (
            <g
              key={shard.shardId}
              role={onSelectShard ? "button" : undefined}
              tabIndex={onSelectShard ? 0 : undefined}
              aria-label={`Stained-glass shard ${shard.shardId}`}
              onClick={() => onSelectShard?.(shard.shardId)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectShard?.(shard.shardId);
                }
              }}
              style={{ cursor: onSelectShard ? "pointer" : "default" }}
            >
              <path
                d={shard.svgPath}
                fill={assigned ? STAINED_GLASS_COLOR_HEX[assigned] : "rgba(255, 245, 220, 0.08)"}
                stroke={isSelected ? "#ffe799" : "#2c231e"}
                strokeWidth={isSelected ? 5 : 3.5}
                strokeLinejoin="round"
              />
              {/* Hit area in artwork coordinates; final pixel size scales with the plate. */}
              <circle cx={shard.labelX} cy={shard.labelY} r="24" fill="transparent" />
            </g>
          );
        })}
        </g>
      </svg>
    </div>
  );
}
