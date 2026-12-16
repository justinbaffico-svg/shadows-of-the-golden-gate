import type { EraHudTheme } from "../../art/types.js";
import { CANONICAL_ZONES, type EraId, type ZoneId } from "../../contracts/zones.js";

/**
 * Era-Reactive Detective HUD Design Tokens (`src/ui/theme/era-themes.ts`).
 *
 * Implements the 3 canonical `EraHudTheme` variants defined in `src/art/types.ts`:
 * - `"2026"`: Eastlake mahogany, brushed brass, beveled crown glass & rolling fog accents
 * - `"1907"`: Amber gasolier glow, hammered copper rivets & ivory parchment (auto-activates in 1907 Cliff House!)
 * - `"lidar_forensics"`: High-contrast 905nm cyan/slate forensic overlay for {{seriesEasterEggs.autonomousTaxiBrand}}
 *   3D LiDAR & {{suspects.suspect_palace.companyName}} spectrogram workbenches
 */

export const ERA_HUD_THEMES: readonly EraHudTheme[] = [
  "2026",
  "1907",
  "lidar_forensics",
] as const;

export interface EraThemeColors {
  readonly bgCanvas: string;
  readonly bgPanelPrimary: string;
  readonly bgPanelSecondary: string;
  readonly bgGlassSurface: string;
  readonly borderOuterMetal: string;
  readonly borderInnerHighlight: string;
  readonly accentPrimary: string;
  readonly accentSecondary: string;
  readonly accentGlow: string;
  readonly accentDanger: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly textMuted: string;
  readonly fogTint: string;
  readonly rivetColor: string;
}

export interface EraThemeTypography {
  readonly fontDisplay: string;
  readonly fontBody: string;
  readonly fontMono: string;
  readonly letterSpacingDisplay: string;
}

export interface EraThemeEffects {
  readonly panelShadow: string;
  readonly bevelInsetShadow: string;
  readonly backdropFilter: string;
  readonly cornerRadiusPx: number;
  readonly minTouchTargetPx: 44;
  readonly transitionDurationMs: number;
}

export interface EraThemeDefinition {
  readonly id: EraHudTheme;
  readonly label: string;
  readonly atmosphereNote: string;
  readonly colors: EraThemeColors;
  readonly typography: EraThemeTypography;
  readonly effects: EraThemeEffects;
}

export const ERA_THEME_DEFINITIONS: Readonly<Record<EraHudTheme, EraThemeDefinition>> = {
  "2026": {
    id: "2026",
    label: "Present-Day San Francisco Sleuth (Mahogany, Brushed Brass & Fog Glass)",
    atmosphereNote:
      "Warm Eastlake mahogany millwork, brushed antique brass hardware, beveled crown glass, and rolling San Francisco bay fog accents.",
    colors: {
      bgCanvas: "#121920",
      bgPanelPrimary: "#261611",
      bgPanelSecondary: "#382119",
      bgGlassSurface: "rgba(22, 32, 40, 0.80)",
      borderOuterMetal: "#c89d54",
      borderInnerHighlight: "rgba(243, 217, 153, 0.42)",
      accentPrimary: "#deb368",
      accentSecondary: "#8fb0c4",
      accentGlow: "rgba(222, 179, 104, 0.32)",
      accentDanger: "#d9534f",
      textPrimary: "#f5ebd7",
      textSecondary: "#d8c7ab",
      textMuted: "#9e8f7a",
      fogTint: "rgba(159, 182, 198, 0.20)",
      rivetColor: "#e2bc73",
    },
    typography: {
      fontDisplay:
        '"Playfair Display", "Baskerville", "Libre Baskerville", "Hoefler Text", "Georgia", "Noto Serif", serif',
      fontBody: '"Source Serif 4", "Charter", "Iowan Old Style", "Georgia", "Noto Serif", serif',
      fontMono: '"JetBrains Mono", "SFMono-Regular", ui-monospace, Menlo, Consolas, monospace',
      letterSpacingDisplay: "0.03em",
    },
    effects: {
      panelShadow: "0 14px 36px rgba(6, 10, 14, 0.68), 0 2px 8px rgba(0, 0, 0, 0.45)",
      bevelInsetShadow:
        "inset 0 1px 0 rgba(255, 238, 199, 0.35), inset 0 -2px 6px rgba(10, 5, 3, 0.65)",
      backdropFilter: "blur(10px) saturate(118%)",
      cornerRadiusPx: 8,
      minTouchTargetPx: 44,
      transitionDurationMs: 280,
    },
  },

  "1907": {
    id: "1907",
    label: "Sept 6, 1907 Victorian Cliff House (Amber Gasolier, Copper Rivets & Ivory Parchment)",
    atmosphereNote:
      "Warm sepia-amber gasolier glow, hammered copper rivets, Edison arc sparks, and ivory drafting parchment for {{throwbackProtagonist.fullName}}'s 1907 throwback.",
    colors: {
      bgCanvas: "#1b120b",
      bgPanelPrimary: "#f3e5c8",
      bgPanelSecondary: "#e4cfa6",
      bgGlassSurface: "rgba(48, 29, 16, 0.86)",
      borderOuterMetal: "#b86b43",
      borderInnerHighlight: "rgba(255, 204, 122, 0.55)",
      accentPrimary: "#d9822b",
      accentSecondary: "#7ec8e3",
      accentGlow: "rgba(255, 184, 77, 0.42)",
      accentDanger: "#a62c1e",
      textPrimary: "#26170c",
      textSecondary: "#4d331f",
      textMuted: "#7a5b40",
      fogTint: "rgba(255, 190, 102, 0.18)",
      rivetColor: "#c87548",
    },
    typography: {
      fontDisplay:
        '"IM Fell English", "Baskerville", "Hoefler Text", "Book Antiqua", "Palatino Linotype", "Georgia", "Noto Serif", serif',
      fontBody: '"Book Antiqua", "Palatino", "Palatino Linotype", "Iowan Old Style", "Georgia", "Noto Serif", serif',
      fontMono: '"Courier Prime", "American Typewriter", "Courier New", monospace',
      letterSpacingDisplay: "0.045em",
    },
    effects: {
      panelShadow: "0 16px 40px rgba(18, 9, 3, 0.76), 0 0 22px rgba(255, 174, 66, 0.22)",
      bevelInsetShadow:
        "inset 0 1px 1px rgba(255, 248, 231, 0.72), inset 0 -2px 8px rgba(74, 42, 18, 0.34)",
      backdropFilter: "sepia(28%) blur(6px)",
      cornerRadiusPx: 4,
      minTouchTargetPx: 44,
      transitionDurationMs: 420,
    },
  },

  lidar_forensics: {
    id: "lidar_forensics",
    label: "905nm LiDAR & Acoustic Forensics Overlay (Cyan & Midnight Slate)",
    atmosphereNote:
      "Sleek high-contrast cyan and slate forensic telemetry HUD for {{seriesEasterEggs.autonomousTaxiBrand}} 3D LiDAR point-clouds and {{suspects.suspect_palace.companyName}} vocoder spectrograms.",
    colors: {
      bgCanvas: "#050c12",
      bgPanelPrimary: "#0a1722",
      bgPanelSecondary: "#102334",
      bgGlassSurface: "rgba(8, 22, 34, 0.88)",
      borderOuterMetal: "#00e5ff",
      borderInnerHighlight: "rgba(118, 247, 255, 0.45)",
      accentPrimary: "#00e5ff",
      accentSecondary: "#ffb340",
      accentGlow: "rgba(0, 229, 255, 0.34)",
      accentDanger: "#ff4d8d",
      textPrimary: "#e6f9ff",
      textSecondary: "#9dc6d8",
      textMuted: "#5d879c",
      fogTint: "rgba(0, 229, 255, 0.10)",
      rivetColor: "#38f2ff",
    },
    typography: {
      fontDisplay: '"Space Grotesk", "Inter", system-ui, sans-serif',
      fontBody: '"Inter", system-ui, -apple-system, sans-serif',
      fontMono: '"JetBrains Mono", "SFMono-Regular", Consolas, monospace',
      letterSpacingDisplay: "0.08em",
    },
    effects: {
      panelShadow: "0 14px 36px rgba(0, 6, 12, 0.85), 0 0 18px rgba(0, 229, 255, 0.20)",
      bevelInsetShadow:
        "inset 0 1px 0 rgba(124, 248, 255, 0.32), inset 0 -1px 0 rgba(0, 229, 255, 0.16)",
      backdropFilter: "blur(12px) contrast(106%)",
      cornerRadiusPx: 6,
      minTouchTargetPx: 44,
      transitionDurationMs: 200,
    },
  },
};

export interface ResolveEraThemeInput {
  readonly era?: EraId;
  readonly zoneId?: ZoneId;
  readonly forensicOverlayActive?: boolean;
  readonly themeOverride?: EraHudTheme;
}

/**
 * Pure deterministic resolver for the active `EraHudTheme`.
 *
 * Automatically activates `"1907"` whenever `era === "1907"` or the player enters
 * any 1907 Cliff House zone (`zone_5b1_1907_ocean_parlor` .. `zone_5b3_1907_edison_dynamo`),
 * and activates `"lidar_forensics"` when a forensic LiDAR/spectrogram workbench is open.
 */
export function resolveActiveEraTheme(input: ResolveEraThemeInput = {}): EraHudTheme {
  if (input.themeOverride) {
    return input.themeOverride;
  }
  if (input.forensicOverlayActive) {
    return "lidar_forensics";
  }
  if (input.era === "1907") {
    return "1907";
  }
  if (input.zoneId && CANONICAL_ZONES[input.zoneId].era === "1907") {
    return "1907";
  }
  return "2026";
}

/**
 * Converts an `EraThemeDefinition` into a flat map of `--hud-*` CSS custom properties.
 */
export function buildEraCssVariables(theme: EraHudTheme): Readonly<Record<string, string>> {
  const def = ERA_THEME_DEFINITIONS[theme];
  return {
    "--hud-era-id": def.id,
    "--hud-bg-canvas": def.colors.bgCanvas,
    "--hud-bg-panel-primary": def.colors.bgPanelPrimary,
    "--hud-bg-panel-secondary": def.colors.bgPanelSecondary,
    "--hud-bg-glass-surface": def.colors.bgGlassSurface,
    "--hud-border-outer-metal": def.colors.borderOuterMetal,
    "--hud-border-inner-highlight": def.colors.borderInnerHighlight,
    "--hud-accent-primary": def.colors.accentPrimary,
    "--hud-accent-secondary": def.colors.accentSecondary,
    "--hud-accent-glow": def.colors.accentGlow,
    "--hud-accent-danger": def.colors.accentDanger,
    "--hud-text-primary": def.colors.textPrimary,
    "--hud-text-secondary": def.colors.textSecondary,
    "--hud-text-muted": def.colors.textMuted,
    "--hud-fog-tint": def.colors.fogTint,
    "--hud-rivet-color": def.colors.rivetColor,
    "--hud-font-display": def.typography.fontDisplay,
    "--hud-font-body": def.typography.fontBody,
    "--hud-font-mono": def.typography.fontMono,
    "--hud-letter-spacing-display": def.typography.letterSpacingDisplay,
    "--hud-panel-shadow": def.effects.panelShadow,
    "--hud-bevel-inset-shadow": def.effects.bevelInsetShadow,
    "--hud-backdrop-filter": def.effects.backdropFilter,
    "--hud-corner-radius": `${def.effects.cornerRadiusPx}px`,
    "--hud-hit-target-min": `${def.effects.minTouchTargetPx}px`,
    "--hud-transition-ms": `${def.effects.transitionDurationMs}ms`,
  };
}
