import react from "@vitejs/plugin-react";
import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { configDefaults, defineConfig } from "vitest/config";

/** Files under public/ that only tests and the dev server use; dropped from the built output. */
export const DEV_ONLY_PUBLIC_FILES = ["assets/levels/level_0_fixture.glb"];

function omitDevOnlyPublicFiles(): Plugin {
  let outDir = "dist";
  return {
    name: "omit-dev-only-public-files",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      await Promise.all(DEV_ONLY_PUBLIC_FILES.map((file) => rm(resolve(outDir, file), { force: true })));
    },
  };
}

export default defineConfig({
  plugins: [react(), omitDevOnlyPublicFiles()],
  server: {
    // Agent worktrees under .claude/ are full checkouts; without this the dev server watches every one of
    // them and reloads the page whenever an agent edits, builds or removes a worktree.
    watch: { ignored: ["**/.claude/**", "**/dist/**", "**/tmp/**"] },
  },
  test: {
    // Agent worktrees under .claude/ are full checkouts of other branches; their tests are not this branch's.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "three-core", test: /[/\\]three[/\\]build[/\\]three\.core\.js$/ },
            { name: "three-webgl", test: /[/\\]three[/\\]build[/\\]three\.module\.js$/ },
            // Step 3A mounts the whole game, so keep the big static corpora in their own
            // cacheable chunks instead of one multi-megabyte entry bundle.
            { name: "react-vendor", test: /[/\\]node_modules[/\\](react|react-dom|scheduler|@react-three|zustand|zod)[/\\]/ },
            // 1,070 voiced lines: one chunk per act keeps each under the 500 kB advisory.
            ...["act1", "act2", "act3", "act4", "act5", "phone_hints", "documents"].map((part) => ({
              name: `story-${part.replace("_hints", "")}`,
              test: new RegExp(`[/\\\\]src[/\\\\]data[/\\\\]scripts[/\\\\]${part}[/\\\\]`),
              priority: 2,
            })),
            { name: "game-data", test: /[/\\]src[/\\](contracts|data)[/\\]/, priority: 1 },
            { name: "zone-scenes", test: /[/\\]src[/\\]scenes[/\\]/ },
          ],
        },
      },
    },
  },
});
