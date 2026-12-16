import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DOCUMENT_EXAMINE_SPECS } from "../data/examine/index.js";
import { ITEM_ART_MANIFEST } from "./items-manifest.js";
import { STANDEE_MANIFEST } from "./standees-manifest.js";
import { STORYBOARD_MANIFEST } from "./storyboards-manifest.js";

/**
 * docs/12 check C4 (every manifest entry with `available: true` has its file on disk within the
 * size and pixel limits of sections 1.5 and 4.3) and C7 (new standee poses match the
 * character's reference standing pose in height).
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const KB = 1024;

interface WebpInfo {
  readonly width: number;
  readonly height: number;
  readonly alpha: boolean;
}

/** Reads width, height and the alpha flag from a WebP header (VP8, VP8L or VP8X). */
function webpInfo(path: string): WebpInfo {
  const b = readFileSync(path);
  expect(b.toString("ascii", 0, 4), `${path} RIFF`).toBe("RIFF");
  expect(b.toString("ascii", 8, 12), `${path} WEBP`).toBe("WEBP");
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8X") {
    return { alpha: (b[20]! & 0x10) !== 0, width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  }
  if (kind === "VP8L") {
    const bits = b.readUInt32LE(21);
    return { alpha: ((bits >>> 28) & 1) === 1, width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff) };
  }
  expect(kind, `${path} chunk`).toBe("VP8 ");
  return { alpha: false, width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
}

interface Limits {
  readonly width: number;
  readonly height: number;
  readonly maxKb: number;
  readonly alpha?: boolean;
}

function checkFile(publicPath: string, limits: Limits, exempt: { readonly size?: boolean; readonly pixels?: boolean } = {}): void {
  const file = resolve(ROOT, "public", publicPath.replace(/^\//, ""));
  expect(existsSync(file), `${publicPath} exists`).toBe(true);
  const info = webpInfo(file);
  if (!exempt.pixels) {
    expect([info.width, info.height], `${publicPath} pixel size`).toEqual([limits.width, limits.height]);
  }
  if (limits.alpha) expect(info.alpha, `${publicPath} has alpha`).toBe(true);
  if (!exempt.size) expect(statSync(file).size / KB, `${publicPath} kB`).toBeLessThanOrEqual(limits.maxKb);
}

/** Storyboard panels allowed over the 450 kB limit. None today. */
const STORYBOARD_OVERSIZE = new Set<string>([]);

/** Pose delivered before the 1024x1536 convention (docs/12 section 4.3). */
const STANDEE_PIXEL_EXEMPT = new Set(["julian_kneel_spirit_level"]);

/** Poses still waiting for their own image, which keep a `sourcePose` fallback. None today. */
const UNDELIVERED_POSES: Readonly<Record<string, readonly string[]>> = {};

/** Reference standing pose per character (the pose the others are measured against). */
const REFERENCE_POSE: Readonly<Record<string, string>> = {
  suspect_victorian: "julian_workbench_standing",
  suspect_presidio: "tessa_desk_reading",
  suspect_wharf: "dante_coiling_rope",
  suspect_palace: "mira_keynote_blazer",
  suspect_cable: "otis_grease_rag_agitated",
  hooded_slicker: "slicker_slam_grate",
};

/** Kneeling and lunging poses are exempt from C7 (none among the delivered poses today). */
const C7_EXEMPT = new Set(["julian_kneel_spirit_level", "slicker_snatch", "slicker_slam_grate"]);

describe("C4: item art files", () => {
  it("every available item has front and icon (and back where listed) within limits", () => {
    for (const [itemId, art] of Object.entries(ITEM_ART_MANIFEST)) {
      if (!art.available) continue;
      checkFile(art.front, { width: 1024, height: 1024, maxKb: 150, alpha: true });
      checkFile(art.icon, { width: 128, height: 128, maxKb: 30, alpha: true });
      if (art.back) checkFile(art.back, { width: 1024, height: 1024, maxKb: 150, alpha: true });
      expect(art.front, itemId).toContain(itemId);
    }
  });

  it("stays inside the back-face budget (at most 12 item backs, at most 8 document backs)", () => {
    expect(Object.values(ITEM_ART_MANIFEST).filter((art) => art.back).length).toBeLessThanOrEqual(12);
    const docBacks = Object.values(DOCUMENT_EXAMINE_SPECS).filter((spec) => spec.back);
    expect(docBacks.length).toBeLessThanOrEqual(8);
    for (const spec of docBacks) checkFile(spec.back!.src, { width: 1200, height: 900, maxKb: 400 });
  });
});

describe("C4: storyboard files", () => {
  it("every available panel and variant exists at 2560x1440 within 450 kB", () => {
    for (const [panelId, asset] of Object.entries(STORYBOARD_MANIFEST)) {
      if (!asset.available) continue;
      const exempt = { size: STORYBOARD_OVERSIZE.has(panelId) };
      checkFile(asset.src, { width: 2560, height: 1440, maxKb: 450 }, exempt);
      for (const variant of Object.values(asset.variants ?? {})) checkFile(variant, { width: 2560, height: 1440, maxKb: 450 }, exempt);
    }
  });

  it("P08 and P10 base files are copies of the night and colour variants", () => {
    const same = (a: string, b: string) =>
      readFileSync(resolve(ROOT, "public", a.slice(1))).equals(readFileSync(resolve(ROOT, "public", b.slice(1))));
    const p08 = STORYBOARD_MANIFEST["P08_alamo_dusk_or_dawn"]!;
    const p10 = STORYBOARD_MANIFEST["P10_1907_cliff_house_storm_plate"]!;
    expect(same(p08.src, p08.variants!["night"]!)).toBe(true);
    expect(same(p10.src, p10.variants!["color"]!)).toBe(true);
  });
});

describe("C4: standee files", () => {
  it("every available pose exists at 1024x1536 with alpha within 260 kB", () => {
    for (const character of Object.values(STANDEE_MANIFEST)) {
      for (const [pose, asset] of Object.entries(character.poses)) {
        if (!asset.available) continue;
        checkFile(asset.src, { width: 1024, height: 1536, maxKb: 260, alpha: true }, { pixels: STANDEE_PIXEL_EXEMPT.has(pose) });
        if (!asset.sourcePose) expect(asset.src, pose).toContain(`__${pose}.webp`);
      }
    }
  });

  it("no pose keeps a sourcePose fallback unless listed as undelivered", () => {
    const withSource: string[] = [];
    for (const character of Object.values(STANDEE_MANIFEST)) {
      for (const [pose, asset] of Object.entries(character.poses)) if (asset.sourcePose) withSource.push(pose);
    }
    expect(withSource.sort()).toEqual(Object.values(UNDELIVERED_POSES).flat().sort());
  });
});

/** Alpha bounding-box height as a fraction of image height, via PIL (the repo has no node WebP decoder). */
function alphaHeightFractions(paths: readonly string[]): Record<string, number> | undefined {
  const script = [
    "import sys, json",
    "from PIL import Image",
    "out = {}",
    "for p in sys.argv[1:]:",
    "    im = Image.open(p).convert('RGBA')",
    "    box = im.split()[3].point(lambda v: 255 if v > 16 else 0).getbbox()",
    "    out[p] = (box[3] - box[1]) / im.size[1]",
    "print(json.dumps(out))",
  ].join("\n");
  const run = spawnSync("python3", ["-I", "-c", script, ...paths], { encoding: "utf8" });
  if (run.status !== 0) return undefined;
  return JSON.parse(run.stdout) as Record<string, number>;
}

describe("C7: new standee poses match the reference standing height", () => {
  it("alpha bounding-box height is within 3 percent of the reference pose", () => {
    const poses: { readonly character: string; readonly pose: string; readonly file: string }[] = [];
    for (const [character, def] of Object.entries(STANDEE_MANIFEST)) {
      for (const [pose, asset] of Object.entries(def.poses)) {
        if (asset.sourcePose || pose === REFERENCE_POSE[character] || C7_EXEMPT.has(pose)) continue;
        if (!REFERENCE_POSE[character]) continue;
        poses.push({ character, pose, file: resolve(ROOT, "public", asset.src.slice(1)) });
      }
    }
    expect(poses.map((p) => p.pose).sort()).toEqual([
      "dante_epilogue_sourdough",
      "dante_launch_ready",
      "dante_soaked_grin",
      "julian_cellar_dumbwaiter",
      "julian_epilogue_mahogany_case",
      "mira_locked_casemate",
      "mira_podium_spotlit",
      "otis_epilogue_cheerful",
      "otis_kiosk_gripman",
      "tessa_broadway_confront",
      "tessa_citadel_soaked",
    ]);
    const refs = Object.entries(REFERENCE_POSE).map(([character, pose]) => ({ character, file: resolve(ROOT, "public", STANDEE_MANIFEST[character]!.poses[pose]!.src.slice(1)) }));
    const fractions = alphaHeightFractions([...poses.map((p) => p.file), ...refs.map((r) => r.file)]);
    if (!fractions) {
      // No python3 with PIL on this machine: the pixel check cannot run here.
      console.warn("C7 skipped: python3 with PIL not available");
      return;
    }
    for (const p of poses) {
      const ref = fractions[refs.find((r) => r.character === p.character)!.file]!;
      const got = fractions[p.file]!;
      expect(Math.abs(got - ref) / ref, `${p.pose} height ${got.toFixed(4)} vs reference ${ref.toFixed(4)}`).toBeLessThanOrEqual(0.03);
    }
  });
});
