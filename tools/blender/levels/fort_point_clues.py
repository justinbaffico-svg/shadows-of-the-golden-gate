"""Fort Point clue geometry (level_4_fort_point). Blender world metres, Z up.

Story nodes (`highlight=True`) survive the export as their own glb nodes, so the runtime can show and
hide each one: FortColumbiadStowed, FortColumbiadSighted, FortMagazineRigKit, FortDropBarScuffs.
Everything else here is static dressing for the lines that name it (docs: Fort Point survey, Lane 1).
"""

import math

import bmesh
from mathutils import Matrix, Vector

import sotgg_kit as K

IRON = "castIron"
BRASS = "brass"
GRANITE = ("concrete", "aaa69c")
QUOIN_OAK = ("varnishedWood", "a07a50")     # the quoin item's oak (the React quoins use the same colour)
KIT_WOOD = ("varnishedWood", "6a4a30")
KIT_LINEN = ("linen", "8a7a62")             # sheepskin sponge head
ROPE = ("linen", "c8b890")
SCUFF = ("castIron", "c8c2b6")              # iron scraped bright
BLOOM = ("stucco", "ece8dc")                # saltpetre crystals
WIRE_TINT = (0.89, 0.55, 0.38)              # copper, as a multiplier on the brass material


def tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def rx(a):
    return Matrix.Rotation(a, 4, "X")


def ry(a):
    return Matrix.Rotation(a, 4, "Y")


def rz(a):
    return Matrix.Rotation(a, 4, "Z")


def rod(g, p0, p1, r, material, segments=6, color=None):
    """Straight round bar from p0 to p1, ends capped."""
    a, b = Vector(p0), Vector(p1)
    length = (b - a).length
    rot = (b - a).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    g.lathe([(0.0, 0.0), (r, 0.0), (r, length), (0.0, length)], (0, 0, 0), material, segments=segments,
            M=tr(*a) @ rot, color=color)


def path(g, points, r, material, segments=6, color=None):
    """One continuous round bar through `points`, mitred at the bends and capped at both ends."""
    pts = [Vector(points[0])]
    for p in points[1:]:
        if (Vector(p) - pts[-1]).length > 0.006:     # a near-duplicate point would kink the mitre
            pts.append(Vector(p))
    dirs = [(b - a).normalized() for a, b in zip(pts, pts[1:])]
    frame = dirs[0].to_track_quat("Z", "Y")
    u = frame @ Vector((1.0, 0.0, 0.0))
    bm = bmesh.new()
    rings, previous = [], dirs[0]
    for i, p in enumerate(pts):
        d = dirs[min(i, len(dirs) - 1)] if i == 0 or i == len(pts) - 1 else (dirs[i - 1] + dirs[i]).normalized()
        u = previous.rotation_difference(d) @ u
        previous = d
        v = d.cross(u).normalized()
        grow = 1.0 if i in (0, len(pts) - 1) else 1.0 / max(0.85, d.dot(dirs[i]))
        rings.append([bm.verts.new(p + (u * math.cos(2 * math.pi * k / segments) + v * math.sin(2 * math.pi * k / segments)) * r * grow)
                      for k in range(segments)])
    for a, b in zip(rings, rings[1:]):
        for k in range(segments):
            j = (k + 1) % segments
            bm.faces.new((a[k], a[j], b[j], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    g.add(bm, material, color=color)


def torus(g, radius, tube, material, M, segments=14, sides=4, color=None):
    """A real ring with a hole (a lathe profile would cap it), lying in the XY plane before `M`."""
    bm = bmesh.new()
    rings = []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        ring = []
        for j in range(sides):
            p = 2 * math.pi * j / sides + math.pi / sides
            d = radius + tube * math.cos(p)
            ring.append(bm.verts.new((d * math.cos(a), d * math.sin(a), tube * math.sin(p))))
        rings.append(ring)
    for i in range(segments):
        r0, r1 = rings[i], rings[(i + 1) % segments]
        for j in range(sides):
            k = (j + 1) % sides
            bm.faces.new((r0[j], r1[j], r1[k], r0[k]))
    g.add(bm, material, M, color=color)


# ============================================================================ the roof Columbiad, two poses


def columbiad_boxes(pivot, facing_deg, barrel_len=2.7):
    """The two collision boxes columbiad() emits for this pose, as (carriage (lo, hi), barrel (lo, hi))."""
    M = tr(*pivot) @ rz(math.radians(facing_deg))
    return (K._aabb(M, -0.55, -1.5, 0.0, 0.55, 0.9, 1.2), K._aabb(M, -0.45, 0.9, 0.0, 0.45, barrel_len - 0.15, 2.2))


def columbiad_colliders(name, pivot, facings, barrel_len=2.7):
    """One carriage and one barrel solid that cover every pose in `facings` (the solids are static,
    the two gun nodes are not)."""
    per_pose = [columbiad_boxes(pivot, f, barrel_len) for f in facings]
    for k, part_name in enumerate(("carriage", "barrel")):
        lo = [min(p[k][0][i] for p in per_pose) for i in range(3)]
        hi = [max(p[k][1][i] for p in per_pose) for i in range(3)]
        K.col_box(f"{name}_{part_name}", *lo, *hi)


# Barrel underside under the breech, gun frame (y along the bore from the pivot, z up) at +7.5 degrees:
# the profile ring 0.75 m behind the trunnion (radius 0.38) is where the upper quoin bears.
SEAT_Y, SEAT_Z = -0.844, 0.975
QUOIN_FRONT = -0.55
TAN_5, TAN_25 = math.tan(math.radians(5.0)), math.tan(math.radians(2.5))
LOWER_THIN, UPPER_THIN = 0.045, 0.040
LOWER_REAR, UPPER_REAR = -1.14, -1.09


def quoin_bed_top():
    """Height of the stool bed that puts the stacked 5 + 2.5 degree quoins 3 mm into the breech."""
    run = QUOIN_FRONT - SEAT_Y
    return SEAT_Z + 0.003 - (LOWER_THIN + UPPER_THIN + run * (TAN_5 + TAN_25))


def _quoins(g, M):
    """The two oak elevation quoins on the bed: 5 degrees below, 2.5 degrees on top, thick ends to
    the rear, each with an iron staple and ring pull on that face."""
    bed = quoin_bed_top()

    def lower_top(y):
        return bed + LOWER_THIN + (QUOIN_FRONT - y) * TAN_5

    def upper_top(y):
        return lower_top(y) + UPPER_THIN + (QUOIN_FRONT - y) * TAN_25

    g.prism([(QUOIN_FRONT, bed), (LOWER_REAR, bed), (LOWER_REAR, lower_top(LOWER_REAR)), (QUOIN_FRONT, lower_top(QUOIN_FRONT))],
            (-0.17, 0, 0), (0, 1, 0), (0, 0, 1), (0.34, 0, 0), QUOIN_OAK, M, color=(0.72, 0.66, 0.60))
    g.prism([(QUOIN_FRONT, lower_top(QUOIN_FRONT)), (UPPER_REAR, lower_top(UPPER_REAR)), (UPPER_REAR, upper_top(UPPER_REAR)),
             (QUOIN_FRONT, upper_top(QUOIN_FRONT))], (-0.15, 0, 0), (0, 1, 0), (0, 0, 1), (0.30, 0, 0), QUOIN_OAK, M)
    # ring pulls: a strap across the face holding a ring that hangs just proud of it
    for y_face, z_strap, radius in ((LOWER_REAR, bed + 0.072, 0.032), (UPPER_REAR, lower_top(UPPER_REAR) + 0.047, 0.022)):
        g.box((-0.022, y_face - 0.012, z_strap - 0.008), (0.022, y_face, z_strap + 0.008), IRON, M)
        torus(g, radius, 0.007, IRON, M @ tr(0.0, y_face - 0.014, z_strap - radius + 0.002) @ rx(math.pi / 2),
              segments=12, sides=4)


def columbiad_gun(name, pivot, facing_deg, elevation_deg, quoins, rail_r=2.8, barrel_len=2.7):
    """The roof 10-inch Columbiad as one story node (the traverse rails stay in the static deck).
    Same carriage and barrel as fort_point_parts.columbiad, plus: flat 0.28 m trunnion end bosses (the
    foundry stamp sits on the -X one), a brass bore-sight that elevates with the barrel, and the quoin
    stool bed. `quoins=True` seats the two elevation quoins on the bed."""
    g = K.Geo()
    px, py, pz = pivot
    M = tr(px, py, pz) @ rz(math.radians(facing_deg))
    th = 1.45
    for sx in (-0.42, 0.42):
        g.box((sx - 0.07, -rail_r - 0.05, 0.12), (sx + 0.07, 0.35, 0.32), IRON, M, bevel=0.01, segments=1)
    g.box((-0.5, -0.25, 0.1), (0.5, 0.25, 0.34), IRON, M)
    g.box((-0.5, -rail_r + 0.1, 0.12), (0.5, -rail_r + 0.35, 0.32), IRON, M)
    for sx in (-0.42, 0.42):
        g.lathe([(0.0, -0.05), (0.13, -0.05), (0.13, 0.05), (0.0, 0.05)], (0, 0, 0), IRON, segments=10,
                M=M @ tr(sx, -rail_r, 0.13) @ ry(math.pi / 2))
    for sx in (-0.36, 0.36):
        g.prism([(-1.7, 0.32), (0.25, 0.32), (0.05, th + 0.05), (-0.35, th + 0.05)], (sx - 0.05, 0, 0), (0, 1, 0), (0, 0, 1),
                (0.1, 0, 0), IRON, M)
        g.box((sx - 0.06, -1.6, 0.32), (sx + 0.06, -1.45, 0.62), IRON, M)
    g.lathe([(0.0, -0.36), (0.2, -0.36), (0.2, -0.32), (0.05, -0.3), (0.05, 0.3), (0.2, 0.32), (0.2, 0.36), (0.0, 0.36)],
            (0, 0, 0), IRON, segments=12, M=M @ tr(0.0, -1.5, 0.55) @ ry(math.pi / 2))
    # barrel (E frame: +z along the bore towards the muzzle, -y up)
    E = M @ tr(0.0, -0.15, th) @ rx(math.radians(elevation_deg)) @ rx(-math.pi / 2)
    L = barrel_len
    prof = [(0.0, 1.05), (0.12, 1.05), (0.18, 0.98), (0.3, 0.9), (0.38, 0.75), (0.42, 0.5), (0.42, 0.0), (0.36, -0.9),
            (0.27, -L + 0.85), (0.24, -L + 0.3), (0.26, -L + 0.18), (0.26, -L + 0.06), (0.2, -L), (0.13, -L), (0.13, -L + 0.4),
            (0.0, -L + 0.4)]
    prof = [(r_, -zz) for r_, zz in prof]
    g.lathe(prof, (0, 0, 0), IRON, segments=10, M=E)
    g.lathe([(0.0, 1.05), (0.1, 1.08), (0.12, 1.2), (0.07, 1.32), (0.0, 1.35)], (0, 0, 0), IRON, segments=8, M=E @ rx(math.pi))
    g.lathe([(0.0, 1.0), (0.065, 1.0), (0.065, 1.12), (0.0, 1.12)], (0, 0, 0), IRON, segments=8, M=E @ rx(math.pi))   # neck
    # trunnion and its two end bosses: 12-sided, flat faces at x = +-0.62 (inscribed circle 0.135 m)
    T = M @ tr(0.0, -0.15, th) @ ry(math.pi / 2)
    g.lathe([(0.0, -0.47), (0.11, -0.47), (0.11, 0.47), (0.0, 0.47)], (0, 0, 0), IRON, segments=10, M=T)
    for z0, z1 in ((-0.62, -0.45), (0.45, 0.62)):
        g.lathe([(0.0, z0), (0.14, z0), (0.14, z1), (0.0, z1)], (0, 0, 0), IRON, segments=12, M=T)
    # elevation scale on the right cheek
    g.prism([(0.0, 0.0), (0.5, 0.0), (0.0, 0.5)], (0.42, -0.6, th - 0.3), (0, -1, 0), (0, 0, 1), (0.012, 0, 0), BRASS, M)
    _bore_sight(g, E)
    # stool bed across the cheeks, empty until the quoins are driven in
    bed = quoin_bed_top()
    g.box((-0.31, -1.12, bed - 0.05), (0.31, -0.5, bed), IRON, M)
    if quoins:
        _quoins(g, M)
    return g.build(name, highlight=True)


def _bore_sight(g, E):
    """Brass sight along the top of the breech, in the barrel frame so it elevates with the bore:
    two saddles, a sight bar, a crosshair ring forward and a notched backsight. -y is up."""
    up = 0.49                                  # sight bar axis above the bore axis
    for s, radius in ((-0.70, 0.39), (-0.14, 0.42)):
        g.box((-0.045, -(up - 0.005), s - 0.022), (0.045, -(radius - 0.012), s + 0.022), BRASS, E)
    g.box((-0.016, -(up + 0.012), -0.74), (0.016, -(up - 0.012), -0.10), BRASS, E)
    # front ring and crosshair, square to the bore
    ring_z, ring_up = -0.14, up + 0.068
    torus(g, 0.052, 0.008, BRASS, E @ tr(0.0, -ring_up, ring_z), segments=12, sides=4)
    g.box((-0.050, -(ring_up + 0.0025), ring_z - 0.0025), (0.050, -(ring_up - 0.0025), ring_z + 0.0025), BRASS, E)
    g.box((-0.0025, -(ring_up + 0.050), ring_z - 0.0025), (0.0025, -(ring_up - 0.050), ring_z + 0.0025), BRASS, E)
    # backsight: two leaves leaving a notch level with the crosshair
    for sx in (-1, 1):
        g.box((sx * 0.006, -(ring_up + 0.012), -0.724), (sx * 0.036, -(up + 0.010), -0.712), BRASS, E)
    g.box((-0.036, -(ring_up - 0.014), -0.724), (0.036, -(up + 0.010), -0.712), BRASS, E)


def traverse_ring(pivot, rail_r=2.8):
    """Granite curb under the south-east arc of the iron traverse rail, with one chiselled notch per
    degree of muzzle azimuth 300-320 (the notch for azimuth d lies at bearing d - 180, under the rear
    of the carriage) and a clean flat band for the numerals outboard of the notches and of both
    poses' traverse wheels (radius 2.97 m outwards on the 2.8 m rail).
    The rail's chords are reused, so stone and iron abut without overlapping."""
    px, py, pz = pivot
    g = K.Geo()
    top = 0.011                                 # >= 8 mm proud of the deck setts

    def at(radius, deg):
        a = math.radians(deg)
        return (radius * math.cos(a), radius * math.sin(a))

    inner, outer_rail = rail_r - 0.06, rail_r + 0.06
    for a0 in (-72.0, -54.0, -36.0):
        a1 = a0 + 18.0
        g.prism([at(inner - 0.14, a0), at(inner - 0.14, a1), at(inner, a1), at(inner, a0)], (px, py, pz - 0.004),
                (1, 0, 0), (0, 1, 0), (0, 0, 0.004 + top), GRANITE)
        band = [at(outer_rail, a0), at(outer_rail, a1)] + [at(rail_r + 0.36, a1 - 6.0 * i) for i in range(4)]
        g.prism(band, (px, py, pz - 0.004), (1, 0, 0), (0, 1, 0), (0, 0, 0.004 + top), GRANITE)
    for azimuth in range(300, 321):
        bearing = azimuth - 180.0
        M = tr(px, py, pz) @ rz(math.radians(90.0 - bearing))
        r0, r1 = (rail_r + 0.068, rail_r + 0.128) if azimuth % 5 == 0 else (rail_r + 0.075, rail_r + 0.115)
        g.box((r0, -0.005, top - 0.001), (r1, 0.005, top + 0.002), GRANITE, M, color=(0.30, 0.29, 0.28))
    return g.build("gun_traverse_ring")


# ============================================================================ the magazine: kit, scuffs, ringbolt


def rig_kit(z):
    """FortMagazineRigKit on the copper bench (top at `z`): sponge-ramrod with an iron ferrule and
    hook, copper wire whipped round the grip, a block-and-tackle pulley with its own hook, a loose
    coil of percussion wire and a heavy iron shot canister."""
    g = K.Geo()
    # --- sponge-ramrod along the back of the bench, sponge head west, iron hook east
    y = 23.74
    head_z = z + 0.072
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.07, 0.02), (0.064, 0.06), (0.072, 0.095), (0.064, 0.135), (0.072, 0.175),
             (0.062, 0.222), (0.036, 0.24), (0.0, 0.24)], (0, 0, 0), KIT_LINEN, segments=10,
            M=tr(-3.25, y, head_z) @ ry(math.pi / 2))
    a, b = Vector((-3.015, y, head_z)), Vector((-1.97, y, z + 0.032))
    along = (b - a).normalized()
    rod(g, a, b - along * 0.065, 0.025, KIT_WOOD, 8)
    rod(g, a - along * 0.004, a + along * 0.06, 0.037, IRON, 10)        # ferrule behind the sponge
    rod(g, b - along * 0.07, b + along * 0.012, 0.031, IRON, 8)         # hook socket
    for k in range(3):
        p = a + (b - a) * (0.80 + 0.016 * k)
        torus(g, 0.028, 0.007, BRASS, tr(*p) @ ry(math.pi / 2), segments=8, sides=4, color=WIRE_TINT)
    # iron hook, flat on the copper
    hz = z + 0.014
    hook = [(b.x + 0.006, y, z + 0.030), (b.x + 0.05, y, hz)]
    cx, cy = b.x + 0.07, y - 0.048
    hook += [(cx + 0.048 * math.cos(t), cy + 0.048 * math.sin(t), hz)
             for t in (math.radians(d) for d in (100, 55, 10, -35, -80, -125, -165))]
    path(g, hook, 0.012, IRON)
    # --- block-and-tackle pulley lying on its cheek: the wheel shows past the shell, becket and hook west
    bx, by = -2.25, 23.34
    oval = [(0.108 * math.cos(2 * math.pi * i / 12), 0.056 * math.sin(2 * math.pi * i / 12)) for i in range(12)]
    for z0 in (z, z + 0.056):
        g.prism(oval, (bx, by, z0), (1, 0, 0), (0, 1, 0), (0, 0, 0.017), IRON)
    g.lathe([(0.0, 0.017), (0.068, 0.017), (0.068, 0.056), (0.0, 0.056)], (bx, by, z), KIT_WOOD, segments=12)
    torus(g, 0.070, 0.012, BRASS, tr(bx, by, z + 0.0365), segments=14, sides=4, color=WIRE_TINT)
    for dx in (-0.096, 0.096):
        g.box((bx + dx - 0.009, by - 0.014, z + 0.016), (bx + dx + 0.009, by + 0.014, z + 0.057), IRON)
    g.lathe([(0.0, 0.0), (0.018, 0.0), (0.014, 0.009), (0.0, 0.012)], (bx, by, z + 0.073), BRASS, segments=8)
    torus(g, 0.026, 0.008, IRON, tr(bx - 0.126, by, z + 0.034) @ rx(math.pi / 2), segments=10, sides=4)
    torus(g, 0.026, 0.008, IRON, tr(bx - 0.160, by - 0.004, z + 0.012), segments=10, sides=4)
    hx, hy = bx - 0.182, by - 0.006
    tail = [(hx, hy, z + 0.014)]
    cx, cy = hx - 0.058, hy - 0.052
    tail += [(cx + 0.048 * math.cos(t), cy + 0.048 * math.sin(t), z + 0.014)
             for t in (math.radians(d) for d in (80, 125, 170, 215, 260, 305, 345))]
    path(g, tail, 0.013, IRON)
    # --- coiled copper percussion wire with its brass primer fitting
    for k, (dx, dy, radius) in enumerate(((0.0, 0.0, 0.134), (0.011, -0.006, 0.121), (-0.008, 0.009, 0.108))):
        torus(g, radius, 0.008, BRASS, tr(-2.80 + dx, 23.38 + dy, z + 0.007 + 0.005 * k), segments=16, sides=4,
              color=WIRE_TINT)
    lead = [(-2.678, 23.40, z + 0.020), (-2.60, 23.49, z + 0.008), (-2.53, 23.53, z + 0.008), (-2.47, 23.59, z + 0.008)]
    path(g, lead, 0.006, BRASS, 5, color=WIRE_TINT)
    rod(g, (-2.475, 23.585, z + 0.011), (-2.425, 23.625, z + 0.011), 0.011, BRASS, 8)
    # --- canister shot: wooden sabot, iron case with hoops, a rope lashing and a lid
    cx, cy = -3.40, 23.39
    g.lathe([(0.0, 0.0), (0.116, 0.0), (0.116, 0.045), (0.0, 0.045)], (cx, cy, z), KIT_WOOD, segments=12)
    g.lathe([(0.0, 0.045), (0.112, 0.045), (0.112, 0.285), (0.0, 0.285)], (cx, cy, z), IRON, segments=12)
    for h in (0.052, 0.262):
        g.lathe([(0.108, h), (0.122, h), (0.122, h + 0.022), (0.108, h + 0.022)], (cx, cy, z), IRON, segments=12)
    g.lathe([(0.0, 0.285), (0.092, 0.285), (0.082, 0.300), (0.0, 0.300)], (cx, cy, z), IRON, segments=12)
    torus(g, 0.032, 0.007, IRON, tr(cx, cy, z + 0.303), segments=10, sides=4)
    for h in (0.150, 0.172):
        torus(g, 0.115, 0.011, KIT_LINEN, tr(cx, cy, z + h), segments=12, sides=4)
    for sy in (-1, 1):
        g.box((cx - 0.014, cy + sy * 0.108, z + 0.085), (cx + 0.014, cy + sy * 0.135, z + 0.245), IRON)   # strap over the lashing
        for h in (0.100, 0.230):
            g.box((cx - 0.006, cy + sy * 0.134, z + h - 0.006), (cx + 0.006, cy + sy * 0.145, z + h + 0.006), BRASS)
    return g.build("FortMagazineRigKit", highlight=True)


def _sliver(g, centre, length, width, angle, face_y, proud, color):
    """A pointed scrape on a wall that faces -Y: four sloped facets over a diamond let into the face."""
    bm = bmesh.new()
    cx, cz = centre
    c, s = math.cos(angle), math.sin(angle)

    def at(u, v, y):
        return bm.verts.new((cx + u * c - v * s, y, cz + u * s + v * c))

    base = [at(-length / 2, 0.0, face_y + 0.001), at(0.0, -width / 2, face_y + 0.001),
            at(length / 2, 0.0, face_y + 0.001), at(0.0, width / 2, face_y + 0.001)]
    apex = at(length * 0.08, 0.0, face_y - proud)
    bm.faces.new(base)
    for i in range(4):
        bm.faces.new((base[i], base[(i + 1) % 4], apex))
    g.add(bm, SCUFF, color=color)


def drop_bar_scuffs(face_y):
    """FortDropBarScuffs: bright scrapes on the hall face of the cross wall beside the east keeper,
    where the iron drop bar was swung down and dragged into place."""
    g = K.Geo()
    marks = (  # x, z, length, width, degrees, brightness
        (2.50, 4.88, 0.26, 0.016, -31, 1.00), (2.55, 4.83, 0.34, 0.022, -28, 0.86), (2.63, 4.80, 0.22, 0.012, -34, 0.95),
        (2.72, 4.72, 0.38, 0.020, -22, 1.00), (2.68, 4.66, 0.24, 0.012, -18, 0.80), (2.86, 4.68, 0.20, 0.014, -12, 0.92),
        (2.48, 4.74, 0.14, 0.018, -8, 0.88), (2.94, 4.60, 0.17, 0.010, -6, 0.78), (2.60, 4.57, 0.30, 0.016, -4, 0.90),
        (2.79, 4.86, 0.12, 0.010, -46, 0.82), (2.45, 4.60, 0.10, 0.014, 4, 1.00), (2.42, 4.93, 0.11, 0.009, -52, 0.76),
        (2.30, 4.56, 0.13, 0.014, -70, 0.94), (2.25, 4.89, 0.11, 0.012, 74, 0.84),
    )
    for x, z, length, width, degrees, shade in marks:
        _sliver(g, (x, z), length, width, math.radians(degrees), face_y, 0.004, (shade, shade, shade))
    return g.build("FortDropBarScuffs", highlight=True)


def ringbolt(g, x, face_y, z):
    """Cast-iron ringbolt on a wall facing -Y: bolted plate, eye and a hanging ring."""
    g.box((x - 0.075, face_y - 0.020, z - 0.075), (x + 0.075, face_y, z + 0.075), IRON, bevel=0.006, segments=1)
    for dx in (-0.052, 0.052):
        for dz in (-0.052, 0.052):
            rod(g, (x + dx, face_y - 0.020, z + dz), (x + dx, face_y - 0.030, z + dz), 0.011, IRON, 6)
    rod(g, (x, face_y - 0.02, z + 0.012), (x, face_y - 0.036, z + 0.012), 0.020, IRON, 8)
    torus(g, 0.032, 0.012, IRON, tr(x, face_y - 0.045, z + 0.012) @ ry(math.pi / 2), segments=10, sides=5)
    torus(g, 0.086, 0.015, IRON, tr(x, face_y - 0.045, z - 0.056) @ rx(math.pi / 2), segments=16, sides=5)


# ============================================================================ saltpetre and the rope barrier


def _lcg(seed):
    state = seed & 0x7FFFFFFF

    def rnd():
        nonlocal state
        state = (state * 1103515245 + 12345) & 0x7FFFFFFF
        return (state >> 8) / float(1 << 23)

    return rnd


def _bloom_blob(g, material, point, u_axis, normal, radius, height, rnd, color=None, points=8, ragged=0.38):
    """Irregular shallow crust on a wall: a low cone (never parallel to the face, so it cannot fight
    it) whose rim sits 1 mm inside the wall."""
    o, U, N = Vector(point), Vector(u_axis), Vector(normal)
    V = Vector((0.0, 0.0, 1.0))
    bm = bmesh.new()
    rim = []
    for i in range(points):
        a = 2 * math.pi * (i + 0.35 * rnd()) / points
        rr = radius * (1.0 - ragged + ragged * rnd())
        rim.append(bm.verts.new(o + U * (rr * math.cos(a)) + V * (rr * math.sin(a)) - N * 0.001))
    apex = bm.verts.new(o + U * (radius * 0.18 * (rnd() - 0.5)) + V * (radius * 0.18 * (rnd() - 0.5)) + N * height)
    bm.faces.new(rim)
    for i in range(points):
        bm.faces.new((rim[i], rim[(i + 1) % points], apex))
    g.add(bm, material, color=color)


def saltpetre(g, gl, wall, damp_mat, damp_shade, haze_shade, patches, seed):
    """Efflorescence patches on one wall. `wall` = (origin point of the face, along-wall axis, outward
    normal); `patches` = [(a, z, radius)]. Each is a ragged damp stain with a pale haze inside it and
    small white crystals weeping down out of it; Laptop adds the finer crust."""
    origin, U, N = Vector(wall[0]), Vector(wall[1]), Vector(wall[2])
    rnd = _lcg(seed)

    def at(a, z):
        return (origin.x + U.x * a, origin.y + U.y * a, z)

    for a, z, radius in patches:
        _bloom_blob(g, damp_mat, at(a, z), U, N, radius, 0.008, rnd, color=damp_shade, points=14, ragged=0.5)
        for da, dz, rr in ((-0.12, 0.10, 0.52), (0.16, -0.18, 0.42), (-0.05, -0.55, 0.30)):
            _bloom_blob(g, BLOOM, at(a + radius * da, z + radius * dz), U, N, radius * rr, 0.015, rnd, color=haze_shade,
                        points=11, ragged=0.6)
        for k in range(7):
            da = radius * 1.0 * (rnd() - 0.5)
            dz = radius * (0.35 - 0.2 * k - 0.1 * rnd())
            _bloom_blob(g, BLOOM, at(a + da, z + dz), U, N, radius * (0.15 - 0.012 * k), 0.018, rnd, points=6)
        for k in range(18):
            ang, d = 2 * math.pi * rnd(), radius * (0.2 + 0.7 * rnd())
            shade = 0.82 + 0.18 * rnd()
            _bloom_blob(gl, BLOOM, at(a + d * math.cos(ang) * 0.8, z + d * math.sin(ang) - radius * 0.3), U, N,
                        0.010 + 0.020 * rnd(), 0.021, rnd, color=(shade, shade, shade), points=5)


def rope_barrier(g, gl, x, y0, y1, z):
    """Two wooden stanchions and a draped rope in front of the Tier II quoin rack (no collision)."""
    for y in (y0, y1):
        g.lathe([(0.0, 0.0), (0.13, 0.0), (0.12, 0.025), (0.05, 0.045), (0.0, 0.045)], (x, y, z), IRON, segments=10)
        g.lathe([(0.0, 0.04), (0.036, 0.04), (0.030, 0.86), (0.045, 0.88), (0.045, 0.91), (0.0, 0.93)], (x, y, z),
                KIT_WOOD, segments=8)
        gl.lathe([(0.0, 0.925), (0.016, 0.925), (0.034, 0.955), (0.030, 0.975), (0.0, 0.99)], (x, y, z), BRASS, segments=10)
        gl.lathe([(0.037, 0.80), (0.046, 0.80), (0.046, 0.83), (0.037, 0.83)], (x, y, z), BRASS, segments=10)
    n = 10
    points = []
    for i in range(n + 1):
        f = i / n
        points.append((x, y0 + (y1 - y0) * f, z + 0.815 - 0.17 * 4 * f * (1 - f)))
    path(g, points, 0.019, ROPE, 5)


# ============================================================================ courtyard dressing


# Chiselled mason's marks: strokes in a unit square, u to the viewer's right, v up.
MARKS = (
    (((-0.4, 0.0), (0.4, 0.0)), ((0.0, -0.4), (0.0, 0.4))),
    (((-0.4, -0.3), (0.4, -0.3)), ((0.4, -0.3), (0.0, 0.4)), ((0.0, 0.4), (-0.4, -0.3))),
    (((0.0, -0.45), (0.0, 0.45)), ((0.0, 0.45), (-0.28, 0.12)), ((0.0, 0.45), (0.28, 0.12))),
    (((-0.32, 0.4), (0.32, 0.4)), ((-0.32, 0.4), (0.32, -0.4)), ((0.32, 0.4), (-0.32, -0.4)), ((-0.32, -0.4), (0.32, -0.4))),
    (((-0.38, -0.02), (0.0, 0.36)), ((0.0, 0.36), (0.38, -0.02)), ((-0.38, -0.38), (0.0, 0.0)), ((0.0, 0.0), (0.38, -0.38))),
    (((0.0, -0.42), (0.0, 0.42)), ((-0.36, -0.21), (0.36, 0.21)), ((-0.36, 0.21), (0.36, -0.21))),
    (((0.0, -0.45), (0.0, 0.45)), ((-0.3, 0.45), (-0.3, 0.1)), ((0.3, 0.45), (0.3, 0.1)), ((-0.3, 0.1), (0.3, 0.1))),
    (((-0.3, -0.4), (-0.3, 0.4)), ((0.3, -0.4), (0.3, 0.4)), ((-0.3, 0.0), (0.3, 0.0))),
    (((-0.3, 0.4), (0.3, 0.4)), ((0.3, 0.4), (-0.3, -0.4)), ((-0.3, -0.4), (0.3, -0.4))),
    (((0.0, 0.44), (0.34, 0.0)), ((0.34, 0.0), (0.0, -0.44)), ((0.0, -0.44), (-0.34, 0.0)), ((-0.34, 0.0), (0.0, 0.44))),
    (((-0.34, -0.4), (-0.34, 0.4)), ((-0.34, 0.4), (0.34, -0.4)), ((0.34, -0.4), (0.34, 0.4))),
)


def _mark(g, index, x, z, face_y, size, material):
    """Carved mark `index` on a face that looks towards -Y (dark strokes read as incised)."""
    for (u0, v0), (u1, v1) in MARKS[index % len(MARKS)]:
        du, dv = (u1 - u0) * size, (v1 - v0) * size
        length = math.hypot(du, dv)
        M = tr(x + (u0 + u1) / 2 * size, face_y, z + (v0 + v1) / 2 * size) @ ry(-math.atan2(dv, du))
        g.box((-length / 2 - 0.004, -0.003, -0.007), (length / 2 + 0.004, 0.001, 0.007), material, M,
              color=(0.24, 0.22, 0.20))


def ashlar_course(g, gl, face_y, door_x0, door_x1, x0, x1):
    """Dressed granite ashlar on the courtyard face (looking -Y) round the pivoting block: identical
    stone, bonded courses, a different mason's mark on every block. Mobile carries the blocks and the
    marks beside the door; Laptop adds the drafted margins and the remaining marks."""
    # the course laps the pivoting block's edge gap (the block only ever swings back into the wall,
    # >= 10 mm behind these stones), so no brick outline gives the secret door away
    west, east, head = door_x0 + 0.030, door_x1 - 0.040, 1.972
    back = face_y - 0.010                           # >= 8 mm proud of the brick
    face = face_y - 0.018
    for bx0, bx1, bz0, bz1 in ((x0, west, 0.012, head), (east, x1, 0.012, head), (x0, x1, head, 2.442)):
        g.box((bx0, back, bz0), (bx1, face_y, bz1), GRANITE, color=(0.30, 0.29, 0.28))     # mortar joints
    blocks = []
    rows = ((0.022, 0.40), (0.415, 0.80), (0.815, 1.20), (1.215, 1.60), (1.615, 1.968))
    for k, (z0, z1) in enumerate(rows):
        blocks.append((x0, west, z0, z1))
        split = -4.36 if k % 2 else -4.20
        blocks.append((east, split - 0.006, z0, z1))
        blocks.append((split + 0.006, x1, z0, z1))
    cuts = (x0, -6.40, -4.80, -4.28, x1)             # the lintel course: one long stone spans the door
    for a, b in zip(cuts, cuts[1:]):
        blocks.append((a + (0.0 if a == x0 else 0.006), b - (0.0 if b == x1 else 0.006), 1.975, 2.435))
    shades = (0.78, 0.72, 0.82, 0.75, 0.70, 0.80)
    mobile_marks = [1, 2, 0, 5]                      # triangle, arrow, cross, star: the four beside the door
    laptop_marks = [i for i in range(len(MARKS)) if i not in mobile_marks]
    plain = 0
    for i, (a, b, z0, z1) in enumerate(blocks):
        s = shades[(i * 5 + 1) % len(shades)]
        g.box((a, face, z0), (b, back, z1), GRANITE, color=(s, s, s * 0.98))
        cx, cz = (a + b) / 2, (z0 + z1) / 2
        # drafted margin, as on the pivoting block itself
        for lo, hi in (((a + 0.004, z0 + 0.004), (b - 0.004, z0 + 0.032)), ((a + 0.004, z1 - 0.032), (b - 0.004, z1 - 0.004)),
                       ((a + 0.004, z0 + 0.032), (a + 0.032, z1 - 0.032)), ((b - 0.032, z0 + 0.032), (b - 0.004, z1 - 0.032))):
            gl.box((lo[0], face - 0.003, lo[1]), (hi[0], face, hi[1]), GRANITE, color=(s * 1.12, s * 1.12, s * 1.10))
        if z0 > 0.8 and z1 < 1.62 and (abs(b - west) < 1e-6 or abs(a - east) < 1e-6):
            _mark(g, mobile_marks.pop(0), cx, cz, face, 0.17, GRANITE)
        else:
            _mark(gl, laptop_marks[plain % len(laptop_marks)], cx, cz, face, 0.17, GRANITE)
            plain += 1


def floor_drain(g, gl, x, y, w=0.62, d=0.30):
    """Cast-iron drain grate let into the paving (top of the floor at z = 0)."""
    g.box((x - w / 2, y - d / 2, -0.004), (x + w / 2, y + d / 2, 0.0095), IRON, color=(0.20, 0.20, 0.20))   # the sump
    top = 0.022
    for lo, hi in (((x - w / 2, y - d / 2), (x + w / 2, y - d / 2 + 0.035)), ((x - w / 2, y + d / 2 - 0.035), (x + w / 2, y + d / 2)),
                   ((x - w / 2, y - d / 2 + 0.035), (x - w / 2 + 0.035, y + d / 2 - 0.035)),
                   ((x + w / 2 - 0.035, y - d / 2 + 0.035), (x + w / 2, y + d / 2 - 0.035))):
        g.box((lo[0], lo[1], 0.0095), (hi[0], hi[1], top), IRON)
    n = 6
    inner = w - 0.07
    for k in range(n):
        cx = x - inner / 2 + inner * (k + 0.5) / n
        (g if k % 2 == 0 else gl).box((cx - 0.016, y - d / 2 + 0.035, 0.0095), (cx + 0.016, y + d / 2 - 0.035, top - 0.002), IRON)


def monkey_ring(g, gl, x, y, z, half):
    """The brass monkey: a gleaming square ring on the shot frame that holds the bottom tier."""
    r = 0.032
    zc = z + r - 0.002
    for sx in (-1, 1):
        rod(g, (x + sx * half, y - half, zc), (x + sx * half, y + half, zc), r, BRASS, 4)
        rod(g, (x - half, y + sx * half, zc), (x + half, y + sx * half, zc), r, BRASS, 4)
        for sy in (-1, 1):
            gl.lathe([(0.0, -0.032), (0.036, -0.026), (0.050, 0.012), (0.034, 0.048), (0.0, 0.058)],
                    (x + sx * half, y + sy * half, zc), BRASS, segments=8)


def gate_studs(studs, width, height, thick):
    """Extra rows of pyramid-headed iron studs between the strap hinges, leaf space (swing face y = thick)."""
    for zz in (0.78, height * 0.5, height - 0.92):
        for k in range(7):
            x = 0.13 + k * (width - 0.30) / 6
            studs.lathe([(0.030, 0.0), (0.0, 0.020)], (0, 0, 0), IRON, segments=4, M=tr(x, thick, zz) @ rx(-math.pi / 2))
