# Hawthorne House environment fixes

The extended road, sidewalks and three two-storey fronts form a continuous street corner. The capsule limits and street rail keep their original coordinates.

| Finding and contact sheet | Measured before | Measured after | Mobile triangles | Laptop triangles | Ultra triangles |
|---|---|---|---:|---:|---:|
| [H01](./H01.webp) West end of the street | Road ends at X = -17 m, sky at 195.5856 m | Road continues to X = -30 m, road hit at 7.9450 m, three house fronts close the view | -8 | -8 | -8 |

Captures use the published camera coordinates and synchronized time and progress on Mobile and Laptop. Both columns were rendered at 1280 by 720. The baseline is local main at `93d2c40`. Triangle deltas count eligible static triangles at the witness, including geometry already present that the zone now shows and any change in lamp-bake subdivision. Ultra draws the whole level. Each row on a level with multiple fixes is measured against the preceding staged export.

## Perimeter replay

The collision walk covered 20 zone, tier and time combinations and 20 matching ring-closure passes. It recorded 30,166 walk views and 3,828 closure views. At the same camera positions on each export, 13,681 horizontal and downward perimeter rays were compared across the two tiers using one time per zone. 0 rays changed from a level surface within 30 m to a distance over 75 m. The distance comparison uses the zone-eligible exported mesh. The contact sheets also include the rendered backdrop and runtime props.
