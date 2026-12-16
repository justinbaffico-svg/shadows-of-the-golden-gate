# 14. HUD density options

Status: design note for a future pass, 2026-11-17. No code changes. Source of truth for what exists today: `src/ui/Hud.tsx` and its children (`InventoryTray`, `Toasts`, `TouchControls`, `DialoguePanel`).

## 1. Why

The owner finds the heads-up display cluttered. Ask: a Minimal or Standard HUD setting, plus a quick hide and show. Free-Roam on a 1280x720 laptop is the worst case: a plaque, a lead card, a six-button toolbar, a controls bar, an inventory tray, a focus prompt and a reticle all compete with the room.

## 2. What the HUD shows today

All of it lives in `.nd-hud-layer` (a three-column grid over the viewport) unless noted. Dialogue hides the tray, focus prompt and controls bar already (`inConversation`).

| Element | Component | Shows | Needed to play? |
| --- | --- | --- | --- |
| Location plate | `LocationPlaque` | Zone title, time of day, difficulty, "Test case" tag | No. Orientation only |
| Current lead | `ObjectiveTicker` | Next objective (Amateur only) | Amateur help, not required |
| Button row | `Toolbar` | Navigation switch, Notebook, Phone (2026 only), Map, Menu | Menu and Notebook yes; rest have keys |
| Inventory tray | `InventoryTray` | Item slots, or "Empty" | Yes when holding items; "Empty" is noise |
| Focus prompt | `FocusPrompt` | Verb and target ("Examine ...") | Yes, it is the interaction cue |
| Controls bar | `PromptBar` | Walk, Run, Look, Interact, Switch View, Notebook glyphs | Teaching only |
| Toasts | `Toasts` | Item, clue, lead resolved, note, "Not yet" (4.2 s) | Yes, the only feedback for new information |
| Reticle | `CentreReticle` | Dot and ring in Free-Roam with mouse | Yes in Free-Roam |
| Touch controls | `TouchControls` | Stick hint, chevrons, turn arrows, Inspect, Shimmer | Yes on touch |
| Sleuth cursor | `SleuthCursor` | Controller cursor in menus and close-ups | Yes with controller |
| Bark caption | `BarkCaption` | Subtitles for ambient lines | Governed by Subtitles setting |
| Rotate hint | `.nd-rotate-hint` | Portrait phones only | Situational |

Panels (Notebook, Phone, Map, Settings, Examine, Puzzle, Dialogue) are modal content, not HUD, and are out of scope.

## 3. Proposed levels

New setting `hudDensity: "standard" | "minimal"` in `src/state/settings.ts` (default `standard`, so today's look is unchanged).

| Element | Standard | Minimal |
| --- | --- | --- |
| Location plate | Shown | Appears for 4 s on entering a zone, then fades |
| Current lead | Shown (Amateur) | Hidden; Notebook still has it. Pulses a dot on the Notebook button when the lead changes |
| Button row | All buttons | Menu and Notebook only, icon only, collapsed to the top-right corner |
| Inventory tray | Shown, "Empty" slot shown | Shown only when holding an item; hidden while empty |
| Focus prompt | Shown | Shown (needed) |
| Controls bar | Shown | Hidden after the first minute of play; returns when the input device changes |
| Toasts | Shown | Shown, shorter (2.8 s), single line |
| Reticle, touch controls, sleuth cursor, captions | Shown | Shown (needed) |

Minimal keeps only what is needed to play: reticle, focus prompt, toasts, items you hold, Menu, Notebook, and the controls the device needs.

## 4. Hide-all toggle

| Input | Proposed binding | Free today? |
| --- | --- | --- |
| Keyboard | `U` (for UI), in free, classic and closeup contexts | Yes. Bound keys now: I J P M E Enter Space Tab Esc H W A S D arrows R , . [ ] Shift, plus F (full screen; Flip inside Examine) |
| Controller | `L2 + R2` pressed together | Yes. Every face, shoulder, stick and Create/Options/touchpad button is used in Free-Roam and Classic; L2 and R2 alone only mean "brisk walk" and a simultaneous press has no meaning today |
| Touch | A small ghost "eye" button, 44 px, bottom-left above the stick zone, always visible when the HUD is hidden | Yes |
| Mouse | The same eye button in the toolbar corner | Yes |

Hidden state is session-only (not saved), so a player cannot load a case into an invisible HUD. The Settings entry offers a persisted default for density, not for hidden.

## 5. How hidden elements come back

| Trigger | What returns | For how long |
| --- | --- | --- |
| Press `U` / L2+R2 / tap the eye again | Everything for the chosen density | Until toggled |
| New information (toast, new clue, lead change, item gained) | That toast, plus a pulse on Notebook or the tray | Toast lifetime, then re-hides |
| Looking at an interactable | Focus prompt (never hidden, even when "hidden") | While aimed |
| Mouse reaches a screen edge (cursor free, not pointer-locked) | Toolbar and tray slide in | While hovered, 1.5 s grace |
| Controller or keyboard menu key (Menu, Map, Notebook, Esc) | The matching panel; HUD stays hidden behind it | Panel lifetime |
| Entering a zone | Location plate | 4 s |
| Death, Second Chance, dialogue, cinematic | Their own full-screen UI, unaffected | n/a |

Edge hover cannot work under pointer lock, so key, controller and toast triggers are the primary routes in Free-Roam.

## 6. Accessibility

- The eye button is a real button with `aria-pressed` and a label "Hide interface" / "Show interface". The key and controller binding appear in the Controls hints and in Settings.
- Hiding visually must not hide from assistive tech by default: keep a visually-hidden live region so screen readers still hear toasts and focus prompts.
- Toasts and the focus prompt never disappear under "hidden"; a fully blank screen would strand players with low vision or cognitive load who rely on the cue.
- Respect Reduce Motion: no slide animations, use instant show and hide.
- Keep contrast and 44 px touch targets in Minimal; collapsing must not shrink targets.
- Controller and keyboard focus navigation (`focus-nav.ts`) must skip hidden buttons and restore focus to the eye button after toggling.
- Do not rely on colour alone for the Notebook pulse; add a numeric or shape badge.

## 7. Settings entry

In `SettingsPanel`, section "Navigation & Assists" (or a new "Interface" card): a segmented control "HUD" with `Standard` and `Minimal`, helper text "Hide or show at any time with U, L2 + R2, or the eye button", and a checkbox "Show controls hints" (default on). Follows the existing `nd-segmented` pattern used for Puzzle view. Tests: settings sanitize round trip, element visibility per density, key and gamepad binding, toast never hidden.

Notice also the companion **Text & HUD size** (`uiScale`) setting implemented alongside HUD density (`100% Standard` / `125% Large` / `150% Larger` / `175% TV` / `200% TV XL`, plus `Ctrl/Cmd + = / - / 0` hotkeys): it scales the 2D HUD, dialogue, subtitles, menus, examine captions, and puzzle overlays cleanly for larger or distant monitors (without scaling the 3D WebGL canvas) while keeping HUD plates visible and scrollable at 1280x720 at 200%.

## 8. Size of the work

| Slice | Scope | Rough size |
| --- | --- | --- |
| A | `hudDensity` setting, sanitize, Settings control, density class on `.nd-hud-layer`, CSS to hide per element | 0.5 day |
| B | Hide-all toggle: session state, `U` binding, L2+R2 chord in `InputManager`, eye button, touch placement, focus-nav skip | 1 day |
| C | Recall rules: zone plate timer, Notebook pulse, edge hover, controls bar on device change | 1 day |
| D | Accessibility pass, Reduce Motion, screen reader live region, still captures at 1280x720 and 390x844 | 0.5 day |

Total about 3 days. Slice A alone gives the owner a visibly calmer screen; B is the quick hide and show.
