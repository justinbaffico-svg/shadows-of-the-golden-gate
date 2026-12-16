import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { EraHudTheme } from "../../art/types.js";
import type { EraId, ZoneId } from "../../contracts/zones.js";
import {
  CLASSIC_CURSORS,
  getClassicCursorCssValue,
  type ClassicCursorId,
} from "./cursors.js";
import {
  ERA_THEME_DEFINITIONS,
  buildEraCssVariables,
  resolveActiveEraTheme,
  type EraThemeDefinition,
} from "./era-themes.js";
import "./era-hud.css";

export interface EraThemeContextValue {
  readonly theme: EraHudTheme;
  readonly definition: EraThemeDefinition;
  readonly cssVariables: Readonly<Record<string, string>>;
  readonly classicCursor: ClassicCursorId;
  readonly classicCursorCss: string;
  readonly setClassicCursor: (cursor: ClassicCursorId) => void;
  readonly setThemeOverride: (override: EraHudTheme | undefined) => void;
  readonly getCursorCss: (cursor: ClassicCursorId) => string;
}

const EraThemeContext = createContext<EraThemeContextValue | null>(null);

export interface EraThemeProviderProps {
  /** Active story era (`"2026"` or `"1907"`). Auto-switches HUD to `"1907"` during Ada's chapter. */
  readonly era?: EraId;
  /** Active 3D zone; any `zone_5b*` 1907 Cliff House zone automatically activates `"1907"`. */
  readonly zoneId?: ZoneId;
  /** Activates `"lidar_forensics"` cyan/slate theme for 3D LiDAR & deepfake spectrogram screens. */
  readonly forensicOverlayActive?: boolean;
  /** Explicit theme override (e.g. HUD preview, settings preview, or puzzle modal). */
  readonly theme?: EraHudTheme;
  /** Initial Classic Point-and-Click cursor state (defaults to `"magnifier"`). */
  readonly initialCursor?: ClassicCursorId;
  /** When true, also mirrors `data-era-theme` and `--hud-*` tokens onto `document.documentElement`. */
  readonly syncDocumentRoot?: boolean;
  /** UI scale multiplier applied to 2D overlay layers via `--nd-ui-scale`. */
  readonly uiScale?: number;
  /** Optional responsive data attributes computed in post-zoom CSS pixels. */
  readonly layoutAttrs?: Readonly<Record<string, string | undefined>>;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly children?: ReactNode;
}

/**
 * Era-Reactive Detective HUD Theme & Classic Mode Cursor Provider.
 */
export function EraThemeProvider({
  era,
  zoneId,
  forensicOverlayActive = false,
  theme: propThemeOverride,
  initialCursor = "magnifier",
  syncDocumentRoot = false,
  uiScale = 1,
  layoutAttrs,
  className,
  style,
  children,
}: EraThemeProviderProps) {
  const [internalOverride, setInternalOverride] = useState<EraHudTheme | undefined>(undefined);
  const [classicCursor, setClassicCursor] = useState<ClassicCursorId>(initialCursor);

  const effectiveOverride = propThemeOverride ?? internalOverride;
  const activeTheme = resolveActiveEraTheme({
    era,
    zoneId,
    forensicOverlayActive,
    themeOverride: effectiveOverride,
  });

  const definition = ERA_THEME_DEFINITIONS[activeTheme];
  const cssVariables = useMemo(() => buildEraCssVariables(activeTheme), [activeTheme]);
  const classicCursorCss = useMemo(
    () => getClassicCursorCssValue(classicCursor, activeTheme),
    [classicCursor, activeTheme],
  );

  const scaleValue = Number.isFinite(uiScale) && uiScale > 0 ? String(uiScale) : "1";

  useEffect(() => {
    if (!syncDocumentRoot || typeof document === "undefined") {
      return;
    }
    const root = document.documentElement;
    root.dataset.eraTheme = activeTheme;
    root.dataset.uiScale = scaleValue;
    for (const [key, val] of Object.entries(cssVariables)) {
      root.style.setProperty(key, val);
    }
    root.style.setProperty("--hud-active-cursor", classicCursorCss);
    root.style.setProperty("--nd-ui-scale", scaleValue);
    if (layoutAttrs) {
      for (const [attr, attrValue] of Object.entries(layoutAttrs)) {
        if (attrValue === undefined) {
          root.removeAttribute(attr);
        } else {
          root.setAttribute(attr, attrValue);
        }
      }
    }
  }, [activeTheme, classicCursorCss, cssVariables, layoutAttrs, scaleValue, syncDocumentRoot]);

  const contextValue = useMemo<EraThemeContextValue>(
    () => ({
      theme: activeTheme,
      definition,
      cssVariables,
      classicCursor,
      classicCursorCss,
      setClassicCursor,
      setThemeOverride: setInternalOverride,
      getCursorCss: (cursorId: ClassicCursorId) => getClassicCursorCssValue(cursorId, activeTheme),
    }),
    [activeTheme, classicCursor, classicCursorCss, cssVariables, definition],
  );

  const mergedStyle = useMemo<CSSProperties>(() => {
    const varsAsStyle: Record<string, string> = {
      ...cssVariables,
      "--hud-active-cursor": classicCursorCss,
      "--nd-ui-scale": scaleValue,
    };
    return {
      ...(varsAsStyle as CSSProperties),
      ...style,
    };
  }, [classicCursorCss, cssVariables, scaleValue, style]);

  const rootClassName = className ? `nd-hud-root ${className}` : "nd-hud-root";

  return (
    <EraThemeContext.Provider value={contextValue}>
      <div
        className={rootClassName}
        data-era-theme={activeTheme}
        data-classic-cursor={classicCursor}
        data-ui-scale={scaleValue}
        {...layoutAttrs}
        aria-label={CLASSIC_CURSORS[classicCursor].label}
        style={mergedStyle}
      >
        {children}
      </div>
    </EraThemeContext.Provider>
  );
}

/**
 * Hook for reading the active `EraHudTheme`, design tokens, and Classic Mode SVG cursors.
 */
export function useEraTheme(): EraThemeContextValue {
  const ctx = useContext(EraThemeContext);
  if (!ctx) {
    const fallbackTheme: EraHudTheme = "2026";
    return {
      theme: fallbackTheme,
      definition: ERA_THEME_DEFINITIONS[fallbackTheme],
      cssVariables: buildEraCssVariables(fallbackTheme),
      classicCursor: "magnifier",
      classicCursorCss: getClassicCursorCssValue("magnifier", fallbackTheme),
      setClassicCursor: () => undefined,
      setThemeOverride: () => undefined,
      getCursorCss: (cursorId: ClassicCursorId) =>
        getClassicCursorCssValue(cursorId, fallbackTheme),
    };
  }
  return ctx;
}
