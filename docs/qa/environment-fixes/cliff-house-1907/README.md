# Cliff House 1907 environment fixes

A shared chunk holds the furnished parlor in view of the turret stair. Common materials are batched across the doorway to preserve draw-call headroom. Far cypress roots use the actual terrain faces. The east-walk ridge retains its uphill diagonal.

| Finding and contact sheet | Measured before | Measured after | Mobile triangles | Laptop triangles | Ultra triangles |
|---|---|---|---:|---:|---:|
| [C01](./C01.webp) Furnished parlor across the stair boundary | Parlor floor at 10.2664 m changes to shell at 41.5316 m | Same parlor floor at 10.2664 m on both sides | +12,632 | +22,586 | -8,062 |
| [C02](./C02.webp) Cypress on the headland | Sampled roots 1.585 to 2.386 m above rendered headland | Sampled roots embedded 0.147 to 0.760 m | 0 | 0 | 0 |

Captures use the published camera coordinates and synchronized time and progress on Mobile and Laptop. Both columns were rendered at 1280 by 720. The baseline is local main at `93d2c40`. Triangle deltas count eligible static triangles at the witness, including geometry already present that the zone now shows and any change in lamp-bake subdivision. Ultra draws the whole level. Each row on a level with multiple fixes is measured against the preceding staged export.

C01 uses the nearest exported surface along the centre ray at eyes 0.746 m apart. C02 measures the lowest sampled trunk vertices against the headland.

## Perimeter replay

The collision walk covered 6 zone, tier and time combinations and 6 matching ring-closure passes. It recorded 21,120 walk views and 2,500 closure views. At the same camera positions on each export, 19,200 horizontal and downward perimeter rays were compared across the two tiers using one time per zone. 0 rays changed from a level surface within 30 m to a distance over 75 m. The distance comparison uses the zone-eligible exported mesh. The contact sheets also include the rendered backdrop and runtime props.
