import { resolve } from "node:path";
import { build } from "vite";
import { expect, it } from "vitest";

it("removes the authored solution property and move helpers from both production puzzle registries", async () => {
  // Inspect unminified release code so renaming by the minifier cannot mask a leak.
  const bundles = await build({
    configFile: false,
    publicDir: false,
    logLevel: "silent",
    define: { "import.meta.env.DEV": "false" },
    build: {
      write: false, minify: false,
      lib: { formats: ["es"], entry: {
        electrical: resolve("src/puzzles/catA_electrical/logic-index.ts"),
        city: resolve("src/puzzles/catC_city1/logic-index.ts"),
      } },
      rolldownOptions: { external: ["react"] },
    },
  });
  const code = [bundles].flat().flatMap(bundle => "output" in bundle
    ? bundle.output.flatMap(chunk => chunk.type === "chunk" ? chunk.code : []) : []).join("\n");
  for (const n of [1, 2, 3, 4, 5, 6, 14, 15, 16, 17, 18]) {
    expect(code).toContain(`puzzle_${String(n).padStart(2, "0")}_`);
  }
  expect(code).not.toMatch(/\bsolution\s*[:,(}]|\b(?:trimTo|valveTurns)\s*\(/);
});
