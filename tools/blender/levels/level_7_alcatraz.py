"""level_7_alcatraz: Alcatraz at midnight (Act V) as one continuous level.

Hosts zone_7a_alcatraz_powerhouse (dock landing, powerhouse, the island road up to the cellhouse
forecourt and parade ground), zone_7b_cellhouse_broadway (the main cellhouse: Broadway between three
tiers of cells, Times Square, the gun gallery, the dining hall seen through its gate) and
zone_7c_brick_citadel_vault (the 1859 citadel under the cellhouse, reached by a stair under the iron
floor hatch in the middle of Broadway). Spec: docs/specs/phase2-level-pipeline.md v1.1.

Blender authoring axes: +X east, +Y north (Angel Island, Marin), +Z up. three.js (x, y, z) = blender(x, z, -y),
so north is three.js -Z. The city lies south of the dock, the bridge to the west-south-west.

Heights: bay -1.4, dock and powerhouse 0.0, guard walk 0.36, road terraces 2.52 / 4.68 / 6.84, forecourt,
parade ground and Broadway 9.0, citadel vault 3.5. Island-road flights rise 0.18 m, the citadel stair 0.25 m.

Legacy staging (decision P4): ORIGIN_ markers map the legacy zone-local frames (all three zones use two
quarter turns: legacy -Z faces Blender -Y). `L(zone, x, y, z)` converts a legacy three.js point.
Hand-off: docs/qa/phase4-alcatraz-level-notes.md

Run: tools/blender/build-level.sh level_7_alcatraz [--previews] [--only=a,b]
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import bmesh  # noqa: E402
import sotgg_kit as K  # noqa: E402
import alcatraz_parts as A  # noqa: E402
import fort_point_parts as FP  # noqa: E402
import level_5a_lands_end_parts as LE  # noqa: E402
import level_3_wharf_parts as W  # noqa: E402
import sotgg_outdoor as O  # noqa: E402
from mathutils import Vector  # noqa: E402

LEVEL_ID = "level_7_alcatraz"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

ZA, ZB, ZC = "zone_7a_alcatraz_powerhouse", "zone_7b_cellhouse_broadway", "zone_7c_brick_citadel_vault"
Z_SEA = -1.4
Z_DOCK = 0.0
Z_WALK = 0.36
Z_L1, Z_L2, Z_L3 = 2.52, 4.68, 6.84
Z_TOP = 9.0                    # forecourt, parade ground, Broadway floor
Z_VAULT = 3.5
RISE, RUN = 0.18, 0.32

XC, YC = -32.0, 66.0           # Broadway centre (zone 7b origin)
ORIGINS = {
    ZA: ((0.0, 0.0, Z_DOCK), 2),
    ZB: ((XC, YC, Z_TOP), 2),
    ZC: ((XC, YC + 15.8, Z_VAULT), 2),
}


def L(zone, lx, ly, lz):
    """Legacy zone-local three.js point -> Blender world point (origin translation + quarter-turn yaw)."""
    (ox, oy, oz), q = ORIGINS[zone]
    th = q * math.pi / 2
    x = lx * math.cos(th) + lz * math.sin(th)
    z = -lx * math.sin(th) + lz * math.cos(th)
    return (ox + x, oy - z, oz + ly)


# ------------------------------------------------------------------ palette (every (chunk, material) is a draw call)
CONC = ("concrete", "8e8a82")          # dock, road, forecourt
CONC_D = ("concrete", "5e5f5c")        # retaining walls, wet edges, plinths
FLOOR = ("concrete", "6e6c66")         # powerhouse and cellhouse floors
FLOORLINE = ("paintedTimber", "d8d2c0")  # the painted centre line down Broadway
BRICK = ("redBrick", "7a4a3c")
BRICK_D = ("redBrick", "5e3428")       # citadel brick (older, darker): the barrels
VBRICK = ("redBrick", "7a4638")        # citadel walls (docs/11 B4-4: not one saturated red on every surface)
WHITEW = ("plaster", "d6d0bc")         # whitewashed lower wall of the citadel
SOOT = ("sootBrick", "3a3430")
STUCCO = ("stucco", "c9c0ae")          # island buildings
WHITE = ("stucco", "dcd8cc")           # lighthouse
ROCK = ("rock", "6a665e")              # cliffs, sea rock, boulders (Phase 4c: the rewritten bedded rock)
ROCK2 = ("rock", "7e766a")             # upper slopes, a paler weathered bed
BARK = O.BARK                          # cypress trunks
BARK_PALE = O.BARK_PALE                # eucalyptus trunks
LAMP = ("lamp", "ffd6a0")              # outdoor lamp glass: dim by day, lit at night
LIT_ROOM = ("window:room", "f0c890")   # lit rooms seen from outdoors (barracks, keeper's house)
GUANO = ("stucco", "d6d2c4")
GRASS = ("grass", "6e7a4a")
LEAF = ("foliage", "4a5a36")
ICE = ("foliage", "6a6a34")            # ice plant
IRON = ("castIron", "454c4e")
RAIL = ("castIron", "3c4644")
RUST = ("rustedSteel", "6b4a38")
GREEN = ("paintedTimber", "5f7468")    # machinery and cabinet paint
SLAT = GREEN    # roll-door slats: the machinery paint (a lapped-siding kind would add a Mobile draw call, and 7a is at its 64 cap)
DADO = ("plaster", "8c9a8e")           # painted dado band of the powerhouse hall, 1.5 m high
DADO_CAP = ("plaster", "d6d0bc")       # the cream wall above and the cap line
WOOD = ("varnishedWood", "6a4a30")
PLANK = ("pierPlanks", "7e6a56")
ASPH = ("asphalt", "3e3d3b")
COPPER = "copper"
BRASS = "brass"
PORC = ("porcelain", "ece6d6")
GLASS = "glass"
GLOW = ("emissive", "ffd6a0")
LIT = ("emissive", "b88a50")           # lit windows, dim
DARKWIN = ("concrete", "1c2024")
CELLPAINT = ("plaster", "bcc2ae")      # cellhouse paint (pale institutional green)
CELLPAINT2 = ("plaster", "9ea694")
STEEL = ("castIron", "4c5652")         # cell front steel
BARS = ("castIron", "6a7470")
LINEN = ("linen", "8a8a7a")

VIS = {
    "island": [ZA],                    # dock, powerhouse, road, parade ground, terrain, island buildings
    "yard": [ZA, ZB],                  # forecourt, cellhouse shell, lighthouse, guardhouse
    "cellhouse": [ZB, ZC],             # Broadway, cell blocks, dining hall (7c sees it up the stair)
    "shaft": [ZB, ZC],                 # the citadel stair under the hatch
    "vault": [ZC],                     # the 1859 citadel
}


def part(c):
    return K.chunk(c, VIS[c])


def slab(name, x0, y0, x1, y1, z, mat, thick=0.4, nav=True, tier=None, g=None):
    gg = g or K.Geo()
    gg.box((x0, y0, z - thick), (x1, y1, z), mat)
    o = gg.build(name, tier=tier) if g is None else None
    if nav:
        K.nav_box(name, x0, y0, x1, y1, z)
    return o


def light(lid, pos, zones, intensity=5.0, distance=6.0, color="ffcf8a", min_tier="mobile", pool=None):
    """Point light marker; `pool` (outdoor lamps only) paints its ground pool (K.marker_light)."""
    K.marker_light(lid, "point", tuple(pos), color=color, intensity=intensity, distance=distance, zone_ids=zones, min_tier=min_tier,
                   pool=pool)


def rect_minus(rect, holes):
    """Axis-aligned rect minus holes -> non-overlapping rects."""
    x0, y0, x1, y1 = rect
    xs = sorted({x0, x1, *[min(max(h[0], x0), x1) for h in holes], *[min(max(h[2], x0), x1) for h in holes]})
    ys = sorted({y0, y1, *[min(max(h[1], y0), y1) for h in holes], *[min(max(h[3], y0), y1) for h in holes]})
    cells = {}
    for i in range(len(xs) - 1):
        for j in range(len(ys) - 1):
            cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
            cells[(i, j)] = not any(h[0] < cx < h[2] and h[1] < cy < h[3] for h in holes)
    out, used = [], set()
    for j in range(len(ys) - 1):
        i = 0
        while i < len(xs) - 1:
            if cells[(i, j)] and (i, j) not in used:
                i1 = i
                while i1 + 1 < len(xs) - 1 and cells[(i1 + 1, j)] and (i1 + 1, j) not in used:
                    i1 += 1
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


def rail(name, pts, z, height=1.05, post_every=1.8, collide=True):
    """Pipe guard rail (posts + two rails) along a polyline at height z."""
    return W.pipe_rail(name, pts, z, height=height, mat=RAIL, post_every=post_every, collide=collide)


def tierlist(objs, level="laptop"):
    for o in (objs if isinstance(objs, (list, tuple)) else [objs]):
        if o is not None and o.get("sotgg_tier") is None:
            K.tier(o, level)
    return objs


K.reset_scene()

# ==================================================================================== layout
DOCK = (-20.0, -10.8, 30.0, -0.86)          # concrete wharf (top 0); the powerhouse front wall stands on its north edge
DOCK_W_EXT = (-20.0, -0.86, -11.05, 0.2)    # west of the powerhouse, up to the guard-walk steps
SLIP = (5.9, -10.8, 9.6, -8.3)              # the boat slip where the black RIBs are tied off
PIER = (-12.0, -22.0, -8.0, -10.8)          # timber pier finger
PH = (-10.6, -0.4, 10.6, 9.1)               # powerhouse interior
PH_T = 0.45
PH_H = 9.4
PLATFORM = (-10.6, 2.6, -5.6, 7.0)          # raised walk inside the west door (z 0.36)
WDOOR = (3.9, 5.7)                          # west door y range
FDOOR = (-2.1, 2.1)                         # front (south) roll door x range, head 4.6
L0 = (-21.0, 1.0, -11.05, 9.0)
L1 = (-34.0, 12.84, -14.0, 18.4)
L2 = (-36.0, 22.24, -12.0, 27.8)
L3 = (-42.0, 31.64, -12.0, 36.6)
FORE = (-60.0, 40.44, -12.0, 51.0)
PARADE = (-60.0, 51.0, -42.2, 88.0)
CH = (XC - 9.6, YC - 14.4, XC + 9.6, YC + 14.4)     # cellhouse interior (Broadway part)
CH_T = 0.6
DINING = (XC - 9.6, YC + 15.0, XC + 9.6, YC + 24.0)
BARRACKS = (16.0, -0.86, 30.0, 10.0)
RUIN = (-10.0, 41.0, 1.0, 50.0)
TOWER = (-6.0, 25.0)
LIGHTHOUSE = (-52.0, 46.0)

# ==================================================================================== ISLAND chunk: dock and pier
with part("island"):
    g = K.Geo()
    for i, (x0, y0, x1, y1) in enumerate(rect_minus(DOCK, [SLIP])):
        slab(f"dock_{i:02d}", x0, y0, x1, y1, Z_DOCK, CONC, thick=0.6, g=g)
    slab("dock_west", *DOCK_W_EXT, Z_DOCK, CONC, thick=0.6, g=g)
    g.build("dock")
    T = K.Tiered("dock_dressing")
    gm, gl = T["mobile"], T["laptop"]
    # wharf face: timber fender piles and a waling along the south edge, the slip and the pier root
    for x in [DOCK[0] + 0.6 + 1.8 * k for k in range(int((DOCK[2] - DOCK[0]) / 1.8))]:
        if SLIP[0] - 0.3 < x < SLIP[2] + 0.3 or PIER[0] - 0.3 < x < PIER[2] + 0.3:
            continue
        W.piling(gm, x, DOCK[1] - 0.2, Z_DOCK + 0.25, Z_SEA - 1.6, r=0.16, mat=WOOD)
    gm.box((DOCK[0], DOCK[1] - 0.42, -0.55), (DOCK[2], DOCK[1] - 0.012, -0.25), WOOD)
    for x in (SLIP[0], SLIP[2]):
        for y in (SLIP[1] + 0.5, SLIP[3] - 0.4):
            W.piling(gm, x + (0.2 if x == SLIP[0] else -0.2), y, Z_DOCK + 0.25, Z_SEA - 1.6, r=0.15, mat=WOOD)
    # the slip's concrete walls go down into the water
    gm.box((SLIP[0] - 0.012, SLIP[1], Z_SEA - 1.8), (SLIP[0] + 0.0, SLIP[3], -0.6), CONC_D)
    gm.box((SLIP[2], SLIP[1], Z_SEA - 1.8), (SLIP[2] + 0.012, SLIP[3], -0.6), CONC_D)
    gm.box((SLIP[0], SLIP[3] - 0.012, Z_SEA - 1.8), (SLIP[2], SLIP[3], -0.6), CONC_D)
    # bollards, cleats and a ladder down to the water
    for x in (-17.0, -6.0, 0.5, 11.0, 14.5, 20.0, 27.0):
        W.bollard(gm, gl, x, DOCK[1] + 0.45, Z_DOCK, mat=IRON, mooring=True)
    for x in (3.0, 6.4):
        W.cleat(gm, x, DOCK[1] + 0.3, Z_DOCK, 0.0, mat=IRON)
    for k in range(7):
        gl.box((-1.8, DOCK[1] - 0.16, -1.6 + k * 0.3), (-1.2, DOCK[1] - 0.12, -1.57 + k * 0.3), IRON)
    for sx in (-1.82, -1.18):
        gm.box((sx - 0.02, DOCK[1] - 0.18, -1.9), (sx + 0.02, DOCK[1] - 0.1, 0.9), IRON)
    # mooring rope coils, a fuel drum pair, a tool crate (the dropped fuse lies on it, a React prop)
    for k, (x, y) in enumerate(((-15.0, -9.6), (12.4, -9.8), (22.0, -9.4))):
        gm.add(A.ring(0.32, 0.07, 10, 4), ("linen", "8a7a5a"), A.tr(x, y, Z_DOCK + 0.07))
    for k, (x, y) in enumerate(((-18.6, -2.2), (-17.9, -2.4), (24.0, -5.0))):
        A.cyl(gm, (x, y, Z_DOCK - 0.02), 0.3, 0.9, RUST, seg=10)
    fx, fy, _ = L(ZA, -2.2, 0, -9.4)
    gm.box((fx - 0.45, fy - 0.3, Z_DOCK - 0.02), (fx + 0.45, fy + 0.3, Z_DOCK + 0.26), WOOD)
    gl.box((fx - 0.47, fy - 0.32, Z_DOCK + 0.08), (fx + 0.47, fy + 0.32, Z_DOCK + 0.14), WOOD)
    K.col_box("fuse_crate", fx - 0.45, fy - 0.3, Z_DOCK, fx + 0.45, fy + 0.3, Z_DOCK + 0.3)
    T.finish(collide=False)
    # timber cap on the dock edge: the dropped 400 A fuse (a React prop) lies on its flat top at z 0.04
    g = K.Geo()
    g.box((0.4, DOCK[1], Z_DOCK), (3.4, DOCK[1] + 0.6, Z_DOCK + 0.04), WOOD)
    g.build("dock_timber_cap")
    # rails round the slip head (the culprit RIBs lie in it) and the open dock edge east of the barracks
    rail("slip_rail", [(SLIP[0], SLIP[1] + 0.6), (SLIP[0], SLIP[3]), (SLIP[2], SLIP[3]), (SLIP[2], SLIP[1] + 0.6)], Z_DOCK)
    # timber pier finger on piles
    W.pier_deck("pier", PIER[0], PIER[1], PIER[2], PIER[3], Z_DOCK, Z_SEA, planks=PLANK, beams=WOOD, edges=("s", "w", "e"))
    rail("pier_rail_w", [(PIER[0] + 0.1, PIER[3]), (PIER[0] + 0.1, PIER[1] + 0.1)], Z_DOCK, post_every=2.4)
    rail("pier_rail_e", [(PIER[2] - 0.1, PIER[1] + 0.1), (PIER[2] - 0.1, PIER[3])], Z_DOCK, post_every=2.4)
    rail("pier_rail_s", [(PIER[0] + 0.1, PIER[1] + 0.1), (PIER[2] - 0.1, PIER[1] + 0.1)], Z_DOCK, post_every=2.4)
    # the allied harbor launch alongside the dock (radar helm by the dock edge) and the two black RIBs in the slip
    TL = K.Tiered("launch")
    A.launch(TL, (4.6, -12.35, Z_SEA + 0.6), "e")
    TL.finish(collide=False)
    K.col_box("launch_hull", -0.2, -13.9, Z_SEA - 0.5, 9.4, -10.86, 2.2)
    TR = K.Tiered("ribs")
    for k, x in enumerate((6.85, 8.65)):
        A.rib(TR["mobile"], TR["laptop"], (x, -10.4 + 0.3 * k, Z_SEA + 0.05), math.pi / 2 + 0.04 * (k * 2 - 1), length=4.6, beam=1.6)
    # two federal dry-bags forward of the console on the second RIB (deck at Z_SEA + 0.2), clear of both RIBs' tubes
    for bag_x in (7.55, 7.95):
        A.dry_bag(TR["mobile"], (bag_x, -10.35, Z_SEA + 0.2), LINEN, ("leather", "2a2420"))
    TR.finish(collide=False)
    # dock lamps
    TLP = K.Tiered("dock_lamps")
    lamps = [FP.lamp_post(TLP, (x, -2.6, Z_DOCK), height=4.2, iron="castIron", name=f"dock_lamp_{k}", glass=LAMP) for k, x in
             enumerate((-14.0, 12.8, 24.0))]
    TLP.finish(collide=False)
    for k, p in enumerate(lamps):
        light(f"dock_lamp_{k}", p, [ZA], 6.0, 6.0, pool=True)
    light("dock_launch_glow", (4.6, -11.2, 2.4), [ZA], 3.0, 6.0, color="9ad8c0")
    # High/Ultra hero dock floodlight raking the powerhouse facade & dock apron (bake=False keeps Mobile/Laptop identical)
    K.marker_light("dock_security_spot", "spot", (-8.5, -9.5, 8.2), color="c8dcff", intensity=240.0, distance=28.0,
                   zone_ids=[ZA], target=(0.5, -1.2, 1.6), angle_rad=0.72, cast_shadow=True, min_tier="ultra", bake=False)

# ==================================================================================== ISLAND chunk: the powerhouse
with part("island"):
    x0, y0, x1, y1 = PH
    t = PH_T
    g = K.Geo()
    # floor
    slab("ph_floor", x0, y0, x1, y1, Z_DOCK, FLOOR, thick=0.5, g=g)
    slab("ph_front_sill", FDOOR[0], y0 - t, FDOOR[1], y0, Z_DOCK, FLOOR, thick=0.5, g=g)
    g.build("ph_floor")
    # walls (brick, concrete plinth band): front with the roll door and four tall windows, side windows
    WIN_Z = (2.2, 6.9)
    front_ops = [FP.Op(FDOOR[0], FDOOR[1], 0.0, 4.6, kind="rect", passable=True)]
    front_wins = [(-9.0, -7.0), (-5.6, -3.6), (3.6, 5.6), (7.0, 9.0)]
    for a0, a1 in front_wins:
        front_ops.append(FP.Op(a0, a1, WIN_Z[0], WIN_Z[1], kind="seg", rise=0.35, passable=False))
    side_wins = [(0.6, 2.4), (7.2, 8.6)]
    west_ops = [FP.Op(WDOOR[0], WDOOR[1], Z_WALK, Z_WALK + 2.5, kind="rect", passable=True)] + \
               [FP.Op(a0, a1, WIN_Z[0], WIN_Z[1], kind="seg", rise=0.3, passable=False) for a0, a1 in side_wins]
    east_ops = [FP.Op(a0, a1, WIN_Z[0], WIN_Z[1], kind="seg", rise=0.3, passable=False) for a0, a1 in side_wins + [(3.8, 5.6)]]
    bands = [(0.9, CONC_D)]
    gb = K.Geo()
    FP.wall(gb, "x", x0 - t, x1 + t, y0 - t, y0, -0.6, PH_H, BRICK, ops=front_ops, bands=bands, col="ph_wall_s", emit_nav=False, thr_mat=None)
    FP.wall(gb, "x", x0 - t, x1 + t, y1, y1 + t, -0.6, PH_H, BRICK, ops=[], bands=bands, col="ph_wall_n", emit_nav=False)
    FP.wall(gb, "y", y0, y1, x0 - t, x0, -0.6, PH_H, BRICK, ops=west_ops, bands=bands, col="ph_wall_w", emit_nav=False, thr_mat=None)
    FP.wall(gb, "y", y0, y1, x1, x1 + t, -0.6, PH_H, BRICK, ops=east_ops, bands=bands, col="ph_wall_e", emit_nav=False)
    # pilasters on the outer faces, a corbelled cornice and the window heads' brick rings
    for xx in (x0 - t, -6.3, -2.9, 2.9, 6.3, x1 + t):
        gb.box((xx - 0.35, y0 - t - 0.2, -0.3), (xx + 0.35, y0 - t, PH_H + 0.2), BRICK)
    FP.face_band(gb, "x", y0 - t - 0.2, -1, x0 - t - 0.4, x1 + t + 0.4, PH_H - 0.1, PH_H + 0.35, CONC_D)
    FP.arch_rings(gb, "x", y0 - t, -1, front_ops, CONC_D, width=0.22, keystone=False, imposts=False)
    gb.build("ph_walls")
    K.col_box("ph_door_jamb_l", FDOOR[0] - 0.1, y0 - t, 4.6, FDOOR[1] + 0.1, y0, PH_H)
    T = K.Tiered("ph_windows")
    for a0, a1 in front_wins:
        A.steel_window(T, "x", y0 - t, -1, a0, a1, WIN_Z[0], WIN_Z[1] - 0.35, t, IRON, GLASS, cols=4, rows=6, sill=CONC_D)
    for a0, a1 in side_wins:
        A.steel_window(T, "y", x0 - t, -1, a0, a1, WIN_Z[0], WIN_Z[1] - 0.3, t, IRON, GLASS, cols=3, rows=6, sill=CONC_D)
    for a0, a1 in side_wins + [(3.8, 5.6)]:
        A.steel_window(T, "y", x1 + t, 1, a0, a1, WIN_Z[0], WIN_Z[1] - 0.3, t, IRON, GLASS, cols=3, rows=6, sill=CONC_D)
    # the roll-up door, half raised: slatted curtain, guides, a hood over the opening
    gm, gl = T["mobile"], T["laptop"]
    for k in range(10):
        zz = 2.6 + k * 0.2
        gm.box((FDOOR[0] - 0.05, y0 - 0.2, zz), (FDOOR[1] + 0.05, y0 - 0.1, zz + 0.18), SLAT)
    for sx in (FDOOR[0] - 0.12, FDOOR[1] + 0.02):
        gm.box((sx, y0 - 0.24, 0.0), (sx + 0.1, y0 - 0.06, 4.6), IRON)
    A.cyl(gm, (0.0, y0 - 0.35, 4.85), 0.3, FDOOR[1] - FDOOR[0] + 0.5, IRON, seg=10, axis="x")
    # the west door: a steel leaf thrown open against the inside wall
    gm.box((x0 + 0.02, WDOOR[1] + 0.02, Z_WALK), (x0 + 0.08, WDOOR[1] + 1.0, Z_WALK + 2.45), GREEN)
    T.finish(collide=False)
    # roof: steel trusses, purlins, a clerestory monitor and the roof deck
    g = K.Geo()
    gl = K.Geo()
    ridge = PH_H + 2.4
    for xx in [x0 + 1.0 + 3.0 * k for k in range(8)]:
        for (ya, za), (yb, zb) in (((y0, PH_H - 0.2), ((y0 + y1) / 2, ridge - 0.25)), (((y0 + y1) / 2, ridge - 0.25), (y1, PH_H - 0.2)),
                                   ((y0 + 0.3, PH_H - 1.2), (y1 - 0.3, PH_H - 1.2))):
            A.tube(g, (xx, ya, za), (xx, yb, zb), 0.08, IRON, 4)
        for k in range(1, 6):
            yy = y0 + (y1 - y0) * k / 6
            zt = PH_H - 0.2 + (ridge - 0.25 - PH_H + 0.2) * (1 - abs(yy - (y0 + y1) / 2) / ((y1 - y0) / 2))
            A.tube(gl, (xx, yy, PH_H - 1.2), (xx, yy, zt), 0.04, IRON, 4)
    g.prism([(y0 - t - 0.5, PH_H - 0.05), ((y0 + y1) / 2, ridge + 0.05), ((y0 + y1) / 2, ridge + 0.25), (y0 - t - 0.5, PH_H + 0.15)],
            (x0 - t - 0.4, 0, 0), (0, 1, 0), (0, 0, 1), (x1 - x0 + 2 * t + 0.8, 0, 0), CONC_D)
    g.prism([((y0 + y1) / 2, ridge + 0.05), (y1 + t + 0.5, PH_H - 0.05), (y1 + t + 0.5, PH_H + 0.15), ((y0 + y1) / 2, ridge + 0.25)],
            (x0 - t - 0.4, 0, 0), (0, 1, 0), (0, 0, 1), (x1 - x0 + 2 * t + 0.8, 0, 0), CONC_D)
    # gable infill above the side walls
    for xx, d in ((x0 - t, 1), (x1, 1)):
        g.prism([(y0 - t, PH_H), ((y0 + y1) / 2, ridge), (y1 + t, PH_H)], (xx, 0, 0), (0, 1, 0), (0, 0, 1), (t, 0, 0), BRICK)
    # crane runway along both long walls, a bridge girder and hook block
    for yy in (y0 + 0.3, y1 - 0.3):
        g.box((x0, yy - 0.15, 7.0), (x1, yy + 0.15, 7.45), IRON)
    g.box((-2.6, y0 + 0.3, 7.45), (-1.8, y1 - 0.3, 7.95), ("paintedTimber", "a08a3a"))
    g.box((-2.5, 3.6, 7.0), (-1.9, 4.4, 7.45), IRON)
    A.tube(g, (-2.2, 4.0, 7.0), (-2.2, 4.0, 4.4), 0.015, IRON, 4)
    g.lathe([(0.0, 0.0), (0.12, 0.05), (0.12, 0.3), (0.0, 0.35)], (-2.2, 4.0, 4.05), IRON, segments=6)
    g.build("ph_roof")
    gl.build("ph_roof_laptop", tier="laptop")
    K.col_box("ph_roof", x0 - t, y0 - t, PH_H, x1 + t, y1 + t, ridge + 0.3)
    # inside: the raised walk to the west door with steps and a rail
    g = K.Geo()
    px0, py0, px1, py1 = PLATFORM
    g.box((px0, py0, -0.3), (px1, py1, Z_WALK), CONC_D)
    K.nav_box("ph_platform", px0, py0, px1, py1, Z_WALK)
    FP.flight(g, "ph_platform_steps", px1, 3.6, px1 + 0.8, 6.0, "w", Z_DOCK, Z_WALK, 2, CONC_D, solid_to=-0.3)
    slab("ph_west_door_sill", x0 - t, WDOOR[0], x0, WDOOR[1], Z_WALK, CONC_D, thick=0.66, g=g)
    g.build("ph_platform")
    K.col_box("ph_platform_s", px0, py0 - 0.01, 0.0, px1, py0, 0.36)
    rail("ph_platform_rail_s", [(px0 + 0.1, py0 + 0.08), (px1 - 0.08, py0 + 0.08), (px1 - 0.08, 3.45)], Z_WALK)
    rail("ph_platform_rail_n", [(px1 - 0.08, 6.1), (px1 - 0.08, py1 - 0.08), (px0 + 0.1, py1 - 0.08)], Z_WALK)
    # machinery: two turbine-generator sets, the boiler, the switchboard, the citadel feeder conduit
    T = K.Tiered("ph_machines")
    A.generator_set(T, (-7.6, 1.15, Z_DOCK), "n", housing=GREEN, iron=IRON, length=4.0, name="genset_w")
    A.generator_set(T, (7.0, 7.75, Z_DOCK), "s", housing=GREEN, iron=IRON, length=4.0, name="genset_e")
    A.boiler(T, 5.6, 10.3, 1.5, 4.7, Z_DOCK, shell=("castIron", "4a4440"), brick=BRICK, iron=IRON, brass=BRASS, front="w", name="boiler")
    # panel 5 (legacy x -1.49..-2.40) gives up two knife switches to the empty 400 A fuse holder below
    A.switchboard(T, -3.4, 3.4, 5.25, Z_DOCK, depth=1.05, height=2.75, frame=("castIron", "2a2c2e"), name="switchboard",
                  skip_switches={(5, 1), (5, 2)})
    # porcelain base on the slate and two copper spring clips (jaws above and below each ferrule, strap on the slate)
    g = K.Geo()
    g.box((2.05, 5.20, 1.22), (2.35, 5.25, 1.48), PORC)
    for cx_ in (2.02, 2.38):
        for z0_ in (1.27, 1.415):
            g.box((cx_ - 0.025, 5.13, z0_), (cx_ + 0.025, 5.25, z0_ + 0.015), COPPER)
        g.box((cx_ - 0.025, 5.235, 1.285), (cx_ + 0.025, 5.25, 1.415), COPPER)
    g.build("PowerhouseFuseClips")
    A.synchroscope(T["mobile"], (0.0, 5.1, Z_DOCK + 3.15))
    T["mobile"].box((-0.12, 5.15, Z_DOCK + 2.75), (0.12, 5.6, Z_DOCK + 2.85), IRON)
    # feeder conduit: a riveted iron duct rising out of the floor and turning into the back wall
    cx_, cy_ = -4.2, 6.2
    A.cyl(T["mobile"], (cx_, cy_, Z_DOCK - 0.05), 0.42, 3.4, IRON, seg=12)
    A.pipe_run(T["mobile"], [(cx_, cy_, 3.3), (cx_, cy_, 3.9), (cx_, y1 + 0.05, 3.9)], 0.42, IRON, seg=12)
    for zz in (0.3, 1.9, 3.0):
        T["mobile"].add(A.ring(0.45, 0.04, 12, 4), IRON, A.tr(cx_, cy_, Z_DOCK + zz))
    # plain brass plate (a painted decal carries its stamp) on a short iron standoff to the duct
    T["mobile"].box((cx_ - 0.3, cy_ - 0.5, Z_DOCK + 1.19), (cx_ + 0.3, cy_ - 0.47, Z_DOCK + 1.61), BRASS)
    T["mobile"].box((cx_ - 0.1, cy_ - 0.47, Z_DOCK + 1.32), (cx_ + 0.1, cy_ - 0.4, Z_DOCK + 1.48), IRON)
    K.col_box("feeder_conduit", cx_ - 0.45, cy_ - 0.5, Z_DOCK, cx_ + 0.45, cy_ + 0.45, 4.3)
    # steam mains from the boiler over to the turbines, a manifold header along the back wall with valves
    gm, gl = T["mobile"], T["laptop"]
    A.pipe_run(gm, [(7.95, 3.1, 4.6), (7.95, 3.1, 6.3), (-6.35, 3.1, 6.3), (-6.35, 1.15, 6.3), (-6.35, 1.15, 2.6)], 0.13, IRON, flanges=gl)
    A.pipe_run(gm, [(7.95, 3.1, 6.3), (7.95, 6.6, 6.3), (5.75, 6.6, 6.3), (5.75, 7.75, 6.3), (5.75, 7.75, 2.6)], 0.13, IRON, flanges=gl)
    A.pipe_run(gm, [(x1 - 0.25, 0.4, 2.6), (x1 - 0.25, 8.8, 2.6)], 0.09, COPPER)
    for yy in (2.0, 5.2, 8.0):
        gm.add(A.ring(0.2, 0.03, 10, 4), BRASS, A.tr(x1 - 0.4, yy, 2.6) @ A.ry(math.pi / 2))
        A.cyl(gm, (x1 - 0.32, yy, 2.6), 0.04, 0.16, BRASS, seg=6, axis="x")
    # gauges board by the boiler front
    gm.box((5.0, 0.0, 1.2), (5.1, 1.2, 2.6), ("paintedTimber", "3a4440"))
    for k in range(4):
        gm.add(K._p_lathe([(0.0, 0.0), (0.14, 0.0), (0.14, 0.04), (0.0, 0.05)], segments=10), PORC,
               A.tr(4.99, 0.3 + (k % 2) * 0.6, 1.6 + (k // 2) * 0.6) @ A.ry(-math.pi / 2))
    K.col_box("gauge_board", 5.0, 0.0, 0.0, 5.1, 1.2, 2.6)
    # workbench, spares shelving, a parts cage, drums and a fire hose cabinet
    A.workbench(T, (-8.4, y1, Z_DOCK), "s", wood=WOOD, iron=IRON)
    A.parts_shelf(T, (-3.4, y1, Z_DOCK), "s", width=1.8, steel=GREEN, seed=7)
    A.parts_shelf(T, (3.4, y1, Z_DOCK), "s", width=1.8, steel=GREEN, seed=9)
    for k, (x, y) in enumerate(((9.6, 0.4), (9.0, 0.4), (9.9, 5.6))):
        A.cyl(gm, (x, y, Z_DOCK - 0.02), 0.3, 0.9, RUST, seg=10)
        T.cols.append(((x - 0.3, y - 0.3, 0.0), (x + 0.3, y + 0.3, 0.9)))
    gm.box((-0.6, y1 - 0.25, 0.9), (0.6, y1 - 0.012, 2.0), ("paintedTimber", "7a2a22"))
    T.finish(collide=True)
    # lamps: caged pendants from the trusses
    TLP = K.Tiered("ph_lamps")
    ph_lamps = []
    for k, (x, y) in enumerate(((-6.5, 4.8), (0.0, 3.0), (6.5, 5.5), (-6.5, 8.0), (2.5, 0.6))):
        A.cyl(TLP["mobile"], (x, y, 6.2), 0.012, PH_H - 1.2 - 6.2, IRON, seg=4)
        ph_lamps.append((x, y, 6.0))
        TLP["mobile"].lathe([(0.0, 0.0), (0.06, 0.0), (0.32, -0.18), (0.33, -0.2), (0.0, -0.2)], (x, y, 6.2), GREEN, segments=10)
        TLP["mobile"].lathe([(0.0, -0.18), (0.1, -0.2), (0.1, -0.32), (0.0, -0.36)], (x, y, 6.2), GLOW, segments=8)
    TLP.finish(collide=False)
    for k, p in enumerate(ph_lamps):
        light(f"ph_lamp_{k}", (p[0], p[1], p[2] - 0.3), [ZA], 6.5, 6.0, color="ffd8a0")
    light("ph_switchboard_glow", (0.0, 4.0, 2.4), [ZA], 3.0, 5.0, color="ffc070")
    # High/Ultra hero overhead crane/switchgear spot below the central enamel pendant (bake=False keeps Mobile/Laptop identical)
    K.marker_light("ph_crane_spot", "spot", (0.2, 2.2, 4.22), color="ffe2b0", intensity=48.0, distance=15.0,
                   zone_ids=[ZA], target=(0.0, 5.2, 0.8), angle_rad=0.85, cast_shadow=True, min_tier="ultra", bake=False)
    # B4-5: three white enamel shade pendants low over the generator floor (Laptop and Ultra; the Mobile hall already
    # sits on its 62k zone budget and keeps the five caged pendants), each a runtime light the bake also lights from
    TLE = K.Tiered("ph_enamel")
    gle = TLE["laptop"]
    for k, (x, y) in enumerate(((-7.6, 2.8), (0.2, 2.2), (7.0, 5.9))):
        zc = 4.7
        A.tube(gle, (x, y, zc), (x, y, PH_H - 1.2), 0.012, IRON, 4)
        gle.lathe([(0.0, 0.0), (0.07, 0.0), (0.4, -0.24), (0.42, -0.28), (0.0, -0.28)], (x, y, zc), PORC, segments=10)
        gle.lathe([(0.0, -0.24), (0.1, -0.26), (0.1, -0.36), (0.0, -0.4)], (x, y, zc), GLOW, segments=8)
        light(f"ph_enamel_{k}", (x, y, zc - 0.5), [ZA], 5.5, 7.0, color="ffe2b0", min_tier="laptop")
    TLE.finish(collide=False)
    # B4-7: the hall walls are cream plaster over a painted dado band 1.5 m high with a cap line (Laptop and Ultra)
    gdd = K.Geo()
    dh_, tt, zl = 1.5, 0.04, 0.02
    zc = Z_DOCK + dh_

    def dado_n(xa, xb, ya):                       # north wall, face at y1 (ya = the face)
        gdd.box((xa, ya - tt - 0.006, Z_DOCK + zl), (xb, ya - 0.006, zc), DADO)
        gdd.box((xa + 0.02, ya - tt - 0.036, zc - 0.075), (xb - 0.02, ya - 0.012, zc + 0.045), DADO_CAP)

    def dado_s(xa, xb, ya):                       # south wall, face at y0
        gdd.box((xa, ya + 0.006, Z_DOCK + zl), (xb, ya + 0.006 + tt, zc), DADO)
        gdd.box((xa + 0.02, ya + 0.012, zc - 0.075), (xb - 0.02, ya + 0.036 + tt, zc + 0.045), DADO_CAP)

    def dado_w(ya, yb, xa, zlo):                  # west wall, face at x0
        gdd.box((xa + 0.006, ya, zlo + zl), (xa + 0.006 + tt, yb, zc), DADO)
        gdd.box((xa + 0.012, ya + 0.02, zc - 0.075), (xa + 0.036 + tt, yb - 0.02, zc + 0.045), DADO_CAP)

    def dado_e(ya, yb, xa):                       # east wall, face at x1
        gdd.box((xa - tt - 0.006, ya, Z_DOCK + zl), (xa - 0.006, yb, zc), DADO)
        gdd.box((xa - tt - 0.036, ya + 0.02, zc - 0.075), (xa - 0.012, yb - 0.02, zc + 0.045), DADO_CAP)

    # the north wall is left bare behind the workbench, the two parts shelves and the hose cabinet
    cuts = [(x0 + 0.05, -9.7), (-7.1, -4.5), (-2.3, -0.8), (0.8, 2.3), (4.5, x1 - 0.05)]
    for (xa, xb) in cuts:
        dado_n(xa, xb, y1)
    for (xa, xb) in ((x0 + 0.05, FDOOR[0] - 0.2), (FDOOR[1] + 0.2, x1 - 0.05)):
        dado_s(xa, xb, y0)
    dado_w(y0 + 0.05, WDOOR[0] - 0.2, x0, Z_DOCK)
    dado_w(WDOOR[1] + 1.25, y1 - 0.05, x0, Z_DOCK)      # past the west door leaf thrown open against the wall
    dado_e(y0 + 0.05, y1 - 0.05, x1)
    gdd.build("ph_dado", tier="laptop")
    # smokestack at the north-east corner outside
    g = K.Geo()
    g.lathe([(0.0, 0.0), (1.7, 0.0), (1.7, 1.2), (1.45, 1.4), (1.15, 21.0), (1.3, 21.4), (1.3, 22.0), (0.0, 22.0)], (12.9, 7.6, -1.5),
            BRICK, segments=12)
    g.lathe([(1.0, 0.0), (1.3, 0.0), (1.3, 0.25), (1.0, 0.25)], (12.9, 7.6, 18.0), IRON, segments=12)
    g.build("smokestack")

# ==================================================================================== ISLAND chunk: the island road
FLIGHTS = [
    # name, x0, y0, x1, y1, direction, z_base, z_top, treads
    ("f0", -20.0, 0.2, -12.0, 1.0, "n", Z_DOCK, Z_WALK, 2),
    ("f1", -21.0, 9.0, -18.0, 12.84, "n", Z_WALK, Z_L1, 9),
    ("f2", -34.0, 18.4, -31.0, 22.24, "n", Z_L1, Z_L2, 9),
    ("f3", -16.0, 27.8, -13.0, 31.64, "n", Z_L2, Z_L3, 9),
    ("f4", -40.0, 36.6, -37.0, 40.44, "n", Z_L3, Z_TOP, 9),
]
TERRACES = [("l0", L0, Z_WALK), ("l1", L1, Z_L1), ("l2", L2, Z_L2), ("l3", L3, Z_L3)]


def terrace_block(g, name, rect, z, top_mat, wall_mat, depth=7.0, edge=0.25):
    """A road terrace built out of the hillside: a concrete block from z down `depth` (its faces are the
    retaining walls) under a road surface inset by `edge` inside a kerb band of the wall material."""
    x0, y0, x1, y1 = rect
    g.box((x0, y0, z - depth), (x1, y1, z - 0.1), wall_mat)
    g.box((x0 + edge, y0 + edge, z - 0.1), (x1 - edge, y1 - edge, z), top_mat)
    g.box((x0, y0, z - 0.1), (x0 + edge, y1, z), wall_mat)
    g.box((x1 - edge, y0, z - 0.1), (x1, y1, z), wall_mat)
    g.box((x0 + edge, y0, z - 0.1), (x1 - edge, y0 + edge, z), wall_mat)
    g.box((x0 + edge, y1 - edge, z - 0.1), (x1 - edge, y1, z), wall_mat)
    K.nav_box(name, x0, y0, x1, y1, z)


def _face_frame(rect, f):
    """Frame on a terrace block face: local x along the face, local y outward, local z up (Blender)."""
    x0, y0, x1, y1 = rect
    if f == "s":
        return K._axes_frame((x0, y0, 0.0), Vector((1, 0, 0)), Vector((0, -1, 0))), x1 - x0
    if f == "n":
        return K._axes_frame((x1, y1, 0.0), Vector((-1, 0, 0)), Vector((0, 1, 0))), x1 - x0
    if f == "w":
        return K._axes_frame((x0, y1, 0.0), Vector((0, -1, 0)), Vector((-1, 0, 0))), y1 - y0
    return K._axes_frame((x1, y0, 0.0), Vector((0, 1, 0)), Vector((1, 0, 0))), y1 - y0


def pilasters(g, rect, z, faces, mat, every=3.2, depth=6.0, skip=()):
    """Battered buttresses on a terrace block's faces ('s', 'n', 'w', 'e'): 0.15 m proud under a weathered
    cap at the top, spreading to 0.5 m proud at the foot (Phase 4c; they were plain 0.15 m pilasters).
    `skip` = (lo, hi) ranges along the face (world x for s/n faces, world y for w/e) where a flight climbs
    the wall, left clear. Same material as the wall: no new draw call."""
    x0, y0, x1, y1 = rect
    for f in faces:
        M, L_ = _face_frame(rect, f)
        n = max(1, int(L_ / every))
        for k in range(n + 1):
            a = 0.3 + (L_ - 0.6) * k / n
            w = M @ Vector((a, 0.0, 0.0))
            coord = w.x if f in "sn" else w.y
            if any(lo - 0.45 < coord < hi + 0.45 for lo, hi in skip):
                continue
            # profile in (outward, z): foot 0.5 proud, 0.15 proud below a sloped cap
            prof = [(-0.02, z - depth), (0.5, z - depth), (0.15, z - 1.0), (0.15, z - 0.55), (0.02, z - 0.35), (-0.02, z - 0.35)]
            g.prism(prof, (a - 0.25, 0.0, 0.0), (0, 1, 0), (0, 0, 1), (0.5, 0, 0), mat, M)


def wall_dressing(gl, rect, z, faces, depth, skip=(), stain=None, weep=None):
    """Laptop dressing for a terrace block's retaining faces: a row of weep holes (dark recesses with a
    lip) 1.2 m under the road, each with a drain stain running down the face, and formwork lift joints
    (slim same-material bands) every 1.2 m. Stains and lips stand >= 12 mm proud of the face."""
    for f in faces:
        M, L_ = _face_frame(rect, f)
        # lift joints: 15 mm proud bands of the wall material itself (no coplanar pair: same material)
        zz = z - 1.4
        while zz > z - depth + 0.6:
            gl.box((0.05, 0.0, zz), (L_ - 0.05, 0.015, zz + 0.05), CONC_D, M)
            zz -= 1.2
        n = max(1, int(L_ / 2.4))
        for k in range(n):
            a = (k + 0.5) * L_ / n
            w = M @ Vector((a, 0.0, 0.0))
            coord = w.x if f in "sn" else w.y
            if any(lo - 0.6 < coord < hi + 0.6 for lo, hi in skip):
                continue
            zh = z - 1.25
            gl.box((a - 0.07, 0.016, zh - 0.07), (a + 0.07, 0.04, zh + 0.07), weep or DARKWIN, M)     # pipe mouth
            gl.box((a - 0.1, 0.012, zh - 0.1), (a + 0.1, 0.03, zh - 0.07), CONC, M)                 # lip under it
            ln = 1.2 + 1.6 * ((k * 37 + int(abs(coord) * 10)) % 7) / 7.0
            gl.box((a - 0.05 - 0.02 * (k % 2), 0.026, zh - 0.1 - ln), (a + 0.05, 0.03, zh - 0.1), stain or RUST, M)


def parapet_run(g, name, p0, p1, z, height=1.0, gaps=()):
    """Cast parapet (LE.parapet) with its COL_ solids, open over `gaps` (distances along the run)."""
    LE.parapet(g, p0, p1, z, height=height, thick=0.3, body=CONC_D, cap=CONC, gaps=gaps)
    P0, P1 = Vector((*p0, 0)), Vector((*p1, 0))
    u = (P1 - P0).normalized()
    L_ = (P1 - P0).length
    spans, a = [], 0.0
    for g0, g1 in sorted(gaps):
        spans.append((a, g0))
        a = g1
    spans.append((a, L_))
    M = K._axes_frame((P0.x, P0.y, z), u, Vector((-u.y, u.x, 0)))
    for i, (a0, a1) in enumerate(spans):
        if a1 - a0 > 0.05:
            lo, hi = K._aabb(M, a0, -0.2, 0.0, a1, 0.2, height)
            K.col_box(f"{name}_{i}", *lo, *hi)


with part("island"):
    g = K.Geo()
    gl = K.Geo()
    for name, rect, z in TERRACES:
        terrace_block(g, name, rect, z, ASPH if name != "l0" else CONC, CONC_D, depth=z + 3.5)
    SKIP = {"l1": ((-21.0, -18.0),), "l2": ((-34.0, -31.0),), "l3": ((-16.0, -13.0),)}
    pilasters(g, L1, Z_L1, "sw", CONC_D, depth=6.0, skip=SKIP["l1"])
    pilasters(g, L2, Z_L2, "se", CONC_D, depth=8.0, skip=SKIP["l2"])
    pilasters(g, L3, Z_L3, "se", CONC_D, depth=10.0, skip=SKIP["l3"])
    # Phase 4c: weep holes with drain stains and formwork lift joints on the retaining faces (Laptop)
    wall_dressing(gl, L1, Z_L1, "sw", Z_L1 + 3.5, skip=SKIP["l1"])
    wall_dressing(gl, L2, Z_L2, "swe", Z_L2 + 3.5, skip=SKIP["l2"])
    wall_dressing(gl, L3, Z_L3, "swe", Z_L3 + 3.5, skip=SKIP["l3"])
    for name, x0, y0, x1, y1, d, zb, zt, n in FLIGHTS:
        FP.flight(g, name, x0 + 0.015, y0, x1 - 0.015, y1, d, zb, zt, n, CONC, solid_to=zb - 3.0)
        if n > 2:   # cheek walls each side of the flight, rail height above the pitch
            for xa, xb in ((x0 - 0.25, x0), (x1, x1 + 0.25)):
                g.prism([(y0, zb - 3.0), (y1, zb - 3.0), (y1, zt + 0.9), (y0, zb + 0.9)], (xa, 0, 0), (0, 1, 0), (0, 0, 1), (xb - xa, 0, 0), CONC_D)
                K.col_box(f"{name}_cheek_{'w' if xa < x0 else 'e'}", xa, y0, zb + 0.05, xb, y1, zt + 0.9)
    # parapets on the downhill edges (gaps where a flight leaves)
    parapet_run(g, "l0_par_w", (L0[0] + 0.2, L0[1]), (L0[0] + 0.2, L0[3]), Z_WALK)
    parapet_run(g, "l1_par_s", (L1[0] + 0.38, L1[1] + 0.2), (L1[2] - 0.38, L1[1] + 0.2), Z_L1, gaps=((12.4, 15.85),))
    parapet_run(g, "l1_par_w", (L1[0] + 0.2, L1[1]), (L1[0] + 0.2, L1[3]), Z_L1)
    parapet_run(g, "l2_par_s", (L2[0] + 0.38, L2[1] + 0.2), (L2[2] - 0.38, L2[1] + 0.2), Z_L2, gaps=((1.4, 4.85),))
    parapet_run(g, "l2_par_w", (L2[0] + 0.2, L2[1]), (L2[0] + 0.2, L2[3]), Z_L2)
    parapet_run(g, "l2_par_e", (L2[2] - 0.2, L2[1]), (L2[2] - 0.2, L2[3]), Z_L2)
    parapet_run(g, "l3_par_s", (L3[0] + 0.38, L3[1] + 0.2), (L3[2] - 0.38, L3[1] + 0.2), Z_L3, gaps=((25.4, 28.85),))
    parapet_run(g, "l3_par_w", (L3[0] + 0.2, L3[1]), (L3[0] + 0.2, L3[3]), Z_L3)
    parapet_run(g, "l3_par_e", (L3[2] - 0.2, L3[1]), (L3[2] - 0.2, L3[3]), Z_L3)
    parapet_run(g, "l1_par_e", (L1[2] - 0.2, L1[1]), (L1[2] - 0.2, L1[3]), Z_L1)
    # uphill edges where no flight arrives: a low wall against the slope
    parapet_run(g, "l0_par_n", (L0[0] + 3.0, L0[3] - 0.2), (L0[2], L0[3] - 0.2), Z_WALK, height=0.9)
    parapet_run(g, "l1_par_n", (L1[0] + 3.0, L1[3] - 0.2), (L1[2] - 0.38, L1[3] - 0.2), Z_L1, height=0.9)
    parapet_run(g, "l2_par_n", (L2[0] + 0.38, L2[3] - 0.2), (L2[2] - 4.0, L2[3] - 0.2), Z_L2, height=0.9)
    parapet_run(g, "l3_par_n", (L3[0] + 5.0, L3[3] - 0.2), (L3[2] - 0.38, L3[3] - 0.2), Z_L3, height=0.9)
    # (the Phase 4 scupper stains are replaced by wall_dressing's weep holes and drain stains)
    g.build("road")
    gl.build("road_laptop", tier="laptop")
    TLP = K.Tiered("road_lamps")
    road_lamps = [
        (-19.6, 7.6, Z_WALK), (-24.0, 17.6, Z_L1), (-15.0, 17.6, Z_L1), (-30.0, 27.0, Z_L2), (-18.0, 27.0, Z_L2),
        (-36.0, 35.8, Z_L3), (-22.0, 35.8, Z_L3),
    ]
    for k, p in enumerate(road_lamps):
        c = FP.lamp_post(TLP, p, height=3.8, name=f"road_lamp_{k}", glass=LAMP)
        light(f"road_lamp_{k}", c, [ZA], 6.0, 6.0, pool=True)
    TLP.finish(collide=False)
    TB = K.Tiered("road_benches")
    for k, (x, y, z, f) in enumerate(((-28.0, 13.5, Z_L1, "n"), (-24.0, 22.9, Z_L2, "n"), (-28.0, 32.3, Z_L3, "n"))):
        FP.bench(TB, (x, y, z), f)
        TB.cols.append(((x - 1.0, y - 0.35, z), (x + 1.0, y + 0.4, z + 0.9)))
    TB.finish(collide=True)

# ==================================================================================== ISLAND chunk: island buildings
with part("island"):
    T = K.Tiered("barracks")
    A.barracks(T, *BARRACKS, Z_DOCK, storeys=3, lit=LIT_ROOM)
    T.finish(collide=False)
    K.col_box("barracks", BARRACKS[0], BARRACKS[1], Z_DOCK, BARRACKS[2], BARRACKS[3], 12.0)
    T = K.Tiered("water_tower")
    A.water_tower(T, TOWER, Z_L2 - 0.2, tank_z=13.0)
    T.finish(collide=False)
    T = K.Tiered("ruin")
    A.ruin_house(T, *RUIN, Z_TOP, height=7.5)
    T.finish(collide=False)
    T = K.Tiered("lighthouse")
    LENS = A.lighthouse(T, LIGHTHOUSE, Z_TOP, height=17.0, body=WHITE, lit_window=LIT_ROOM)
    T.finish(collide=False)
    K.col_box("lighthouse", LIGHTHOUSE[0] - 3.0, LIGHTHOUSE[1] - 2.6, Z_TOP, LIGHTHOUSE[0] + 3.0, LIGHTHOUSE[1] + 2.6, Z_TOP + 20.0)
    light("lighthouse_door", (LIGHTHOUSE[0], LIGHTHOUSE[1] - 3.3, Z_TOP + 2.6), [ZA], 4.0, 6.0, pool=(Z_TOP, None))
    # parade ground: west of the cellhouse, a parapet on the cliff, lamps, benches and a flagpole
    g = K.Geo()
    terrace_block(g, "parade", PARADE, Z_TOP, CONC, CONC_D, depth=12.0, edge=0.3)
    pilasters(g, PARADE, Z_TOP, "w", CONC_D, depth=10.0)
    parapet_run(g, "parade_par_w", (PARADE[0] + 0.2, PARADE[1]), (PARADE[0] + 0.2, PARADE[3]), Z_TOP)
    parapet_run(g, "parade_par_n", (PARADE[0] + 0.38, PARADE[3] - 0.2), (PARADE[2], PARADE[3] - 0.2), Z_TOP)
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.06, 14.0), (0.0, 14.1)], (-51.0, 66.0, Z_TOP - 0.02), ("castIron", "8a8a84"), segments=8)
    g.lathe([(0.0, 0.0), (0.8, 0.0), (0.8, 0.3), (0.0, 0.3)], (-51.0, 66.0, Z_TOP - 0.1), CONC_D, segments=8)
    K.col_box("flagpole", -51.8, 65.2, Z_TOP, -50.2, 66.8, Z_TOP + 3.0)
    g.build("parade")
    TLP = K.Tiered("parade_lamps")
    for k, p in enumerate(((-56.0, 56.0, Z_TOP), (-56.0, 68.0, Z_TOP), (-56.0, 79.0, Z_TOP), (-46.0, 74.0, Z_TOP))):
        c = FP.lamp_post(TLP, p, height=3.8, name=f"parade_lamp_{k}", glass=LAMP)
        light(f"parade_lamp_{k}", c, [ZA], 6.0, 6.0, pool=True)
    TLP.finish(collide=False)
    TB = K.Tiered("parade_benches")
    for k, (x, y) in enumerate(((-58.4, 62.0), (-58.4, 72.0))):
        FP.bench(TB, (x, y, Z_TOP), "e")
        TB.cols.append(((x - 0.4, y - 1.0, Z_TOP), (x + 0.35, y + 1.0, Z_TOP + 0.9)))
    TB.finish(collide=True)

# ==================================================================================== ISLAND chunk: terrain, cliffs, rocks, vegetation
PADS = [  # (x0, y0, x1, y1, z): built surfaces the hillside rises to
    (DOCK[0], DOCK[1] + 3.0, DOCK[2], DOCK[3], Z_DOCK - 0.6), (PH[0] - 1.0, PH[1], PH[2] + 3.0, PH[3] + 1.0, Z_DOCK),
    (BARRACKS[0], BARRACKS[1], BARRACKS[2], BARRACKS[3], Z_DOCK), L0 + (Z_WALK,), L1 + (Z_L1,), L2 + (Z_L2,), L3 + (Z_L3,),
    FORE + (Z_TOP,), PARADE + (Z_TOP,), (CH[0] - 0.6, CH[1] - 0.6, CH[2] + 0.6, DINING[3] + 0.6, Z_TOP),
    (RUIN[0] - 2.0, RUIN[1] - 2.0, RUIN[2] + 3.0, RUIN[3] + 6.0, Z_TOP - 0.4),
    (TOWER[0] - 5.0, TOWER[1] - 5.0, TOWER[0] + 5.0, TOWER[1] + 5.0, Z_L2 - 0.3), (-12.0, 30.0, 4.0, 40.0, Z_L3 - 1.0),
    (-21.0, 85.0, 4.0, 95.0, Z_TOP - 1.5), (-12.0, 52.0, 6.0, 84.0, Z_TOP - 0.8), (-72.0, 84.0, -40.0, 96.0, Z_TOP - 3.0),
]
BUILT = [  # (x0, y0, x1, y1, z): walkable or built footprints the terrain is clamped under
    DOCK + (Z_DOCK,), DOCK_W_EXT + (Z_DOCK,), (PH[0] - PH_T, PH[1] - PH_T, PH[2] + PH_T, PH[3] + PH_T, Z_DOCK),
    BARRACKS + (Z_DOCK,), L0 + (Z_WALK,), L1 + (Z_L1,), L2 + (Z_L2,), L3 + (Z_L3,),
    FORE + (Z_TOP,), PARADE + (Z_TOP,), (CH[0] - CH_T, CH[1] - CH_T, CH[2] + CH_T, DINING[3] + CH_T, Z_TOP),
    (-21.25, 9.0, -17.75, 12.84, Z_WALK), (-34.25, 18.4, -30.75, 22.24, Z_L1), (-16.25, 27.8, -12.75, 31.64, Z_L2),
    (-40.25, 36.6, -36.75, 40.44, Z_L3), (11.0, 5.8, 14.8, 9.4, Z_DOCK),
]


def rect_dist(r, x, y):
    dx = max(r[0] - x, 0.0, x - r[2])
    dy = max(r[1] - y, 0.0, y - r[3])
    return math.hypot(dx, dy)


def terrain_raw(x, y):
    n = LE.fbm(x * 0.11, y * 0.11, 0.0, 71)
    k = 1.25 + 0.5 * LE.fbm(x * 0.07, y * 0.07, 3.0, 73)
    best = -6.0
    for r in PADS:
        d = rect_dist(r, x, y)
        best = max(best, r[4] - 0.1 - k * d + 1.2 * (n - 0.5) * min(1.0, d / 3.0))
    return best


def terrain_z(x, y):
    z = terrain_raw(x, y)
    for (x0, y0, x1, y1, zb) in BUILT:
        m = 0.9
        if x0 - m <= x <= x1 + m and y0 - m <= y <= y1 + m:
            z = min(z, zb - 0.45)
    return z


with part("island"):
    xs = [-74.0 + 2.0 * k for k in range(58)]
    ys = [-16.0 + 2.0 * k for k in range(58)]

    def tmat(nz, z):
        if z < Z_SEA + 0.6:
            return ROCK
        if nz > 0.78:
            return GRASS
        return ROCK2 if z > 4.0 else ROCK

    g = K.Geo()
    LE.heightfield(g, xs, ys, terrain_z, tmat)
    dead = []
    for f in g.bm.faces:
        c = f.calc_center_median()
        if max(v.co.z for v in f.verts) < Z_SEA - 2.5:
            dead.append(f)
            continue
        if any(b[0] + 0.2 <= c.x <= b[2] - 0.2 and b[1] + 0.2 <= c.y <= b[3] - 0.2 for b in BUILT):
            dead.append(f)
    bmesh.ops.delete(g.bm, geom=dead, context="FACES")
    g.build("terrain")
    # rocks on the steeps (shared O.rock: Mobile pieces subdiv 1, Laptop pieces subdiv 2 with bedding
    # ledges so the stacked cliff blocks read as layered stone), guano-whitened tops (Laptop), ice plant and
    # shrubs (O.shrub) on the gentle slopes
    g = K.Geo()
    gl = K.Geo()
    r = LE.rnd_seq(7070)
    placed = 0
    n_shrub = 0
    for k in range(900):
        x, y = -72.0 + 110.0 * r(), -14.0 + 112.0 * r()
        if any(b[0] - 1.5 <= x <= b[2] + 1.5 and b[1] - 1.5 <= y <= b[3] + 1.5 for b in BUILT):
            continue
        z = terrain_z(x, y)
        if z < Z_SEA - 1.6 or z > Z_TOP + 1.0:
            continue
        dz = abs(terrain_z(x + 1.0, y) - terrain_z(x - 1.0, y)) + abs(terrain_z(x, y + 1.0) - terrain_z(x, y - 1.0))
        if dz > 1.6 and placed < 70:
            s = 0.9 + 1.4 * r()
            mob = placed % 2 == 0
            O.rock(g if mob else gl, (x, y, z - 0.35 * s), (s * 1.3, s, s * 0.85), ROCK if r() > 0.4 else ROCK2, seed=7100 + k,
                   yaw=6.28 * r(), subdiv=1 if mob else 2, ledges=0.0 if mob else 0.09)
            if r() > 0.55:
                # guano cap: a flat lumpy shell (was LE.blob, since removed from the Lands End parts)
                O.rock(gl, (x, y, z + 0.45 * s), (s * 0.8, s * 0.6, 0.12), GUANO, seed=7200 + k, yaw=float(k % 7), subdiv=1,
                       rough=0.22, flat=1.0)
            placed += 1
        elif dz <= 1.6 and z > Z_SEA + 0.8 and r() > 0.55:
            s = 0.5 + 0.7 * r()
            ice = r() > 0.5
            # ice plant: low mats without sprays; shrubs: coyote-bush mounds with Laptop sprays
            O.shrub(f"veg_{k:03d}", (x, y, z - 0.12), radius=s * (1.3 if ice else 1.0), height=s * (0.4 if ice else 0.9),
                    leaf=ICE if ice else LEAF, card=O.CARD_GREEN, seed=7300 + k, tier_level=None if k % 5 == 0 else "laptop",
                    cards=not ice)
            n_shrub += 1
    # a broken rock apron at the waterline all round the island
    shore_run = []
    for k in range(80):
        a = 2 * math.pi * k / 80
        cx, cy = -18.0 + 56.0 * math.cos(a), 40.0 + 58.0 * math.sin(a)
        px, py = cx, cy
        for t in range(60):
            px, py = cx + (-18.0 - cx) * t / 60, cy + (40.0 - cy) * t / 60
            if terrain_z(px, py) > Z_SEA - 0.4:
                break
        if any(b[0] - 1.0 <= px <= b[2] + 1.0 and b[1] - 1.0 <= py <= b[3] + 1.0 for b in BUILT):
            continue
        s = 1.0 + 1.0 * r()
        O.rock(g, (px, py, Z_SEA - 0.3), (s * 1.4, s, s * 0.9), ROCK, seed=7500 + k, yaw=6.28 * r(), subdiv=1)
        shore_run.append((px, py))
    # S3 rock (docs/11 A2): fallen stone along the waterline all round the island (Laptop and Ultra; Mobile keeps the
    # apron above, the island chunk sits on its zone budget there), thrown to the landward side of each run
    runs, cur = [], []
    for kk in range(80):
        a = 2 * math.pi * kk / 80
        cx, cy = -18.0 + 56.0 * math.cos(a), 40.0 + 58.0 * math.sin(a)
        px, py = cx, cy
        for t in range(60):
            px, py = cx + (-18.0 - cx) * t / 60, cy + (40.0 - cy) * t / 60
            if terrain_z(px, py) > Z_SEA - 0.4:
                break
        if any(b[0] - 1.0 <= px <= b[2] + 1.0 and b[1] - 1.0 <= py <= b[3] + 1.0 for b in BUILT):
            if len(cur) > 1:
                runs.append(cur)
            cur = []
        else:
            cur.append((px, py))
    if len(cur) > 1:
        runs.append(cur)
    for ri, run in enumerate(runs):
        O.rubble(gl, list(reversed(run)), z_of=lambda x, y: max(terrain_z(x, y), Z_SEA - 0.2) - 0.05, material=ROCK, seed=7700 + ri,
                 every=1.6, size=(0.3, 1.0), spread=1.4)
    # talus on the terrain strips the road walls rise out of (Laptop; Mobile already pays for the steeps)
    def z_on(x, y):
        return terrain_z(x, y) - 0.08

    for area, sd in (((-34.0, 19.4, -14.0, 21.2), 7610), ((-36.0, 28.7, -12.0, 30.7), 7620), ((-42.0, 37.5, -12.0, 39.5), 7630),
                     ((-33.0, 10.0, -21.9, 11.9), 7640), ((-17.4, 10.0, -11.8, 11.9), 7650)):
        O.rock_scatter(gl, area, 14, material=ROCK, seed=sd, size=(0.25, 0.9), z_of=z_on)
    g.build("rocks")
    gl.build("rocks_laptop", tier="laptop")
    print(f"[alcatraz] shrubs and ice plant: {n_shrub}, steep rocks: {placed}")

    # wind-bent trees where the island had them (the prevailing wind comes in through the Golden Gate from
    # the west, so the crowns stream east): blue gums by the burned warden's house and above the switchbacks,
    # Monterey cypress on the slopes under the road and below the parade ground's cliff parapet
    TREES = [
        ("gum_ruin_s", (2.6, 47.6), "eucalyptus", 13.0, None),
        ("gum_ruin_n", (-11.2, 55.4), "eucalyptus", 12.0, None),
        ("gum_tower", (-0.8, 21.6), "eucalyptus", 11.0, None),
        ("cypress_tower", (-2.6, 35.4), "cypress", 8.0, 15.0),
        ("cypress_l2_w", (-37.2, 26.0), "cypress", 7.0, 90.0),
        # under the forecourt's west end, seen from the road and the dock (kept >= 5 m south of the forecourt
        # wall so no pad or spray reaches its paving; below the parade cliff they either hid behind the parapet
        # or pushed sprays through the parade floor)
        ("cypress_fore_w1", (-51.5, 35.0), "cypress", 8.5, 10.0),
        ("cypress_fore_w2", (-56.0, 34.0), "cypress", 8.0, 0.0),
    ]
    for name, (x, y), kind, h, lean in TREES:
        if any(b[0] - 0.8 <= x <= b[2] + 0.8 and b[1] - 0.8 <= y <= b[3] + 0.8 for b in BUILT):
            raise ValueError(f"tree {name} stands on a built footprint")
        zt = terrain_z(x, y)
        print(f"[alcatraz] tree {name} at ({x}, {y}) ground {zt:.2f}")
        O.tree(f"tree_{name}", (x, y, zt - 0.1), kind=kind, height=h, lean_deg=lean, leaf=LEAF if kind == "cypress" else None,
               card=O.CARD_GREEN, seed=O.seed_of(name))     # one card material for every crown: the island sits on its Mobile draw budget
    # a few standing boulders on the open slopes beside the road
    for k, (x, y, sz) in enumerate(((-36.6, 13.4, (1.6, 1.2, 1.0)), (-37.6, 24.0, (1.9, 1.4, 1.2)), (-10.4, 24.6, (1.4, 1.1, 0.9)),
                                    (-9.2, 30.4, (1.7, 1.3, 1.1)))):
        if any(b[0] - 1.0 <= x <= b[2] + 1.0 and b[1] - 1.0 <= y <= b[3] + 1.0 for b in BUILT):
            raise ValueError(f"boulder {k} stands on a built footprint")
        O.boulder(f"boulder_{k}", (x, y, terrain_z(x, y) - 0.1), size=sz, material=ROCK2 if k % 2 else ROCK)

# ==================================================================================== YARD chunk: forecourt, guardhouse, cellhouse shell
SHELL = (CH[0] - CH_T, CH[1] - CH_T, CH[2] + CH_T, DINING[3] + CH_T)       # outer faces
SHELL_H = Z_TOP + 12.0
CDOOR = (XC - 0.9, XC + 0.9)
WALLC = ("concrete", "a8a296")
FROST = ("emissive", "2c3842")         # wired frosted glazing, faintly lit (inner leaf, seen from Broadway)
FROST_OUT = ("window:frost", "a89a80") # the same panes seen from the island: lit from within
GH = (-43.0, 40.6, -34.0, 44.4)        # sally-port guardhouse over the top of flight f4
Y_DOOR = YC - 14.7                     # zone boundary 7a / 7b in the cellhouse door

with part("yard"):
    g = K.Geo()
    gl = K.Geo()
    terrace_block(g, "fore", FORE, Z_TOP, CONC, CONC_D, depth=12.0, edge=0.3)
    pilasters(g, FORE, Z_TOP, "s", CONC_D, depth=10.0, skip=((-40.0, -37.0),))
    wall_dressing(gl, FORE, Z_TOP, "s", 12.0, skip=((-40.0, -37.0),))
    parapet_run(g, "fore_par_s_w", (FORE[0] + 0.38, FORE[1] + 0.2), (GH[0], FORE[1] + 0.2), Z_TOP)
    parapet_run(g, "fore_par_s_e", (GH[2], FORE[1] + 0.2), (FORE[2] - 0.38, FORE[1] + 0.2), Z_TOP)
    parapet_run(g, "fore_par_w", (FORE[0] + 0.2, FORE[1]), (FORE[0] + 0.2, FORE[3]), Z_TOP)
    parapet_run(g, "fore_par_e", (FORE[2] - 0.2, FORE[1]), (FORE[2] - 0.2, FORE[3]), Z_TOP)
    parapet_run(g, "fore_par_n", (SHELL[2], FORE[3] - 0.2), (FORE[2] - 0.38, FORE[3] - 0.2), Z_TOP, height=0.9)
    # door threshold, split on the zone boundary inside the doorway
    slab("cell_door_sill_a", CDOOR[0], SHELL[1], CDOOR[1], Y_DOOR, Z_TOP, CONC_D, thick=0.6, g=g)
    slab("cell_door_sill_b", CDOOR[0], Y_DOOR, CDOOR[1], CH[1], Z_TOP, CONC_D, thick=0.6, g=g)
    g.build("forecourt")
    gl.build("forecourt_laptop", tier="laptop")
    T = K.Tiered("guardhouse")
    A.guardhouse(T, *GH, Z_TOP, height=5.4, brick=BRICK, stone=CONC_D)
    T.finish(collide=False)
    TLP = K.Tiered("fore_lamps")
    for k, p in enumerate(((-48.0, 44.0, Z_TOP), (-24.0, 44.0, Z_TOP), (-16.0, 49.0, Z_TOP))):
        c = FP.lamp_post(TLP, p, height=4.0, name=f"fore_lamp_{k}", glass=LAMP)
        light(f"fore_lamp_{k}", c, [ZA], 6.0, 6.0, pool=True)
    door_lamp = FP.wall_lantern(TLP, (XC + 1.6, SHELL[1], Z_TOP + 3.0), "s", glass=LAMP)
    TLP.finish(collide=False)
    light("cell_door_lamp", door_lamp, [ZA, ZB], 5.0, 6.0, pool=(Z_TOP, None))
    light("guardhouse_passage", (-38.5, 42.5, Z_TOP + 3.0), [ZA], 4.0, 5.0, pool=(Z_TOP, 3.0))
    TB = K.Tiered("fore_benches")
    for k, (x, y) in enumerate(((-28.0, 41.1), (-50.0, 41.1))):
        FP.bench(TB, (x, y, Z_TOP), "n")
        TB.cols.append(((x - 1.0, y - 0.3, Z_TOP), (x + 1.0, y + 0.45, Z_TOP + 0.9)))
    TB.finish(collide=True)

    # ---------------------------------------------------------------- the cellhouse shell (outside and inside faces)
    sx0, sy0, sx1, sy1 = SHELL
    gw = K.Geo()
    win_y = [YC - 12.2 + 3.3 * k for k in range(11)]
    side_ops = [FP.Op(y - 0.75, y + 0.75, Z_TOP + 3.2, Z_TOP + 10.4, kind="seg", rise=0.4, passable=False) for y in win_y
                if not (YC + 13.6 < y < YC + 16.0)]
    south_ops = [FP.Op(CDOOR[0], CDOOR[1], Z_TOP, Z_TOP + 2.8, kind="rect", passable=True)] + \
                [FP.Op(a - 0.75, a + 0.75, Z_TOP + 3.2, Z_TOP + 10.4, kind="seg", rise=0.4, passable=False)
                 for a in (XC - 7.4, XC - 3.8, XC + 3.8, XC + 7.4)]
    north_ops = [FP.Op(a - 0.75, a + 0.75, Z_TOP + 3.2, Z_TOP + 10.4, kind="seg", rise=0.4, passable=False) for a in (XC - 5.0, XC, XC + 5.0)]
    bands = [(Z_TOP + 0.6, CONC_D)]
    FP.wall(gw, "x", sx0, sx1, sy0, CH[1], Z_TOP - 1.0, SHELL_H, WALLC, ops=south_ops, bands=bands, col="ch_wall_s", emit_nav=False, thr_mat=None)
    FP.wall(gw, "x", sx0, sx1, DINING[3], sy1, Z_TOP - 1.0, SHELL_H, WALLC, ops=north_ops, bands=bands, col="ch_wall_n", emit_nav=False)
    FP.wall(gw, "y", CH[1], DINING[3], sx0, CH[0], Z_TOP - 1.0, SHELL_H, WALLC, ops=side_ops, bands=bands, col="ch_wall_w", emit_nav=False)
    FP.wall(gw, "y", CH[1], DINING[3], CH[2], sx1, Z_TOP - 1.0, SHELL_H, WALLC, ops=side_ops, bands=bands, col="ch_wall_e", emit_nav=False)
    # pilasters between the windows, cornice, plinth course
    for y in [YC - 13.85 + 3.3 * k for k in range(12)]:
        for xx, s in ((sx0, -1), (sx1, 1)):
            gw.box((xx - 0.18 if s < 0 else xx, y - 0.35, Z_TOP - 0.6), (xx if s < 0 else xx + 0.18, y + 0.35, SHELL_H - 0.4), WALLC)
    for xx in (sx0 + 0.4, XC - 5.6, XC - 2.0, XC + 2.0, XC + 5.6, sx1 - 0.4):
        gw.box((xx - 0.35, sy0 - 0.18, Z_TOP - 0.6), (xx + 0.35, sy0, SHELL_H - 0.4), WALLC)
    FP.face_band(gw, "x", sy0 - 0.18, -1, sx0 - 0.4, sx1 + 0.4, SHELL_H - 0.4, SHELL_H + 0.1, CONC_D)
    FP.face_band(gw, "x", sy1 + 0.18, 1, sx0 - 0.4, sx1 + 0.4, SHELL_H - 0.4, SHELL_H + 0.1, CONC_D)
    FP.face_band(gw, "y", sx0 - 0.18, -1, sy0 - 0.4, sy1 + 0.4, SHELL_H - 0.4, SHELL_H + 0.1, CONC_D)
    FP.face_band(gw, "y", sx1 + 0.18, 1, sy0 - 0.4, sy1 + 0.4, SHELL_H - 0.4, SHELL_H + 0.1, CONC_D)
    # entrance canopy over the door on two brackets
    gw.box((CDOOR[0] - 0.8, sy0 - 1.3, Z_TOP + 3.0), (CDOOR[1] + 0.8, sy0 - 0.18, Z_TOP + 3.25), CONC_D)
    for xx in (CDOOR[0] - 0.6, CDOOR[1] + 0.6):
        gw.prism([(sy0 - 0.18, Z_TOP + 2.3), (sy0 - 0.18, Z_TOP + 3.0), (sy0 - 1.1, Z_TOP + 3.0)], (xx - 0.1, 0, 0), (0, 1, 0), (0, 0, 1),
                 (0.2, 0, 0), CONC_D)
    # roof: flat deck with a parapet, a raised monitor over Broadway with clerestory glazing
    MX = (XC - 3.6, XC + 3.6)
    MON_TOP = SHELL_H + 2.4
    gw.box((sx0 - 0.2, sy0 - 0.2, SHELL_H), (MX[0], sy1 + 0.2, SHELL_H + 0.4), CONC_D)
    gw.box((MX[1], sy0 - 0.2, SHELL_H), (sx1 + 0.2, sy1 + 0.2, SHELL_H + 0.4), CONC_D)
    gw.box((MX[0], CH[3] - 0.2, SHELL_H), (MX[1], sy1 + 0.2, SHELL_H + 0.4), CONC_D)
    gw.box((MX[0], sy0 - 0.2, SHELL_H), (MX[1], CH[1], SHELL_H + 0.4), CONC_D)
    for xa, xb in ((sx0 - 0.2, sx0 + 0.1), (sx1 - 0.1, sx1 + 0.2)):
        gw.box((xa, sy0 - 0.2, SHELL_H + 0.4), (xb, sy1 + 0.2, SHELL_H + 1.1), CONC_D)
    for ya, yb in ((sy0 - 0.2, sy0 + 0.1), (sy1 - 0.1, sy1 + 0.2)):
        gw.box((sx0 + 0.1, ya, SHELL_H + 0.4), (sx1 - 0.1, yb, SHELL_H + 1.1), CONC_D)
    mon_ops = [FP.Op(YC - 13.0 + 2.6 * k + 0.2, YC - 13.0 + 2.6 * (k + 1) - 0.2, SHELL_H + 0.6, MON_TOP - 0.3, kind="rect", passable=False)
               for k in range(10)]
    FP.wall(gw, "y", CH[1], CH[3] - 0.2, MX[0], MX[0] + 0.2, SHELL_H, MON_TOP, WALLC, ops=mon_ops, emit_nav=False, thr_mat=None)
    FP.wall(gw, "y", CH[1], CH[3] - 0.2, MX[1] - 0.2, MX[1], SHELL_H, MON_TOP, WALLC, ops=mon_ops, emit_nav=False, thr_mat=None)
    gw.box((MX[0] - 0.3, CH[1] - 0.3, MON_TOP), (MX[1] + 0.3, CH[3] + 0.1, MON_TOP + 0.3), CONC_D)
    gw.box((MX[0] + 0.2, CH[1], SHELL_H + 0.4), (MX[1] - 0.2, CH[1] + 0.2, MON_TOP), WALLC)
    gw.box((MX[0] + 0.2, CH[3] - 0.4, SHELL_H + 0.4), (MX[1] - 0.2, CH[3] - 0.2, MON_TOP), WALLC)
    gw.build("cellhouse_shell")
    T = K.Tiered("cellhouse_windows")
    # split glazing (Phase 4c): Broadway still sees its cool frosted panes, the island sees a frosted pane lit
    # from within (window:frost on the outer leaf)
    for o in side_ops:
        A.steel_window(T, "y", sx0, -1, o.a0, o.a1, o.sill, o.spring, CH_T, IRON, FROST, cols=4, rows=8, sill=CONC_D, outer=FROST_OUT)
        A.steel_window(T, "y", sx1, 1, o.a0, o.a1, o.sill, o.spring, CH_T, IRON, FROST, cols=4, rows=8, sill=CONC_D, outer=FROST_OUT)
    for o in south_ops[1:]:
        A.steel_window(T, "x", sy0, -1, o.a0, o.a1, o.sill, o.spring, CH_T, IRON, FROST, cols=4, rows=8, sill=CONC_D, outer=FROST_OUT)
    for o in north_ops:
        A.steel_window(T, "x", sy1, 1, o.a0, o.a1, o.sill, o.spring, CH_T, IRON, FROST, cols=4, rows=8, sill=CONC_D, outer=FROST_OUT)
    for o in mon_ops:
        A.steel_window(T, "y", MX[0], -1, o.a0, o.a1, o.sill, o.head, 0.2, IRON, FROST, cols=4, rows=3, outer=FROST_OUT)
        A.steel_window(T, "y", MX[1], 1, o.a0, o.a1, o.sill, o.head, 0.2, IRON, FROST, cols=4, rows=3, outer=FROST_OUT)
    # the arched heads above the steel frames: concrete infill panels set back in the opening
    for o in side_ops:
        for xx, s in ((sx0, -1), (sx1, 1)):
            M = FP.wall_frame("y", xx)
            poly = o.head_curve(o.segs)[::-1]
            T["mobile"].prism(poly, (0, 0.2 if s < 0 else -0.26, 0), (1, 0, 0), (0, 0, 1), (0, 0.06, 0), CONC_D, M)
    T.finish(collide=False)
    # the cellhouse door (docs/11 B4-3): a painted steel leaf with a 0.3 m barred vision panel, a riveted band and
    # a 0.1 m deep steel frame set in the reveal, swinging into the cellhouse. The leaf is a lit grey-green, not the
    # near-black iron it was, so the canopy lamp shows its panels from the forecourt and from Broadway.
    mw, open_yaw, _ = FP._leaf_frame((CDOOR[0], CH[1], Z_TOP), (1, 0, 0), (0, 1, 0))
    DOORM = ("paintedTimber", "5f7468")      # the grey-green steel paint (docs/11 names 4a5a52: same family, one fewer draw call)
    gf = K.Geo()
    ow = CDOOR[1] - CDOOR[0]
    for xa, xb in ((CDOOR[0], CDOOR[0] + 0.04), (CDOOR[1] - 0.04, CDOOR[1])):
        gf.box((xa, CH[1] - 0.2, Z_TOP), (xb, CH[1] - 0.1, Z_TOP + 2.8), IRON)
    gf.box((CDOOR[0], CH[1] - 0.2, Z_TOP + 2.74), (CDOOR[1], CH[1] - 0.1, Z_TOP + 2.8), IRON)
    gf.build("cellhouse_door_frame")
    gd = K.Geo()
    x0_, x1_, dh = 0.05, ow - 0.05, 2.72
    dw = x1_ - x0_
    gd.box((x0_, -0.12, 0.012), (x1_, -0.05, dh), DOORM)
    for zz in (0.25, 1.35, dh - 0.3):
        gd.box((x0_ + 0.02, -0.134, zz - 0.05), (x1_ - 0.02, -0.12, zz + 0.05), IRON)
        gd.box((x0_ + 0.02, -0.05, zz - 0.05), (x1_ - 0.02, -0.036, zz + 0.05), IRON)
    for k in range(int((dw - 0.2) / 0.14)):                                   # rivet band along the middle rail
        xr = x0_ + 0.12 + k * 0.14
        gd.box((xr - 0.018, -0.146, 1.332), (xr + 0.018, -0.128, 1.368), IRON)
    vx = x0_ + dw * 0.5
    gd.box((vx - 0.17, -0.134, 1.63), (vx + 0.17, -0.12, 1.65), IRON)
    gd.box((vx - 0.15, -0.135, 1.65), (vx + 0.15, -0.131, 2.15), DARKWIN)       # 0.3 m wide vision panel
    gd.box((vx - 0.17, -0.134, 2.15), (vx + 0.17, -0.12, 2.17), IRON)
    for k in range(3):
        a = vx - 0.12 + 0.12 * k
        gd.box((a - 0.012, -0.15, 1.65), (a + 0.012, -0.126, 2.15), IRON)
    gd.box((x1_ - 0.22, -0.16, 1.0), (x1_ - 0.06, -0.134, 1.3), BRASS)
    door = gd.build("DOOR_cellhouse_door", matrix_world=mw)
    door["sotgg_door_id"] = "cellhouse_door"
    door["sotgg_from_zone"] = ZA
    door["sotgg_to_zone"] = ZB
    door["sotgg_motion"] = "hinged"
    door["sotgg_open_yaw"] = open_yaw * 0.95
    door["sotgg_transition_hotspot"] = "hotspot_7a_transition_cellhouse_broadway"
    door["sotgg_starts_open"] = False
    door["sotgg_solid_id"] = "door_cellhouse_door"
    K.col_box("door_cellhouse_door", CDOOR[0], sy0, Z_TOP, CDOOR[1], CH[1], Z_TOP + 2.8)

# ==================================================================================== CELLHOUSE chunk: Broadway and the cell blocks
BY0, BY1 = YC - 11.575, YC + 11.525      # cell block extent (14 cells of 1.65 m)
PITCH, DEPTH, CELL_H, TIER_H = 1.65, 2.7, 2.6, 2.9
XF = 3.15                                # cell fronts at XC +/- XF
XBK = XF + DEPTH + 0.25                  # back of the block
HOLE = (XC - 1.0, YC - 1.7, XC + 1.0, YC + 2.5)
VFLOOR = ("concrete", "6a6058")
TS_Y = YC + 14.4                         # Times Square wall (south face)

with part("cellhouse"):
    g = K.Geo()
    # B4-9: polished concrete in 3 m panels with expansion joints (a dark base slab shows in the 3 cm gaps), a worn
    # lighter path down the middle and a 0.6 m painted centre line; panels carry a little vertex-colour variation
    for i, (x0, y0, x1, y1) in enumerate(rect_minus(CH, [HOLE])):
        g.box((x0, y0, Z_TOP - 0.3), (x1, y1, Z_TOP - 0.03), CONC_D)
    fr = LE.rnd_seq(9191)
    PAN = 3.0
    ny = int(math.ceil((CH[3] - CH[1]) / PAN))
    for kx, (xa, xb, base_c) in enumerate(((CH[0], XC - 3.0, 0.92), (XC - 3.0, XC - 0.3, 1.06), (XC - 0.3, XC + 0.3, None),
                                           (XC + 0.3, XC + 3.0, 1.06), (XC + 3.0, CH[2], 0.92))):
        for ky in range(ny):
            ya, yb = CH[1] + ky * PAN, min(CH[3], CH[1] + (ky + 1) * PAN)
            gap = 0.015 if ky else 0.0
            gx = 0.015 if kx else 0.0
            for (rx0, ry0, rx1, ry1) in rect_minus((xa + gx, ya + gap, xb - (0.015 if kx < 4 else 0.0), yb - (0.015 if ky < ny - 1 else 0.0)), [HOLE]):
                if rx1 - rx0 < 0.05 or ry1 - ry0 < 0.05:
                    continue
                if base_c is None:
                    g.box((rx0, ry0, Z_TOP - 0.03), (rx1, ry1, Z_TOP), FLOORLINE, color=(0.62, 0.6, 0.52))
                else:
                    k = base_c * (0.94 + 0.12 * fr())
                    g.box((rx0, ry0, Z_TOP - 0.03), (rx1, ry1, Z_TOP), FLOOR, color=(k, k, k))
    g.box((DINING[0], DINING[1], Z_TOP - 0.3), (DINING[2], DINING[3], Z_TOP), FLOOR)
    LIP = (XC - 0.9, YC - 1.96, XC + 0.9, YC - 1.7)       # the stair's top step, flush with Broadway
    K.nav_box("citadel_stair_tread_22", *LIP, Z_TOP)
    for i, (x0, y0, x1, y1) in enumerate(rect_minus((XC - XF, BY0 - 0.25, XC + XF, BY1 + 0.25), [HOLE, LIP])):
        K.nav_box(f"broadway_{i}", x0, y0, x1, y1, Z_TOP)
    K.nav_box("crossing_s", CH[0], CH[1], CH[2], BY0 - 0.25, Z_TOP)
    K.nav_box("crossing_n", CH[0], BY1 + 0.25, CH[2], TS_Y, Z_TOP)
    # iron angle frame round the hatch opening, flush strips on the floor
    for (x0, y0, x1, y1) in ((HOLE[0] - 0.12, HOLE[1] - 0.12, HOLE[2] + 0.12, HOLE[1]), (HOLE[0] - 0.12, HOLE[3], HOLE[2] + 0.12, HOLE[3] + 0.12),
                             (HOLE[0] - 0.12, HOLE[1], HOLE[0], HOLE[3]), (HOLE[2], HOLE[1], HOLE[2] + 0.12, HOLE[3])):
        g.box((x0, y0, Z_TOP), (x1, y1, Z_TOP + 0.012), IRON)
    # block shells: tier slabs, roof slab, end walls
    for sgn in (-1, 1):
        xa, xb = sorted((XC + sgn * XF, XC + sgn * XBK))
        for t in (1, 2, 3):
            zf = Z_TOP + TIER_H * t
            g.box((xa, BY0, zf - 0.3), (xb, BY1, zf), CELLPAINT)
        for ya, yb in ((BY0 - 0.25, BY0), (BY1, BY1 + 0.25)):
            g.box((xa, ya, Z_TOP - 0.25), (xb, yb, Z_TOP + TIER_H * 3), CELLPAINT)
        K.col_box(f"block_{'w' if sgn < 0 else 'e'}", xa, BY0 - 0.25, Z_TOP, xb, BY1 + 0.25, Z_TOP + 3.0)
        # cutoff gates closing the outer aisles behind the blocks, both ends
        xo0, xo1 = sorted((XC + sgn * XBK, XC + sgn * 9.6))
        for yy in (BY0 - 0.12, BY1 + 0.12):
            A.bar_grille(g, "x", yy, xo0 + 0.05, xo1 - 0.05, Z_TOP - 0.02, Z_TOP + 3.0, IRON, spacing=0.14)
            K.col_box(f"cutoff_gate_{'w' if sgn < 0 else 'e'}_{'s' if yy < YC else 'n'}", xo0, yy - 0.06, Z_TOP, xo1, yy + 0.06, Z_TOP + 3.0)
    g.build("broadway_shell")
    # the cells: three tiers each side, galleries on tiers two and three
    T = K.Tiered("cells")
    seeds = 0
    for sgn in (-1, 1):
        for t in range(3):
            zf = Z_TOP + TIER_H * t
            skip = (3,) if (sgn > 0 and t == 0) else ()
            seeds += 1
            A.cell_row(T, XC + sgn * XF, sgn, BY0, BY1, zf, PITCH, CELL_H, DEPTH, 0.25, BARS, CELLPAINT, STEEL, PORC, LINEN, WOOD,
                       skip=skip, utility_at=3 if skip else None, detail="full" if t == 0 else "upper", seed=100 + seeds,
                       bulb_zone=ZB)
            if t > 0:
                A.gallery(T, XC + sgn * XF, sgn, BY0, BY1, zf, 1.0, deck=CELLPAINT2, rail=RAIL)
    # the utility cut-off and relay box beside the utility-corridor door (east block)
    gm, gl = T["mobile"], T["laptop"]
    ux, uy = XC + XF, YC - 6.2
    gm.box((ux - 0.4, uy - 0.35, Z_TOP + 1.1), (ux - 0.012, uy + 0.35, Z_TOP + 1.95), GREEN)
    gm.box((ux - 0.43, uy - 0.25, Z_TOP + 1.25), (ux - 0.4, uy + 0.25, Z_TOP + 1.8), IRON)
    gl.box((ux - 0.5, uy + 0.1, Z_TOP + 1.45), (ux - 0.43, uy + 0.16, Z_TOP + 1.75), ("paintedTimber", "8a2a22"))
    A.cyl(gm, (ux - 0.2, uy, Z_TOP + 1.95), 0.04, TIER_H - 1.95 - 0.3, IRON, seg=6)
    K.col_box("utility_box", ux - 0.45, uy - 0.35, Z_TOP, ux, uy + 0.35, Z_TOP + 1.95)
    T.finish(collide=False)
    # gun gallery across the south wall over the door: a barred steel cage on brackets
    g = K.Geo()
    gy0, gy1 = CH[1], CH[1] + 1.3
    gz = Z_TOP + 3.6
    g.box((CH[0], gy0, gz - 0.2), (CH[2], gy1, gz), STEEL)
    g.box((CH[0], gy1 - 0.012, gz - 0.7), (CH[2], gy1, gz - 0.2), STEEL)
    g.box((CH[0], gy0, gz + 2.8), (CH[2], gy1, gz + 2.9), STEEL)
    A.bar_grille(g, "x", gy1 - 0.05, CH[0] + 0.1, CH[2] - 0.1, gz, gz + 2.8, IRON, spacing=0.16)
    for x in [CH[0] + 1.0 + 2.4 * k for k in range(8)]:
        g.prism([(gy0, gz - 0.2), (gy1 - 0.1, gz - 0.2), (gy0, gz - 1.2)], (x - 0.05, 0, 0), (0, 1, 0), (0, 0, 1), (0.1, 0, 0), IRON)
    # Times Square: the end wall, the barred gate to the dining hall, the clock and the painted sign
    ts_ops = [FP.Op(XC - 1.4, XC + 1.4, Z_TOP, Z_TOP + 3.2, kind="rect", passable=False)]
    FP.wall(g, "x", CH[0], CH[2], TS_Y, TS_Y + 0.6, Z_TOP - 0.3, SHELL_H, CELLPAINT, ops=ts_ops, col="ts_wall", emit_nav=False, thr_mat=None)
    A.bar_grille(g, "x", TS_Y + 0.3, XC - 1.38, XC + 1.38, Z_TOP - 0.02, Z_TOP + 3.18, IRON, spacing=0.12)
    g.box((XC - 2.3, TS_Y - 0.03, Z_TOP + 3.45), (XC + 2.3, TS_Y, Z_TOP + 4.35), ("paintedTimber", "2a3430"))
    g.lathe([(0.0, 0.0), (0.7, 0.0), (0.72, 0.06), (0.68, 0.14), (0.0, 0.14)], (0, 0, 0), IRON, segments=40,
            M=A.tr(XC, TS_Y, Z_TOP + 5.6) @ A.rx(math.pi / 2))
    dial = A.tr(XC, TS_Y - 0.14, Z_TOP + 5.6) @ A.rx(math.pi / 2)
    g.lathe([(0.0, 0.0), (0.6, 0.0), (0.6, 0.012), (0.0, 0.012)],
            (0, 0, 0), ("paintedTimber", "d8d2c0"), segments=40, M=dial)
    face = dial @ A.tr(0, 0, 0.012)
    K.clock_dial_details(g, face, 0.6, IRON, hour=3, minute=0, minute_ticks=True,
                        hour_length=0.44, minute_length=0.55)
    A.clock_numerals(g, face, 0.6, IRON)
    # dining hall beyond the gate: mess tables, the serving counter, lamps
    g.build("broadway_fittings")
    T = K.Tiered("dining")
    for k, (x, y) in enumerate(((XC - 4.5, YC + 17.6), (XC + 4.5, YC + 17.6), (XC - 4.5, YC + 20.6), (XC + 4.5, YC + 20.6), (XC, YC + 20.6))):
        A.table_bench_set(T, (x, y, Z_TOP), along_x=True, length=3.4)
    gm = T["mobile"]
    gm.box((XC - 6.0, DINING[3] - 1.3, Z_TOP), (XC + 6.0, DINING[3] - 0.6, Z_TOP + 0.95), STEEL)
    gm.box((XC - 6.05, DINING[3] - 1.35, Z_TOP + 0.95), (XC + 6.05, DINING[3] - 0.6, Z_TOP + 1.0), ("castIron", "8a9090"))
    for k in range(4):
        A.cyl(gm, (XC - 4.5 + 3.0 * k, DINING[3] - 0.95, Z_TOP + 1.0), 0.25, 0.3, ("castIron", "8a9090"), seg=10)
    T.finish(collide=False)
    # Broadway lamps hung from the monitor trusses, and the trusses themselves
    TL = K.Tiered("broadway_lamps")
    g = K.Geo()
    for k in range(11):
        y = YC - 13.0 + 2.6 * k
        A.tube(g, (XC - 3.4, y, SHELL_H + 0.2), (XC + 3.4, y, SHELL_H + 0.2), 0.07, IRON, 4)
        A.tube(g, (XC - 3.4, y, SHELL_H + 0.2), (XC, y, SHELL_H + 2.1), 0.05, IRON, 4)
        A.tube(g, (XC + 3.4, y, SHELL_H + 0.2), (XC, y, SHELL_H + 2.1), 0.05, IRON, 4)
    g.build("broadway_trusses")
    bw_lamps = []
    for k, y in enumerate((YC - 12.4, YC - 8.0, YC - 3.6, YC + 3.6, YC + 8.0, YC + 12.6)):
        A.cyl(TL["mobile"], (XC, y, Z_TOP + 7.2), 0.012, SHELL_H + 0.2 - Z_TOP - 7.2, IRON, seg=4)
        TL["mobile"].lathe([(0.0, 0.0), (0.06, 0.0), (0.34, -0.2), (0.35, -0.22), (0.0, -0.22)], (XC, y, Z_TOP + 7.2), GREEN, segments=10)
        TL["mobile"].lathe([(0.0, -0.2), (0.1, -0.22), (0.1, -0.34), (0.0, -0.38)], (XC, y, Z_TOP + 7.2), GLOW, segments=8)
        bw_lamps.append((XC, y, Z_TOP + 6.8))
    for k, y in enumerate((YC + 18.5, YC + 21.5)):
        A.cyl(TL["mobile"], (XC, y, Z_TOP + 4.0), 0.012, SHELL_H - Z_TOP - 4.0, IRON, seg=4)
        TL["mobile"].lathe([(0.0, 0.0), (0.05, 0.0), (0.28, -0.18), (0.0, -0.18)], (XC, y, Z_TOP + 4.0), GREEN, segments=10)
        TL["mobile"].lathe([(0.0, -0.16), (0.08, -0.18), (0.08, -0.28), (0.0, -0.3)], (XC, y, Z_TOP + 4.0), GLOW, segments=8)
    TL.finish(collide=False)
    for k, p in enumerate(bw_lamps):
        light(f"broadway_lamp_{k}", p, [ZB], 7.0, 6.0, color="ffe0b0")
    light("broadway_hatch_glow", (XC, YC, Z_TOP + 2.2), [ZB], 3.0, 5.0, color="ffb060")
    light("dining_lamp", (XC, YC + 20.0, Z_TOP + 3.3), [ZB], 5.0, 6.0, color="ffe0b0", min_tier="laptop")
    light("gun_gallery", (XC + 6.0, CH[1] + 0.7, Z_TOP + 5.0), [ZB], 3.0, 5.0, color="cfe0ff", min_tier="laptop")
    # High/Ultra hero Broadway catwalk spot casting tier-gallery & cell-bar shadows across the floor (bake=False)
    K.marker_light("broadway_catwalk_spot", "spot", (XC - 2.3, YC - 5.5, Z_TOP + 7.4), color="ffe4bc", intensity=180.0, distance=22.0,
                   zone_ids=[ZB], target=(XC + 1.4, YC + 1.0, Z_TOP), angle_rad=0.78, cast_shadow=True, min_tier="ultra", bake=False)
    # the iron floor hatch over the citadel stair (story door 7b -> 7c, slides north along Broadway)
    gd = K.Geo()
    gx0, gy0, gx1, gy1 = HOLE[0] - 0.1, HOLE[1] - 0.1, HOLE[2] + 0.1, HOLE[3] + 0.1
    zb = Z_TOP + 0.014
    for (a0, b0, a1, b1) in ((gx0, gy0, gx1, gy0 + 0.07), (gx0, gy1 - 0.07, gx1, gy1), (gx0, gy0, gx0 + 0.07, gy1), (gx1 - 0.07, gy0, gx1, gy1)):
        gd.box((a0, b0, zb), (a1, b1, zb + 0.06), IRON)
    n = int((gx1 - gx0) / 0.11)
    for k in range(1, n):
        x = gx0 + (gx1 - gx0) * k / n
        gd.box((x - 0.012, gy0 + 0.07, zb + 0.005), (x + 0.012, gy1 - 0.07, zb + 0.055), IRON)
    for k in range(1, 6):
        y = gy0 + (gy1 - gy0) * k / 6
        gd.box((gx0 + 0.07, y - 0.018, zb + 0.01), (gx1 - 0.07, y + 0.018, zb + 0.05), IRON)
    for y in (gy0 + 0.4, gy1 - 0.4):
        gd.add(A.ring(0.07, 0.012, 10, 4), BRASS, A.tr(XC + 0.6, y, zb + 0.072))
    A.hatch_lock(gd, (XC + 0.6, gy0 + 0.12, zb + 0.078), IRON, BRASS)
    hatch = gd.build("DOOR_citadel_hatch")
    W._door_props(hatch, "citadel_hatch", ZB, ZC, "slide", "hotspot_7b_transition_brick_citadel_vault", offset=(0.0, 4.6, 0.0))
    K.col_box("door_citadel_hatch", HOLE[0], HOLE[1], Z_TOP - 0.35, HOLE[2], HOLE[3], Z_TOP + 1.0)

# ==================================================================================== SHAFT chunk: the citadel stair
STAIR_RUN = 0.36                          # >= the collision lattice cell of a level this size (~0.32 m)
STAIR_FOOT_Y = YC - 1.7 + 21 * STAIR_RUN
VY = YC + 15.8                            # zone 7c origin (Blender y)

with part("shaft"):
    W.utility_stair("citadel_stair", (XC, STAIR_FOOT_Y, Z_VAULT), "s", 0.25, STAIR_RUN, 1.8, 21, mat=CONC_D, nosing=IRON, rails=("l",),
                    rail_mat=IRON)
    g = K.Geo()
    for xa, xb in ((XC - 1.4, XC - 1.0), (XC + 1.0, XC + 1.4)):
        g.box((xa, YC - 2.1, Z_VAULT - 0.4), (xb, STAIR_FOOT_Y - 0.8, Z_TOP - 0.3), BRICK_D)
        K.col_box(f"shaft_wall_{'w' if xa < XC else 'e'}", xa, YC - 2.1, Z_VAULT, xb, STAIR_FOOT_Y - 0.8, Z_TOP)
    g.box((XC - 1.4, YC - 2.1, Z_VAULT - 0.4), (XC + 1.4, YC - 1.7, Z_TOP - 0.3), BRICK_D)
    K.col_box("shaft_wall_s", XC - 1.0, YC - 2.1, Z_VAULT, XC + 1.0, YC - 1.7, Z_TOP - 0.3)
    # brick relieving arches over the shaft (Laptop) and a cable run down the wall
    gl = K.Geo()
    for y in (YC + 3.2, YC + 4.6):
        FP.ribs(gl, "y", [y], XC - 1.0, XC + 1.0, Z_TOP - 1.3, 0.3, CONC_D, width=0.3, drop=0.08, segs=6)
    A.tube(g, (XC - 0.96, YC - 1.6, Z_TOP - 0.5), (XC - 0.96, STAIR_FOOT_Y - 1.0, Z_VAULT + 2.2), 0.025, ("leather", "2a2420"), 5)
    g.build("shaft")
    gl.build("shaft_laptop", tier="laptop")
    TL = K.Tiered("shaft_lantern")
    sl = FP.wall_lantern(TL, (XC + 1.0, YC + 1.6, Z_VAULT + 3.8), "w")
    TL.finish(collide=False)
    light("shaft_lantern", sl, [ZB, ZC], 5.0, 6.0)

# ==================================================================================== VAULT chunk: the 1859 brick citadel (zone 7c)
# Authored in the legacy 7c frame: legacy x -> Blender XC - x (mirrored), legacy z -> Blender VY + z, legacy y -> Z_VAULT + y.
VS, VN, VW = STAIR_FOOT_Y - VY, 8.6, 8.8          # interior south / north faces (legacy z), outer wall faces (legacy |x|)
V_TOP = Z_TOP - 0.4                                 # top of the vault fill (under the Broadway slab)
CHANNEL = (-4.6, -2.4)                              # transverse moat channel (legacy z)
CASEMATE_OPS = [(-9.0, -7.0), (-6.6, -4.9), (-1.4, 0.6), (1.6, 3.4), (4.4, 6.2), (7.0, 8.4)]   # casemate-side arcade openings
CISTERN_OPS = [(-9.0, -7.0), (1.4, 3.0), (4.4, 6.0), (7.0, 8.2)]
MIRA = (-1.8, 1.0)                                  # the brig: a barred, empty casemate cell (legacy z)


def VX(lx):
    return XC - lx


def VYz(lz):
    return VY + lz


def VR(lx0, lz0, lx1, lz1):
    xa, xb = sorted((VX(lx0), VX(lx1)))
    ya, yb = sorted((VYz(lz0), VYz(lz1)))
    return xa, ya, xb, yb


with part("vault"):
    g = K.Geo()
    gl = K.Geo()
    zf = Z_VAULT
    # floors: the central gallery round the moat channel, the casemates, the cistern basin, the iron bridge
    # (the strip in front of the treasury door is its own support: its edges give the placement search a
    # stance right at the door for the alcove hotspots behind it)
    door_strip = VR(-0.5, 7.0, 0.5, VN)
    pieces = rect_minus(VR(-3.8, VS, 3.8, VN), [VR(-3.8, CHANNEL[0], 3.8, CHANNEL[1]), door_strip]) + [door_strip]
    for i, r_ in enumerate(pieces):
        g.box((r_[0], r_[1], zf - 1.5), (r_[2], r_[3], zf), VFLOOR)
        K.nav_box(f"vault_floor_{i}", *r_, zf)
    cx0, cy0, cx1, cy1 = VR(4.6, VS, VW, VN)
    g.box((cx0, cy0, zf - 0.6), (cx1, cy1, zf), VFLOOR)
    K.nav_box("casemates_s", *VR(4.6, VS, VW, MIRA[0] - 0.4), zf)
    K.nav_box("casemates_n", *VR(4.6, MIRA[1] + 0.4, VW, VN), zf)
    bx0, by0, bx1, by1 = VR(-VW, VS, -4.6, VN)
    g.box((bx0, by0, zf - 1.5), (bx1, by1, zf - 1.2), BRICK_D)
    chx0, chy0, chx1, chy1 = VR(-3.8, CHANNEL[0], 3.8, CHANNEL[1])
    g.box((chx0, chy0, zf - 1.5), (chx1, chy1, zf - 1.2), BRICK_D)
    # the iron footbridge over the moat channel with railings
    bx_0, by_0, bx_1, by_1 = VR(-1.2, CHANNEL[0] - 0.15, 1.2, CHANNEL[1] + 0.18)
    g.box((bx_0, by_0, zf - 0.14), (bx_1, by_1, zf + 0.012), IRON)
    for x in (bx_0 + 0.06, bx_1 - 0.06):
        for y in (by_0 + 0.25, (by_0 + by_1) / 2, by_1 - 0.25):
            g.box((x - 0.025, y - 0.025, zf), (x + 0.025, y + 0.025, zf + 1.05), IRON)
        g.box((x - 0.03, by_0 + 0.2, zf + 1.0), (x + 0.03, by_1 - 0.2, zf + 1.06), IRON)
        g.box((x - 0.015, by_0 + 0.2, zf + 0.5), (x + 0.015, by_1 - 0.2, zf + 0.53), IRON)
        K.col_box(f"bridge_rail_{'w' if x < XC else 'e'}", x - 0.04, by_0 + 0.2, zf, x + 0.04, by_1 - 0.2, zf + 1.05)
    K.nav_box("moat_bridge", bx_0, by_0, bx_1, by_1, zf + 0.012)
    # walls: outer scarp walls, the south wall with the stair arch, the north wall with the treasury door
    oy0, oy1 = VYz(VS) - 0.8, VYz(VN) + 0.8
    FP.wall(g, "y", oy0, oy1, VX(VW + 0.8), VX(VW), zf - 1.6, V_TOP, VBRICK, col="vault_wall_cas", emit_nav=False)
    FP.wall(g, "y", oy0, oy1, VX(-VW), VX(-VW - 0.8), zf - 1.6, V_TOP, VBRICK, col="vault_wall_cis", emit_nav=False)
    s_ops = [FP.Op(XC - 1.0, XC + 1.0, zf, zf + 4.4, kind="arch", passable=True)]
    FP.wall(g, "x", VX(VW + 0.8), VX(-VW - 0.8), VYz(VS) - 0.8, VYz(VS), zf - 1.6, V_TOP, VBRICK, ops=s_ops, col="vault_wall_s",
            emit_nav=False, thr_mat=None)
    # passable=True splits the wall collider around the 3 m arch opening above the 0.8 m sill while
    # emit_nav=False keeps the alcove unwalkable — giving Free-Roam and Classic a clear sight line once open.
    n_ops = [FP.Op(XC - 1.5, XC + 1.5, zf + 0.8, zf + 4.6, kind="arch", passable=True)]
    FP.wall(g, "x", VX(VW + 0.8), VX(-VW - 0.8), VYz(VN), VYz(VN) + 0.8, zf - 1.6, V_TOP, VBRICK, ops=n_ops, col="vault_wall_n", emit_nav=False)
    FP.arch_rings(g, "x", VYz(VS), 1, s_ops, SOOT, width=0.3)
    # arcades between the gallery and the side bays
    cas_ops = [FP.Op(VYz(a), VYz(b), zf, zf + 3.1, kind="arch", passable=True, nav=f"arcade_cas_{k}") for k, (a, b) in enumerate(CASEMATE_OPS)]
    FP.wall(g, "y", VYz(VS), VYz(VN), VX(4.6), VX(3.8), zf, V_TOP, VBRICK, ops=cas_ops, col="arcade_cas", thr_mat=VFLOOR)
    cis_ops = [FP.Op(VYz(a), VYz(b), zf, zf + 3.1, kind="arch", passable=False) for (a, b) in CISTERN_OPS]
    cis_ops.append(FP.Op(VYz(CHANNEL[0]), VYz(-0.4), zf, zf + 3.1, kind="seg", rise=0.8, passable=True, nav="sluice_weir"))
    FP.wall(g, "y", VYz(VS), VYz(VN), VX(-3.8), VX(-4.6), zf - 1.5, V_TOP, VBRICK, ops=cis_ops, col="arcade_cis", thr_mat=None)
    for o in cas_ops:
        FP.arch_rings(g, "y", VX(3.8), 1, [o], SOOT, width=0.24, keystone=True, imposts=False)
    for o in cis_ops:
        FP.arch_rings(g, "y", VX(-3.8), -1, [o], SOOT, width=0.24, keystone=True, imposts=False)
        if not o._passable:      # low parapet in the cistern arches
            g.box((VX(-3.85), o.a0, zf - 0.02), (VX(-4.55), o.a1, zf + 0.85), BRICK_D)
    # the brig: cross walls and a barred front in its arch
    for a, b in ((MIRA[0] - 0.4, MIRA[0]), (MIRA[1], MIRA[1] + 0.4)):
        r_ = VR(4.6, a, VW, b)
        g.box((r_[0], r_[1], zf - 0.1), (r_[2], r_[3], V_TOP), BRICK_D)
        K.col_box(f"mira_wall_{0 if a < 0 else 1}", r_[0], r_[1], zf, r_[2], r_[3], V_TOP)
    A.bar_grille(g, "y", VX(4.2), VYz(-1.38), VYz(0.58), zf - 0.02, zf + 2.4, IRON, spacing=0.12)
    K.col_box("mira_bars", VX(4.23), VYz(-1.4), zf, VX(4.17), VYz(0.6), zf + 3.1)   # 6 cm solid on the 4.2 grille plane (was 20 cm)
    # the brig's own floor. The bars and the two cross walls seal this support off (nothing in the level opens
    # it), so it adds no walkable area.
    K.nav_box("mira_cell", *VR(4.6, MIRA[0], VW, MIRA[1]), zf)
    # vaults: segmental barrels over the gallery and both side bays, brick ribs under the gallery vault
    FP.vault(g, "y", VYz(VS), VYz(VN), VX(3.8), VX(-3.8), zf + 3.0, 1.6, V_TOP, BRICK_D, segs=12)
    FP.vault(g, "y", VYz(VS), VYz(VN), VX(VW), VX(4.6), zf + 2.9, 1.3, V_TOP, BRICK_D, segs=10)
    FP.vault(g, "y", VYz(VS), VYz(VN), VX(-4.6), VX(-VW), zf + 2.9, 1.3, V_TOP, BRICK_D, segs=10)
    FP.ribs(g, "y", [VYz(z) for z in (-7.8, -3.5, 0.8, 5.0)], VX(3.8), VX(-3.8), zf + 3.0, 1.6, SOOT, width=0.4, drop=0.12, segs=12)
    # B4-4: a whitewashed lower wall 1.4 m high with flaking (strips of uneven height, a few chipped down to the brick)
    # on the gallery faces of both arcades and on the south and north walls either side of the stair arch and the door
    ww = K.Geo()
    wr = LE.rnd_seq(4790)

    def whitewash(axis, c, a0, a1, face):
        """Strips 0.3 to 0.7 m wide on the plane `axis` = c over a0..a1 (world), proud 4 cm towards `face` (+1 / -1)."""
        a = a0
        while a < a1 - 0.05:
            w = min(0.14 + 0.3 * wr(), a1 - a)
            roll = wr()
            hgt = 1.4 if roll > 0.45 else (1.4 - 0.15 - 0.55 * wr() if roll > 0.12 else 0.5 + 0.3 * wr())   # flaked strips drop away
            lo, hi = sorted((c, c + face * 0.03))
            k = 0.62 + 0.2 * wr()                                                 # dusty, never clean white
            if axis == "x":
                ww.box((lo, a, zf), (hi, a + w, zf + hgt), WHITEW, color=(k, k * 0.98, k * 0.9))
            else:
                ww.box((a, lo, zf), (a + w, hi, zf + hgt), WHITEW, color=(k, k * 0.98, k * 0.9))
            a += w + (0.0 if wr() > 0.2 else 0.12 + 0.2 * wr())                   # a few bare gaps where it has fallen off

    def spans(lo, hi, ops):
        out, cur = [], lo
        for (a, b_) in sorted(ops):
            if a > cur:
                out.append((cur, a))
            cur = max(cur, b_)
        if cur < hi:
            out.append((cur, hi))
        return out

    for (a, b_) in spans(VYz(VS), VYz(VN), [(VYz(a), VYz(b)) for (a, b) in CASEMATE_OPS]):
        whitewash("x", VX(3.8), a + 0.1, b_ - 0.1, 1)
    for (a, b_) in spans(VYz(VS), VYz(VN), [(VYz(a), VYz(b)) for (a, b) in CISTERN_OPS] + [(VYz(CHANNEL[0]), VYz(-0.4))]):
        whitewash("x", VX(-3.8), a + 0.1, b_ - 0.1, -1)
    whitewash("y", VYz(VS), XC - 3.7, XC - 1.15, 1)
    whitewash("y", VYz(VS), XC + 1.15, XC + 3.7, 1)
    whitewash("y", VYz(VN), XC - 3.7, XC - 2.9, -1)
    whitewash("y", VYz(VN), XC + 2.9, XC + 3.7, -1)
    ww.build("vault_whitewash")
    g.build("vault")
    gl.build("vault_laptop", tier="laptop")

    # story node: the outer moat portcullis dropped in the cistern arch beside the assay table. One iron material
    # (one draw). The runtime shows it from the hatch and lifts it away once the vault is solved.
    pc = K.Geo()
    plane, a0, a1 = VX(-4.2), VYz(CISTERN_OPS[1][0]) + 0.04, VYz(CISTERN_OPS[1][1]) - 0.04
    A.bar_grille(pc, "y", plane, a0, a1, zf - 0.02, zf + 3.05, IRON, spacing=0.14, rail_z=(zf + 1.25, zf + 2.25))
    A.chain(pc, plane - 0.05, (a0 + a1) / 2, zf + 2.26, zf + 3.1, IRON)      # hoist chain to the arch crown, gallery side
    pc.build("CitadelMoatPortcullis", highlight=True)

    # cistern: brick piers rising out of the water, a slime line, the tidal inlet grate, the sluice platform and gate
    T = K.Tiered("cistern")
    gm, gl = T["mobile"], T["laptop"]
    for k in range(6):
        lz = -7.5 + 3.0 * k
        gm.lathe([(0.0, 0.0), (0.62, 0.0), (0.55, 0.3), (0.52, 3.6), (0.62, 3.75), (0.62, 3.95), (0.0, 3.95)], (VX(-6.6), VYz(lz), zf - 1.25),
                 SOOT, segments=10)
    gm.box((VX(-VW) - 0.0, VYz(-6.0), zf - 1.2), (VX(-VW) + 0.03, VYz(-4.0), zf + 0.4), IRON)
    for k in range(6):
        gm.box((VX(-VW) - 0.0, VYz(-6.0 + 0.4 * k) - 0.02, zf - 1.2), (VX(-VW) + 0.06, VYz(-6.0 + 0.4 * k) + 0.02, zf + 0.4), IRON)
    px0, py0, px1, py1 = VR(-5.4, -2.4, -4.6, -0.6)
    gm.box((px0, py0, zf - 1.5), (px1, py1, zf), VFLOOR)
    K.nav_box("sluice_platform", px0, py0, px1, py1, zf)
    gx = VX(-5.55)
    for y in (VYz(-2.3), VYz(-0.7)):
        gm.box((gx - 0.08, y - 0.08, zf - 1.3), (gx + 0.08, y + 0.08, zf + 2.2), IRON)
    gm.box((gx - 0.1, VYz(-2.4), zf + 2.2), (gx + 0.1, VYz(-0.6), zf + 2.4), IRON)
    gm.box((gx - 0.04, VYz(-2.2), zf - 1.25), (gx + 0.04, VYz(-0.8), zf + 0.3), RUST)
    gm.box((gx - 0.03, VYz(-1.52), zf + 0.3), (gx + 0.03, VYz(-1.48), zf + 2.2), IRON)
    gm.add(A.ring(0.32, 0.03, 12, 4), IRON, A.tr(gx + 0.25, VYz(-1.5), zf + 1.2) @ A.ry(math.pi / 2))
    gl.box((gx + 0.09, VYz(-1.56), zf + 1.0), (gx + 0.25, VYz(-1.44), zf + 1.4), IRON)
    K.col_box("sluice_gate", gx - 0.12, VYz(-2.4), zf, gx + 0.12, VYz(-0.6), zf + 2.4)
    for k in range(6):
        gl.box((VX(-5.45) - 0.02, VYz(-0.9) - 0.2, zf - 1.2 + k * 0.25), (VX(-5.45) + 0.02, VYz(-0.9) + 0.2, zf - 1.17 + k * 0.25), IRON)
    T.finish(collide=False)
    # the treasury door frame and the alcove behind it (the ledger plinth); the hoard itself is a story node
    T = K.Tiered("treasury")
    gm, gl = T["mobile"], T["laptop"]
    fy = VYz(VN)
    gm.add(A.ring(2.72, 0.2, 28, 6), BRASS, A.tr(XC, fy - 0.2, zf + 2.8) @ A.rx(math.pi / 2))
    for k in range(12):
        a = k * math.pi / 6
        gm.lathe([(0.0, 0.0), (0.07, 0.0), (0.05, 0.06), (0.0, 0.07)], (0, 0, 0), BRASS, segments=6,
                 M=A.tr(XC + 2.72 * math.cos(a), fy - 0.4, zf + 2.8 + 2.72 * math.sin(a)) @ A.rx(math.pi / 2))
    ax0, ay0, ax1, ay1 = VR(-2.7, VN + 0.8, 2.7, 11.8)
    gm.box((ax0, ay0, zf - 0.5), (ax1, ay1, zf), VFLOOR)
    for xa, xb in ((ax0 - 0.6, ax0), (ax1, ax1 + 0.6)):
        gm.box((xa, ay0, zf - 0.5), (xb, ay1 + 0.6, V_TOP), BRICK_D)
    gm.box((ax0, ay1, zf - 0.5), (ax1, ay1 + 0.6, V_TOP), BRICK_D)
    FP.vault(gm, "y", ay0, ay1, ax0, ax1, zf + 2.6, 1.0, V_TOP, BRICK_D, segs=8)
    # the plinth runs 0.14 m forward of the ledger so the Folio V sheet (a decal) has a clear flat top in front of it,
    # and 6 cm past it each side so the rolled Folio V tube lies beside the ledger
    gm.box((XC - 0.46, ay1 - 0.94, zf), (XC + 0.46, ay1 - 0.2, zf + 1.0), CONC_D)
    # Stone steps bring all four bullion chests inside the 3 m door opening and above the 0.8 m sill
    for k, rise in enumerate((0.5, 0.95)):
        for side in (-1, 1):
            x = XC + side * 1.05
            y = ay0 + 0.5 + k * 0.7
            gm.box((x - 0.54, y - 0.34, zf), (x + 0.54, y + 0.34, zf + rise), CONC_D)
    T.finish(collide=False)
    # story node: Bullion Chests I-IV, the Triad treasury ledger and the rolled Folio V blueprint. Two draws:
    # one painted-timber material tinted per part by vertex colour, and the gold glow.
    hoard = K.Geo()
    PAINT = ("paintedTimber", "d8d2c0")

    def tinted(lo, hi, hex_colour):
        want, base = K.tint_rgb(hex_colour), K.tint_rgb(PAINT[1])
        hoard.box(lo, hi, PAINT, color=tuple(min(1.0, w / b) for w, b in zip(want, base)))

    for k, rise in enumerate((0.5, 0.95)):
        for side in (-1, 1):
            x = XC + side * 1.05
            y = ay0 + 0.5 + k * 0.7
            tinted((x - 0.5, y - 0.3, zf + rise), (x + 0.5, y + 0.3, zf + rise + 0.5), "6a4a30")            # oak body
            tinted((x - 0.52, y - 0.32, zf + rise + 0.12), (x + 0.52, y + 0.32, zf + rise + 0.18), "33383a")  # iron strap
            hoard.box((x - 0.4, y - 0.2, zf + rise + 0.5), (x + 0.4, y + 0.2, zf + rise + 0.62), ("emissive", "d8a040"))
    tinted((XC - 0.3, ay1 - 0.7, zf + 1.0), (XC + 0.3, ay1 - 0.3, zf + 1.1), "4a2a1a")            # leather ledger
    want, base = K.tint_rgb("c9c3a6"), K.tint_rgb(PAINT[1])
    tube_x, tube_y, _ = L(ZC, 0.38, 0, 11.11)                                                     # linen-rolled blueprint
    hoard.add(K._p_lathe([(0.0, 0.0), (0.04, 0.0), (0.04, 0.5), (0.0, 0.5)], segments=8, phase=math.pi / 8), PAINT,
              A.tr(tube_x, tube_y - 0.25, zf + 1.0 + 0.04 * math.cos(math.pi / 8)) @ A.rx(-math.pi / 2),
              color=tuple(min(1.0, w / b) for w, b in zip(want, base)))
    hoard.build("TreasuryAlcoveHoard", highlight=True)
    light("alcove_glow", (XC, ay0 + 1.2, zf + 2.2), [ZC], 4.0, 5.0, color="ffc060", min_tier="laptop")

    # the assay balance station (the gold-slug casket and its slugs are React props)
    T = K.Tiered("assay")
    gm, gl = T["mobile"], T["laptop"]
    tx0, ty0, tx1, ty1 = VR(-3.75, 1.45, -1.35, 2.95)
    gm.box((tx0, ty0, zf + 1.0), (tx1, ty1, zf + 1.1), WOOD)
    for x in (tx0 + 0.1, tx1 - 0.1):
        for y in (ty0 + 0.1, ty1 - 0.1):
            gm.box((x - 0.07, y - 0.07, zf - 0.02), (x + 0.07, y + 0.07, zf + 1.0), WOOD)
    gm.box((tx0 + 0.05, ty0 + 0.05, zf + 0.25), (tx1 - 0.05, ty1 - 0.05, zf + 0.3), WOOD)
    for k in range(4):
        gm.box((tx0 + 0.3 + k * 0.45, ty0 + 0.25, zf + 0.3), (tx0 + 0.6 + k * 0.45, ty1 - 0.25, zf + 0.42), ("leather", "4a2a1a"))
    gm.box((tx0 - 0.012, ty0 - 0.012, zf + 0.9), (tx1 + 0.012, ty1 + 0.012, zf + 0.96), IRON)
    bx, by, _ = L(ZC, -3.0, 0, 2.2)
    gm.lathe([(0.0, 0.0), (0.12, 0.0), (0.04, 0.05), (0.03, 0.62), (0.0, 0.64)], (bx, by, zf + 1.1), BRASS, segments=8)
    A.cyl(gm, (bx, by, zf + 1.72), 0.012, 0.9, BRASS, seg=6, axis="x")
    for sx in (-0.42, 0.42):
        A.tube(gm, (bx + sx, by, zf + 1.72), (bx + sx, by, zf + 1.35), 0.006, BRASS, 4)
        gm.lathe([(0.0, 0.0), (0.12, 0.02), (0.12, 0.04), (0.0, 0.03)], (bx + sx, by, zf + 1.33), BRASS, segments=10)
    cx_, cy_, _ = L(ZC, -2.45, 0, 2.38)
    gm.lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.02), (0.07, 0.02), (0.07, 0.42), (0.0, 0.42)], (cx_, cy_, zf + 1.1), GLASS, segments=10)
    # Laptop: the water standing in the graduated cylinder, with its meniscus
    gl.lathe([(0.0, 0.0), (0.065, 0.0), (0.065, 0.29), (0.0, 0.29)], (cx_, cy_, zf + 1.125), GLASS, segments=10)
    gl.lathe([(0.0, 0.0), (0.058, 0.0), (0.058, 0.012), (0.0, 0.012)], (cx_, cy_, zf + 1.415), CONC_D, segments=10,
             color=(0.62, 0.92, 1.0))
    plx, ply, _ = L(ZC, -3.5, 0, 2.6)
    gm.box((plx - 0.3, ply - 0.2, zf + 1.1), (plx + 0.3, ply + 0.2, zf + 1.13), BRASS)
    # counterweight cradle: an iron tray with seven octagonal pockets for the genuine slugs (React props)
    cdx, cdy, _ = L(ZC, -1.85, 0, 2.72)
    g_cradle = K.Geo()
    A.pocket_tray(g_cradle, (cdx, cdy, zf + 1.1), 0.62, 0.14, 0.06, IRON, count=7, pitch=0.0875, apothem=0.0428, recess=0.02)
    g_cradle.build("AssayCounterweightCradle")
    T.cols.append(((tx0, ty0, zf), (tx1, ty1, zf + 1.1)))
    T.finish(collide=True)

    # stores in the casemates: powder-keg racks, shot pyramids, shot racks, crates; gunports in the scarp wall
    T = K.Tiered("stores")
    FP.keg_rack(T, "kegs_s", *VR(VW - 1.1, -9.4, VW - 0.05, -7.4), zf, along="y")
    FP.keg_rack(T, "kegs_n", *VR(VW - 1.1, 4.4, VW - 0.05, 6.4), zf, along="y")
    FP.shot_rack(T, *VR(VW - 0.9, -6.4, VW - 0.05, -4.6), zf, along="y")
    FP.shot_rack(T, *VR(VW - 0.9, 1.6, VW - 0.05, 3.4), zf, along="y")
    for k, (lx, lz) in enumerate(((6.0, -3.2), (6.4, 7.4), (3.2, -6.0), (3.2, 6.6))):
        FP.cannonball_pyramid(T, (VX(lx), VYz(lz), zf), layers=4)
    for k, (lx, lz, f) in enumerate(((5.4, -8.8, "e"), (6.1, -8.9, "e"), (5.6, 2.0, "e"), (5.2, 8.0, "n"))):
        K.crate(f"vault_crate_{k}", (VX(lx), VYz(lz), zf), size=(0.8, 0.6, 0.55), facing=f, wood=WOOD)
    for lz in (-8.0, -5.6, 2.6, 5.4, 7.6, -0.4):
        A.gunport(T, "y", VX(VW), 1, VYz(lz), zf + 1.5)
    # the brig: a cot, a bucket, a lantern, shackles
    gm, gl = T["mobile"], T["laptop"]
    mx0, my0, mx1, my1 = VR(4.6, MIRA[0], VW, MIRA[1])
    gm.box((mx0 + 0.2, my0 + 0.2, zf + 0.35), (mx0 + 2.1, my0 + 1.0, zf + 0.45), WOOD)
    for x in (mx0 + 0.25, mx0 + 2.05):
        for y in (my0 + 0.25, my0 + 0.95):
            gm.box((x - 0.03, y - 0.03, zf - 0.02), (x + 0.03, y + 0.03, zf + 0.35), WOOD)
    gm.box((mx0 + 0.3, my0 + 0.25, zf + 0.45), (mx0 + 2.0, my0 + 0.95, zf + 0.55), ("linen", "5a5e58"))
    A.cyl(gm, (mx1 - 1.2, my1 - 0.5, zf - 0.01), 0.16, 0.3, RUST, seg=8)
    for y in (my0 + 0.8, my0 + 1.6):
        gl.add(A.ring(0.06, 0.012, 8, 4), IRON, A.tr(mx0 + 0.03, y, zf + 1.4) @ A.ry(math.pi / 2))
    brig_lamp = FP.wall_lantern(T, (mx0 + 0.0, (my0 + my1) / 2, zf + 2.2), "e")
    T.cols += [((mx0, my0, zf), (mx0 + 2.2, my0 + 1.1, zf + 0.6))]
    T.finish(collide=True)
    # hanging lanterns along the gallery
    TL = K.Tiered("vault_lanterns")
    vlamps = [FP.hanging_lantern(TL, (XC, VYz(lz), zf + 4.4), 1.6) for lz in (-7.0, -1.2, 4.2)]
    vlamps.append(FP.hanging_lantern(TL, (VX(6.7), VYz(-5.6), zf + 3.9), 1.2))
    # B4-4: a lamp over the treasury door so the ringed disc reads at night
    door_lamp = FP.hanging_lantern(TL, (XC, VYz(7.0), zf + 4.3), 1.3)
    TL.finish(collide=False)
    for k, p in enumerate(vlamps):
        light(f"vault_lantern_{k}", p, [ZC], 5.5, 6.0, color="ffc070")
    # Laptop and up: Mobile's two point lights belong to the gallery and the assay end, not the empty brig
    light("brig_lantern", brig_lamp, [ZC], 3.0, 5.0, color="ffb060", min_tier="laptop")
    light("vault_door_lamp", door_lamp, [ZC], 6.5, 6.0, color="ffc070")
    K.bake_source("vault_door_wash", (XC, VYz(VN) - 0.4, zf + 2.8), color="ffc070", radius=4.5, strength=1.0, normal=(0, -1, 0), zone_ids=(ZC,))
    light("cistern_glint", (VX(-6.6), VYz(1.5), zf + 1.6), [ZC], 2.5, 6.0, color="8fc8e0", min_tier="laptop")
    # High/Ultra hero citadel spots over the assay balance table and through the brig's bars (bake=False)
    K.marker_light("citadel_assay_spot", "spot", (XC + 0.6, VYz(0.6), zf + 3.8), color="ffc878", intensity=30.0, distance=12.0,
                   zone_ids=[ZC], target=(XC + 2.3, VYz(2.2), zf + 0.6), angle_rad=0.75, cast_shadow=True, min_tier="ultra", bake=False)
    K.marker_light("citadel_casemate_spot", "spot", (XC - 5.2, VYz(-0.4), zf + 2.7), color="ffbc70", intensity=65.0, distance=14.0,
                   zone_ids=[ZC], target=(XC + 1.5, VYz(-0.4), zf), angle_rad=0.72, cast_shadow=True, min_tier="ultra", bake=False)

# ==================================================================================== markers
for zid, (pos, q) in ORIGINS.items():
    K.marker_origin(zid, pos, q)

K.marker_spawn(ZA, L(ZA, 0.0, 0.0, -6.5), 0.0)
K.marker_spawn(ZB, L(ZB, 0.0, 0.0, -11.2), 0.0)
K.marker_spawn(ZC, L(ZC, 0.0, 0.0, -7.8), 0.0)

# zone volumes (no overlaps): 7b = the cellhouse above its floor, 7c = the citadel and stair below it, 7a = the rest
SX0, SX1 = SHELL[0], SHELL[2]
Y_N = YC + 30.0
K.marker_zone(ZB, SX0, Y_DOOR, Z_TOP - 0.1, SX1, Y_N, 40.0)
K.marker_zone(ZC, SX0, YC - 3.0, -4.0, SX1, Y_N, Z_TOP - 0.1)
K.marker_zone(ZA, -90.0, -60.0, -10.0, 70.0, Y_DOOR, 60.0)
K.marker_zone(ZA, -90.0, Y_DOOR, -10.0, SX0, 140.0, 60.0)
K.marker_zone(ZA, SX1, Y_DOOR, -10.0, 70.0, 140.0, 60.0)
K.marker_zone(ZA, SX0, Y_N, -10.0, SX1, 140.0, 60.0)
K.marker_zone(ZA, SX0, Y_DOOR, -10.0, SX1, YC - 3.0, Z_TOP - 0.1)

# ------------------------------------------------------------------ hotspot overrides (all others use the origin transform)
# the beacon bark: the legacy anchor floated 5 m over the water; now at the dock's south-east corner, facing the light
K.marker_hotspot("hotspot_7a_lighthouse_sweep", ZA, (10.4, -10.2, 1.6), radius=4.0)
# the cellhouse door carries the powerhouse-side transition: moved from the powerhouse to the forecourt in front of the door
K.marker_hotspot("hotspot_7a_transition_cellhouse_broadway", ZA, (XC, SHELL[1] - 1.1, Z_TOP + 1.3))
# the citadel side of the floor hatch: on the stair under the grate
K.marker_hotspot("hotspot_7c_transition_cellhouse_broadway", ZC, (XC, STAIR_FOOT_Y - 11.5 * STAIR_RUN, Z_VAULT + 12 * 0.25 + 1.3))

# ------------------------------------------------------------------ camera overrides: legacy positions, re-aimed at their subjects
CAM_AIM = [
    (ZA, "node_7a_dock_landing", (0.0, 1.7, -8.2), (0.0, 4.0, 3.2)),
    (ZA, "node_7a_powerhouse_threshold", (0.0, 1.7, -1.6), (0.0, 6.0, 1.9)),
    (ZA, "node_7a_switchgear_hall", (0.0, 1.7, 3.4), (0.0, 5.3, 1.9)),
    (ZB, "node_7b_south_entry", (0.0, 1.7, -11.6), (XC, YC + 4.0, Z_TOP + 3.0)),
    (ZB, "node_7b_citadel_floor_grate", (0.0, 1.65, -1.8), (XC, YC + 0.4, Z_TOP + 0.1)),
    (ZB, "node_7b_times_square_clock", (0.0, 1.7, 10.6), (XC, TS_Y - 0.15, Z_TOP + 5.6)),
    # the legacy gallery-side position, aimed along the arcade at the masonry pier between the brig and the next arch
    # (4.2, 2.0, -3.15). The 1 mm offset matters: markers store the quaternion to 4 decimals, and the exact aim rounds
    # to 7e-5 rad of roll, over the engine's 1e-5 limit, which makes the node unusable in Classic.
    (ZC, "node_7c_casemate_arch_gallery", (3.6, 1.7, -0.8), L(ZC, 4.201, 2.001, -3.15)),
    (ZC, "node_7c_ladder_landing", (0.0, 1.7, -8.0), (XC, VYz(6.0), Z_VAULT + 1.9)),
    (ZC, "node_7c_dry_moat_bridge", (0.0, 1.7, -3.4), (XC, VYz(8.0), Z_VAULT + 1.8)),
    (ZC, "node_7c_assay_balance_table", (-2.2, 1.65, 0.4), L(ZC, -2.599, 1.097, 2.2)),
    (ZC, "node_7c_columbiad_triad_door", (0.0, 1.75, 4.8), L(ZC, 0.0, 2.6, 8.6)),
    (ZC, "node_7c_treasury_sanctum_alcove", (0.0, 1.7, 7.6), L(ZC, 0.0, 1.3, 10.6)),
]
for zid, node, legacy, aim in CAM_AIM:
    K.marker_camera(zid, node, L(zid, *legacy), aim)

# ------------------------------------------------------------------ material consolidation (draw calls)
# Parts default to their own tints; every (chunk, material, tier) is a draw call, so each tinted kind is snapped
# to the nearest entry of a short per-kind palette before export.
CANON = {
    "castIron": ["454c4e", "6a7470"], "concrete": ["8e8a82", "5e5f5c", "1c2024", "a8a296"],
    "paintedTimber": ["5f7468", "d8d2c0", "7a2a22", "2e3c4c"], "stucco": ["6a665e", "7e766a", "c9c0ae", "dcd8cc"],
    "redBrick": ["7a4a3c", "5e3428", "7a4638"], "varnishedWood": ["6a4a30"], "rustedSteel": ["6b4a38"], "foliage": ["4a5a36", "6a6a34"],
    "linen": ["8a8a7a", "5a5e58", "d8d4c4"], "leather": ["2a2420"], "porcelain": ["ece6d6"], "plaster": ["bcc2ae", "9ea694", "5a5650", "d6d0bc", "8c9a8e"],
    "sootBrick": ["3a3430"], "emissive": ["ffd6a0", "fff2c8", "b88a50", "36d39a", "2c3842", "d8a040"],
}


def _rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def _snap(kind, hx):
    pal = CANON[kind]
    if hx is None:
        return pal[0]
    c = _rgb(hx)
    return min(pal, key=lambda p: sum((a - b) ** 2 for a, b in zip(_rgb(p), c)))


for ob in bpy.data.objects:
    if ob.type != "MESH" or K._is_marker(ob.name):
        continue
    for i, m in enumerate(ob.data.materials):
        if m is None:
            continue
        parts = m.name.split(":")
        if parts[0] == "emissive":
            kind, hx = "emissive", parts[1]
            target = K.mat("emissive", _snap(kind, hx))
        elif parts[0] == "pbr" and parts[1] in CANON:
            kind, hx = parts[1], (parts[2] if len(parts) > 2 else None)
            target = K.mat(kind, _snap(kind, hx))
        else:
            continue
        if target.name != m.name:
            ob.data.materials[i] = target

if os.environ.get("ALC_FIND"):          # debug: ALC_FIND="x,y,z;x,y,z" (three.js coords) lists meshes with vertices near them
    for spec in os.environ["ALC_FIND"].split(";"):
        tx, ty, tz = (float(v) for v in spec.split(","))
        p = Vector((tx, -tz, ty))
        for ob in bpy.data.objects:
            if ob.type == "MESH" and not K._is_marker(ob.name):
                if any((ob.matrix_world @ v.co - p).length < 0.6 for v in ob.data.vertices):
                    print("[find]", spec, ob.name, [m.name for m in ob.data.materials], ob.get("sotgg_chunk"))

# S3 vertex colour: strata bands, dark cavities, a wet band above the bay and moss on the island rock and grass
O.outcrop((-18.0, 40.0), 75.0, dip_deg=14.0, dip_dir_deg=215.0, seed=7, bed=0.6)
print(f"[alcatraz] painted {O.paint(water_z=Z_SEA, seed=7)} rock and grass meshes")

K.export_level(LEVEL_ID)

if "--previews" in ARGS:
    nm = "PREVIEW_bay"
    me = bpy.data.meshes.new(nm)
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in ((-300, -300, Z_SEA), (300, -300, Z_SEA), (300, 300, Z_SEA), (-300, 300, Z_SEA))]
    bm.faces.new(vs)
    bm.to_mesh(me)
    bm.free()
    m = bpy.data.materials.new(nm + "_mat")
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.03, 0.06, 0.08, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.12
    me.materials.append(m)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(nm, me))
    PV = "level_7_alcatraz/"
    SHOTS = {
        "overview": ((40.0, -40.0, 45.0), (-20.0, 35.0, 4.0), 20),
        "dock": ((-6.0, -9.5, 1.7), (8.0, -2.0, 3.0), 18),
        "dock_to_powerhouse": ((0.0, -8.2, 1.7), (0.0, 4.0, 3.2), 18),
        "powerhouse": ((-2.0, 0.6, 1.7), (2.0, 7.0, 2.0), 16),
        "powerhouse_boiler": ((4.8, 3.0, 1.7), (9.0, 3.0, 1.8), 18),
        "powerhouse_west": ((2.0, 2.0, 1.7), (-8.0, 3.0, 1.6), 16),
        "road_l1": ((-15.0, 15.0, 4.2), (-34.0, 22.0, 4.0), 18),
        "road_l3": ((-14.0, 34.0, 8.5), (-40.0, 40.0, 9.0), 18),
        "forecourt": ((-38.5, 42.0, 10.6), (-32.0, 52.0, 13.0), 18),
        "parade": ((-50.0, 52.0, 10.6), (-50.0, 80.0, 10.0), 18),
        "broadway_south": ((XC, YC - 12.0, Z_TOP + 1.7), (XC, YC + 6.0, Z_TOP + 3.0), 16),
        "broadway_cells": ((XC + 0.6, YC - 4.0, Z_TOP + 1.6), (XC - 4.0, YC - 2.0, Z_TOP + 1.2), 16),
        "times_square": ((XC, YC + 9.0, Z_TOP + 1.7), (XC, TS_Y + 4.0, Z_TOP + 2.5), 16),
        "hatch": ((XC, YC - 3.2, Z_TOP + 1.7), (XC, YC + 1.0, Z_VAULT + 2.0), 16),
        "vault_from_stair": ((XC, VYz(-8.0), Z_VAULT + 1.7), (XC, VYz(8.0), Z_VAULT + 2.0), 16),
        "vault_door": ((XC, VYz(4.8), Z_VAULT + 1.75), (XC, VYz(8.6), Z_VAULT + 2.6), 18),
        "vault_cistern": ((VX(-3.0), VYz(-1.5), Z_VAULT + 1.7), (VX(-7.0), VYz(-4.0), Z_VAULT + 0.5), 16),
        "vault_casemates": ((VX(5.0), VYz(-9.0), Z_VAULT + 1.7), (VX(6.0), VYz(4.0), Z_VAULT + 1.0), 16),
    }
    only = [a.split("=", 1)[1] for a in ARGS if a.startswith("--only=")]
    for nm, (cam, tgt, lens) in SHOTS.items():
        if only and nm not in only[0].split(","):
            continue
        K.render_preview(PV + nm + ".png", cam, tgt, lens=lens, resolution=(960, 540), samples=16)

