# 10. Production Polish Remediation Plan

Version 1.0, 2026-11-14. Status: PROPOSED, awaiting owner decisions in section 4.
Scope: visuals, world size, and gameplay feel. Story, script, puzzle logic, and the story DAG are out of scope and must not change.

## 1. Evaluation summary

Method: browser playtest of the Act I parlor and Act II Pier 43 test cases, plus two read-only code audits (rendering and gameplay). `npm run verify` passes (721/721 tests, story graph completable on both difficulties). The problems are presentation and feel, not logic.

### 1.1 What is solid and should be kept

| Area | State |
| --- | --- |
| Story, dialogue, documents | 67 trees, 1,070 voice-ready lines, verified |
| Puzzle logic | 24/24 implemented, logic separated from views in `logic.ts` files, unit tested |
| Progression and saves | DAG-proven, no softlocks, autosave and manual slots |
| Input | Mouse/keyboard, touch, gamepad all wired |
| HUD, notebook, phone, title screen | Polished, era-themed |
| Capsule controller core | Real fixed-step capsule physics |

### 1.2 Visual findings

| # | Finding | Evidence |
| --- | --- | --- |
| V1 | All geometry is hand-typed primitives (boxes, cylinders, torus knots). No model files exist anywhere. | No `useGLTF`/`GLTFLoader`; workbench, door, table are single boxes in `src/scenes/loc1_victorian/zone_1a_parlor.tsx:594-615` |
| V2 | No textures. Every surface is a flat hex colour. | No `map`/`normalMap`/`roughnessMap` in `src/scenes/`; `public/` has only 2D art |
| V3 | No environment lighting, no lightmaps, no post-processing. | No `<Environment>`, no `EffectComposer`; `zone-graphics-budgets.json` declares `usesBakedLightmaps: true` but none exist |
| V4 | No sky, no horizon, no water shader. Outdoor zones are a slab that fades into fog. | Water is one flat-colour plane, `src/scenes/loc3_wharf/kit.tsx:557-559` |
| V5 | Characters are static unlit 2D billboards. 12 of 21 poses reuse another pose. | `src/scenes/CharacterStandees.tsx`, `docs/qa/step3-5-art-status.md` |
| V6 | 50 to 90 percent of every tier's triangle budget is unused, and the budget figures are typed by hand, not measured. | Zone GPU descriptors, e.g. `zone_1a_parlor.tsx:129-154` |

### 1.3 World size findings

| Location | Current walkable area | Note |
| --- | --- | --- |
| Victorian house (5 zones) | 16 to 75 m² each | Five separate boxes with hard cuts, stairs not walkable |
| Presidio (3) | 52 to 141 m² | |
| Wharf (5) | 164 to 399 m² | Pier 43 deck is 26 x 22 m with invisible edges |
| Fort Point (4) | 84 to 667 m² | |
| Cliff House (6) | 85 to 285 m² | Lands End terrace is 18 x 15 m |
| Palace (3) | 84 to 486 m² | |
| Alcatraz (3) | 154 to 401 m² | |

Zones are separate scene modules joined by "transition" hotspots, not doors. All floors, obstacles, camera nodes, and hotspot positions are hand-typed coordinates in 29 files, so enlarging in place means re-authoring each file.

### 1.4 Gameplay feel findings

| # | Finding | Fix difficulty |
| --- | --- | --- |
| G1 | No pointer lock. Mouse-look is click-and-drag. `requestPointerLock` is never called. | Easy |
| G2 | Walk 1.8 m/s, brisk 2.8 m/s, no head bob, no footstep cadence (`DualNavController.ts:113-114`). | Easy |
| G3 | Collision is axis-aligned boxes only; no stairs, slopes, or irregular rooms. | Hard (needs mesh collision) |
| G4 | Hotspots are invisible 3D points with DOM ring markers. No centre reticle, no object highlight. | Medium |
| G5 | All 24 puzzles are 2D web panels over a scrim, not in-world (`src/puzzles/PuzzleHost.tsx:83`). | Medium for framing, hard for true 3D |
| G6 | No item examine or rotate view; item combining is a no-op. | Medium |
| G7 | No voice (Step 4B not run), all audio is synthesized oscillators, zero audio files. | Medium, mostly generation cost |
| G8 | Location travel is a map menu; zone travel is a hard cut. | Medium, depends on G3 |

### 1.5 Root cause

The environments were written as code by language models. That approach produces correct layout and logic but cannot reach a commercial look, and no amount of further prompting in the same style will fix it. The remediation is a pipeline change: authored or sourced 3D assets, real materials, mesh collision, and a lighting and post stack. More primitives will not help.

## 2. Target

A first-person mystery adventure in the style of modern free-roam entries in the genre, with the existing Classic node mode retained as an option:

- Each landmark is one continuous walkable level (interior plus immediate exterior), entered through real doors. 28 boxed zones become roughly 8 levels.
- Size targets: house about 350 m² over three floors with walkable stairs plus a street frontage; outdoor districts 1,500 to 4,000 m² with a visible skyline, bay, and bridge beyond the playable edge.
- Textured PBR surfaces, image-based lighting, baked or high-quality ambient occlusion, bloom, colour grade, fog with depth.
- Pointer-lock mouse-look, centre reticle, highlighted interactables, examinable items, voiced dialogue.
- Original art, layouts, and characters throughout. The reference is the genre's navigation and feel, not any specific game's levels, art, or audio.

## 3. Phased plan

Each phase ends with `npm run verify`, `npm run verify:gpu`, `npm run build`, and a browser capture review. Each parallel slice uses its own git worktree and branch per `CLAUDE.md`.

### Phase 1. Feel and lighting quick wins (no coordinate changes, about 2 to 4 sessions)

| ID | Work | Files |
| --- | --- | --- |
| 1.1 | Pointer lock on canvas click, raw `movementX/Y` look, Esc releases, sensitivity setting | `src/engine/input/InputManager.ts`, `SettingsPanel.tsx` |
| 1.2 | Walk 3.2 m/s, run 5.0 m/s, head bob with reduce-motion toggle, footstep cadence by surface | `DualNavController.ts`, `src/audio/foley.ts` |
| 1.3 | Centre reticle in free-roam that changes over interactables; prompt anchored to it | `Hud.tsx`, `EngineRuntime.ts` |
| 1.4 | HDRI environment per location for image-based lighting; explicit tone mapping and exposure | `GameViewport.tsx`, each `kit.tsx` |
| 1.5 | Add `postprocessing`: ambient occlusion, bloom on emissives, vignette, per-era colour grade, tier-gated (off on Mobile) | `GameViewport.tsx`, `src/engine/graphics/` |
| 1.6 | Sky dome with fog-matched horizon, animated water shader, distant skyline and bridge silhouette cards for outdoor zones | Outdoor kits |
| 1.7 | Shared PBR material library (wood, plaster, brick, brass, concrete, rusted steel, wet planks) with tiling texture sets, applied to existing primitives | New `src/scenes/materials/`, all kits |

Outcome: the same rooms, but lit, textured, and controllable like a real first-person game. This is the cheapest visible improvement and de-risks the stack for Phase 2.

### Phase 2. Level pipeline foundation (about 3 to 5 sessions)

| ID | Work |
| --- | --- |
| 2.1 | glTF level loader: one `.glb` per level, meshopt or Draco geometry, KTX2 textures, lazy loading with a loading vignette |
| 2.2 | Mesh collision with `three-mesh-bvh` against a low-poly collision mesh in the same file; walkable stairs and slopes; keep the fixed-step capsule |
| 2.3 | Data-driven markers: hotspots, camera nodes, spawn points, lights, and door links read from named empties in the `.glb` instead of typed coordinates |
| 2.4 | Mesh-bound interaction: raycast from the reticle against tagged meshes, outline or emissive pulse on hover |
| 2.5 | Doors as in-level objects with open animation; level-to-level load only at landmark boundaries |
| 2.6 | Replace hand-typed GPU descriptors with measured triangle and draw-call counts from the loaded scene in `verify:gpu` |
| 2.7 | Contract update: extend `src/contracts/zones.ts` for level and marker schema; update `AGENTS.md` and `docs/05`, `docs/06` |

### Phase 3. Vertical slice and go/no-go gate (about 4 to 6 sessions)

Build Hawthorne House as one continuous level: parlor, turret library, guest bedroom, cellar workshop, hidden staircase, hallway, porch, and a short stretch of the street outside. Chapter 1 must play end to end in it.

Gate: owner plays the slice. If it does not look and feel like a shippable game, adjust the art source or style here before spending on seven more locations.

### Phase 4. Roll out remaining locations (parallel, about 2 to 4 sessions each)

| Level | Merges zones | Size target |
| --- | --- | --- |
| Presidio archive and battery | 2a to 2c | 1,200 m² |
| Fisherman's Wharf district | 3a to 3e | 3,000 m² |
| Fort Point | 4a to 4d | 2,500 m² |
| Lands End and Sutro ruins (2026) | 5a1 to 5a3 | 4,000 m² |
| Cliff House 1907 | 5b1 to 5b3 | 900 m² interior |
| Palace of Fine Arts | 6a to 6c | 3,500 m² |
| Alcatraz | 7a to 7c | 3,000 m² |

Up to four locations in parallel, one worktree each. Puzzle hotspots, clue pickups, and dialogue triggers keep their IDs so the story DAG is untouched.

### Phase 5. Interaction, puzzles, characters, audio (overlaps Phase 4)

| ID | Work |
| --- | --- |
| 5.1 | Item examine view: rotate, zoom, and flip items and documents from the inventory |
| 5.2 | Puzzle presentation tier A: every puzzle opens from a camera push-in to the in-world device, panel framed as that device with depth-of-field behind it |
| 5.3 | Puzzle presentation tier B: rebuild the 6 to 8 most physical puzzles (fuse box, sheave tensioner, dynamo balancer, sluice wheel, safe, powerhouse manifold) as true in-world 3D using existing `logic.ts` |
| 5.4 | Characters: lit standees with rim light, idle breathing and blink, the 12 missing distinct poses, storyboards P05 to P21 |
| 5.5 | Voice: run Step 4B generation for all 1,070 lines; add recorded ambience beds and foley samples alongside the synth |
| 5.6 | Optional later: rigged 3D characters for the five suspects |

### Phase 6. Hardening

Full manual browser playthrough on both difficulties and both navigation modes, tier performance captures (Mobile, Laptop, Ultra), physical DualSense and phone tests, then the deferred Step 4A save server.

## 4. Decisions needed from the owner

| # | Decision | Recommendation |
| --- | --- | --- |
| D1 | Where 3D art comes from | Blender-authored levels built from CC0 libraries (Poly Haven, ambientCG, Quaternius, Kenney) with agent-scripted Blender Python for blockouts, plus AI mesh generation for hero props. Purchased kits are the faster, paid alternative. |
| D2 | Merge zones into continuous levels, or only enlarge each zone | Merge. It is what makes the spaces feel large, and it removes most hard cuts. |
| D3 | Characters | Keep painted standees, improved (5.4), for this release. 3D characters are the single most expensive item and can follow. |
| D4 | Is the Mobile tier (75k triangles, no post) still a release requirement | Keep it, but allow it to look simpler. Do not let it cap Laptop and Ultra quality. |

## 5. Model and tool routing

Routing is by task type. Named tiers I can vouch for are the Claude ones. For Astra, Sol, Terra, Carbon, and Argon I have no reliable capability data, so they are slotted by role; swap in whichever is strongest in that role in your Codex and Antigravity setups.

| Task type | Primary | Why | Alternate |
| --- | --- | --- | --- |
| Pipeline architecture, collision and marker design, contract changes (2.1 to 2.3, 2.7) | Fable 5.2 | Highest-risk design work; mistakes multiply across 8 levels | Top Codex model as independent reviewer |
| Engine implementation (1.1 to 1.6, 2.4 to 2.6) | Opus 5.5 | Strong implementation at lower cost | Top Codex model |
| Level builds, one location per worktree (Phases 3, 4) | Opus 5.5 for the slice, then Sonnet 5.5 or Antigravity Native Swarm following the slice as template | Slice sets the pattern; rollout is pattern-following | Codex tasks |
| Mechanical sweeps: material library application, marker migration, descriptor updates (1.7, 2.6) | Sonnet 5.5 | Repetitive, well specified | Mid-tier Google or Codex model |
| Inventory and extraction: hotspot ID lists, asset manifests | Haiku 5.5 | Cheap, no reasoning needed | Smallest Google model |
| Image generation: textures, skyline cards, standee poses, storyboards (1.6, 5.4) | Antigravity with Google image generation | Already used for the existing art set, keeps style consistent | |
| Voice generation (5.5) | Google AI TTS via `scripts/generate-voices.ts` | Pipeline and `voiceMeta` already target it | |
| Adversarial review at each gate, visual capture review | Fable 5.2 | Reviewer should be stronger than the builder | A different vendor's top model for an unanchored second read |

Handoff rule: every slice gets a session brief (objective, context, inputs, definition of done, out of scope), works only in its worktree, and ends with a captures folder under `docs/qa/` and a passing `npm run verify`.

## 6. Risks

| Risk | Mitigation |
| --- | --- |
| Agent-built Blender levels still look amateur | Phase 3 gate before rollout; fall back to purchased kits |
| Re-authoring hotspots breaks progression | IDs are frozen; `verify:story-graph` runs on every branch; marker migration is checked by a script that diffs hotspot ID sets per zone |
| Download size and load time grow | KTX2, meshopt, per-level lazy loading, size budget per level in `verify:gpu` |
| Post-processing cost on laptops | Tier-gated effects, existing performance governor extended to drop effects before resolution |
| Classic node mode regresses | Camera nodes move to markers in the same file; Classic mode is part of every gate |
