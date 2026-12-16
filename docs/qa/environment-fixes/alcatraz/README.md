# Alcatraz environment fixes

All three open treasury chests carry two bullion blocks on every tier. Reusing the existing six boxes costs 72 triangles on Mobile and adds zero triangles on Laptop or Ultra.

| Finding and contact sheet | Measured before | Measured after | Mobile triangles | Laptop triangles | Ultra triangles |
|---|---|---|---:|---:|---:|
| [A01](./A01.webp) Vault bullion | 0 Mobile, 6 Laptop and Ultra | 6 blocks on each tier, each 0.80 by 0.40 by 0.12 m | +72 | 0 | 0 |

Captures use the published camera coordinates and synchronized time and progress on Mobile and Laptop. Both columns were rendered at 1280 by 720. The baseline is local main at `93d2c40`. Triangle deltas count eligible static triangles at the witness, including geometry already present that the zone now shows and any change in lamp-bake subdivision. Ultra draws the whole level. Each row on a level with multiple fixes is measured against the preceding staged export.

## Perimeter replay

The collision walk covered 6 zone, tier and time combinations and 6 matching ring-closure passes. It recorded 14,578 walk views and 1,782 closure views. At the same camera positions on each export, 13,284 horizontal and downward perimeter rays were compared across the two tiers using one time per zone. 0 rays changed from a level surface within 30 m to a distance over 75 m. The distance comparison uses the zone-eligible exported mesh. The contact sheets also include the rendered backdrop and runtime props.
