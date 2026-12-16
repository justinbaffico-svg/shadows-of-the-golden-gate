# 12. Phase 5 Interaction Design

Status: complete design draft, 2026-11-15. All six sections are written. Sections 1 and 2 were designed against a full read of the code they touch; sections 3 and 4 were written under a time limit from the puzzle rule modules' exported state and actions and from `CharacterStandees.tsx`, so slice B0 and C1 should confirm the named hooks and package APIs before building. Covers plan items 5.1 to 5.4 of `docs/10-production-polish-remediation-plan.md`. Design only; no code under `src/`, `tools/` or `public/` changes in this document's branch.

## 0. Ground truth: what exists today

Read from the code on `claude/phase5-design-e90637` (base `9619bff`). Every design below starts from these facts.

| Area | What exists | Where |
| --- | --- | --- |
| Puzzle frame | `<PuzzleHost>` renders one modal DOM panel (`.nd-scrim` > `.nd-puzzle`, 72rem x 48rem max) over a dark radial scrim. It mounts the instant `activePuzzle` is set. All 24 puzzles are DOM/CSS components implementing `PuzzleComponentProps`. | `src/puzzles/PuzzleHost.tsx`, `src/ui/hud.css` |
| Puzzle rules | Cat A and Cat C city puzzles have a pure `logic.ts` with tests. Cat C tech puzzles (19 to 24, including the safe, puzzle 21) use `model.ts`. Cat B puzzles (07 to 13) share `catB_history/model.ts`. | `src/puzzles/**` |
| How a puzzle opens | Two routes: a hotspot (`target.kind === "puzzle"`, 35 such hotspots) through `interactHotspot`, or a dialogue that awaits a puzzle (`session.awaitingPuzzleId`). | `src/state/game-store.ts` |
| Camera push-in | Already exists. `EngineRuntime` calls `controller.beginInspection(hotspotId)` when a hotspot opens a puzzle, dialogue or bark, and `endInspection()` when the close-up ends. It saves and restores the full nav state for both Classic and Free Roam (`SavedNav`). | `src/engine/camera/DualNavController.ts:977`, `src/engine/runtime/EngineRuntime.ts:746,794` |
| Framing data | `planInspection` can dolly to frame a target sphere, with a collision-safe swept path, when given an `InspectionMeta` (`focus`, `boundsRadius`, `preferredViewDirection`, `targetColliderIds`). **No caller supplies any `InspectionMeta` today**, so every inspection is the aim-only fallback: the camera turns toward the hotspot and never moves. | `src/engine/camera/transitions.ts:380` |
| Input and pointer lock | `InputContext` is `"closeup"` while a puzzle is open. Pointer lock is allowed only in `"free"`, and retained in close-up only for linear dialogue, so it is released when a puzzle opens. | `src/engine/runtime/EngineRuntime.ts:437,577` |
| Post-processing | Mobile has no composer at all. Laptop: bloom, vignette, grade. Ultra adds AO. There is no depth-of-field pass on any tier. | `src/engine/graphics/post/post-config.ts` |
| Inventory | `InventoryTray` shows a two-letter sigil per item (no item art exists), an inspection card with one text description, a "Read" button per linked document, and Combine. 35 items in `CANONICAL_ITEMS`. | `src/ui/InventoryTray.tsx`, `src/contracts/items.ts` |
| Documents | 30 `InWorldDocument`s, each with a 1200x900 plate image under `public/assets/art/plates/docs/` and a text body shown in the Notebook. No back sides, no hidden details. | `src/data/scripts/documents/`, `src/art/plates/documents-manifest.ts`, `src/ui/DetectiveNotebook.tsx` |
| Characters | One camera-facing quad per figure, `meshBasicMaterial`, `toneMapped={false}`, unlit, 1024x1536 WebP, plus one instanced contact-shadow decal. 21 poses in the manifest, 9 image files: 12 poses reuse another pose through `sourcePose`. | `src/scenes/CharacterStandees.tsx`, `src/art/standees-manifest.ts` |
| Storyboards | 21 panels in the manifest; P01 to P04 exist, P05 to P21 are `available: false` (P08 and P10 need two variants each). | `src/art/storyboards-manifest.ts`, `docs/09` section 5 |

Ownership constraint while this is built: other sessions own `tools/blender/`, `public/assets/levels/`, `src/levels/` and `src/scenes/shared/`. Sections 1 and 2 are designed to need **no** change in those folders.


## 1. Item examine view (5.1)

### 1.1 Chosen approach

A full-screen **Examine overlay** built with CSS 3D transforms, not WebGL. The examined thing is a two-sided object made of DOM faces (`transform-style: preserve-3d`) that the player rotates, zooms, pans and flips. Hidden details are real DOM buttons positioned on a face, so they work with mouse, touch, keyboard focus and the DualSense without any ray casting.

How a 2D image becomes an examinable object:

| Shape | Used for | Construction |
| --- | --- | --- |
| `sheet` | all 30 documents, flat items (pass, map half, ledger key tag, gobos) | Front face and back face (`backface-visibility: hidden`) separated by `thicknessMm`, plus four thin edge faces coloured from the paper or card stock, so it has a visible edge when turned. Free rotation. |
| `cutout` | every other item (painted object on transparent background) | Front and back images with alpha, no edge faces. Rotation is clamped so the object is never seen edge-on; Flip is an animated 180 degree turn that passes edge-on in under 120 ms. |

Lighting is faked and cheap: one `linear-gradient` sheen layer per face whose angle and opacity follow the rotation (specular sweep), and a drop shadow under the object that shifts opposite to the tilt. No renderer, no second WebGL context, no triangles.

The overlay opens above whichever HUD panel launched it and returns to that panel on close. It behaves identically in Free Roam and Classic because it is HUD: while it is open the store still has a `panel`, so `InputContext` is `"menu"`, the world simulation is paused and pointer lock is already released (existing rules, section 0). On close in Free Roam the player's next canvas click re-locks, as after any panel.

### 1.2 Rejected alternative

**A WebGL examine stage with a 3D model per item** (a `.glb` for each of the 35 items shown in the main canvas or a second canvas). Rejected for this release because no item art of any kind exists yet, 35 models is a large authoring job that would sit in `tools/blender/` (owned by other sessions now), a second WebGL context is a real risk on phones, and hidden details would need ray-cast hit regions with separate keyboard and controller handling. Room is left: `ExamineSpec.shape` can later gain `"model"` with a `glb` field, and the overlay's controls and detail data stay the same.

### 1.3 Interaction model

State: `yawDeg`, `pitchDeg`, `zoom`, `panX`, `panY`, `face` (derived: front when `cos(yaw) >= 0`).

| Action | Mouse and keyboard | Touch | DualSense |
| --- | --- | --- | --- |
| Rotate | drag (0.4 deg per px); arrow keys 15 deg | one-finger drag | right stick (180 deg/s at full tilt) |
| Zoom | wheel, about the cursor, factor 1.15 per notch; `+` and `-` | pinch | `R2` in, `L2` out |
| Pan (only when zoom > 1) | right-drag or Shift+drag | two-finger drag | left stick |
| Flip | double-click; `F`; Flip button | double-tap; Flip button | Triangle |
| Next / previous detail | `Tab` / `Shift+Tab` | tap the detail | D-pad left / right |
| Read focused detail | `Enter` or click | tap | Cross |
| Reset view | `R`; Reset button | Reset button | Square |
| Close | `Esc`; Close button | Close button | Circle |

Limits: `sheet` pitch in [-80, 80], yaw free. `cutout` yaw and pitch in [-65, 65] around the current face. Zoom in [1, `maxZoom`] (default 3). Pan is clamped so at least 25 percent of the object stays on screen. Flip animates yaw by 180 degrees in 350 ms (150 ms cross-fade when `settings.reduceMotion`). Drag has no inertia when `reduceMotion` is on; otherwise it decays over 250 ms.

The on-screen Flip, Reset and Close buttons are always visible, at least 44 px, bottom-centre, so no gesture is the only way to do anything. The gamepad is polled by the overlay itself in its own animation frame (same precedent as `CinematicDirector`), because the `"menu"` context does not forward the right stick.

### 1.4 Hidden details and flip sides in data

New folder `src/data/examine/` (TypeScript, same pattern as documents):

```ts
export type ExamineSubject =
  | { readonly kind: "item"; readonly itemId: ItemId }
  | { readonly kind: "document"; readonly docId: string };

export interface ExamineDetail {
  readonly detailId: string;              // "<subjectId>__<slug>", unique
  /** Rectangle on the face in 0..1 coordinates, origin top-left. */
  readonly rect: readonly [x: number, y: number, w: number, h: number];
  /** Zoom at which the detail becomes readable. 1 = always. */
  readonly minZoom: number;
  /** Caption shown when read. `{{...}}` tokens only, no hardcoded names. */
  readonly text: string;
  /** Optional gate, same type the dialogue system uses. */
  readonly condition?: DialogueCondition;
}

export interface ExamineFace {
  /** Image URL. Documents default the front to their existing plate. */
  readonly src: string;
  readonly alt: string;
  readonly details: readonly ExamineDetail[];
}

export interface ExamineSpec {
  readonly subject: ExamineSubject;
  readonly shape: "sheet" | "cutout";
  readonly sizeCm: readonly [w: number, h: number];
  readonly thicknessMm: number;          // sheet only
  readonly edgeColor: string;            // sheet only
  readonly front: ExamineFace;
  /** Absent: Flip still works and shows a generated blank back (paper tint for sheets, darkened mirrored silhouette for cutouts). */
  readonly back?: ExamineFace;
  readonly maxZoom?: number;
}
```

- `src/data/examine/types.ts`: the types above.
- `src/data/examine/items.ts`: one `ExamineSpec` per `ItemId` (`satisfies Record<ItemId, ExamineSpec>`).
- `src/data/examine/documents.ts`: one per `docId`; `front.src` comes from `resolveDocumentPlate`.
- `src/data/examine/index.ts`: `getExamineSpec(subject)`.

A detail is **discoverable** when its face is toward the viewer (angle between face normal and view under 60 degrees), `zoom >= minZoom`, and its `condition` passes. On Amateur a discoverable, unread detail shows a slow brass glint ring; on Master Sleuth there is no ring and only the cursor or focus outline changes. Reading shows the caption in a strip at the bottom of the overlay and marks the detail read for the session.

**Story safety rule (v1):** details are text only. They may restate or sharpen facts that already exist in the item's `inspectionDescription`, the linked document body, or a clue the story already grants. They never grant clues, items or flags, so `verify:story-graph` is unaffected and no save field is added. Whether details may later grant clues is open decision D2.

### 1.5 Assets

| Asset | Path | Format |
| --- | --- | --- |
| Item front | `public/assets/art/items/<itemId>__front.webp` | 1024x1024, transparent background for `cutout`, object fills the central 80 percent, lit from upper left, same painterly style as the portraits, no text unless the text is a clue |
| Item back | `public/assets/art/items/<itemId>__back.webp` | same; only for items whose spec has `back` |
| Item tray icon | `public/assets/art/items/<itemId>__icon.webp` | 128x128, cropped from the front; replaces the two-letter sigil in `InventoryTray` |
| Document back | `public/assets/art/plates/docs/<docId>__back.webp` | 1200x900, same paper as the plate; only for documents whose spec has `back` |

Manifest: `src/art/items-manifest.ts` with `{ front, back?, icon, available }` per `ItemId`, in the same style as the standees manifest. When `available` is false the overlay shows the existing sigil on a category-coloured card, so the feature ships before the art does. Budget: 35 fronts at up to 150 kB each, at most 12 backs, at most 8 document backs; total under 8 MB, loaded only when the overlay opens (`loading="lazy"`, decoded on open).

### 1.6 Entry points and state

- `InventoryTray` inspection card: a primary **Examine** button above "Read".
- `DetectiveNotebook` document view: the plate image becomes a button, "Examine the page".
- Item pickup toast: no auto-open. (Auto-opening on first pickup would interrupt Free Roam; not chosen.)

State lives in the game store beside `activeDocumentId`: `examineSubject: ExamineSubject | null`, `openExamine(subject)`, `closeExamine()`. `closePanel`, `closeDocument` and `openPanel` first close an open examine view and return, so the existing cancel routing in `EngineRuntime.cancelHud` (Esc, Circle) closes the overlay first with **no change to `EngineRuntime`**. A cinematic, puzzle, dialogue or zone change clears `examineSubject`.

### 1.7 Files

| Action | File |
| --- | --- |
| Add | `src/data/examine/{types,items,documents,index}.ts`, `src/data/examine/examine-data.test.ts` |
| Add | `src/art/items-manifest.ts` |
| Add | `src/ui/examine/ExamineOverlay.tsx`, `examine-math.ts` (pure: clamps, zoom-about-point, face and discoverability), `examine.css`, `examine-math.test.ts`, `ExamineOverlay.test.tsx` |
| Change | `src/state/game-store.ts` (`examineSubject` and the three guards), `src/ui/InventoryTray.tsx`, `src/ui/DetectiveNotebook.tsx`, `src/ui/Hud.tsx` (mount the overlay) |
| Add | `public/assets/art/items/*.webp`, document backs |
| Add | `scripts/qa-examine.mjs` |

### 1.8 Acceptance checks

| # | Check | Proven by |
| --- | --- | --- |
| E1 | Every `ItemId` and every `docId` has an `ExamineSpec`; every `detailId` is unique; every `rect` lies inside 0..1; every `text` passes the existing token check (no hardcoded character names) | vitest `examine-data.test.ts` |
| E2 | Clamps, zoom about a point and face selection are correct at the limits (yaw 0, 90, 180, 270; zoom 1 and max; pan at each edge) | vitest `examine-math.test.ts` |
| E3 | A detail with `minZoom: 2` on the back face is not in the tab order at zoom 1 front, and is at zoom 2 back | `ExamineOverlay.test.tsx` (jsdom) |
| E4 | `Esc` with the overlay open over the inventory panel closes only the overlay; a second `Esc` closes the panel | store test |
| E5 | Opening and closing the overlay leaves `progress` deep-equal to before | store test |
| E6 | Stills at 1280x720 and 390x844 for one `sheet` and one `cutout`: front, turned 45 degrees (edge visible on the sheet), back, zoomed 3x with a detail caption; no element overflows the viewport | `scripts/qa-examine.mjs` into `docs/qa/phase5-examine/` |
| E7 | All controls are reachable by keyboard only and by touch only (buttons at least 44 px) | E3 plus the mobile still |

## 2. Puzzle presentation tier A: push-in and device frame (5.2)

### 2.1 Chosen approach

One shared mechanism, `PuzzlePresentation`, wraps what already exists instead of replacing it:

1. **Camera.** Feed the existing `beginInspection` real `InspectionMeta` for every puzzle, so the camera dollies to the in-world device instead of only turning toward it. No new camera code path.
2. **Hold and blur.** When the camera arrives, stop rendering the 3D scene, keep the last frame on the canvas, and blur and dim that frame with a CSS filter on the canvas element. This is the "depth of field behind it". It costs nothing per frame and works on Mobile, which has no post pipeline.
3. **Device frame.** The existing puzzle panel gains a device skin (brass, marble, iron, CRT, paper, glass) and scales in from the on-screen rectangle of the device, so the panel reads as the device's face coming up to the player.
4. **Return.** Panel out, blur off, rendering resumes, then the existing `endInspection` glides back to the saved pose or node.

The puzzle components, their `logic.ts`, the story hooks and `PuzzleComponentProps` do not change.

### 2.2 Rejected alternative

**Mounting the DOM panel in 3D on the device face** (`CSS3DRenderer` or drei `<Html transform>`), with a true depth-of-field pass behind it. Rejected because: (a) the 24 panels are laid out for a 72rem x 48rem stage and would need per-puzzle redesign to fit real device proportions; (b) perspective-transformed DOM breaks the 44 px touch-target rule and blurs text on phones; (c) a depth-aware blur needs a depth pass that Mobile does not have, so the look would differ by tier; (d) the in-focus object is covered by the panel anyway, so a uniform blur of the held frame is visually equivalent. Real depth of field is reserved for tier B, where the device itself must stay sharp.

### 2.3 Data each puzzle supplies

New file `src/puzzles/presentation/presentation-data.ts`, one entry per `PuzzleId` (type-checked with `satisfies Record<PuzzleId, PuzzlePresentationSpec>`):

```ts
export type DeviceFrameId =
  | "brass_panel"        // fuse box, sheave tensioner, bell, sconces, safe, cam gears
  | "marble_switchboard" // dynamo balancer, powerhouse manifold
  | "iron_plate"         // cannon, powder magazine, sluice wheel
  | "paper_table"        // wig-wag cipher, camera obscura, assay balance, bay chart
  | "crt_glass"          // radar, spectrogram, LiDAR, tensor firewall
  | "plain";             // chores with no single device (chowder rush, stained glass)

export interface PuzzleDeviceAnchor {
  /** Hotspot that owns this device. Must exist in ZONE_SCENES with target puzzle === this id. */
  readonly hotspotId: string;
  /** Metres added to the hotspot's markerPosition ?? position to reach the centre of the device face. Default [0,0,0]. */
  readonly focusOffset?: readonly [number, number, number];
  /** Unit vector pointing out of the device face toward where the player stands. Omit to use the player's current sight line. */
  readonly faceNormal?: readonly [number, number, number];
  /** Visible size of the device face in metres. Default [0.7, 0.7]. */
  readonly faceSize?: readonly [width: number, height: number];
  /** Collision solids that are the device itself (allowed to terminate the sight line). Default []. */
  readonly targetColliderIds?: readonly string[];
}

export interface PuzzlePresentationSpec {
  /** One anchor per hotspot that can open the puzzle. The first is also used when a dialogue opens it in that zone. */
  readonly anchors: readonly PuzzleDeviceAnchor[];
  readonly frame: DeviceFrameId;
  /** Panel size preset. "wide" is today's 72rem x 48rem and is the default for all 24. */
  readonly panel: "wide" | "square" | "tall";
  /** Words engraved on the frame's maker plate; `{{...}}` tokens allowed, never a hardcoded name. */
  readonly plateText?: string;
}
```

Derivation (pure function `toInspectionMeta(anchor, hotspot)` in `src/puzzles/presentation/inspection-meta.ts`):

| `InspectionMeta` field | Value |
| --- | --- |
| `focus` | `(hotspot.markerPosition ?? hotspot.position) + focusOffset` |
| `boundsRadius` | `0.5 * hypot(faceSize.w, faceSize.h) * 1.15`. With the defaults this is 0.57 m. |
| `preferredViewDirection` | `-faceNormal` when given; otherwise undefined (planner uses the current sight line and its 15, 30, 60 degree fallbacks) |
| `targetColliderIds` | as given |

Positions are in the same space as `ZONE_SCENES[zoneId].hotspots`, which is level space for hosted zones, so the data survives level rebuilds as long as the hotspot marker stays on its device. An anchor is an offset from the hotspot, not an absolute point, for exactly that reason. Nothing is exported from Blender for tier A.

Panel presets: `wide` = `min(72rem,100%) x min(100%,48rem)` (unchanged), `square` = `min(52rem,100%) x min(100%,48rem)`, `tall` = `min(40rem,100%) x min(100%,48rem)`. A puzzle moves off `wide` only when a captured still shows its own layout has no scrollbars at 1280x720 and 390x844 in the new preset.

### 2.4 Phases and hand-off

A pure reducer `src/puzzles/presentation/machine.ts` owns the phase; a small vanilla store `src/puzzles/presentation/store.ts` publishes it. `EngineRuntime` writes it, `PuzzleHost` and `GameViewport` read it.

| Phase | Entered when | Camera | Scene render | Panel | Leaves when |
| --- | --- | --- | --- | --- | --- |
| `idle` | no `activePuzzle` | player | live | none | `activePuzzle` set |
| `pushing` | `activePuzzle` set | `beginInspection` glide (existing 0.45 s minimum, path length / 6 m/s) | live | not mounted | `controller.state === "inspect"`, or 1.5 s timeout, or rig was already inspecting |
| `settling` | camera arrived | still | **held** after one final frame | mounts, scales in over 320 ms from `deviceRect`; canvas blur ramps over 240 ms | 320 ms elapsed |
| `open` | settle done | still | held | interactive | solved, failed or exit |
| `closing` | `activePuzzle` cleared | still | resumes on entry | scales out 180 ms; blur ramps off 180 ms | 180 ms elapsed |
| `returning` | close done | existing `endInspection` glide | live | none | `controller.state` is `classic` or `free` |

Rules:

- **`deviceRect`.** At the first `settling` frame the runtime projects the four corners of the device face (`focus`, `faceNormal`, `faceSize`; a camera-facing square of `2 * boundsRadius` when `faceNormal` is omitted) to CSS pixels and stores the bounding rectangle. `PuzzleHost` sets the panel's `transform-origin` to the rectangle's centre and its starting scale to `deviceRect.height / panelHeight`, clamped to `[0.25, 0.9]`.
- **Dialogue-opened puzzles.** If the rig is already in `inspect` (the conversation's own close-up), do not re-plan. If the first anchor's hotspot is in the current zone, end the dialogue inspection and begin the puzzle's; otherwise skip `pushing` and go straight to `settling` with `deviceRect = null` (panel scales in from screen centre).
- **Planner refuses or returns aim-only.** Proceed anyway. The push-in is presentation, never a gate: a puzzle must open within 1.5 s of `activePuzzle` being set in every case.
- **Solved.** `onSolved` keeps today's behaviour (story effects run immediately). The panel holds for 600 ms on its solved state before `closing`, so the return glide shows the device after the result. No rule change.
- **Second Chance (`onFailed`).** Jump to `idle` with no return glide: rendering resumes, blur clears, the existing Second Chance screen takes over. The rewind restores the pose itself.
- **Reduce motion (`settings.reduceMotion`).** `pushing` and `returning` become a 150 ms opacity cross-fade with the camera cut; panel scale animation is replaced by a fade.
- **Zone change, save restore, cinematic start while not `idle`.** Force `idle` (resume rendering, clear blur). The store must never be left `held` without an `activePuzzle`.

### 2.5 Navigation modes

| | Free Roam | Classic |
| --- | --- | --- |
| Start pose | wherever the player stands; capsule is parked, only the eye moves (existing) | current node and pan |
| Return pose | saved eye, look and body (existing `SavedNav`) | saved node, pan, quarter turns (existing) |
| Open from too far | not possible: hotspot radius gates activation | not possible: only hotspots visible from the node are clickable |
| Extra work | none | none |

One addition for both: `DualNavController` needs a way to receive metadata after construction. Add `setInspectionMeta(meta: Readonly<Record<string, InspectionMeta>>): void` and have `EngineRuntime` call it on every zone load and seamless zone switch with the metas for the hotspots of that zone. (The constructor option exists but nothing sets it, and it cannot follow zone changes.)

### 2.6 Input and pointer-lock rules

1. `InputContext` stays `"closeup"` for all non-idle phases. No new context.
2. Pointer lock is released at the start of `pushing` (existing policy: lock is allowed only in `"free"`). It is never requested by the presentation layer.
3. During `pushing`, `closing` and `returning`, all puzzle input is ignored because the panel is not mounted or is `inert`. The only accepted action in `pushing` is cancel (Esc or Circle; no new touch gesture): it clears `activePuzzle`, and the existing `pendingEndInspection` path reverses the glide.
4. Focus: when the panel mounts, focus moves to the first focusable control inside the mechanism (reuse `src/ui/focus-nav.ts` if it already does this for panels; confirm before adding code). When it unmounts, focus returns to the canvas.
5. On `returning` complete, call `controller.clearInput()` so no look or walk delta gathered during the puzzle is applied. In Free Roam with `pointerLockLook` on, the player's next canvas click re-locks (existing behaviour); the presentation layer does not try to re-lock by itself, because Esc both exits the puzzle and is the browser's own unlock key.
6. Touch: the virtual stick and look pad are hidden for all non-idle phases (expected to follow from the `"closeup"` context already; check `TouchControls.tsx` and add the rule only if it does not).
7. DualSense: the magnetic cursor is enabled only in `open`.

### 2.7 Cost per tier

| Tier | While pushing or returning | While open | Blur (CSS on the held canvas) |
| --- | --- | --- | --- |
| Mobile | normal zone frame, nothing added | 0 scene triangles, 0 draw calls, 0 lights (render held) | `blur(4px) brightness(0.62) saturate(0.85)` |
| Laptop | same | same | `blur(8px) brightness(0.62) saturate(0.85)` |
| Ultra | same | same | `blur(10px) brightness(0.6) saturate(0.85)` |

The scrim's dark radial gradient is kept but lightened to `rgba(4,7,10,0.25)` centre and `0.6` edge so the blurred room stays readable around the frame. Holding the render also resets the performance governor window on entry and exit (it already does on inspection change), so held frames never count as slow or fast frames. Texture and geometry memory: no change. New assets: none; the six frame skins are CSS (gradients, borders, box-shadows, and the existing HUD frame art).

### 2.8 Files

| Action | File | Change |
| --- | --- | --- |
| Add | `src/puzzles/presentation/presentation-data.ts` | The 24 specs. Slice A1 ships defaults; slice A2 tunes them. |
| Add | `src/puzzles/presentation/inspection-meta.ts` | `toInspectionMeta`, `deviceFaceCorners`, `metasForZone(zoneId)` |
| Add | `src/puzzles/presentation/machine.ts`, `store.ts` | Phase reducer and store |
| Add | `src/puzzles/presentation/device-frames.css` | Six skins keyed by `[data-device-frame]`, three panel presets keyed by `[data-panel]`, canvas blur classes |
| Add | `src/puzzles/presentation/*.test.ts` | See 2.9 |
| Change | `src/puzzles/PuzzleHost.tsx` | Mount the panel only in `settling`, `open`, `closing`; set `data-device-frame`, `data-panel`, transform origin and start scale; `inert` outside `open`; 600 ms solved hold |
| Change | `src/engine/camera/DualNavController.ts` | `setInspectionMeta` |
| Change | `src/engine/runtime/EngineRuntime.ts` | Drive the machine each frame from `activePuzzle` and `controller.state`; call `setInspectionMeta`; compute `deviceRect`; choose the anchor for the opening hotspot |
| Change | `src/engine/runtime/GameViewport.tsx` | Skip the render call while the store says `held`; set `data-closeup-blur="<tier>"` on the canvas wrapper |
| Add | `scripts/verify-puzzle-presentation.ts`, `scripts/qa-puzzle-presentation.mjs` | See 2.9 |

### 2.9 Acceptance checks

| # | Check | Proven by |
| --- | --- | --- |
| A1 | Every `PuzzleId` has a spec; every anchor's `hotspotId` exists in `ZONE_SCENES` and targets that puzzle; every puzzle hotspot (all 35) is covered by an anchor | vitest `presentation-data.test.ts` |
| A2 | The reducer never stays in `pushing` longer than 1.5 s and reaches `idle` from every phase on forced reset | vitest `machine.test.ts` with a fake clock |
| A3 | `toInspectionMeta` matches the table in 2.3 for default and overridden anchors | vitest |
| A4 | For each anchor, `planInspection` on the level's compiled collision world from the hotspot's nearest reachable stand point returns a dolly plan (eye moved more than 0.2 m), not aim-only. Target: at least 30 of 35 anchors; the rest are listed by id in the report with the reason | `npx tsx scripts/verify-puzzle-presentation.ts` writing `docs/qa/phase5-tier-a/plan-report.json` |
| A5 | In the settled still, the projected device rectangle is at least 35 percent of viewport height and its centre is within 10 percent of the screen centre on both axes | `qa-puzzle-presentation.mjs` reads `deviceRect` from the store and asserts; stills in `docs/qa/phase5-tier-a/<puzzleId>-{before,settled,open}-{laptop,mobile}.jpg` |
| A6 | While `open`, `renderer.info.render.frame` does not advance over 60 animation frames | same script |
| A7 | After Step back, camera eye is within 1 cm and 0.5 degrees of the pose before opening, in both nav modes | same script, two runs per puzzle |
| A8 | Existing behaviour holds | `npm run verify` passes; puzzle view tests unchanged |

## 3. Puzzle presentation tier B: in-world 3D mechanisms (5.3)

### 3.1 Chosen approach

A tier B puzzle gets a second **view** of the same rules: a 3D mechanism mounted in the main scene at the device, driven by the puzzle's existing reducer. The DOM panel stays as a selectable fallback. Nothing in any `logic.ts` or `model.ts` changes.

Shared mechanism (built once, slice B0):

| Piece | Decision |
| --- | --- |
| Contract | `WorldPuzzleView` component, registered per puzzle in `src/puzzles/world/registry.ts`. Props: the same `PuzzleComponentProps` plus `mount` (position and quaternion of the device back plate). It renders three.js objects, not DOM. It creates its state with the puzzle's own `create` and `reduce` (the kit's existing machine hook), and may dispatch only actions the logic already defines. |
| Host | When the open puzzle has a world view and the setting `puzzleView` is not `"panel"`, `PuzzleHost` renders a **slim strip** (title plate, rule line, Hint, Reset, Step back, and a text list of the current control states for screen readers) instead of the panel. Tier A phases still apply, with two differences: rendering is **not held**, and no CSS blur is applied. |
| Background focus | Laptop and Ultra: one `DepthOfFieldEffect` (already available in the `postprocessing` package the pipeline uses) focused at the device distance, enabled only in `open`. Mobile: no depth of field; a DOM vignette darkens the screen edges. |
| Geometry | A standalone hero model per puzzle, `public/assets/puzzles/<puzzleId>.glb`, built by `tools/blender/puzzles/<puzzleId>.py`, lazy-loaded when the puzzle opens. Moving parts are separate nodes named `PART_<controlId>` with their pivot at the node origin; pick volumes are invisible boxes named `HIT_<controlId>`. |
| What the level script must export | Only two things per tier B device: an empty `PZL_<puzzleId>` at the centre of the device's back plate (local -Z pointing out toward the player, +Y up), written to the markers file as `puzzleMounts[]`; and the low-detail stand-in mesh named `PZLSTAND_<puzzleId>` so the runtime can hide it while the hero model is mounted. Until a level exports them, the mount is derived from the tier A anchor (`focus`, `faceNormal`) and nothing is hidden. |
| Input | Pointer: ray cast against `HIT_*` only. Keyboard and DualSense: a fixed focus order per puzzle, D-pad or arrows move the focus ring between controls, Cross or Enter activates, `L1`/`R1` or `[` `]` turn or trim. Touch: tap and drag on `HIT_*`; every `HIT_*` must project to at least 44 CSS px at the framed pose on a 390x844 screen, otherwise the puzzle defines sub-frames (camera poses) to step between. |
| Budget (docs/06 close-up rule) | At most 40k triangles and one `SpotLight` for the mechanism. The spot casts a shadow on Laptop and Ultra only. No `PointLight` is added. Zone shadow updates are frozen while `open`. |
| Shared parts | `src/puzzles/world/parts/`: `KnifeSwitch`, `NeedleGauge`, `Handwheel`, `GlassFuse`, `SparkSprite`, `FocusRing`. Each is a pure function of logic state to transforms. |

### 3.2 Rejected alternative

**Building the mechanisms into the level `.glb`** (movable parts as level nodes). Rejected because every level rebuild would risk the puzzle, the parts would count against the zone triangle budget even when the puzzle is closed, and it would put puzzle work inside the level scripts that ten other sessions own. A standalone model is loaded only when needed and has its own script and its own check.

### 3.3 The six puzzles

Triangle and draw figures are ceilings for the hero model on Laptop; Mobile uses the same model with the spot shadow off.

**Puzzle 01, fuse box** (`fuseBoxLogic`; actions `tap_socket`, `cycle_fuse`, `throw`).
Parts: slate back board; 6 sockets (2 riser, 4 rack) holding 6 instanced glass fuses with rating bands; 5 double-throw knife switches with three positions (A, off, B); 5 cloth load tags; 2 riser ammeters (needle shown on Amateur only, as today). Interactions: tap a fuse to unscrew it, tap a second socket to swap (`tap_socket`); `L1`/`R1` on a socket (`cycle_fuse`); drag a blade up or down, or tap its upper or lower half (`throw`). Feedback: a blown fuse blackens with a spark sprite, the `SpotLight` dips for 80 ms, rumble; an energised load lights the small lamp on its tag; on solve the room's sconces come on behind the board (existing story flag, already in the level's lamp data). Budget: 9k triangles, 14 draws. Blender export: `puzzle_01.glb` with `PART_socket_<id>`, `PART_fuse` (one mesh, instanced at runtime), `PART_blade_<loadId>`, `PART_needle_<riserId>`, matching `HIT_*`.

**Puzzle 21, clipper safe** (`model.ts`: `rotateSafe`, `seatSafe`; 24 dial positions, three stages).
Parts: safe door with hinge, dial with 24 detents, seating lever, 3 tumbler pins that drop as stages seat, the painting swung aside on the wall. Interactions: drag around the dial, mouse wheel, or `L1`/`R1`, one detent per step (`rotateSafe(+1 or -1)`); pull the lever or press Cross (`seatSafe`). Feedback: detent tick and light rumble per step; a pin drops and the lever recoils on a good seat; all pins jump back on a slip (the model's reset); on solve the door swings open 70 degrees. Budget: 6k triangles, 6 draws. Blender export: `puzzle_21.glb` with `PART_dial`, `PART_lever`, `PART_pin_1..3`, `PART_door`. Note: this puzzle keeps its state in React, not a `PuzzleLogic`; the world view calls the same two functions.

**Puzzle 06, powerhouse manifold** (`powerhouseLogic`; actions `seat_fuse`, `turn_valve`, `pull_switch`, `press_sync`, `tick`).
Parts: 3 handwheels (A, cross-tie, B), 2 pressure gauges with a painted working band, 5 knife switches (seized ones shudder before they move, from `seized`), a fuse clip, a synchroscope with a rotating needle (`phaseDeg`), a sync push button, a breaker that kicks out (`tripMs`). Interactions: drag or `L1`/`R1` a wheel one detent; tap a switch; tap the button at 12 o'clock. Feedback: gauge needles ease to pressure; needle sweep with a lamp pulse at each zero pass (`zeroCount`); trip recoil with spark and rumble; on solve the lift circuit lamp row lights. Budget: 20k triangles, 22 draws. Blender export: `PART_wheel_<valveId>`, `PART_gauge_needle_<lineId>`, `PART_blade_<switchId>`, `PART_scope_needle`, `PART_sync_button`, `PART_breaker`, `PART_fuse`.

**Puzzle 04, dynamo balancer** (`dynamoBalancerLogic`; actions `seat_brushes`, `trim`, `throw`, `tick`).
Parts: 2 dynamos with spinning armatures (speed from `speedFraction`), per dynamo a governor valve wheel, a field rheostat dial and a brush rocker; 2 voltmeters; a paralleling switch; commutator spark sprites (`sparkLevel`). Interactions: `L1`/`R1` or drag on the focused trim; tap the brush set once; throw the switch. Feedback: armature blur and pitch, needle wander during storm spikes (`spikeActive`), sparks at the brushes, switch kick-back (`kickMs`). Budget: 22k triangles, 24 draws. Blender export: `PART_armature_<a|b>`, `PART_governor_<a|b>`, `PART_rheostat_<a|b>`, `PART_rocker_<a|b>`, `PART_volt_needle_<a|b>`, `PART_parallel_switch`.

**Puzzle 02, sheave tensioner** (`substationLogic`; actions `relay`, `pulley`, `trim`, `clutch`; stages isolate then tension).
Parts: 4 breaker relays on a busbar that glows while live; 5 idler pulleys on swing arms; the haulage rope; a counterweight stack; a clutch lever; a tension gauge. Interactions: tap a relay; tap a pulley arm to swing it into the rope path; `L1`/`R1` to trim the counterweight in 250 lb steps; pull the clutch. Feedback: refused throws rattle the control (`refusals`); the hazard arc on the wrong main pull; rope slip judder (`slipReason`). The rope is the hard part: its path depends on which pulleys are engaged, so it is a runtime tube rebuilt from pulley tangent points on each `pulley` action. Budget: 18k triangles, 20 draws. Blender export: `PART_relay_<id>`, `PART_arm_<A..E>`, `PART_sheave_<A..E>`, `PART_counterweight`, `PART_clutch`, `PART_tension_needle`; the rope is not exported.

**Puzzle 17, sluice wheel** (`sutroSluiceLogic`; actions `fit_wheel`, `turn`).
Parts: one iron wheel that moves between 4 gate spindles, 4 gates, 4 water surfaces whose height is the pool level, tide-mark numerals, a surge wave at gate IV. Interactions: fit the wheel once; tap a gate to crank it open or shut. Feedback: water surfaces ease to the new levels along `flowed`; overtopping spills over the west wall; the cave threshold appears when the cave pool is low. This one is not a device but a place: the basins are level geometry several metres wide, so the level script must build four basins whose visible depth maps linearly to `CAPACITY_FT`, and export `PZL_puzzle_17` plus four `PZLWATER_<poolId>` empties (surface centre at empty level) with basin extents. Budget: 12k triangles, 10 draws for gates, wheel and water; the basins belong to the zone budget.

### 3.4 Ranking

Payoff and effort are 1 (low) to 5 (high).

| Rank | Puzzle | Payoff | Effort | Why |
| --- | --- | --- | --- | --- |
| 1 | 01 fuse box | 5 | 2 | First puzzle of the game, so it sets the player's expectation. All states are discrete. Builds the knife switch, fuse and gauge parts three other puzzles reuse. |
| 2 | 21 clipper safe | 4 | 1 | Smallest rule set, and it proves the one thing the fuse box does not: a continuous drag control with detents on all three inputs. |
| 3 | 06 powerhouse manifold | 4 | 3 | Reuses knife switch, gauge and handwheel; adds only the ticking needle. Act V set piece. |
| 4 | 04 dynamo balancer | 5 | 4 | Most spectacular (spinning machines, sparks) but real-time and the most continuous controls. Safer after the parts exist. |
| 5 | 02 sheave tensioner | 4 | 5 | Runtime rope routing is the only genuinely new geometry problem in the set. |
| 6 | 17 sluice wheel | 4 | 5 | Depends on basins built into the Lands End level, which another session owns now. |

**Build first: 01 fuse box and 21 clipper safe.** Together they exercise every part of the shared mechanism (discrete taps, drag with detents, focus order, hazard-free feedback, solve payoff in the room) at the lowest cost, and a failure of either leaves the DOM panel in place.

### 3.5 Files

| Action | File |
| --- | --- |
| Add | `src/puzzles/world/{types,registry,WorldPuzzleStage,input,mount}.ts(x)`, `src/puzzles/world/parts/*`, tests |
| Change | `src/puzzles/PuzzleHost.tsx` (slim strip mode), `src/engine/runtime/GameViewport.tsx` (mount the stage in the scene, skip the hold), `src/engine/graphics/post/PostPipeline.ts` and `post-config.ts` (close-up depth of field), `src/state/settings.ts` (`puzzleView: "auto" | "panel"`) |
| Add per puzzle | `src/puzzles/<category>/<puzzle>/world/index.tsx` and `world.test.tsx`, `tools/blender/puzzles/<puzzleId>.py`, `public/assets/puzzles/<puzzleId>.glb` |
| Add | `scripts/verify-puzzle-models.ts` |
| Later, with the level owners | `PZL_*` and `PZLSTAND_*` in the level scripts and `puzzleMounts[]` in the markers schema |

### 3.6 Acceptance checks

| # | Check | Proven by |
| --- | --- | --- |
| B1 | Replaying `logic.solution(mode)` through the world view's dispatch reaches `solved` on both difficulties, and the view dispatches no action type the logic does not define | vitest `world.test.tsx` per puzzle. `@react-three/test-renderer` is not installed; keep each view's state-to-transform mapping and its input-to-action mapping in pure functions and test those, with no WebGL |
| B2 | Every control id in the view's focus order has a `PART_` and a `HIT_` node in the model, and the reverse | `scripts/verify-puzzle-models.ts` |
| B3 | Model within its triangle and draw ceiling from 3.3 and under 40k; no `PointLight`; at most one `SpotLight` | same script and `npm run verify:gpu` |
| B4 | At the framed pose on 390x844 every `HIT_` projects to at least 44 CSS px, or belongs to a declared sub-frame | capture script |
| B5 | With `puzzleView: "panel"` the DOM panel opens exactly as in tier A | existing view tests |
| B6 | Stills: before, open, mid-interaction, solved, on Laptop and Mobile | `docs/qa/phase5-tier-b/<puzzleId>/` |

## 4. Characters (5.4)

### 4.1 Chosen approach

Keep one quad per figure and one image per pose. Move the look into a small custom shader and the missing variety into new images.

| Need | Technique | Why this one |
| --- | --- | --- |
| Figure sits in the scene's light | **Shader**, no scene lights. Uniforms computed on the CPU when staging changes: `uAmbient` (zone ambient plus hemisphere from the resolved `LevelAtmosphere`), `uKeyColor` and `uKeyDir2D` (the level key light, or the nearest marker lamp within 6 m when `lampGlow > 0.5`, projected into the billboard's plane). Final colour = `texture * (uAmbient + wrap-lit key term)`, `toneMapped: true`, scene fog on. | Today's `meshBasicMaterial` with `toneMapped={false}` makes figures glow at night. Uniforms cost nothing and never add a `PointLight`. |
| Rim light | **Shader.** Sample alpha at `uv + uKeyDir2D * 6 texels` (4 on Mobile); `rim = clamp(alpha_here - alpha_there, 0, 1)`; add `rim * uKeyColor * uRimStrength`. | Finds the silhouette edge on the lit side from the alpha channel alone. No normal maps to paint for 21 poses. |
| Grounding | **Shader.** Multiply by a vertical gradient: 0.78 at the feet to 1.0 at 25 percent height. Existing instanced contact decal stays. | One line; ties feet to the floor. |
| Idle breathing | **Shader (vertex).** Quad becomes a 1 x 8 strip. Rows between 45 and 80 percent of height move up by `0.006 * height * sin(2 pi t / 4.2 + phase)` and widen by 0.4 percent; `phase` is a hash of `characterId`. Amplitude 0 when `settings.reduceMotion`. | No extra art, 16 triangles instead of 2. |
| Blink | **Shader (fragment) with per-pose data.** The manifest gains `eyes?: [u, v, w, h]` (one rectangle covering both eyes). During a blink (120 ms, every 3 to 7 s, seeded per character) UVs inside the rectangle are squashed toward its horizontal centre line by 85 percent, so the painted lid and brow skin close over the eye. Poses without visible eyes omit `eyes`. | No second image per pose. See 4.2. |
| The 12 missing poses | **One new image per pose**, same format as today. | They are different bodies, clothes and props; nothing procedural can produce them. |
| Storyboards P05 to P21 | **Still images**, as specified in `docs/09` section 5. | Already designed; only the files are missing. |

### 4.2 Rejected alternative

**Sprite-sheet animation** (several painted frames per pose for breathing and blinking, or an eyes-closed twin of every image). Rejected because image generation does not reproduce the same painting with only the eyelids changed, so frames would swim; it multiplies 21 images by the frame count in download and GPU memory; and the staging bible fixes one quad and one draw per figure. If the UV-squash blink reads badly in the check C6 still, blink is switched off per pose by removing `eyes`; breathing and lighting do not depend on it.

### 4.3 Assets, naming, budget

| Asset | Path and name | Format |
| --- | --- | --- |
| Standee pose | `public/assets/art/standees/<characterId>__<pose>.webp` (unchanged convention) | 1024x1536 WebP with alpha, at most 260 kB, feet on the bottom edge, figure height matching the same character's existing standing pose within 3 percent, lit softly from upper left, no cast shadow painted in |
| Storyboard panel | `public/assets/art/storyboards/<panelId>.webp`, variants `<panelId>__<variant>.webp` | 2560x1440 WebP, at most 450 kB, subject inside the central 2560x1100 band and the central 1600 px, no text in the image |

The 12 poses to paint (each currently points at another pose through `sourcePose`):

| Character | Pose | What it shows (from `docs/09` section 6) |
| --- | --- | --- |
| `suspect_victorian` | `julian_cellar_dumbwaiter` | At the cellar hoist, hands on the rope, half turned away |
| `suspect_victorian` | `julian_epilogue_mahogany_case` | Relaxed beside the restored case, morning light |
| `suspect_presidio` | `tessa_broadway_confront` | Squared up, coat on, cold light |
| `suspect_presidio` | `tessa_citadel_soaked` | Soaked to the knee, at the assay table |
| `suspect_wharf` | `dante_launch_ready` | Foul-weather jacket, mooring line in hand, night |
| `suspect_wharf` | `dante_soaked_grin` | Drenched, grinning |
| `suspect_wharf` | `dante_epilogue_sourdough` | Holding a sourdough loaf |
| `suspect_palace` | `mira_podium_spotlit` | At a podium, top-lit; must read at 30 m, so strong silhouette |
| `suspect_palace` | `mira_locked_casemate` | Standing, hands raised to bar height (the bars are level geometry, not painted) |
| `suspect_cable` | `otis_kiosk_gripman` | Gripman stance, one hand up toward a bell cord |
| `suspect_cable` | `otis_epilogue_cheerful` | Clean shirt, open smile |
| `hooded_slicker` | `slicker_snatch` | Lunging silhouette, hood up, no face |

Storyboards: 17 panels (P05 to P21), 20 files counting variants: P08 needs `__day` and `__night` plus a base file (copy of night); P10 needs `__monochrome` and `__color` plus a base file (copy of color).

Runtime budget per visible figure: 16 triangles, 1 draw call, 1 texture (about 8 MB of GPU memory with mipmaps), 0 lights, fragment cost of 2 texture samples (3 during a blink). Caps are unchanged (3 Mobile, 5 Laptop, 6 Ultra), so the worst case is 96 triangles, 6 draws plus the one decal draw.

### 4.4 Files

| Action | File |
| --- | --- |
| Add | `src/scenes/standee-material.ts` (shader and uniforms), `src/scenes/standee-lighting.ts` (pure: atmosphere, lamps and position to uniform values; blink schedule), `src/scenes/standee-lighting.test.ts` |
| Change | `src/scenes/CharacterStandees.tsx` (strip geometry, new material, uniform updates), `src/art/standees-manifest.ts` (`eyes` field; later remove each `sourcePose` as its file lands) |
| Change | `src/art/storyboards-manifest.ts` (`available: true` as files land) |
| Add | 12 standee files, 20 storyboard files, `src/art/art-files.test.ts`, `scripts/qa-standees.mjs` |

Read only, not changed: `src/levels/atmosphere.ts` and the level markers' `lights`.

### 4.5 Acceptance checks

| # | Check | Proven by |
| --- | --- | --- |
| C1 | `standee-lighting` returns the expected uniforms for a day outdoor zone, a night outdoor zone with a lamp 3 m away, and an enclosed zone; never returns NaN; picks no lamp beyond 6 m | vitest |
| C2 | Blink schedule: between 8 and 20 blinks per minute for any seed, each 120 ms, none when `eyes` is absent | vitest |
| C3 | No `castShadow` on any standee object and no light is created by the standee code | vitest scene-graph assertion plus `npm run verify:gpu` |
| C4 | Every manifest entry with `available: true` has a file on disk of the stated size and limits; when slice C2 is done no entry has `sourcePose` | vitest `art-files.test.ts` |
| C5 | Night still of the Palace pavilion figure taken on the game path: mean luma of the figure's opaque pixels is within 25 percent of the mean luma of the scene in a 2 m ring around it (today it is far brighter) | `scripts/qa-standees.mjs` into `docs/qa/phase5-characters/` |
| C6 | In the same still, opaque edge pixels on the key-light side are at least 10 percent brighter than the figure's interior mean; two frames 2.1 s apart differ in the chest band and not in the feet band; a forced-blink frame differs from an open-eye frame only inside the `eyes` rectangle | same script |
| C7 | Each new pose: alpha bounding-box height within 3 percent of the character's reference standing pose (kneeling and lunging poses exempt and listed) | `art-files.test.ts` |

## 5. Build slices

### 5.1 Slice table

Rules for every slice: its own worktree and branch; only the owned files change; `tools/blender/`, `public/assets/levels/`, `src/levels/` and `src/scenes/shared/` are never touched unless the slice says so; `npm run verify` passes; captures go under `docs/qa/<folder>/`; no merge into `main`, no push; no em dashes in written text; character names only through `{{...}}` tokens.

| Slice | What | Owned files | Depends on | Model, effort |
| --- | --- | --- | --- | --- |
| **A1** | Tier A mechanism: metadata into the camera, phase machine, render hold and blur, panel scale-in, checks | `src/puzzles/presentation/**` (new), `src/puzzles/PuzzleHost.tsx`, `src/engine/camera/DualNavController.ts`, `src/engine/runtime/EngineRuntime.ts`, `src/engine/runtime/GameViewport.tsx`, `scripts/verify-puzzle-presentation.ts`, `scripts/qa-puzzle-presentation.mjs`, `docs/qa/phase5-tier-a/` | none | Opus 5.5, high |
| **A2** | Tune the 24 device anchors until check A4 and A5 pass | `src/puzzles/presentation/presentation-data.ts`, `docs/qa/phase5-tier-a/` | A1 merged | Sonnet 5.5, medium |
| **A3** | The six device frame skins and three panel presets | `src/puzzles/presentation/device-frames.css` | A1 merged | Sonnet 5.5, high; Fable 5.2 reviews the stills |
| **E1** | Examine overlay, math, data scaffolding, store, entry points | `src/ui/examine/**` (new), `src/data/examine/**` (new), `src/art/items-manifest.ts` (new), `src/state/game-store.ts`, `src/ui/InventoryTray.tsx`, `src/ui/DetectiveNotebook.tsx`, `src/ui/Hud.tsx`, `scripts/qa-examine.mjs`, `docs/qa/phase5-examine/` | none | Opus 5.5, medium |
| **E2** | Item art: 35 fronts, icons, up to 12 backs, up to 8 document backs | `public/assets/art/items/**` (new), `public/assets/art/plates/docs/*__back.webp`; after E1 merges, the `available` flags in `src/art/items-manifest.ts` | art: none; manifest flip: E1 merged | Antigravity with Google image generation; Haiku 5.5 for the manifest flip |
| **E3** | Hidden-detail and flip-side content for items and documents | `src/data/examine/items.ts`, `src/data/examine/documents.ts` | E1 merged | Opus 5.5, high; Fable 5.2 reviews against `docs/01` to `docs/04` |
| **C1** | Standee shader: scene lighting, rim, grounding, breathing, blink | `src/scenes/CharacterStandees.tsx`, `src/scenes/standee-material.ts`, `src/scenes/standee-lighting.ts` and its test, `src/art/standees-manifest.ts` (`eyes` field and values for the 9 existing images), `scripts/qa-standees.mjs`, `docs/qa/phase5-characters/` | none | Opus 5.5, medium |
| **C2** | The 12 missing standee poses | the 12 new files under `public/assets/art/standees/`; after C1 merges, `src/art/standees-manifest.ts` (remove `sourcePose`, add `eyes`), `src/art/art-files.test.ts` | art: none; manifest: C1 merged | Antigravity with Google image generation; Sonnet 5.5, low for the manifest and test |
| **C3** | Storyboards P05 to P21 | the 20 new files under `public/assets/art/storyboards/`, `src/art/storyboards-manifest.ts` | none | Antigravity with Google image generation; Haiku 5.5 for the flags |
| **B0** | Tier B shared host: world-view contract, slim strip, input, parts, depth of field, model check | `src/puzzles/world/**` (new), `src/puzzles/PuzzleHost.tsx`, `src/engine/runtime/GameViewport.tsx`, `src/engine/graphics/post/PostPipeline.ts`, `src/engine/graphics/post/post-config.ts`, `src/state/settings.ts`, `scripts/verify-puzzle-models.ts` | A1 merged (same host and viewport files) | Opus 5.5, high; Fable 5.2 reviews the contract before B1 and B2 start |
| **B1** | Fuse box in 3D | `src/puzzles/catA_electrical/puzzle_01_victorian_fuse_box/world/**`, `tools/blender/puzzles/puzzle_01.py`, `public/assets/puzzles/puzzle_01.glb`, `docs/qa/phase5-tier-b/puzzle_01/` | B0 merged | Opus 5.5, medium |
| **B2** | Clipper safe in 3D | `src/puzzles/catC_tech2/puzzle_21_clipper_ship_safe/world/**`, `tools/blender/puzzles/puzzle_21.py`, `public/assets/puzzles/puzzle_21.glb`, `docs/qa/phase5-tier-b/puzzle_21/` | B0 merged | Sonnet 5.5, high |
| **B3 to B6** | Powerhouse manifold, dynamo balancer, sheave tensioner, sluice wheel, in that order | same pattern as B1 per puzzle; B6 also needs the Lands End level owner to export basins | B1 and B2 reviewed; B6 after Phase 4 look slices merge | Sonnet 5.5 following B1 as the template; Opus 5.5 for B5 (rope) |

A1, E1 and E2 share no files and can start at once. They are the first three slices to build. C1 and C3 can also start at once (no shared files with any of them); they are listed second only because 5.1 and 5.2 come first in the plan. `tools/blender/puzzles/` is a new subfolder that no current session writes to, but B1 and B2 should start only after the Phase 4 look sessions have merged, so the kit API they import is stable.

Merge order where files are shared: A1 before A2, A3 and B0; E1 before E3 and the E2 manifest flip; C1 before the C2 manifest edit; B0 before B1 and B2.

### 5.2 Briefs for sections 1 and 2

#### Brief A1: tier A puzzle presentation mechanism

```
Objective: Make every puzzle open with a camera push-in to its in-world device, a held and blurred background, and the puzzle panel scaling in from the device, then return the camera on exit. Build exactly what docs/12-phase5-interaction-design.md section 2 specifies.

Context: Shadows of the Golden Gate (Vite, React 19, three.js / react-three-fiber). Read CLAUDE.md and AGENTS.md first. The camera push-in already exists (DualNavController.beginInspection / endInspection, planInspection in src/engine/camera/transitions.ts) but no caller supplies InspectionMeta, so today the camera only turns. PuzzleHost mounts its panel immediately. You are adding the missing metadata, a phase machine, a render hold, and panel timing. Puzzle components, logic.ts files, story hooks and PuzzleComponentProps must not change.

Inputs: docs/12 sections 0 and 2 (2.3 data, 2.4 phases, 2.5 nav modes, 2.6 input rules, 2.7 cost, 2.8 files, 2.9 checks). src/puzzles/PuzzleHost.tsx, src/engine/camera/DualNavController.ts, src/engine/camera/transitions.ts, src/engine/runtime/EngineRuntime.ts (interact at line ~746, syncInspection at ~794, contextFor at ~577), src/engine/runtime/GameViewport.tsx (the useFrame that owns rendering), scripts/qa-level-captures.mjs as the capture pattern.

Definition of done:
1. Files in docs/12 section 2.8 exist. presentation-data.ts has an entry for all 24 PuzzleIds with one default anchor per puzzle hotspot (all 35), frame "plain", panel "wide". device-frames.css contains the structural rules, the three panel presets, the blur classes and the "plain" skin only.
2. Checks A1, A2, A3, A6, A7 and A8 in docs/12 section 2.9 pass. A4 and A5 are run and their reports committed, whatever the counts (tuning is slice A2).
3. A puzzle opens within 1.5 s of activePuzzle being set in every case, including when the planner refuses, in both nav modes, and when a dialogue opens the puzzle.
4. The store can never be left "held" without an activePuzzle (test with zone change, save restore, cinematic start, Second Chance).
5. Stills for puzzle_01, puzzle_09 and puzzle_24 in Free Roam and Classic are in docs/qa/phase5-tier-a/.
6. npm run verify passes.

Stance: Implement the document; do not redesign. If the document contradicts the code, follow the code's existing behaviour, note the contradiction in docs/qa/phase5-tier-a/NOTES.md and keep going. Prefer small pure functions with tests over logic inside React components.

Out of scope: tuning per-puzzle anchors (A2), frame skin artwork (A3), any change to a puzzle component or logic.ts, tier B 3D mechanisms, a real depth-of-field pass, anything under tools/blender/, public/assets/levels/, src/levels/, src/scenes/shared/.
```

#### Brief A2: tune the device anchors

```
Objective: Edit src/puzzles/presentation/presentation-data.ts so the camera frames the real device for every puzzle hotspot.

Context: Slice A1 shipped the mechanism with default anchors (focus = hotspot position, 0.7 m square face, no face normal). Many defaults will frame empty air or fall back to aim-only. Each anchor is an offset from its hotspot plus a face normal and face size; see docs/12 section 2.3.

Inputs: docs/12 sections 2.3 and 2.9. npx tsx scripts/verify-puzzle-presentation.ts (plan report). node scripts/qa-puzzle-presentation.mjs (stills and deviceRect assertions). The level stills under docs/qa/ to find each device. Hotspot positions in ZONE_SCENES.

Definition of done:
1. Check A4: at least 30 of 35 anchors produce a dolly plan; each remaining anchor is listed in docs/qa/phase5-tier-a/NOTES.md with the blocking solid id.
2. Check A5 passes for every anchor that dollies, on laptop and mobile viewports.
3. Each puzzle has its frame id from the comment list in docs/12 section 2.3 and a plateText where the device would carry a maker plate (tokens only).
4. Only presentation-data.ts and docs/qa/phase5-tier-a/ changed. npm run verify passes.

Stance: Measure, do not guess. Change one puzzle, re-run its capture, look at the still, move on. Do not move hotspots or level geometry to make a shot work; report it instead.

Out of scope: any file other than the two owned paths; panel presets other than "wide" unless the still proves no scrollbars at 1280x720 and 390x844.
```

#### Brief A3: device frame skins

```
Objective: Style the six device frames (brass_panel, marble_switchboard, iron_plate, paper_table, crt_glass, plain) in src/puzzles/presentation/device-frames.css so each puzzle panel reads as the face of its in-world device.

Context: The puzzle panel is the existing .nd-puzzle section with data-device-frame and data-panel attributes (slice A1). The background behind it is the blurred, dimmed room. Skins are CSS only: gradients, borders, box-shadows, inset bevels, screw heads as pseudo-elements, and the existing HUD frame variables in src/ui/theme. No new image files over 20 kB in total.

Inputs: docs/12 section 2 (2.3 frame list, 2.7 scrim values). src/ui/hud.css (.nd-puzzle, .nd-hud-frame, theme variables). The per-puzzle styles.css files, to avoid fighting their own backgrounds.

Definition of done:
1. Each skin styles the outer frame, the title plate (header) and the tool tray (footer); the mechanism stage inside is untouched.
2. Text contrast in header and footer is at least 4.5:1 in every skin (state the measured pairs in the commit message).
3. Stills of one puzzle per skin at 1280x720 and 390x844 are in docs/qa/phase5-tier-a/frames/, and no skin adds a scrollbar that was not there with "plain".
4. Only device-frames.css and the stills changed. npm run verify passes.

Stance: Period-accurate and restrained; the frame supports the mechanism and never competes with it. This is an original game: take no motif from any existing game's UI.

Out of scope: puzzle components and their CSS, PuzzleHost markup, new fonts, animated frames.
```

#### Brief E1: examine overlay

```
Objective: Build the item and document Examine overlay specified in docs/12-phase5-interaction-design.md section 1: rotate, zoom, pan, flip, and hidden details, with mouse, touch, keyboard and DualSense, using CSS 3D transforms.

Context: Shadows of the Golden Gate (Vite, React 19). Read CLAUDE.md and AGENTS.md first. Today InventoryTray shows a text card and DetectiveNotebook shows a plate image and body text. There is no item art yet, so the overlay must work with a fallback card. State follows the activeDocumentId precedent in src/state/game-store.ts.

Inputs: docs/12 section 1 (1.3 interaction table and limits, 1.4 data types, 1.5 asset paths, 1.6 state rules, 1.7 files, 1.8 checks). src/ui/InventoryTray.tsx, src/ui/DetectiveNotebook.tsx, src/ui/Hud.tsx, src/ui/common.tsx, src/state/game-store.ts, src/art/standees-manifest.ts (manifest style), src/art/plates/documents-manifest.ts, src/ui/CinematicDirector.tsx (gamepad polling precedent).

Definition of done:
1. Files in docs/12 section 1.7 exist. src/data/examine/items.ts and documents.ts contain a spec for every ItemId and every docId with empty details arrays, sensible shape and sizeCm, and no back. src/art/items-manifest.ts lists every ItemId with available: false and the paths from section 1.5.
2. Checks E1 to E7 in section 1.8 pass. Two sample details (one front at minZoom 1, one back at minZoom 2) exist only in test fixtures, not in shipped data.
3. Esc and Circle close the overlay before the panel, with no edit to src/engine/.
4. With an item whose art is unavailable the overlay shows the sigil card and all controls still work.
5. npm run verify passes.

Stance: Implement the document. Keep all math in examine-math.ts as pure tested functions; the component only wires events to it. Honour settings.reduceMotion.

Out of scope: writing real hidden-detail content (E3), generating art (E2), any WebGL, any save-schema change, granting clues or flags, anything under src/engine/, src/puzzles/, src/levels/, tools/.
```

#### Brief E2: item art

```
Objective: Produce the item art set for the Examine overlay and inventory tray.

Context: 35 inventory items exist as text only (src/contracts/items.ts: displayName and inspectionDescription per item). The game's painted style is set by public/assets/art/portraits/ and public/assets/art/plates/. Asset paths and formats are fixed in docs/12 section 1.5.

Inputs: src/contracts/items.ts, docs/01 to docs/03 for what each object is, docs/12 section 1.5. The existing portraits and plates as style reference.

Definition of done:
1. public/assets/art/items/<itemId>__front.webp (1024x1024, transparent, object in the central 80 percent, lit from upper left) and <itemId>__icon.webp (128x128) exist for all 35 ItemIds, each under 150 kB and 12 kB.
2. __back.webp exists for the items listed as two-sided by slice E3, or, if E3 has not run, for the three ring artifacts, the cufflink, the transit pass, the map half and the microcassette.
3. A contact sheet docs/qa/phase5-examine/items-contact-sheet.jpg shows all fronts on a mid-grey background.
4. After slice E1 is merged: set available: true in src/art/items-manifest.ts for every delivered file; npm run verify passes.

Stance: One consistent hand. Period-correct objects. No text in the image unless the text is on the real object, and then it must match the item description exactly. Original designs only; copy no prop from any existing game.

Out of scope: document plates (they exist), portraits, standees, storyboards, any code beyond the manifest flags.
```

#### Brief E3: hidden details and flip sides

```
Objective: Write the hidden details and back faces for items and documents in src/data/examine/items.ts and documents.ts.

Context: The Examine overlay (slice E1) shows ExamineDetail hot regions on the front or back of an object. Rule from docs/12 section 1.4: details are text only and may restate or sharpen facts that already exist in the item's inspectionDescription, the linked document body, or a clue the story already grants. They never add a fact, a clue, an item or a flag.

Inputs: docs/12 section 1.4. config/characters.json, docs/01 to docs/04, src/contracts/items.ts, src/contracts/clues.ts, src/data/scripts/documents/*.ts, docs/09 panel P09 (the diary inside cover).

Definition of done:
1. At least 20 items and at least 15 documents have one to three details; at least 10 subjects have a back face with at least one detail. Every remaining subject keeps an empty details array.
2. Each detail has a source comment naming the line it restates (file and id). A table docs/qa/phase5-examine/detail-sources.md lists detailId, source, and minZoom.
3. Check E1 passes (unique ids, rects in range, tokens only). npm run verify and npm run verify:story-graph pass with zero diff in story reachability.
4. A list of the backs that need art is handed to slice E2 in docs/qa/phase5-examine/backs-needed.md.

Stance: You are a continuity editor, not a writer of new plot. When unsure whether a line adds a fact, leave it out. Voice matches docs/04.

Out of scope: code changes outside the two data files, new clues, changing any existing description or document text.
```

### 5.3 Briefs for section 4 (characters)

#### Brief C1: lit, breathing, blinking standees

```
Objective: Replace the unlit standee material with the shader specified in docs/12-phase5-interaction-design.md section 4: scene-matched lighting from uniforms, alpha-edge rim light, grounding gradient, vertex breathing, and UV-squash blink.

Context: Characters are camera-facing quads in src/scenes/CharacterStandees.tsx using meshBasicMaterial with toneMapped false, so they glow at night. Staging, caps, talk anchors and the contact decal must not change. No scene light may be added and nothing may cast a shadow.

Inputs: docs/12 section 4 (4.1 technique table with the exact formulas, 4.3 budget, 4.4 files, 4.5 checks). src/scenes/CharacterStandees.tsx, src/art/standees-manifest.ts, src/levels/atmosphere.ts (read only: the resolved atmosphere with ambient, hemisphere, key, lampGlow), the level markers' lights arrays (read only), src/state/settings.ts (reduceMotion), scripts/qa-level-captures.mjs as the capture pattern.

Definition of done:
1. Files in section 4.4 for this slice exist; the lighting and blink math is in standee-lighting.ts as pure functions.
2. Checks C1, C2, C3, C5 and C6 pass. Stills for one day zone, one night outdoor zone (Palace pavilion figure) and one enclosed zone are in docs/qa/phase5-characters/, each with a before still from main.
3. eyes rectangles are set for the existing images where eyes are visible; silhouette characters have none.
4. Per figure: 16 triangles, 1 draw call. npm run verify and npm run verify:gpu pass.

Stance: Subtle. A player should notice that the figure belongs in the room, not that it is animated. If the blink looks wrong on a pose in the still, remove that pose's eyes rectangle and note it.

Out of scope: new pose art (C2), storyboards (C3), staging rules, talk anchors, rigged characters, anything under src/levels/ or src/scenes/shared/.
```

#### Brief C2: the 12 missing poses

```
Objective: Paint the 12 standee poses listed in docs/12 section 4.3 and register them.

Context: 21 poses are staged but only 9 images exist; 12 poses reuse another pose through sourcePose in src/art/standees-manifest.ts. Style and proportions are set by the existing files in public/assets/art/standees/ and public/assets/art/portraits/.

Inputs: docs/12 section 4.3 (format, the pose table), docs/09 section 6 (when and where each pose appears), config/characters.json for each character's look, the same character's existing standee as the reference image.

Definition of done:
1. 12 files named <characterId>__<pose>.webp, 1024x1536, alpha, at most 260 kB, feet on the bottom edge.
2. After slice C1 is merged: each of the 12 manifest entries points at its own file, sourcePose is removed, widthMeters matches the art, eyes is set where eyes are visible. Checks C4 and C7 pass.
3. A contact sheet of all 21 poses at equal scale is in docs/qa/phase5-characters/poses-contact-sheet.jpg.
4. npm run verify passes.

Stance: Same person, same hand. Use the existing standee of that character as the reference for face, build and palette. The hooded figure never shows a face. Original designs only.

Out of scope: portraits, shader work, staging, storyboards.
```

#### Brief C3: storyboards P05 to P21

```
Objective: Produce the 17 missing storyboard panels (20 files with variants) and mark them available.

Context: src/art/storyboards-manifest.ts lists 21 panels; P01 to P04 exist and set the style. Missing panels fall back to fog in cinematics today. Descriptions and art direction are in docs/09 section 5.

Inputs: docs/09 section 5 (shared art direction and the per-panel table), docs/12 section 4.3 (format and the variant rule for P08 and P10), public/assets/art/storyboards/P01 to P04 as style reference, the portraits for faces.

Definition of done:
1. Each file is 2560x1440 WebP, at most 450 kB, subject inside the central 2560x1100 band and the central 1600 px, no text in the image.
2. P08 has __day, __night and a base file; P10 has __monochrome, __color and a base file.
3. available is true for every delivered panel in src/art/storyboards-manifest.ts; check C4 passes; npm run verify and npm run verify:cinematics pass.
4. A contact sheet of P01 to P21 is in docs/qa/phase5-characters/storyboards-contact-sheet.jpg.

Stance: Painterly and cinematic, warm gaslight against cool fog. When a face is uncertain, show the character in silhouette or from behind. Original compositions only.

Out of scope: changing panel ids, descriptions, cinematics data or the Director.
```

### 5.4 Briefs for section 3 (tier B)

#### Brief B0: tier B shared host

```
Objective: Build the shared tier B mechanism from docs/12-phase5-interaction-design.md section 3.1: the WorldPuzzleView contract and registry, the slim host strip, ray-cast and focus-order input, the mount resolver, the shared parts, close-up depth of field on Laptop and Ultra, and the model check script. Prove it with a throwaway test puzzle view, not a real puzzle.

Context: Tier A (slice A1) is merged: puzzles open with a camera push-in, a phase machine and a held, blurred background. Tier B swaps the DOM panel for a 3D mechanism in the main scene, driven by the puzzle's existing reducer, with the DOM panel kept as a fallback. No logic.ts or model.ts may change.

Inputs: docs/12 sections 2 and 3 (3.1 table, 3.5 files, 3.6 checks). src/puzzles/presentation/**, src/puzzles/PuzzleHost.tsx, src/puzzles/catA_electrical/kit/machine.ts (reducer hook and PuzzleLogic), src/engine/runtime/GameViewport.tsx, src/engine/graphics/post/PostPipeline.ts and post-config.ts, docs/06 section 3 (close-up budget).

Definition of done:
1. Files in section 3.5 for the shared part exist. A fixture world view (one knife switch, one handwheel, one gauge) under src/puzzles/world/__fixtures__ passes checks B1, B4 and B5 against a fixture logic module.
2. With no world view registered for a puzzle, behaviour is byte-for-byte tier A (existing tests pass unchanged).
3. Depth of field is on only in the open phase, only on Laptop and Ultra, and the governor can shed it before dropping resolution (extend the existing pressure test).
4. scripts/verify-puzzle-models.ts implements checks B2 and B3 and passes on the fixture model.
5. npm run verify and npm run verify:gpu pass.

Stance: Contract first. Write src/puzzles/world/types.ts and a one-page README in that folder, then stop for review before building the rest. Keep each part a pure function of logic state.

Out of scope: any real puzzle view (B1, B2), level script changes, PZL_ markers in level files, changes to any logic.ts or model.ts.
```

#### Brief B1: fuse box in 3D

```
Objective: Build the in-world 3D view of puzzle 01 (Victorian fuse and knife-switch box) on the tier B host, exactly as described in docs/12 section 3.3, driven by the existing fuseBoxLogic.

Context: The rules, tests and DOM view exist in src/puzzles/catA_electrical/puzzle_01_victorian_fuse_box/. The world view is a second view of the same reducer. The hero model is a standalone .glb built by a Blender Python script and loaded when the puzzle opens.

Inputs: docs/12 sections 3.1, 3.3 (puzzle 01), 3.6. logic.ts and index.tsx of puzzle 01 (the DOM view shows which state drives which visual). src/puzzles/world/README.md and parts. docs/03 puzzle 01. The Blender kit API notes for materials (brass, porcelain, slate, glass).

Definition of done:
1. tools/blender/puzzles/puzzle_01.py builds public/assets/puzzles/puzzle_01.glb deterministically: at most 9k triangles, node names as in section 3.3.
2. Checks B1 to B6 pass for puzzle 01 on Amateur and Master Sleuth.
3. Every action the DOM view can dispatch can be dispatched from the world view with mouse, touch, keyboard and DualSense.
4. logic.ts and logic.test.ts are unchanged (git diff shows no change). npm run verify passes.

Stance: Tactile and readable before pretty. If a control cannot meet the 44 px rule at one framing, add a sub-frame rather than shrinking the rule.

Out of scope: rule changes, the DOM view, other puzzles, level scripts, the Hawthorne level file.
```

#### Brief B2: clipper safe in 3D

```
Objective: Build the in-world 3D view of puzzle 21 (clipper ship safe) on the tier B host, as described in docs/12 section 3.3, calling the existing rotateSafe and seatSafe.

Context: Puzzle 21 keeps its state in React using src/puzzles/catC_tech2/puzzle_21_clipper_ship_safe/model.ts (not a PuzzleLogic object). The world view must use the same two functions and the same initial state.

Inputs: docs/12 sections 3.1, 3.3 (puzzle 21), 3.6. model.ts and index.tsx of puzzle 21. src/puzzles/world/README.md and parts. Slice B1 as the template once it exists.

Definition of done:
1. tools/blender/puzzles/puzzle_21.py builds public/assets/puzzles/puzzle_21.glb: at most 6k triangles, nodes PART_dial, PART_lever, PART_pin_1..3, PART_door and matching HIT_ nodes.
2. Dragging around the dial, the mouse wheel, L1/R1 and touch drag each move the dial exactly one detent per 15 degrees or step; a test replays the three-stage solution through the view and reaches the solved state.
3. Checks B2 to B6 pass. model.ts is unchanged. npm run verify passes.

Stance: The dial is the whole experience: weight, detents, sound and rumble per step matter more than the door.

Out of scope: rule changes, the DOM view, other puzzles, level scripts.
```

## 6. Open decisions for the owner

| # | Question | Recommendation |
| --- | --- | --- |
| D1 | While a puzzle is open, is the room behind it a **held, blurred still** (section 2), or should it keep rendering live (flickering gaslight, drifting fog) behind the panel? | Held still. It is free on every tier and identical on Mobile. Live rendering behind a blur needs a real blur pass that Mobile cannot afford, and nobody watches the room while solving. |
| D2 | May hidden details on examined items **grant clues**, or are they text only? | Text only for this release. Granting clues adds a second route into the story graph that `verify:story-graph` must model, plus a save field. Revisit after the first playtest shows whether players use the view. |
| D3 | Generate **painted art for all 35 items** now (slice E2), which also replaces the two-letter sigils in the tray, or ship the examine view for documents only first? | Generate now. It is the cheapest visible upgrade in the phase, it runs in parallel with all code, and the overlay degrades to the sigil card until each file lands. |
| D4 | Tier B: confirm the **first two** to build are the fuse box (puzzle 01) and the clipper safe (puzzle 21), and that the DOM panel stays as a selectable fallback (default on Mobile)? | Yes to both. They cost least, prove the shared mechanism on a discrete and a continuous control, and the fallback means tier B can ship puzzle by puzzle. Dynamo and powerhouse follow once the shared parts exist. |
| D5 | Characters: accept the **shader blink** (eye region squashed for 120 ms, no extra art), or pay for a painted eyes-closed twin per pose? | Shader blink, with the per-pose off switch. Figures are seen at conversation distance while the portrait carries expression; a painted twin doubles the art job and will not match frame to frame. |

### 6.1 Owner decisions, 2026-11-16

These override anything above that disagrees.

| # | Decision |
| --- | --- |
| D1 | Held, blurred still behind an open puzzle. |
| D2 | Hidden details ship on items and documents and can be examined. They stay text only for this release (no clue, item or flag is granted). |
| D3 | Painted art for all 35 items is generated now. |
| D4 | Tier B starts with the fuse box (puzzle 01) and the clipper safe (puzzle 21); the DOM panel stays as a fallback. |
| D5 | **No character blink of any kind.** Drop the blink row in 4.1, the `eyes` manifest field, the blink schedule, check C2 and the blink clause of check C6. Lighting, rim, grounding and breathing stay. |

## 7. Room left for 5.5 (voice) and 5.6 (rigged characters)

**5.5 Voice and recorded foley.** Nothing here plays sound except through the existing `playCue` and `rumble` props and the sound engine. Tier A adds four cue points (push-in start, panel settle, panel close, return) and tier B parts emit a cue per detent, throw and spark; each is a `SoundCueId` lookup, so recorded foley can replace the synth later with no code change. Examine details are text only and deliberately carry no `SpokenLine`, so the 1,070-line voice batch is unaffected; if details are voiced later, `ExamineDetail` gains an optional `spokenExcerpt` with the usual `lineId` and `voiceMeta`.

**5.6 Rigged characters.** The standee work stays behind the existing seams: `stageCharacters` decides who is where, `standeeTargets` gives the interaction body and head anchor, and `standee-lighting.ts` turns the scene's light into a few values. A rigged character can replace `CharacterQuad` for one `characterId` at a time, reuse the same staging, targets, caps and lighting inputs, and leave the others as standees. The pose names in the manifest double as the animation clip names a rig would need.

## 8. Authoring hotspot visibility

- Add `facing: { normal: [x, y, z], halfAngleDeg: 70 }` to a hotspot on a one-sided object. Point the normal out of the interaction face in the zone’s local coordinates. The engine compares the eye’s horizontal bearing from `position` with that normal. The default half-angle is 70°. The zone origin rotates the normal even when a level marker overrides the hotspot’s position or radius.
- Put `markerPosition` on the visible surface of the object if `position` is inside its collision proxy or offset to tune reach. Sight lines follow the same point the ring uses, including the staged head position for a character. Collision solids and floor supports block the sight line. The last 0.2 m are tolerated at the target. For legacy anchors buried in a coarse prop box, the nearest faces can expose the anchor.
- Check the hotspot facing the object and from its back. In Free Roam, check it inside and outside `interactionRadiusMeters`. In Classic, check that an authored camera can bring it on screen from a clear angle. For a closed door or a stair transition, place the aim on the reachable approach side. Shimmer uses the same visibility rules as picking.
- The shipped Classic camera rail has legacy aim points with no clean view, including some exits on another floor. IDs in `src/engine/camera/legacy-classic-hotspots.ts` retain the legacy Classic interaction while diagnostics report the missing sight line. An authored `facing` or a clear Classic shot retires that fallback. Move the aim point or add an approach shot when revisiting those levels.
