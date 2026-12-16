# Phase 5: three missing puzzle devices

Three puzzle hotspots had nothing to push in to (docs/qa/phase5-tier-a/NOTES.md, shot review).
This slice modelled a device at each one, re-tuned their anchors and re-shot them.
`contact-sheet.jpg` shows each device's before push-in, after push-in and an after establishing still.

## Devices

| Puzzle | Hotspot | Device | Where (Blender, metres) | Builder |
| --- | --- | --- | --- | --- |
| 02 | `hotspot_3e_puzzle_substation_sheave_tensioner` | Tensioner control station, about 1890: cast-iron fluted pedestal on a floor plate, gearbox head, oxide-red spoked handwheel, brass-bezelled tension gauge on a stalk. A tension rod rises to a ceiling sheave. From there a wire rope runs north on hangers under the ribs to a corner sheave, then west to a drop sheave with a turnbuckle. A link bar ends on the tensioner rig's last idler axle 10.3 m away. | x 11.5, front of the relay cage (y 0.31 to 0.93), 1.0 m east of the hotspot | `P.tensioner_station` in `level_3_wharf_parts.py`, called in the VAULT chunk |
| 02 | (same) | The cyan LoRa placeholder is now a small modern clip-on transceiver: a matte grey case 9 x 13 cm under the busbar, a stub antenna and one cyan status LED | React prop `parasitic-lora-node` | `WharfStoryProps.tsx` (see "Outside the owned list") |
| 24 | `hotspot_3b_puzzle_midnight_radar_launch` | Small marine radar set, 1960s pattern. A cast pedestal carries the display unit, tilted 55 degrees up toward the apron. It has a round dark-green screen with phosphor range rings, a sweep and three echoes, a brass bezel, a three-sided hood and four knobs. An open-array scanner sits on a short mast amidships of the wheelhouse roof, with a cable run between them. | Aft starboard corner of the charter launch's wheelhouse roof (10.32, 28.54, roof z -0.98). The launch is moored 0.6 m closer to the apron (centreline y 29.1, was 29.7). | `P.radar_set` in `level_3_wharf_parts.py`, in a new `launch` chunk visible from 3a and 3b |
| 17 | `hotspot_5a3_sutro_sluice_drain_channel` | Drain sluice gate, about 1895, salt-rusted. A riveted rusted-steel leaf with three stiffeners sits in channel-iron guides against both trough walls; shut, it stands 0.3 m above the floor. A cast headstock spans the guides. A toothed rack rises from the leaf through the headstock, with a pinion on a cross shaft and a spoked 36-tooth spur wheel. The crank pinion and hand crank (with a ratchet pawl and a brass maker's plate) are carried on a fluted cast pedestal on the inland bank. | Across the stone trough at x 49.6, crank on the inland (-Y) bank at the hotspot | `P.drain_sluice_gate` in `level_5a_lands_end_parts.py`, in a new `cave_sluice` chunk visible from 5a3 only |

Materials are all kit PBR kinds: castIron (several tints), rustedSteel, brass, glass (gauge glass), paintedTimber (gauge dial), and emissive for the radar screen and trace.
No lights were added. No point light changed. No `castShadow` was set.

## Hotspots

None moved. Zone data and hotspot positions are unchanged.
- 3e: the station stands 1.0 m east of the hotspot, still in front of the same busbar rack and inside the hotspot's 2.1 m interaction radius.
  - At the hotspot itself, the west sheave guard starts 1.2 m in front of the cage. That leaves no clear camera position in front of the device: the planner went 83 degrees oblique.
  - At x 11.5 the guard is 2.6 m away.
  - It also keeps clear of the Classic `node_3e_lora_wiretap_closeup` eye at x 11.05. A first try at x 11.4 overlapped it, which changed the `tests/phase6-zone-load.test.ts` snapshot.
- 3b: the radar cannot sit at the hotspot, which is open water below the gangway gap. It sits on the launch's roof about 2.3 m from the hotspot marker. The anchor reaches it through `focusOffset`.
- 5a3: the crank is at the hotspot.

## Anchors (`src/puzzles/presentation/presentation-data.ts`)

| Hotspot | focusOffset | faceNormal (three.js) | faceSize | Note |
| --- | --- | --- | --- | --- |
| 3e sheave tensioner | [1, -0.25, -0.95] | [0, 0, -1] | [0.55, 0.9] | Focus just outside the station's collider, centred between the wheel and the gauge |
| 3b radar launch | [2.06, -0.81, -1.05] | [0, 0.819, 0.574] | [1, 1.15] | Normal matches the 55 degree screen tilt. The face is the whole console: a smaller face puts the frame distance inside the north rail (the eye was not clear, or the rail blocked the sight line). |
| 5a3 drain channel | [0.25, 0.6, -0.75] | [0.52, 0.423, 0.742] | [1.1, 1.3] | Three-quarter view from the inland bank, downstream side. A view square to the bank sees the leaf edge-on behind the gearing. |

Plan report (`plan-report.json`, written by `scripts/verify-puzzle-presentation.ts` and copied here; the tier-a copy was restored unchanged):

| Check | Before (tier-a) | After |
| --- | --- | --- |
| A4 dolly, laptop / mobile / Classic | 34 / 34 / 31 | 34 / 34 / 31 |
| Predicted A5, laptop / mobile | 34 / 34 | 34 / 34 |
| In front of the face, laptop / mobile | 34 / 33 | 34 / 32 |

The one mobile loss is the 3b radar. On a portrait view the frame distance is about twice the laptop one, so an in-front eye would rise above the 1.5 m rise cap. A lower in-front eye has the apron rail on its sight line. The mobile plan is therefore 44 degrees oblique, but A5 still passes (width 0.63).

| Anchor | Laptop off-normal, A5 | Mobile off-normal, A5 |
| --- | --- | --- |
| 3e sheave tensioner | 0 degrees, 0.54 | 15 degrees, 0.39 |
| 3b radar launch | 8.6 degrees, 0.56 | 43.8 degrees, 0.63 |
| 5a3 drain channel | 0 degrees, 0.48 | 0 degrees, 0.46 |

Browser runs (`node scripts/qa-puzzle-presentation.mjs --url http://localhost:5271 --out docs/qa/phase5-devices --modes free --viewports laptop --stills none --quick --anchor-stills --anchor <id>`, laptop 1280 x 720) are in `before/` and `after/`:

| Anchor | Before A5 (height) | After A5 (height) | Settle |
| --- | --- | --- | --- |
| 3e sheave tensioner | 0.42 (framed the cyan box) | 0.54 pass | 421 ms |
| 3b radar launch | 0.47 (framed railings) | 0.56 pass | 374 ms |
| 5a3 drain channel | 0.38 (framed the empty trough) | 0.48 pass | 364 ms |

## Shot rating (laptop push-in)

| Anchor | Before | After | Reason |
| --- | --- | --- | --- |
| 3e sheave tensioner | bad | good | Handwheel, gauge and pedestal face-on and centred, link rod rising behind. The small LoRa clip-on reads as an add-on beside the gauge. |
| 3b radar launch | bad | good | Screen with range rings and sweep, hood, knobs, pedestal and the scanner on its mast all read. The cream apron rail crosses the lower right corner, which shows where the player stands. |
| 5a3 drain channel | acceptable | good | Leaf in its guides, rack, spur wheel, pinion, crank and pedestal all visible from three-quarter. |

Mobile push-in stills were not shot (busy machine); mobile framing comes from the plan report above.

## Establishing stills

These are a scratch Playwright script on the dev level entry, following `scripts/qa-geometry-captures.mjs` (same `?level=&tier=&zone=&time=&eye=&look=&hud=0` and `window.__sotggCapture`). Each uses a hand-placed camera, so one still per device instead of the eight automatic ones. Day, laptop, 1280 x 800, in `after/*-establishing-after.jpg`.

| Still | eye (three.js) | look |
| --- | --- | --- |
| 3e | 14.3, -1.4, -4.6 | 11.1, -1.7, -0.4 |
| 3b | 11.6, 1.75, -26.0 | 10.6, -0.5, -29.2 |
| 5a3 | 52.5, 1.3, -22.0 | 49.6, 0.2, -25.0 |

Rendered frame counts at those cameras (after only; these include the shadow pass on laptop):

| Still | Laptop tris / draws | Mobile tris / draws |
| --- | --- | --- |
| 3e | 98,749 / 86 | 58,151 / 46 |
| 3b | 168,647 / 104 | 44,597 / 25 |
| 5a3 | 12,800 / 41 | 8,044 / 17 |

## Triangle and draw counts per zone (static, `check_level.py`, visible chunks)

Before is `main` at 13ee128. After is this branch. The format is triangles / draw calls, with the zone's max (budget minus props reserve) in brackets. Ultra counts the whole level.

| Zone | Tier | Before | After | Change |
| --- | --- | --- | --- | --- |
| 3a cable turnaround | mobile | 46,248 / 35 | 46,896 / 38 | +648 / +3 (radar) (max 69,000 / 64) |
| | laptop | 92,674 / 57 | 93,782 / 63 | +1,108 / +6 (max 167,000 / 122) |
| | ultra | 172,312 / 109 | 175,562 / 119 | +3,250 / +10 (max 370,000 / 216) |
| 3b pier 43 boardwalk | mobile | 46,248 / 35 | 46,896 / 38 | +648 / +3 (max 69,000 / 64) |
| | laptop | 92,674 / 57 | 93,782 / 63 | +1,108 / +6 (max 167,000 / 122) |
| | ultra | 172,312 / 109 | 175,562 / 119 | +3,250 / +10 (max 370,000 / 216) |
| 3c penny arcade | mobile | 57,542 / 44 | 57,542 / 44 | 0 |
| | laptop | 110,220 / 70 | 110,226 / 70 | +6 (lamp-bake face split near the moved launch) |
| 3d chandlery office | mobile | 61,828 / 45 | 61,828 / 45 | 0 |
| | laptop | 122,078 / 73 | 122,084 / 73 | +6 (same) |
| 3e cable sheave vault | mobile | 57,580 / 46 | 59,310 / 48 | +1,730 / +2 (station) (max 62,000 / 58) |
| | laptop | 110,286 / 75 | 112,434 / 79 | +2,148 / +4 (max 147,000 / 110) |
| | ultra | 172,312 / 109 | 175,562 / 119 | +3,250 / +10 (max 320,000 / 193) |
| 5a1, 5a2 | mobile, laptop | | unchanged | 0 (the gate is in its own chunk) |
| 5a3 basalt sea cave | mobile | 6,580 / 15 | 7,712 / 17 | +1,132 / +2 (sluice gate) (max 45,000 / 42) |
| | laptop | 9,610 / 18 | 12,146 / 23 | +2,536 / +5 (max 107,000 / 82) |
| | ultra | 158,301 / 74 | 160,837 / 79 | +2,536 / +5 (max 230,000 / 143) |

React props reserve (`src/data/zone-props-reserve.json`, regenerated with `npm run export:props-reserve`): `zone_3e_cable_sheave_vault` +24 triangles and +2 draw calls on every tier (the LoRa node is now a case, an antenna and an LED). No other zone changed.

Point lights: unchanged on every tier. `npm run verify:gpu` passes (29 of 29 zones).

## check_level.py

Both levels pass with no errors.

| Level | Warnings before | Warnings after |
| --- | --- | --- |
| level_3_wharf | 325 (d2 219, d12 93, d5 9, d11 1, d4 1, d7 1, d8 1) | 325, same split |
| level_5a_lands_end | 245 (d11 110, d2 108, d5 16, d12 10, d4 1) | 245, same split |

Two coplanar failures came up during the work and were fixed in the builders: the rack pinion's sides were 5 mm from the rack's sides, and the guide foot flanges were 5 mm from the guide webs (5a3). The sheave hanger bars were 5 mm from the sheave faces (3e).

## Outside the owned list

- `src/scenes/loc3_wharf/WharfStoryProps.tsx`: the brief asks for the cyan box to be restyled, and it is a React prop rather than level geometry. The edit covers the `parasitic-lora-node` group (three meshes in place of one) and the `VAULT_TIER` triangle and draw-call counts. It sits at the same spot on the rack, so `hotspot_3e_item_rogue_lora_transceiver` still lines up.

## Re-run

1. `tools/blender/build-level.sh level_3_wharf` and `tools/blender/build-level.sh level_5a_lands_end`, then `npm run export:props-reserve`.
2. `npx tsx scripts/verify-puzzle-presentation.ts`. Copy `docs/qa/phase5-tier-a/plan-report.json` here, then restore the tier-a copy.
3. `npx vite --port 5271 --strictPort`, then the `qa-puzzle-presentation.mjs` command above, once per anchor.
