import type { EraHudTheme } from "../../art/types.js";

/**
 * Classic Point-and-Click Mode Detective SVG Cursors (`docs/05` & `docs/07` Step 2A).
 *
 * Includes all 7 canonical HeR-inspired cursor states:
 * - `magnifier`
 * - `step_forward`
 * - `turn_left`
 * - `turn_right`
 * - `talk_bubble`
 * - `use_key`
 * - `locked_rattle`
 *
 * Each cursor dynamically adapts its metal/glass/accent palette to the active
 * `EraHudTheme` (`"2026" | "1907" | "lidar_forensics"`).
 */

export const CLASSIC_CURSOR_IDS = [
  "magnifier",
  "step_forward",
  "turn_left",
  "turn_right",
  "talk_bubble",
  "use_key",
  "locked_rattle",
] as const;

export type ClassicCursorId = (typeof CLASSIC_CURSOR_IDS)[number];

export interface CursorPalette {
  readonly metalLight: string;
  readonly metalMid: string;
  readonly metalDark: string;
  readonly handleFill: string;
  readonly glassFill: string;
  readonly accentGlow: string;
  readonly strokeInk: string;
}

const CURSOR_PALETTES: Readonly<Record<EraHudTheme, CursorPalette>> = {
  "2026": {
    metalLight: "#f3d999",
    metalMid: "#c89d54",
    metalDark: "#6e4f1f",
    handleFill: "#3b2118",
    glassFill: "rgba(168, 210, 230, 0.34)",
    accentGlow: "#e7c47a",
    strokeInk: "#170e0a",
  },
  "1907": {
    metalLight: "#ffd384",
    metalMid: "#bf6e3d",
    metalDark: "#5e2f14",
    handleFill: "#4a2716",
    glassFill: "rgba(255, 206, 122, 0.36)",
    accentGlow: "#ffb84d",
    strokeInk: "#1f1108",
  },
  lidar_forensics: {
    metalLight: "#9cf7ff",
    metalMid: "#00d8f5",
    metalDark: "#0b4f66",
    handleFill: "#0d1f2d",
    glassFill: "rgba(0, 229, 255, 0.25)",
    accentGlow: "#00e5ff",
    strokeInk: "#041019",
  },
};

export interface ClassicCursorDefinition {
  readonly id: ClassicCursorId;
  readonly label: string;
  readonly viewBoxSize: 36;
  readonly hotspotX: number;
  readonly hotspotY: number;
  readonly fallbackCssCursor: string;
  readonly renderSvg: (theme?: EraHudTheme) => string;
}

function wrapSvg(palette: CursorPalette, id: ClassicCursorId, innerMarkup: string): string {
  const gradId = `nd-cur-grad-${id}`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36" fill="none">`,
    `<defs>`,
    `<linearGradient id="${gradId}" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">`,
    `<stop offset="0%" stop-color="${palette.metalLight}"/>`,
    `<stop offset="52%" stop-color="${palette.metalMid}"/>`,
    `<stop offset="100%" stop-color="${palette.metalDark}"/>`,
    `</linearGradient>`,
    `</defs>`,
    innerMarkup.replaceAll("url(#metal)", `url(#${gradId})`),
    `</svg>`,
  ].join("");
}

export const CLASSIC_CURSORS: Readonly<Record<ClassicCursorId, ClassicCursorDefinition>> = {
  magnifier: {
    id: "magnifier",
    label: "Inspect Clue or Mechanism",
    viewBoxSize: 36,
    hotspotX: 14,
    hotspotY: 14,
    fallbackCssCursor: "zoom-in",
    renderSvg: (theme = "2026") => {
      const p = CURSOR_PALETTES[theme];
      return wrapSvg(
        p,
        "magnifier",
        [
          `<line x1="21.5" y1="21.5" x2="32" y2="32" stroke="${p.strokeInk}" stroke-width="5.2" stroke-linecap="round"/>`,
          `<line x1="21.5" y1="21.5" x2="31.5" y2="31.5" stroke="${p.handleFill}" stroke-width="3.4" stroke-linecap="round"/>`,
          `<line x1="20.5" y1="20.5" x2="24" y2="24" stroke="url(#metal)" stroke-width="4" stroke-linecap="round"/>`,
          `<circle cx="14" cy="14" r="9.5" fill="${p.glassFill}" stroke="${p.strokeInk}" stroke-width="3"/>`,
          `<circle cx="14" cy="14" r="9.2" fill="none" stroke="url(#metal)" stroke-width="2.2"/>`,
          `<path d="M9.5 11.2A5.8 5.8 0 0 1 16.8 8.6" stroke="#ffffff" stroke-opacity="0.82" stroke-width="1.6" stroke-linecap="round"/>`,
          `<circle cx="14" cy="14" r="1.4" fill="${p.accentGlow}"/>`,
        ].join(""),
      );
    },
  },

  step_forward: {
    id: "step_forward",
    label: "Step Forward to Camera Node",
    viewBoxSize: 36,
    hotspotX: 18,
    hotspotY: 6,
    fallbackCssCursor: "pointer",
    renderSvg: (theme = "2026") => {
      const p = CURSOR_PALETTES[theme];
      return wrapSvg(
        p,
        "step_forward",
        [
          `<path d="M18 4L29 16H22.5V29H13.5V16H7L18 4Z" fill="url(#metal)" stroke="${p.strokeInk}" stroke-width="2.2" stroke-linejoin="round"/>`,
          `<path d="M18 7.5L24.8 14.8H20.5V26.5H15.5V14.8H11.2L18 7.5Z" fill="none" stroke="${p.metalLight}" stroke-opacity="0.7" stroke-width="1"/>`,
          `<ellipse cx="15" cy="32.2" rx="2.3" ry="1.4" fill="${p.accentGlow}" stroke="${p.strokeInk}" stroke-width="1"/>`,
          `<ellipse cx="21" cy="32.2" rx="2.3" ry="1.4" fill="${p.accentGlow}" stroke="${p.strokeInk}" stroke-width="1"/>`,
        ].join(""),
      );
    },
  },

  turn_left: {
    id: "turn_left",
    label: "Pan or Turn Left",
    viewBoxSize: 36,
    hotspotX: 6,
    hotspotY: 18,
    fallbackCssCursor: "w-resize",
    renderSvg: (theme = "2026") => {
      const p = CURSOR_PALETTES[theme];
      return wrapSvg(
        p,
        "turn_left",
        [
          `<path d="M5 17.5L16.5 8V13.5C24.5 13.8 29.8 18.2 31 26.5C27.2 21.8 22.6 20.4 16.5 20.6V26.5L5 17.5Z" fill="url(#metal)" stroke="${p.strokeInk}" stroke-width="2.2" stroke-linejoin="round"/>`,
          `<circle cx="28.5" cy="11.5" r="1.6" fill="${p.accentGlow}" stroke="${p.strokeInk}" stroke-width="0.9"/>`,
        ].join(""),
      );
    },
  },

  turn_right: {
    id: "turn_right",
    label: "Pan or Turn Right",
    viewBoxSize: 36,
    hotspotX: 30,
    hotspotY: 18,
    fallbackCssCursor: "e-resize",
    renderSvg: (theme = "2026") => {
      const p = CURSOR_PALETTES[theme];
      return wrapSvg(
        p,
        "turn_right",
        [
          `<path d="M31 17.5L19.5 8V13.5C11.5 13.8 6.2 18.2 5 26.5C8.8 21.8 13.4 20.4 19.5 20.6V26.5L31 17.5Z" fill="url(#metal)" stroke="${p.strokeInk}" stroke-width="2.2" stroke-linejoin="round"/>`,
          `<circle cx="7.5" cy="11.5" r="1.6" fill="${p.accentGlow}" stroke="${p.strokeInk}" stroke-width="0.9"/>`,
        ].join(""),
      );
    },
  },

  talk_bubble: {
    id: "talk_bubble",
    label: "Speak with Character",
    viewBoxSize: 36,
    hotspotX: 11,
    hotspotY: 29,
    fallbackCssCursor: "pointer",
    renderSvg: (theme = "2026") => {
      const p = CURSOR_PALETTES[theme];
      const bubbleFill = theme === "lidar_forensics" ? "#0d2231" : "#f6ebd4";
      const dotFill = theme === "lidar_forensics" ? p.accentGlow : p.handleFill;
      return wrapSvg(
        p,
        "talk_bubble",
        [
          `<path d="M8 6.5H28C30.2 6.5 32 8.3 32 10.5V21.5C32 23.7 30.2 25.5 28 25.5H16.5L10 31.5V25.5H8C5.8 25.5 4 23.7 4 21.5V10.5C4 8.3 5.8 6.5 8 6.5Z" fill="${bubbleFill}" stroke="${p.strokeInk}" stroke-width="2.4" stroke-linejoin="round"/>`,
          `<path d="M8.4 8H27.6C29.1 8 30.4 9.2 30.4 10.8V21.2C30.4 22.8 29.1 24 27.6 24H15.8L11.5 28V24H8.4C6.9 24 5.6 22.8 5.6 21.2V10.8C5.6 9.2 6.9 8 8.4 8Z" fill="none" stroke="url(#metal)" stroke-width="1.6"/>`,
          `<circle cx="12.5" cy="16" r="1.9" fill="${dotFill}"/>`,
          `<circle cx="18" cy="16" r="1.9" fill="${dotFill}"/>`,
          `<circle cx="23.5" cy="16" r="1.9" fill="${dotFill}"/>`,
        ].join(""),
      );
    },
  },

  use_key: {
    id: "use_key",
    label: "Use Inventory Key or Tool",
    viewBoxSize: 36,
    hotspotX: 29,
    hotspotY: 11,
    fallbackCssCursor: "pointer",
    renderSvg: (theme = "2026") => {
      const p = CURSOR_PALETTES[theme];
      return wrapSvg(
        p,
        "use_key",
        [
          `<circle cx="11.5" cy="23.5" r="6.8" fill="url(#metal)" stroke="${p.strokeInk}" stroke-width="2.2"/>`,
          `<circle cx="11.5" cy="23.5" r="2.8" fill="${p.handleFill}" stroke="${p.strokeInk}" stroke-width="1.4"/>`,
          `<path d="M16.5 19.2L29.5 8.2L32.2 11.2L29.6 13.5L31.6 15.8L28.8 18.2L26.8 15.9L25.1 17.4L27.1 19.7L24.5 21.9L21.5 18.4L18.4 21.2Z" fill="url(#metal)" stroke="${p.strokeInk}" stroke-width="2" stroke-linejoin="round"/>`,
          `<circle cx="29.5" cy="8.2" r="1.5" fill="${p.accentGlow}"/>`,
        ].join(""),
      );
    },
  },

  locked_rattle: {
    id: "locked_rattle",
    label: "Locked Mechanism",
    viewBoxSize: 36,
    hotspotX: 18,
    hotspotY: 19,
    fallbackCssCursor: "not-allowed",
    renderSvg: (theme = "2026") => {
      const p = CURSOR_PALETTES[theme];
      return wrapSvg(
        p,
        "locked_rattle",
        [
          `<path d="M12.5 16V11.8C12.5 8.6 15 6 18 6C21 6 23.5 8.6 23.5 11.8V16" stroke="url(#metal)" stroke-width="3.6" stroke-linecap="round"/>`,
          `<path d="M12.5 16V11.8C12.5 8.6 15 6 18 6C21 6 23.5 8.6 23.5 11.8V16" stroke="${p.strokeInk}" stroke-width="1.2" stroke-linecap="round"/>`,
          `<rect x="9.5" y="15.5" width="17" height="14.5" rx="3" fill="url(#metal)" stroke="${p.strokeInk}" stroke-width="2.2"/>`,
          `<circle cx="18" cy="21.5" r="2" fill="${p.strokeInk}"/>`,
          `<path d="M17.2 22.8H18.8L19.3 26.8H16.7L17.2 22.8Z" fill="${p.strokeInk}"/>`,
          `<path d="M5.2 13.2L7.6 15.2M4.4 18.5H7.2M30.8 13.2L28.4 15.2M31.6 18.5H28.8" stroke="${p.accentGlow}" stroke-width="2" stroke-linecap="round"/>`,
        ].join(""),
      );
    },
  },
};

/**
 * Encodes an SVG cursor string into a crisp `data:image/svg+xml` URI.
 */
export function getClassicCursorDataUri(
  cursorId: ClassicCursorId,
  theme: EraHudTheme = "2026",
): string {
  const svg = CLASSIC_CURSORS[cursorId].renderSvg(theme);
  const encoded = encodeURIComponent(svg)
    .replaceAll("'", "%27")
    .replaceAll('"', "%22");
  return `data:image/svg+xml;utf8,${encoded}`;
}

/**
 * Produces a complete CSS `cursor` property value including calibrated `(x, y)` hotspot
 * coordinates and standard browser fallback.
 */
export function getClassicCursorCssValue(
  cursorId: ClassicCursorId,
  theme: EraHudTheme = "2026",
): string {
  const def = CLASSIC_CURSORS[cursorId];
  const uri = getClassicCursorDataUri(cursorId, theme);
  return `url("${uri}") ${def.hotspotX} ${def.hotspotY}, ${def.fallbackCssCursor}`;
}
