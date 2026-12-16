"""level_5a_lands_end: Lands End terrace, the Sutro Baths ruins and the basalt sea cave (present day, 2026).

Hosts zone_5a1_lands_end_terrace, zone_5a2_sutro_baths_ruins and zone_5a3_basalt_sea_cave as one continuous
level (docs/specs/phase2-level-pipeline.md v1.1). The 1907 zones (zone_5b*) are a separate, later level.

Blender authoring axes: +X north (Point Lobos, Marin), +Y west (the Pacific), +Z up.
three.js / markers: three(x, y, z) = blender(x, z, -y), so the ocean is three.js -Z (the `pacificFromLandsEnd`
backdrop's west).

Heights: sea -3.0, tide shelves -0.9 / -1.62, baths deck 0.0, tunnel and cave floor -0.36, clifftop 12.0.
Every stair rises 0.18 m per tread (0.175 on the flight onto the baths).

Legacy staging (decision P4): ORIGIN_ markers map the legacy zone-local frames; `L(zone, x, y, z)` converts a
legacy three.js point to Blender and the story objects are modelled there. Hand-off: docs/qa/phase4-lands-end-level-notes.md

Run: tools/blender/build-level.sh level_5a_lands_end [--previews] [--only=a,b]
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import sotgg_kit as K  # noqa: E402
import sotgg_outdoor as O  # noqa: E402
import sotgg_vehicles as V  # noqa: E402
import level_5a_lands_end_parts as P  # noqa: E402
from mathutils import Vector  # noqa: E402

LEVEL_ID = "level_5a_lands_end"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

Z1, Z2, Z3 = "zone_5a1_lands_end_terrace", "zone_5a2_sutro_baths_ruins", "zone_5a3_basalt_sea_cave"
Z_TOP, Z_ROAD, Z_DECK, Z_CAVE, Z_SEA = 12.0, 11.85, 0.0, -0.36, -3.0
Z_GAL = 1.08                     # bathhouse gallery (6 treads above the deck)
Z_SHELF_A, Z_SHELF_B = -0.9, -1.62
RISE, RUN = 0.18, 0.35

ORIGINS = {
    Z1: ((0.0, 0.0, Z_TOP), 0),
    Z2: ((32.0, 26.0, Z_DECK), 3),
    Z3: ((52.0, 24.2, Z_CAVE), 3),
}


def L(zone, lx, ly, lz):
    """Legacy zone-local three.js point -> Blender world point (origin translation + quarter-turn yaw)."""
    (ox, oy, oz), q = ORIGINS[zone]
    th = q * math.pi / 2
    x = lx * math.cos(th) + lz * math.sin(th)
    z = -lx * math.sin(th) + lz * math.cos(th)
    return (ox + x, oy - z, oz + ly)


# ------------------------------------------------------------------ palette (every (chunk, material) is a Mobile draw call)
DECK = ("concrete", "8e8a80")          # terrace and bath causeways: weathered cast concrete (not "crazy paving" rock)
RUIN = ("concrete", "a19c8f")          # standing walls, parapets, stairs
LINING = ("concrete", "6c7566")        # algae-stained basin linings and wet seawall faces
ROCK = ("rock", "77726a")                # cliffs, boulders, shelves: the Phase 4c bedded-stone texture
ROCK2 = ("rock", "8a8173")             # warmer bedding layers in the crag faces
CRAG = ROCK                            # weathered greywacke of the cliff faces (one draw call with ROCK)
CAVE_FLOOR = ("rock", "5d5e59")        # wet, wave-polished basalt floor (lit by the cave's lamps; Phase 4c retune)
BASALT = ("rock", "4a4e4c")            # cave columns, ceiling, ledge: dark basalt that still reads under lamplight
SEA_ROCK = ("rock", "585c59")          # the offshore stacks (were tinted stucco)
ICE = ("foliage", "75823f")            # ice plant mats (Laptop dressing)
SCRUB_CARD = ("foliageCard", "66755a")  # coastal scrub sprays (O.CARD_GREY)
LAMPGLASS = ("lamp", "ffd6a0")         # outdoor lamp heads: dim by day, lit at night
FROST = ("window:frost", "f2d6a6")     # the Cliff House caretaker's frosted windows
DRIFT = ("bark", "b3a892")             # bleached driftwood (O.BARK_PALE, Laptop)
GRASS = ("grass", "75824f")
LEAF = ("foliage", "4a5e3c")
IRON = ("wroughtIron", "30353a")
RUST = ("rustedSteel", "6b4a38")
BRONZE = ("brass", "8f7446")
STUCCO = ("stucco", "d9d2c0")
BOARD = ("paintedTimber", "c8bfa8")
WOOD = ("varnishedWood", "6e5a44")
ASPHALT = ("asphalt", "4a4947")
GLOW = ("emissive", "ffd6a0")
SCREEN = ("emissive", "5ce1e6")
GRAVEL = ("sand", "a89c84")
GLASS = "glass"

VIS = {"coast": [Z1, Z2], "tunnel": [Z1, Z2, Z3], "cave": [Z2, Z3], "cave_sluice": [Z3]}


def part(c):
    return K.chunk(c, VIS[c])


def laptop(o):
    for ob in (o if isinstance(o, (list, tuple)) else [o]):
        if ob is not None and ob.get("sotgg_tier") != "ultra":
            K.tier(ob, "laptop")
    return o


def slab(name, x0, y0, x1, y1, z, mat, thick=0.4, nav=True, tier=None):
    g = K.Geo()
    g.box((x0, y0, z - thick), (x1, y1, z), mat)
    o = g.build(name, tier=tier)
    if nav:
        K.nav_box(name, x0, y0, x1, y1, z)
    return o


def rect_minus(rect, holes):
    """Axis-aligned rect minus holes -> non-overlapping rects (coordinate compression, row merge)."""
    x0, y0, x1, y1 = rect
    xs = sorted({x0, x1, *[min(max(h[0], x0), x1) for h in holes], *[min(max(h[2], x0), x1) for h in holes]})
    ys = sorted({y0, y1, *[min(max(h[1], y0), y1) for h in holes], *[min(max(h[3], y0), y1) for h in holes]})
    cells = {}
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
            cells[(i, j)] = not any(h[0] < cx < h[2] and h[1] < cy < h[3] for h in holes)
    out = []
    used = set()
    for j in range(len(ys) - 1):
        i = 0
        while i < len(xs) - 1:
            if cells[(i, j)] and (i, j) not in used:
                i1 = i
                while i1 + 1 < len(xs) - 1 and cells[(i1 + 1, j)] and (i1 + 1, j) not in used:
                    i1 += 1
                # grow downwards while the same span stays free
                j1 = j
                while j1 + 1 < len(ys) - 1 and all(cells[(k, j1 + 1)] and (k, j1 + 1) not in used for k in range(i, i1 + 1)):
                    j1 += 1
                for k in range(i, i1 + 1):
                    for m in range(j, j1 + 1):
                        used.add((k, m))
                out.append((xs[i], ys[j], xs[i1 + 1], ys[j1 + 1]))
                i = i1 + 1
            else:
                i += 1
    return out


K.reset_scene()

# ==================================================================================== layout constants
GATE_X0, GATE_X1 = -6.5, -4.5            # stairhead gate opening (piers either side to -6.9 / -4.1)
PARAPET_Y0, PARAPET_Y1 = 7.35, 8.1
DECK_T = 0.45                            # ruin terrace paving thickness
COAST_W = (-54.2, -51.8)                  # Area A: the meadow wall's west gap (14 steps down to the coast trail)
COAST_E = (-24.0, -22.0)                  # and the east gap, beside the bastion
Z_TRAIL = Z_TOP - 14 * 0.18               # 9.48
GATE_Y = 7.725                           # door plane = zone boundary 5a1 / 5a2
CULVERT = (-9.2, -4.5, -6.8, 4.5)
BASTION = (-21.0, PARAPET_Y0, -15.0, 12.0)
CLIFF_HOUSE = (6.4, -2.8, 20.0, 7.0)
ROAD_Y0, ROAD_Y1 = -19.0, -10.0          # asphalt
MEADOW = (-58.0, -10.0, -24.0, 7.35)      # south-west coastal meadow (grass, cypress)
OVERLOOK = (24.0, -8.0, 32.0, 6.0)        # north overlook beyond the Cliff House, above the baths
WALK_Y0 = -10.0                          # sidewalk / kerb line

# Phase 4c: the Point Lobos headland walk (zone 5a1), reached from the east end of the sidewalk
Z_HEAD = Z_TOP + 14 * 0.18               # 14.52: the headland meadow above the cave
TRAIL_NECK = (24.0, -10.0, 24.6, -8.75)  # between the overlook's south wall and the road's end post
TRAIL = (24.6, -13.0, 32.75, -8.75)
HEAD_B = (32.75, -20.0, 41.0, 7.2)       # clifftop above the baths' back cliff (z 12)
HEAD_STAIR_Y = (-4.0, -1.4)              # steps up the bank from x 41 to 45.9 (14 treads)
HEAD_C = (45.9, -22.0, 71.0, 25.2)       # headland meadow over the cave (Z_HEAD)
HEAD_BAY = (51.0, 25.2, 57.0, 27.4)      # lookout bay over the blowhole's exit

# descent landings (x0, y0, x1, y1, z)
L1 = (-6.9, 11.6, -1.6, 14.4, 10.2)
L2 = (4.0, 11.8, 7.0, 14.8, 7.32)
L3 = (12.6, 11.4, 17.0, 15.6, 4.44)
L4 = (21.55, 11.8, 24.4, 14.2, 2.10)
F5_X0, F5_X1 = 21.67, 24.27

# baths
BATH = (14.0, 15.1, 41.0, 34.4)          # deck outline (inland edge varies, see deck pieces)
BASINS = {
    "south": (16.5, 20.6, 26.4, 29.6),
    "upper": (28.8, 18.4, 32.6, 29.6),
    "b1": (35.8, 29.2, 39.8, 33.2),
    "b2": (37.6, 25.2, 39.6, 28.4),
    "b3": (37.6, 18.6, 39.8, 23.2),
}
BASIN_FLOOR = -1.8
SEAWALL_Y0, SEAWALL_Y1 = 34.4, 35.5
BREACH = (15.0, 17.0)
COVE = (3.0, 22.5, 11.75, 33.5)            # rock shelf in the cove south of the baths (z -0.9)
COVE_GAP = (27.7, 29.7)                    # breach in the south end wall
GALLERY = (25.5, 12.6, 40.5, 15.1)
GAL_STAIR = (29.2, 31.4)                 # x range; from y 17.2 up to 15.1
PORTAL_X = 41.0
TUNNEL_Y0, TUNNEL_Y1 = 23.0, 25.4
GRILLE_X = 44.0
CAVE = (44.0, 21.0, 62.0, 27.4)

# ==================================================================================== terrain (coast chunk)


def smooth01(a, b, t):
    if t <= a:
        return 0.0
    if t >= b:
        return 1.0
    u = (t - a) / (b - a)
    return u * u * (3 - 2 * u)


def low_ground(x, y):
    """Shore level seaward of the cliffs: a rocky apron at the cove's back, the baths floor, the rock behind
    the seawall, then below sea level fast so the Pacific meets rock instead of a plain."""
    if x < 13.0:
        z = -0.5 - 3.6 * smooth01(18.0, 26.0, y) - 0.6 * smooth01(0.0, -10.0, x)
    else:
        z = -0.7 - 1.2 * smooth01(34.5, 36.5, y)
        z -= 2.8 * smooth01(46.0, 49.0, y)
        z -= 2.6 * smooth01(35.5, 38.0, x) * smooth01(34.6, 36.2, y)
        z -= 2.6 * smooth01(10.5, 8.0, x) * smooth01(34.6, 36.2, y)
    return z + 0.5 * (P.fbm(x * 0.2, y * 0.2, 3.0, 43) - 0.5)


def ledge_z(x):
    """Walking height of the descent corridor along x (landings and the west-rising flights)."""
    return flight_z(min(max(x, -6.9), 24.39), 13.0)


def terrain_z(x, y):
    """Coast heightfield: clifftop plateau, the cliff with the descent's ledge cut into it, the cove and
    baths floor, the shelves and the Point Lobos headland (sheer face at x 41.2, plateau over the cave)."""
    n = P.fbm(x * 0.09, y * 0.09, 0.0, 41)
    top = 12.15 + 0.9 * (n - 0.4) + 2.6 * smooth01(41.0, 48.0, x)
    # generic coast: south of the descent the cliff is gentler, behind the baths it is sheer
    if x < 21.0:
        edge, foot = 8.6, 17.5
    else:
        k = smooth01(21.0, 24.0, x)
        edge, foot = 8.6 - 1.0 * k, 17.5 - 8.3 * k
    low = low_ground(x, y)
    if y <= edge:
        zg = top
    elif y >= foot:
        zg = low
    else:
        t = (y - edge) / (foot - edge)
        t = 1.0 - (1.0 - t) ** 1.7
        zg = top + (low - top) * t + 1.2 * (P.fbm(x * 0.25, y * 0.25, 9.0, 47) - 0.5) * math.sin(math.pi * t)
    # the descent: a ledge cut along y 11..15.4 that follows the landings and flights
    w = smooth01(-10.0, -7.2, x) * (1.0 - smooth01(24.4, 26.0, x))
    if w > 0.0:
        hl = ledge_z(x)
        if y <= 8.6:
            zl = top
        elif y < 11.0:
            zl = top + (min(top, hl + 2.4) - top) * smooth01(0.0, 1.0, (y - 8.6) / 2.4)
        elif y <= 15.4:
            zl = hl - 0.6
        else:
            t = min(1.0, (y - 15.4) / 6.5)
            zl = hl - 0.6 + (low - (hl - 0.6)) * (1.0 - (1.0 - t) ** 1.5)
            zl += 0.8 * (P.fbm(x * 0.3, y * 0.3, 5.0, 53) - 0.5) * math.sin(math.pi * t)
        zg = zg * (1.0 - w) + zl * w
    # Point Lobos headland north of the baths: sheer face at x 41.2, plateau over the cave, sea face y 26..33
    h = smooth01(43.6, 44.4, x)
    if h > 0.0:
        hz = top + 1.4 * (P.fbm(x * 0.15, y * 0.15, 2.0, 59) - 0.5)
        if y > 26.0:
            t = min(1.0, (y - 26.0) / 7.5)
            hz = hz + (low - hz) * (1.0 - (1.0 - t) ** 1.6)
        zg = zg * (1.0 - h) + hz * h
    # Phase 4c: the headland's north end falls to the sea beyond the walk's north lookout (x 71)
    nw = smooth01(72.6, 77.5, x)
    if nw > 0.0:
        zg = zg * (1.0 - nw) + (-4.2 + 1.2 * (P.fbm(x * 0.3, y * 0.3, 4.0, 67) - 0.5)) * nw
    return zg


# Phase 4c: walkable turf laid into the terrain (x0, y0, x1, y1, z_of(x, y), blend): inside the rect the ground is
# z_of (just under the NAV_ top, so feet sink ~1.5 cm), and it eases back to the natural ground over `blend` m.
# Later entries win. Used by the headland walk, whose supports are NAV_-only (the terrain is the visible surface).
SHAPES = []


def shaped_z(x, y):
    z = terrain_z(x, y)
    for (x0, y0, x1, y1, fz, blend) in SHAPES:
        d = math.hypot(max(x0 - x, 0.0, x - x1), max(y0 - y, 0.0, y - y1))
        if d >= blend:
            continue
        w = 1.0 - smooth01(0.0, blend, d)
        z = z * (1.0 - w) + fz(x, y) * w
    return z


SEABED_CUT = -4.0

# walkable footprints: terrain is clamped below them (rect, surface z, margin)
CLAMPS = []


def clamp(x0, y0, x1, y1, z, margin=0.8, depth=0.35):
    CLAMPS.append((x0 - margin, y0 - margin, x1 + margin, y1 + margin, z - depth))


def terrain_clamped(x, y):
    z = shaped_z(x, y)
    for (x0, y0, x1, y1, zc) in CLAMPS:
        if x0 <= x <= x1 and y0 <= y <= y1:
            z = min(z, zc)
    return z


# ==================================================================================== CLIFFTOP (zone 5a1)
with part("coast"):
    # --- terrace deck pieces (z 12) -------------------------------------------------------------
    slab("terrace_main", -6.8, -8.0, 6.3, PARAPET_Y0, Z_TOP, DECK)
    slab("terrace_culvert_n", CULVERT[0], CULVERT[3], CULVERT[2], PARAPET_Y0, Z_TOP, DECK)
    slab("terrace_culvert_s", CULVERT[0], -8.0, CULVERT[2], CULVERT[1], Z_TOP, DECK)
    slab("grove_lawn", -24.0, -8.0, CULVERT[0], PARAPET_Y0, Z_TOP, GRASS)
    slab("bastion", BASTION[0], PARAPET_Y0, BASTION[2], BASTION[3], Z_TOP, DECK)
    slab("forecourt", 6.3, -8.0, 24.0, CLIFF_HOUSE[1] - 0.15, Z_TOP, DECK)
    slab("sidewalk", -24.0, WALK_Y0, 24.0, -8.0, Z_TOP, DECK)
    slab("road", -24.0, ROAD_Y0, 24.0, WALK_Y0, Z_ROAD, ASPHALT)
    for (x0, y0, x1, y1, z) in ((-24.0, -8.0, 24.0, PARAPET_Y0, Z_TOP), (-24.0, ROAD_Y0, 24.0, -8.0, Z_ROAD),
                                (BASTION[0], PARAPET_Y0, BASTION[2], BASTION[3], Z_TOP)):
        clamp(x0, y0, x1, y1, z, margin=0.6)
    # kerb face between the road and the sidewalk (concrete lip, 15 cm)
    K.bevel_box("kerb", (-23.988, WALK_Y0 - 0.02, Z_ROAD - 0.1), (23.988, WALK_Y0 + 0.16, Z_TOP + 0.012), RUIN, bevel=0.02, segments=1)

    # --- parapet with the stairhead gate gap and the bastion gap ------------------------------------
    PY = (PARAPET_Y0 + PARAPET_Y1) / 2
    gw = PARAPET_Y1 - PARAPET_Y0
    g = K.Geo()
    # solid parapet on the grove side and round the tide-table plaque; low walls with an open railing where
    # the view matters (west of the stairhead and along the binoculars), so the sea reads from the deck
    LOW_SPANS = [(-12.0, -6.9), (-0.9, CLIFF_HOUSE[0] - 0.02)]
    P.parapet(g, (-24.2, PY), (CLIFF_HOUSE[0] - 0.02, PY), Z_TOP, height=1.12, thick=gw, body=RUIN,
              gaps=[(0.2, 2.2), (BASTION[0] + 24.2, BASTION[2] + 24.2), (-6.9 + 24.2, -4.1 + 24.2)] + [(a0 + 24.2, a1 + 24.2) for a0, a1 in LOW_SPANS])
    for a0, a1 in LOW_SPANS:
        P.parapet(g, (a0, PY), (a1, PY), Z_TOP, height=0.5, thick=gw, body=RUIN)
    for k, (a0, a1) in enumerate(LOW_SPANS):
        P.pipe_rail(f"parapet_rail_{k}", [(a0 + 0.12, PY), (a1 - 0.12, PY)], lambda x, y: Z_TOP + 0.5, height=0.58, collide=False)
    # bastion parapet: three seaward sides
    P.parapet(g, (BASTION[0] - gw / 2 + 0.0, PARAPET_Y1), (BASTION[0] - gw / 2, BASTION[3] + gw / 2), Z_TOP, thick=gw, body=RUIN)
    P.parapet(g, (BASTION[0] - gw / 2, BASTION[3] + gw / 2), (BASTION[2] + gw / 2, BASTION[3] + gw / 2), Z_TOP, thick=gw, body=RUIN)
    P.parapet(g, (BASTION[2] + gw / 2, BASTION[3] + gw / 2), (BASTION[2] + gw / 2, PARAPET_Y1), Z_TOP, thick=gw, body=RUIN)
    # gate piers with caps
    for x0, x1 in ((-6.9, GATE_X0), (GATE_X1, -4.1)):
        g.box((x0, PARAPET_Y0 - 0.02, Z_TOP - 0.05), (x1, PARAPET_Y1 + 0.02, Z_TOP + 1.55), RUIN, bevel=0.02, segments=1)
        g.box((x0 - 0.05, PARAPET_Y0 - 0.07, Z_TOP + 1.55), (x1 + 0.05, PARAPET_Y1 + 0.07, Z_TOP + 1.68), RUIN, bevel=0.02, segments=1)
        g.lathe([(0.0, 0.0), (0.13, 0.0), (0.13, 0.04), (0.06, 0.16), (0.0, 0.24)], ((x0 + x1) / 2, PY, Z_TOP + 1.68), RUIN, segments=8)
        K.col_box(f"gate_pier_{0 if x0 < -5 else 1}", x0, PARAPET_Y0 - 0.02, Z_TOP, x1, PARAPET_Y1 + 0.02, Z_TOP + 1.7)
    g.build("parapets")
    # raised planting beds of ice plant and coastal shrubs breaking up the deck
    for k, (x0, y0, x1, y1) in enumerate(((3.2, -1.8, 5.6, -0.4), (-5.2, -6.6, -2.8, -5.2), (-3.6, 1.0, -1.2, 2.2))):
        g2 = K.Geo()
        g2.box((x0, y0, Z_TOP - 0.05), (x1, y1, Z_TOP + 0.45), RUIN, bevel=0.03, segments=1)
        g2.box((x0 + 0.1, y0 + 0.1, Z_TOP + 0.45), (x1 - 0.1, y1 - 0.1, Z_TOP + 0.47), GRASS)
        g2.build(f"planter_{k}")
        for j in range(4):
            px, py = x0 + 0.4 + (x1 - x0 - 0.8) * (j / 3), (y0 + y1) / 2 + 0.15 * ((j % 2) * 2 - 1)
            O.shrub(f"planter_shrub_{k}_{j}", (px, py, Z_TOP + 0.44), radius=0.42, height=0.62, leaf=LEAF, card=SCRUB_CARD,
                    seed=6000 + k * 10 + j, tier_level=None if j % 2 == 0 else "laptop")
        # ice plant spilling over the planter's long edges (Laptop)
        T = K.Tiered(f"planter_ice_{k}")
        for j, yy in enumerate((y0 + 0.08, y1 - 0.08)):
            P.rock(T["laptop"], ((x0 + x1) / 2 + 0.3 * (j - 0.5), yy, Z_TOP + 0.47), ((x1 - x0) * 0.42, 0.22, 0.09), ICE, 6100 + k * 10 + j,
                   subdiv=1, rough=0.3, flat=0.2)
        T.finish(collide=False)
        K.col_box(f"planter_{k}", x0, y0, Z_TOP, x1, y1, Z_TOP + 0.8)
    for nm, (x0, x1) in (("w0", (-24.2, COAST_E[0])), ("w1", (COAST_E[1], BASTION[0])), ("m", (BASTION[2], -6.9)),
                         ("e", (-4.1, CLIFF_HOUSE[0]))):
        K.col_box(f"parapet_{nm}", x0, PARAPET_Y0, Z_TOP, x1, PARAPET_Y1, Z_TOP + 1.12)      # w0/w1: Area A's east gap
    K.col_box("bastion_parapet_w", BASTION[0] - gw, PARAPET_Y1, Z_TOP, BASTION[0], BASTION[3] + gw, Z_TOP + 1.12)
    K.col_box("bastion_parapet_n", BASTION[0] - gw, BASTION[3], Z_TOP, BASTION[2] + gw, BASTION[3] + gw, Z_TOP + 1.12)
    K.col_box("bastion_parapet_e", BASTION[2], PARAPET_Y1, Z_TOP, BASTION[2] + gw, BASTION[3] + gw, Z_TOP + 1.12)
    # the west end of the terrace and the grove: a low stone wall and the cypress hillside beyond
    K.col_box("terrace_end_w", -24.6, ROAD_Y0, Z_ROAD, -24.0, WALK_Y0, Z_TOP + 1.2)
    K.col_box("terrace_end_e", 24.0, ROAD_Y0, Z_ROAD, 24.6, WALK_Y0, Z_TOP + 1.2)

    # --- the south-west coastal meadow (cypress, the trail on to Ocean Beach) and the north overlook ---------
    slab("meadow", MEADOW[0], MEADOW[1], MEADOW[2], MEADOW[3], Z_TOP, GRASS)
    clamp(*MEADOW, Z_TOP, margin=0.6)
    DESIRE = [(-53.0, PARAPET_Y0 - 0.2), (-47.0, 3.4), (-38.0, -1.0), (-26.0, -3.2), (-17.0, -5.4), (-10.6, -6.0)]     # west gap to the lectern
    O.lawn("meadow_lawn", MEADOW[0], MEADOW[1], MEADOW[2], MEADOW[3], z=Z_TOP, cell=2.0, paths=[DESIRE], path_width=1.1)
    O.lawn("grove_lawn_tones", -24.0, -8.0, CULVERT[0], PARAPET_Y0, z=Z_TOP, cell=2.0)
    O.grass_tufts("meadow_tufts", [DESIRE], count=120, reach=8.0, z=Z_TOP, seed=75, inside=(MEADOW[0], MEADOW[1], -9.4, PARAPET_Y0 - 0.3),
                  avoid=[(-11.2, -6.9, -9.8, -6.1)])
    slab("overlook_n", OVERLOOK[0], OVERLOOK[1], OVERLOOK[2], OVERLOOK[3], Z_TOP, DECK)
    slab("overlook_n_strip", CLIFF_HOUSE[2] + 0.1, CLIFF_HOUSE[1] - 0.15, OVERLOOK[0], OVERLOOK[3], Z_TOP, DECK)
    clamp(CLIFF_HOUSE[2], OVERLOOK[1], OVERLOOK[2], OVERLOOK[3], Z_TOP, margin=0.6)
    g = K.Geo()
    P.parapet(g, (MEADOW[0] - 0.2, PY), (-24.2, PY), Z_TOP, height=0.5, thick=gw, body=RUIN,
               gaps=[(COAST_W[0] - MEADOW[0] + 0.2, COAST_W[1] - MEADOW[0] + 0.2)])        # Area A: the trail's west gap
    P.parapet(g, (CLIFF_HOUSE[2] + 0.1, OVERLOOK[3] + gw / 2), (OVERLOOK[2] + gw / 2, OVERLOOK[3] + gw / 2), Z_TOP, height=0.5, thick=gw, body=RUIN)
    P.parapet(g, (OVERLOOK[2] + gw / 2, OVERLOOK[3] + gw), (OVERLOOK[2] + gw / 2, OVERLOOK[1]), Z_TOP, height=0.5, thick=gw, body=RUIN)
    P.parapet(g, (MEADOW[0] - gw / 2, PARAPET_Y0), (MEADOW[0] - gw / 2, MEADOW[1] - gw), Z_TOP, height=0.5, thick=gw, body=RUIN)
    P.parapet(g, (MEADOW[0] - gw, MEADOW[1] - gw / 2), (-24.0, MEADOW[1] - gw / 2), Z_TOP, height=0.5, thick=gw, body=RUIN)
    P.parapet(g, (OVERLOOK[0], OVERLOOK[1] - gw / 2), (OVERLOOK[2] + gw, OVERLOOK[1] - gw / 2), Z_TOP, height=0.5, thick=gw, body=RUIN)
    g.build("meadow_overlook_walls")
    P.pipe_rail("meadow_rail_a", [(MEADOW[0] + 0.1, PY), (COAST_W[0] - 0.1, PY)], lambda x, y: Z_TOP + 0.5, height=0.58, collide=False)
    P.pipe_rail("meadow_rail_b", [(COAST_W[1] + 0.1, PY), (-24.3, PY)], lambda x, y: Z_TOP + 0.5, height=0.58, collide=False)
    P.pipe_rail("overlook_rail", [(CLIFF_HOUSE[2] + 0.3, OVERLOOK[3] + gw / 2), (OVERLOOK[2] + gw / 2, OVERLOOK[3] + gw / 2),
                                  (OVERLOOK[2] + gw / 2, OVERLOOK[1] + 0.2)], lambda x, y: Z_TOP + 0.5, height=0.58, collide=False)
    K.col_box("meadow_wall_n0", MEADOW[0] - 0.2, PARAPET_Y0, Z_TOP, COAST_W[0], PARAPET_Y1, Z_TOP + 1.1)
    K.col_box("meadow_wall_n1", COAST_W[1], PARAPET_Y0, Z_TOP, -24.2, PARAPET_Y1, Z_TOP + 1.1)
    K.col_box("meadow_wall_w", MEADOW[0] - gw, MEADOW[1] - gw, Z_TOP, MEADOW[0], PARAPET_Y1, Z_TOP + 1.1)
    K.col_box("meadow_wall_s", MEADOW[0] - gw, MEADOW[1] - gw, Z_TOP, -24.0, MEADOW[1], Z_TOP + 1.1)
    K.col_box("overlook_wall_n", CLIFF_HOUSE[2] + 0.1, OVERLOOK[3], Z_TOP, OVERLOOK[2] + gw, OVERLOOK[3] + gw, Z_TOP + 1.1)
    K.col_box("overlook_wall_e", OVERLOOK[2], OVERLOOK[1] - gw, Z_TOP, OVERLOOK[2] + gw, OVERLOOK[3] + gw, Z_TOP + 1.1)
    K.col_box("overlook_wall_s", OVERLOOK[0], OVERLOOK[1] - gw, Z_TOP, OVERLOOK[2] + gw, OVERLOOK[1], Z_TOP + 1.1)
    K.col_box("road_back", -24.6, ROAD_Y0 - 0.6, Z_ROAD, 24.6, ROAD_Y0, Z_ROAD + 2.4)

    # ---- Area A (layout plan section 2): the coast trail under the meadow. Down 14 steps at the meadow's west gap, east along
    # the cliff past two overlooks, 14 steps up beside the bastion: with the lawn, a loop of about 80 m. Real slabs (the coast
    # heightfield's 3 m columns are too coarse for a 2.4 m path) on a retaining box, the ground benched up to meet them.
    COAST_TRAIL = (-56.0, 13.0, -22.0, 15.4)
    OVER_W, OVER_M = (-56.0, 15.4, -50.0, 20.4), (-40.0, 15.4, -34.0, 20.4)
    SHAPES.append((-56.5, 11.0, -21.5, 20.6, lambda x, y: Z_TRAIL - 0.28, 2.5))
    GR = ("sand", "a89c84")
    slab("coast_sill_w", COAST_W[0], PARAPET_Y0, COAST_W[1], PARAPET_Y1, Z_TOP, DECK)
    slab("coast_sill_e", COAST_E[0], PARAPET_Y0, COAST_E[1], PARAPET_Y1, Z_TOP, DECK)
    g = K.Geo()
    for nm, r_ in (("coast_trail", COAST_TRAIL), ("coast_overlook_w", OVER_W), ("coast_overlook_mid", OVER_M)):
        K.nav_box(nm, *r_, Z_TRAIL)
        g.box((r_[0], r_[1], Z_TRAIL - 0.14), (r_[2], r_[3], Z_TRAIL), GR)                  # gravel top, 0.14 thick
        clamp(*r_, Z_TRAIL, margin=0.8, depth=0.5)
    g.box((COAST_TRAIL[0], 14.9, 3.0), (COAST_TRAIL[2], COAST_TRAIL[3], Z_TRAIL - 0.14), RUIN)                  # retaining box on the seaward half metre
    for r_ in (OVER_W, OVER_M):                                                               # and a stepped pier under each overlook
        g.box((r_[0], r_[1], 0.5), (r_[2], r_[3], Z_TRAIL - 0.14), RUIN)
        g.box((r_[0] - 0.4, r_[1] + 0.8, -2.0), (r_[2] + 0.4, r_[3] + 0.5, 0.5), RUIN)
    g.build("coast_trail_body")
    P.concrete_flight("coast_steps_w", (-53.0, 13.0, Z_TRAIL), "s", RISE, RUN, 2.4, 14, RUIN, cheek="both", cheek_h=0.75)
    P.concrete_flight("coast_steps_e", (-23.0, 13.0, Z_TRAIL), "s", RISE, RUN, 2.0, 14, RUIN, cheek="both", cheek_h=0.75)
    for nm, (xa, xb) in (("w", COAST_W), ("e", COAST_E)):
        for i, xx in enumerate((xa + 0.05, xb - 0.05)):
            P.pipe_rail(f"coast_rail_{nm}{i}", [(xx, 13.0), (xx, PARAPET_Y1)],
                        lambda x, y: Z_TRAIL + (13.0 - y) * 0.18 / 0.35 + 0.93, height=0.6)
    K.col_box("coast_bank_w", COAST_TRAIL[0], 12.4, Z_TRAIL, COAST_W[0], 13.0, Z_TRAIL + 1.4)
    K.col_box("coast_bank_m", COAST_W[1], 12.4, Z_TRAIL, COAST_E[0], 13.0, Z_TRAIL + 1.4)
    # edges: a post fence on every drop (seaward edge between the overlooks, three sides of each, both trail ends)
    P.post_fence("coast_fence", [(-56.0, 13.0), (-56.0, 20.4), (-50.0, 20.4), (-50.0, 15.4), (-40.0, 15.4), (-40.0, 20.4), (-34.0, 20.4),
                                 (-34.0, 15.4), (-22.0, 15.4), (-22.0, 13.0)], Z_TRAIL)
    P.bench("coast_bench_w", (-53.0, 18.6, Z_TRAIL), "n")
    P.bench("coast_bench_mid", (-37.0, 18.6, Z_TRAIL), "n")
    g = K.Geo()
    P.sign_board(g, (-55.0, PARAPET_Y0 - 0.5, Z_TOP), "s", width=0.8, height=0.5)
    g.build("coast_signs")

    # --- drainage culvert across the terrace edge (legacy obstacle x -9.2..-6.8) -------------------
    g = K.Geo()
    cx0, cy0, cx1, cy1 = CULVERT
    g.box((cx0 + 0.25, cy0 + 0.25, Z_TOP - 0.9), (cx1 - 0.25, cy1, Z_TOP - 0.75), LINING)       # channel floor
    for xx0, xx1 in ((cx0, cx0 + 0.25), (cx1 - 0.25, cx1)):
        g.box((xx0, cy0, Z_TOP - 0.85), (xx1, cy1, Z_TOP + 0.12), RUIN, bevel=0.015, segments=1)
    g.box((cx0 + 0.25, cy0, Z_TOP - 0.85), (cx1 - 0.25, cy0 + 0.25, Z_TOP + 0.12), RUIN, bevel=0.015, segments=1)
    g.box((cx0 + 0.25, cy1 - 0.02, Z_TOP - 0.85), (cx1 - 0.25, cy1 + 0.25, Z_TOP - 0.3), RUIN)   # outfall lip under the deck
    # iron grate over the inland half
    for i in range(14):
        yy = cy0 + 0.3 + i * 0.3
        g.box((cx0 + 0.25, yy, Z_TOP - 0.06), (cx1 - 0.25, yy + 0.05, Z_TOP + 0.0), RUST)
    g.build("culvert")
    K.col_box("culvert", cx0, cy0, Z_TOP - 0.9, cx1, cy1, Z_TOP + 0.6)
    # cypress needle litter where the valve wheel lies (React prop on top), 12 mm proud of the deck
    g = K.Geo()
    wx, wy, _ = L(Z1, -6.68, 0.0, -2.1)
    pts = [(wx - 0.3 + 1.1 * math.cos(a) * (0.8 + 0.25 * math.sin(3 * a)), wy + 0.9 * math.sin(a) * (0.85 + 0.2 * math.cos(2 * a)), Z_TOP + 0.012)
           for a in [i * 2 * math.pi / 10 for i in range(10)]]
    g.slab(pts, 0.03, ("sand", "6e5e46"), normal_hint=(0, 0, 1))
    g.build("needle_litter")


# ------------------------------------------------------------------ terrace furniture, plaques, viewer, lights
WARM = "ffc58a"
COOL = "bcd6ee"


def light(lid, pos, zones, intensity=5.0, distance=9.0, color=WARM, min_tier="mobile", pool=None):
    K.marker_light(lid, "point", tuple(pos), color=color, intensity=intensity, distance=distance, zone_ids=zones, min_tier=min_tier,
                   pool=pool)


with part("coast"):
    # bronze timeline monument (legacy plinth) with an inclined relief tablet
    g = K.Geo()
    g.box((-2.3, 5.3, Z_TOP - 0.05), (-1.0, 6.3, Z_TOP + 0.12), RUIN, bevel=0.02, segments=1)
    g.box((-2.2, 5.4, Z_TOP + 0.12), (-1.1, 6.2, Z_TOP + 0.86), ("concrete", "8a877e"), bevel=0.015, segments=1)
    g.prism([(5.4, 0.86), (6.2, 0.86), (6.2, 1.06), (5.4, 0.9)], (-2.22, 0, Z_TOP), (0, 1, 0), (0, 0, 1), (1.14, 0, 0), ("concrete", "8a877e"))
    g.build("timeline_plinth")
    g = K.Geo()
    tilt = math.atan2(0.16, 0.8)
    # The face normal points up and inland, and local +Z climbs the plinth toward the ocean.
    tablet = K.frame((-1.65, 5.8, Z_TOP + 0.985), "s") @ P.rx(math.pi / 2 - tilt)
    P.plaque(g, None, None, 1.0, 0.7, metal=BRONZE, M=tablet)
    g.build("timeline_tablet")
    K.col_box("timeline_plinth", -2.3, 5.3, Z_TOP, -1.0, 6.3, Z_TOP + 1.1)
    # coin binoculars on the parapet line (legacy post) and a second viewer on the bastion
    bx, by, _ = L(Z1, 1.1, 0.0, -6.8)
    P.coin_binoculars("coin_binoculars", (bx, by, Z_TOP), "n", highlight=False)
    P.coin_binoculars("bastion_binoculars", (-18.0, 11.35, Z_TOP), "n")
    P.coin_binoculars("overlook_binoculars", (28.7, 5.35, Z_TOP), 20.0)
    # 1896 tide-table plaque on the parapet's inner face (legacy x -2.4)
    g = K.Geo()
    P.plaque(g, (-2.4, PARAPET_Y0, Z_TOP + 0.68), "s", 0.92, 0.56, metal=BRONZE)
    g.build("tide_table_plaque")
    # Recess the enamel print behind the bronze lip, with room for the full painted rectangle.
    g = K.Geo()
    photo = K.frame((-1.58, PARAPET_Y0, Z_TOP + 0.68), "s")
    g.box((-0.27, 0.0, -0.23), (0.27, 0.03, 0.23), BRONZE, photo)
    for x in (-0.27, 0.262):
        g.box((x, 0.03, -0.23), (x + 0.008, 0.044, 0.23), BRONZE, photo)
    for z in (-0.23, 0.222):
        g.box((-0.262, 0.03, z), (0.262, 0.044, z + 0.008), BRONZE, photo)
    g.build("tide_table_photo_frame")

    # Curbside transit reader. Its flat front takes the painted sign, facing into the forecourt.
    g = K.Geo()
    kiosk = K.frame((5.7, -6.8, Z_TOP), "n")
    g.box((-0.40, -0.24, 0.0), (0.40, 0.24, 0.09), IRON, kiosk, bevel=0.015)
    g.box((-0.14, -0.10, 0.08), (0.14, 0.10, 1.02), IRON, kiosk, bevel=0.01)
    g.box((-0.34, -0.20, 0.70), (0.34, 0.22, 1.65), IRON, kiosk, bevel=0.02)
    g.box((-0.26, 0.21, 0.78), (0.26, 0.247, 1.52), BRONZE, kiosk, bevel=0.008)
    g.box((-0.34, -0.19, 1.65), (0.34, 0.19, 1.72), IRON, kiosk, bevel=0.012)
    K.col_box("wayfarer_curb_kiosk", 5.3, -7.05, Z_TOP, 6.1, -6.55, Z_TOP + 1.9)
    g.build("wayfarer_curb_kiosk")

    # Park the EV wholly on the asphalt. The base model includes the LiDAR dome.
    car = K.Tiered("wayfarer_lands_end")
    lo, hi = V.wayfarer(car, (6.5, -11.18, Z_ROAD))
    car["mobile"].build("wayfarer_lands_end", tier="laptop")
    car["laptop"].bm.free()
    car["ultra"].bm.free()
    K.col_box("wayfarer_lands_end", *lo, *hi)
    # benches facing the ocean; the phone call happens on the one mid-terrace
    for i, (x, y, f) in enumerate(((1.4, 3.3, "n"), (-13.5, 5.9, "n"), (-18.2, 1.2, 20.0), (-12.0, -5.6, "s"), (-3.6, 4.9, "n"),
                                   (-30.5, 6.0, "n"), (-40.0, 6.0, "n"), (-36.0, -8.6, "n"), (27.0, 4.6, "n"), (30.4, 4.6, "n"),
                                   (-18.0, 8.3, "n"))):
        P.bench(f"bench_{i}", (x, y, Z_TOP), f)
    # trail lectern at the grove entrance and litter bins
    g = K.Geo()
    g.box((-10.62, -6.62, Z_TOP - 0.03), (-10.38, -6.38, Z_TOP + 0.95), IRON, bevel=0.02, segments=1)
    g.box((-11.1, -6.75, Z_TOP + 0.9), (-9.9, -6.25, Z_TOP + 1.0), IRON, bevel=0.01, segments=1)
    g.prism([(-0.25, 0.0), (0.25, 0.0), (0.25, 0.12), (-0.25, 0.75)], (-11.05, -6.5, Z_TOP + 1.0), (0, 1, 0), (0, 0, 1), (1.1, 0, 0),
            ("paintedTimber", "4e6a5a"))
    g.build("trail_lectern")
    K.col_box("trail_lectern", -11.1, -6.75, Z_TOP, -9.9, -6.25, Z_TOP + 1.7)
    for i, (x, y) in enumerate(((-2.9, -7.4), (9.0, -7.4), (-16.0, -7.4))):
        g = K.Geo()
        g.lathe([(0.0, 0.0), (0.25, 0.0), (0.27, 0.9), (0.29, 0.92), (0.29, 0.96), (0.0, 0.96)], (x, y, Z_TOP - 0.02), IRON, segments=10)
        g.build(f"litter_bin_{i}")
        K.col_box(f"litter_bin_{i}", x - 0.3, y - 0.3, Z_TOP, x + 0.3, y + 0.3, Z_TOP + 1.0)
    # lamps: along the parapet, the grove, and the street
    for i, (x, y) in enumerate(((-12.6, 6.7), (-3.2, 6.7), (3.7, 6.7), (-17.5, -2.5), (-35.0, 6.6), (25.0, 5.2))):
        b = P.lamp_post(f"terrace_lamp_{i}", (x, y, Z_TOP))
        light(f"terrace_lamp_{i}", b, [Z1, Z2] if i in (1, 2) else [Z1], 5.0, 9.0, min_tier="mobile" if i < 3 else "laptop",
              pool=(Z_TOP, None))
    for i, x in enumerate((-15.0, 0.0, 15.0)):
        b = P.lamp_post(f"street_lamp_{i}", (x, -9.45, Z_TOP), height=4.6)
        light(f"street_lamp_{i}", b, [Z1], 5.5, 10.0, min_tier="laptop", pool=(Z_TOP, None))
    # Area A: two lamps along the coast trail
    for lid, x in (("coast_lamp_w", -45.0), ("coast_lamp_e", -28.0)):
        b = P.lamp_post(lid, (x, 13.3, Z_TRAIL))
        light(lid, b, [Z1], 5.0, 9.0, min_tier="laptop", pool=(Z_TRAIL, None))


# ------------------------------------------------------------------ the shuttered Cliff House (exterior only)
def cliff_house():
    x0, y0, x1, y1 = CLIFF_HOUSE
    z0, z_mid, z_top = Z_TOP, Z_TOP + 4.2, Z_TOP + 8.2
    T = K.Tiered("cliff_house")
    g, gl = T["mobile"], T["laptop"]
    # plinth and body (two storeys), a seaward foundation wall down the cliff
    g.box((x0 - 0.1, y0 - 0.1, z0 - 0.4), (x1 + 0.1, y1 + 0.1, z0 + 0.45), RUIN, bevel=0.02, segments=1)
    g.box((x0, y0, z0 + 0.45), (x1, y1, z_top), STUCCO)
    g.box((x0 + 0.3, y1 - 0.4, Z_TOP - 6.5), (x1 - 0.3, y1 + 0.3, z0 - 0.38), RUIN)
    for xx in (x0 + 0.3, (x0 + x1) / 2 - 0.4, x1 - 1.1):
        g.box((xx, y1 + 0.3, Z_TOP - 7.0), (xx + 0.8, y1 + 1.4, z0 - 0.38), RUIN)
    # string course and cornice, roof parapet with coping
    g.box((x0 - 0.08, y0 - 0.08, z_mid - 0.18), (x1 + 0.08, y1 + 0.08, z_mid), RUIN, bevel=0.02, segments=1)
    # S3 / spec B2-4: a 0.45 m stepped cornice (cyma band, 0.30 m, then a fillet 0.15 m) with a dentil course on Laptop
    g.box((x0 - 0.16, y0 - 0.16, z_top - 0.45), (x1 + 0.16, y1 + 0.16, z_top - 0.15), RUIN, bevel=0.02, segments=1)
    g.box((x0 - 0.30, y0 - 0.30, z_top - 0.15), (x1 + 0.30, y1 + 0.30, z_top), RUIN, bevel=0.02, segments=1)
    for xx in [x0 + 0.2 + 0.42 * k for k in range(int((x1 - x0 - 0.4) / 0.42) + 1)]:
        gl.box((xx, y1 + 0.16, z_top - 0.58), (xx + 0.2, y1 + 0.24, z_top - 0.45), RUIN)
        gl.box((xx, y0 - 0.24, z_top - 0.58), (xx + 0.2, y0 - 0.16, z_top - 0.45), RUIN)
    for yy in [y0 + 0.2 + 0.42 * k for k in range(int((y1 - y0 - 0.4) / 0.42) + 1)]:
        gl.box((x0 - 0.24, yy, z_top - 0.58), (x0 - 0.16, yy + 0.2, z_top - 0.45), RUIN)
    g.box((x0, y0, z_top), (x1, y1, z_top + 0.9), STUCCO)
    g.box((x0 - 0.06, y0 - 0.06, z_top + 0.9), (x1 + 0.06, y1 + 0.06, z_top + 1.02), RUIN, bevel=0.015, segments=1)
    # openings: boarded windows (proud boards in a recessed reveal) per facade
    def windows(face, spans, zz0, zz1, big=False, lit=()):
        for wi, (a0, a1) in enumerate(spans):
            if face == "w":
                lo, hi = (x0 - 0.02, a0, zz0), (x0 + 0.0, a1, zz1)
                rv = ((x0 - 0.16, a0 - 0.12, zz0 - 0.12), (x0 + 0.01, a1 + 0.12, zz0))
                bd = ((x0 - 0.06, a0 + 0.04, zz0 + 0.04), (x0 - 0.02, a1 - 0.04, zz1 - 0.04))
            elif face == "n":
                lo, hi = (a0, y1, zz0), (a1, y1 + 0.02, zz1)
                rv = ((a0 - 0.12, y1 - 0.01, zz0 - 0.12), (a1 + 0.12, y1 + 0.16, zz0))
                bd = ((a0 + 0.04, y1 + 0.02, zz0 + 0.04), (a1 - 0.04, y1 + 0.06, zz1 - 0.04))
            else:   # 's' (inland front)
                lo, hi = (a0, y0 - 0.02, zz0), (a1, y0, zz1)
                rv = ((a0 - 0.12, y0 - 0.16, zz0 - 0.12), (a1 + 0.12, y0 + 0.01, zz0))
                bd = ((a0 + 0.04, y0 - 0.06, zz0 + 0.04), (a1 - 0.04, y0 - 0.02, zz1 - 0.04))
            g.box(*rv, RUIN, bevel=0.01, segments=1)                 # sill
            if wi in lit:
                # the caretaker's office: unboarded, frosted glass lit from inside (Phase 4c), a mullion and transom bar
                O.lit_pane(g, bd[0], bd[1], FROST, bays=1)
                (lo_, hi_) = bd
                if face == "w":
                    gl.box((lo_[0] - 0.02, (lo_[1] + hi_[1]) / 2 - 0.03, lo_[2]), (lo_[0] + 0.0, (lo_[1] + hi_[1]) / 2 + 0.03, hi_[2]), WOOD)
                    gl.box((lo_[0] - 0.02, lo_[1], hi_[2] - 0.62), (lo_[0] + 0.0, hi_[1], hi_[2] - 0.56), WOOD)
            else:
                # spec B2-4: a pair of louvred shutter leaves 0.05 m proud of the reveal (Mobile: two flat leaves with a
                # centre gap; Laptop: the louvre slats on top)
                (lo_, hi_) = bd
                al = 1 if face == "w" else 0                         # the axis the window runs along
                mid = (lo_[al] + hi_[al]) / 2
                for (u0, u1) in ((lo_[al], mid - 0.012), (mid + 0.012, hi_[al])):
                    c0, c1 = list(lo_), list(hi_)
                    c0[al], c1[al] = u0, u1
                    g.box(tuple(c0), tuple(c1), BOARD)
                    for zl in [lo_[2] + 0.18 + 0.2 * k for k in range(int((hi_[2] - lo_[2] - 0.3) / 0.2))]:
                        s0, s1 = list(lo_), list(hi_)
                        s0[al], s1[al] = u0 + 0.05, u1 - 0.05
                        s0[2], s1[2] = zl, zl + 0.06
                        if face == "w":
                            s0[0], s1[0] = lo_[0] - 0.03, lo_[0]
                        elif face == "n":
                            s0[1], s1[1] = hi_[1], hi_[1] + 0.03
                        else:
                            s0[1], s1[1] = lo_[1] - 0.03, lo_[1]
                        gl.box(tuple(s0), tuple(s1), BOARD)
            # frame: head and jambs 12 mm proud of the boarding
            if face == "w":
                gl.box((x0 - 0.1, a0 - 0.08, zz1 - 0.02), (x0 + 0.0, a1 + 0.08, zz1 + 0.1), RUIN)
            elif face == "n":
                gl.box((a0 - 0.08, y1 - 0.0, zz1 - 0.02), (a1 + 0.08, y1 + 0.1, zz1 + 0.1), RUIN)
            else:
                gl.box((a0 - 0.08, y0 - 0.1, zz1 - 0.02), (a1 + 0.08, y0 + 0.0, zz1 + 0.1), RUIN)
    # terrace (west) side: door with canopy, the plaque bay (legacy y 2.2) kept clear, windows
    windows("w", [(-2.2, -1.0), (4.4, 6.2)], z0 + 1.0, z0 + 3.4)
    windows("w", [(-2.2, -0.6), (0.4, 2.0), (3.0, 4.6), (5.4, 6.6)], z_mid + 0.7, z_mid + 3.0, lit=(1, 2))
    # seaward picture windows (the restaurant's ocean room)
    windows("n", [(x0 + 0.8 + i * 3.25, x0 + 3.6 + i * 3.25) for i in range(4)], z0 + 0.9, z0 + 3.6, big=True)
    windows("n", [(x0 + 0.8 + i * 3.25, x0 + 3.6 + i * 3.25) for i in range(4)], z_mid + 0.7, z_mid + 3.1)
    # Phase 4c: cast pilasters between the seaward bays (full height) and the terrace side's upper bays, so the
    # long facades read as a 1909-style concrete front rather than a plain box
    for i in range(3):
        xc = x0 + 3.825 + 3.25 * i
        g.box((xc - 0.15, y1 - 0.01, z0 + 0.45), (xc + 0.15, y1 + 0.12, z_top - 0.23), RUIN)
    for yc in (-0.1, 2.5, 5.0):
        g.box((x0 - 0.12, yc - 0.15, z_mid), (x0 + 0.01, yc + 0.15, z_top - 0.23), RUIN)
    # inland front pilasters: full height at the corners, upper storey only between the bays
    for xc, zlo in ((x0 + 0.15, z0 + 0.45), (x1 - 0.15, z0 + 0.45), (10.1, z_mid), (13.5, z_mid), (16.9, z_mid)):
        g.box((xc - 0.15, y0 - 0.15, zlo), (xc + 0.15, y0 + 0.06, z_top - 0.23), STUCCO)
    # seaward terrace wing (spec B2-4): a 12 x 3.6 m cast deck on four piers off the sea front, with a pipe rail. Not a
    # walkable support (the restaurant's closed terrace); it gives the sea elevation its foreground plane
    wx0, wx1, wy0, wy1 = x0 + 0.8, x0 + 12.8, y1, y1 + 3.6
    g.box((wx0, wy0, z0 - 0.45), (wx1, wy1, z0 - 0.05), RUIN, bevel=0.02, segments=1)
    g.box((wx0 - 0.1, wy1 - 0.12, z0 - 0.05), (wx1 + 0.1, wy1, z0 + 0.1), RUIN)                 # kerb
    for xx in (wx0 + 0.9, wx0 + 4.6, wx0 + 8.2, wx1 - 0.9):
        g.box((xx - 0.3, wy1 - 1.2, z0 - 5.8), (xx + 0.3, wy1 - 0.6, z0 - 0.45), RUIN)
        g.box((xx - 0.45, wy1 - 1.35, z0 - 0.75), (xx + 0.45, wy1 - 0.45, z0 - 0.45), RUIN)    # pier cap
    # inland front: main entrance, marquee canopy, sign band, windows
    windows("s", [(8.0, 10.6), (16.6, 19.0)], z0 + 1.0, z0 + 3.4)
    windows("s", [(7.6, 9.6), (10.6, 12.6), (14.4, 16.4), (17.4, 19.4)], z_mid + 0.7, z_mid + 3.0)
    g.box((12.2, y0 - 0.14, z0 + 0.46), (14.8, y0 - 0.01, z0 + 3.1), WOOD)          # double door leaves (closed)
    g.box((13.49, y0 - 0.17, z0 + 0.45), (13.51, y0 - 0.14, z0 + 3.1), IRON)
    g.box((11.4, y0 - 1.6, z0 + 3.3), (15.6, y0, z0 + 3.55), RUIN, bevel=0.02, segments=1)   # canopy
    for xx in (11.5, 15.5):                                                                   # canopy brackets (spec B2-4)
        g.prism([(0.0, 0.0), (1.1, 0.0), (0.0, -0.75)], (xx - 0.04, y0, z0 + 3.3), (0, -1, 0), (0, 0, 1), (0.08, 0, 0), IRON)
    g.box((11.0, y0 - 0.12, z0 + 3.68), (16.0, y0 - 0.02, z_mid - 0.22), ("paintedTimber", "2f3a40"))  # sign band
    for xx in (11.55, 15.45):
        # W0-cave B2-5: post runs to 0.05 m below the paving and stands on a 0.18 x 0.18 x 0.02 base plate
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 3.35), (0.0, 3.35)], (xx, y0 - 1.45, z0 - 0.05), IRON, segments=6)
        g.box((xx - 0.09, y0 - 1.45 - 0.09, z0 - 0.0), (xx + 0.09, y0 - 1.45 + 0.09, z0 + 0.02), IRON)
    # west door to the terrace (closed, boarded) with a little hood
    g.box((x0 - 0.12, -0.45, z0 + 0.46), (x0 - 0.01, 0.85, z0 + 2.9), BOARD)
    g.box((x0 - 0.55, -0.65, z0 + 3.0), (x0 + 0.0, 1.05, z0 + 3.16), RUIN, bevel=0.015, segments=1)
    # downpipes and rooftop plant (laptop)
    for (xx, yy) in ((x0 - 0.1, y1 - 0.25), (x1 + 0.1, y1 - 0.25), (x1 + 0.1, y0 + 0.25)):
        gl.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, z_top - z0 + 0.6), (0.0, z_top - z0 + 0.6)], (xx, yy, z0), IRON, segments=6)
    gl.box((12.0, 0.5, z_top + 0.0), (14.6, 2.6, z_top + 1.4), ("concrete", "8a877e"), bevel=0.03, segments=1)
    gl.box((16.0, 3.0, z_top + 0.0), (17.4, 4.0, z_top + 1.1), ("concrete", "8a877e"), bevel=0.03, segments=1)
    T.finish(collide=False)
    K.col_box("cliff_house", x0 - 0.1, y0 - 0.1, Z_TOP, x1 + 0.1, y1 + 0.1, z_top)
    K.col_box("cliff_house_canopy_posts", 11.45, y0 - 1.55, Z_TOP, 15.65, y0 - 1.35, Z_TOP + 3.3)
    # the four-generation timeline plaque on the terrace wall (legacy x 6.16, z 1.45)
    g = K.Geo()
    P.plaque(g, (x0 - 0.0, 2.2, Z_TOP + 1.45), "w", 1.45, 0.95, metal=BRONZE)
    g.build("cliff_house_plaque")


with part("coast"):
    cliff_house()
    clamp(CLIFF_HOUSE[0] + 0.8, CLIFF_HOUSE[3], CLIFF_HOUSE[0] + 12.8, CLIFF_HOUSE[3] + 3.6, Z_TOP - 0.05, margin=0.3, depth=0.6)
    _wx0 = CLIFF_HOUSE[0] + 0.8
    P.pipe_rail("cliff_house_wing_rail", [(_wx0 + 0.12, CLIFF_HOUSE[3] + 3.45), (_wx0 + 11.88, CLIFF_HOUSE[3] + 3.45),
                                          (_wx0 + 11.88, CLIFF_HOUSE[3] + 0.1)], lambda x, y: Z_TOP + 0.1, height=1.0, collide=False)


# ==================================================================================== DESCENT (zone 5a2): gate, five flights, four landings
def flight_z(x, y):
    """Walking height on the descent at (x, y) (used by the rails and lights)."""
    if y < L1[1] and L1[0] - 0.3 <= x <= -4.1 + 0.3:                       # F1 (rises inland, -Y)
        return min(Z_TOP, L1[4] + RISE * math.ceil(max(0.0, (L1[1] - y)) / RUN - 1e-6))
    if y > L4[3] and x > F5_X0 - 0.5:                                      # F5 (rises inland, -Y)
        k = math.ceil(max(0.0, 18.4 - y) / RUN - 1e-6)
        return min(L4[4], 0.175 * k)
    for (xa, xb, za, zb) in ((L1[0], L1[2], L1[4], L1[4]), (L1[2], L2[0], None, None), (L2[0], L2[2], L2[4], L2[4]),
                             (L2[2], L3[0], None, None), (L3[0], L3[2], L3[4], L3[4]), (L3[2], L4[0], None, None),
                             (L4[0], L4[2] + 1.0, L4[4], L4[4])):
        if xa <= x <= xb:
            if za is not None:
                return za
            # a west-rising flight from xb (low) to xa (high)
            z_low = {L2[0]: L2[4], L3[0]: L3[4], L4[0]: L4[4]}[xb]
            k = math.ceil(max(0.0, xb - x) / RUN - 1e-6)
            return z_low + RISE * k
    return Z_TOP


with part("coast"):
    # gate sill, split on the door plane (zone boundary)
    slab("gate_sill_5a1", GATE_X0, PARAPET_Y0, GATE_X1, GATE_Y, Z_TOP, DECK)
    slab("gate_sill_5a2", GATE_X0, GATE_Y, GATE_X1, PARAPET_Y1, Z_TOP, DECK)
    # the stairhead gate (door 5a1 -> 5a2): a wrought-iron park gate hung on the west pier, swinging onto the terrace
    P.iron_gate("stairhead_gate", (GATE_X0 + 0.02, GATE_Y, Z_TOP + 0.01), GATE_X1 - GATE_X0 - 0.04, 1.42, (1.0, 0.0), -math.pi / 2 * 0.97,
                Z1, Z2, "hotspot_5a1_to_sutro_baths_stairs", IRON,
                solid=((GATE_X0, GATE_Y - 0.08, Z_TOP), (GATE_X1, GATE_Y + 0.08, Z_TOP + 1.6)))
    # F1: from the gate seaward down to the first landing (authored uphill, like K.stairs)
    P.concrete_flight("f1", (-5.5, L1[1], L1[4]), "s", RISE, RUN, 2.8, 10, RUIN, cheek="both", cheek_h=0.75)
    for nm, (x0, y0, x1, y1, z) in (("landing_1", L1), ("landing_2", L2), ("landing_3", L3), ("landing_4", L4)):
        slab(nm, x0, y0, x1, y1, z, DECK, thick=0.5)
        clamp(x0, y0, x1, y1, z, margin=0.5, depth=0.5)
    P.concrete_flight("f2", (L2[0], 13.0, L2[4]), "w", RISE, RUN, 2.4, 16, RUIN)
    P.concrete_flight("f3", (L3[0], 13.0, L3[4]), "w", RISE, RUN, 2.4, 16, RUIN)
    P.concrete_flight("f4", (L4[0], 13.0, L4[4]), "w", RISE, RUN, 2.4, 13, RUIN)
    P.concrete_flight("f5", ((F5_X0 + F5_X1) / 2, 18.4, Z_DECK), "s", 0.175, RUN, F5_X1 - F5_X0, 12, RUIN, cheek="both")

    # solid stair masses under the flights down to the cliff (no daylight under a flight)
    g = K.Geo()
    for (xa, xb, za, zb, y0, y1) in ((-1.6, L2[0], L1[4], L2[4], 11.8, 14.2), (L2[2], L3[0], L2[4], L3[4], 11.8, 14.2),
                                     (L3[2], L4[0], L3[4], L4[4], 11.8, 14.2)):
        g.prism([(xa, za - 0.32), (xb, zb - 0.32), (xb, zb - 4.0), (xa, za - 4.0)], (0, y1 - 0.02, 0), (1, 0, 0), (0, 0, 1),
                (0, -(y1 - y0) + 0.04, 0), RUIN)
    g.prism([(L1[1], L1[4] - 0.32), (PARAPET_Y1, Z_TOP - 0.32), (PARAPET_Y1, Z_TOP - 5.0), (L1[1], L1[4] - 5.0)], (-6.88, 0, 0), (0, 1, 0),
            (0, 0, 1), (2.76, 0, 0), RUIN)
    g.prism([(14.2, L4[4] - 0.32), (18.4, -0.32), (18.4, -1.5), (14.2, L4[4] - 4.0)], (F5_X0 + 0.02, 0, 0), (0, 1, 0), (0, 0, 1),
            (F5_X1 - F5_X0 - 0.04, 0, 0), RUIN)
    # W0-cave B2-6: solid under landing 4 down to the deck, so no sky or water shows beneath its edges
    g.box((L4[0] + 0.02, L4[1] + 0.02, Z_DECK - 0.5), (L4[2] - 0.02, L4[3] + 0.02, L4[4] - 0.3), RUIN)
    # ...and in the strip beside the flight, between the stair mass and the deck, which had no floor under it
    g.box((F5_X1 - 0.02, 14.2, Z_DECK - 1.5), (25.52, 18.42, Z_DECK - 0.05), RUIN)
    g.box((14.0, 14.2, Z_DECK - 1.5), (F5_X0 + 0.02, 18.42, Z_DECK - 0.05), RUIN)
    g.build("stair_masses")

    # retaining walls on the inland side of the landings and flights F2-F4, capped
    g = K.Geo()
    runs = [((-4.1, 11.6), (-1.6, 11.6), L1[4]), ((-1.6, 11.8), (L2[0], 11.8), None), ((L2[0], 11.8), (L2[2], 11.8), L2[4]),
            ((L2[2], 11.8), (L3[0], 11.8), None), ((L3[0], L3[1]), (L3[2], L3[1]), L3[4]), ((L3[2], 11.8), (L4[0], 11.8), None),
            ((L4[0], 11.8), (L4[2], 11.8), L4[4])]
    for (a, b, zc) in runs:
        n = max(1, int(abs(b[0] - a[0]) / 1.0))
        for i in range(n):
            xa = a[0] + (b[0] - a[0]) * i / n
            xb = a[0] + (b[0] - a[0]) * (i + 1) / n
            zl = zc if zc is not None else max(flight_z(xa + 0.01, a[1] + 0.2), flight_z(xb - 0.01, a[1] + 0.2))
            g.box((xa, a[1] - 0.45, zl - 0.6), (xb, a[1] - 0.01, zl + 2.3), RUIN)
            g.box((xa, a[1] - 0.5, zl + 2.3), (xb, a[1] + 0.04, zl + 2.42), RUIN)
    g.build("retaining_walls")
    clamp(-7.2, 8.0, -3.8, 11.6, L1[4], margin=0.3, depth=0.6)

    # seaward pipe rails (and the landings' outer edges), posts on the walking surface
    P.pipe_rail("rail_l1", [(-6.85, 11.65), (-6.85, 14.35), (-1.6, 14.35)], lambda x, y: L1[4])
    P.pipe_rail("rail_f2", [(-1.6, 14.15), (L2[0], 14.15)], lambda x, y: flight_z(x, 13.0))
    P.pipe_rail("rail_l2", [(L2[0], 14.75), (L2[2] - 0.05, 14.75), (L2[2] - 0.05, 14.2)], lambda x, y: L2[4])
    P.pipe_rail("rail_f3", [(L2[2], 14.15), (L3[0], 14.15)], lambda x, y: flight_z(x, 13.0))
    P.pipe_rail("rail_l3", [(L3[0] + 0.05, 14.2), (L3[0] + 0.05, 15.55), (L3[2] - 0.05, 15.55), (L3[2] - 0.05, 14.2)],
                lambda x, y: L3[4])
    P.pipe_rail("rail_f4", [(L3[2], 14.15), (L4[0], 14.15)], lambda x, y: flight_z(x, 13.0))
    P.pipe_rail("rail_l4", [(L4[2] - 0.05, 11.85), (L4[2] - 0.05, 14.2)], lambda x, y: L4[4])
    for i, xx in enumerate((F5_X0 + 0.05, F5_X1 - 0.05)):
        P.pipe_rail(f"rail_f5_{i}", [(xx, 14.25), (xx, 18.35)], lambda x, y: flight_z(F5_X0 + 1.0, y))
    # low path lights on the cheek / rail line (emissive bands; a few real lights below)
    for i, (x, y) in enumerate(((-1.9, 11.75), (5.5, 11.95), (9.8, 11.95), (14.8, 11.6), (19.3, 11.95), (23.0, 11.95))):
        P.bollard_light(f"path_bollard_{i}", (x, y + 0.16, flight_z(x, 13.0)))
    # the landing lights are bracket lanterns on the retaining walls (Phase 4c: they had no fixture), each with a
    # ground pool on its landing
    T = K.Tiered("descent_lanterns")
    for (lid, x, y_face, zl, inten, dist, tier_) in (("descent_l1", -3.9, 11.59, L1[4], 4.0, 8.0, "mobile"),
                                                     ("descent_l2", 5.5, 11.79, L2[4], 3.5, 7.0, "laptop"),
                                                     ("descent_l3", 14.8, 11.39, L3[4], 4.0, 8.0, "mobile"),
                                                     ("descent_l4", 23.0, 11.79, L4[4], 3.5, 7.0, "laptop")):
        b = P.wall_lantern(T["mobile"], T["laptop"], (x, y_face, zl + 2.15), (0.0, 1.0), glass=LAMPGLASS)
        light(lid, b, [Z2], inten, dist, min_tier=tier_, pool=True)
    T.finish(collide=False)
    # mid-cliff terrace furniture: a bench and an interpretive sign on the second landing
    P.bench("bench_l3", (15.6, 12.2, L3[4]), "n")
    g = K.Geo()
    g.box((5.3, 12.05, L2[4] - 0.03), (5.42, 12.17, L2[4] + 0.85), IRON)
    g.box((5.9, 12.05, L2[4] - 0.03), (6.02, 12.17, L2[4] + 0.85), IRON)
    g.prism([(0.0, 0.0), (0.42, 0.0), (0.42, 0.06), (0.0, 0.32)], (5.15, 12.0, L2[4] + 0.85), (0, 1, 0), (0, 0, 1), (1.02, 0, 0),
            ("paintedTimber", "4e6a5a"))
    g.build("sign_l2")
    K.col_box("sign_l2", 5.15, 12.0, L2[4], 6.17, 12.45, L2[4] + 1.3)


# ==================================================================================== SUTRO BATHS RUINS (zone 5a2)
def basin(name, x0, y0, x1, y1, floor=BASIN_FLOOR, g=None):
    """Flooded basin cut into the deck: algae-stained linings 12 mm inside the deck edges (from the floor
    up to just under the deck slab's bottom face) and a floor slab."""
    g.box((x0, y0, floor - 0.3), (x1, y1, floor), LINING)
    e, t = 0.012, 0.12
    top = -0.40
    g.box((x0 + e, y0 + e, floor - 0.02), (x0 + e + t, y1 - e, top), LINING)
    g.box((x1 - e - t, y0 + e, floor - 0.02), (x1 - e, y1 - e, top), LINING)
    g.box((x0 + e + t, y0 + e, floor - 0.02), (x1 - e - t, y0 + e + t, top), LINING)
    g.box((x0 + e + t, y1 - e - t, floor - 0.02), (x1 - e - t, y1 - e, top), LINING)
    # spec B2-10: the water reads darker toward the middle (two stepped, darker floor patches) with a 0.1 m algae line on the walls
    g.box((x0 + 0.45, y0 + 0.45, floor), (x1 - 0.45, y1 - 0.45, floor + 0.006), CAVE_FLOOR)
    g.box((x0 + 1.4, y0 + 1.4, floor), (x1 - 1.4, y1 - 1.4, floor + 0.012), BASALT)
    a_, h0_, h1_ = e + t, -0.56, -0.46
    g.box((x0 + a_, y0 + a_, h0_), (x0 + a_ + 0.02, y1 - a_, h1_), GRASS)
    g.box((x1 - a_ - 0.02, y0 + a_, h0_), (x1 - a_, y1 - a_, h1_), GRASS)
    g.box((x0 + a_ + 0.02, y0 + a_, h0_), (x1 - a_ - 0.02, y0 + a_ + 0.02, h1_), GRASS)
    g.box((x0 + a_ + 0.02, y1 - a_ - 0.02, h0_), (x1 - a_ - 0.02, y1 - a_, h1_), GRASS)


def torus(R, r, nu, nv):
    import bmesh
    bm = bmesh.new()
    rings = []
    for i in range(nu):
        a = 2 * math.pi * i / nu
        ring = []
        for j in range(nv):
            b = 2 * math.pi * j / nv
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        rings.append(ring)
    for i in range(nu):
        for j in range(nv):
            a, b2 = rings[i], rings[(i + 1) % nu]
            bm.faces.new((a[j], b2[j], b2[(j + 1) % nv], a[(j + 1) % nv]))
    return bm


IRON_CAST = ("castIron", "4a3a30")


def stanchion(name, x, y, d=-1, wheel=True):
    """Sluice-gate stanchion: grated pit at (x, y) with the toothed rack stem rising out of it, and a cast-iron
    pedestal, gearbox and handwheel on the `d` side (-1 = west of the pit, +1 = east), away from its basin."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((x - 0.42, y - 0.42, Z_DECK - 0.15), (x + 0.42, y + 0.42, Z_DECK + 0.012), RUST)          # pit frame (12 mm proud)
    for k in range(5):
        yy = y - 0.34 + k * 0.17
        gl.box((x - 0.36, yy, Z_DECK + 0.012), (x + 0.36, yy + 0.04, Z_DECK + 0.03), RUST)
    px = x + d * 0.5
    g.lathe([(0.0, 0.0), (0.24, 0.0), (0.24, 0.06), (0.16, 0.12), (0.12, 0.7), (0.15, 0.78), (0.15, 0.95), (0.0, 0.95)],
            (px, y, Z_DECK - 0.02), IRON_CAST, segments=8)
    g.box((px - 0.14, y - 0.16, Z_DECK + 0.93), (px + 0.14, y + 0.16, Z_DECK + 1.18), IRON_CAST, bevel=0.02, segments=1)
    g.box((x - 0.05, y - 0.05, Z_DECK - 0.4), (x + 0.05, y + 0.05, Z_DECK + 1.55), RUST)
    tx0, tx1 = (x + 0.05, x + 0.085) if d > 0 else (x - 0.085, x - 0.05)
    for k in range(10):
        gl.box((tx0, y - 0.035, Z_DECK + 0.1 + k * 0.14), (tx1, y + 0.035, Z_DECK + 0.16 + k * 0.14), RUST)
    g.box((min(x, px), y - 0.07, Z_DECK + 1.0), (max(x, px), y + 0.07, Z_DECK + 1.12), IRON_CAST)
    bx = px + d * 0.14
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.16), (0.0, 0.16)], (0, 0, 0), IRON_CAST, segments=8,
            M=P.tr(bx, y, Z_DECK + 1.06) @ P.ry(d * math.pi / 2))
    if wheel:
        rim = K.Geo() if name == "sluice_gate_3" else g
        wx = px + d * 0.28
        rim.add(torus(0.27, 0.028, 16, 6), IRON_CAST, P.tr(wx, y, Z_DECK + 1.06) @ P.ry(math.pi / 2))
        for k in range(5):
            a = k * 2 * math.pi / 5
            P.tube(rim, (wx, y, Z_DECK + 1.06), (wx, y + 0.26 * math.cos(a), Z_DECK + 1.06 + 0.26 * math.sin(a)), 0.016, IRON_CAST, segments=4)
        if rim is not g:
            rim.build("PZLSTAND_puzzle_17_sutro_tide_sluice_wheel")
    T.cols.append(((min(x - 0.1, px - 0.3), y - 0.25, Z_DECK), (max(x + 0.1, px + 0.3), y + 0.25, Z_DECK + 1.3)))
    T.finish(collide=True)


shore_landings = []


def shore_flight(name, start, direction, width, risers, material, rock_foot=True, rock_head=False):
    """Keep the footprint and use the upper landing as the final riser."""
    dx, dy = {"e": (1, 0), "s": (0, -1)}[direction]
    length = RUN * risers
    P.concrete_flight(name, start, direction, RISE, length / (risers - 1), width, risers - 1, material)
    x, y = start[0] + dx * length, start[1] + dy * length
    # The first strip of the landing is the final tread. Give it its own support at the exact landing height.
    half_x, half_y = abs(dy) * width / 2, abs(dx) * width / 2
    shore_landings.append((f"{name}_tread_{risers:02d}",
                           (x - half_x, y + dy * RUN - half_y, x + dx * RUN + half_x, y + half_y),
                           start[2] + risers * RISE))
    # Cut horizontal landing stones into the uneven shelf at the foot and head.
    for label, along, height, depth in (("foot", 0, start[2], -0.48), ("head", length, start[2] + risers * RISE, 0.48)):
        if (label == "foot" and not rock_foot) or (label == "head" and not rock_head):
            continue
        x, y = start[0] + dx * along, start[1] + dy * along
        xx, yy = x + dx * depth, y + dy * depth
        slab(f"{name}_{label}_stone", min(x, xx) - abs(dy) * width / 2, min(y, yy) - abs(dx) * width / 2,
             max(x, xx) + abs(dy) * width / 2, max(y, yy) + abs(dx) * width / 2,
             height, ROCK, thick=1.25, nav=False)


DECK_THICK = 0.45
with part("coast"):
    # --- deck (z 0): south and main pieces minus basins and the gallery stair footprint ----------------
    holes = list(BASINS.values()) + [(GAL_STAIR[0], 15.1, GAL_STAIR[1], 17.2)]
    pieces = rect_minus((14.0, 18.4, 25.5, SEAWALL_Y0), holes) + rect_minus((25.5, 15.1, PORTAL_X, SEAWALL_Y0), holes)
    for i, (x0, y0, x1, y1) in enumerate(pieces):
        slab(f"deck_{i:02d}", x0, y0, x1, y1, Z_DECK, DECK, thick=DECK_THICK)
    CLAMPS.append((13.4, 14.5, PORTAL_X + 0.3, SEAWALL_Y1 + 0.6, Z_DECK - 0.7))
    g = K.Geo()
    for nm, r in BASINS.items():
        basin(nm, *r, g=g)
    g.build("basins")
    # Empty-level origins and usable plan extents for the four live pool surfaces.
    for pool, basin_id in (("upper", "upper"), ("middle", "b1"), ("west", "b2"), ("cave", "b3")):
        x0, y0, x1, y1 = BASINS[basin_id]
        marker = K._empty("PZLWATER_" + pool, ((x0+x1)/2, (y0+y1)/2, BASIN_FLOOR+.02))
        marker.scale = (x1-x0-.04, y1-y0-.04, 1)
    K._empty("PZL_puzzle_17", L(Z2, 1.8, 1.4, -2.4))


    # --- bathhouse gallery (z 1.08) on the inland side, its stair, the back wall -----------------------
    slab("gallery", *GALLERY, Z_GAL, DECK, thick=1.5)
    clamp(*GALLERY, Z_GAL, margin=0.6, depth=1.5)
    P.concrete_flight("gallery_stair", ((GAL_STAIR[0] + GAL_STAIR[1]) / 2, 17.2, Z_DECK), "s", RISE, RUN,
                      GAL_STAIR[1] - GAL_STAIR[0], 6, RUIN, cheek="both", cheek_h=0.5)
    g = K.Geo()
    gl = K.Geo()
    P.ruin_wall(g, (GALLERY[0] - 0.3, 12.35), (GALLERY[2] + 0.3, 12.35), Z_GAL, 4.6, 0.5, RUIN, 71,
                arches=[(2.8, 2.0, 2.4), (6.6, 2.0, 2.4), (10.4, 2.0, 2.4), (13.8, 1.6, 2.1)], broken=1.4, rebar=RUST, gl=gl)
    for i, xc in enumerate((28.0, 31.8, 35.6, 39.0)):          # rubble in the blind arches (the cliff slumped in)
        P.rock(g, (xc, 12.1, Z_GAL + 0.3), (0.9, 0.5, 0.9), ROCK, 300 + i, subdiv=1)
    g.box((GALLERY[0] + 0.012, GALLERY[3] - 0.25, Z_DECK - 0.1), (GALLERY[2] - 0.012, GALLERY[3] - 0.012, Z_GAL - 0.02), RUIN)
    for i in range(10):
        xx = GALLERY[0] + 0.6 + i * 1.6
        if GAL_STAIR[0] - 0.3 < xx < GAL_STAIR[1] + 0.3:
            continue
        hh = 0.95 if i % 3 else 0.45
        g.box((xx - 0.14, GALLERY[3] - 0.24, Z_GAL - 0.02), (xx + 0.14, GALLERY[3] + 0.04, Z_GAL + hh), RUIN, bevel=0.015, segments=1)
        K.col_box(f"gallery_pier_{i}", xx - 0.14, GALLERY[3] - 0.24, Z_GAL, xx + 0.14, GALLERY[3] + 0.04, Z_GAL + hh)
    g.build("gallery_walls")
    gl.build("gallery_rebar", tier="laptop")
    K.col_box("gallery_back_wall", GALLERY[0] - 0.3, 12.1, Z_GAL, GALLERY[2] + 0.3, 12.6, Z_GAL + 3.0)
    K.col_box("gallery_front_w", GALLERY[0], GALLERY[3] - 0.25, Z_DECK, GAL_STAIR[0] - 0.22, GALLERY[3], Z_GAL - 0.02)
    K.col_box("gallery_front_e", GAL_STAIR[1] + 0.22, GALLERY[3] - 0.25, Z_DECK, GALLERY[2], GALLERY[3], Z_GAL - 0.02)
    K.col_box("gallery_end_w", GALLERY[0] - 0.4, 12.1, Z_DECK, GALLERY[0], GALLERY[3], Z_GAL + 1.0)
    K.col_box("gallery_end_e", GALLERY[2], 12.1, Z_DECK, GALLERY[2] + 0.4, GALLERY[3], Z_GAL + 1.0)

    # --- south end wall, the cliff foot along the south deck, a broken wall standing in the big basin -----------
    g = K.Geo()
    gl = K.Geo()
    P.ruin_wall(g, (13.75, 18.2), (13.75, SEAWALL_Y1), -1.0, 3.2, 0.5, RUIN, 73, arches=[(5.0, 1.8, 1.6), (10.5, 2.0, 3.4)],
                broken=1.2, rebar=RUST, gl=gl)
    sb = BASINS["south"]
    P.ruin_wall(g, (sb[0] + 0.2, 25.1), (sb[2] - 0.2, 25.1), BASIN_FLOOR, 3.6, 0.4, RUIN, 79,
                arches=[(2.4, 1.6, 2.6), (5.0, 1.6, 2.6), (7.6, 1.6, 2.6)], broken=1.6, rebar=RUST, gl=gl)
    g.box((14.0, 18.0, -0.6), (F5_X0 - 0.05, 18.388, 0.85), RUIN)
    g.box((F5_X1 + 0.05, 17.6, -0.6), (25.5, 18.388, 0.85), RUIN)
    g.build("bath_walls")
    gl.build("bath_rebar", tier="laptop")
    K.col_box("south_end_wall_a", 13.4, 18.2, Z_DECK, 14.0, COVE_GAP[0], Z_DECK + 1.5)
    K.col_box("south_end_wall_b", 13.4, COVE_GAP[1], Z_DECK, 14.0, SEAWALL_Y1, Z_DECK + 1.5)
    # the breach in the south end wall: a sill and rough steps down to the cove's rock shelf
    slab("cove_sill", 13.5, COVE_GAP[0] + 0.1, 14.0, COVE_GAP[1] - 0.1, Z_DECK, DECK, thick=DECK_THICK)
    shore_flight("cove_steps", (COVE[2], (COVE_GAP[0] + COVE_GAP[1]) / 2, Z_SHELF_A), "e", COVE_GAP[1] - COVE_GAP[0] - 0.2, 5, RUIN)
    K.col_box("south_inland_w", 14.0, 17.9, Z_DECK, F5_X0 - 0.05, 18.4, Z_DECK + 0.9)
    K.col_box("south_inland_e", F5_X1 + 0.05, 17.6, Z_DECK, 25.5, 18.4, Z_DECK + 0.9)

    # --- seawall with the weir notch and the south breach --------------------------------------------
    g = K.Geo()
    gl = K.Geo()
    SY = (SEAWALL_Y0 + SEAWALL_Y1) / 2
    for (a0, a1, top) in ((13.75, BREACH[0], 1.6), (BREACH[1], 35.2, 1.6), (35.2, 37.6, 0.55), (37.6, PORTAL_X + 0.2, 1.6)):
        if top > 1.0:
            P.ruin_wall(g, (a0, SY), (a1, SY), -2.6, top + 2.6, SEAWALL_Y1 - SEAWALL_Y0, RUIN, int(a0 * 10), broken=0.7, rebar=RUST, gl=gl)
        else:
            g.box((a0, SEAWALL_Y0, -2.6), (a1, SEAWALL_Y1, top), RUIN)
            g.prism([(SEAWALL_Y1, top - 0.02), (SEAWALL_Y1 + 0.5, top - 0.6), (SEAWALL_Y1, top - 0.6)], (a0 + 0.01, 0, 0), (0, 1, 0),
                    (0, 0, 1), (a1 - a0 - 0.02, 0, 0), RUIN)
        K.col_box(f"seawall_{int(a0 * 10)}", a0, SEAWALL_Y0, Z_DECK, a1, SEAWALL_Y1, Z_DECK + max(top, 1.1))
    gl.box((13.75, SEAWALL_Y1 + 0.012, -2.6), (PORTAL_X + 0.2, SEAWALL_Y1 + 0.05, -0.9), LINING)     # weed-stained skin
    for i, (x, y, s) in enumerate(((14.6, 35.2, 0.55), (17.4, 35.4, 0.6), (14.4, 36.5, 0.5), (17.6, 36.8, 0.45))):
        P.rock(g, (x, y, -0.6), (s, s * 0.8, s * 0.7), RUIN, 400 + i, subdiv=1, rough=0.12)
    g.build("seawall")
    gl.build("seawall_skin", tier="laptop")
    shore_flight("breach_steps", ((BREACH[0] + BREACH[1]) / 2, 36.15, Z_SHELF_A), "s", BREACH[1] - BREACH[0] - 0.1, 5,
                      RUIN)

    # --- sluice gates ---------------------------------------------------------------------------------
    for i in range(4):
        gx, gy, _ = L(Z2, -5.4 + i * 3.6, 0.0, -2.4 - (i % 2) * 2.8)
        stanchion(f"sluice_gate_{i + 1}", gx, gy, d=(1 if i == 2 else -1), wheel=(i != 3))
    g = K.Geo()
    for (xf, sgn, y0, y1) in ((35.932, 1, 30.9, 31.9), (37.732, 1, 27.3, 28.3), (32.468, -1, 23.7, 24.7), (37.732, 1, 20.1, 21.1)):
        # gate plate in iron guides on the basin lining face (12 mm proud of it)
        xa, xb = sorted((xf + sgn * 0.012, xf + sgn * 0.07))
        g.box((xa, y0, BASIN_FLOOR + 0.1), (xb, y1, -0.1), RUST)
        xa, xb = sorted((xf + sgn * 0.012, xf + sgn * 0.1))
        for yy in (y0 - 0.07, y1 + 0.01):
            g.box((xa, yy, BASIN_FLOOR + 0.05), (xb, yy + 0.06, -0.05), IRON_CAST)
    g.build("sluice_frames")

    # --- the Roman-numeral tide gauge standing in the middle north basin --------------------------------
    g = K.Geo()
    gx, gy = 38.1, 26.2
    g.box((gx - 0.24, gy - 0.24, BASIN_FLOOR - 0.05), (gx + 0.24, gy + 0.24, 1.75), RUIN, bevel=0.02, segments=1)
    g.box((gx - 0.29, gy - 0.29, 1.75), (gx + 0.29, gy + 0.29, 1.86), RUIN, bevel=0.02, segments=1)
    g.box((gx - 0.30, gy - 0.13, -0.77), (gx - 0.23, gy + 0.13, 1.47), BRONZE)
    g.build("tide_gauge")
    K.col_box("tide_gauge", gx - 0.3, gy - 0.3, BASIN_FLOOR, gx + 0.3, gy + 0.3, 1.9)

    # --- rusted roof-truss stumps lining the transverse causeway (the old glass roof) --------------------
    T = K.Tiered("truss_stumps")
    g, gl = T["mobile"], T["laptop"]
    for j, yy in enumerate((19.6, 22.6, 26.2, 29.0)):
        for side, xx in enumerate((26.62, 28.58)):
            h = (1.9, 1.1, 2.6, 0.7, 1.5, 2.2, 0.9, 1.7)[j * 2 + side]
            g.box((xx - 0.13, yy - 0.12, Z_DECK - 0.05), (xx + 0.13, yy + 0.12, Z_DECK + 0.08), RUIN)
            g.box((xx - 0.1, yy - 0.012, Z_DECK + 0.08), (xx + 0.1, yy + 0.012, Z_DECK + h), RUST)
            for sx in (-0.1, 0.085):
                g.box((xx + sx, yy - 0.08, Z_DECK + 0.08), (xx + sx + 0.015, yy + 0.08, Z_DECK + h - 0.05), RUST)
            if h > 1.4:                                       # a torn gusset plate at the broken top
                gl.box((xx - 0.012, yy + 0.012, Z_DECK + h - 0.35), (xx + 0.012, yy + 0.22, Z_DECK + h - 0.12), RUST)
            K.col_box(f"truss_stump_{j}_{side}", xx - 0.14, yy - 0.13, Z_DECK, xx + 0.14, yy + 0.13, Z_DECK + h)
    T.finish(collide=False)

    # --- rubble on the causeways ------------------------------------------------------------------------
    g = K.Geo()
    for i, (x, y, s) in enumerate(((14.6, 19.1, 0.45), (24.9, 33.6, 0.35), (40.4, 16.0, 0.6), (40.5, 33.6, 0.4), (25.9, 15.7, 0.5),
                                   (36.1, 15.6, 0.4), (19.4, 33.7, 0.3))):
        P.rock(g, (x, y, Z_DECK - 0.05), (s, s * 0.85, s * 0.6), RUIN, 500 + i, subdiv=1, rough=0.15)
        K.col_box(f"rubble_{i}", x - s * 0.8, y - s * 0.7, Z_DECK, x + s * 0.8, y + s * 0.7, Z_DECK + s * 0.5)
    # Phase 4c: fallen pieces of the bathhouse on the quiet west and south causeways (clear of every hotspot,
    # camera node and the descent's landing): broken wall slabs, a toppled column drum, a voussoir
    for i, (x, y, yaw, (sx, sy, sz), tilt) in enumerate((((14.75, 22.8, 0.3, (0.9, 0.55, 0.45), 0.12)),
                                                        ((21.4, 33.85, -0.15, (1.3, 0.4, 0.6), -0.3)),
                                                        ((30.4, 33.9, 0.1, (1.0, 0.38, 0.5), 0.25)))):
        M = P.tr(x, y, Z_DECK + sz * 0.35) @ P.rz(yaw) @ P.rx(tilt)
        g.box((-sx / 2, -sy / 2, -sz / 2), (sx / 2, sy / 2, sz / 2), RUIN, M, bevel=0.04, segments=1)
        e = max(sx, sy) * 0.55
        K.col_box(f"ruin_fragment_{i}", x - e, y - e * 0.8, Z_DECK, x + e, y + e * 0.8, Z_DECK + sz * 0.8)
    g.lathe([(0.0, 0.0), (0.34, 0.0), (0.36, 0.08), (0.36, 0.86), (0.34, 0.94), (0.0, 0.94)], (0, 0, 0), RUIN, segments=10,
            M=P.tr(14.55, 27.6, Z_DECK + 0.3) @ P.rz(1.75) @ P.ry(math.pi / 2))
    K.col_box("ruin_drum", 14.2, 27.1, Z_DECK, 14.95, 28.1, Z_DECK + 0.66)
    g.build("bath_rubble")
    # broken slabs lying in the flooded basins (Laptop; below the deck, no collision)
    gl = K.Geo()
    for i, (x, y, z, yaw, tilt) in enumerate(((19.2, 22.6, -1.45, 0.4, 0.5), (23.8, 27.6, -1.5, -0.6, -0.35), (30.6, 21.4, -1.55, 0.2, 0.42),
                                              (31.0, 27.2, -1.6, 1.1, -0.25))):
        gl.box((-0.7, -0.45, -0.12), (0.7, 0.45, 0.12), RUIN, P.tr(x, y, z) @ P.rz(yaw) @ P.rx(tilt), bevel=0.03, segments=1)
    gl.build("bath_rubble_basins", tier="laptop")


# ==================================================================================== SHORE: tide-pool shelves, intake pipe, sea stacks
TIDE_POOLS = [(20.5, 42.3, 23.0, 44.4), (27.0, 38.0, 29.8, 40.4), (14.0, 42.6, 15.9, 44.6),
              (16.0, 47.5, 18.6, 50.0), (27.0, 48.0, 30.0, 50.4), (38.5, 44.0, 41.0, 46.5)]      # Area B adds the last three
with part("coast"):
    # walkable rock shelves: flat NAV patches under a natural, slightly uneven rock surface (feet sink <= 6 cm)
    SHELF_A_R = (10.0, 36.15, 24.0, 40.0)
    shelf_b = rect_minus((12.0, 41.4, 34.0, 45.5), TIDE_POOLS) + rect_minus((24.0, 37.0, 34.0, 41.4), TIDE_POOLS)
    K.nav_box("shelf_a", *SHELF_A_R, Z_SHELF_A)
    # Area B (layout plan section 3): the tide-pool bench, shelves grown seaward round the end of the intake pipe
    SHELF_C, SHELF_LINK, SHELF_D = (10.0, 45.5, 34.0, 53.0), (34.0, 50.9, 36.0, 53.0), (36.0, 40.0, 43.0, 53.0)
    new_shelf = [("shelf_c", p) for p in rect_minus(SHELF_C, TIDE_POOLS)] + [("shelf_c_link", SHELF_LINK)] + \
                [("shelf_d", p) for p in rect_minus(SHELF_D, TIDE_POOLS)]
    for i, (nm, (x0, y0, x1, y1)) in enumerate(new_shelf):
        K.nav_box(f"{nm}_{i:02d}", x0, y0, x1, y1, Z_SHELF_B)
    for r in (SHELF_C, SHELF_LINK, SHELF_D):
        clamp(*r, Z_SHELF_B, margin=0.6, depth=0.6)
    for i, (x0, y0, x1, y1) in enumerate(shelf_b):
        K.nav_box(f"shelf_b_{i:02d}", x0, y0, x1, y1, Z_SHELF_B)
    for (x0, y0, x1, y1, z) in ((10.0, 36.15, 24.0, 40.0, Z_SHELF_A), (12.0, 41.4, 34.0, 45.5, Z_SHELF_B), (24.0, 37.0, 34.0, 41.4, Z_SHELF_B)):
        clamp(x0, y0, x1, y1, z, margin=0.6, depth=0.6)
    for (x0, y0, x1, y1) in TIDE_POOLS:
        CLAMPS.append((x0 - 0.3, y0 - 0.3, x1 + 0.3, y1 + 0.3, -3.6))
    shore_flight("shelf_steps", (17.7, 41.4, Z_SHELF_B), "s", 3.4, 4, ROCK, rock_head=True)
    K.nav_box("cove_shelf", *COVE, Z_SHELF_A)
    clamp(*COVE, Z_SHELF_A, margin=0.6, depth=0.6)
    K.col_box("cove_edge_s", COVE[0], COVE[1] - 0.6, Z_SHELF_A, 13.5, COVE[1], Z_SHELF_A + 1.2)
    K.col_box("cove_edge_n", COVE[0], COVE[3], Z_SHELF_A, 13.5, COVE[3] + 0.6, Z_SHELF_A + 1.2)
    K.col_box("cove_wall_foot", COVE[2], COVE[1], Z_SHELF_A, 13.45, COVE_GAP[0], Z_SHELF_A + 1.2)
    K.col_box("cove_wall_foot_n", COVE[2], COVE_GAP[1], Z_SHELF_A, 13.45, COVE[3], Z_SHELF_A + 1.2)

    # ---- Area C (layout-plan section 4): the lower ruin terrace, footings of a lost bathhouse wing. A concrete terrace at
    # the cove's height, four steps down to a seaward apron, four steps up from the apron onto shelf A: a shore loop
    # (deck, cove breach, terrace, apron, shelf A, breach steps, deck). x stops at -8.8 (zone-volume seam at -9).
    RT = (-8.8, 22.5, 3.0, 33.5)                      # ruin_terrace, z -0.9
    RA = (-8.8, 34.9, 8.6, 38.3)                      # ruin_apron, z -1.62
    PITS = [(-6.0, 26.8, -4.0, 28.4), (-2.0, 30.4, 0.0, 32.0)]
    RT_PIECES = rect_minus(RT, PITS)
    for i, (x0, y0, x1, y1) in enumerate(RT_PIECES):
        K.nav_box(f"ruin_terrace_{i:02d}", x0, y0, x1, y1, Z_SHELF_A)
    K.nav_box("ruin_apron", *RA, Z_SHELF_B)
    clamp(*RT, Z_SHELF_A, margin=0.8, depth=0.6)
    clamp(*RA, Z_SHELF_B, margin=0.8, depth=0.6)
    g = K.Geo()
    # visual: broken paving, every piece 2.5 cm in from its nav rect so the joints read; a dark stained footing below
    for (x0, y0, x1, y1) in RT_PIECES:
        g.box((x0 + 0.025, y0 + 0.025, Z_SHELF_A - DECK_T), (x1 - 0.025, y1 - 0.025, Z_SHELF_A), DECK)
    ap_cuts = [RA[0], -1.2, 3.4, RA[2]]
    for a0, a1 in zip(ap_cuts, ap_cuts[1:]):
        end = a1 if a1 == RA[2] else a1 - 0.025
        g.box((a0 + 0.025, RA[1] + 0.025, Z_SHELF_B - DECK_T), (end, RA[3] - 0.025, Z_SHELF_B), DECK)
    g.box((RT[0], RT[1], -3.6), (RT[2], RT[3], Z_SHELF_A - DECK_T), LINING)
    g.box((RA[0], RA[1], -3.6), (RA[2], RA[3], Z_SHELF_B - DECK_T), LINING)
    for (x0, y0, x1, y1) in PITS:                      # sunken footing pits: stained lining, dark floor
        g.box((x0, y0, Z_SHELF_A - 1.35), (x1, y1, Z_SHELF_A - 1.0), LINING)
        for (a0, b0, a1, b1) in ((x0, y0, x1, y0 + 0.1), (x0, y1 - 0.1, x1, y1), (x0, y0, x0 + 0.1, y1), (x1 - 0.1, y0, x1, y1)):
            g.box((a0, b0, Z_SHELF_A - 1.35), (a1, b1, Z_SHELF_A - 0.04), LINING)
        K.col_box(f"ruin_pit_{PITS.index((x0, y0, x1, y1))}", x0 - 0.15, y0 - 0.15, Z_SHELF_B - 0.4, x1 + 0.15, y1 + 0.15, Z_SHELF_A + 0.5)
    P.ruin_wall(g, (-8.5, 22.8), (0.5, 22.8), Z_SHELF_A, 2.6, 0.5, RUIN, 311, arches=[(4.0, 1.8, 1.4)], broken=0.9)
    K.col_box("ruin_wall_s", -8.8, 22.5, Z_SHELF_A, 0.6, 23.1, Z_SHELF_A + 1.9)
    P.ruin_wall(g, (-8.5, 24.0), (-8.5, 31.0), Z_SHELF_A, 1.8, 0.5, RUIN, 313, broken=1.2)
    K.col_box("ruin_wall_w", -8.8, 24.0, Z_SHELF_A, -8.2, 31.0, Z_SHELF_A + 1.6)
    for i, (x, y, yaw) in enumerate(((-2.4, 25.4, 0.7), (1.2, 27.0, 2.1), (-4.5, 32.0, 1.2))):     # three fallen column drums
        g.lathe([(0.0, 0.0), (0.34, 0.0), (0.36, 0.08), (0.36, 0.86), (0.34, 0.94), (0.0, 0.94)], (0, 0, 0), RUIN, segments=10,
                M=P.tr(x, y, Z_SHELF_A + 0.3) @ P.rz(yaw) @ P.ry(math.pi / 2))
        K.col_box(f"ruin_terrace_drum_{i}", x - 0.55, y - 0.55, Z_SHELF_A, x + 0.55, y + 0.55, Z_SHELF_A + 0.66)
    g.build("ruin_terrace")
    P.concrete_flight("terrace_steps", (1.5, 34.9, Z_SHELF_B), "s", RISE, RUN, 3.0, 4, RUIN)
    shore_flight("apron_steps", (8.6, 37.3, Z_SHELF_B), "e", 2.0, 4, RUIN, rock_foot=False, rock_head=True)
    for (nm, x0, y0, x1, y1, zf, zt) in (("ruin_s", -9.4, 21.9, 3.0, 22.5, Z_SHELF_A, Z_SHELF_A + 1.2),
                                         ("ruin_w", -9.4, 21.9, -8.8, 38.9, Z_SHELF_B, Z_SHELF_A + 1.2),
                                         ("ruin_n", -8.8, 33.5, 0.0, 34.1, Z_SHELF_A, Z_SHELF_A + 1.2),
                                         ("apron_n", -9.4, 38.3, 8.6, 38.9, Z_SHELF_B, Z_SHELF_B + 1.2),
                                         ("apron_e", 8.6, 34.1, 9.2, 36.3, Z_SHELF_B, Z_SHELF_B + 1.2)):
        K.col_box(nm, x0, y0, zf, x1, y1, zt)
    # the terrace's inland edge x 0..3 y 33.5: the steps; the cove's own north wall stays (cove_edge_n)
    SHELF_RECTS = [(COVE, Z_SHELF_A), (SHELF_A_R, Z_SHELF_A), ((12.0, 41.4, 34.0, 45.5), Z_SHELF_B), ((24.0, 37.0, 34.0, 41.4), Z_SHELF_B),
                   (SHELF_C, Z_SHELF_B), (SHELF_LINK, Z_SHELF_B), (SHELF_D, Z_SHELF_B)]
    KEEP_BELOW = [((15.0, 34.3, 17.0, 36.2), -1.3), ((16.0, 40.0, 19.4, 41.4), Z_SHELF_B - 0.45)]

    def rdist(r, x, y):
        return math.hypot(max(r[0] - x, 0.0, x - r[2]), max(r[1] - y, 0.0, y - r[3]))

    def shelf_z(x, y):
        n = P.fbm(x * 0.8, y * 0.8, 1.0, 97) - 0.5
        for (r, z) in SHELF_RECTS:
            if r[0] <= x <= r[2] and r[1] <= y <= r[3]:
                zz = z - 0.012 + 0.022 * n
                for (px0, py0, px1, py1) in TIDE_POOLS:
                    inset = min(x - px0, px1 - x, y - py0, py1 - y)
                    if inset > 0:
                        zz += (-3.4 - zz) * min(1, inset / 0.28)
                break
        else:
            d, z = min((rdist(r, x, y), z) for (r, z) in SHELF_RECTS)
            zz = z - 0.12 - 1.4 * min(1.0, d / 1.2) + 0.3 * n
        for (r, z) in KEEP_BELOW:
            if r[0] <= x <= r[2] and r[1] <= y <= r[3]:
                zz = min(zz, z)
        return zz

    g = K.Geo()
    def span(a, b, step):                                   # a, a+step, ... and b itself
        return [a + step * k for k in range(int((b - a) / step - 1e-6) + 1)] + [b]

    # Sample each basin at its lip and inside face. Interpolation then stays inside
    # the hole instead of cutting diagonally across the surrounding walk support.
    def pool_grid(lo, hi, step, axis, pools):
        cuts = set(span(lo, hi, step))
        for pool in pools:
            a, b = pool[axis], pool[axis + 2]
            cuts.update(v for v in (a, a + 0.28, b - 0.28, b) if lo < v < hi)
        return sorted(cuts)

    P.heightfield(g, pool_grid(8.8, 35.8, 0.75, 0, TIDE_POOLS[:3]),
                  pool_grid(35.6, 45.5, 0.75, 1, TIDE_POOLS[:3]), shelf_z, lambda nz, z: ROCK)
    # Area B: the new bench on a 0.75 m grid (seaward of y 45.5, 1 m cells; east of the pipe 0.75 m)
    P.heightfield(g, span(8.8, 44.3, 1.0), span(45.5, 54.5, 1.0), shelf_z, lambda nz, z: ROCK)
    P.heightfield(g, span(35.8, 44.3, 0.75), span(38.6, 45.5, 0.75), shelf_z, lambda nz, z: ROCK)
    P.heightfield(g, [1.4 + 0.75 * k for k in range(19)], [20.8 + 0.75 * k for k in range(19)],
                  lambda x, y: min(shelf_z(x, y), -1.0) if x > COVE[2] + 0.05 else shelf_z(x, y), lambda nz, z: ROCK)
    g.build("shelf_surface")
    g = K.Geo()
    gl = K.Geo()
    for i, (x0, y0, x1, y1) in enumerate(TIDE_POOLS):
        r = P.rnd_seq(900 + i)
        for k in range(6):                                  # weedy boulders round the rim (laptop)
            a = 2 * math.pi * k / 6 + r()
            cx, cy = (x0 + x1) / 2 + math.cos(a) * ((x1 - x0) / 2 + 0.25), (y0 + y1) / 2 + math.sin(a) * ((y1 - y0) / 2 + 0.25)
            P.rock(gl, (cx, cy, Z_SHELF_B - 0.12), (0.35 + 0.2 * r(), 0.3 + 0.15 * r(), 0.22), ROCK, 910 + i * 10 + k, subdiv=1)
    # boulders half-buried along the shelf edges (the seaward edge is lined so the walk ends at rock, not air)
    r = P.rnd_seq(77)
    edge_rocks = [(10.0 + i * 2.0, 53.7, 1.1) for i in range(18)] + [(43.6, 41.0 + i * 2.5, 1.0) for i in range(5)] + [(9.4, 37.0 + i * 1.8, 0.9) for i in range(5)] + \
                 [(34.8, 38.0 + i * 1.9, 1.0) for i in range(5)] + [(11.4, 41.8 + i * 1.6, 0.8) for i in range(3)]
    for i, (x, y, s) in enumerate(edge_rocks):
        P.rock(g, (x + 0.4 * (r() - 0.5), y + 0.3 * (r() - 0.5), Z_SHELF_B - 0.5), (s * (0.9 + 0.4 * r()), s * (0.8 + 0.3 * r()), s * 0.9),
               ROCK, 700 + i, subdiv=1)
    for i, (x, y, s) in enumerate(((13.2, 37.2, 0.5), (21.8, 38.6, 0.4), (30.5, 43.6, 0.55), (25.6, 44.5, 0.35), (19.0, 44.8, 0.45))):
        P.rock(g, (x, y, (Z_SHELF_A if y < 40 and x < 24 else Z_SHELF_B) - 0.1), (s, s * 0.8, s * 0.6), ROCK, 760 + i, subdiv=1)
        zz = Z_SHELF_A if (y < 40 and x < 24) else Z_SHELF_B
        K.col_box(f"shelf_rock_{i}", x - s * 0.8, y - s * 0.7, zz, x + s * 0.8, y + s * 0.7, zz + s * 0.5)
    # rocks between the seawall foot and the shelves, and below the breach
    for i, x in enumerate([24.6 + k * 1.7 for k in range(6)] + [18.6, 20.4, 22.4]):
        P.rock(g, (x, 36.2 if x > 24 else 35.7, -1.6), (1.0, 0.8, 0.9), ROCK, 800 + i, subdiv=1)
    K.col_box("shelf_edge_n", 9.0, 53.0, Z_SHELF_B, 44.0, 54.0, Z_SHELF_B + 1.2)           # Area B: the bench's sea edge
    K.col_box("shelf_edge_d_e", 43.0, 39.4, Z_SHELF_B, 44.0, 54.0, Z_SHELF_B + 1.2)
    K.col_box("shelf_edge_d_s", 36.0, 39.0, Z_SHELF_B, 43.0, 40.0, Z_SHELF_B + 1.2)
    K.col_box("shelf_edge_w_s", 8.6, 36.0, Z_SHELF_B, 10.0, 36.3, Z_SHELF_A + 1.2)      # Area C: open y 36.3..38.3 (apron steps)
    K.col_box("shelf_edge_w", 8.6, 38.3, Z_SHELF_B, 10.0, 54.0, Z_SHELF_A + 1.2)
    K.col_box("shelf_edge_wb", 10.6, 40.0, Z_SHELF_B, 12.0, 45.5, Z_SHELF_B + 1.2)
    K.col_box("shelf_edge_e", 34.0, 37.0, Z_SHELF_B, 36.0, 50.9, Z_SHELF_B + 1.2)      # the pipe: only the link at y 50.9..53 goes round
    K.col_box("shelf_edge_s", 24.0, 35.5, Z_SHELF_B, 34.0, 37.0, Z_SHELF_B + 1.0)
    # the old seawater intake pipe running out to the surf on concrete saddles, east of the shelves
    for k in range(6):
        yy = 36.5 + k * 2.6
        g.box((34.05 + 0.3, yy - 0.25, -3.2), (35.15 + 0.3, yy + 0.25, -1.62 + 0.25 - 0.08 * k), RUIN)
    g.build("shore_rocks")
    gl.build("shore_rocks_detail", tier="laptop")
    g = K.Geo()
    for k in range(3):
        y0, y1 = 35.7 + k * 5.0, 35.7 + (k + 1) * 5.0 - 0.06
        z0, z1 = -1.1 - 0.35 * k, -1.1 - 0.35 * (k + 1)
        P.tube(g, (34.9, y0, z0), (34.9, y1, z1), 0.42, RUST, segments=10)
        g.lathe([(0.0, 0.0), (0.47, 0.0), (0.47, 0.12), (0.0, 0.12)], (0, 0, 0), RUST, segments=10,
                M=P.tr(34.9, y1 - 0.06, z1 + 0.01) @ P.rx(-math.pi / 2 - math.atan2(0.35, 5.0)))
    g.build("intake_pipe")
    # offshore stacks evoking the Seal Rocks (an original arrangement), and nearer surf rocks
    g = K.Geo()
    gl_stacks = K.Geo()
    for i, (x, y, sx, sy, sz) in enumerate(((-16.0, 80.0, 10.0, 7.0, 12.0), (8.0, 94.0, 7.0, 6.0, 10.0), (28.0, 76.0, 5.0, 4.4, 8.0),
                                            (-40.0, 64.0, 6.0, 5.0, 6.5), (44.0, 88.0, 4.0, 3.5, 5.0))):
        P.rock(g, (x, y, Z_SEA - 1.5), (sx, sy, sz), SEA_ROCK, 1000 + i, subdiv=2, rough=0.34, flat=0.2, ledges=0.07)
        # Laptop: a subdiv-3 shell 2 % larger, so the stacks' silhouettes stop reading as facets (Phase 4c)
        P.rock(gl_stacks, (x, y, Z_SEA - 1.5), (sx * 1.02, sy * 1.02, sz * 1.02), SEA_ROCK, 1000 + i, subdiv=3, rough=0.34, flat=0.2,
               ledges=0.07)
    for i, (x, y, s) in enumerate(((-4.0, 43.5, 2.2), (4.0, 45.0, 1.8), (40.0, 57.5, 2.0), (-12.0, 30.0, 2.6), (2.0, 30.0, 1.6),
                                   (8.0, 26.0, 1.4), (24.0, 57.5, 1.6), (-20.0, 22.0, 2.4))):
        P.rock(g, (x, y, Z_SEA - 0.4), (s * 1.2, s, s * 0.8), ROCK, 1100 + i, subdiv=1)
    g.build("sea_rocks")
    gl_stacks.build("sea_stacks_smooth", tier="laptop")
    # Phase 4c: boulders and bleached driftwood thrown up on the cove shelf and the tide shelves (driftwood: Laptop,
    # laid along the edges so it never lies across a walking line)
    O.boulder("cove_boulder_0", (3.9, 25.2, Z_SHELF_A), (0.9, 0.8, 0.7))
    O.boulder("cove_boulder_1", (10.9, 32.7, Z_SHELF_A), (0.85, 0.7, 0.6))
    O.boulder("shelf_boulder_0", (33.2, 44.7, Z_SHELF_B), (0.9, 0.75, 0.65))
    for k, (bx, by, bs) in enumerate(((12.0, 51.5, (1.5, 1.2, 1.1)), (31.5, 52.0, (1.3, 1.0, 0.9)), (42.0, 41.5, (1.4, 1.1, 1.0)),
                                      (37.0, 51.8, (1.2, 1.0, 0.9)))):
        O.boulder(f"bench_boulder_{k}", (bx, by, Z_SHELF_B), bs, hero="auto")
    gl = K.Geo()
    for (a, b, zz, rad) in (((-8.2, 27.0), (-8.1, 30.4), Z_SHELF_A, 0.11), ((10.4, 38.65), (10.3, 41.05), Z_SHELF_A, 0.09),
                            ((27.0, 52.6), (30.2, 52.4), Z_SHELF_B, 0.13), ((12.3, 44.0), (12.6, 45.2), Z_SHELF_B, 0.07)):
        P.tube(gl, (a[0], a[1], zz + rad * 0.6), (b[0], b[1], zz + rad * 0.7), rad, DRIFT, segments=6)
        P.tube(gl, (b[0], b[1], zz + rad * 0.7), (b[0] + 0.35, b[1] + 0.25, zz + rad * 0.9), rad * 0.6, DRIFT, segments=5)
    gl.build("driftwood", tier="laptop")


# ==================================================================================== TUNNEL (portal and the passage to the flood door)
VAULT_SPRING, VAULT_CROWN = 1.84, 2.6
TUNNEL_END = 46.5
with part("tunnel"):
    slab("portal_threshold", PORTAL_X, TUNNEL_Y0, PORTAL_X + 0.4, TUNNEL_Y1, 0.18, RUIN)
    P.concrete_flight("tunnel_steps", (42.45, 24.2, Z_CAVE), "w", RISE, RUN, TUNNEL_Y1 - TUNNEL_Y0, 3, RUIN)
    slab("tunnel_floor", 42.45, TUNNEL_Y0, GRILLE_X, TUNNEL_Y1, Z_CAVE, LINING)
    slab("tunnel_floor_cave", GRILLE_X, TUNNEL_Y0, TUNNEL_END, TUNNEL_Y1, Z_CAVE, LINING)
    # the causeway apron in front of the portal (part of the deck, drawn with the tunnel so the cave sees it)
    slab("portal_apron", 37.6, 23.2, PORTAL_X, 25.2, Z_DECK, DECK, thick=DECK_THICK)
    # vault: lining walls and a segmental barrel vault from the portal to past the door
    g = K.Geo()
    yc, hw = (TUNNEL_Y0 + TUNNEL_Y1) / 2, (TUNNEL_Y1 - TUNNEL_Y0) / 2
    for yy0, yy1 in ((TUNNEL_Y0 - 0.3, TUNNEL_Y0), (TUNNEL_Y1, TUNNEL_Y1 + 0.3)):
        g.box((PORTAL_X, yy0, Z_CAVE - 0.3), (TUNNEL_END, yy1, VAULT_SPRING + 0.05), LINING)
    inner = [(yc + hw * math.cos(math.pi * k / 10), VAULT_SPRING + (VAULT_CROWN - VAULT_SPRING) * math.sin(math.pi * k / 10)) for k in range(11)]
    outer = [(yc + (hw + 0.3) * math.cos(math.pi * k / 10), VAULT_SPRING + (VAULT_CROWN - VAULT_SPRING + 0.3) * math.sin(math.pi * k / 10))
             for k in range(11)]
    for k in range(10):
        quad = [inner[k], outer[k], outer[k + 1], inner[k + 1]]
        g.prism(quad, (PORTAL_X, 0, 0), (0, 1, 0), (0, 0, 1), (TUNNEL_END - PORTAL_X, 0, 0), LINING)
    # portal facade: pilasters, voussoir arch with keystone, cornice, panels into the rock
    fx = PORTAL_X - 0.3
    for yy0, yy1 in ((21.6, TUNNEL_Y0), (TUNNEL_Y1, 26.8)):
        g.box((fx, yy0, Z_DECK), (PORTAL_X, yy1, 3.7), RUIN)
    for yy0, yy1 in ((22.3, TUNNEL_Y0 + 0.0), (TUNNEL_Y1, 26.1)):
        g.box((fx - 0.15, yy0, Z_DECK - 0.4), (fx, yy1, 3.3), RUIN, bevel=0.02, segments=1)
    arch_in = [(yc + hw * math.cos(math.pi * k / 10), VAULT_SPRING + (VAULT_CROWN - VAULT_SPRING) * math.sin(math.pi * k / 10)) for k in range(11)]
    for k in range(10):
        (ya, za), (yb, zb) = arch_in[k], arch_in[k + 1]
        g.prism([(ya, za), (ya, 3.7), (yb, 3.7), (yb, zb)], (fx, 0, 0), (0, 1, 0), (0, 0, 1), (PORTAL_X - fx, 0, 0), RUIN)
    for k in range(11):                                      # voussoirs proud of the facade
        if k == 5:
            # The marked crown stone follows the arch intrados and widens into the spandrel.
            # Its broad flat face carries both carvings while keeping the 2.6 m headroom.
            keystone = [(yc - 0.31, 2.56), (yc, VAULT_CROWN), (yc + 0.31, 2.56),
                        (yc + 0.38, 3.01), (yc - 0.38, 3.01)]
            g.prism(keystone, (fx - 0.08, 0, 0), (0, 1, 0), (0, 0, 1), (0.08, 0, 0), RUIN)
            continue
        a0, a1 = math.pi * (k - 0.42) / 10, math.pi * (k + 0.42) / 10
        if a0 < 0 or a1 > math.pi:
            continue
        pts = []
        for a, rr in ((a0, 0.0), (a1, 0.0), (a1, 0.32), (a0, 0.32)):
            pts.append((yc + (hw + rr) * math.cos(a), VAULT_SPRING + (VAULT_CROWN - VAULT_SPRING + rr) * math.sin(a)))
        g.prism(pts, (fx - 0.08, 0, 0), (0, 1, 0), (0, 0, 1), (0.08, 0, 0), RUIN)
    g.box((fx - 0.2, 21.5, 3.7), (PORTAL_X - 0.012, 26.9, 3.92), RUIN, bevel=0.02, segments=1)
    g.build("portal_tunnel")
    K.col_box("tunnel_wall_w", PORTAL_X - 0.3, TUNNEL_Y0 - 0.3, Z_CAVE, TUNNEL_END, TUNNEL_Y0, 3.0)
    K.col_box("tunnel_wall_e", PORTAL_X - 0.3, TUNNEL_Y1, Z_CAVE, TUNNEL_END, TUNNEL_Y1 + 0.3, 3.0)
    K.col_box("portal_face_s", PORTAL_X - 0.45, 21.6, Z_DECK, PORTAL_X, TUNNEL_Y0, 3.7)
    K.col_box("portal_face_n", PORTAL_X - 0.45, TUNNEL_Y1, Z_DECK, PORTAL_X, 26.8, 3.7)
    # the steel flood door (story door 5a2 -> 5a3): riveted plate leaf on two strap hinges, wheel dog
    door_w = TUNNEL_Y1 - TUNNEL_Y0 - 0.12
    gd = K.Geo()
    gd.box((0.0, -0.04, 0.0), (door_w, 0.04, 2.15), RUST, bevel=0.01, segments=1)
    for zz in (0.25, 1.05, 1.9):
        gd.box((0.0, 0.04, zz - 0.06), (door_w * 0.72, 0.075, zz + 0.06), RUST)       # strap hinges (tunnel face)
        gd.box((0.03, -0.075, zz - 0.05), (door_w - 0.03, -0.04, zz + 0.05), RUST)    # stiffeners (cave face)
    fw_ = 0.08                                                                        # raised 0.08 m frame round the leaf (tunnel face)
    for (a0, b0, a1, b1) in ((0.0, 0.0, door_w, fw_), (0.0, 2.15 - fw_, door_w, 2.15), (0.0, 0.0, fw_, 2.15), (door_w - fw_, 0.0, door_w, 2.15)):
        gd.box((a0, 0.03, b0), (a1, 0.062, b1), RUST)
    for k in range(36):                                                              # six rows of six rivets
        gd.lathe([(0.0, 0.0), (0.022, 0.0), (0.0, 0.026)], (0, 0, 0), IRON_CAST, segments=5,
                 M=P.tr(0.22 + (door_w - 0.44) * (k % 6) / 5, 0.03, 0.3 + 0.33 * (k // 6)) @ P.rx(-math.pi / 2))
    gd.add(torus(0.18, 0.02, 12, 5), IRON_CAST, P.tr(door_w * 0.62, 0.13, 1.1) @ P.rx(math.pi / 2))
    gd.lathe([(0.0, 0.0), (0.04, 0.0), (0.04, 0.09), (0.0, 0.09)], (0, 0, 0), IRON_CAST, segments=8,
             M=P.tr(door_w * 0.62, 0.04, 1.1) @ P.rx(-math.pi / 2))
    hinge = (GRILLE_X, TUNNEL_Y0 + 0.06, Z_CAVE)
    door = gd.build("DOOR_cave_flood_door", matrix_world=P.tr(*hinge) @ P.rz(math.pi / 2))
    door["sotgg_door_id"] = "cave_flood_door"
    door["sotgg_from_zone"] = Z2
    door["sotgg_to_zone"] = Z3
    door["sotgg_motion"] = "hinged"
    door["sotgg_open_yaw"] = -math.pi / 2 * 0.97          # swings into the cave, against the inland lining
    door["sotgg_transition_hotspot"] = "hotspot_5a2_to_basalt_sea_cave"
    door["sotgg_starts_open"] = False
    door["sotgg_solid_id"] = "door_cave_flood_door"
    K.col_box("door_cave_flood_door", GRILLE_X - 0.08, TUNNEL_Y0, Z_CAVE, GRILLE_X + 0.08, TUNNEL_Y1, Z_CAVE + 2.3)
    # door frame: steel jambs and head bolted to the lining, 12 mm proud of it
    g = K.Geo()
    for yy0, yy1 in ((TUNNEL_Y0 + 0.012, TUNNEL_Y0 + 0.06), (TUNNEL_Y1 - 0.06, TUNNEL_Y1 - 0.012)):
        g.box((GRILLE_X - 0.12, yy0, Z_CAVE), (GRILLE_X + 0.12, yy1, Z_CAVE + 2.3), IRON_CAST)
    g.box((GRILLE_X - 0.12, TUNNEL_Y0 + 0.012, Z_CAVE + 2.2), (GRILLE_X + 0.12, TUNNEL_Y1 - 0.012, Z_CAVE + 2.34), IRON_CAST)
    g.box((GRILLE_X + 0.12, TUNNEL_Y0 + 0.012, Z_CAVE + 2.34), (GRILLE_X + 0.3, TUNNEL_Y1 - 0.012, VAULT_SPRING + 0.6), LINING)
    g.build("flood_door_frame")
    # daylight fill from the portal; inside the vault shell, so the engine draws no bare bulb for it (Phase 4c)
    light("tunnel_daylight", (42.6, 24.2, VAULT_CROWN + 0.15), [Z2, Z3], 2.5, 7.0, color=COOL)


# ==================================================================================== BASALT SEA CAVE (zone 5a3)
CAVE_X0, CAVE_X1 = TUNNEL_END, 61.0
CAVE_W, CAVE_E = 27.0, 21.4                 # walkable floor edge on the seaward (west) and inland (east) sides
CHANNEL = [(46.6, 24.7, 51.8, 25.7), (51.8, 24.7, 52.8, CAVE_W)]
BLOWHOLE = (52.2, 55.6)                      # x range of the window in the seaward wall
BENCH_PANEL = (53.6, 55.6)
STAIR_RECESS = (55.8, 57.8)
LEDGE = (57.6, 23.1, 58.9, 25.3, Z_CAVE + 0.96)


def basalt_column(T, x, y, z0, z1, r, seed, tier="mobile"):
    """Basalt column (columnar jointing): an irregular, flat-faced 6-sided prism with a slanted, chamfered top
    (P.hex_column; Phase 4c, was a regular smooth lathe)."""
    if z0 < Z_CAVE:
        z0 = Z_CAVE - 0.5            # W0-cave B2-1: feet run 0.4 m below the walkway so no wedge shows at the wall foot
    P.hex_column(T[tier], x, y, z0, z1, r, BASALT, seed)


with part("cave"):
    floor = rect_minus((CAVE_X0, CAVE_E, CAVE_X1, CAVE_W), CHANNEL)
    for i, (x0, y0, x1, y1) in enumerate(floor):
        slab(f"cave_floor_{i:02d}", x0, y0, x1, y1, Z_CAVE, CAVE_FLOOR, thick=0.5)
    # drain channel: stone-lined trough with an iron grating at the outlet under the blowhole sill
    g = K.Geo()
    for (x0, y0, x1, y1) in CHANNEL:
        g.box((x0, y0, Z_CAVE - 1.05), (x1, y1, Z_CAVE - 0.9), LINING)
    e = 0.012
    g.box((46.6 + e, 24.6, Z_CAVE - 0.95), (51.8 + e, 24.82, Z_CAVE - 0.52), LINING)
    g.box((46.6 + e, 25.58, Z_CAVE - 0.95), (51.8 - e, 25.8, Z_CAVE - 0.52), LINING)
    g.box((46.5, 24.6, Z_CAVE - 0.95), (46.72, 25.8, Z_CAVE - 0.52), LINING)
    g.box((51.8 + e, 25.7 - e, Z_CAVE - 0.95), (51.92, CAVE_W - e, Z_CAVE - 0.52), LINING)
    g.box((52.68, 24.6, Z_CAVE - 0.95), (52.9, CAVE_W - e, Z_CAVE - 0.52), LINING)
    g.box((51.8 + e, 24.6, Z_CAVE - 0.95), (52.8 - e, 24.82, Z_CAVE - 0.52), LINING)
    for k in range(6):
        g.box((51.85 + k * 0.17, CAVE_W - 0.05, Z_CAVE - 0.55), (51.88 + k * 0.17, CAVE_W + 0.4, Z_CAVE + 0.25), RUST)
    g.build("cave_channel")
    K.col_box("cave_channel_outlet", 51.8, CAVE_W - 0.05, Z_CAVE, 52.8, CAVE_W + 0.4, Z_CAVE + 0.4)
    # Phase 5: the drain sluice gate the tide-sluice puzzle works (hotspot_5a3_sutro_sluice_drain_channel at x 49.6),
    # crank on the inland bank; its own chunk so the baths zone (5a2) does not pay for it
    with part("cave_sluice"):
        P.drain_sluice_gate("cave_drain_sluice", 49.6, CHANNEL[0][1], CHANNEL[0][3], Z_CAVE, Z_CAVE - 0.9, IRON_CAST, RUST, BRONZE)

    # walls of basalt columns (Mobile: one row; Laptop: a second, offset row and broken stubs)
    T = K.Tiered("cave_columns")
    r = P.rnd_seq(1234)
    x = CAVE_X0 + 0.3
    i = 0
    while x < CAVE_X1 + 0.6:
        rad = 0.34 + 0.1 * r()
        # seaward wall (skip the blowhole window: short columns form its sill, a lintel mass above)
        if BLOWHOLE[0] - 0.2 < x < BLOWHOLE[1] + 0.2:
            basalt_column(T, x, CAVE_W + rad, Z_CAVE - 0.1, Z_CAVE + 0.55, rad, 2000 + i)
            basalt_column(T, x, CAVE_W + rad + 0.1, Z_CAVE + 2.3 + 0.3 * r(), Z_CAVE + 4.6, rad, 2100 + i)
        else:
            basalt_column(T, x, CAVE_W + rad, Z_CAVE - 0.1, Z_CAVE + 3.9 + 0.6 * r(), rad, 2000 + i)
            basalt_column(T, x + 0.35, CAVE_W + rad + 0.55, Z_CAVE - 0.1, Z_CAVE + 4.2, rad * 0.9, 2200 + i, tier="laptop")
        # inland wall (skip the benchmark panel and the stair recess)
        if not (BENCH_PANEL[0] - 0.1 < x < BENCH_PANEL[1] + 0.1 or STAIR_RECESS[0] - 0.1 < x < STAIR_RECESS[1] + 0.1):
            basalt_column(T, x, CAVE_E - rad, Z_CAVE - 0.1, Z_CAVE + 3.8 + 0.7 * r(), rad, 2300 + i)
            basalt_column(T, x + 0.35, CAVE_E - rad - 0.55, Z_CAVE - 0.1, Z_CAVE + 4.2, rad * 0.9, 2400 + i, tier="laptop")
            if r() > 0.6:
                basalt_column(T, x + 0.1, CAVE_E - rad * 0.4, Z_CAVE - 0.1, Z_CAVE + 0.3 + 0.5 * r(), rad * 0.6, 2500 + i, tier="laptop")
        x += 0.62 + 0.18 * r()
        i += 1
    # north end wall
    yy = CAVE_E - 0.3
    while yy < CAVE_W + 0.6:
        rad = 0.36 + 0.08 * r()
        basalt_column(T, CAVE_X1 + rad, yy, Z_CAVE - 0.1, Z_CAVE + 3.9 + 0.5 * r(), rad, 2600 + int(yy * 10))
        yy += 0.66
    # columns closing the gap between the tunnel lining and the cave walls (south end)
    for yy in (21.3, 21.9, 22.5, 25.9, 26.5, 27.1):
        basalt_column(T, CAVE_X0 + 0.2, yy, Z_CAVE - 0.1, Z_CAVE + 4.2, 0.38, 2700 + int(yy * 10))
    T.finish(collide=False)
    # W0-cave B2-1: continuous rock shell behind the column rows, so the triangular gaps between the hexagonal
    # columns (and the slot at the tunnel end) back onto rock instead of the open sky. Visual only: the col_box
    # solids below are unchanged. The only deliberate opening is the blowhole window (sea opening) in the seaward wall.
    g = K.Geo()
    sh0, sh1 = Z_CAVE - 0.6, Z_CAVE + 5.2
    ys0, ys1 = CAVE_E - 1.15, CAVE_W + 1.15
    xs1 = CAVE_X1 + 1.15
    bh0, bh1 = BLOWHOLE[0] - 0.3, BLOWHOLE[1] + 0.3
    kw = dict(depth=0.12, cell=1.0, rough_z=False)
    # seaward (west) wall, split around the blowhole window
    P.vertical_sheet(g, (CAVE_X0 - 0.3, ys1), (bh0, ys1), sh0, sh1, BASALT, 3400, outward=(0, -1, 0), **kw)
    P.vertical_sheet(g, (bh1, ys1), (xs1 + 0.3, ys1), sh0, sh1, BASALT, 3401, outward=(0, -1, 0), **kw)
    # inland (east) wall
    # (split around the collapsed-stair recess, which has its own walls, floor and cap)
    r0, r1 = STAIR_RECESS[0] - 0.15, STAIR_RECESS[1] + 0.15
    P.vertical_sheet(g, (CAVE_X0 - 0.3, ys0), (r0, ys0), sh0, sh1, BASALT, 3402, outward=(0, 1, 0), **kw)
    P.vertical_sheet(g, (r1, ys0), (xs1 + 0.3, ys0), sh0, sh1, BASALT, 3406, outward=(0, 1, 0), **kw)
    g.box((r0, 19.3, Z_CAVE - 0.6), (r1, CAVE_E + 0.1, Z_CAVE - 0.02), BASALT)           # recess floor
    g.box((r0, 19.3, Z_CAVE + 6.9), (r1, CAVE_E + 0.1, Z_CAVE + 7.4), BASALT)            # recess cap
    # over the tunnel mouth: fill from the outer vault ring up to the shell top (spandrels and lintel)
    yc_, hw_ = (TUNNEL_Y0 + TUNNEL_Y1) / 2, (TUNNEL_Y1 - TUNNEL_Y0) / 2
    outer_ = [(yc_ + (hw_ + 0.3) * math.cos(math.pi * k / 10), VAULT_SPRING + (VAULT_CROWN - VAULT_SPRING + 0.3) * math.sin(math.pi * k / 10))
              for k in range(11)]
    for k in range(10):
        (ya, za), (yb, zb) = outer_[k], outer_[k + 1]
        g.prism([(ya, za), (ya, sh1), (yb, sh1), (yb, zb)], (CAVE_X0, 0, 0), (0, 1, 0), (0, 0, 1), (0.5, 0, 0), BASALT)
    # north end wall
    P.vertical_sheet(g, (xs1, ys0 - 0.3), (xs1, ys1 + 0.3), sh0, sh1, BASALT, 3403, outward=(-1, 0, 0), **kw)
    # south end, either side of the tunnel mouth
    P.vertical_sheet(g, (CAVE_X0 - 0.3, ys0 - 0.3), (CAVE_X0 - 0.3, TUNNEL_Y0), sh0, sh1, BASALT, 3404, outward=(1, 0, 0), **kw)
    P.vertical_sheet(g, (CAVE_X0 - 0.3, TUNNEL_Y1), (CAVE_X0 - 0.3, ys1 + 0.3), sh0, sh1, BASALT, 3405, outward=(1, 0, 0), **kw)
    g.build("cave_shell")
    K.col_box("cave_wall_w_a", CAVE_X0, CAVE_W, Z_CAVE, BLOWHOLE[0] - 0.2, CAVE_W + 1.2, Z_CAVE + 4.0)
    K.col_box("cave_wall_w_b", BLOWHOLE[1] + 0.2, CAVE_W, Z_CAVE, CAVE_X1 + 1.2, CAVE_W + 1.2, Z_CAVE + 4.0)
    K.col_box("cave_blowhole_sill", BLOWHOLE[0] - 0.2, CAVE_W, Z_CAVE, BLOWHOLE[1] + 0.2, CAVE_W + 1.2, Z_CAVE + 0.6)
    K.col_box("cave_wall_e", CAVE_X0, CAVE_E - 1.2, Z_CAVE, CAVE_X1 + 1.2, CAVE_E, Z_CAVE + 4.0)
    K.col_box("cave_wall_n", CAVE_X1, CAVE_E - 1.2, Z_CAVE, CAVE_X1 + 1.2, CAVE_W + 1.2, Z_CAVE + 4.0)
    K.col_box("cave_wall_s_e", CAVE_X0 - 0.2, CAVE_E - 1.2, Z_CAVE, CAVE_X0 + 0.6, TUNNEL_Y0, Z_CAVE + 4.0)
    K.col_box("cave_wall_s_w", CAVE_X0 - 0.2, TUNNEL_Y1, Z_CAVE, CAVE_X0 + 0.6, CAVE_W + 1.2, Z_CAVE + 4.0)

    # ceiling: a downward-facing rock surface with hanging column ends (laptop)
    g = K.Geo()
    xs = [CAVE_X0 - 0.4 + k * 1.0 for k in range(int((CAVE_X1 + 1.6 - CAVE_X0) / 1.0) + 1)]
    ys = [CAVE_E - 1.2 + k * 0.9 for k in range(int((CAVE_W + 1.4 - CAVE_E) / 0.9) + 2)]

    def ceil_z(x, y):
        return Z_CAVE + 4.15 + 0.55 * (P.fbm(x * 0.4, y * 0.4, 7.0, 61) - 0.5) - 0.35 * (1 - smooth01(0.0, 2.6, min(y - CAVE_E + 1.2, CAVE_W + 1.2 - y)))

    P.heightfield(g, xs, ys, ceil_z, lambda nz, z: BASALT)
    for f in g.bm.faces:
        f.normal_flip()
    g.build("cave_ceiling")
    # hanging column ends (Laptop): clusters of three or four broken hexagonal stubs of different lengths, their
    # bases buried in the ceiling, packed edge to edge like the joints they broke from (Phase 4c: were lone blocks)
    T = K.Tiered("cave_pendants")
    rp = P.rnd_seq(2800)
    for k in range(9):
        cx, cy = CAVE_X0 + 1.2 + k * (CAVE_X1 - CAVE_X0 - 2.4) / 8 + 0.6 * (rp() - 0.5), CAVE_E + 1.2 + (CAVE_W - CAVE_E - 2.4) * rp()
        for j in range(3 + (k % 2)):
            a = j * 2 * math.pi / (3 + (k % 2)) + rp()
            px, py = cx + 0.5 * math.cos(a) * (j > 0), cy + 0.5 * math.sin(a) * (j > 0)
            top = ceil_z(px, py) + 0.15
            P.hex_column(T["laptop"], px, py, top - 0.35 - 0.9 * rp(), top, 0.27, BASALT, 2810 + k * 7 + j, tilt=0.3, hang=True)
    T.finish(collide=False)

    # the blowhole: a rock passage through the headland to the sea face, its sill wet with spray
    g = K.Geo()
    P.vertical_sheet(g, (BLOWHOLE[0], CAVE_W + 0.4), (BLOWHOLE[0], 31.2), Z_CAVE + 0.3, Z_CAVE + 3.0, BASALT, 2900, depth=0.3, cell=0.8,
                     outward=(1.0, 0.0, 0.0))
    P.vertical_sheet(g, (BLOWHOLE[1], 31.2), (BLOWHOLE[1], CAVE_W + 0.4), Z_CAVE + 0.3, Z_CAVE + 3.0, BASALT, 2901, depth=0.3, cell=0.8,
                     outward=(-1.0, 0.0, 0.0))
    g.box((BLOWHOLE[0] - 0.2, CAVE_W + 0.2, Z_CAVE - 0.6), (BLOWHOLE[1] + 0.2, 31.0, Z_CAVE + 0.3), BASALT)
    g.box((BLOWHOLE[0] - 0.4, CAVE_W + 0.6, Z_CAVE + 2.9), (BLOWHOLE[1] + 0.4, 31.0, Z_CAVE + 4.6), BASALT)
    for k in range(4):
        P.rock(g, (BLOWHOLE[0] + 0.8 + k * 0.8, 30.6 + 0.4 * (k % 2), Z_CAVE + 0.2), (0.5, 0.4, 0.35), BASALT, 2950 + k, subdiv=1)
    g.build("blowhole")

    # Survey benchmark: the atlas seats directly on the dressed basalt face.
    g = K.Geo()
    g.box((BENCH_PANEL[0], CAVE_E - 0.5, Z_CAVE - 0.1), (BENCH_PANEL[1], CAVE_E - 0.02, Z_CAVE + 4.0), BASALT, bevel=0.04, segments=1)
    g.build("survey_benchmark")
    # ringbolts along the inland wall (laptop)
    gl = K.Geo()
    for k, xx in enumerate((48.0, 50.6, 59.4)):
        gl.add(torus(0.07, 0.012, 10, 4), RUST, P.tr(xx, CAVE_E - 0.15, Z_CAVE + 1.4) @ P.rx(math.pi / 2))
    gl.build("survey_ringbolts", tier="laptop")

    # the collapsed 1907 service stair: a shaft in the inland wall with broken stone treads and fallen timbers
    g = K.Geo()
    sx0, sx1 = STAIR_RECESS
    P.vertical_sheet(g, (sx0, CAVE_E), (sx0, 19.4), Z_CAVE - 0.1, Z_CAVE + 7.0, BASALT, 3000, depth=0.25, cell=0.8, outward=(1, 0, 0))
    P.vertical_sheet(g, (sx1, 19.4), (sx1, CAVE_E), Z_CAVE - 0.1, Z_CAVE + 7.0, BASALT, 3001, depth=0.25, cell=0.8, outward=(-1, 0, 0))
    P.vertical_sheet(g, (sx0 - 0.2, 19.5), (sx1 + 0.2, 19.5), Z_CAVE - 0.1, Z_CAVE + 7.0, BASALT, 3002, depth=0.25, cell=0.8,
                     outward=(0, 1, 0))
    for k in range(5):                                       # stone treads cantilevered from the back wall, rising east-west
        if k == 2:
            continue                                         # one fell
        zz = Z_CAVE + 0.9 + k * 0.42
        g.box((sx1 - 0.45 - k * 0.32, 19.5, zz - 0.14), (sx1 - 0.12 - k * 0.32, 20.45, zz), RUIN, bevel=0.02, segments=1)
    for k, (a, b) in enumerate((((sx0 + 0.3, 21.3, Z_CAVE + 0.05), (sx1 - 0.4, 20.0, Z_CAVE + 2.4)),
                                ((sx0 + 0.6, 21.0, Z_CAVE + 0.1), (sx0 + 1.4, 19.8, Z_CAVE + 1.6)))):
        P.tube(g, a, b, 0.07, WOOD, segments=4)
    for k in range(5):
        P.rock(g, (sx0 + 0.4 + k * 0.32, 20.6 + 0.2 * (k % 2), Z_CAVE + 0.02 + 0.03 * k), (0.42, 0.36, 0.3), RUIN if k % 2 else BASALT, 3100 + k, subdiv=1)
    g.build("collapsed_stair")
    K.col_box("collapsed_stair_rubble", sx0, 19.4, Z_CAVE, sx1, CAVE_E, Z_CAVE + 0.9)

    # the wave-cut ledge carrying the copper chest (the chest, journal and stereoscope are React props)
    g = K.Geo()
    lx0, ly0, lx1, ly1, lz = LEDGE
    g.box((lx0, ly0, Z_CAVE - 0.1), (lx1, ly1, lz), BASALT, bevel=0.06, segments=2)
    for k in range(4):
        P.rock(g, (lx0 + 0.2 + k * 0.35, ly0 - 0.15 + (k % 2) * (ly1 - ly0 + 0.3), Z_CAVE + 0.1), (0.3, 0.25, 0.4), BASALT, 3200 + k, subdiv=1)
    g.build("chest_ledge")
    K.col_box("chest_ledge", lx0 - 0.1, ly0 - 0.3, Z_CAVE, lx1 + 0.1, ly1 + 0.3, lz + 0.02)
    K.col_box("copper_chest_body", 58.05, 23.80, lz, 58.62, 24.60, lz + 0.38)
    # loose cobbles and a wet sheen of weed at the walls
    g = K.Geo()
    for k, (xx, yy, s) in enumerate(((47.4, 26.4, 0.3), (49.8, 21.9, 0.25), (56.0, 26.3, 0.35), (60.2, 22.2, 0.4), (60.4, 26.2, 0.35),
                                     (53.2, 22.0, 0.22))):
        P.rock(g, (xx, yy, Z_CAVE - 0.05), (s, s * 0.8, s * 0.6), BASALT, 3300 + k, subdiv=1)
        K.col_box(f"cave_cobble_{k}", xx - s * 0.8, yy - s * 0.7, Z_CAVE, xx + s * 0.8, yy + s * 0.7, Z_CAVE + s * 0.5)
    g.build("cave_cobbles")

    # Phase 4c: the cave is lit by two park-service work lamps on the inland wall (always on, wired along the wall)
    # and by the daylight at the blowhole and the tunnel, not by the sky
    T = K.Tiered("cave_lamps")
    for (lid, xx) in (("cave_lamp_s", 48.7), ("cave_lamp_n", 60.1)):
        b = P.cage_lamp(T["mobile"], T["laptop"], (xx, CAVE_E + 0.04, Z_CAVE + 2.05), (0.0, 1.0), glass=GLOW, iron=RUST)
        light(lid, b, [Z3], 4.5, 9.0, color=WARM)
    # S1: three more work lamps along the walkway, 6 m apart with the first two (lamp bake sources only: no extra runtime light,
    # the zone already carries its tier's point-light count), and a caustic glow card on the drain channel's water
    for (lid, xx, yy, out) in (("cave_lamp_w1", 49.4, CAVE_W - 0.04, (0.0, -1.0)), ("cave_lamp_i2", 54.0, CAVE_E + 0.04, (0.0, 1.0)),
                               ("cave_lamp_w3", 57.0, CAVE_W - 0.04, (0.0, -1.0))):
        b = P.cage_lamp(T["mobile"], T["laptop"], (xx, yy, Z_CAVE + 2.05), out, glass=GLOW, iron=RUST)
        K.bake_source(lid, b, color="ffd6a0", radius=7.0, strength=1.0, zone_ids=[Z3])
    K.bake_source("cave_channel_caustic", (49.2, 25.2, Z_CAVE - 0.3), color="5ce1e6", radius=5.0, strength=0.8, zone_ids=[Z3])
    gcg = K.Geo()
    gcg.box((46.7, 24.85, Z_CAVE - 0.93), (51.7, 25.55, Z_CAVE - 0.9), ("emissive", "3fa9a8"))
    gcg.build("cave_caustic_card")
    P.tube(T["laptop"], (46.8, CAVE_E + 0.05, Z_CAVE + 2.42), (60.6, CAVE_E + 0.05, Z_CAVE + 2.42), 0.012, IRON, segments=4)
    for xx in (48.7, 60.1):
        P.tube(T["laptop"], (xx, CAVE_E + 0.05, Z_CAVE + 2.42), (xx, CAVE_E + 0.05, Z_CAVE + 2.18), 0.012, IRON, segments=4)
    T.finish(collide=False)
    # the daylight fills sit just inside rock (the blowhole's lintel, the ceiling) so no bare bulb hangs in the air
    light("cave_blowhole_daylight", (53.9, 28.6, Z_CAVE + 3.0), [Z3], 4.0, 8.0, color=COOL)
    light("cave_channel_glint", (49.0, 24.2, ceil_z(49.0, 24.2) + 0.12), [Z3], 2.2, 6.0, color="8fd8f0", min_tier="laptop")
    light("cave_chest_glow", (57.0, 24.2, ceil_z(57.0, 24.2) + 0.12), [Z3], 2.6, 6.0, color="ffbd6b", min_tier="laptop")
    K.marker_light("cave_blowhole_shaft", "spot", (53.9, 31.5, Z_CAVE + 3.2), color="cfe2f2", intensity=18.0, distance=12.0, zone_ids=[Z3],
                   target=(53.9, 24.0, Z_CAVE), angle_rad=0.55, cast_shadow=False, min_tier="laptop")
    # High/Ultra hero shadow caster inside the blowhole mouth (bake=False keeps Mobile/Laptop _LAMP bakes identical)
    K.marker_light("cave_blowhole_hero_spot", "spot", (53.9, 30.6, Z_CAVE + 2.55), color="d6ebff", intensity=75.0, distance=15.0,
                   zone_ids=[Z3], target=(55.2, 23.8, Z_CAVE), angle_rad=0.68, cast_shadow=True, min_tier="ultra", bake=False)


# ==================================================================================== POINT LOBOS HEADLAND WALK (zone 5a1, Phase 4c)
# From the east end of the sidewalk a gravel trail runs past the north overlook onto the clifftop above the baths'
# back cliff (HEAD_B, z 12), climbs a bank by 14 steps and opens onto the headland meadow over the sea cave (HEAD_C,
# Z_HEAD): a lookout bay over the blowhole's exit, a stone labyrinth, a flagpole lookout to the north. The supports
# are NAV_ only; the terrain is shaped into level turf under them (SHAPES) and a gravel trail is laid on top.


def flat_turf(rect, z, blend):
    SHAPES.append((rect[0], rect[1], rect[2], rect[3], (lambda x, y, zz=z: zz), blend))


HS_X0, HS_X1 = HEAD_B[2], HEAD_C[0]             # the steps up the bank (14 x 0.35 m = 4.9 m)


def head_stair_z(x, y):
    t = (x - HS_X0) / (HS_X1 - HS_X0)
    if t <= 0.0:
        return Z_TOP - 0.015
    if t >= 1.0:
        return Z_HEAD - 0.015
    return Z_TOP + (Z_HEAD - Z_TOP) * t - 0.22


GRAVEL_PATH = ("sand", "a89c84")
with part("coast"):
    for nm, rect, z in (("trail_neck", TRAIL_NECK, Z_TOP), ("trail_a", TRAIL, Z_TOP), ("headland_b", HEAD_B, Z_TOP),
                        ("headland_c", HEAD_C, Z_HEAD)):
        K.nav_box(nm, *rect, z)
    flat_turf(TRAIL_NECK, Z_TOP - 0.015, 0.8)
    flat_turf(TRAIL, Z_TOP - 0.015, 1.2)
    flat_turf(HEAD_B, Z_TOP - 0.015, 1.4)
    flat_turf(HEAD_C, Z_HEAD - 0.015, 1.6)
    SHAPES.append((HS_X0 - 0.3, HEAD_STAIR_Y[0], HS_X1 + 0.3, HEAD_STAIR_Y[1], head_stair_z, 1.3))
    P.concrete_flight("head_steps", (HS_X0, (HEAD_STAIR_Y[0] + HEAD_STAIR_Y[1]) / 2, Z_TOP), "e", RISE, RUN,
                      HEAD_STAIR_Y[1] - HEAD_STAIR_Y[0], 14, RUIN, cheek="both", cheek_h=0.3)

    # the lookout bay over the blowhole: a cast deck on a retaining wall down the sea face, parapet on three sides
    bx0, by0, bx1, by1 = HEAD_BAY
    K.nav_box("headland_bay", *HEAD_BAY, Z_HEAD)
    clamp(bx0, by0, bx1, by1, Z_HEAD, margin=0.0, depth=0.45)
    g = K.Geo()
    g.box((bx0, by0 - 0.45, Z_HEAD - 0.4), (bx1, by1, Z_HEAD), DECK)
    g.box((bx0 + 0.2, by0 + 0.2, Z_HEAD - 6.8), (bx1 - 0.2, by1 - 0.05, Z_HEAD - 0.42), RUIN)
    for (p0, p1) in (((bx0 - 0.25, by0 + 0.1), (bx0 - 0.25, by1 + 0.5)), ((bx0 - 0.5, by1 + 0.25), (bx1 + 0.5, by1 + 0.25)),
                     ((bx1 + 0.25, by1 + 0.5), (bx1 + 0.25, by0 + 0.1))):
        P.parapet(g, p0, p1, Z_HEAD, height=1.05, thick=0.5, body=RUIN)
    g.build("headland_bay")
    K.col_box("headland_bay_w", bx0 - 0.5, by0 + 0.1, Z_HEAD, bx0, by1 + 0.5, Z_HEAD + 1.05)
    K.col_box("headland_bay_n", bx0 - 0.5, by1, Z_HEAD, bx1 + 0.5, by1 + 0.5, Z_HEAD + 1.05)
    K.col_box("headland_bay_e", bx1, by0 + 0.1, Z_HEAD, bx1 + 0.5, by1 + 0.5, Z_HEAD + 1.05)
    g = K.Geo()
    P.plaque(g, ((bx0 + bx1) / 2, by1, Z_HEAD + 0.64), "s", 1.1, 0.5, metal=BRONZE)
    g.build("headland_bay_plaque")

    # fences: post-and-rail on every drop and every edge of the walk (natural edges where the bank rises)
    P.post_fence("trail_fence_s", [(TRAIL[0] + 0.05, TRAIL[1] - 0.1), (HEAD_B[0] - 0.1, TRAIL[1] - 0.1), (HEAD_B[0] - 0.1, HEAD_B[1] - 0.1)],
                 Z_TOP, wood=WOOD)
    P.post_fence("head_b_fence_s", [(HEAD_B[0] - 0.1, HEAD_B[1] - 0.1), (HEAD_B[2] + 0.1, HEAD_B[1] - 0.1)], Z_TOP, wood=WOOD)
    P.post_fence("head_b_fence_n", [(HEAD_B[0] - 0.75, HEAD_B[3] + 0.1), (HEAD_B[2] + 0.1, HEAD_B[3] + 0.1)], Z_TOP, wood=WOOD)
    K.col_box("head_b_corner_nw", HEAD_B[0] - 0.75, 6.75, Z_TOP, HEAD_B[0], HEAD_B[3] + 0.2, Z_TOP + 1.1)
    # the bank between the clifftop and the headland meadow: rises in front of you on the low side, fenced on the high side
    K.col_box("head_b_bank_s", HEAD_B[2], HEAD_B[1] - 0.2, Z_TOP, HEAD_B[2] + 0.4, HEAD_STAIR_Y[0], Z_TOP + 1.4)
    K.col_box("head_b_bank_n", HEAD_B[2], HEAD_STAIR_Y[1], Z_TOP, HEAD_B[2] + 0.4, HEAD_B[3] + 0.2, Z_TOP + 1.4)
    cx0, cy0, cx1, cy1 = HEAD_C
    P.post_fence("head_c_fence_w", [(cx0 - 0.1, cy0 - 0.1), (cx0 - 0.1, HEAD_STAIR_Y[0])], Z_HEAD, wood=WOOD)
    P.post_fence("head_c_fence_wn", [(cx0 - 0.1, HEAD_STAIR_Y[1]), (cx0 - 0.1, cy1 + 0.1)], Z_HEAD, wood=WOOD)
    P.post_fence("head_c_fence_sea_w", [(cx0 - 0.1, cy1 + 0.1), (bx0 - 0.5, cy1 + 0.1)], Z_HEAD, wood=WOOD)
    P.post_fence("head_c_fence_sea", [(bx1 + 0.5, cy1 + 0.1), (cx1 + 0.1, cy1 + 0.1), (cx1 + 0.1, cy0 - 0.1), (cx0 - 0.1, cy0 - 0.1)],
                 Z_HEAD, wood=WOOD)

    # gravel trail
    g = K.Geo()
    P.path_strip(g, [(24.2, -9.42), (25.4, -9.75)], 1.0, Z_TOP, GRAVEL_PATH)
    P.path_strip(g, [(25.2, -9.7), (29.6, -10.9), (33.4, -10.6), (37.0, -7.0), (40.2, -3.3), (41.0, -2.7)], 1.6, Z_TOP, GRAVEL_PATH)
    P.path_strip(g, [(37.0, -7.0), (36.7, 0.0), (37.0, 5.9)], 1.4, Z_TOP, GRAVEL_PATH)
    P.path_strip(g, [(45.9, -2.7), (50.0, -3.0), (54.0, 6.0), (56.5, 14.0), (54.6, 22.4), (54.0, 24.7)], 1.6, Z_HEAD, GRAVEL_PATH)
    P.path_strip(g, [(54.0, 6.0), (62.0, -1.0), (69.4, 0.6)], 1.4, Z_HEAD, GRAVEL_PATH)
    P.path_strip(g, [(62.0, -1.0), (60.9, -8.6)], 1.2, Z_HEAD, GRAVEL_PATH)
    g.build("headland_trail")

    # lamps along the trail (lamp glass, ground pools), benches, signs, a flagpole at the north lookout
    for (lid, x, y, z, tier_) in (("head_lamp_trail", 28.4, -12.55, Z_TOP, "mobile"), ("head_lamp_b", 40.2, -4.75, Z_TOP, "laptop"),
                                  ("head_lamp_c", 46.6, -4.75, Z_HEAD, "mobile"), ("head_lamp_bay", 50.35, 24.5, Z_HEAD, "laptop")):
        b = P.lamp_post(lid, (x, y, z))
        light(lid, b, [Z1], 5.0, 9.0, min_tier=tier_, pool=(z, None))
    P.bench("head_bench_b", (37.0, 6.45, Z_TOP), "n")
    P.bench("head_bench_bay", (56.6, 23.9, Z_HEAD), "n")
    P.bench("head_bench_north", (70.2, 3.0, Z_HEAD), "e")
    g = K.Geo()
    P.sign_board(g, (25.2, -12.5, Z_TOP), "w", width=0.9, height=0.55)
    P.sign_board(g, (46.4, -0.85, Z_HEAD), "w", width=0.5, height=0.42, posts=1, post_h=0.85)
    g.build("headland_signs")
    K.col_box("headland_sign_trail", 24.95, -13.0, Z_TOP, 25.45, -12.0, Z_TOP + 1.7)
    K.col_box("headland_sign_cliff", 46.15, -1.15, Z_HEAD, 46.65, -0.55, Z_HEAD + 1.3)
    T = K.Tiered("headland_flagpole")
    P.flagpole(T["mobile"], T["laptop"], (68.4, -7.2, Z_HEAD), height=9.0, base=RUIN)
    T.finish(collide=False)
    K.col_box("headland_flagpole", 67.9, -7.7, Z_HEAD, 68.9, -6.7, Z_HEAD + 1.2)

    # trees (cypress windbreak at the meadow's corners), boulders, scrub and ice plant outside the fences
    for k, (x, y, h, lean) in enumerate(((51.0, -15.0, 8.5, -78.0), (66.0, -15.5, 9.5, -70.0), (64.5, 19.5, 8.0, -84.0),
                                         (36.5, -16.5, 8.0, -76.0))):
        O.tree(f"head_cypress_{k}", (x, y, Z_HEAD if x > HS_X1 else Z_TOP), kind="cypress", height=h, lean_deg=lean, seed=3300 + k)
    for k, (x, y, z, sz) in enumerate(((39.7, -18.4, Z_TOP, (1.1, 0.9, 0.7)), (47.2, 9.4, Z_HEAD, (0.9, 0.8, 0.6)),
                                       (69.6, 15.5, Z_HEAD, (1.2, 0.95, 0.8)), (59.2, 24.3, Z_HEAD, (0.8, 0.7, 0.55)),
                                       (47.1, -20.6, Z_HEAD, (0.85, 0.75, 0.6)))):
        O.boulder(f"head_boulder_{k}", (x, y, z), sz)
    rs = P.rnd_seq(5150)
    scrub = [(41.9, -14.0), (42.2, -8.0), (41.8, 3.5), (42.4, 6.4), (45.2, 12.0), (45.0, 19.0), (49.0, 25.9), (60.0, 25.9), (66.0, 25.8),
             (71.7, 18.0), (71.8, 8.0), (71.6, -10.0), (60.0, -22.8), (49.0, -22.7), (37.0, -20.8), (30.0, -13.8)]
    for k, (x, y) in enumerate(scrub):
        s = 0.7 + 0.5 * rs()
        O.shrub(f"head_scrub_{k}", (x, y, shaped_z(x, y) - 0.08), radius=s, height=s * 1.1, leaf=LEAF, card=SCRUB_CARD, seed=5150 + k,
                tier_level=None if k % 3 == 0 else "laptop")
    T = K.Tiered("headland_ice_plant")
    for k, (x, y) in enumerate(((47.5, 25.8), (49.4, 26.0), (63.0, 25.9), (68.5, 25.7), (71.8, 22.0), (71.8, 0.5), (71.8, -18.0),
                                (35.0, 7.8), (39.0, 7.9), (33.6, 7.7))):
        zz = shaped_z(x, y)
        P.rock(T["laptop"], (x, y, zz + 0.02), (1.1 + 0.4 * rs(), 0.55 + 0.2 * rs(), 0.14), ICE, 5200 + k, subdiv=1, rough=0.3, flat=0.3)
    T.finish(collide=False)
    # the stone labyrinth on the turf (Laptop; walkable, no collision)
    T = K.Tiered("headland_labyrinth")
    P.labyrinth_stones(T["laptop"], (60.6, -12.4, Z_HEAD), rings=4, spacing=0.8, material=ROCK, seed=5300)
    T.finish(collide=False)
    # the headland's north end: big bedded rocks breaking out of the slope down to the sea
    g = K.Geo()
    gs = K.Geo()
    for k in range(9):
        y = -20.0 + k * 5.4
        x = 74.6 + 0.8 * math.sin(k * 1.7)
        P.crag_block(g, gs, (x, y, terrain_z(x, y) - 0.6), (2.8, 2.2, 2.4), ROCK if k % 3 else ROCK2, 5400 + k, yaw=0.3 * k,
                     shell_subdiv=2)
    g.build("headland_north_crags")
    gs.build("headland_north_crags_smooth", tier="laptop")


# ==================================================================================== LAND: terrain, cliffs, cypress, shrubs
with part("coast"):
    # bastion foundation down the cliff, a rock buttress under it
    g = K.Geo()
    g.box((BASTION[0] - 0.3, PARAPET_Y1 - 0.2, Z_TOP - 8.0), (BASTION[2] + 0.3, BASTION[3] + 0.3, Z_TOP - 0.38), RUIN)
    for k in range(3):
        P.rock(g, (BASTION[0] + 1.0 + k * 2.2, BASTION[3] + 1.2, Z_TOP - 8.5), (1.8, 1.6, 3.0), ROCK, 1200 + k, subdiv=1)
    g.build("bastion_base")
    # cliff faces of stacked crag blocks (the portal, decks, corridor and cave are kept clear). Phase 4c: every block is
    # built through O.p_rock with horizontal ledges (P.crag_block); Laptop adds a smooth subdiv-2 shell round each
    # (gs: subdiv 3 on the lower tiers of the headland and gallery faces seen from the baths deck, subdiv 2 elsewhere:
    # the coast chunk must stay under the cave's Laptop budget so the flood door can still peek it), so cliffs read as
    # bedded rock rather than facets while Mobile keeps its triangle count
    g = K.Geo()
    gl = K.Geo()
    gs = K.Geo()
    AV_DECK = ((13.5, 14.8, -3.0), (40.95, 35.6, 6.0))
    AV_PORTAL = ((40.0, 21.0, -1.0), (47.0, 27.4, 4.5))
    AV_CAVE = ((44.0, 20.2, -1.5), (62.6, 28.4, 5.0))
    AV_TOP = ((-59.0, -26.0, 11.65), (33.0, 8.15, 40.0))
    AV_COVE = ((2.4, 21.9, -5.0), (14.0, 34.2, 2.5))
    AV_CORRIDOR = ((-7.4, 10.95, -6.0), (24.6, 16.0, 40.0))
    AV_F1 = ((-7.4, 7.3, 4.0), (-3.6, 11.7, 40.0))
    AV_HOUSE = ((6.0, 6.0, 3.0), (20.6, 10.8, 40.0))      # (to y 10.8: the terrace wing)
    AV_BASTION = ((-21.6, 7.0, 3.6), (-14.4, 12.7, 14.0))
    AV_BLOWHOLE = ((51.0, 27.0, -1.2), (56.8, 33.5, 3.4))
    AV_HEAD = ((45.3, -23.0, 14.9), (72.0, 25.9, 40.0))      # the headland walk's turf (Phase 4c)
    AV_HEAD_B = ((32.0, -21.0, 11.75), (45.5, 7.9, 40.0))    # its clifftop above the baths
    O.crag_wall(g, [(44.4, 36.0), (44.0, 30.0), (44.2, 22.0), (43.8, 11.5)], -2.6, 14.2, CRAG, 1301, size=(3.0, 2.2, 1.7),
                avoid=[AV_DECK, AV_PORTAL, AV_HEAD, AV_HEAD_B], gl=gl, alt=ROCK2, step=0.7, shell=gs, near_z=4.5)
    O.crag_wall(g, [(43.5, 8.4), (33.0, 8.8), (24.0, 8.2)], Z_GAL, 10.4, CRAG, 1302, size=(3.0, 2.2, 1.7), avoid=[AV_DECK, AV_HEAD_B],
                alt=ROCK2, step=0.7, shell=gs, near_z=4.5)
    O.crag_wall(g, [(21.5, 8.6), (8.0, 8.8), (-7.6, 8.5)], 4.2, 11.8, CRAG, 1303, size=(2.4, 1.4, 1.3),
                avoid=[AV_TOP, AV_CORRIDOR, AV_F1, AV_HOUSE], alt=ROCK2, step=0.75, shell=gs, shell_subdiv=2)
    O.crag_wall(g, [(-8.0, 9.4), (-19.0, 10.4), (-31.0, 9.6), (-48.0, 9.8), (-60.0, 9.4)], 1.0, 11.6, CRAG, 1304, size=(3.0, 2.2, 1.8),
                avoid=[AV_TOP, AV_BASTION, AV_F1, ((-57.0, 12.6, 9.0), (-21.4, 21.0, 40.0)), ((-54.6, 7.3, 9.0), (-51.4, 13.2, 40.0)),
                                                                                   ((-24.2, 7.3, 9.0), (-21.8, 13.2, 40.0))],
                alt=ROCK2, step=0.7, shell=gs, shell_subdiv=2, hero="auto")
    O.crag_wall(g, [(66.0, 31.6), (56.0, 31.0), (44.5, 32.4)], -3.2, 10.5, CRAG, 1305, size=(3.0, 2.2, 1.8),
                avoid=[AV_BLOWHOLE, AV_CAVE, AV_PORTAL, AV_DECK, AV_HEAD], alt=ROCK2, shell=gs, shell_subdiv=2)
    O.crag_wall(g, [(13.2, 21.5), (4.0, 19.2), (-8.0, 18.4), (-16.0, 16.0)], -3.4, 1.2, CRAG, 1306, size=(2.8, 2.0, 1.6),
                avoid=[AV_CORRIDOR, AV_DECK, AV_COVE, ((-9.6, 21.8, -5.0), (3.0, 40.0, 3.0))], gl=gl, alt=ROCK2, shell=gs, shell_subdiv=2, hero="auto")
    # rock over the portal: a backing mass and blocks closing the cut in the headland above the arch (the mass stops
    # under the headland turf: Phase 4c, it showed a flat top beside the new walk)
    # Continuous bedrock behind the two exposed faces. The central break
    # follows the tunnel opening and leaves the cave and its approach clear.
    for y0, y1 in ((10.6, 20.9), (27.5, 38.2)):
        # Slope the seaward return back into the cliff above the waterline.
        profile = [(y0, -3.2), (y1 + 0.55, -3.2), (y1, 6.5), (y1 - 0.8, 13.9), (y0, 13.9)]
        g.prism(profile, (44.0, 0, 0), (0, 1, 0), (0, 0, 1), (1.4, 0, 0), CRAG)
    g.box((42.7, 20.9, 3.95), (45.4, 27.5, 13.9), CRAG)
    for i, yy in enumerate((21.7, 23.4, 25.1, 26.8)):
        for j, zz in enumerate((5.2, 7.9, 10.6, 13.3)):
            P.crag_block(g, gs, (42.2 + 0.3 * ((i + j) % 2), yy, zz), (1.5, 1.1, 1.3), CRAG if (i + j) % 3 else ROCK2, 1700 + i * 10 + j,
                         shell_subdiv=2)
    g.build("cliff_crags")
    gl.build("cliff_crags_foot", tier="laptop")
    gs.build("cliff_crags_smooth", tier="laptop")
    # boulders and crags: on the cliff under the parapet, along the cove, at the headland's foot
    g = K.Geo()
    gl = K.Geo()
    r = P.rnd_seq(4242)
    crags = [(-26.0 + k * 3.2, 10.5 + 1.5 * r(), 9.5 - 0.5 * k * 0.0) for k in range(7)][2:] + \
            [(-8.0 + k * 3.0, 16.6 + 1.2 * r(), 0.0) for k in range(7)] + [(42.6 + k * 1.6, 33.0 + 0.8 * r(), -1.5) for k in range(6)]
    for i, (x, y, _) in enumerate(crags):
        s = 1.4 + 1.2 * r()
        P.rock(g, (x, y, terrain_z(x, y) - 0.3 * s), (s * 1.2, s, s * 0.9), ROCK, 1400 + i, subdiv=1)
    for i in range(40):                                    # small stones on the slopes (laptop)
        x, y = -20.0 + 60.0 * r(), 14.0 + 20.0 * r()
        if 13.5 < x < 42.0 and y > 15.0:
            continue
        if -57.0 < x < -21.0 and 8.1 < y < 21.0:          # Area A: the coast trail
            continue
        s = 0.4 + 0.5 * r()
        P.rock(gl, (x, y, terrain_z(x, y) - 0.2), (s, s * 0.8, s * 0.6), ROCK, 1500 + i, subdiv=1)
    # rocks framing the blowhole's exit on the headland's sea face
    for i, (x, y, z, sx, sy, sz) in enumerate(((50.9, 30.6, 0.4, 1.3, 1.2, 2.2), (56.9, 30.6, 0.4, 1.3, 1.2, 2.2),
                                               (53.9, 30.9, 3.4, 2.6, 1.3, 1.3), (53.9, 31.6, -1.6, 2.4, 1.2, 1.4))):
        P.rock(g, (x, y, z), (sx, sy, sz), ROCK, 1600 + i, subdiv=1, flat=0.9)
    g.build("crags")
    gl.build("slope_stones", tier="laptop")
    # S3: iceplant skirts hide the line where the cliff bank meets the coast trail's gravel, and rubble lies along the foot
    gsk = K.Geo()
    O.rock_skirt(gsk, [(-56.0, 13.05), (-54.2, 13.05)], z=Z_TRAIL, kind="iceplant", seed=71)
    O.rock_skirt(gsk, [(-51.8, 13.05), (-24.0, 13.05)], z=Z_TRAIL, kind="iceplant", seed=72)
    O.rock_skirt(gsk, [(-8.6, 22.5), (0.4, 22.5)], z=Z_SHELF_A, kind="iceplant", seed=73)
    gsk.build("coast_skirts", tier="laptop")
    grb = K.Geo()
    grl = K.Geo()
    O.rubble(grb, [(-24.0, 12.9), (-51.8, 12.9)], z=Z_TRAIL, every=2.6, spread=0.5, seed=74, gl=grl)
    grb.build("coast_rubble")
    grl.build("coast_rubble_detail", tier="laptop")

    # Monterey cypress: the windbreak grove, the hill across the road, the headland
    groves = [(-20.0, -5.2, 9.5), (-15.4, -6.6, 8.5), (-11.6, -2.6, 8.0), (-19.0, 1.6, 10.0), (-13.4, 3.2, 8.5), (-22.6, 5.2, 9.0),
              (-28.0, -3.0, 10.5), (-29.0, 5.0, 9.5), (-34.5, -6.5, 9.5), (-38.0, 1.5, 11.0), (-42.5, -4.0, 9.0), (-43.0, 4.5, 8.5),
              (-32.5, 1.0, 8.0), (-49.5, -5.5, 10.0), (-53.5, 3.0, 9.0), (-47.0, 1.0, 8.0), (-56.0, -6.0, 8.5)]
    hill = [(-18.0, -23.5, 11.0), (-7.0, -24.5, 10.0), (4.0, -23.0, 11.5), (15.0, -24.0, 10.5), (26.0, -22.0, 10.0), (-28.0, -21.0, 9.0)]
    head = [(-27.0, -13.5, 9.0), (34.0, -6.0, 9.0), (34.5, 2.0, 10.0), (36.0, 7.5, 8.5), (48.0, 12.0, 9.5), (54.0, 18.0, 9.0), (60.0, 13.0, 10.0)]
    rt = P.rnd_seq(3131)

    def on_walk(x, y):
        for (rect, z) in ((HEAD_B, Z_TOP), (HEAD_C, Z_HEAD)):
            if rect[0] <= x <= rect[2] and rect[1] <= y <= rect[3]:
                return z
        return None

    for k, (x, y, h) in enumerate(groves + hill + head):
        near = k < len(groves)
        zw = on_walk(x, y)                  # the headland trees now stand on the walk: on its turf, with collision
        z = Z_TOP if near else (zw if zw is not None else shaped_z(x, y))
        if not near and zw is None:             # across the road, beyond every walk: a 24-triangle impostor, no collision
            O.tree_far(f"cypress_{k:02d}", (x, y, z), kind="cypress", height=h, lean_deg=-82.0 + 14.0 * rt(), seed=3000 + k)
            continue
        O.tree(f"cypress_{k:02d}", (x, y, z), kind="cypress", height=h, lean_deg=-82.0 + 14.0 * rt(),
               seed=3000 + k, collide=near or zw is not None, density=1.0 if (near or zw is not None) else 0.6)
    # coastal scrub along the clifftop edges and the headland (O.shrub; Mobile: every fourth, Laptop: all)
    for k in range(60):
        x, y = -30.0 + 95.0 * r(), -30.0 + 62.0 * r()
        inside = (-58.5 < x < 32.6 and -19.5 < y < 8.2) or (2.0 < x < 14.0 and 21.5 < y < 34.5) or (13.5 < x < 41.5 and 11.0 < y < 47.0) or (-8.0 < x < 25.0 and 8.0 < y < 16.0) \
            or (-57.0 < x < -21.0 and 8.1 < y < 21.0) or (23.5 < x < 72.0 and -23.0 < y < 25.9)         # the headland walk (dressed in its own section)
        if inside:
            continue
        z = shaped_z(x, y)
        if z < -1.0:
            continue
        s = 0.6 + 0.9 * r()
        O.shrub(f"scrub_{k:02d}", (x, y, z - 0.1), radius=s * 1.15, height=s * 1.1, leaf=LEAF, card=SCRUB_CARD, seed=5000 + k,
                tier_level=None if k % 6 == 0 else "laptop")
    # ice plant mats on the cliff lip beyond the terrace's low walls (Laptop)
    T = K.Tiered("cliff_ice_plant")
    for k, x in enumerate((-21.6, -13.2, -10.2, -7.6, -0.2, 2.6, 5.2, -27.0, -36.5, -45.0)):
        y = 8.45 + 0.15 * math.sin(k * 2.1)
        P.rock(T["laptop"], (x, y, terrain_clamped(x, y) + 0.02), (1.2, 0.35, 0.13), ICE, 5100 + k, subdiv=1, rough=0.3, flat=0.3)
    T.finish(collide=False)

    # the coast heightfield, clamped under every walkable piece; quads hidden under decks are skipped
    xs = sorted(set([-62.0 + 3.0 * k for k in range(17)] + [-12.0 + 1.5 * k for k in range(25)] + [26.0 + 1.5 * k for k in range(10)]
                    + [41.0, 42.4, 43.6, 44.4] + [46.0 + 2.5 * k for k in range(10)] + [71.0, 72.2, 73.5, 76.0, 78.5, 81.0]))
    ys = sorted(set([-34.0 + 3.0 * k for k in range(9)] + [-8.0 + 2.0 * k for k in range(7)] + [6.0 + 0.8 * k for k in range(18)]
                    + [20.6 + 1.4 * k for k in range(20)] + [50.0 + 3.0 * k for k in range(4)]))
    hide = [(-24.0, -19.0, 24.0, PARAPET_Y0), (MEADOW[0], MEADOW[1], MEADOW[2], MEADOW[3]), (OVERLOOK[0], OVERLOOK[1], OVERLOOK[2], OVERLOOK[3]), (14.6, 15.6, 40.6, 34.0), (10.6, 45.9, 43.0, 52.6), (36.4, 40.4, 42.6, 45.9), (40.4, 21.2, 45.0, 27.2), (51.5, 29.5, 56.4, 31.6),
            (10.6, 36.6, 23.6, 39.6), (12.6, 41.8, 33.6, 45.2), (24.6, 37.4, 33.6, 41.6)]

    def tmat(nz, z):
        if z < -2.2:
            return ROCK
        if z > 12.6 and nz > 0.6:           # banks up on the headland (the walk's bank) stay turf (Phase 4c)
            return GRASS
        return GRASS if nz > 0.82 and z > 3.0 else ROCK

    g = K.Geo()
    P.heightfield(g, xs, ys, terrain_clamped, tmat)
    # drop the quads entirely under a deck or inside the portal / blowhole openings
    dead = []
    for f in g.bm.faces:
        c = f.calc_center_median()
        if any(h[0] <= c.x <= h[2] and h[1] <= c.y <= h[3] for h in hide):
            dead.append(f)
        elif max(v.co.z for v in f.verts) < SEABED_CUT:        # the seabed under the water: never seen, so never drawn
            dead.append(f)
    import bmesh as _bm
    _bm.ops.delete(g.bm, geom=dead, context="FACES")
    g.build("terrain")


# ==================================================================================== markers
for tread, tread_rect, z in shore_landings:
    tread_rect = tuple(map(K._num, tread_rect))
    tx0, ty0, tx1, ty1 = tread_rect
    area = 0.0
    for ob in list(bpy.data.objects):
        if not ob.name.startswith("NAV_"):
            continue
        lo, hi = K._world_bounds(ob)
        # Use the sidecar's precision so coincident edges cannot produce sliver supports.
        x0, y0, _ = map(K._num, lo)
        x1, y1, top = map(K._num, hi)
        if abs(top - z) > 1e-5:
            continue
        ox = min(x1, tx1) - max(x0, tx0)
        oy = min(y1, ty1) - max(y0, ty0)
        if ox <= 1e-5 or oy <= 1e-5:
            continue
        area += ox * oy
        name = ob.name[4:]
        bpy.data.objects.remove(ob, do_unlink=True)
        flight = tread.rsplit("_tread_", 1)[0]
        for i, rect in enumerate(rect_minus((x0, y0, x1, y1), [tread_rect])):
            K.nav_box(name if i == 0 else f"{name}_{flight}_{i}", *rect, z)
    if not math.isclose(area, (tx1 - tx0) * (ty1 - ty0), abs_tol=1e-4):
        raise ValueError(f"{tread} does not fit on the upper landing")
    K.nav_box(tread, *tread_rect, z)

for zid, (pos, q) in ORIGINS.items():
    K.marker_origin(zid, pos, q)

K.marker_spawn(Z1, L(Z1, 0.0, 0.0, 4.2), 0.0)
K.marker_spawn(Z2, L(Z2, -5.2, 0.0, 5.8), -math.pi / 2)
K.marker_spawn(Z3, L(Z3, 0.0, 0.0, 7.2), -math.pi / 2)

# zone volumes (Blender boxes; split on the two door planes; no overlaps)
K.marker_zone(Z1, -60.0, -40.0, 10.6, 40.0, GATE_Y, 40.0)          # clifftop: terrace, grove, forecourt, road
K.marker_zone(Z2, -9.0, GATE_Y, -10.0, GRILLE_X, 70.0, 40.0)       # descent, baths, shelves, portal and tunnel
K.marker_zone(Z1, -60.0, GATE_Y, 7.0, -9.0, 25.0, 40.0)            # the bastion and the coast trail (layout plan: Area A)
K.marker_zone(Z2, -60.0, GATE_Y, -10.0, -9.0, 70.0, 7.0)           # below the trail (cove side)
K.marker_zone(Z2, -60.0, 25.0, 7.0, -9.0, 70.0, 10.6)
K.marker_zone(Z3, GRILLE_X, 5.0, -10.0, 80.0, 34.4, 9.0)           # the cave behind the flood door (Phase 4c: capped at
#                                                                    z 9, below the headland walk over it; was 40)
# Phase 4c: the Point Lobos headland walk is clifftop (5a1): east of the old volume, and above the cave's
K.marker_zone(Z1, 40.0, -40.0, 10.6, GRILLE_X, GATE_Y, 40.0)
K.marker_zone(Z1, GRILLE_X, -40.0, 10.6, 80.0, 5.0, 40.0)
K.marker_zone(Z1, GRILLE_X, 5.0, 9.0, 80.0, 34.4, 40.0)

# ------------------------------------------------------------------ hotspot overrides (legacy IDs; all others use the origin transform)
# Aim the return marker from the baths landing. The gate still opens at the terrace stairhead.
terrace_return = (25.4, 31.2, Z_DECK + 1.35)
K.marker_hotspot("hotspot_5a1_to_sutro_baths_stairs", Z1, (-5.5, 7.0, Z_TOP + 1.35))
K.marker_hotspot("hotspot_5a2_to_lands_end_terrace", Z2, terrace_return)
K.marker_hotspot("hotspot_5a2_to_basalt_sea_cave", Z2, (43.4, 24.2, Z_CAVE + 1.35))
# Keep the Classic landing eye and neighbors, but turn the shot back toward the stairs.
K.marker_camera(Z2, "node_5a2_stair_landing", L(Z2, -5.2, 1.65, 5.8), terrace_return)

O.paint(water_z=Z_SEA)                      # S3: rock strata and the wet band, lawn tones, bent leaf-card normals (last, before export)
K.bake_settings(max_edge=2.5)
if "--tris" in ARGS:                       # debug: the heaviest source objects (name, triangles, tier)
    rows = sorted(((sum(len(pl.vertices) - 2 for pl in ob.data.polygons), ob.name, ob.get("sotgg_tier", "mobile"), ob.get("sotgg_chunk", ""))
                   for ob in bpy.data.objects if ob.type == "MESH"), reverse=True)
    for r_ in rows[:45]:
        print("tris:", r_)
K.export_level(LEVEL_ID)

if "--previews" in ARGS:
    # preview-only water planes (the engine draws animated water from the zones' Props)
    for nm, (x0, y0, x1, y1, z) in (("PREVIEW_ocean", (-200.0, 30.0, 260.0, 260.0, Z_SEA)), ("PREVIEW_ocean_b", (-200.0, -60.0, 260.0, 30.0, Z_SEA)),
                                    ("PREVIEW_pools", (14.2, 17.4, 40.8, 34.3, -0.42)), ("PREVIEW_tunnel", (41.42, 23.02, 44.6, 25.38, 0.1))):
        me = bpy.data.meshes.new(nm)
        import bmesh as _bm
        bm = _bm.new()
        vs = [bm.verts.new(v) for v in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))]
        bm.faces.new(vs)
        bm.to_mesh(me)
        bm.free()
        m = bpy.data.materials.new(nm + "_mat")
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (0.05, 0.09, 0.11, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.12
        me.materials.append(m)
        ob = bpy.data.objects.new(nm, me)
        bpy.context.scene.collection.objects.link(ob)
    PV = "level_5a_lands_end/"
    SHOTS = {
        "terrace_from_curb": ((3.6, -5.2, 13.68), (-3.0, 8.0, 12.6), 18),
        "terrace_parapet": ((-0.6, 3.0, 13.7), (0.0, 40.0, 6.0), 18),
        "terrace_cliffhouse": ((-4.0, 2.0, 13.7), (8.0, 1.0, 14.2), 18),
        "grove": ((-8.0, -6.0, 13.7), (-20.0, 3.0, 13.4), 18),
        "culvert": ((-5.8, 1.2, 13.68), (-9.0, 0.0, 12.2), 18),
        "stairhead": ((-5.6, 6.0, 13.6), (-5.5, 14.0, 10.2), 18),
        "descent_l1": ((-4.0, 13.5, 11.8), (12.0, 13.0, 5.0), 18),
        "descent_l3": ((14.0, 14.5, 6.0), (24.0, 17.0, 1.0), 18),
        "baths_from_l4": ((23.0, 13.0, 3.8), (34.0, 28.0, 0.0), 16),
        "baths_stair_landing": ((26.2, 31.2, 1.65), (40.0, 31.0, 1.0), 18),
        "baths_truss": ((27.6, 23.6, 1.65), (37.0, 30.0, 1.0), 18),
        "sluice_gate_3": ((33.2, 24.2, 1.55), (36.0, 22.0, 0.8), 18),
        "sluice_gate_4": ((35.6, 20.6, 1.55), (38.0, 20.6, 1.0), 18),
        "seawall_weir": ((36.4, 33.6, 1.55), (36.4, 40.0, 0.5), 18),
        "cave_mouth": ((39.4, 24.2, 1.5), (44.0, 24.2, 1.0), 18),
        "gallery": ((33.0, 18.0, 1.65), (30.0, 13.0, 2.2), 18),
        "shelves": ((16.0, 37.0, 0.8), (28.0, 44.0, -2.0), 18),
        "overview": ((-10.0, 34.0, 22.0), (24.0, 18.0, 0.0), 16),
        "baths_from_terrace": ((0.0, 6.6, 13.7), (30.0, 28.0, 0.0), 18),
        "cave_threshold": ((45.2, 24.2, 1.26), (58.0, 24.2, 0.5), 18),
        "cave_blowhole": ((53.8, 26.3, 1.22), (53.8, 31.0, 1.0), 18),
        "cave_benchmark": ((54.4, 22.3, 1.22), (54.6, 21.3, 0.9), 20),
        "cave_chest": ((56.8, 24.2, 1.29), (58.4, 24.2, 0.6), 20),
        "cave_stair": ((55.0, 24.2, 1.3), (56.8, 20.0, 2.0), 18),
        "edge_south": ((-22.0, -5.0, 13.7), (-40.0, 0.0, 12.0), 18),
        "edge_road": ((0.0, -12.0, 13.6), (0.0, -30.0, 14.0), 18),
        "edge_north": ((22.0, -6.0, 13.6), (40.0, 0.0, 13.0), 18),
        # Phase 4c: the Point Lobos headland walk
        "head_trail": ((25.5, -10.0, 13.65), (40.0, -4.0, 13.0), 18),
        "head_meadow": ((46.5, -2.7, 16.2), (56.0, 14.0, 15.0), 18),
        "head_bay": ((54.0, 24.4, 16.2), (54.0, 40.0, 9.0), 18),
        "head_from_baths": ((33.0, 30.0, 1.6), (47.0, 10.0, 12.0), 18),
        "head_north": ((66.0, -6.0, 16.2), (80.0, 2.0, 12.0), 18),
    }
    only = [a.split("=", 1)[1] for a in ARGS if a.startswith("--only=")]
    for nm, (cam, tgt, lens) in SHOTS.items():
        if only and nm not in only[0].split(","):
            continue
        K.render_preview(PV + nm + ".png", cam, tgt, lens=lens, resolution=(960, 540), samples=16)
