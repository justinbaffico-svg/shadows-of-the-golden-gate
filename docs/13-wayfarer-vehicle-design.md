# 13. Wayfarer vehicle design

Status: design, 2026-11-17. Replaces the boxy `autonomous_van` in `tools/blender/levels/palace_parts.py` with a shared, properly shaped Wayfarer robotaxi used wherever the story shows one.

## 1. Intent

The Wayfarer is the game's driverless ride service and appears in storyboards P03, P04, P06 and P15, in several barks, and as a parked car at the Palace kerb. The 3D model today is two bevelled boxes with a puck on top. It should read at a glance as a sleek electric crossover fitted out as a robotaxi: the kind of car that fills San Francisco streets, low nose, long wheelbase, fast roofline, a sensor dome on the roof and small sensor pods at the corners.

Originality rule: the model is the game's own design. It takes the general type (compact electric crossover with a roof sensor dome) and nothing specific from any real car or operator: no badge, no grille shape, no lamp signature, no livery, no lettering copied from a real vehicle. The name on the car is never painted; the only mark is the Wayfarer compass-rose roundel described in section 5.

Reference inside the repo: `public/assets/art/storyboards/P03_wayfarer_cresting_steiner.webp` shows the intended character (white body, glass roofline, roof sensor array, cyan running light).

## 2. Proportions

Local frame: +X forward, +Y left, +Z up, origin on the ground at the midpoint between the axles.

| Measure | Value |
| --- | --- |
| Overall length | 4.68 m (nose at x = +2.36, tail at x = -2.32) |
| Body width | 1.90 m (mirrors add 0.11 m each side) |
| Roof height | 1.565 m; top of sensor dome 1.86 m |
| Wheelbase | 2.99 m (axles at x = +1.495 and x = -1.495) |
| Wheel | radius 0.37 m, tyre width 0.25 m, track 1.64 m (wheel centres at y = plus or minus 0.82) |
| Ground clearance | 0.20 m at the sill |
| Front overhang / rear overhang | 0.865 m / 0.825 m |

What makes it stop looking like a box, in order of importance:

1. Cab-forward stance: the windscreen base sits only 0.55 m behind the front axle, and the hood is short and falls toward the nose.
2. A roofline that is one continuous arc: it peaks just behind the front seats and falls all the way to a high tail, with no flat roof and no upright rear.
3. Tumblehome: the glasshouse leans in about 18 degrees, so the roof is 0.40 m narrower than the body.
4. A beltline that rises toward the rear, with a wider shoulder over the rear wheel (the haunch).
5. Real wheel arches with dark liners, and wheels that sit flush with the body side.
6. Rounded plan view: the nose and tail corners are pulled in, never square.

## 3. Body: a lofted shell, not boxes

Build the body as a loft through cross-section stations along X, in a new helper (section 7). Each station gives the lower body section; the glasshouse is a second loft sitting on the beltline.

### 3.1 Lower body stations

`z_bot` underside, `z_top` top of the lower body at that station (hood, beltline or deck), `hw` half-width at the widest point, `hw_top` half-width at `z_top`. Each section is a rounded shape: vertical side from `z_bot + 0.10` to the shoulder at about 70 percent of the height, then rolling in to `hw_top`, with a 0.10 m tuck-under radius at the sill.

| Station x | z_bot | z_top | hw | hw_top | Note |
| --- | --- | --- | --- | --- | --- |
| +2.36 | 0.34 | 0.74 | 0.55 | 0.50 | nose tip, rounded in plan |
| +2.22 | 0.24 | 0.84 | 0.80 | 0.72 | |
| +1.95 | 0.20 | 0.92 | 0.92 | 0.82 | |
| +1.495 | 0.20 | 0.99 | 0.95 | 0.84 | front axle, fender crown |
| +0.95 | 0.20 | 1.04 | 0.95 | 0.84 | windscreen base (cowl) |
| 0.00 | 0.20 | 1.06 | 0.95 | 0.84 | beltline starts rising |
| -0.90 | 0.20 | 1.10 | 0.95 | 0.84 | |
| -1.495 | 0.20 | 1.15 | 0.965 | 0.85 | rear axle, haunch (widest point) |
| -1.95 | 0.22 | 1.17 | 0.92 | 0.80 | |
| -2.22 | 0.30 | 1.13 | 0.80 | 0.70 | |
| -2.32 | 0.40 | 1.06 | 0.62 | 0.56 | tail, rounded in plan |

Use at least 10 points around each half section on Laptop and 6 on Mobile, mirrored across Y, smooth shaded with hard edges only at the sill and the wheel-arch lips.

### 3.2 Glasshouse and roof

Side profile of the roof centre line (x, z): windscreen base (+0.95, 1.04), header (+0.12, 1.50), peak (-0.35, 1.565), (-1.20, 1.52), roof trailing edge with a 40 mm spoiler lip (-1.88, 1.42), rear glass foot (-2.16, 1.15).

Half-width at the beltline 0.84, at the roof 0.64 between the header and x = -1.20, narrowing to 0.58 at the spoiler. That gives the tumblehome.

Materials: the glasshouse is one dark glass surface (windscreen, side glass and rear glass read as a continuous band). On top of it:

- A body-colour roof panel from the header to the spoiler, inset 0.06 m from the glass edge each side, so a line of dark glass shows along the roof rail.
- A-pillars and C-pillars as body-colour strips 0.07 m wide following the screen and rear-glass edges. B-pillars are black (part of the glass). No pillar on Mobile except the A-pillar.

### 3.3 Wheel arches and wheels

- Arch: a dark liner (near-black, rough) half-disc of radius 0.44 m centred on each wheel, set 8 mm proud of the body side so it never z-fights, with a body-colour lip ring 30 mm wide around it (Laptop). On Mobile the liner alone.
- Wheel: tyre as a lathe with a rounded shoulder, radius 0.37; rim face recessed 20 mm with a five-spoke aero cover (Laptop: five flat spokes as thin prisms; Mobile: a flat disc in a lighter grey). The outer tyre face sits 10 mm inside the body side.

### 3.4 Details (Laptop tier unless noted)

- Headlamps: slim, 0.44 m long by 0.07 m tall, wrapping the front corners at z = 0.80, emissive warm white (Mobile too).
- Running light: a thin cyan emissive line across the nose at z = 0.70 linking the lamps (Mobile too; it is the car's face).
- Tail lamp: one full-width emissive red bar, 40 mm tall, at z = 1.04 across the tail (Mobile too).
- Lower fascia front and rear, and a 0.12 m sill band, in dark grey, to lighten the body visually.
- Door seams as 6 mm dark inset strips: two doors per side, cut lines at x = +0.95, -0.25 and -1.35, running from sill to beltline.
- Flush door handles: 0.16 by 0.03 m dark slots under the beltline.
- Mirrors: small teardrop housings on short stalks at the A-pillar base.
- Charge-port door outline on the left front fender.

## 4. Robotaxi sensor suite

This is what makes it a Wayfarer and not a parked car.

| Part | Where | Shape |
| --- | --- | --- |
| Roof plinth | centred at x = -0.25 on the roof | body-colour pad 0.56 by 0.40 by 0.05 m, edges rounded, following the roof arc |
| Main dome | on the plinth | cylinder radius 0.15, height 0.22: lower third body colour, a dark glass band 0.09 m tall, a satin dark cap with a slight crown. A thin cyan emissive ring under the cap (Mobile too). |
| Camera ring | around the plinth | six small dark lenses facing outward (Laptop) |
| Front corner pods | on the front fenders, x = +1.72, y = plus or minus 0.90, z = 0.90 | short stalk and a drum radius 0.06, height 0.10, dark glass band |
| Rear corner pods | on the rear quarters, x = -1.92, y = plus or minus 0.88, z = 1.08 | same |
| Nose pod | centre of the nose at z = 0.60 | flush dark oval 0.18 by 0.08 m |
| Tail pod | centre of the tail above the lamp bar | drum radius 0.05 on a 0.06 m stalk |
| Roof rear bar | across the roof at x = -1.55 | low dark bar 0.9 m wide, 0.04 m tall, with two lens bumps |

On Mobile keep: plinth, dome with its ring, and the four corner pods as plain drums.

## 5. Colour and marks

- Body: warm pearl white, hex `ece9e2`, as car paint (section 7 on the material).
- Lower fascia, sill band, arch liners, sensor housings: charcoal `2b2d30`.
- Glass: the kit's `glass`, dark.
- Accent: Wayfarer cyan, the same emissive cyan the Palace pick-up signs use.
- Mark: a compass-rose roundel 0.22 m across on each front door, drawn as geometry (an 8-point star inside a ring) in cyan on a charcoal disc, 4 mm proud. No lettering anywhere on the car, no number plate text (plates are blank charcoal rectangles).

## 6. Budget

| Tier | Triangles per car | Draws |
| --- | --- | --- |
| Mobile | at most 1,500 | merged into the level chunk; adds no draw call beyond the materials it introduces |
| Laptop adds | at most 2,500 more (4,000 total) | same |
| Ultra | same as Laptop | |

Each placement must fit its zone's per-zone budget in `src/data/zone-graphics-budgets.json`, which is not edited. No lights are added: lamps and rings are emissive materials only.

## 7. Implementation notes for the builder

- New shared module `tools/blender/sotgg_vehicles.py` (the existing kit files are not edited) with `wayfarer(T, at, yaw, ...)` returning the collision bounds, built from a small `_p_loft(stations)` helper that returns a bmesh piece for `Geo.add(..., soft=True)`. `palace_parts.autonomous_van` is removed and its one caller switched.
- Car paint: the kit's `paintedTimber` is too matte for a car. Prefer a new PBR kind `carPaint` (roughness about 0.30, metal 0.0, no visible grain) added the same way the `siding` kind was added, if that can be done without disturbing other kinds; otherwise use the smoothest existing kind and say so.
- Placements: replace the Palace kerb van (zone 6a). Then check the three other places where a bark or cutscene describes a Wayfarer physically present (the Lands End terrace kerb, the Wharf cable turnaround stall, the Hawthorne street outside 714) and add a car where the text has one standing there, there is kerb space clear of the walkable area and hotspots, and the zone has triangle headroom. Report each place with the decision.
- Collision: one box per car as today, plus a camera-safe stand point is not needed (no puzzle on the car).

## 8. Acceptance

| # | Check |
| --- | --- |
| V1 | Side, front three-quarter, rear three-quarter and top stills of the car alone on a neutral ground, Mobile and Laptop tiers, in `docs/qa/wayfarer/`. In the side view the roof is a continuous arc with no flat run longer than 0.6 m and no vertical tail. |
| V2 | In the top view the nose and tail corners are rounded and the roof is visibly narrower than the body. |
| V3 | Triangle counts within section 6; `check_level.py` passes for every level touched with no new errors; `npm run verify:levels` and `npm run verify:gpu` pass. |
| V4 | An in-game still at each placement, day and night, shows the car reading as a car at 15 m and its lamps and cyan ring visible at night. |
| V5 | No lettering, badge or plate text anywhere on the model. |
