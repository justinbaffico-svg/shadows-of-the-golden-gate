import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { interpolateCharacterTokens, type CharactersConfig } from "../../contracts/characters.js";
import type { LandmarkId } from "../../contracts/zones.js";
import { HERO_DIEGETIC_PLATES } from "./documents-manifest.js";
import {
  PRESENT_DAY_LANDMARK_IDS,
  REVEAL_FEATHER,
  REVEAL_MARGIN,
  SF_TRANSIT_LANDMARK_PINS,
  SF_TRANSIT_MAP_VIEWBOX,
  SF_TRANSIT_REVEAL_MASKS,
  SF_TRANSIT_ROUTE_SPLINES,
  type DpadDirection,
} from "./sf-transit-coordinates.js";

/** Mirrors `LandmarkReveal` in the story progression module (art does not import game state). */
export type TransitMapReveal = "unlocked" | "heard" | "unknown";

/** Fade from the previous reveal state to colour. */
export const REVEAL_FADE_MS = 800;

export interface SfTransitMapOverlayProps {
  /** Full colour map; the sketch and fog variants are `__sketch` and `__undiscovered` siblings. */
  readonly src?: string;
  /**
   * Per-place reveal state. Places left out are colour when unlocked and fog otherwise. The
   * Alamo Square home base is always colour.
   */
  readonly revealStates?: Readonly<Partial<Record<LandmarkId, TransitMapReveal>>>;
  readonly activeLandmarkId?: LandmarkId;
  readonly unlockedLandmarkIds?: readonly LandmarkId[];
  /**
   * Places that are named but shut, with the reason. A shut place left out of this map stays an
   * anonymous "Undiscovered" dot.
   */
  readonly lockedReasons?: Readonly<Partial<Record<LandmarkId, string>>>;
  /** The game HUD routes controller presses for the whole panel, including its pins. */
  readonly hudRoutesGamepad?: boolean;
  readonly include1907ThrowbackPin?: boolean;
  readonly charactersConfig?: CharactersConfig;
  readonly onSelectLandmark?: (landmarkId: LandmarkId) => void;
  readonly style?: CSSProperties;
}

const KEY_TO_DPAD: Readonly<Record<string, DpadDirection>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

const MASKED_LANDMARK_IDS = Object.keys(SF_TRANSIT_REVEAL_MASKS) as LandmarkId[];

/**
 * D-pad target from `from`: walks the neighbor graph in one direction, passing over locked or
 * hidden pins so focus only ever lands on an unlocked landmark. A visited guard stops cycles.
 */
export function nextUnlockedLandmark(
  from: LandmarkId,
  direction: DpadDirection,
  unlocked: readonly LandmarkId[],
  include1907ThrowbackPin: boolean,
): LandmarkId | undefined {
  const visited = new Set<LandmarkId>([from]);
  let next = SF_TRANSIT_LANDMARK_PINS[from].dpadNeighbors[direction];
  while (next && !visited.has(next)) {
    visited.add(next);
    const shown = next !== "loc_5b_1907_cliff_house" || include1907ThrowbackPin;
    if (shown && unlocked.includes(next)) return next;
    next = SF_TRANSIT_LANDMARK_PINS[next].dpadNeighbors[direction];
  }
  return undefined;
}

/**
 * Interactive San Francisco Transit Map SVG + Illustrated Plate Overlay.
 *
 * The art is three aligned layers: the fog map as the base, the pencil sketch map and the colour
 * map on top, each shown only through soft-edged elliptical masks for the places in that state.
 *
 * Supports:
 * - Mouse hover & click
 * - Mobile Touch (`>= 44px` minimum hit targets)
 * - PS5 DualSense D-pad / Keyboard arrow neighbor navigation
 */
export function SfTransitMapOverlay({
  src = HERO_DIEGETIC_PLATES.sfTransitMap.src,
  revealStates,
  activeLandmarkId = "loc_1_victorian",
  unlockedLandmarkIds = PRESENT_DAY_LANDMARK_IDS,
  lockedReasons,
  include1907ThrowbackPin = false,
  hudRoutesGamepad = false,
  charactersConfig,
  onSelectLandmark,
  style,
}: SfTransitMapOverlayProps) {
  const [focusedId, setFocusedId] = useState<LandmarkId>(
    activeLandmarkId === "loc_5b_1907_cliff_house" && !include1907ThrowbackPin
      ? "loc_5a_cliff_ruins" : activeLandmarkId,
  );
  const mapRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<Partial<Record<LandmarkId, HTMLButtonElement | null>>>({});
  const previousGamepadButtons = useRef(new Set<string>());
  const unlockedSet = new Set<LandmarkId>(unlockedLandmarkIds);
  const unlockedKey = [...unlockedSet];
  const maskId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const everHeard = useRef(new Set<LandmarkId>());
  const sketchSrc = src.replace(/\.webp$/, "__sketch.webp");
  const fogSrc = src.replace(/\.webp$/, "__undiscovered.webp");

  const formatLabel = (raw: string): string =>
    charactersConfig ? interpolateCharacterTokens(raw, charactersConfig) : raw;

  const visibleLandmarkIds: readonly LandmarkId[] = include1907ThrowbackPin
    ? [...PRESENT_DAY_LANDMARK_IDS, "loc_5b_1907_cliff_house"]
    : PRESENT_DAY_LANDMARK_IDS;

  const moveFocus = useCallback((direction: DpadDirection) => {
    const next = nextUnlockedLandmark(focusedId, direction, unlockedKey, include1907ThrowbackPin);
    if (next) pinRefs.current[next]?.focus();
  }, [focusedId, include1907ThrowbackPin, unlockedKey]);

  useEffect(() => {
    if (!include1907ThrowbackPin && focusedId === "loc_5b_1907_cliff_house") {
      setFocusedId("loc_5a_cliff_ruins");
    }
  }, [focusedId, include1907ThrowbackPin]);

  // Standard Gamepad mapping: face button 0 selects, buttons 12–15 are the D-pad.
  // Only consume presses while focus is inside the map, and only once per press.
  useEffect(() => {
    if (hudRoutesGamepad) return;
    let frame = 0;
    const previous = previousGamepadButtons.current;
    const buttons: readonly [number, DpadDirection | "select"][] = [
      [12, "up"], [13, "down"], [14, "left"], [15, "right"], [0, "select"],
    ];
    const poll = () => {
      const pads = typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
      const down = new Set<string>();
      for (const pad of pads) {
        if (!pad || pad.mapping !== "standard") continue;
        for (const [index, action] of buttons) {
          const key = `${pad.index}:${index}`;
          if (!pad.buttons[index]?.pressed) continue;
          down.add(key);
          if (!previous.has(key) && mapRef.current?.contains(document.activeElement)) {
            if (action === "select") pinRefs.current[focusedId]?.click();
            else moveFocus(action);
          }
        }
      }
      previous.clear();
      down.forEach((key) => previous.add(key));
      frame = window.requestAnimationFrame(poll);
    };
    frame = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(frame);
  }, [focusedId, moveFocus, hudRoutesGamepad]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const direction = KEY_TO_DPAD[e.key];
    if (direction) {
      e.preventDefault();
      moveFocus(direction);
    }
  };

  const tabbableId: LandmarkId | undefined = unlockedSet.has(focusedId)
    ? focusedId
    : visibleLandmarkIds.find((id) => unlockedSet.has(id));

  const revealOf = (landmarkId: LandmarkId): TransitMapReveal => {
    if (landmarkId === "loc_1_victorian") return "unlocked";
    return revealStates?.[landmarkId] ?? (unlockedSet.has(landmarkId) ? "unlocked" : "unknown");
  };
  for (const landmarkId of MASKED_LANDMARK_IDS) {
    if (revealOf(landmarkId) === "heard") everHeard.current.add(landmarkId);
  }
  // The sketch stays under a place that was heard of and is now fading to colour.
  const sketchShown = (landmarkId: LandmarkId): boolean => {
    const state = revealOf(landmarkId);
    return state === "heard" || (state === "unlocked" && everHeard.current.has(landmarkId));
  };
  const feather = REVEAL_FEATHER / 3;

  return (
    <div
      className="nd-sf-transit-map"
      ref={mapRef}
      role="region"
      aria-label="San Francisco Bay Transit Map"
      onKeyDown={handleKeyDown}
      style={{
        position: "relative",
        width: "100%",
        aspectRatio: `${SF_TRANSIT_MAP_VIEWBOX.width} / ${SF_TRANSIT_MAP_VIEWBOX.height}`,
        borderRadius: 10,
        overflow: "hidden",
        background: "#162129",
        border: "2.5px solid #c89d54",
        boxShadow: "0 18px 42px rgba(0, 0, 0, 0.72)",
        containerType: "inline-size",
        ...style,
      }}
    >
      <style>{`@keyframes nd-transit-travel { to { stroke-dashoffset: -48; } }
        .nd-transit-route-animated { animation: nd-transit-travel 2s linear infinite; }
        .nd-transit-reveal { transition: opacity ${REVEAL_FADE_MS}ms ease-in-out; }
        .nd-transit-pin-dot { width: clamp(22px, 2.75cqw, 40px); height: clamp(22px, 2.75cqw, 40px); }
        .nd-transit-caption { display: none; }
        @container (min-width: 640px) { .nd-transit-caption { display: block; } }
        @media (prefers-reduced-motion: reduce) {
          .nd-transit-route-animated { animation: none; }
          .nd-transit-reveal { transition: none; }
        }
      `}</style>
      <svg
        viewBox={`0 0 ${SF_TRANSIT_MAP_VIEWBOX.width} ${SF_TRANSIT_MAP_VIEWBOX.height}`}
        role="img"
        aria-label="Illustrated map of the San Francisco peninsula and bay, with transit routes between discovered places."
        data-testid="transit-map-art"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
      >
        <defs>
          <filter
            id={`${maskId}-feather`}
            filterUnits="userSpaceOnUse"
            x={-200}
            y={-200}
            width={SF_TRANSIT_MAP_VIEWBOX.width + 400}
            height={SF_TRANSIT_MAP_VIEWBOX.height + 400}
          >
            <feGaussianBlur stdDeviation={feather} />
          </filter>
          {(["sketch", "colour"] as const).map((layer) => (
            <mask
              key={layer}
              id={`${maskId}-${layer}`}
              maskUnits="userSpaceOnUse"
              x={0}
              y={0}
              width={SF_TRANSIT_MAP_VIEWBOX.width}
              height={SF_TRANSIT_MAP_VIEWBOX.height}
            >
              <rect width={SF_TRANSIT_MAP_VIEWBOX.width} height={SF_TRANSIT_MAP_VIEWBOX.height} fill="#000" />
              <g filter={`url(#${maskId}-feather)`}>
                {MASKED_LANDMARK_IDS.map((landmarkId) => {
                  const mask = SF_TRANSIT_REVEAL_MASKS[landmarkId]!;
                  const on = layer === "colour"
                    ? revealOf(landmarkId) === "unlocked"
                    : sketchShown(landmarkId);
                  return (
                    <ellipse
                      key={landmarkId}
                      className="nd-transit-reveal"
                      data-landmark={landmarkId}
                      data-on={on ? "true" : "false"}
                      cx={mask.cx}
                      cy={mask.cy}
                      rx={mask.rx + REVEAL_MARGIN}
                      ry={mask.ry + REVEAL_MARGIN}
                      fill="#fff"
                      style={{ opacity: on ? 1 : 0 }}
                    />
                  );
                })}
              </g>
            </mask>
          ))}
        </defs>
        <image
          href={fogSrc}
          width={SF_TRANSIT_MAP_VIEWBOX.width}
          height={SF_TRANSIT_MAP_VIEWBOX.height}
          preserveAspectRatio="xMidYMid slice"
        />
        <image
          href={sketchSrc}
          width={SF_TRANSIT_MAP_VIEWBOX.width}
          height={SF_TRANSIT_MAP_VIEWBOX.height}
          preserveAspectRatio="xMidYMid slice"
          mask={`url(#${maskId}-sketch)`}
        />
        <image
          href={src}
          width={SF_TRANSIT_MAP_VIEWBOX.width}
          height={SF_TRANSIT_MAP_VIEWBOX.height}
          preserveAspectRatio="xMidYMid slice"
          mask={`url(#${maskId}-colour)`}
        />
      </svg>

      <svg
        viewBox={`0 0 ${SF_TRANSIT_MAP_VIEWBOX.width} ${SF_TRANSIT_MAP_VIEWBOX.height}`}
        aria-label="Transit Routes: Powell-Hyde Cable Car, Autonomous EV, Coastal Trail & Midnight Launch"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      >
        {SF_TRANSIT_ROUTE_SPLINES.filter(
          (route) =>
            include1907ThrowbackPin || route.mode !== "stereoscope_1907_flashback",
        ).filter(
          (route) => unlockedSet.has(route.fromLandmarkId) && unlockedSet.has(route.toLandmarkId),
        ).map((route) => {
          return (
            <g key={route.routeId} opacity={0.94} data-route={route.routeId}>
              <path
                d={route.svgPathD}
                fill="none"
                stroke="#140d08"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <path
                d={route.svgPathD}
                className="nd-transit-route-animated"
                fill="none"
                stroke={route.strokeColor}
                strokeWidth="4.2"
                strokeDasharray={route.strokeDasharray}
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </svg>

      {visibleLandmarkIds.map((landmarkId) => {
        const pin = SF_TRANSIT_LANDMARK_PINS[landmarkId];
        const isUnlocked = unlockedSet.has(landmarkId);
        const isActive = activeLandmarkId === landmarkId;
        const isFocused = focusedId === landmarkId;
        const leftPct = (pin.x / SF_TRANSIT_MAP_VIEWBOX.width) * 100;
        const topPct = (pin.y / SF_TRANSIT_MAP_VIEWBOX.height) * 100;

        const caption: CSSProperties = {
          position: "absolute",
          left: `${((pin.labelX / SF_TRANSIT_MAP_VIEWBOX.width) * 100).toFixed(3)}%`,
          top: `${((pin.labelY / SF_TRANSIT_MAP_VIEWBOX.height) * 100).toFixed(3)}%`,
          transform: `translate(${pin.labelAlign === "end" ? "-100%" : "0"}, -50%)`,
          padding: "2px 8px",
          borderRadius: 6,
          background: "rgba(22, 30, 36, 0.82)",
          border: "1px solid rgba(200, 157, 84, 0.7)",
          color: "#f7ecd6",
          fontFamily: "Georgia, serif",
          fontSize: "clamp(11px, 1.45cqw, 17px)",
          fontWeight: 700,
          lineHeight: 1.25,
          whiteSpace: "nowrap",
          pointerEvents: "none",
          textShadow: "0 1px 2px rgba(0,0,0,0.8)",
        };

        const lockedReason = lockedReasons?.[landmarkId];
        if (!isUnlocked && lockedReason) {
          // Shut for now: named and greyed, never selectable or focusable.
          const name = formatLabel(pin.label);
          return (
            <Fragment key={landmarkId}>
              <span
                className="nd-transit-undiscovered nd-transit-locked"
                role="img"
                title={`${name}: ${lockedReason}`}
                aria-label={`${name}, locked. ${lockedReason}`}
                data-locked={landmarkId}
                style={{
                  position: "absolute",
                  left: `${leftPct.toFixed(3)}%`,
                  top: `${topPct.toFixed(3)}%`,
                  transform: "translate(-50%, -50%)",
                  width: "clamp(14px, 1.6cqw, 22px)",
                  height: "clamp(14px, 1.6cqw, 22px)",
                  borderRadius: 999,
                  background: "rgba(48, 52, 56, 0.92)",
                  border: "2px solid #8d8a82",
                  cursor: "default",
                }}
              />
              <span
                className="nd-transit-caption"
                aria-hidden="true"
                data-caption-for={landmarkId}
                style={{
                  ...caption,
                  background: "rgba(38, 42, 46, 0.78)",
                  border: "1px dashed rgba(150, 147, 138, 0.8)",
                  color: "#b9b6ad",
                  fontWeight: 400,
                }}
              >
                {name}
              </span>
            </Fragment>
          );
        }

        if (!isUnlocked) {
          // Locked destinations give nothing away: no name, not selectable, not focusable.
          return (
            <span
              key={landmarkId}
              className="nd-transit-undiscovered"
              role="img"
              title="Undiscovered"
              aria-label="Undiscovered"
              style={{
                position: "absolute",
                left: `${leftPct.toFixed(3)}%`,
                top: `${topPct.toFixed(3)}%`,
                transform: "translate(-50%, -50%)",
                width: 10,
                height: 10,
                borderRadius: 999,
                background: "rgba(22, 30, 36, 0.7)",
                border: "1.5px solid rgba(200, 157, 84, 0.55)",
                pointerEvents: "auto",
                cursor: "default",
              }}
            />
          );
        }

        return (
          <Fragment key={landmarkId}>
            <button
              type="button"
              ref={(element) => { pinRefs.current[landmarkId] = element; }}
              tabIndex={tabbableId === landmarkId ? 0 : -1}
              title={formatLabel(pin.label)}
              aria-label={`${formatLabel(pin.label)} — ${formatLabel(pin.subtitle)}`}
              aria-current={isActive ? "location" : undefined}
              data-landmark={landmarkId}
              onFocus={() => setFocusedId(landmarkId)}
              onClick={() => {
                setFocusedId(landmarkId);
                onSelectLandmark?.(landmarkId);
              }}
              style={{
                position: "absolute",
                left: `${leftPct.toFixed(3)}%`,
                top: `${topPct.toFixed(3)}%`,
                transform: "translate(-50%, -50%)",
                minWidth: 44,
                minHeight: 44,
                width: 44,
                height: 44,
                padding: 0,
                border: "none",
                background: "transparent",
                display: "grid",
                placeItems: "center",
                cursor: "pointer",
                touchAction: "manipulation",
              }}
            >
              <span
                aria-hidden="true"
                className="nd-transit-pin-dot"
                style={{
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 999,
                  border: isActive
                    ? "2.5px solid #ffe59e"
                    : isFocused
                      ? "2px solid #00e5ff"
                      : "2px solid #c89d54",
                  background: isActive
                    ? "rgba(58, 30, 18, 0.95)"
                    : "rgba(22, 30, 36, 0.88)",
                  color: "#f7ecd6",
                  fontFamily: "Georgia, serif",
                  fontSize: 12,
                  fontWeight: 700,
                  boxShadow: isFocused
                    ? "0 0 0 4px rgba(0, 229, 255, 0.32), 0 6px 16px rgba(0,0,0,0.65)"
                    : "0 4px 12px rgba(0,0,0,0.6)",
                }}
              >
                {isActive ? "★" : "●"}
              </span>
            </button>
            <span
              className="nd-transit-caption"
              aria-hidden="true"
              data-focused={isFocused ? "true" : "false"}
              data-caption-for={landmarkId}
              style={caption}
            >
              {formatLabel(pin.label)}
            </span>
          </Fragment>
        );
      })}
    </div>
  );
}
