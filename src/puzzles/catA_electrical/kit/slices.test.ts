import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import charactersJson from "../../../../config/characters.json";
import {
  CharactersConfigSchema,
  buildForbiddenLiteralRules,
  validateTokenizedText,
} from "../../../contracts/characters.js";
import { CANONICAL_PUZZLES, SLEUTH_MODES, type PuzzleId } from "../../../contracts/puzzles.js";
import { CAT_C_CITY1_LOADERS, CAT_C_CITY1_PUZZLE_IDS } from "../../catC_city1/index.js";
import { CAT_C_CITY1_LOGIC } from "../../catC_city1/logic-index.js";
import { CAT_A_ELECTRICAL_LOADERS, CAT_A_ELECTRICAL_PUZZLE_IDS } from "../index.js";
import { CAT_A_ELECTRICAL_LOGIC } from "../logic-index.js";
import { replay, type AnyPuzzleLogic } from "./machine.js";

/**
 * Slice-wide conventions for the 11 mini-games of slices 1 (Category A electrical) and 3
 * (Category C city 1). Per-puzzle rule tests live beside each `logic.ts`.
 */

const KIT_DIR = dirname(fileURLToPath(import.meta.url));
const SLICE_A = resolve(KIT_DIR, "..");
const SLICE_C = resolve(KIT_DIR, "../../catC_city1");
const ROOT = resolve(KIT_DIR, "../../../..");

const SLICES = [
  { dir: SLICE_A, ids: CAT_A_ELECTRICAL_PUZZLE_IDS as readonly PuzzleId[], loaders: CAT_A_ELECTRICAL_LOADERS, logic: CAT_A_ELECTRICAL_LOGIC },
  { dir: SLICE_C, ids: CAT_C_CITY1_PUZZLE_IDS as readonly PuzzleId[], loaders: CAT_C_CITY1_LOADERS, logic: CAT_C_CITY1_LOGIC },
] as const;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const ALL_PUZZLE_IDS: readonly PuzzleId[] = SLICES.flatMap((slice) => slice.ids);

describe("slices 1 + 3 — structure", () => {
  it("owns exactly Puzzles 01–06 and 14–18", () => {
    expect(ALL_PUZZLE_IDS.map((id) => CANONICAL_PUZZLES[id].puzzleNumber)).toEqual([1, 2, 3, 4, 5, 6, 14, 15, 16, 17, 18]);
  });

  it("gives every puzzle a folder with pure logic, a view, scoped styles and rule tests", () => {
    const missing: string[] = [];
    for (const slice of SLICES) {
      for (const id of slice.ids) {
        for (const file of ["logic.ts", "index.tsx", "styles.css", "logic.test.ts"]) {
          if (!existsSync(join(slice.dir, id, file))) missing.push(`${id}/${file}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("exposes a lazy loader and a logic module for every puzzle", () => {
    for (const slice of SLICES) {
      expect(Object.keys(slice.loaders).sort()).toEqual([...slice.ids].sort());
      expect(Object.keys(slice.logic).sort()).toEqual([...slice.ids].sort());
      for (const id of slice.ids) {
        expect((slice.logic as Record<string, AnyPuzzleLogic>)[id]?.puzzleId).toBe(id);
      }
    }
  });

  it("keeps logic modules free of the DOM, the clock and unseeded randomness", () => {
    const violations: string[] = [];
    for (const slice of SLICES) {
      for (const id of slice.ids) {
        // Code only: prose in comments may say "the sync window." without touching the DOM.
        const source = readFileSync(join(slice.dir, id, "logic.ts"), "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/^\s*\/\/.*$/gm, "");
        const banned: readonly [string, RegExp][] = [
          ["Date.now", /\bDate\.now\b/],
          ["Math.random", /\bMath\.random\b/],
          ["performance.now", /\bperformance\.now\b/],
          ["document", /\bdocument\.[A-Za-z]/],
          ["window", /\bwindow\.[A-Za-z]/],
          ["react", /from "react"/],
        ];
        for (const [name, pattern] of banned) {
          if (pattern.test(source)) violations.push(`${id}/logic.ts uses ${name}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});

describe("slices 1 + 3 — solvability on both difficulties", () => {
  for (const slice of SLICES) {
    for (const id of slice.ids) {
      for (const mode of SLEUTH_MODES) {
        it(`${id} is solvable on ${mode}`, () => {
          const logic = (slice.logic as Record<string, AnyPuzzleLogic>)[id];
          expect(logic, `no logic registered for ${id}`).toBeDefined();
          if (!logic) return;
          const start = logic.create(mode);
          expect(start.status).toBe("open");
          expect(start.mode).toBe(mode);
          const end = replay(logic, mode);
          expect(end.status).toBe("solved");
          // A solved mechanism is inert.
          const script = logic.solution!(mode);
          const last = script[script.length - 1];
          if (last !== undefined) expect(logic.reduce(end, last)).toBe(end);
        });
      }
    }
  }

  it("only the declared Second Chance hazard puzzles can fail", () => {
    for (const id of ALL_PUZZLE_IDS) {
      const hazardous = CANONICAL_PUZZLES[id].hasSecondChanceHazard;
      const slice = SLICES.find((candidate) => candidate.ids.includes(id));
      const source = readFileSync(join(slice!.dir, id, "logic.ts"), "utf8");
      const canFail = /status:\s*"failed"/.test(source);
      expect(canFail, `${id} hazard wiring`).toBe(hazardous);
    }
  });
});

describe("slices 1 + 3 — presentation conventions", () => {
  it("contains zero hardcoded character or brand names in any string literal or JSX text", () => {
    const config = CharactersConfigSchema.parse(charactersJson);
    const rules = buildForbiddenLiteralRules(config);
    const violations: string[] = [];
    const files = [...walk(SLICE_A), ...walk(SLICE_C)].filter(
      (file) => /\.(ts|tsx)$/.test(file) && !file.endsWith(".test.ts"),
    );
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const texts = [
        ...[...source.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n])*?)\1/g)].map((match) => ({ text: match[2] ?? "", at: match.index })),
        ...[...source.matchAll(/>([^<>{}\n]*[A-Za-z][^<>{}\n]*)</g)].map((match) => ({ text: match[1] ?? "", at: match.index })),
      ];
      for (const { text, at } of texts) {
        for (const issue of validateTokenizedText(text, config, rules)) {
          if (issue.kind !== "hardcoded_name") continue;
          violations.push(`${relative(ROOT, file)}:${source.slice(0, at).split("\n").length} "${issue.match}"`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("scopes every puzzle stylesheet under its own .pNN prefix", () => {
    const violations: string[] = [];
    for (const slice of SLICES) {
      for (const id of slice.ids) {
        const prefix = `.p${String(CANONICAL_PUZZLES[id].puzzleNumber).padStart(2, "0")}`;
        const css = readFileSync(join(slice.dir, id, "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
        // Top-level rule preludes: text before a `{` that is not inside an at-rule body keyword.
        for (const match of css.matchAll(/(^|\})\s*([^{}@]+)\{/g)) {
          for (const selector of (match[2] ?? "").split(",")) {
            const trimmed = selector.trim();
            if (trimmed === "" || /^(from|to|\d+(\.\d+)?%)$/.test(trimmed)) continue;
            if (!trimmed.startsWith(prefix)) violations.push(`${id}: "${trimmed}"`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("builds every view on the kit board with real, focusable controls and rotation input", () => {
    const violations: string[] = [];
    for (const slice of SLICES) {
      for (const id of slice.ids) {
        const view = readFileSync(join(slice.dir, id, "index.tsx"), "utf8");
        if (!view.includes("<PuzzleBoard")) violations.push(`${id}: no <PuzzleBoard>`);
        if (!view.includes("usePuzzleMachine(")) violations.push(`${id}: no usePuzzleMachine`);
        if (!view.includes("useAutoFocus(")) violations.push(`${id}: no useAutoFocus (D-Pad would start on Step Back)`);
        if (!/tk-ctl/.test(view) && !/<Knob/.test(view)) violations.push(`${id}: no tk-ctl controls`);
        if (!/export default function/.test(view)) violations.push(`${id}: no default export`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("keeps the kit's 44px minimum hit target and DualSense focus ring", () => {
    const kit = readFileSync(join(KIT_DIR, "kit.css"), "utf8");
    expect(kit).toMatch(/\.tk-ctl\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/);
    expect(kit).toContain('.tk-root[data-modality="ps5_dualsense"] .tk-ctl:focus');
    for (const id of ALL_PUZZLE_IDS) {
      expect(CANONICAL_PUZZLES[id].triInputSpec.minTouchTargetPx).toBeGreaterThanOrEqual(44);
    }
  });
});
