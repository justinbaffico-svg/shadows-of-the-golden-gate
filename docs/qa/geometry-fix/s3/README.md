# S3 outdoor kit: proof stills

Proof for `tools/blender/sotgg_outdoor.py`, spec `docs/11-geometry-and-look-spec.md` sections A2 (rock), A3 (trees and foliage) and A4 (facades). Function signatures are in the module docstring of `sotgg_outdoor.py`.

No level glb or markers file is committed. The proof scene is a scratch script that exports under the id `level_3_wharf` into a scratch folder, so the dev level entry can show it with that level's sky, day look and night look.

## Files

| File | What it is |
| --- | --- |
| `s3_proof_scene.py` | Scratch level: a cliff with rubble, skirt cards, boulders and a wet sea rock; seven trees (plane, cypress, eucalyptus, pine), far impostors, two hedges, three shrubs, a lawn with a desire line and grass tufts; a brick shop block (three display bays, door recess, awning, two upper floors), a lapped-timber shed and a far-LOD stucco block |
| `s3_capture.mjs` | Shoots the stills through the dev entry on port 5192. Eye height 1.62 m |
| `s3_costs.py` | Prints the triangle and material cost of every kit piece per tier |
| `rock-*`, `trees-*`, `hedge-lawn-*`, `facade-*` | Stills, 1280 x 800. Suffix `-day` and `-night` are Laptop tier; `-day-mobile` is Mobile tier |

## Stills

| Subject | Near | Mid | Far |
| --- | --- | --- | --- |
| Rock face | `rock-near-*` (3 m from a hero boulder) | `rock-mid-*` (18 m) | `rock-far-*` (35 m) |
| Wet band at a tide line | `rock-wet-day` | | |
| Trees | `trees-near-*` (6 m) | `trees-mid-*` (18 m) | `trees-far-*` (38 m) |
| Hedge, shrubs, lawn, tufts | `hedge-lawn-*` | | |
| Shop facade | `facade-near-*` (4.8 m) | `facade-mid-*` (12 m) | `facade-far-*` (32 m) |
| Parallax pair | `facade-near-day` and `facade-near-b-day` (eye moved 1 m sideways) | | |

## How the stills were made

```bash
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" --background --factory-startup --python-exit-code 1 --python docs/qa/geometry-fix/s3/s3_proof_scene.py -- /tmp/s3proof
cp /tmp/s3proof/public/assets/levels/level_3_wharf.glb public/assets/levels/
cp /tmp/s3proof/src/levels/data/level_3_wharf.markers.json src/levels/data/
npm run dev -- --host 127.0.0.1 --port 5192 --strictPort     # other terminal
node docs/qa/geometry-fix/s3/s3_capture.mjs
git checkout public/assets/levels/level_3_wharf.glb src/levels/data/level_3_wharf.markers.json
```

The stills were shot with three local changes that are NOT committed. Each stands in for a one-line change in a file another slice owns, so the stills show the kit as it will look once those land:

1. COLOR_0 in the glb. The proof scene wraps the exporter call (bottom of `s3_proof_scene.py`); `sotgg_kit.py` is not edited. Pass `--no-vertex-colour` to build with today's exporter.
2. Vertex colours switched on in `src/levels/materials.ts`, inside `applyLevelMaterials`, replacing `return resolveLevelMaterial(spec, tier)!;`:

   ```ts
   const resolved = resolveLevelMaterial(spec, tier)!;
   if (spec.kind !== "pbr" || !mesh.geometry.hasAttribute("color")) return resolved;
   let tinted = vertexColourClones.get(resolved);
   if (!tinted) {
     tinted = resolved.clone();
     tinted.onBeforeCompile = resolved.onBeforeCompile;
     tinted.customProgramCacheKey = resolved.customProgramCacheKey;
     tinted.userData = { ...resolved.userData };
     tinted.vertexColors = true;
     vertexColourClones.set(resolved, tinted);
   }
   return tinted;
   ```

   with `const vertexColourClones = new Map<THREE.Material, THREE.Material>();` at module level.
3. Back-face normal flip undone for cutout materials in `src/scenes/shared/materials.tsx`, `CUTOUT_NORMAL`:

   ```glsl
   #include <normal_fragment_maps>
   #ifdef DOUBLE_SIDED
   normal *= faceDirection;
   #endif
   ```

   The proof scene sets `O.GROUND_CARD_BEND = True` to go with it (pass `--no-ground-bend` for today's engine).

Without 1 and 2 the geometry is the same and rock, lawn and leaf cards lose their painted tones (flat tint, as today). Without 3 grass tufts and skirt cards read dark at night.

`python3 tools/blender/check_level.py level_3_wharf` on the installed proof scene reports no coplanar pair from any kit piece. It does report the four parked stand-in zones as unreachable, which is a property of the proof scene, not of the kit.

## Cost of each piece

From `s3_costs.py`. Mobile nodes are drawn on every tier, so the Laptop column includes the Mobile column. Ultra equals Laptop for every piece. "mats" is the number of distinct (tier, material) pairs the piece uses; in a level each pair is one draw call per chunk however many pieces share it.

| piece | Mobile tris | Mobile mats | Laptop tris | Laptop mats |
| --- | --- | --- | --- | --- |
| boulder 2.4 m | 80 | 1 | 80 | 1 |
| boulder 2.4 m, hero | 80 | 1 | 400 | 2 |
| crag_block, shell subdiv 3 | 20 | 1 | 340 | 2 |
| crag_block, shell subdiv 2 | 20 | 1 | 100 | 2 |
| crag_wall 36 m x 9.5 m, hero shells | 540 | 1 | 9500 | 2 |
| vertical_sheet 38 m x 11 m, cell 1.6 | 276 | 1 | 276 | 1 |
| hex_column | 28 | 1 | 28 | 1 |
| rubble, 40 m of cliff foot | 280 | 1 | 1100 | 2 |
| rock_skirt, 40 m | 0 | 0 | 416 | 1 |
| lawn 40 x 30 m, cell 2 | 0 | 0 | 600 | 1 |
| tree plane 7.5 m | 208 | 2 | 948 | 4 |
| tree cypress 9 m | 206 | 2 | 930 | 4 |
| tree eucalyptus 14 m | 202 | 2 | 922 | 4 |
| tree pine 9 m | 196 | 2 | 784 | 4 |
| tree plane, cards=False | 152 | 2 | 424 | 3 |
| tree_far | 24 | 2 | 24 | 2 |
| shrub | 26 | 2 | 122 | 3 |
| hedge 10 m | 178 | 1 | 468 | 2 |
| grass_tufts, 120 | 0 | 0 | 480 | 1 |
| shopfront 3 bays 8.4 m, door, awning, full depth | 132 | 8 | 398 | 11 |
| shopfront 3 bays, old call (0.35 m proud, shallow) | 132 | 8 | 214 | 11 |
| shopfront 3 bays, far | 104 | 6 | 104 | 6 |
| window_module (upper window) | 20 | 4 | 48 | 7 |
| window_module, far | 12 | 3 | 12 | 3 |
| facade 12 m, shop + 2 upper floors of 5 windows | 404 | 9 | 1078 | 12 |
| facade 12 m, same, far | 296 | 7 | 296 | 7 |
| facade 12 m siding, windows ground + 1 upper | 276 | 4 | 586 | 7 |
