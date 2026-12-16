# Tier B: in-world 3D puzzle mechanisms

The shared host for docs/12 section 3. A tier B puzzle is a second view of the same rules: a
3D model mounted at the device in the main scene, posed from the puzzle state, with the DOM
panel kept as the fallback. The contract is `types.ts`. No `logic.ts` or `model.ts` changes.

## When the world view shows

`resolvePuzzleView` (`view-mode.ts`), decided once when a session opens:

| Setting `puzzleView` | Laptop, Ultra | Mobile |
| --- | --- | --- |
| `auto` (default) | world | panel |
| `world` | world | world (no depth of field; a CSS edge vignette instead) |
| `panel` | panel | panel |

The DOM panel is also used when the 3D viewport is not running (tests, no WebGL), when the
puzzle has no registry entry, or when the model fails to load (the host switches to the panel
for that session). While the world view is up the scene keeps rendering (no hold, no CSS
blur); depth of field is on only in the `open` phase on Laptop and Ultra.

## Your files (builders B1 and B2)

| File | What |
| --- | --- |
| `src/puzzles/<category>/<puzzle>/world/manifest.ts` | `export const manifest: WorldViewManifest` (pure data, imported by the verify script) |
| `src/puzzles/<category>/<puzzle>/world/index.tsx` | `export default function View(props: WorldPuzzleViewProps)`, plus the pure mappings below as named exports |
| `src/puzzles/<category>/<puzzle>/world/world.test.ts(x)` | checks B1 (and your own) with no WebGL |
| `tools/blender/puzzles/<puzzleId>.py` | builds the model deterministically |
| `public/assets/puzzles/<puzzleId>.glb` | the model; `manifest.modelUrl = "/assets/puzzles/<puzzleId>.glb"` |
| `src/puzzles/world/registry.ts` | **one line** added to `WORLD_VIEWS` (only shared file you touch) |

Register:

```ts
puzzle_01_victorian_fuse_box: {
  manifest: fuseBoxManifest,
  load: () => import("../catA_electrical/puzzle_01_victorian_fuse_box/world/index.js"),
},
```

The template is `__fixtures__/` (manifest, view, logic, model builder and test).

## Model rules

- glTF axes: device face points **+Z** (Blender: faces **-Y**, seen in the Front view), +Y up,
  origin at the **centre of the back plate**. Units metres.
- Moving parts: one node per control, `PART_<controlId>`, pivot at the node origin (a blade
  hinges about its origin, a dial spins about its local Z).
- Pick volumes: one box mesh per control, `HIT_<controlId>`, any material (the host hides it).
  Size it generously: it is what the 44 px touch rule (B4) measures.
- Non-control moving parts (needles, pins, the instanced fuse): `PART_<name>`, listed in
  `manifest.displayParts`.
- Every control id has both nodes and every `PART_`/`HIT_` node is declared (check B2). No
  lights in the file. Triangles and draw calls of visible meshes within `manifest.budget`
  and under 40k (B3). Run `npx tsx scripts/verify-puzzle-models.ts`.
- Control ids are lower snake case and stable: they are the focus order, the strip list and
  the node names.

## The view

```tsx
export default function FuseBoxView(props: WorldPuzzleViewProps) {
  const { state, dispatch, caption } = usePuzzleMachine(fuseBoxLogic, props); // kit hook, unchanged
  const model = useWorldModel();                   // root, parts, hits
  const feedback = useWorldFeedback(props);         // sound + rumble
  useWorldInput((input) => toActions(state, input).forEach(dispatch));
  useWorldStatus({ controls: describe(state), caption: caption.text });
  usePartPoses(model, poses(state));                // poses relative to each part's rest
  return null;                                      // or extra objects: <SparkSprite/>, <FocusRing/> is drawn by the host
}
```

- **PuzzleLogic puzzle (01):** `usePuzzleMachine(logic, props)` from `catA_electrical/kit`.
  It already plays each `Fx` cue and rumble, handles Reset and the sleuth-mode switch, and
  calls `onSolved` / `onFailed` once.
- **model.ts puzzle (21):** `useModelMachine(props, { create: initialSafe, solved: (s) =>
  s.stage === 3 })` from `world/hooks`. `update((s) => rotateSafe(s, d))`,
  `update(seatSafe)`. Same reset and outcome rules as the DOM view.
- Keep `toActions(state, input)`, `poses(state)` and `describe(state)` **pure** and exported;
  the tests drive them without WebGL (`@react-three/test-renderer` is not installed).
- `props.interactive` is false while pushing, closing and returning; the host already drops
  input then.

## Input (all four devices arrive as `WorldInput`)

| Device | Gesture | Becomes |
| --- | --- | --- |
| Mouse | click a `HIT_` | `activate` with `at` (u, v in -1..1 of the box, +v up) |
| Mouse | drag a `rotary` / `linear` control | `step` per detent (`manifest.controls[].drag`) |
| Mouse | wheel over a `rotary` / `linear` control | `step` per notch (down = +1) |
| Touch | tap, drag | same as mouse (`source: "touch"`) |
| Keyboard | Tab, arrows: focus ring walks the control list; Enter / Space | `activate` on the focused control |
| Keyboard | `[` / `]` | `step` -1 / +1 on the focused control |
| DualSense | D-pad moves focus; Cross | `activate` |
| DualSense | L1 / R1 (hold repeats) | `step` -1 / +1 |
| All | Circle / Esc, Triangle / H, Square / R | Step back, Hint, Reset (host strip) |

The strip renders one real button per control (that is the focus order and the screen-reader
list), so D-pad snap and Cross work through the engine's existing HUD path. The 3D focus ring
follows the focused button. Never add window key or gamepad listeners in a view.

## Sound and rumble per detent

`const feedback = useWorldFeedback(props)`, then on every detent, throw or spark:
`feedback({ cue: "sfx_safe_tumbler_click" })` (rumble defaults to the puzzle's own
`hapticFeedbackPattern`; pass `rumble: "heavy_knife_switch_clunk"` or `null`). It goes through
`props.playCue` / `props.rumble`, so recorded foley can replace the synth later. A
`PuzzleLogic` puzzle's `Fx` is already performed by the kit hook: do not play it twice.

## Framing and the strip (the host does this; views do nothing)

- The camera frames the model's visible bounds straight on, centred in the screen area between
  the top HUD row and the strip (`framing.ts`). A puzzle opens on the whole device; a
  sub-frame is used only when the player walks the list with keys or a controller, or presses
  "Closer view". Author a sub-frame's `target` at the middle of its controls: the host centres
  it above the strip.
- The strip keeps one height and publishes it (`stripPx`). Mouse and touch on the device show
  only the control last touched; keys and the controller show the whole list and the focus ring.
- Name the level's stand-in `PZLSTAND_<puzzleId>`: it is hidden while the model is mounted.
  Use `mountOffset` to seat the model on the wall the stand-in stood on.
- Level geometry hanging between the camera and the device face is clipped while mounted
  (`sight.ts`).
- Publish `solved` with `useWorldStatus` so the focus ring hides once the puzzle is solved.

## Shared parts (`parts/`)

Pure functions from state to `PartPose`: `knifeSwitchPose`, `handwheelPose`, `needleGaugePose`,
`glassFusePose`, `dialDetentPose`. Components: `SparkSprite` (additive sprite, no light),
`FocusRing` (drawn by the host). No part adds a light; never `castShadow` on a `PointLight`.

## Checks you own

B1 `world.test.tsx` (replay `logic.solution(mode)` through `toActions`; use
`replayThroughView` and `actionTypesOf` from `world/testing.ts`), B2 and B3
`scripts/verify-puzzle-models.ts`, B4 `hitProjectionReport` from `world/projection.ts`
(every `HIT_` at least 44 CSS px at 390 x 844, or in a sub-frame), B5 existing view tests,
B6 stills in `docs/qa/phase5-tier-b/<puzzleId>/`.
