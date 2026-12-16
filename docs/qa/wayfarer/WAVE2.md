# Wayfarer vehicle polish

The Palace car has 20-sided wheels, a crease pressed into each flank and a dark return inside each fender. Laptop and Ultra add a rolled, three-dimensional arch lip. The full-width tail lens shares a draw call with the warm-white headlamps. Its vertex colour tints the emitted light, so the red survives the Palace night grade. The doors and plates are blank.

| Tier | Car triangles | Change from previous car | Model budget |
|---|---:|---:|---:|
| Mobile | 1,494 | +4 | 1,500 |
| Laptop | 2,770 | +108 | 4,000 |
| Ultra | 2,770 | +108 | Same geometry as Laptop |

Eight samples per side of the shared body cross-section free triangles for the wheels. The original door roundels were removed to meet the badge restriction.

## Cost by Palace zone

These are visible static level triangles from the rebuilt markers. Parentheses give the change from the previous Palace export. The polish adds **zero material draws** in every zone on every tier. Ultra loads every chunk.

| Zone | Mobile | Laptop | Ultra |
|---|---:|---:|---:|
| Lagoon pavilion and kerb | 68,482 (+4) | 161,436 (+108) | 170,124 (+108) |
| Whispering rotunda | 68,780 (0) | 160,874 (-92) | 170,124 (+108) |
| Sub-plinth chamber | 28,920 (0) | 62,973 (0) | 170,124 (+108) |

The captured renderer counters include shadow and postprocessing passes. The level validator measures visible geometry against the per-zone limits. [In-place capture measurements](ingame-wave2.json) · [Isolated model measurements](wave2-tris.json)

## Lands End

The terrace bark describes cruisers gliding through the mist. Both the road and adjacent sidewalk are walkable navigation surfaces. The zone has 5,293 static Mobile triangles free after its props reserve, enough for the car, but the story and kerb conditions rule out a parked vehicle. [Terrace bark](../../../src/data/scripts/act3/barks.ts#L78) · [Road and sidewalk](../../../tools/blender/levels/level_5a_lands_end.py#L321)

## Stills

| Tier | Side | Front three-quarter | Rear three-quarter | Top |
|---|---|---|---|---|
| Mobile | [Side](wave2-mobile-side.jpg) | [Front](wave2-mobile-front34.jpg) | [Rear](wave2-mobile-rear34.jpg) | [Top](wave2-mobile-top.jpg) |
| Laptop | [Side](wave2-laptop-side.jpg) | [Front](wave2-laptop-front34.jpg) | [Rear](wave2-laptop-rear34.jpg) | [Top](wave2-laptop-top.jpg) |

The Palace captures include the daytime pickup point and a close rear view at night. [Day](ingame-wave2-palace-7m-day-laptop.jpg) · [Night](ingame-wave2-palace-6m-rear-night-laptop.jpg) · [Mobile in place](ingame-wave2-palace-15m-front-day-mobile.jpg)

## Verification

All 1,327 tests passed. Two tests hit the five-second timeout on the first concurrent run. The 180-second rerun and a subsequent plain `npm run verify` both passed. GPU verification covered 29 zones. Puzzle model verification, the production build and Blender level checks passed for the Wharf, Lands End, 1907 Cliff House, Palace and Alcatraz. The level checks still report nonfatal geometry and lighting warnings, including 155 at the Palace. [Four-device QA and in-room draw counts](../phase5-tier-b/wave2/README.md)
