# Phase 5 slice C1: lit, breathing standees

Brief C1 in `docs/12-phase5-interaction-design.md` section 5.3, built under owner decision D5: no blink. There is no `eyes` manifest field, no blink schedule, no blink shader code; check C2 and the blink clause of check C6 are skipped. `src/art/standees-manifest.ts` is unchanged.

## What was built

| File | Role |
| --- | --- |
| `src/scenes/standee-lighting.ts` | Pure math: resolved atmosphere, marker lamps and figure position to uniform values; key direction in the billboard's frame; breathing phase, amount and offset. |
| `src/scenes/standee-material.ts` | The 1 x 8 strip geometry (16 triangles) and the `ShaderMaterial` (fog on, tone mapped, alpha test 0.12, no lights), plus `createStandeeMesh`, the one mesh a figure mounts. |
| `src/scenes/CharacterStandees.tsx` | Mounts that mesh per figure, computes lighting per figure with `useMemo` when staging, zone or time of day changes, and updates the key direction and breath clock per frame. Staging, caps, talk anchors and the contact decal are unchanged. |
| `src/scenes/standee-lighting.test.ts` | Checks C1 and C3 (vitest). |
| `scripts/qa-standees.mjs` | Stills and checks C5 and C6 on the game path. |

Shader, per pixel: `texture * (uAmbient + uKeyColor * wrap) * ground + rim * uKeyColor * 0.55`, where `wrap = max(0, (dot(n, keyLocal) + 0.5) / 1.5)` against a softly rounded stand-in normal, `ground` runs 0.78 at the feet to 1.0 at 25 percent of the height, and `rim = clamp(alpha_here - alpha_at(uv + keyDir2D * 6 texels), 0, 1)` (4 texels on Mobile). Two texture samples per pixel. Breathing: strip rows rise by `0.006 * height * sin(2 pi t / 4.2 + phase)` and widen by 0.4 percent, weighted `smoothstep(0.3, 0.45, v) * (1 - smoothstep(0.8, 1.0, v))` so the band 45 to 80 percent moves fully and the feet (below 30 percent) never move. `phase` is an FNV-1a hash of `characterId`. Amount 0 when `settings.reduceMotion`.

## Names in the code versus docs/12

| docs/12 says | The code has | Used |
| --- | --- | --- |
| "resolved `LevelAtmosphere`" with ambient, hemisphere, key, lampGlow | `ResolvedAtmosphere` from `resolveAtmosphere(atmosphere, zoneId, night)` in `src/levels/atmosphere.ts`: `ambient {color, intensity}`, `hemisphere {sky, ground, intensity}`, `key {color, intensity, direction}` (direction is the way the light travels), `lampGlow`, plus `environmentIntensity` and `fog`. `LevelAtmosphere` is the unresolved per-level type. | `ResolvedAtmosphere`. |
| where the scene reads it | `LevelScene.tsx` (`LevelAtmosphereLayer` resolves it for the level session's zone and `timeOfDay !== "day"`, `BlendedLook` applies it). The standees sit outside the level scene, so they resolve it themselves through `levelForZone(zoneId)` from `src/levels/registry.ts`, with the same night rule. | Same call, read only. |
| "the level markers' lights" | `LevelDefinition.markers.lights: LevelLight[]` (`id`, `kind` point or spot, `position`, `color`, `intensity`, `distance`, `zoneIds`, `minTier`, `nightOnly`, `pool`). | Filtered to the figure's zone; every tier counts (a lamp the tier cannot light still paints its pool and bake). |
| `settings.reduceMotion` | `SettingsValues.reduceMotion`, read with `useSettings((s) => s.reduceMotion)` from `src/state/settings.ts`. | As is. |
| `uKeyDir2D` "projected into the billboard's plane" | The billboard turns every frame (`rotation.y` toward the camera), so the projection is per frame, not only when staging changes. | `keyInQuadSpace` per frame; the colours stay `useMemo`. |

## Choices the document left open

- Lamp choice: the nearest lamp of the figure's zone within 6 m of the chest (60 percent of the figure's height) when `lampGlow > 0.5`, measured in 3D. Its strength uses the renderer's point-light falloff (decay 2, the marker `distance` as cutoff) times `lampGlow`. Other lamps in range add flat fill at half strength, since the level's own surfaces round the figure also get their bake.
- Ambient: ambient plus the hemisphere's sky and ground averaged (a vertical surface) plus `environmentIntensity * 0.55` for image-based light the shader does not model, times `1/pi * 1.5`. The 1.5 is the one tuned constant (`STANDEE_EXPOSURE`), set from the three stills below.
- A zone that no level hosts gets flat white light and no key; no staged figure is in such a zone today.

## Stills and measurements (Laptop tier, 1280 x 800)

Same camera pose before and after (feet and look in `scripts/qa-standees.mjs`). "Before" is current `main` (`a4f4b36`), "after" is this branch. Contact sheet: `sheet-before-after.jpg`; full stills: `<shot>-before.png`, `<shot>-after.png`; numbers: `results.json`.

| Shot | Luma ratio figure / 2 m ring, before | After | Rim edge / interior, after | Breathing, chest / feet change (levels), after |
| --- | --- | --- | --- | --- |
| `day-parlor` (zone_1a, day, Julian kneeling) | 0.82 | 0.74 | 1.90 | 32.2 / 0.00 |
| `night-palace` (zone_6a, night, the founder at the podium) | **1.34 (fails C5)** | **1.01 (passes C5)** | 1.21 (passes C6) | 21.2 / 0.01 (passes C6) |
| `enclosed-cellar` (zone_1d, Julian at the dumbwaiter) | 1.06 | 0.75 | 1.53 | 22.0 / 0.00 |

C5 is defined on the night Palace still only. The day parlor and the cellar sit a little under the scene round them: the figures' dark clothing against pale wallpaper and lamp-baked brick (the parlor figure was already darker than its ring when it was unlit). The ring is the billboard rectangle grown 2 m to each side and above and 0.5 m below the feet, minus the figure, measured on the frame with the figure hidden.

How to re-run: start `npx vite --port 5263 --strictPort`, then `node scripts/qa-standees.mjs --label after` (or `--label before` on another checkout, `--only night-palace` for one shot, `--sheet` to re-tile only).

## For the integrator

- `src/engine/runtime/EngineRuntime.ts` (around line 270, the governor's triangle prediction) still adds `STANDEE_CAPS[tier] * 4` triangles. With the strip it should be `STANDEE_CAPS[tier] * (STANDEE_TRIANGLES_PER_FIGURE + 2)` (export in `src/scenes/standee-material.ts`). Not changed here because another slice owns `src/engine/**`; the difference is 84 triangles at the Ultra cap.
- `scripts/verify-gpu-budgets.ts` was changed (one line plus the import) to count 16 + 2 triangles per figure; `npm run verify:gpu` passes for all 29 zones.
