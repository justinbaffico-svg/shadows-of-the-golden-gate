import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  DOCUMENT_PLATE_MANIFEST,
  FANLIGHT_SHARD_REGIONS,
  FANLIGHT_ARTWORK_REGISTRATION,
  GoldenGateOracleMarquee,
  HERO_DIEGETIC_PLATES,
  ORDNANCE_1864_FORT_NODES,
  ORDNANCE_MAP_PLATE_ASSETS,
  OrdnanceMapPlate,
  PORTRAIT_ASSET_MANIFEST,
  PRESENT_DAY_LANDMARK_IDS,
  SF_TRANSIT_LANDMARK_PINS,
  SF_TRANSIT_MAP_SAFE_BAND,
  SF_TRANSIT_MAP_VIEWBOX,
  SF_TRANSIT_ROUTE_SPLINES,
  STEREOSCOPE_1907_HOTSPOTS,
  SfTransitMapOverlay,
  nextUnlockedLandmark,
  StainedGlassFanlightOverlay,
  StereoscopeCardPlate,
  resolveDocumentPlate,
  resolvePortraitForSpeaker,
} from "../src/art/index.js";
import {
  CharactersConfigSchema,
  LANDMARK_IDS,
  TRANSIT_MODES,
  PHONE_FRIEND_CONTACT_IDS,
  PORTRAIT_EMOTIONS,
  SUSPECT_IDS,
  interpolateCharacterTokens,
  validateTokenizedText,
} from "../src/contracts/index.js";
import {
  ALL_DIALOGUE_TREES,
  ALL_INSPECTION_BARKS,
  IN_WORLD_DOCUMENTS,
} from "../src/data/scripts/index.js";
import {
  CLASSIC_CURSORS,
  CLASSIC_CURSOR_IDS,
  ERA_HUD_THEMES,
  ERA_THEME_DEFINITIONS,
  EraThemeProvider,
  buildEraCssVariables,
  getClassicCursorCssValue,
  getClassicCursorDataUri,
  resolveActiveEraTheme,
} from "../src/ui/theme/index.js";

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = resolve(ROOT_DIR, "public");

const charactersConfig = CharactersConfigSchema.parse(
  JSON.parse(readFileSync(resolve(ROOT_DIR, "config/characters.json"), "utf8")),
);

/**
 * Parses exact pixel `(width, height)` directly from a WebP (`VP8 `, `VP8L`, or `VP8X`) buffer
 * without requiring native image codecs at test time.
 */
function readWebpDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  expect(buf.subarray(0, 4).toString("ascii")).toBe("RIFF");
  expect(buf.subarray(8, 12).toString("ascii")).toBe("WEBP");

  const chunkFourCc = buf.subarray(12, 16).toString("ascii");
  if (chunkFourCc === "VP8 ") {
    // Lossy VP8 frame header starts 10 bytes into payload (offset 20 + 6 = 26)
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (chunkFourCc === "VP8L") {
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }
  if (chunkFourCc === "VP8X") {
    const width = 1 + buf.readUIntLE(24, 3);
    const height = 1 + buf.readUIntLE(27, 3);
    return { width, height };
  }
  throw new Error(`Unsupported WebP chunk "${chunkFourCc}" in ${filePath}`);
}

function resolvePublicAssetPath(webSrc: string): string {
  expect(webSrc.startsWith("/assets/art/")).toBe(true);
  return resolve(PUBLIC_DIR, webSrc.slice(1));
}

describe("Step 2A — 2D Character Portraits, Diegetic Clue Plates, SF Transit Map & Era HUD Themes", () => {
  it("registers valid WebP portraits & expression variants for all 5 suspects, 5 phone contacts, and Ada Vance with zero hardcoded names", () => {
    // 1. All 5 suspects
    for (const suspectId of SUSPECT_IDS) {
      const expressions = PORTRAIT_ASSET_MANIFEST.suspects[suspectId];
      expect(expressions).toBeDefined();
      expect(expressions.neutral).toBeDefined();

      const distinctSrcs = new Set<string>();
      for (const mood of PORTRAIT_EMOTIONS) {
        const asset = expressions[mood];
        expect(asset, `Missing mood "${mood}" for ${suspectId}`).toBeDefined();
        if (!asset) continue;

        distinctSrcs.add(asset.src);
        const absPath = resolvePublicAssetPath(asset.src);
        expect(existsSync(absPath), `Missing file on disk: ${absPath}`).toBe(true);
        expect(statSync(absPath).size).toBeGreaterThan(8_000);

        const dims = readWebpDimensions(absPath);
        expect(dims).toEqual({ width: 768, height: 1024 });

        expect(validateTokenizedText(asset.alt, charactersConfig)).toEqual([]);
        expect(interpolateCharacterTokens(asset.alt, charactersConfig).length).toBeGreaterThan(15);
      }

      // Every suspect must have at least 4 genuinely distinct illustrated expression files
      expect(distinctSrcs.size).toBeGreaterThanOrEqual(4);
    }

    // 2. All 5 phone-screen caller badges (Dad, Nate, Bea & Frankie, Grant & Leo, Prof. Hawthorne)
    for (const contactId of PHONE_FRIEND_CONTACT_IDS) {
      const expressions = PORTRAIT_ASSET_MANIFEST.phoneFriends[contactId];
      expect(expressions).toBeDefined();
      expect(expressions.neutral).toBeDefined();

      const distinctSrcs = new Set<string>();
      for (const asset of Object.values(expressions)) {
        if (!asset) continue;
        distinctSrcs.add(asset.src);
        const absPath = resolvePublicAssetPath(asset.src);
        expect(existsSync(absPath), `Missing caller badge: ${absPath}`).toBe(true);
        expect(statSync(absPath).size).toBeGreaterThan(6_000);

        const dims = readWebpDimensions(absPath);
        expect(dims).toEqual({ width: 640, height: 640 });

        expect(validateTokenizedText(asset.alt, charactersConfig)).toEqual([]);
        expect(interpolateCharacterTokens(asset.alt, charactersConfig).length).toBeGreaterThan(15);
      }

      expect(distinctSrcs.size).toBeGreaterThanOrEqual(2);
    }

    // 3. 1907 Throwback Protagonist (Ada Vance)
    const throwback = PORTRAIT_ASSET_MANIFEST.throwbackProtagonist;
    const adaSrcs = new Set<string>();
    for (const asset of Object.values(throwback)) {
      if (!asset) continue;
      adaSrcs.add(asset.src);
      const absPath = resolvePublicAssetPath(asset.src);
      expect(existsSync(absPath)).toBe(true);
      expect(readWebpDimensions(absPath)).toEqual({ width: 768, height: 1024 });
      expect(validateTokenizedText(asset.alt, charactersConfig)).toEqual([]);
      expect(interpolateCharacterTokens(asset.alt, charactersConfig).length).toBeGreaterThan(15);
    }
    expect(adaSrcs.size).toBeGreaterThanOrEqual(4);
  });

  it("resolves every spoken line's speaker & portraitEmotion across all 1,071 canonical lines", () => {
    const checkSpeaker = (speakerId: Parameters<typeof resolvePortraitForSpeaker>[0], mood?: (typeof PORTRAIT_EMOTIONS)[number]) => {
      const resolved = resolvePortraitForSpeaker(speakerId, mood ?? "neutral", charactersConfig);
      if (speakerId === "sleuth" || speakerId === "narrator") {
        expect(resolved).toBeNull();
        return;
      }
      expect(resolved).not.toBeNull();
      const absPath = resolvePublicAssetPath(resolved!.src);
      expect(existsSync(absPath)).toBe(true);
      expect(resolved!.alt).not.toContain("{{");
    };

    for (const tree of ALL_DIALOGUE_TREES) {
      for (const node of Object.values(tree.nodes)) {
        for (const line of node.lines) {
          checkSpeaker(line.speakerId, line.voiceMeta.portraitEmotion);
        }
        for (const choice of node.choices ?? []) {
          if (choice.playerLine) {
            checkSpeaker(choice.playerLine.speakerId, choice.playerLine.voiceMeta.portraitEmotion);
          }
        }
      }
    }
    for (const bark of ALL_INSPECTION_BARKS) {
      checkSpeaker(bark.line.speakerId, bark.line.voiceMeta.portraitEmotion);
    }
    for (const doc of IN_WORLD_DOCUMENTS) {
      checkSpeaker(doc.spokenExcerpt.speakerId, doc.spokenExcerpt.voiceMeta.portraitEmotion);
    }
  });

  it("resolves unique, valid WebP plates for all 31 canonical IN_WORLD_DOCUMENTS and all hero diegetic plates", () => {
    expect(IN_WORLD_DOCUMENTS).toHaveLength(31);
    const seenDocPlatePaths = new Set<string>();

    for (const doc of IN_WORLD_DOCUMENTS) {
      const rawEntry = DOCUMENT_PLATE_MANIFEST.documents[doc.docId];
      expect(rawEntry, `Missing plate for docId "${doc.docId}"`).toBeDefined();
      expect(validateTokenizedText(rawEntry!.alt, charactersConfig)).toEqual([]);

      const resolved = resolveDocumentPlate(doc.docId, charactersConfig);
      expect(resolved.alt).not.toContain("{{");
      expect(seenDocPlatePaths.has(resolved.src)).toBe(false);
      seenDocPlatePaths.add(resolved.src);

      const absPath = resolvePublicAssetPath(resolved.src);
      expect(existsSync(absPath), `Missing lore document plate on disk: ${absPath}`).toBe(true);
      expect(statSync(absPath).size).toBeGreaterThan(10_000);
      expect(readWebpDimensions(absPath)).toEqual({ width: 1200, height: 900 });
    }

    expect(seenDocPlatePaths.size).toBe(31);

    // Verify all 7 hero diegetic plates exist with clean aspect ratios and token-safe alt strings
    for (const [key, plate] of Object.entries(HERO_DIEGETIC_PLATES)) {
      expect(validateTokenizedText(plate.alt, charactersConfig)).toEqual([]);
      expect(interpolateCharacterTokens(plate.alt, charactersConfig).length).toBeGreaterThan(20);
      const absPath = resolvePublicAssetPath(plate.src);
      expect(existsSync(absPath), `Missing hero plate "${key}" at ${absPath}`).toBe(true);
      expect(statSync(absPath).size).toBeGreaterThan(15_000);
      const dims = readWebpDimensions(absPath);
      expect(dims.width).toBeGreaterThanOrEqual(700);
      expect(dims.height).toBeGreaterThanOrEqual(900);
    }

    expect(DOCUMENT_PLATE_MANIFEST.sfTransitMap.src).toBe(HERO_DIEGETIC_PLATES.sfTransitMap.src);
    expect(readWebpDimensions(resolvePublicAssetPath(ORDNANCE_MAP_PLATE_ASSETS.westHalf.src))).toEqual({
      width: 700,
      height: 980,
    });
    expect(readWebpDimensions(resolvePublicAssetPath(ORDNANCE_MAP_PLATE_ASSETS.eastHalf.src))).toEqual({
      width: 700,
      height: 980,
    });
  });

  it("calibrates SF Transit Map pins, Bezier route splines, D-pad reachability, and diegetic plate SVG overlays", () => {
    // The art, viewBox, and percentage-positioned buttons share one pixel space.
    expect(readWebpDimensions(resolvePublicAssetPath(DOCUMENT_PLATE_MANIFEST.sfTransitMap.src)))
      .toEqual(SF_TRANSIT_MAP_VIEWBOX);
    expect(SF_TRANSIT_MAP_VIEWBOX).toEqual({ width: 1600, height: 900 });
    const landmarks = new Set<string>(LANDMARK_IDS);
    const presentDay = new Set<string>(PRESENT_DAY_LANDMARK_IDS);
    expect(presentDay.size).toBe(7);
    expect(presentDay).toEqual(new Set(LANDMARK_IDS.filter((id) => id !== "loc_5b_1907_cliff_house")));

    for (const landmarkId of LANDMARK_IDS) {
      const pin = SF_TRANSIT_LANDMARK_PINS[landmarkId];
      expect(pin.landmarkId).toBe(landmarkId);
      expect(pin.x).toBeGreaterThanOrEqual(0);
      expect(pin.x).toBeLessThanOrEqual(SF_TRANSIT_MAP_VIEWBOX.width);
      expect(pin.y).toBeGreaterThanOrEqual(0);
      expect(pin.y).toBeLessThanOrEqual(SF_TRANSIT_MAP_VIEWBOX.height);
      expect(validateTokenizedText(pin.label, charactersConfig)).toEqual([]);
      expect(validateTokenizedText(pin.subtitle, charactersConfig)).toEqual([]);
      for (const [direction, next] of Object.entries(pin.dpadNeighbors)) {
        expect(landmarks.has(next!), `${landmarkId}: unknown ${direction} neighbor`).toBe(true);
        expect(next).not.toBe(landmarkId);
        const target = SF_TRANSIT_LANDMARK_PINS[next!];
        if (direction === "up") expect(target.y).toBeLessThan(pin.y);
        if (direction === "down") expect(target.y).toBeGreaterThan(pin.y);
        if (direction === "left") expect(target.x).toBeLessThan(pin.x);
        if (direction === "right") expect(target.x).toBeGreaterThan(pin.x);
      }
    }

    // Pins sit beside their painted landmark (clear of its centre, within its radius), never on it,
    // and neither pin nor caption sits under the HUD strips.
    for (const landmarkId of LANDMARK_IDS) {
      const pin = SF_TRANSIT_LANDMARK_PINS[landmarkId];
      // The bounds are generous rectangles (the Wharf one spans the whole waterfront), so judge
      // "not on top of it" by distance from the measured landmark centre.
      expect(
        Math.hypot(pin.x - pin.landmarkX, pin.y - pin.landmarkY),
        `${landmarkId} pin covers its landmark`,
      ).toBeGreaterThanOrEqual(60);
      expect(Math.hypot(pin.x - pin.landmarkX, pin.y - pin.landmarkY)).toBeLessThanOrEqual(
        pin.landmarkRadius + 60,
      );
      for (const y of [pin.y, pin.labelY]) {
        expect(y - 24).toBeGreaterThanOrEqual(SF_TRANSIT_MAP_SAFE_BAND.top);
        expect(y + 24).toBeLessThanOrEqual(SF_TRANSIT_MAP_VIEWBOX.height - SF_TRANSIT_MAP_SAFE_BAND.bottom);
      }
    }

    // Each visible pin can reach every other pin, both with and without the optional throwback.
    for (const includeThrowback of [false, true]) {
      const visible = includeThrowback ? [...LANDMARK_IDS] : [...PRESENT_DAY_LANDMARK_IDS];
      const allowed = new Set(visible);
      for (const start of visible) {
        const visited = new Set([start]);
        const queue = [start];
        while (queue.length) {
          const from = queue.shift()!;
          // Arrow presses skip hidden pins (the throwback one) by continuing past them.
          for (const direction of ["up", "down", "left", "right"] as const) {
            const next = nextUnlockedLandmark(from, direction, visible, includeThrowback);
            if (next && allowed.has(next) && !visited.has(next)) {
              visited.add(next);
              queue.push(next);
            }
          }
        }
        expect(visited, `D-pad graph from ${start}, throwback=${includeThrowback}`).toEqual(allowed);
      }
    }

    // Route endpoints coincide with their registered pins, not just arbitrary in-bounds paths.
    const coveredModes = new Set(SF_TRANSIT_ROUTE_SPLINES.map((route) => route.mode));
    for (const mode of ["powell_hyde_cable_car", "wayfarer_autonomous_ev", "coastal_trail", "midnight_harbor_launch"] as const) {
      expect(TRANSIT_MODES).toContain(mode);
      expect(coveredModes.has(mode)).toBe(true);
    }
    for (const route of SF_TRANSIT_ROUTE_SPLINES) {
      expect(TRANSIT_MODES).toContain(route.mode);
      const match = /^M\s+([\d.]+)\s+([\d.]+)\s+C\s+([\d.]+)\s+([\d.]+),\s*([\d.]+)\s+([\d.]+),\s*([\d.]+)\s+([\d.]+)$/.exec(route.svgPathD);
      expect(match, route.routeId).not.toBeNull();
      const values = match!.slice(1).map(Number);
      for (let i = 0; i < values.length; i += 2) {
        expect(values[i]).toBeGreaterThanOrEqual(0);
        expect(values[i]).toBeLessThanOrEqual(SF_TRANSIT_MAP_VIEWBOX.width);
        expect(values[i + 1]).toBeGreaterThanOrEqual(0);
        expect(values[i + 1]).toBeLessThanOrEqual(SF_TRANSIT_MAP_VIEWBOX.height);
      }
      expect(values.slice(0, 2)).toEqual([SF_TRANSIT_LANDMARK_PINS[route.fromLandmarkId].x, SF_TRANSIT_LANDMARK_PINS[route.fromLandmarkId].y]);
      expect(values.slice(-2)).toEqual([SF_TRANSIT_LANDMARK_PINS[route.toLandmarkId].x, SF_TRANSIT_LANDMARK_PINS[route.toLandmarkId].y]);
      expect(validateTokenizedText(route.label, charactersConfig)).toEqual([]);
    }

    // The fanlight arch registration and joined ordnance halves share their images' aspect ratios.
    expect(readWebpDimensions(resolvePublicAssetPath(HERO_DIEGETIC_PLATES.victorianStainedGlassFanlight.src)))
      .toEqual({ width: FANLIGHT_ARTWORK_REGISTRATION.width, height: FANLIGHT_ARTWORK_REGISTRATION.height });
    const { translateX, translateY, scaleX, scaleY } = FANLIGHT_ARTWORK_REGISTRATION;
    expect(translateX + 40 * scaleX).toBeCloseTo(290, 0);
    expect(translateX + 760 * scaleX).toBeCloseTo(1310, 0);
    expect(translateY + 40 * scaleY).toBeCloseTo(245, 0);
    expect(translateY + 400 * scaleY).toBeCloseTo(610, 0);
    for (const node of ORDNANCE_1864_FORT_NODES) {
      expect(node.x).toBeGreaterThanOrEqual(node.sheetHalf === "west" ? 0 : 500);
      expect(node.x).toBeLessThanOrEqual(node.sheetHalf === "west" ? 500 : 1000);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeLessThanOrEqual(700);
    }

    // 4. Verify Stained-Glass Fanlight Four-Color Theorem graph symmetry & conflict-free canonical solution
    const shardMap = new Map(FANLIGHT_SHARD_REGIONS.map((s) => [s.shardId, s]));
    for (const shard of FANLIGHT_SHARD_REGIONS) {
      for (const neighborId of shard.adjacentShardIds) {
        const neighbor = shardMap.get(neighborId);
        expect(neighbor, `Unknown neighbor "${neighborId}"`).toBeDefined();
        expect(neighbor!.adjacentShardIds).toContain(shard.shardId);
        expect(neighbor!.canonicalSolutionColor).not.toBe(shard.canonicalSolutionColor);
      }
    }

    expect(STEREOSCOPE_1907_HOTSPOTS).toHaveLength(3);
    expect(ORDNANCE_1864_FORT_NODES).toHaveLength(4);

    // 5. Render all plate overlay components cleanly to static HTML/SVG markup
    const mapHtml = renderToStaticMarkup(
      createElement(SfTransitMapOverlay, { charactersConfig, include1907ThrowbackPin: true }),
    );
    expect(mapHtml).toContain("min-height:44px");
    expect(mapHtml).toContain("min-width:44px");
    expect(mapHtml).toContain("nd-transit-route-animated");
    expect(mapHtml).toContain("prefers-reduced-motion");
    // The 1907 pin is not unlocked by default, so it is a quiet marker, not a button.
    expect((mapHtml.match(/<button/g) ?? [])).toHaveLength(7);
    expect(mapHtml).toContain(charactersConfig.hostClient.lastName);

    const stereoHtml = renderToStaticMarkup(
      createElement(StereoscopeCardPlate, { onSelectZone: () => undefined }),
    );
    expect(stereoHtml).toContain("cliff-house-1907-stereoscope.webp");

    const ordnanceHtml = renderToStaticMarkup(createElement(OrdnanceMapPlate));
    expect(ordnanceHtml).toContain("ordnance-map-1864-west-half.webp");
    expect(ordnanceHtml).toContain("ordnance-map-1864-east-half.webp");

    const glassHtml = renderToStaticMarkup(createElement(StainedGlassFanlightOverlay));
    expect(glassHtml).toContain("victorian-stained-glass-fanlight.webp");

    const oracleHtml = renderToStaticMarkup(
      createElement(GoldenGateOracleMarquee, { maintenanceBypassOpen: true }),
    );
    expect(oracleHtml).toContain("golden-gate-oracle-marquee.webp");
    expect(oracleHtml).toContain(">17<");
  });

  it("provides 3 era-reactive HUD themes ('2026', '1907', 'lidar_forensics') and all 7 Classic Mode SVG cursors", () => {
    expect(ERA_HUD_THEMES).toEqual(["2026", "1907", "lidar_forensics"]);

    // Auto-activation rules
    expect(resolveActiveEraTheme({ era: "2026", zoneId: "zone_1a_parlor" })).toBe("2026");
    expect(resolveActiveEraTheme({ era: "1907" })).toBe("1907");
    expect(resolveActiveEraTheme({ zoneId: "zone_5b1_1907_ocean_parlor" })).toBe("1907");
    expect(resolveActiveEraTheme({ zoneId: "zone_5b2_1907_camera_obscura" })).toBe("1907");
    expect(resolveActiveEraTheme({ zoneId: "zone_5b3_1907_edison_dynamo" })).toBe("1907");
    expect(
      resolveActiveEraTheme({
        era: "2026",
        zoneId: "zone_1c_guest_bedroom",
        forensicOverlayActive: true,
      }),
    ).toBe("lidar_forensics");
    expect(
      resolveActiveEraTheme({
        era: "1907",
        forensicOverlayActive: true,
        themeOverride: "2026",
      }),
    ).toBe("2026");

    for (const theme of ERA_HUD_THEMES) {
      const def = ERA_THEME_DEFINITIONS[theme];
      expect(validateTokenizedText(def.atmosphereNote, charactersConfig)).toEqual([]);
      expect(def.effects.minTouchTargetPx).toBe(44);

      const vars = buildEraCssVariables(theme);
      expect(vars["--hud-era-id"]).toBe(theme);
      expect(vars["--hud-hit-target-min"]).toBe("44px");

      const providerMarkup = renderToStaticMarkup(
        createElement(EraThemeProvider, { theme }, createElement("span", null, "HUD Ready")),
      );
      expect(providerMarkup).toContain(`data-era-theme="${theme}"`);
      expect(providerMarkup).toContain("HUD Ready");
    }

    // All 7 canonical Classic Mode SVG cursors
    expect(CLASSIC_CURSOR_IDS).toEqual([
      "magnifier",
      "step_forward",
      "turn_left",
      "turn_right",
      "talk_bubble",
      "use_key",
      "locked_rattle",
    ]);

    for (const cursorId of CLASSIC_CURSOR_IDS) {
      const def = CLASSIC_CURSORS[cursorId];
      expect(def.hotspotX).toBeGreaterThanOrEqual(0);
      expect(def.hotspotX).toBeLessThanOrEqual(def.viewBoxSize);
      expect(def.hotspotY).toBeGreaterThanOrEqual(0);
      expect(def.hotspotY).toBeLessThanOrEqual(def.viewBoxSize);

      const svg2026 = def.renderSvg("2026");
      const svg1907 = def.renderSvg("1907");
      const svgLidar = def.renderSvg("lidar_forensics");
      expect(svg2026.startsWith("<svg")).toBe(true);
      expect(svg2026.endsWith("</svg>")).toBe(true);
      expect(svg2026).not.toBe(svg1907);
      expect(svg2026).not.toBe(svgLidar);

      const uri = getClassicCursorDataUri(cursorId, "2026");
      expect(uri.startsWith("data:image/svg+xml;utf8,")).toBe(true);

      const cssVal = getClassicCursorCssValue(cursorId, "1907");
      expect(cssVal).toContain(` ${def.hotspotX} ${def.hotspotY}, ${def.fallbackCssCursor}`);
    }
  });

  it("transit map gives nothing away about locked landmarks and routes", () => {
    const unlocked = ["loc_1_victorian", "loc_2_presidio"] as const;
    const has = (id: string) => (unlocked as readonly string[]).includes(id);
    const html = renderToStaticMarkup(
      createElement(SfTransitMapOverlay, { charactersConfig, unlockedLandmarkIds: unlocked }),
    );
    const routeCount = (markup: string) => (markup.match(/stroke="#140d08"/g) ?? []).length;
    const expectedRoutes = SF_TRANSIT_ROUTE_SPLINES.filter(
      (r) => r.mode !== "stereoscope_1907_flashback" && has(r.fromLandmarkId) && has(r.toLandmarkId),
    ).length;
    expect(routeCount(html)).toBe(expectedRoutes);
    expect(html).not.toContain('opacity="0.32"');
    // A route with a locked end is never drawn, however many ends are open.
    const oneOpen = renderToStaticMarkup(
      createElement(SfTransitMapOverlay, { charactersConfig, unlockedLandmarkIds: ["loc_1_victorian"] }),
    );
    expect(routeCount(oneOpen)).toBe(0);
    expect(routeCount(renderToStaticMarkup(createElement(SfTransitMapOverlay, { charactersConfig, unlockedLandmarkIds: [] })))).toBe(0);

    // Locked pins expose no name: not as a button, label, title or subtitle.
    expect((html.match(/<button/g) ?? [])).toHaveLength(2);
    expect((html.match(/aria-label="Undiscovered"/g) ?? [])).toHaveLength(5);
    expect((html.match(/title="Undiscovered"/g) ?? [])).toHaveLength(5);
    for (const id of LANDMARK_IDS) {
      if (has(id) || id === "loc_5b_1907_cliff_house") continue;
      const pin = SF_TRANSIT_LANDMARK_PINS[id];
      expect(html).not.toContain(pin.label);
      expect(html).not.toContain(pin.subtitle);
    }
  });

  it("transit map D-pad navigation never lands on a locked pin", () => {
    const open = ["loc_1_victorian", "loc_3_wharf"] as const;
    for (const from of LANDMARK_IDS) {
      for (const dir of ["up", "down", "left", "right"] as const) {
        for (const throwback of [false, true]) {
          const next = nextUnlockedLandmark(from, dir, open, throwback);
          if (next) expect(open as readonly string[]).toContain(next);
        }
      }
    }
    expect(nextUnlockedLandmark("loc_1_victorian", "up", open, false)).toBeUndefined();
    expect(nextUnlockedLandmark("loc_1_victorian", "right", open, false)).toBe("loc_3_wharf");
    expect(nextUnlockedLandmark("loc_1_victorian", "right", [], false)).toBeUndefined();
  });
});
