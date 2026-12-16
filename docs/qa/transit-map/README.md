# Final Option B: peninsula, city streets and reveal states

Approved visual direction: 2026-11-17. This is the version the user approved after requesting a recognizable peninsula, more roads and parks, and neighbouring Sutro Baths / Cliff House sites.

## Deliverables

| File in public/assets/art/plates/ | Bytes |
|---|---:|
| sf-transit-map.webp | 594,210 |
| sf-transit-map__sketch.webp | 593,898 |
| sf-transit-map__undiscovered.webp | 588,766 |

All three files are 1600 × 900 and below 600,000 bytes. The two reveal states are edits of the approved full-colour painting, with changes restricted by the supplied masks. A canonical 80-colour background is copied pixel-for-pixel into every file. Reveal patches use dedicated palettes (64 colours for sketch / 128 for fog) to improve local linework and gradients. All three WebPs use lossless encoding; the preceding palette reduction is lossy relative to the original painting. The full-resolution source is retained in full-colour-source.png.

## Measured pins

Origin is top left. Radii conservatively contain all four corners of the annotated destination bounds. They are containment circles, not suggested click-target sizes. The houses exclude Alamo Square’s broad lawn, Fort Point excludes the bridge, the Presidio excludes its surrounding forest, and Cliff House excludes the natural bluff. Palace includes its lagoon; Alcatraz includes its island.

| # | Destination | Landmark ID | x | y | Radius |
|---|---|---|---:|---:|---:|
| 1 | Alamo Square / Painted Ladies | loc_1_victorian | 1065 | 677 | 210 |
| 2 | Fort Point | loc_4_fort_point | 375 | 235 | 90 |
| 3 | The Presidio | loc_2_presidio | 620 | 378 | 160 |
| 4 | Palace of Fine Arts | loc_6_palace_fine_arts | 950 | 350 | 165 |
| 5 | Fisherman's Wharf / Pier 43 | loc_3_wharf | 1335 | 365 | 255 |
| 6 | Alcatraz | loc_7_alcatraz | 1310 | 145 | 180 |
| 7 | Lands End / Sutro Baths ruins | loc_5a_cliff_ruins | 130 | 550 | 85 |
| 8 | Cliff House, 1907 | loc_5b_1907_cliff_house | 210 | 575 | 115 |

Machine-readable: [coordinates.json](coordinates.json) and [coordinates.csv](coordinates.csv). The JSON also includes bounds and candidate 260 × 70 label rectangles.

## Spacing and alignment

- **Deliberate exception:** Sutro Baths and Cliff House are 83.815 px apart. The user explicitly preferred their neighbouring coastal geography over the original 220 px minimum. Their artwork and pin centres remain distinct; label rectangles are staggered to the right.
- All other 27 centre pairs meet 220 px. The closest is 221.416 px (Alcatraz / Wharf).
- Minimum centre margins: left 130, right 265, top 145, bottom 223 px. All pass. Sutro’s x=130 sits exactly on the minimum left margin.
- Annotated landmark bounds stay outside the top 90 px and bottom 110 px interface strips. Environmental bridge, terrain, parks and border extend into those strips.
- Both delivered WebPs have **zero changed pixels outside their respective landmark edit masks** compared with the delivered full-colour WebP. Alamo Square / house region and the checked Golden Gate Park interior have **zero changed pixels** in both variants.
- Coast, street grid, park paths, ordinary neighbourhood buildings, compass and border outside the reveal masks remain exactly identical. Fog intentionally overlays geography immediately around destinations; pencil edits redraw the architectural features inside their original footprints. This is pixel registration, not a claim that pencil linework duplicates every original architectural stroke.
- Eight label rectangles are non-overlapping and remain inside the UI-safe area. They are placement candidates on the approved denser city terrain; some cross faint streets and neighbourhood detail. An in-game label-background treatment was not implemented.

See [sheet.jpg](sheet.jpg) for the original map and three final versions, with numbered centres on the full-colour panel. [layout.jpg](layout.jpg) adds containment circles and candidate label rectangles. Difference images amplify RGB differences 3×; unchanged pixels are black. [qa.json](qa.json) records all 28 distances and exact decoded-pixel counts.

To repeat checks with Pillow and NumPy installed:

    python3 docs/qa/transit-map/verify.py

## Preserved versions and provenance

Option A, its reveal states, its coordinates and its original QA are preserved under [option-a/](option-a/). The three archived Option A WebPs remain byte-identical to the prior exports.

Created using the built-in imagegen tool. [prompts.json](prompts.json) records the approved geography edit and the reveal edits. Geographic reference links: [NPS’s Golden Gate map](https://home.nps.gov/goga/planyourvisit/upload/GOGA-MAP2-508.pdf) and [NPS’s Lands End information](https://www.nps.gov/goga/planyourvisit/upload/LE_Pad_Map508.pdf); this remains original stylized art, not a traced map or a geographically calibrated projection.

Native generator resolution remains 1672 × 941. The retained 3200 × 1800 working master is an upscale, not native artwork at that resolution.

No files under src/, tools/ or config/ changed. Existing game pins/routes still use the old coordinates and require a separate integration change. Work is saved on codex/transit-map-redesign; no merge or push.
