"""level_4_fort_point: Fort Point, a Civil War brick fort under the great bridge (original layout).

Hosts zone_4a_fort_courtyard (parade courtyard, tier I casemates, sally port, the approach plaza,
the seawall promenade and the west stair tower), zone_4b_powder_magazine (the double-height
vaulted magazine hall at tier II and the east stair tower), zone_4c_barbette_roof (the gun deck
over all four ranges) and zone_4d_counterscarp_gallery (the hidden sea-wall gallery behind the
pivoting ashlar) as one continuous level (docs/specs/phase2-level-pipeline.md v1.1).

Blender authoring axes: +X east, +Y north (towards the strait and the bridge's south tower), +Z up.
Three.js / markers: three(x, y, z) = blender(x, z, -y), so the strait is three.js -Z.

Levels: gallery -2.40, courtyard / tier I 0.00, tier II 3.60, tier III 7.20, roof 10.80, tower caps
14.40. Water (engine plane) at -2.60. The tower stairs rise 0.15 m, the gallery stair 0.20 m.

Legacy staging (decision P4): every zone has an ORIGIN_ marker; legacy zone-local positions are
mapped with `L(zone, x, y, z)` and the matching objects are modelled there. Hand-off note:
docs/qa/phase4-fort-point-level-notes.md.

Run: tools/blender/build-level.sh level_4_fort_point [--previews] [--only=a,b]
"""

import contextlib
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import sotgg_kit as K  # noqa: E402
import fort_point_parts as F  # noqa: E402
import fort_point_clues as C  # noqa: E402
import sotgg_outdoor as O  # noqa: E402
from fort_point_parts import Op  # noqa: E402

LEVEL_ID = "level_4_fort_point"
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

Z4A, Z4B = "zone_4a_fort_courtyard", "zone_4b_powder_magazine"
Z4C, Z4D = "zone_4c_barbette_roof", "zone_4d_counterscarp_gallery"

ZD, Z0, Z2, Z3, ZR, ZT = -2.4, 0.0, 3.6, 7.2, 10.8, 14.4
ZW = -2.6                      # water plane (engine atmosphere)
PAR = 11.7                     # courtyard parapet top (0.9 m above the deck: you can see over it)
OPAR = 11.7                    # outer parapet top

# courtyard interior and wall lines
CX0, CX1, CY0, CY1 = -12.0, 12.0, -11.6, 11.2
FT = 0.8                       # courtyard face walls
OX0, OX1, OY0, OY1 = -18.6, 18.6, -18.0, 28.4   # outer faces
WIN, EIN, SIN, NIN = -17.4, 17.4, -16.8, 26.0   # inner faces of the outer walls

# zone origins: Blender position + yaw quarter turns (legacy zone-local three.js frame -> level)
ORIGINS = {
    Z4A: ((0.0, 0.0, Z0), 0),
    Z4B: ((0.3, 18.6, Z2), 0),
    Z4C: ((1.0, 17.9, ZR), 0),
    Z4D: ((9.8, 23.5, ZD), 3),
}


def L(zone, lx, ly, lz):
    """Legacy zone-local three.js point -> Blender world point (origin translation + quarter-turn yaw)."""
    (ox, oy, oz), q = ORIGINS[zone]
    th = q * math.pi / 2
    x = lx * math.cos(th) + lz * math.sin(th)
    z = -lx * math.sin(th) + lz * math.cos(th)
    return (ox + x, oy - z, oz + ly)


def LF(zone, lx, lz):
    p = L(zone, lx, 0.0, lz)
    return (p[0], p[1])


# ------------------------------------------------------------------ palette (every (chunk, material) is a Mobile draw call)
# the redBrick texture already averages 8a4a3c with 15 percent per-brick variation (texture-gen.ts), so the palette
# tint only warms or darkens it slightly (docs/11 B3-4): the old c27a5c multiplied the red in twice
BRICK = ("redBrick", "f4e8e0")
GRANITE = ("concrete", "aaa69c")    # dressed granite (the `rock` texture is for boulders)
PAVE = ("concrete", "8f8a80")       # gallery, passage and chamber floors
COURT_PAVE = ("paving", "8f8a80")   # dressed setts: parade courtyard, roof decks, plaza verges, promenade
BAY_FLOOR = ("concrete", "66625b")  # casemate floors: darker than the parade, so the roofed bays read as shade
BAY_BRICK = ("redBrick", "d9c4b8")  # casemate and sally-port brick (inside, out of the daylight)
WASH = ("stucco", "ddd5c6")          # whitewashed magazine and gallery walls (they reflect lantern light)
PLANK = ("woodFloor", "7a5a3c")      # magazine floor: timber, no sparks
IRON = "castIron"
ORANGE = ("castIron", "b4442a")      # the bridge's painted steel
OAK = ("varnishedWood", "6a4a32")
SHUTTER = ("paintedTimber", "56604c")
GRASS = ("grass", "6a7a4a")
LEAF = ("foliage", "3e5236")
LEAF_CARD = O.CARD_DARK
SEAROCK = ("rock", "6e6b64")
CONC = ("concrete", "b2ada3")
ASPHALT = "asphalt"
BRASS, COPPER = "brass", "copper"
GLOW_HEX = "ffc98a"
LAMP = ("lamp", GLOW_HEX)            # outdoor lamp glass: dim by day, lit at night

# ------------------------------------------------------------------ chunks
VIS = {
    "fort": [Z4A, Z4B, Z4C, Z4D],   # (4D: its seaward wall and the vestibule walls are fort walls) courtyard, facades, outer walls, roof decks, parapets, tower shells, roof guns
    "outside": [Z4A, Z4C],          # plaza, promenade, seawall, bluff, rocks, trees
    "bridge": [Z4A, Z4C],
    "bays": [Z4A],                  # tier I casemates and the sally port tunnel
    "towers": [Z4A, Z4B, Z4C],      # stair tower interiors
    "hall": [Z4B],                  # the magazine hall
    "vestibule": [Z4A, Z4D],        # behind the ashlar: seen from the courtyard through the open block
    "gallery": [Z4D],
    "gun": [Z4C],                   # the roof Columbiad's two story poses and its granite traverse ring
}


def part(chunk_id):
    return K.chunk(chunk_id, VIS[chunk_id])


@contextlib.contextmanager
def laptop_only():
    before = set(o.name for o in bpy.data.objects)
    yield
    for o in bpy.data.objects:
        if o.name not in before and o.type == "MESH" and not K._is_marker(o.name) and o.get("sotgg_tier") != "ultra":
            K.tier(o, "laptop")


K.reset_scene()

WARM = {"lantern": "ffb46b", "lamp": "ffbf80", "deep": "ff9a48",
        # pooled outdoor lamps: a less saturated warm, so the Mobile pool (a multiply into an 8-bit
        # frame buffer) clips towards white rather than shifting yellow-green at the lamp's foot
        "pool": "ffcc9c"}


def light(lid, pos, zones, intensity=4.0, distance=8.0, color=WARM["lantern"], min_tier="mobile", pool=None):
    """Point light marker. Outdoor lamps pass `pool` (ground pool, night-only; see sotgg_kit.marker_light)."""
    K.marker_light(lid, "point", tuple(pos), color=color, intensity=intensity, distance=distance, zone_ids=zones, min_tier=min_tier,
                   pool=pool)


def spot(lid, pos, target, zones, intensity=24.0, distance=16.0, color="d8e2f0", angle=0.6, shadow=True, min_tier="laptop"):
    K.marker_light(lid, "spot", pos, color=color, intensity=intensity, distance=distance, zone_ids=zones, target=target,
                   angle_rad=angle, cast_shadow=shadow, min_tier=min_tier)


def shutter_panels(g, axis, c_face, inward, ops, depth=0.22, mat=SHUTTER):
    """Closed timber shutters set `depth` back inside each window opening (they fill the opening's
    exact outline, so their edges meet the reveals face to face)."""
    M = F.wall_frame(axis, c_face)
    d0, d1 = (depth, depth + 0.06) if inward > 0 else (-depth - 0.06, -depth)
    for op in ops:
        if op.kind == "rect":
            poly = [(op.a0, op.sill), (op.a1, op.sill), (op.a1, op.head), (op.a0, op.head)]
        else:
            poly = [(op.a0, op.sill), (op.a1, op.sill)] + op.head_curve(op.segs)[::-1]
        g.prism(poly, (0, d0, 0), (1, 0, 0), (0, 0, 1), (0, d1 - d0, 0), mat, M)


def bars(g, axis, c_mid, ops, spacing=0.14, r=0.016, mat=IRON):
    """Vertical iron bars across window openings at wall depth `c_mid` (bars die into sill and head)."""
    M = F.wall_frame(axis, c_mid)
    for op in ops:
        n = max(2, int(op.w / spacing))
        for i in range(1, n):
            a = op.a0 + op.w * i / n
            top = op.head
            if op.kind != "rect":
                cz, R = op.circle()
                top = cz + math.sqrt(max(0.0, R * R - (a - op.cx) ** 2))
            g.box((a - r, -r, op.sill - 0.02), (a + r, r, top + 0.02), mat, M)
        g.box((op.a0, -r * 1.4, op.sill + (op.spring - op.sill) * 0.55), (op.a1, r * 1.4, op.sill + (op.spring - op.sill) * 0.55 + 0.035), mat, M)


# ======================================================================== courtyard faces (fort chunk)
# Openings shared by geometry, collision, shutters and rings.
N_TOWER_W = [Op(-8.5, -7.3, Z0, 2.75, "seg", rise=0.25, nav="wtower_door_ground"),
             Op(-9.7, -9.2, 5.0, 6.1, "arch", ring=False), Op(-9.7, -9.2, 8.6, 9.7, "arch", ring=False),
             Op(-10.3, -9.1, 12.0, 13.6, "arch")]
HALL_X = (-3.6, 0.3, 4.2)
N_MID = ([Op(-6.3, -4.9, Z0, 2.0, "rect", ring=False, nav="ashlar_door_sill"),
          Op(-3.4, -0.2, Z0, 3.0, "seg", rise=0.55, nav="bay_b1_door_arch"),
          Op(1.6, 4.8, Z0, 3.0, "seg", rise=0.55, nav="bay_b2_door_arch")]
         + [Op(c - 0.65, c + 0.65, 4.4, 6.35, "arch") for c in HALL_X]
         + [Op(c - 0.55, c + 0.55, 7.8, 9.3, "arch") for c in HALL_X])
N_TOWER_E = [Op(9.4, 10.6, Z0, 2.6, "seg", rise=0.25, passable=False),
             Op(10.9, 11.4, 5.0, 6.1, "arch", ring=False), Op(10.9, 11.4, 8.6, 9.7, "arch", ring=False),
             Op(9.1, 10.3, 12.0, 13.6, "arch")]
S_FACE = ([Op(-1.8, 1.8, Z0, 4.2, "arch", nav="sallyport_inner_arch")]
          + [Op(c - 0.6, c + 0.6, Z0, 2.6, "seg", rise=0.22, passable=False) for c in (-6.5, 6.5)]
          + [Op(c - 0.55, c + 0.55, 0.9, 2.4, "seg", rise=0.2) for c in (-9.6, -3.9, 3.9, 9.6)]
          + [Op(c - 0.6, c + 0.6, 4.5, 6.3, "arch") for c in (-9.6, -6.5, -3.9, 3.9, 6.5, 9.6)]
          + [Op(c - 0.5, c + 0.5, 8.0, 9.4, "arch") for c in (-9.6, -6.5, -3.9, 3.9, 6.5, 9.6)])
W_FACE = ([Op(-1.0, 2.0, Z0, 3.0, "seg", rise=0.55, nav="bay_w1_door_arch")]
          + [Op(c - 0.6, c + 0.6, Z0, 2.6, "seg", rise=0.22, passable=False) for c in (-7.6, 6.6)]
          + [Op(c - 0.55, c + 0.55, 0.9, 2.4, "seg", rise=0.2) for c in (-4.4, 4.0, 9.0)]
          + [Op(c - 0.6, c + 0.6, 4.5, 6.3, "arch") for c in (-7.6, -4.4, 0.5, 4.0, 7.6)]
          + [Op(c - 0.5, c + 0.5, 8.0, 9.4, "arch") for c in (-7.6, -4.4, 0.5, 4.0, 7.6)])
E_FACE = ([Op(-3.0, 0.0, Z0, 3.0, "seg", rise=0.55, nav="bay_e1_door_arch")]
          + [Op(c - 0.6, c + 0.6, Z0, 2.6, "seg", rise=0.22, passable=False) for c in (-7.6, 6.6)]
          + [Op(c - 0.55, c + 0.55, 0.9, 2.4, "seg", rise=0.2) for c in (-9.4, 2.6, 9.0)]
          + [Op(c - 0.6, c + 0.6, 4.5, 6.3, "arch") for c in (-7.6, -4.4, -1.5, 2.6, 7.6)]
          + [Op(c - 0.5, c + 0.5, 8.0, 9.4, "arch") for c in (-7.6, -4.4, -1.5, 2.6, 7.6)])


def windows(ops, z0=Z0):
    return [o for o in ops if not o.passable(z0) and o.sill > 0.3]


def closed_doors(ops, z0=Z0):
    return [o for o in ops if o._passable is False and o.sill <= z0 + 0.05]


with part("fort"):
    T = K.Tiered("court_faces")
    g, gl = T["mobile"], T["laptop"]
    BASE = [(0.62, GRANITE)]
    # north face: west tower front, the middle (ashlar, bays B1/B2, the hall windows), east tower front
    F.wall(g, "x", -12.8, -6.8, CY1, CY1 + FT, Z0, ZT, BRICK, N_TOWER_W, bands=BASE, col="court_n_wtower")
    F.wall(g, "x", -6.8, 7.4, CY1, CY1 + FT, Z0, PAR, BRICK, N_MID, bands=BASE, col="court_n")
    F.wall(g, "x", 7.4, 12.8, CY1, CY1 + FT, Z0, ZT, BRICK, N_TOWER_E, bands=BASE, col="court_n_etower")
    F.wall(g, "x", -12.8, 12.8, CY0 - FT, CY0, Z0, PAR, BRICK, S_FACE, bands=BASE, col="court_s")
    F.wall(g, "y", CY0, CY1, CX0 - FT, CX0, Z0, PAR, BRICK, W_FACE, bands=BASE, col="court_w")
    F.wall(g, "y", CY0, CY1, CX1, CX1 + FT, Z0, PAR, BRICK, E_FACE, bands=BASE, col="court_e")
    # granite voussoir rings, keystones, sills on the courtyard side
    for axis, face, sgn, ops in (("x", CY1, -1, N_TOWER_W + N_MID + N_TOWER_E), ("x", CY0, 1, S_FACE),
                                 ("y", CX0, 1, W_FACE), ("y", CX1, -1, E_FACE)):
        low = [o for o in ops if o.sill < 3.0]
        F.arch_rings(g, axis, face, sgn, low, GRANITE, width=0.28, gd=gl)
        F.arch_rings(gl, axis, face, sgn, [o for o in ops if o.sill >= 3.0], GRANITE, width=0.24)
        F.sill_trims(g, axis, face, sgn, low, GRANITE)
        F.sill_trims(gl, axis, face, sgn, [o for o in ops if o.sill >= 3.0], GRANITE)
    # string courses at the tier lines and a moulded coping (proud bands, cut at openings)
    for axis, face, sgn, a0, a1, ops in (("x", CY1, -1, CX0, CX1, N_TOWER_W + N_MID + N_TOWER_E), ("x", CY0, 1, CX0, CX1, S_FACE),
                                         ("y", CX0, 1, CY0, CY1, W_FACE), ("y", CX1, -1, CY0, CY1, E_FACE)):
        for zc in (Z2 - 0.12, Z3 - 0.12):
            F.face_band(g, axis, face, sgn, a0, a1, zc, zc + 0.24, GRANITE, ops, depth=0.06)
    # copings on top of the courtyard parapets (the towers carry their own cornice)
    for x0, y0, x1, y1 in ((-6.8, CY1 - 0.05, 7.4, CY1 + FT + 0.05), (-12.85, CY0 - FT - 0.05, 12.85, CY0 + 0.05),
                           (CX0 - FT - 0.05, CY0 + 0.05, CX0 + 0.05, CY1 - 0.05), (CX1 - 0.05, CY0 + 0.05, CX1 + FT + 0.05, CY1 - 0.05)):
        g.box((x0, y0, PAR), (x1, y1, PAR + 0.1), GRANITE, bevel=0.02, segments=1)
    # closed shutters in every courtyard window except the magazine hall's (barred, open to the hall)
    shutter_panels(g, "x", CY1, 1, windows(N_TOWER_W)[2:] + windows(N_TOWER_E)[2:])
    shutter_panels(g, "x", CY0, -1, windows(S_FACE))
    shutter_panels(g, "y", CX0, -1, windows(W_FACE))
    shutter_panels(g, "y", CX1, 1, windows(E_FACE))
    bars(g, "x", CY1 + FT / 2, windows(N_MID))
    bars(gl, "x", CY1 + 0.3, windows(N_TOWER_W)[:2] + windows(N_TOWER_E)[:2], spacing=0.16)
    T.finish(collide=False)
    # closed tier I store doors (static leaves, set back in their openings)
    for i, op in enumerate(closed_doors(S_FACE)):
        F.static_plank_leaf(f"court_s_door_{i}", (op.a0, CY0 - 0.25, Z0), (1, 0, 0), (0, 1, 0), op.w, op.spring - 0.01, collide=False)
    for i, op in enumerate(closed_doors(W_FACE)):
        F.static_plank_leaf(f"court_w_door_{i}", (CX0 - 0.25, op.a1, Z0), (0, -1, 0), (1, 0, 0), op.w, op.spring - 0.01, collide=False)
    for i, op in enumerate(closed_doors(E_FACE)):
        F.static_plank_leaf(f"court_e_door_{i}", (CX1 + 0.25, op.a0, Z0), (0, 1, 0), (-1, 0, 0), op.w, op.spring - 0.01, collide=False)
    op = closed_doors(N_TOWER_E)[0]
    F.static_plank_leaf("court_n_etower_door", (op.a1, CY1 + 0.25, Z0), (-1, 0, 0), (0, -1, 0), op.w, op.spring - 0.01, collide=False)
    T2 = K.Tiered("court_door_heads")
    F.head_infill(T2["mobile"], "x", CY0, -1, closed_doors(S_FACE), depth=0.25 - 0.086)
    F.head_infill(T2["mobile"], "y", CX0, -1, closed_doors(W_FACE), depth=0.25 - 0.086)
    F.head_infill(T2["mobile"], "y", CX1, 1, closed_doors(E_FACE), depth=0.25 - 0.086)
    F.head_infill(T2["mobile"], "x", CY1, 1, closed_doors(N_TOWER_E), depth=0.25 - 0.086)
    T2.finish(collide=False)

    # courtyard floor: flagged parade with a granite gutter border, partitioned (no stacked faces)
    G = K.Geo()
    for x0, x1 in ((CX0 + 0.45, -0.75), (0.75, CX1 - 0.45)):
        for y0, y1 in ((CY0 + 0.45, -1.75), (-0.25, CY1 - 0.45)):
            G.box((x0, y0, -0.3), (x1, y1, Z0), COURT_PAVE)
    G.box((-0.75, CY0 + 0.45, -0.3), (0.75, CY1 - 0.45, Z0), GRANITE)
    G.box((CX0 + 0.45, -1.75, -0.3), (-0.75, -0.25, Z0), GRANITE)
    G.box((0.75, -1.75, -0.3), (CX1 - 0.45, -0.25, Z0), GRANITE)
    for x0, y0, x1, y1 in ((CX0, CY0, CX1, CY0 + 0.45), (CX0, CY1 - 0.45, CX1, CY1), (CX0, CY0 + 0.45, CX0 + 0.45, CY1 - 0.45),
                           (CX1 - 0.45, CY0 + 0.45, CX1, CY1 - 0.45)):
        G.box((x0, y0, -0.3), (x1, y1, Z0), GRANITE)
    G.lathe([(0.0, 0.0), (0.62, 0.0), (0.62, 0.035), (0.0, 0.05)], (0.0, -1.0, Z0), IRON, segments=12)   # cistern cover
    G.build("court_floor")
    K.nav_box("courtyard", CX0, CY0, CX1, CY1, Z0)

# ======================================================================== outer walls (fort chunk)


def outer_wall(T, axis, a0, a1, c_in, c_out, z0, z1, through=(), blind=(), recess=0.6, col=None):
    """Scarp wall. `through` openings go right through (loopholes, vents, the sally port); a `blind`
    embrasure is cut through too but closed by an iron shutter set `recess` m in from the outer face
    (it fills the opening's exact outline, so nothing behind it can be seen)."""
    g, gl = T["mobile"], T["laptop"]
    out = 1 if c_out > c_in else -1
    lo_c, hi_c = sorted((c_in, c_out))
    F.wall(g, axis, a0, a1, lo_c, hi_c, z0, z1, BRICK, list(through) + list(blind), bands=[(0.0, GRANITE)], emit_nav=False,
           col=col)
    M = F.wall_frame(axis, c_out)
    for op in blind:
        d0, d1 = (-recess - 0.04, -recess) if out > 0 else (recess, recess + 0.04)
        poly = ([(op.a0, op.sill), (op.a1, op.sill), (op.a1, op.head), (op.a0, op.head)] if op.kind == "rect"
                else [(op.a0, op.sill), (op.a1, op.sill)] + op.head_curve(op.segs)[::-1])
        g.prism(poly, (0, d0, 0), (1, 0, 0), (0, 0, 1), (0, d1 - d0, 0), IRON, M)
    Mf = F.wall_frame(axis, lo_c)
    for op in through:
        if op.nav and op.passable(z0):
            lo, hi = K._aabb(Mf, op.a0, 0.0, 0.0, op.a1, hi_c - lo_c, 0.0)
            K.nav_box(op.nav, lo.x, lo.y, hi.x, hi.y, op.sill)
    big = [o for o in list(through) + list(blind) if o.w >= 2.0]
    F.arch_rings(g, axis, c_out, out, big, GRANITE, width=0.36, gd=gl)
    F.arch_rings(gl, axis, c_out, out, [o for o in list(through) + list(blind) if o.w < 2.0 and o.ring], GRANITE, width=0.26,
                 keystone=False, imposts=False)
    F.sill_trims(gl, axis, c_out, out, list(through) + list(blind), GRANITE)
    F.face_band(g, axis, c_out, out, a0 - (0.07 if axis == "x" else 0), a1 + (0.07 if axis == "x" else 0), ZR - 0.3, ZR - 0.05, GRANITE,
                list(through) + list(blind), depth=0.07)


GALLERY_LOOPS = [-8.8, -3.6, -1.2, 1.2, 3.6, 6.0]
CHAMBER_LOOPS = [9.2, 11.6, 14.0]
with part("fort"):
    T = K.Tiered("outer_walls")
    g, gl = T["mobile"], T["laptop"]
    loops = [Op(x - 0.24, x + 0.24, -1.55, -0.75, "seg", rise=0.1, ring=False) for x in GALLERY_LOOPS + CHAMBER_LOOPS]
    vents = [Op(x - 0.3, x + 0.3, 5.6, 6.8, "arch", ring=False) for x in (-3.0, 3.6)]
    n_blind = ([Op(x - 0.45, x + 0.45, 1.0, 2.1, "seg", rise=0.18) for x in (-15.0, -10.5, -6.0, 0.3, 6.6, 10.8, 15.0)]
               + [Op(x - 0.45, x + 0.45, 4.6, 5.7, "seg", rise=0.18) for x in (-15.0, -10.5, 10.8, 15.0)]
               + [Op(x - 0.45, x + 0.45, 8.2, 9.3, "seg", rise=0.18) for x in (-15.0, -10.5, 10.8, 15.0)])
    outer_wall(T, "x", OX0, OX1, NIN, OY1, -3.6, OPAR, through=loops + vents, blind=n_blind, col="outer_n")
    s_through = [Op(-1.8, 1.8, Z0, 4.2, "arch", nav="sallyport_outer_arch", passable=True)]
    s_blind = ([Op(x - 0.5, x + 0.5, 1.1, 2.4, "seg", rise=0.2) for x in (-14.0, -9.0, -5.0, 5.0, 9.0, 14.0)]
               + [Op(x - 0.5, x + 0.5, 4.7, 6.2, "arch") for x in (-14.0, -7.0, 7.0, 14.0)]
               + [Op(x - 0.45, x + 0.45, 8.3, 9.5, "arch") for x in (-9.0, 0.0, 9.0)])
    outer_wall(T, "x", OX0, OX1, SIN, OY0, -1.0, OPAR, through=s_through, blind=s_blind, col="outer_s")
    w_through = [Op(0.05, 0.95, 1.0, 2.0, "seg", rise=0.18)]          # bay W1 gun embrasure (open)
    w_blind = ([Op(y - 0.45, y + 0.45, 1.0, 2.1, "seg", rise=0.18) for y in (-12.0, -6.0, 6.0, 12.0, 18.0, 23.0)]
               + [Op(y - 0.45, y + 0.45, 4.6, 5.7, "seg", rise=0.18) for y in (-12.0, -6.0, 0.5, 6.0, 12.0, 18.0, 23.0)]
               + [Op(y - 0.45, y + 0.45, 8.2, 9.3, "seg", rise=0.18) for y in (-9.0, 3.0, 15.0)])
    outer_wall(T, "y", SIN, NIN, WIN, OX0, -2.0, OPAR, through=w_through, blind=w_blind, col="outer_w")
    e_through = [Op(-1.95, -1.05, 1.0, 2.0, "seg", rise=0.18)]        # bay E1 gun embrasure (open)
    e_blind = ([Op(y - 0.45, y + 0.45, 1.0, 2.1, "seg", rise=0.18) for y in (-12.0, -7.0, 4.0, 10.0, 16.0, 22.0)]
               + [Op(y - 0.45, y + 0.45, 4.6, 5.7, "seg", rise=0.18) for y in (-12.0, -6.0, 0.5, 6.0, 12.0, 18.0, 23.0)]
               + [Op(y - 0.45, y + 0.45, 8.2, 9.3, "seg", rise=0.18) for y in (-9.0, 3.0, 15.0)])
    outer_wall(T, "y", SIN, NIN, EIN, OX1, -3.6, OPAR, through=e_through, blind=e_blind, col="outer_e")
    # outer copings
    for x0, y0, x1, y1 in ((OX0 - 0.06, NIN, OX1 + 0.06, OY1 + 0.06), (OX0 - 0.06, OY0 - 0.06, OX1 + 0.06, SIN),
                           (OX0 - 0.06, SIN, WIN, NIN), (EIN, SIN, OX1 + 0.06, NIN)):
        g.box((x0, y0, OPAR), (x1, y1, OPAR + 0.12), GRANITE, bevel=0.02, segments=1)
    bars(g, "x", NIN + 0.4, vents, spacing=0.12)
    bars(gl, "x", OY1 - 0.3, loops, spacing=0.16)
    T.finish(collide=False)

    # roof decks (concrete, top at ZR) over every range
    G = K.Geo()
    for x0, y0, x1, y1 in ((WIN, 16.8, EIN, NIN), (-6.8, CY1 + FT, 7.4, 16.8), (WIN, SIN, CX0 - FT, 16.8), (CX1 + FT, SIN, EIN, 16.8),
                           (CX0 - FT, SIN, CX1 + FT, CY0 - FT)):
        G.box((x0, y0, ZR - 0.3), (x1, y1, ZR), COURT_PAVE)   # same setts as the parade: no extra draw call in the fort chunk
    # iron ammunition-hoist hatches let into the deck
    for x, y in ((-8.0, 24.0), (9.5, 24.0), (-15.1, -6.0), (15.1, 6.0)):
        G.box((x - 0.5, y - 0.4, ZR), (x + 0.5, y + 0.4, ZR + 0.014), IRON)
    G.build("roof_decks")
    for nm, (x0, y0, x1, y1) in (("roof_n", (WIN, 16.8, EIN, NIN)), ("roof_mid", (-6.8, CY1 + FT, 7.4, 16.8)),
                                 ("roof_w", (WIN, SIN, CX0 - FT, 16.8)), ("roof_e", (CX1 + FT, SIN, EIN, 16.8)),
                                 ("roof_s", (CX0 - FT, SIN, CX1 + FT, CY0 - FT))):
        K.nav_box(nm, x0, y0, x1, y1, ZR)

# ======================================================================== outer faces: dressing seen from the plaza, trail and seawall (fort chunk)
with part("fort"):
    T = K.Tiered("outer_dressing")
    g, gl = T["mobile"], T["laptop"]
    # granite string courses at the tier II and tier III floor lines on all four scarps (cut at the
    # sally port; they wrap the corners), so the outer faces read as three tiers, not one brick box
    for axis, face, sgn, a0, a1, ops in (("x", OY0, -1, OX0 - 0.06, OX1 + 0.06, s_through + s_blind),
                                         ("x", OY1, 1, OX0 - 0.06, OX1 + 0.06, loops + vents + n_blind),
                                         ("y", OX0, -1, OY0 - 0.06, OY1 + 0.06, w_through + w_blind),
                                         ("y", OX1, 1, OY0 - 0.06, OY1 + 0.06, e_through + e_blind)):
        for zc in (Z2 - 0.12, Z3 - 0.12):
            F.face_band(g, axis, face, sgn, a0, a1, zc, zc + 0.24, GRANITE, ops, depth=0.06, gap=0.12)
    # granite water table (docs/11 B3-10): 0.6 m high and 0.08 m proud on every scarp, cut at the sally port; the
    # scarps below it are flush granite (below grade or tide), the brick starts behind it. The x faces take
    # the corner squares, the y faces stop at the corner, so no two bands overlap.
    for axis, face, sgn, a0, a1, ops in (("x", OY0, -1, OX0 - 0.08, OX1 + 0.08, s_through + s_blind),
                                         ("x", OY1, 1, OX0 - 0.08, OX1 + 0.08, loops + vents + n_blind),
                                         ("y", OX0, -1, OY0, OY1, w_through + w_blind),
                                         ("y", OX1, 1, OY0, OY1, e_through + e_blind)):
        F.face_band(g, axis, face, sgn, a0, a1, Z0, Z0 + 0.6, GRANITE, ops, depth=0.08)
    # rain streaks under every window sill (vertex colour on a thin grid of the wall's own brick, Laptop)
    for si, (axis, face, sgn, ops) in enumerate((("x", OY0, -1, s_through + s_blind), ("x", OY1, 1, vents + n_blind),
                                                 ("y", OX0, -1, w_through + w_blind), ("y", OX1, 1, e_through + e_blind))):
        F.weather_streaks(gl, axis, face, sgn, ops, BRICK, seed=si + 1)
    # the sally port's dated granite tablet, a bronze plate on it (Laptop)
    g.box((-1.15, OY0 - 0.06, 5.0), (1.15, OY0, 5.75), GRANITE, bevel=0.015, segments=1)
    gl.box((-0.8, OY0 - 0.075, 5.17), (0.8, OY0 - 0.06, 5.58), BRASS)
    # bracket lanterns either side of the sally port
    sl = [F.wall_lantern(T, (x, OY0, 3.0), "s", glass=LAMP) for x in (-2.9, 2.9)]
    # Laptop: iron downpipes from the roof scuppers, with hoppers, brackets and shoes
    PIPE_OUT = 0.14
    for axis, face, sgn, at in (("x", OY0, -1, (-11.5, 11.5)), ("y", OX0, -1, (-2.5, 9.0, 21.0))):
        for a in at:
            def P(u, d, z):
                return (a + u, face + sgn * d, z) if axis == "x" else (face + sgn * d, a + u, z)
            px, py, _ = P(0.0, PIPE_OUT, 0.0)
            gl.lathe([(0.0, 0.0), (0.055, 0.0), (0.055, ZR - 0.75), (0.0, ZR - 0.75)], (px, py, 0.1), IRON, segments=6)
            for lo, hi in ((P(-0.17, 0.02, ZR - 0.95), P(0.17, 0.32, ZR - 0.65)), (P(-0.06, 0.0, ZR - 0.65), P(0.06, 0.1, ZR - 0.25)),
                           (P(-0.07, 0.02, 0.0), P(0.07, 0.34, 0.14))):
                gl.box(tuple(map(min, lo, hi)), tuple(map(max, lo, hi)), IRON)
            for zb in (1.6, 4.4, 6.6, 9.2):
                lo, hi = P(-0.08, 0.0, zb), P(0.08, PIPE_OUT, zb + 0.05)
                gl.box(tuple(map(min, lo, hi)), tuple(map(max, lo, hi)), IRON)
    T.finish(collide=False)
    for i, p in enumerate(sl):
        light(f"sallyport_outer_lantern_{i}", p, [Z4A], 6.0, 9.0, WARM["pool"], min_tier="laptop", pool=6.0)

# ======================================================================== stair towers
# W tower: x -12.8..-6.8, y 11.2..16.8 (interior -11.5..-7.3 / 12.0..16.2), climbs from the courtyard.
# E tower: x 7.4..12.8 (interior 7.9..12.1), starts at tier II from the magazine hall.
WT = (-11.5, 12.0, -7.3, 16.2)
ET = (7.9, 12.0, 12.1, 16.2)
WT_DOOR_Y = (12.1, 13.1)
with part("fort"):
    T = K.Tiered("tower_shells")
    g, gl = T["mobile"], T["laptop"]
    # west tower: west, north and east walls (the south wall is the courtyard face). The walls carry a
    # granite course under each upper doorway, which is that doorway's sill.
    TB = [(Z2 - 0.3, BRICK), (Z2, GRANITE), (ZR - 0.3, BRICK), (ZR, GRANITE)]
    F.wall(g, "y", CY1 + FT, 16.8, -12.8, WT[0], Z0, ZT - 0.05, BRICK, [], col="wtower_w")
    F.wall(g, "x", -12.8, -6.8, WT[3], 16.8, Z0, ZT - 0.05, BRICK, [Op(-10.2, -9.6, 12.0, 13.4, "arch", ring=False)], col="wtower_n")
    wt_e_ops = [Op(*WT_DOOR_Y, Z2, Z2 + 2.3, "rect", ring=False, passable=True),
                Op(*WT_DOOR_Y, ZR, ZR + 2.3, "rect", ring=False, passable=True),
                Op(14.0, 14.6, 8.2, 9.2, "arch", ring=False)]
    F.wall(g, "y", CY1 + FT, WT[3], WT[2], -6.8, Z0, ZT - 0.05, BRICK, wt_e_ops, bands=TB, col="wtower_e")
    # east tower
    et_w_ops = [Op(*WT_DOOR_Y, Z2, Z2 + 2.5, "seg", rise=0.2, ring=False, passable=True),
                Op(*WT_DOOR_Y, ZR, ZR + 2.3, "rect", ring=False, passable=True),
                Op(14.0, 14.6, 8.2, 9.2, "arch", ring=False)]
    F.wall(g, "y", CY1 + FT, ET[3], 7.4, ET[0], Z2 - 0.3, ZT - 0.05, BRICK, et_w_ops, bands=TB[1:], col="etower_w")
    F.wall(g, "y", CY1 + FT, 16.8, ET[2], 12.8, Z0, ZT - 0.05, BRICK, [Op(13.4, 14.0, 5.0, 6.1, "arch", ring=False)], col="etower_e")
    F.wall(g, "x", 7.4, 12.8, ET[3], 16.8, Z0, ZT - 0.05, BRICK, [Op(9.6, 10.2, 12.0, 13.4, "arch", ring=False)], col="etower_n")
    # cornice ring (proud on the three outer faces and the courtyard face), brick cap, granite coping
    for x0, x1 in ((-12.8, -6.8), (7.4, 12.8)):
        for lo, hi in (((x0 - 0.12, CY1 - 0.12), (x1 + 0.12, CY1 + 0.1)), ((x0 - 0.12, 16.7), (x1 + 0.12, 16.92)),
                       ((x0 - 0.12, CY1 + 0.1), (x0 + 0.1, 16.7)), ((x1 - 0.1, CY1 + 0.1), (x1 + 0.12, 16.7))):
            g.box((lo[0], lo[1], ZT - 0.35), (hi[0], hi[1], ZT - 0.05), GRANITE)
        g.box((x0 - 0.05, CY1 - 0.05, ZT - 0.05), (x1 + 0.05, 16.8 + 0.05, ZT + 0.25), BRICK)
        g.box((x0 - 0.1, CY1 - 0.1, ZT + 0.25), (x1 + 0.1, 16.8 + 0.1, ZT + 0.37), GRANITE, bevel=0.02, segments=1)
    T.finish(collide=False)

with part("towers"):
    T = K.Tiered("tower_stairs")
    g, gl = T["mobile"], T["laptop"]
    WH = F.spiral_tower_stair(g, gl, "wtower", *WT, Z0, 3, "se", GRANITE, core_mat=BRICK, core_top=ZT - 0.4)
    EH = F.spiral_tower_stair(g, gl, "etower", *ET, Z2, 2, "sw", GRANITE, core_mat=BRICK, core_top=ZT - 0.4)
    # tower ceilings under the caps, and the floor of the east tower's dead base
    g.box((WT[0], WT[1], ZT - 0.4), (WT[2], WT[3], ZT - 0.05), BRICK)
    g.box((ET[0], ET[1], ZT - 0.4), (ET[2], ET[3], ZT - 0.05), BRICK)
    g.box((ET[0], ET[1], Z2 - 0.75), (ET[2], ET[3], Z2 - 0.45), GRANITE)
    # doorway supports (the sills themselves are the walls' granite courses or threshold slabs)
    for nm, (x0, x1), z in (("wtower_door_t2", (WT[2], -6.8), Z2), ("wtower_door_roof", (WT[2], -6.8), ZR),
                            ("etower_door_roof", (7.4, ET[0]), ZR), ("hall_door_w_sill", (-6.8, -6.3), Z2),
                            ("etower_arch_sill", (6.9, ET[0]), Z2)):
        K.nav_box(nm, x0, WT_DOOR_Y[0], x1, WT_DOOR_Y[1], z)
    # lanterns on the core at every landing: the towers are never dark
    # lanterns on the outer walls over the NE and SW landings of every revolution: never dark
    lamps = []
    for (x0, y0, x1, y1), H, revs, tag in ((WT, WH, 3, "w"), (ET, EH, 2, "e")):
        for r in range(revs):
            lamps.append((tag, r, "ne", F.wall_lantern(T, (x1, y1 - 0.6, H["ne"][r] + 2.0), "w", reach=0.22)))
            lamps.append((tag, r, "sw", F.wall_lantern(T, (x0, y0 + 0.6, H["sw"][r if tag == "e" else r] + 2.0), "e", reach=0.22)))
    T.finish(collide=False)
    for tag, r, c, p in lamps:
        zones = [Z4A] if tag == "w" else [Z4B]
        if (tag == "w" and r == 2) or (tag == "e" and r == 1):
            zones = zones + [Z4C]
        light(f"{tag}tower_lamp_{r}_{c}", p, zones, 3.2, 6.0, WARM["lamp"])

# ======================================================================== tier I casemate bays and the sally port (bays chunk)
with part("bays"):
    T = K.Tiered("bays")
    g, gl = T["mobile"], T["laptop"]
    BAYS_N = {"b1": (-3.9, 0.3), "b2": (1.1, 5.3)}
    BY0, BY1 = CY1 + FT, 17.2
    for nm, (x0, x1) in BAYS_N.items():
        g.box((x0, BY0, -0.3), (x1, BY1, Z0), BAY_FLOOR)
        K.nav_box(f"bay_{nm}", x0, BY0, x1, BY1, Z0)
        F.vault(g, "y", BY0, BY1, x0, x1, 2.3, 0.9, Z2 - 0.3, BAY_BRICK, course_uv=True)
        F.ribs(g, "y", [BY0 + 1.6, BY0 + 3.4], x0, x1, 2.3, 0.9, GRANITE, width=0.3, drop=0.08, course_uv=True)
    F.wall(g, "y", BY0, 17.8, -4.6, -3.9, Z0, Z2 - 0.3, BAY_BRICK, [], col="bay_b1_w")
    F.wall(g, "y", BY0, 17.8, 0.3, 1.1, Z0, Z2 - 0.3, BAY_BRICK, [], col="bay_b12")
    F.wall(g, "y", BY0, 17.8, 5.3, 7.4, Z0, Z2 - 0.3, BAY_BRICK, [], col="bay_b2_e")
    back = [Op(-3.4, -0.2, 0.4, 2.9, "seg", rise=0.5), Op(1.6, 4.8, 0.4, 2.9, "seg", rise=0.5)]
    F.wall(g, "x", -4.6, 7.4, BY1, 17.8, Z0, Z2 - 0.3, BAY_BRICK, [], col="bay_back")
    F.arch_rings(g, "x", BY1, -1, back, GRANITE, width=0.26, keystone=False, imposts=False)
    # W1 and E1 in the side ranges (their back walls are the outer walls, with open embrasures)
    for nm, (y0, y1), (x0, x1) in (("w1", (-1.6, 2.6), (WIN, CX0 - FT)), ("e1", (-3.6, 0.6), (CX1 + FT, EIN))):
        g.box((x0, y0, -0.3), (x1, y1, Z0), BAY_FLOOR)
        K.nav_box(f"bay_{nm}", x0, y0, x1, y1, Z0)
        F.vault(g, "x", x0, x1, y0, y1, 2.3, 0.9, Z2 - 0.3, BAY_BRICK, course_uv=True)
        F.ribs(g, "x", [(x0 + x1) / 2], y0, y1, 2.3, 0.9, GRANITE, width=0.3, drop=0.08, course_uv=True)
        F.wall(g, "x", x0, x1, y0 - 0.7, y0, Z0, Z2 - 0.3, BAY_BRICK, [], col=f"bay_{nm}_s")
        F.wall(g, "x", x0, x1, y1, y1 + 0.7, Z0, Z2 - 0.3, BAY_BRICK, [], col=f"bay_{nm}_n")
    # sally port tunnel
    g.box((-1.8, SIN, -0.3), (1.8, CY0 - FT, Z0), GRANITE)
    K.nav_box("sallyport", -1.8, SIN, 1.8, CY0 - FT, Z0)
    for x0, x1 in ((-2.4, -1.8), (1.8, 2.4)):
        F.wall(g, "y", SIN, CY0 - FT, x0, x1, Z0, 4.6, BAY_BRICK, [], bands=[(0.62, GRANITE)], col=f"sallyport_wall_{'w' if x0 < 0 else 'e'}")
    F.vault(g, "y", SIN, CY0 - FT, -1.8, 1.8, 2.4, 1.8, 4.6, BAY_BRICK, course_uv=True)
    F.ribs(g, "y", [SIN + 0.4, CY0 - FT - 0.4], -1.8, 1.8, 2.4, 1.8, GRANITE, width=0.4, drop=0.1, course_uv=True)
    # the oak gates, thrown open against the tunnel walls
    for sx in (-1, 1):
        M = F._tr(sx * 1.62, CY0 - FT - 0.04, 0.01) @ F._rz(-math.pi / 2)
        if sx > 0:
            M = M @ F.Matrix.Diagonal((1.0, -1.0, 1.0, 1.0))
        gg, studs = K.Geo(), K.Geo()
        F.plank_leaf(gg, 1.76, 2.95, 0.12, OAK, IRON, studs=studs)
        C.gate_studs(studs, 1.76, 2.95, 0.12)
        side = "w" if sx < 0 else "e"
        for leaf in (gg.build(f"sallyport_gate_{side}", matrix_world=M),
                     studs.build(f"sallyport_gate_studs_{side}", tier="laptop", matrix_world=M)):
            if sx > 0:
                leaf.data.flip_normals()   # the mirrored matrix turns the faces inside out when they are merged
    bpts = [F.hanging_lantern(T, (0.0, (SIN + CY0 - FT) / 2, 4.2), 0.9, glass=LAMP)]
    T.finish(collide=False)
    light("sallyport_lantern", bpts[0], [Z4A], 4.0, 8.0, WARM["pool"], pool=3.6)

# ======================================================================== 4d vestibule (seen from the courtyard through the ashlar)
VX0, VX1 = -6.8, -4.6          # vestibule interior
SX0, SX1 = -6.4, -4.8          # stair and passage
with part("vestibule"):
    T = K.Tiered("vestibule")
    g, gl = T["mobile"], T["laptop"]
    g.box((VX0, CY1 + FT, -0.45), (VX1, 13.8, Z0), GRANITE)
    K.nav_box("vestibule", VX0, CY1 + FT, VX1, 13.8, Z0)
    F.vault(g, "y", CY1 + FT, 13.8, VX0, VX1, 2.0, 0.6, Z2 - 0.3, WASH, course_uv=True)
    g.box((VX0, 13.75, 2.0), (VX1, 13.8, Z2 - 0.3), WASH)            # tympanum over the stair head
    # side walls: the vault block only fills above the springing, so the vestibule was open to the
    # void on both sides (rendered as an unshaded white plane). Close them with whitewashed walls.
    F.wall(g, "y", CY1 + FT - 0.2, 13.8, VX0 - 0.4, VX0 + 0.012, -0.4, Z2 - 0.3, WASH, [], col="vestibule_w")
    F.wall(g, "y", CY1 + FT - 0.2, 13.8, VX1 - 0.012, VX1 + 0.4, -0.4, Z2 - 0.3, WASH, [], col="vestibule_e")
    # the stair down (12 treads of 0.20 m, tread 12 flush with the vestibule)
    F.flight(g, "gallery_stair", SX0, 13.8, SX1, 17.4, "s", ZD, Z0, 12, GRANITE, thick=0.5)
    for x0, x1 in ((VX0, SX0), (SX1, VX1)):
        g.box((x0, 13.8, ZD - 0.3), (x1, 17.4, Z0 + 2.6), WASH)
        K.col_box(f"gallery_stair_side_{'w' if x0 < -6 else 'e'}", x0, 13.8, ZD, x1, 17.4, Z0 + 2.6)
    # sloped soffit 2.6 m above the treads
    g.prism([(13.8, 2.6), (17.4, 2.6 - 2.4), (17.4, 2.6 - 2.4 + 0.4), (13.8, 3.0)], (SX0, 0, 0), (0, 1, 0), (0, 0, 1), (SX1 - SX0, 0, 0), WASH)
    vl = F.wall_lantern(T, (VX0, 12.9, 1.95), "e", reach=0.22)
    T.finish(collide=False)
    light("vestibule_lantern", vl, [Z4D, Z4A], 3.0, 6.0, WARM["lamp"])

# ======================================================================== 4d counterscarp gallery and reliquary chamber (gallery chunk)
GY0, GY1 = 23.2, NIN          # gallery
GX0 = -10.0
CHX0, CHX1, CHY0, CHY1 = 7.2, 16.8, 21.0, NIN
with part("gallery"):
    T = K.Tiered("gallery")
    g, gl = T["mobile"], T["laptop"]
    # landing at the stair foot and the passage north to the gallery
    g.box((SX0, 17.4, ZD - 0.3), (SX1, GY0 - 0.6, ZD), PAVE)
    K.nav_box("gallery_landing", SX0, 17.4, SX1, GY0, ZD)
    F.wall(g, "y", 17.4, GY0 - 0.6, SX0 - 0.4, SX0, ZD, Z0 + 0.6, BRICK, [], col="passage_w")
    F.wall(g, "y", 17.4, GY0 - 0.6, SX1, SX1 + 0.2, ZD, Z0 + 0.6, BRICK, [], col="passage_e")
    F.vault(g, "y", 17.4, GY0 - 0.6, SX0, SX1, ZD + 1.8, 0.8, Z0 + 0.6, WASH, course_uv=True)
    # gallery floor with a granite drain channel down the middle, partitioned
    g.box((GX0, GY0, ZD - 0.3), (CHX0, GY0 + 1.2, ZD), PAVE)
    g.box((GX0, GY0 + 1.2, ZD - 0.3), (CHX0, GY0 + 1.6, ZD), GRANITE)
    g.box((GX0, GY0 + 1.6, ZD - 0.3), (CHX0, GY1, ZD), PAVE)
    K.nav_box("gallery", GX0, GY0, CHX0, GY1, ZD)
    gall_s = [Op(SX0, SX1, ZD, ZD + 2.3, "seg", rise=0.4, ring=False)]
    F.wall(g, "x", GX0 - 0.6, CHX0, GY0 - 0.6, GY0, ZD, Z0 + 1.0, WASH, gall_s, bands=[(ZD + 0.5, BRICK)], col="gallery_s")
    F.wall(g, "y", GY0, GY1, GX0 - 0.6, GX0, ZD, Z0 + 1.0, WASH, [], bands=[(ZD + 0.5, BRICK)], col="gallery_w_end")
    F.vault(g, "x", GX0, CHX0, GY0, GY1, ZD + 1.6, 1.4, Z0 + 1.0, WASH, course_uv=True)
    F.ribs(g, "x", [-7.0, -2.4, 2.4, CHX0 - 0.25], GY0, GY1, ZD + 1.6, 1.4, BRICK, width=0.32, drop=0.08, course_uv=True)
    # collapse at the west end: a rubble spill over the drain (not walkable: a solid)
    for i, (x, y, s) in enumerate(((-9.4, 24.4, 0.6), (-9.0, 25.3, 0.45), (-8.6, 24.0, 0.35), (-9.6, 25.5, 0.4))):
        O.rock(g, (x, y, ZD + 0.1 * s), (s * 0.8, s * 0.65, s * 0.75), BRICK, seed=40 + i, subdiv=1, rough=0.34)
    K.col_box("gallery_rubble", GX0, GY0, ZD, -8.1, GY1, ZD + 0.9)
    # reliquary chamber
    g.box((CHX0, CHY0, ZD - 0.3), (CHX1, CHY1, ZD), PAVE)
    K.nav_box("chamber", CHX0, CHY0, CHX1, CHY1, ZD)
    F.wall(g, "x", CHX0 - 0.6, CHX1 + 0.6, CHY0 - 0.6, CHY0, ZD, Z0 + 1.0, WASH, [], bands=[(ZD + 0.5, BRICK)], col="chamber_s")
    F.wall(g, "y", CHY0, GY0 - 0.6, CHX0 - 0.6, CHX0, ZD, Z0 + 1.0, WASH, [], bands=[(ZD + 0.5, BRICK)], col="chamber_w")
    niche = [Op(22.6, 24.4, ZD + 0.9, ZD + 2.6, "arch")]
    F.wall(g, "y", CHY0, CHY1, CHX1, CHX1 + 0.3, ZD, Z0 + 1.0, WASH, niche, bands=[(ZD + 0.5, BRICK)], col="chamber_e_face")
    F.wall(g, "y", CHY0, CHY1, CHX1 + 0.3, EIN, ZD, Z0 + 1.0, WASH, [], bands=[(ZD + 0.5, BRICK)], col="chamber_e")
    g.box((CHX1 + 0.288, 22.6, ZD + 0.9), (CHX1 + 0.3, 24.4, ZD + 2.6), ("castIron", "6a6c70"))   # lead lining
    F.arch_rings(g, "y", CHX1, -1, niche, GRANITE, width=0.22)
    F.vault(g, "x", CHX0, CHX1, CHY0, CHY1, ZD + 2.0, 1.2, Z0 + 1.0, WASH, course_uv=True)
    F.ribs(g, "x", [CHX0 + 0.25, 12.0, CHX1 - 0.25], CHY0, CHY1, ZD + 2.0, 1.2, BRICK, width=0.34, drop=0.08, course_uv=True)
    # legacy staging: reliquary pedestal (local 0, -5.5) and the harbour-mine junction box (local 1.75, -1.7)
    px, py = LF(Z4D, 0.0, -5.5)
    F.reliquary_niche(T, (px, py, ZD), "w", GRANITE, plate_front=True)   # the War Department plate faces the visitor
    jx, jy = LF(Z4D, 1.75, -1.7)
    F.junction_box(T, (jx, CHY0 + 0.01, ZD), "n")
    F.sea_mine(T, (9.4, 22.0, ZD))
    F.plank_table(T, (13.6, 25.3, ZD), (1.6, 0.8), "s")
    g.box((13.2, 25.1, ZD + 0.8), (14.1, 25.6, ZD + 0.81), ("linen", "d8ccb0"))                     # tide chart
    F.shot_rack(T, CHX0 + 0.2, CHY1 - 0.55, CHX0 + 1.8, CHY1 - 0.05, ZD, along="x")
    F.ladder(g, (CHX1 - 0.4, 21.6, ZD), (CHX1 - 0.02, 21.6, ZD + 2.3))
    K.crate("gallery_crate_0", (-6.6, 25.4, ZD), size=(0.7, 0.55, 0.5), wood=OAK, facing=6.0)
    K.crate("gallery_crate_1", (-6.6, 25.4, ZD + 0.5), size=(0.5, 0.45, 0.4), wood=OAK, facing=-10.0)
    for i, x in enumerate((3.0, 3.6)):
        F.powder_keg(g, (x, 25.55, ZD), r=0.26, h=0.7, wood=OAK, hoop=IRON, gl=gl, stave_uv=True)
    K.col_box("gallery_kegs", 2.7, 25.25, ZD, 3.9, 25.85, ZD + 0.72)
    # cable run from the junction box along the south wall to the gallery (gutta-percha on iron hooks)
    for x0, x1 in ((CHX0, jx - 0.5),):
        g.box((x0, CHY0 + 0.02, ZD + 1.25), (x1, CHY0 + 0.08, ZD + 1.31), ("leather", "2a2420"))
    # the bar stands 0.12 m off the wall on wrought-iron brackets every ~1.5 m (ends included), with fire buckets hung from it
    bx0, bx1 = GX0 + 2.0, CHX0 - 0.6
    gl.box((bx0, GY0 + 0.12, ZD + 1.3), (bx1, GY0 + 0.18, ZD + 1.36), ("leather", "2a2420"))
    nbr = int(math.ceil((bx1 - bx0) / 1.5)) + 1
    for i in range(nbr):
        bx = bx0 + 0.08 + (bx1 - bx0 - 0.16) * i / (nbr - 1)
        gl.box((bx - 0.03, GY0 - 0.02, ZD + 1.28), (bx + 0.03, GY0 + 0.19, ZD + 1.38), IRON)         # arm from the wall to the bar
        gl.box((bx - 0.03, GY0 + 0.06, ZD + 1.18), (bx + 0.03, GY0 + 0.09, ZD + 1.28), IRON)         # drop strut
    for bkx in (-5.0, -2.0, 1.0, 4.0):
        gl.box((bkx - 0.012, GY0 + 0.147, ZD + 1.22), (bkx + 0.012, GY0 + 0.153, ZD + 1.3), IRON)    # bail
        gl.lathe([(0.0, 0.0), (0.11, 0.0), (0.13, 0.3), (0.0, 0.3)], (bkx, GY0 + 0.15, ZD + 0.94), ("leather", "5a3020"), segments=8)
    # lanterns: the old gallery was too dim, so every 4-5 m a lantern, and two in the chamber
    gpts = [F.wall_lantern(T, (x, GY0, ZD + 1.9), "n", reach=0.22) for x in (-7.6, -3.0, 1.6, 5.4)]
    cpts = [F.wall_lantern(T, (x, CHY0, ZD + 1.95), "n", reach=0.22) for x in (8.6, 14.0)]
    lpt = F.hanging_lantern(T, (-5.6, 18.6, Z0 + 0.15), 0.6)
    T.finish(collide=False)
    light("gallery_landing", lpt, [Z4D], 3.2, 6.0, WARM["lamp"])
    for i, p in enumerate(gpts):
        light(f"gallery_lantern_{i}", p, [Z4D], 3.6, 6.5, WARM["lamp"])
    for i, p in enumerate(cpts):
        light(f"chamber_lantern_{i}", p, [Z4D], 4.2, 7.0, WARM["lamp"])
    spot("chamber_niche", (12.0, 23.5, Z0 + 0.6), (15.3, 23.5, ZD + 1.1), [Z4D], intensity=10.0, distance=8.0, color="ffd2a0",
         angle=0.5, shadow=True)

# ======================================================================== 4b magazine hall (hall chunk)
HX0, HX1, HY0, HY1 = -6.3, 6.9, CY1 + FT, NIN
GRATE_Y0, GRATE_Y1 = 20.75, 21.25
with part("hall"):
    T = K.Tiered("hall")
    g, gl = T["mobile"], T["laptop"]
    g.box((HX0, HY0, Z2 - 0.3), (HX1, GRATE_Y0, Z2), PLANK)
    g.box((HX0, GRATE_Y1, Z2 - 0.3), (HX1, HY1, Z2), PLANK)
    K.nav_box("hall_gallery", HX0, HY0, HX1, GRATE_Y0, Z2)
    K.nav_box("hall_chamber", HX0, GRATE_Y1, HX1, HY1, Z2)
    # side walls (whitewashed, a tarred brick dado), the cross wall with the munition grate
    hw_ops = [Op(*WT_DOOR_Y, Z2, Z2 + 2.3, "rect", ring=False)]
    F.wall(g, "y", HY0, HY1, -6.8, HX0, Z2, ZR - 0.3, WASH, hw_ops, bands=[(Z2 + 0.9, BRICK)], col="hall_w")
    he_ops = [Op(*WT_DOOR_Y, Z2, Z2 + 2.5, "seg", rise=0.2, ring=False)]
    F.wall(g, "y", HY0, HY1, HX1, 7.4, Z2, ZR - 0.3, WASH, he_ops, bands=[(Z2 + 0.9, BRICK)], col="hall_e")
    gx0, gx1 = LF(Z4B, -1.8, 0.0)[0], LF(Z4B, 1.8, 0.0)[0]
    cross = [Op(gx0, gx1, Z2, Z2 + 2.9, "seg", rise=0.6, ring=False, nav="hall_grate_sill"), Op(0.05, 0.55, Z2 + 3.1, Z2 + 3.55, "rect", ring=False)]
    F.wall(g, "x", HX0, HX1, GRATE_Y0, GRATE_Y1, Z2, 9.9, BRICK, cross, col="hall_cross")
    F.arch_rings(g, "x", GRATE_Y0, -1, cross[:1], GRANITE, width=0.3)
    # grate frame (the leaves and the drop bar are React props: they slam shut in the trap)
    g.box((gx0, GRATE_Y0 - 0.12, Z2 + 0.004), (gx0 + 0.1, GRATE_Y0 + 0.08, Z2 + 2.3), IRON)
    g.box((gx1 - 0.1, GRATE_Y0 - 0.12, Z2 + 0.004), (gx1, GRATE_Y0 + 0.08, Z2 + 2.3), IRON)
    for px0 in (gx0, gx1 - 0.1):
        K.col_box(f"grate_post_{'w' if px0 == gx0 else 'e'}_4b", px0, GRATE_Y0 - 0.12, Z2, px0 + 0.1, GRATE_Y0 + 0.08, Z2 + 2.9)
    # kit door for the trap: a 0.06 m solid across the whole opening, in the plane of the React leaves (the
    # only grate anyone sees). The door starts open; closing it makes the solid block the player. The door
    # needs a node in the glb, so it is a short iron pivot sealed inside the cross wall, west of the opening,
    # both where it rests (open: slid east) and where the shut pose puts it.
    gy = GRATE_Y0 - 0.18 - 0.03
    slide = gx1 - gx0 + 0.3
    pivot_x = gx0 - 0.4 - slide
    gk = K.Geo()
    gk.box((pivot_x - 0.015, (GRATE_Y0 + GRATE_Y1) / 2 - 0.015, Z2 + 0.6), (pivot_x + 0.015, (GRATE_Y0 + GRATE_Y1) / 2 + 0.015, Z2 + 0.72), IRON)
    gobj = gk.build("DOOR_magazine_grate_4b")
    gobj["sotgg_door_id"] = "magazine_grate_4b"
    gobj["sotgg_from_zone"] = Z4B
    gobj["sotgg_to_zone"] = Z4B
    gobj["sotgg_motion"] = "slide"
    gobj["sotgg_slide_offset"] = [slide, 0.0, 0.0]
    gobj["sotgg_starts_open"] = True
    gobj["sotgg_solid_id"] = "door_magazine_grate_4b"
    K.col_box("door_magazine_grate_4b", gx0 + 0.1, gy - 0.03, Z2, gx1 - 0.1, gy + 0.03, Z2 + 2.9)
    for gx in (gx0 - 0.25, gx1 + 0.12):
        g.box((gx, GRATE_Y0 - 0.06, Z2 + 1.05), (gx + 0.13, GRATE_Y0 - 0.012, Z2 + 1.2), IRON)      # drop-bar keepers
    # the vault: a 13.2 m segmental barrel of brick on transverse granite ribs
    F.vault(g, "y", HY0, HY1, HX0, HX1, 6.4, 3.4, ZR - 0.3, BRICK, segs=16, course_uv=True)
    F.ribs(g, "y", [14.4, 17.6, 23.8], HX0, HX1, 6.4, 3.4, GRANITE, width=0.42, drop=0.1, segs=16, course_uv=True)
    # legacy staging (zone-local, origin (0.3, 18.6), yaw 0)
    bx, by = LF(Z4B, -2.85, -4.9)
    F.workbench_copper(T, (bx, by, Z2), "s", size=(2.1, 1.0), dressing=False)   # the escape kit is a story node
    C.rig_kit(Z2 + 0.96)
    C.drop_bar_scuffs(GRATE_Y0)
    # the ringbolt outside, above the embrasure vent (x 0.05..0.55, top Z2 + 3.55)
    C.ringbolt(g, 0.3, GRATE_Y0, Z2 + 3.75)
    # saltpetre weeping from the brick of the cross arch and down the east wall
    C.saltpetre(g, gl, ((0.0, GRATE_Y0, 0.0), (1, 0, 0), (0, -1, 0)), BRICK, (0.70, 0.66, 0.66), (0.66, 0.48, 0.42),
                ((4.35, 5.55, 0.30), (5.30, 5.05, 0.23)), seed=1858)
    C.saltpetre(g, gl, ((HX1, 0.0, 0.0), (0, 1, 0), (-1, 0, 0)), WASH, (0.62, 0.60, 0.52), (0.86, 0.86, 0.84),
                ((19.2, 5.45, 0.32), (18.45, 5.05, 0.21)), seed=1861)
    # the rope barrier before the Tier II quoin rack (decorative: no solid)
    C.rope_barrier(g, gl, 1.72, 15.75, 17.85, Z2)
    for i, sx in enumerate((-1, 1)):
        rx0, rx1 = LF(Z4B, sx * 4.0, 0)[0], LF(Z4B, sx * 5.6, 0)[0]
        F.keg_rack(T, f"hall_kegs_{i}", min(rx0, rx1), GRATE_Y1 + 0.35, max(rx0, rx1), HY1 - 0.35, Z2, round_kegs=True)
    qx, qy = LF(Z4B, 2.8, 1.8)
    F.quoin_rack(T, (qx - 0.28, qy, Z2), "w")
    # cartridge boxes and a fire-bucket rail in the gallery part
    for i, (x, y, s) in enumerate(((4.6, 14.0, (0.8, 0.6, 0.55)), (4.6, 14.0, (0.7, 0.5, 0.45)), (4.6, 15.0, (0.8, 0.6, 0.55)),
                                   (5.9, 19.6, (0.8, 0.6, 0.55)), (5.9, 18.8, (0.7, 0.6, 0.5)))):
        K.crate(f"hall_cartridge_box_{i}", (x, y, Z2 + (0.55 if i == 1 else 0.0)), size=s, wood=OAK, facing=8.0 * (i % 2))
    for k in range(5):
        x = -4.6 + k * 0.42
        g.lathe([(0.0, 0.0), (0.11, 0.0), (0.13, 0.3), (0.0, 0.3)], (x, HY0 + 0.2, Z2 + 1.55), ("leather", "5a3020"), segments=8)
    g.box((-4.9, HY0, Z2 + 1.85), (-2.6, HY0 + 0.08, Z2 + 1.9), IRON)
    F.cartridge_rack(T, HX0 + 0.05, 13.8, HX0 + 0.7, 17.4, Z2)
    F.cartridge_rack(T, HX0 + 0.05, 18.0, HX0 + 0.7, 20.2, Z2)
    F.shot_rack(T, HX1 - 0.55, 13.9, HX1 - 0.05, 17.2, Z2)
    F.shot_rack(T, HX1 - 0.55, 17.8, HX1 - 0.05, 20.1, Z2)
    F.plank_table(T, (-1.6, 15.6, Z2), (2.2, 0.9), "e")
    g.box((-1.8, 15.0, Z2 + 0.8), (-1.4, 15.6, Z2 + 0.86), ("linen", "d8ccb0"))                    # the magazine ledger
    gl.lathe([(0.0, 0.0), (0.08, 0.0), (0.08, 0.01), (0.012, 0.02), (0.012, 0.3), (0.0, 0.32)], (-1.6, 16.4, Z2 + 0.8), BRASS, segments=8)
    gl.box((-1.85, 16.3, Z2 + 1.1), (-1.35, 16.5, Z2 + 1.115), BRASS)                              # powder scale beam
    # lanterns hung from the ribs
    lpts = [F.hanging_lantern(T, (0.3, y, 9.6), 2.4, size=0.26) for y in (14.4, 17.6)]
    lpts.append(F.hanging_lantern(T, (0.3, 23.8, 9.6), 2.6, size=0.26))
    wpts = [F.wall_lantern(T, (HX0, 18.2, Z2 + 2.2), "e"), F.wall_lantern(T, (HX1, 15.4, Z2 + 2.2), "w")]
    T.finish(collide=False)
    light("hall_lantern_s", lpts[0], [Z4B], 5.5, 9.0)
    light("hall_lantern_n", lpts[1], [Z4B], 5.5, 9.0)
    light("hall_lantern_magazine", lpts[2], [Z4B], 5.0, 8.0)
    light("hall_wall_w", wpts[0], [Z4B], 3.5, 6.5, WARM["lamp"], min_tier="laptop")
    light("hall_wall_e", wpts[1], [Z4B], 3.5, 6.5, WARM["lamp"], min_tier="laptop")
    spot("hall_courtyard_windows", (0.3, CY1 - 6.0, 8.5), (0.3, 16.0, Z2), [Z4B], intensity=26.0, distance=16.0, angle=0.75)

# ======================================================================== the doors
with part("fort"):
    # the compass rose is carved in the block's own stone (a brass medallion gave the secret door away)
    F.ashlar_door("counterscarp_ashlar_4d", (-6.3, CY1 + 0.4, Z0 + 0.004), (1, 0), (0, 1), 1.392, 1.99, 0.4,
                  ((-6.3, CY1, Z0), (-4.9, CY1 + FT, 2.0)), Z4A, Z4D, "hotspot_4a_transition_to_4d_counterscarp_gallery",
                  ("concrete", "938f86"), BRASS, ("concrete", "938f86"), mark_shade=(0.52, 1.0))
with part("towers"):
    F.plank_door("wtower_t2_4b", (-6.3, WT_DOOR_Y[1], Z2), (0, -1), (1, 0), 0.99, 2.28, ((WT[2], WT_DOOR_Y[0], Z2), (-6.3, WT_DOOR_Y[1], Z2 + 2.3)),
                 Z4A, Z4B, "hotspot_4a_transition_to_4b_powder_magazine", jamb=(0.22, 0.09))
    F.plank_door("wtower_roof_4c", (-6.8, WT_DOOR_Y[1], ZR), (0, -1), (1, 0), 0.99, 2.28, ((WT[2], WT_DOOR_Y[0], ZR), (-6.8, WT_DOOR_Y[1], ZR + 2.3)),
                 Z4A, Z4C, "hotspot_4a_transition_to_4c_barbette_roof", jamb=(0.22, 0.09))
    F.plank_door("etower_roof_4c", (7.4, WT_DOOR_Y[0], ZR), (0, 1), (-1, 0), 0.99, 2.28, ((7.4, WT_DOOR_Y[0], ZR), (ET[0], WT_DOOR_Y[1], ZR + 2.3)),
                 Z4B, Z4C, "hotspot_4b_transition_to_4c_barbette_roof", jamb=(0.09, 0.22))

# ======================================================================== courtyard dressing and lights (fort chunk)
with part("fort"):
    T = K.Tiered("court_dressing")
    g, gl = T["mobile"], T["laptop"]
    # legacy staging: stacked shot at (4.8, -2.5), the quoin cart at (-7.2, -2.4)
    cx, cy = LF(Z4A, 4.8, -2.5)
    F.cannonball_pyramid(T, (cx, cy, Z0), layers=7, r=0.13, col_trim_s=0.095)    # solid ends at the front balls
    C.monkey_ring(g, gl, cx, cy, Z0 + 0.12, 0.945)
    # the carved ashlar course round the 4D pivoting block, and the drain at its foot
    C.ashlar_course(g, gl, CY1, -6.3, -4.9, -6.78, -3.70)
    C.floor_drain(g, gl, -5.6, CY1 - 0.21)
    qx, qy = LF(Z4A, -7.2, -2.4)
    F.quoin_cart(T, (qx, qy, Z0), 200.0)
    # benches and a bronze keeper's plaque beside the bays
    F.bench(T, (-9.6, -4.0, Z0), "e")
    F.bench(T, (9.6, 5.8, Z0), "w")
    g.box((5.55, CY1 - 0.03, 1.15), (6.85, CY1, 2.05), BRASS)                # the keeper's bronze plaque
    # wall lanterns around the parade
    cl = [F.wall_lantern(T, p, f, glass=LAMP) for p, f in (((-6.0, CY1, 3.1), "s"), ((6.2, CY1, 3.1), "s"), ((CX0, -5.0, 3.1), "e"),
                                               ((CX0, 6.0, 3.1), "e"), ((CX1, -6.0, 3.1), "w"), ((CX1, 5.0, 3.1), "w"),
                                               ((-4.0, CY0, 3.1), "n"), ((4.0, CY0, 3.1), "n"))]
    T.finish(collide=True)
    for i, p in enumerate(cl):
        light(f"court_lantern_{i}", p, [Z4A], 7.5, 10.0, WARM["pool"], min_tier="mobile" if i in (0, 1, 6, 7) else "laptop", pool=6.0)
    spot("courtyard_sky", (14.0, -16.0, 30.0), (0.0, 2.0, 0.0), [Z4A], intensity=420.0, distance=60.0, color="dfe6ee", angle=0.62)

# ======================================================================== bay dressing (bays chunk)
with part("bays"):
    T = K.Tiered("bay_dressing")
    g, gl = T["mobile"], T["laptop"]
    # B1: shot store: kegs on a rack, round shot in bins, crates
    F.keg_rack(T, "b1_kegs", -3.7, 13.6, -2.7, 16.9, Z0, round_kegs=True)
    for i, (x, y) in enumerate(((-1.2, 16.6), (-0.4, 16.6))):
        g.box((x - 0.35, y - 0.35, -0.02), (x + 0.35, y + 0.35, 0.4), OAK)
        F.cannonball_pyramid(T, (x, y, 0.4), layers=2, r=0.11, frame=False)
    K.crate("b1_crate_0", (-0.6, 13.4, Z0), size=(0.7, 0.55, 0.5), wood=OAK)
    K.crate("b1_crate_1", (-0.6, 13.4, 0.5), size=(0.55, 0.5, 0.4), wood=OAK, facing=12.0)
    # B2: a 32-pounder on its casemate carriage facing the bricked-up embrasure
    F.columbiad(T, (3.2, 14.2, Z0), 0.0, rail=False, rail_r=1.6, elevation_deg=0.0, barrel_len=2.8, name="columbiad_bay_b2")
    # W1 / E1: quartermaster's barrels and a powder cart
    for i, (x, y) in enumerate(((-16.6, -1.0), (-16.6, -0.3), (-16.0, -1.0), (-16.6, 2.0), (-16.0, 2.1))):
        F.powder_keg(g, (x, y, Z0), r=0.28, h=0.75, wood=OAK, hoop=IRON, gl=gl, stave_uv=True)
    K.col_box("w1_kegs_a", -16.95, -1.35, Z0, -15.65, 0.05, 0.8)      # the two stands of kegs are solid (D8)
    K.col_box("w1_kegs_b", -16.95, 1.65, Z0, -15.65, 2.45, 0.8)
    K.crate("w1_crate", (-14.0, 2.0, Z0), size=(0.8, 0.6, 0.6), wood=OAK)
    F.quoin_cart(T, (15.0, -1.5, Z0), 90.0)
    K.crate("e1_crate", (16.6, -3.0, Z0), size=(0.8, 0.6, 0.6), wood=OAK)
    bl = [F.hanging_lantern(T, p, 0.7) for p in ((-1.8, 14.6, 3.15), (3.2, 13.2, 3.15), (-15.0, 0.5, 3.15), (15.0, -1.5, 3.15))]
    T.finish(collide=True)
    for i, p in enumerate(bl):
        light(f"bay_lantern_{i}", p, [Z4A], 3.5, 6.5, WARM["lamp"])

# ======================================================================== roof: parapet details, guns, foghorn station, lighthouse (fort chunk)
with part("fort"):
    T = K.Tiered("roof_dressing")
    g, gl = T["mobile"], T["laptop"]
    # legacy staging (zone-local, origin (1.0, 17.9), yaw 0): the Columbiad at (0, -2.4), rail radius 2.8
    cx, cy = LF(Z4C, 0.0, -2.4)
    # only its traverse rails are static: the gun itself is two story poses in the `gun` chunk (below)
    F.columbiad(T, (cx, cy, ZR), 48.0, rail_r=2.8, name="columbiad_roof_c", body=False)
    for gi, (x, y, f, rr) in enumerate(((-12.0, 21.6, 0.0, 2.4), (12.5, 21.6, 0.0, 2.4), (-15.4, 2.0, 90.0, 1.9), (15.4, -2.0, -90.0, 1.9))):
        F.columbiad(T, (x, y, ZR), f, rail_r=rr, elevation_deg=4.0, name=f"columbiad_roof_{gi}")
    for x, y in ((-15.1, -10.0), (15.1, 10.0)):
        for rr, w in ((0.45, 0.16), (2.1, 0.12)):
            n = 24 if rr > 1 else 12
            for i in range(n):
                a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
                g.prism([(math.cos(a0) * (rr - w / 2), math.sin(a0) * (rr - w / 2)), (math.cos(a0) * (rr + w / 2), math.sin(a0) * (rr + w / 2)),
                         (math.cos(a1) * (rr + w / 2), math.sin(a1) * (rr + w / 2)), (math.cos(a1) * (rr - w / 2), math.sin(a1) * (rr - w / 2))],
                        (x, y, ZR - 0.02), (1, 0, 0), (0, 1, 0), (0, 0, 0.034), IRON)
    for x in (-8.5, -1.5, 5.5):
        g.box((x - 0.45, OY0 + 0.4, ZR - 0.55), (x + 0.45, SIN + 0.5, 13.6), BRICK)
        g.box((x - 0.52, OY0 + 0.33, 13.6), (x + 0.52, SIN + 0.57, 13.75), GRANITE)
        K.col_box(f"chimney_{x:+.1f}".replace(".", "_").replace("+", "p").replace("-", "m"), x - 0.45, OY0 + 0.4, ZR, x + 0.45, SIN + 0.5, 13.6)
    fx, fy = LF(Z4C, -6.1, -5.4)
    F.foghorn_station(T, (fx, fy, ZR), 10.0, GRANITE)
    # roof lamps on short iron standards along the parapets
    rl = [F.lamp_post(T, (x, y, ZR), height=2.4, name=f"roof_lamp_{i}", glass=LAMP) for i, (x, y) in
          enumerate(((-4.0, 25.4), (6.0, 25.4), (-16.8, -5.0), (16.8, 5.0), (0.0, -16.2)))]
    # the Fort Point light: an iron lantern room on the west tower cap
    lx, ly, lz = -9.8, 14.0, ZT + 0.37
    g.box((lx - 1.1, ly - 1.1, lz), (lx + 1.1, ly + 1.1, lz + 0.35), GRANITE, bevel=0.02, segments=1)
    g.lathe([(0.0, 0.0), (0.8, 0.0), (0.8, 0.4), (0.0, 0.4)], (lx, ly, lz + 0.35), IRON, segments=8)
    g.lathe([(0.0, 0.0), (0.62, 0.0), (0.62, 1.3), (0.0, 1.3)], (lx, ly, lz + 0.75), ("lamp", "fff0c8"), segments=8)   # lens: dim by day
    for k in range(8):
        a = (k + 0.5) * math.pi / 4
        g.box((lx + math.cos(a) * 0.66 - 0.025, ly + math.sin(a) * 0.66 - 0.025, lz + 0.75),
              (lx + math.cos(a) * 0.66 + 0.025, ly + math.sin(a) * 0.66 + 0.025, lz + 2.05), IRON)
    g.lathe([(0.9, 0.0), (0.7, 0.18), (0.0, 0.62)], (lx, ly, lz + 2.05), IRON, segments=8)
    g.lathe([(0.0, 0.0), (0.12, 0.05), (0.12, 0.22), (0.0, 0.3)], (lx, ly, lz + 2.65), IRON, segments=8)
    gl.lathe([(1.02, 0.0), (1.02, 0.6), (1.0, 0.6), (1.0, 0.03)], (lx, ly, lz + 0.35), IRON, segments=12)     # gallery rail
    T.finish(collide=True)
    for i, p in enumerate(rl):
        light(f"roof_lamp_{i}", p, [Z4C], 7.0, 9.0, WARM["pool"], min_tier="mobile" if i < 2 else "laptop", pool=True)
    light("lighthouse", (lx, ly, lz + 1.4), [Z4C, Z4A], 6.0, 12.0, "fff0c8")
    spot("roof_sky", (-20.0, -10.0, 40.0), (0.0, 18.0, ZR), [Z4C], intensity=420.0, distance=70.0, color="dfe6ee", angle=0.6)

# ======================================================================== the story Columbiad (gun chunk)
# Puzzle 9: found at 300 degrees, level, with the stool bed empty; left trained on 312 degrees (north-west)
# at +7.5 with the 5 and 2.5 degree quoins seated. facing = counter-clockwise from north = 360 - azimuth.
GUN_STOWED, GUN_SIGHTED = 60.0, 48.0
with part("gun"):
    cx, cy = LF(Z4C, 0.0, -2.4)
    C.columbiad_gun("FortColumbiadStowed", (cx, cy, ZR), GUN_STOWED, 0.0, quoins=False)
    C.columbiad_gun("FortColumbiadSighted", (cx, cy, ZR), GUN_SIGHTED, 7.5, quoins=True)
    C.traverse_ring((cx, cy, ZR), rail_r=2.8)
    C.columbiad_colliders("columbiad_roof_c", (cx, cy, ZR), (GUN_STOWED, GUN_SIGHTED))

# ======================================================================== the bridge overhead (bridge chunk)
ARCH_X = 9.5
ARCH_Y0, ARCH_Y1, ARCH_TOP, ARCH_BOT = -58.0, 70.0, 28.0, -2.0
DECK_Z = 34.0


def arch_z(y):
    yc = (ARCH_Y0 + ARCH_Y1) / 2
    k = (ARCH_TOP - ARCH_BOT) / ((ARCH_Y1 - yc) ** 2)
    return ARCH_TOP - k * (y - yc) ** 2


with part("bridge"):
    T = K.Tiered("bridge")
    g, gl = T["mobile"], T["laptop"]
    n = 36
    ys = [ARCH_Y0 + (ARCH_Y1 - ARCH_Y0) * i / n for i in range(n + 1)]
    for sx in (-1, 1):
        x = sx * ARCH_X
        bot = [(y, arch_z(y)) for y in ys]
        top = [(y, arch_z(y) + 3.0) for y in reversed(ys)]
        g.prism(bot + top, (x - 0.65, 0, 0), (0, 1, 0), (0, 0, 1), (1.3, 0, 0), ORANGE)
        # Laptop: the rib's lattice web (diagonals between the chords) on both faces
        for i in range(0, n, 1):
            y0, y1 = ys[i], ys[i + 1]
            z0, z1 = arch_z(y0), arch_z(y1)
            for xf in (x - 0.7, x + 0.66):
                gl.prism([(y0, z0 + 0.25), (y0 + 0.35, z0 + 0.25), (y1, z1 + 2.75), (y1 - 0.35, z1 + 2.75)], (xf, 0, 0), (0, 1, 0), (0, 0, 1),
                         (0.04, 0, 0), ORANGE)
    # spandrel columns from the ribs up to the deck, and the deck's floor system
    for y in [ARCH_Y0 + 8.0 * i for i in range(1, 16)]:
        zt = arch_z(y) + 3.0
        if zt < DECK_Z - 1.2:
            for sx in (-1, 1):
                g.box((sx * ARCH_X - 0.45, y - 0.45, zt - 0.2), (sx * ARCH_X + 0.45, y + 0.45, DECK_Z - 0.9), ORANGE)
            gl.box((-ARCH_X, y - 0.2, DECK_Z - 2.4), (ARCH_X, y + 0.2, DECK_Z - 1.9), ORANGE)
    for y in [-96.0 + 6.0 * i for i in range(43)]:
        g.box((-14.0, y - 0.3, DECK_Z - 0.9), (14.0, y + 0.3, DECK_Z - 0.2), ORANGE)
    for x in (-10.5, -4.5, 4.5, 10.5):
        g.box((x - 0.35, -96.0, DECK_Z - 0.2), (x + 0.35, 156.0, DECK_Z + 0.4), ORANGE)
    g.box((-14.2, -96.0, DECK_Z + 0.4), (14.2, 156.0, DECK_Z + 0.75), CONC, color="ffffff")   # every concrete box in this chunk carries vertex colour: one material variant, one draw
    # stiffening trusses at the deck edges: chords and posts (Mobile), diagonals (Laptop)
    for sx in (-1, 1):
        x = sx * 14.0
        g.box((x - 0.4, -96.0, DECK_Z - 1.4), (x + 0.4, 156.0, DECK_Z - 0.7), ORANGE)
        g.box((x - 0.4, -96.0, DECK_Z + 5.0), (x + 0.4, 156.0, DECK_Z + 5.6), ORANGE)
        for i in range(43):
            y = -96.0 + 6.0 * i
            g.box((x - 0.25, y - 0.25, DECK_Z - 0.7), (x + 0.25, y + 0.25, DECK_Z + 5.0), ORANGE)
            if i < 42:
                gl.prism([(y, DECK_Z - 0.7), (y + 0.5, DECK_Z - 0.7), (y + 6.0, DECK_Z + 5.0), (y + 5.5, DECK_Z + 5.0)], (x - 0.15, 0, 0),
                         (0, 1, 0), (0, 0, 1), (0.3, 0, 0), ORANGE)
    # lateral X-bracing between the arch ribs (Laptop)
    for i in range(4, n - 4, 4):
        y0, y1 = ys[i], ys[i + 4]
        z0, z1 = arch_z(y0) + 1.5, arch_z(y1) + 1.5
        gl.prism([(-ARCH_X, y0), (-ARCH_X + 0.5, y0), (ARCH_X, y1), (ARCH_X - 0.5, y1)], (0, 0, (z0 + z1) / 2 - 0.15), (1, 0, 0), (0, 1, 0),
                 (0, 0, 0.3), ORANGE)
    # the arch's concrete abutments: south in the bluff, north on a pier in the water
    g.box((-15.5, -64.0, -1.0), (15.5, -53.0, 6.0), CONC, color="ffffff")
    # the south pier tower (docs/11 B3-9): the slab behind the fort, in three 0.4 m setbacks of dressed concrete,
    # dark and weathered at its foot and fading up into the strait haze (vertex colour on the one concrete material)
    def tower_tone(co, nrm):
        h = max(0.0, min(1.0, (co[2] - 6.0) / (DECK_Z - 6.0)))
        return (0.66 + 0.34 * h, 0.68 + 0.32 * h, 0.7 + 0.3 * h)
    for k, (z0, z1) in enumerate(((6.0, 14.5), (14.5, 21.5), (21.5, 27.5), (27.5, DECK_Z - 0.9))):
        inset = 0.4 * k
        g.box((-14.0 + inset, -63.0 + inset, z0), (14.0 - inset, -55.0 - inset, z1), CONC, bevel=0.03, segments=1, color=tower_tone)
    # the north pier (docs/11 B3-9): three 0.4 m setbacks in dressed concrete, a wet dark foot at the tide line
    # and a top that goes pale and blue with the strait haze, all in vertex colour on the one concrete material
    def pier_tone(co, nrm):
        wet = max(0.0, min(1.0, (ZW + 1.4 - co[2]) / 1.6))                 # dark band round the water line
        haze = max(0.0, min(1.0, (co[2] - 1.0) / 2.0))                      # lighter and bluer towards the top
        return (0.62 + 0.38 * (1 - wet) + 0.12 * haze, 0.66 + 0.34 * (1 - wet) + 0.14 * haze, 0.7 + 0.3 * (1 - wet) + 0.2 * haze)
    for k, (z0, z1) in enumerate(((-4.0, -0.4), (-0.4, 1.0), (1.0, 2.2), (2.2, 3.0))):
        inset = 0.4 * k
        g.box((-15.0 + inset, 66.0 + inset, z0), (15.0 - inset, 76.0 - inset, z1), CONC, bevel=0.03, segments=1, color=pier_tone)
    T.finish(collide=False)

# ======================================================================== outside: plaza, promenade, seawall, bluff (outside chunk)
PX0, PX1, PY0, PY1 = -25.0, 24.0, -29.5, OY0      # approach plaza
PRY1 = 34.0                                        # promenade north end


def bluff_z(y):
    """Height of the bluff's grass slope at `y` (it climbs south from the retaining wall's coping)."""
    if y >= PY0 - 1.0:
        return 3.2
    if y >= -52.0:
        return 3.2 + (20.0 - 3.2) * (PY0 - 1.0 - y) / (PY0 - 1.0 + 52.0)
    return 20.0 + 4.0 * (-52.0 - y) / 38.0


with part("outside"):
    T = K.Tiered("outside")
    g, gl = T["mobile"], T["laptop"]
    # plaza: an asphalt road to the sally port between paved verges, all flush (partitioned)
    g.box((-3.4, PY0, -0.4), (3.4, PY1, Z0), ASPHALT)
    g.box((PX0, PY0, -0.4), (-3.4, PY1, Z0), COURT_PAVE)
    g.box((3.4, PY0, -0.4), (PX1, PY1, Z0), COURT_PAVE)
    K.nav_box("plaza", PX0, PY0, PX1, PY1, Z0)
    # promenade along the west face to the seawall point
    g.box((PX0, PY1, -0.4), (OX0, PRY1, Z0), COURT_PAVE)
    K.nav_box("promenade", PX0, PY1, OX0, PRY1, Z0)
    # seawall: granite curbs just outside the walkable edge, and the wall faces down into the water
    for x0, y0, x1, y1 in ((PX0 - 0.5, PY0, PX0, PRY1 + 0.5), (PX0, PRY1, OX0, PRY1 + 0.5), (PX1, PY0, PX1 + 0.5, PY1 + 0.5),
                           (OX1, PY1, PX1, PY1 + 0.5)):
        g.box((x0, y0, -0.4), (x1, y1, 0.28), GRANITE, bevel=0.02, segments=1)
    for x0, y0, x1, y1 in ((PX0 - 1.4, PY0 - 1.0, PX0 - 0.5, PRY1 + 1.4), (PX0 - 0.5, PRY1 + 0.5, OX0, PRY1 + 1.4),
                           (PX1 + 0.5, PY0 - 1.0, PX1 + 1.4, PY1 + 1.4), (OX1, PY1 + 0.5, PX1 + 0.5, PY1 + 1.4)):
        g.box((x0, max(y0, PY0), -3.6), (x1, y1, -0.02), SEAROCK)
    F.chain_rail(T, (PX0 - 0.25, PY0 + 0.3), (PX0 - 0.25, PRY1 + 0.25), 0.28, posts=2.4, name="seawall_rail_w")
    F.chain_rail(T, (PX0 - 0.25, PRY1 + 0.25), (OX0 - 0.2, PRY1 + 0.25), 0.28, posts=2.2, name="seawall_rail_n")
    F.chain_rail(T, (PX1 + 0.25, PY0 + 0.3), (PX1 + 0.25, PY1 + 0.25), 0.28, posts=2.2, name="seawall_rail_e")
    F.chain_rail(T, (OX1 + 0.3, PY1 + 0.25), (PX1 + 0.25, PY1 + 0.25), 0.28, posts=2.2, name="seawall_rail_ne")
    # retaining wall of the bluff across the plaza's south side, with the trail steps and gate
    F.wall(g, "x", PX0 - 1.4, PX1 + 0.5, PY0 - 1.0, PY0, -0.4, 3.2, GRANITE, [], col="retaining_wall")
    g.box((PX0 - 1.4, PY0 - 1.1, 3.2), (PX1 + 0.5, PY0 + 0.1, 3.36), GRANITE, bevel=0.02, segments=1)
    # the Presidio trail: a stone stair against the retaining wall up to the bluff, gated at its foot
    # (travel to the Presidio is the transit map; the stair itself is not walkable)
    TR0, TRY1 = 1.2, PY0 + 1.25
    for k in range(18):
        g.box((TR0 + k * 0.3, PY0 + 0.1, -0.02), (TR0 + (k + 1) * 0.3, TRY1, 0.178 * (k + 1)), GRANITE)
    g.prism([(TR0 - 0.05, -0.02), (TR0 + 5.4, -0.02), (TR0 + 5.4, 3.2 + 0.9), (TR0 + 5.2, 3.2 + 0.9), (TR0 - 0.05, 1.0)],
            (0, TRY1, 0), (1, 0, 0), (0, 0, 1), (0, 0.24, 0), GRANITE)
    K.col_box("trail_stair", TR0 - 0.05, PY0 + 0.1, -0.02, TR0 + 5.4, TRY1 + 0.24, 4.0)
    gate = K.Geo()
    for k in range(8):
        y = PY0 + 0.2 + k * 0.14
        gate.box((TR0 - 0.22, y - 0.012, 0.05), (TR0 - 0.2, y + 0.012, 1.9), IRON)
    for zz in (0.25, 1.0, 1.75):
        gate.box((TR0 - 0.24, PY0 + 0.15, zz), (TR0 - 0.18, TRY1, zz + 0.05), IRON)
    gate.box((TR0 - 0.3, TRY1, -0.02), (TR0 - 0.1, TRY1 + 0.2, 2.0), GRANITE)
    gate.build("trail_gate")
    # trail sign: the board faces north, to whoever walks down from the sally port
    g.box((0.55, PY0 + 1.5, -0.02), (0.65, PY0 + 1.6, 2.1), OAK)
    g.box((0.11, PY0 + 1.6, 1.5), (1.09, PY0 + 1.66, 1.95), SHUTTER)
    # the bluff: a grass slope rising south to the bridge abutment, rock outcrops, wind-shaped cypress
    g.slab([(-70.0, PY0 - 1.0, 3.2), (70.0, PY0 - 1.0, 3.2), (70.0, -52.0, 20.0), (-70.0, -52.0, 20.0)], 0.6, GRASS, normal_hint=(0, 0, 1))
    g.slab([(-70.0, -52.0, 20.0), (70.0, -52.0, 20.0), (70.0, -90.0, 24.0), (-70.0, -90.0, 24.0)], 0.6, GRASS, normal_hint=(0, 0, 1))
    # shore faces where the bluff meets the water outside the plaza
    g.box((-69.5, PY0 - 1.6, -3.6), (PX0 - 1.4, PY0 - 1.0, 3.1), SEAROCK)
    g.box((PX1 + 0.5, PY0 - 1.6, -3.6), (69.5, PY0 - 1.0, 3.1), SEAROCK)
    # rock outcrops on the bluff and at the shore ends (shared rock: bedded, the near ones stepped)
    for i, (x, y, s) in enumerate(((-34.0, -31.5, 2.2), (-42.0, -32.0, 2.8), (-52.0, -31.4, 2.0), (30.0, -31.6, 2.4), (38.0, -32.2, 3.0),
                                   (48.0, -31.4, 2.2), (-12.0, -36.0, 1.6), (9.0, -38.0, 1.8), (22.0, -42.0, 2.4), (-24.0, -44.0, 2.2))):
        # sunk 0.2 x its size into the 38-degree slope so the downhill edge of the flat base stays buried
        z = bluff_z(y) - 0.2 * s
        near = abs(x) < 40.0
        O.rock(g, (x, y, z), (s * 0.8, s * 0.6, s * 0.95), SEAROCK, seed=10 + i, yaw=0.7 * i, subdiv=2 if near else 1,
               ledges=0.08 if near else 0.0)
    # wind-shaped Monterey cypress on the bluff (shared tree), three of them just over the retaining
    # wall so the plaza and the trail stair see crowns above the coping
    for i, (x, y, h, lean) in enumerate(((-18.0, -36.0, 10.0, 70.0), (-8.0, -40.0, 12.0, 60.0), (14.0, -37.0, 10.5, 80.0),
                                         (26.0, -41.0, 12.5, 65.0), (-30.0, -42.0, 11.0, 75.0), (36.0, -46.0, 13.0, 70.0),
                                         (-21.0, -33.2, 7.5, 95.0), (-5.0, -33.6, 8.5, 80.0), (18.5, -33.0, 7.0, 100.0))):
        O.tree(f"bluff_cypress_{i}", (x, y, bluff_z(y) - 0.15), kind="cypress", height=h, spread=h * 0.5, lean_deg=lean, leaf=LEAF,
               card=LEAF_CARD, seed=20 + i, collide=False)
    # coyote brush along the bluff top behind the coping
    for i, x in enumerate((-23.0, -16.0, -12.5, -9.0, 9.5, 12.5, 16.0, 21.5)):
        y = -31.4 - 0.4 * (i % 3)
        O.shrub(f"bluff_shrub_{i}", (x, y, bluff_z(y) - 0.45), radius=0.9 + 0.15 * (i % 3), height=1.0 + 0.1 * (i % 2), leaf=LEAF, card=LEAF_CARD)
    # riprap along the fort's north and east feet and the east plaza edge
    rp = []
    for i in range(16):
        rp.append((OX0 + 1.2 + i * 2.4, OY1 + 1.0 + (i % 3) * 0.5, 1.2 + (i % 4) * 0.25))
    for i in range(18):
        rp.append((OX1 + 1.0 + (i % 3) * 0.6, OY0 + 0.8 + i * 2.6, 1.1 + (i % 4) * 0.25))
    for i in range(6):
        rp.append((PX1 + 1.4 + (i % 2), PY0 + 0.6 + i * 2.0, 1.0 + (i % 3) * 0.3))
    for i, (x, y, s) in enumerate(rp):
        O.rock(g, (x, y, ZW + 0.2 + 0.1 * s), (s * 0.75, s * 0.6, s * 0.75), SEAROCK, seed=60 + i, yaw=1.3 * i, subdiv=1)
    # Laptop: loose stones at the foot of the west seawall and in the grass above the retaining wall
    # S3 rubble along the water foot of the west seawall (thrown to the water side of the line) and grass cards where
    # the retaining wall's coping meets the bluff turf
    O.rubble(g, [(PX0 - 1.15, PRY1 + 0.8), (PX0 - 1.15, PY0)], z=ZW + 0.1, material=SEAROCK, seed=301, every=1.2, size=(0.45, 1.2), spread=0.5, gl=gl)
    O.rock_skirt(gl, [(PX0 - 1.0, PY0 - 1.45), (PX1 + 0.4, PY0 - 1.45)], z=3.2, kind="grass", seed=305, spacing=0.5)
    O.rock_scatter(gl, (-24.0, PY0 - 4.0, 24.0, PY0 - 1.6), 16, SEAROCK, seed=302, size=(0.35, 0.9), z_of=lambda x, y: bluff_z(y) - 0.35)
    # a channel buoy and a mooring dolphin off the seawall point (things to look at over the water)
    g.lathe([(0.0, -0.5), (0.7, -0.5), (0.75, 0.3), (0.5, 0.6), (0.0, 0.65)], (-44.0, 46.0, ZW), ("castIron", "9a2a22"), segments=10)
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.08, 2.2), (0.0, 2.25)], (-44.0, 46.0, ZW + 0.6), ("castIron", "9a2a22"), segments=6)
    for k in range(3):
        a = k * 2 * math.pi / 3
        g.lathe([(0.0, 0.0), (0.22, 0.0), (0.22, 3.6), (0.0, 3.7)], (-32.0 + math.cos(a) * 0.4, 38.0 + math.sin(a) * 0.4, ZW - 1.0), OAK, segments=6)
    # plaza and promenade furniture: lamps, benches, bollards, a cannon-ball pile by the gate
    # plaza_lamp_7 stands on the east seawall corner, so that end of the plaza is not dark at night
    pl = [F.lamp_post(T, p, name=f"plaza_lamp_{i}", glass=LAMP) for i, p in enumerate(((-14.0, -27.4, Z0), (14.0, -27.4, Z0), (-6.0, -19.6, Z0),
                                                                                         (6.0, -19.6, Z0), (-24.2, -6.0, Z0), (-24.2, 12.0, Z0),
                                                                                         (-24.2, 28.0, Z0), (23.2, -21.0, Z0)))]
    for i, (p, f) in enumerate((((-20.0, -24.0, Z0), "e"), ((-24.0, 3.0, Z0), "e"), ((-24.0, 20.0, Z0), "e"), ((19.0, -26.5, Z0), "w"))):
        F.bench(T, p, f)
    for x in (-3.0, 3.0):
        for y in (-21.0, -24.0, -27.0):
            F.bollard(g, (x, y, Z0))
    # granite planters against the retaining wall, either side of the trail stair, planted with coyote brush
    for k, (x0, x1) in enumerate(((-12.6, -8.4), (8.4, 12.6))):
        y0, y1 = PY0 + 0.02, PY0 + 1.3
        for lo, hi in (((x0, y0, -0.02), (x0 + 0.22, y1, 0.5)), ((x1 - 0.22, y0, -0.02), (x1, y1, 0.5)),
                       ((x0 + 0.22, y1 - 0.22, -0.02), (x1 - 0.22, y1, 0.5))):
            g.box(lo, hi, GRANITE, bevel=0.02, segments=1)
        g.box((x0 + 0.22, y0, -0.02), (x1 - 0.22, y1 - 0.22, 0.38), GRASS)
        T.cols.append(((x0, y0, Z0), (x1, y1, 0.55)))
        for j, fx in enumerate((0.3, 0.72)):
            O.shrub(f"planter_shrub_{k}_{j}", (x0 + (x1 - x0) * fx, (y0 + y1) / 2 - 0.1, 0.3), radius=0.75, height=1.05, leaf=LEAF,
                    card=LEAF_CARD)
    # interpretive lecterns on the promenade, against the west face (oak post, painted board)
    for k, y in enumerate((-9.5, 15.0)):
        x = OX0 - 0.9
        g.box((x - 0.06, y - 0.06, -0.02), (x + 0.06, y + 0.06, 0.95), OAK)
        Mb = F._tr(x, y, 1.05) @ F._ry(-0.55)
        g.box((-0.28, -0.45, -0.02), (0.28, 0.45, 0.02), SHUTTER, Mb)
        T.cols.append(((x - 0.3, y - 0.48, Z0), (x + 0.3, y + 0.48, 1.25)))
    T.finish(collide=True)
    for i, p in enumerate(pl):
        light(f"plaza_lamp_{i}", p, [Z4A], 7.0, 10.0, WARM["pool"], min_tier="mobile" if i in (2, 3, 5) else "laptop", pool=True)

# ======================================================================== markers
for zid, (pos, q) in ORIGINS.items():
    K.marker_origin(zid, pos, q)

K.marker_spawn(Z4A, L(Z4A, 0.0, 0.0, 9.5), 0.0)
K.marker_spawn(Z4B, L(Z4B, 0.0, 0.0, 5.2), 0.0)
K.marker_spawn(Z4C, (1.0, 13.4, ZR), 0.0)
K.marker_spawn(Z4D, (2.0, 24.6, ZD), -math.pi / 2)

# zone volumes (Blender boxes; no overlaps; split at the doors)
K.marker_zone(Z4A, -34.0, -46.0, -3.6, 34.0, CY1, ZR - 0.5)                 # courtyard, side/south ranges, plaza, promenade south
K.marker_zone(Z4A, VX1, CY1, -0.3, 7.4, 18.0, Z2 - 0.3)                    # tier I bays B1 / B2
K.marker_zone(Z4A, -12.8, CY1, -0.6, -6.8, 16.8, 14.6)                     # west stair tower
K.marker_zone(Z4A, -34.0, CY1, -3.6, OX0, 40.0, ZR - 0.5)                  # promenade north
K.marker_zone(Z4B, -6.8, CY1, Z2 - 0.3, 7.4, OY1, ZR - 0.5)                # magazine hall
K.marker_zone(Z4B, 7.4, CY1, Z2 - 0.3, 12.8, 16.8, 14.6)                   # east stair tower
K.marker_zone(Z4C, OX0, 16.8, ZR - 0.5, OX1, OY1, 20.0)                    # north terreplein
K.marker_zone(Z4C, -6.8, CY1, ZR - 0.5, 7.4, 16.8, 20.0)                   # between the towers
K.marker_zone(Z4C, OX0, OY0, ZR - 0.5, -12.8, 16.8, 20.0)                  # west range roof
K.marker_zone(Z4C, 12.8, OY0, ZR - 0.5, OX1, 16.8, 20.0)                   # east range roof
K.marker_zone(Z4C, -12.8, OY0, ZR - 0.5, 12.8, CY0, 20.0)                  # south range roof
K.marker_zone(Z4D, VX0, CY1, -2.8, VX1, GY0, Z2 - 0.3)                     # vestibule, stair, passage
K.marker_zone(Z4D, GX0 - 0.6, GY0, -2.8, CHX0, OY1, 1.2)                   # gallery
K.marker_zone(Z4D, CHX0, CHY0 - 0.6, -2.8, OX1, OY1, 1.2)                  # reliquary chamber

# ------------------------------------------------------------------ hotspot overrides (legacy IDs; everything else uses the origin transform)
K.marker_hotspot("hotspot_4a_transition_to_4b_powder_magazine", Z4A, (-7.7, 12.6, Z2 + 1.35))
K.marker_hotspot("hotspot_4a_transition_to_4c_barbette_roof", Z4A, (-7.7, 12.6, ZR + 1.35))
K.marker_hotspot("hotspot_4a_transition_to_2a_presidio_trail", Z4A, (0.6, PY0 + 0.8, 1.4))
# the legacy anchor floats 4.2 m up, out of a standing sleuth's reach: 2.25 m, same spot under the arch
K.marker_hotspot("hotspot_4a_overhead_bridge_arch", Z4A, L(Z4A, 0.0, 2.25, -5.0))
K.marker_hotspot("hotspot_4b_transition_to_4c_barbette_roof", Z4B, (8.4, 12.6, ZR + 1.35))
K.marker_hotspot("hotspot_4c_transition_to_4b_powder_magazine", Z4C, (6.9, 12.6, ZR + 1.35))
K.marker_hotspot("hotspot_4d_transition_to_4a_fort_courtyard", Z4D, (-5.4, 12.5, Z0 + 1.4))
K.marker_hotspot("hotspot_4d_puzzle_counterscarp_trunnion_latch", Z4D, (-6.05, 12.3, Z0 + 1.3))
# camera node overrides (same IDs and neighbours)
K.marker_camera(Z4A, "node_4a_spiral_granite_stair", (-7.9, 6.6, 1.62), (-7.9, 11.2, 2.3))
K.marker_camera(Z4D, "node_4d_ashlar_pivot_threshold", (-5.5, 12.9, Z0 + 1.62), (-5.6, 17.6, ZD + 1.0))

if os.environ.get("FORT_STATS"):
    rows = []
    for o in bpy.data.objects:
        if o.type == "MESH" and not K._is_marker(o.name):
            rows.append((K._tri_count(o.data), o.get("sotgg_tier", "mobile"), o.get("sotgg_chunk"), o.name))
    for r in sorted(rows, reverse=True)[:60]:
        print("[fort_stats]", *r)

O.paint(water_z=ZW)      # S3 vertex colour: rock strata, wet band at the tide line, two-tone turf

K.export_level(LEVEL_ID)

if "--previews" in ARGS:
    P = "level_4_fort_point/"
    SHOTS = {
        "court_from_gate": ((0.0, -10.4, 1.65), (0.0, 11.0, 4.0), 16),
        "court_north_face": ((2.0, -2.0, 1.65), (-2.0, 11.2, 3.2), 18),
        "court_west": ((6.0, 4.0, 1.65), (-12.0, -2.0, 3.0), 18),
        "court_look_up": ((0.6, -3.6, 1.65), (0.0, 6.5, 26.0), 14),
        "ashlar": ((-4.2, 8.2, 1.65), (-5.6, 11.2, 1.3), 20),
        "pyramid": ((5.4, -1.0, 1.65), (4.8, 2.5, 0.9), 20),
        "bay_b1": ((-1.8, 11.0, 1.6), (-1.8, 17.2, 1.2), 18),
        "sallyport": ((0.0, -10.0, 1.6), (0.0, -18.0, 1.6), 18),
        "wtower": ((-7.9, 12.6, 1.6), (-7.9, 16.0, 2.8), 16),
        "hall": ((0.3, 13.0, Z2 + 1.65), (0.3, 24.0, Z2 + 2.2), 16),
        "hall_grate": ((0.3, 18.6, Z2 + 1.6), (0.3, 22.0, Z2 + 1.6), 18),
        "hall_bench": ((-1.0, 22.6, Z2 + 1.6), (-2.6, 23.6, Z2 + 0.9), 18),
        "roof_gun": ((1.4, 16.4, ZR + 1.7), (1.0, 22.0, ZR + 1.4), 18),
        "roof_north": ((1.0, 23.7, ZR + 1.7), (-1.5, 40.0, ZR - 2.0), 18),
        "roof_bridge": ((5.8, 14.7, ZR + 1.7), (0.0, 20.0, 30.0), 14),
        "roof_west": ((-15.0, 14.0, ZR + 1.7), (-15.0, -14.0, ZR + 1.0), 18),
        "gallery": ((-5.2, 24.6, ZD + 1.6), (7.0, 24.6, ZD + 1.2), 16),
        "chamber": ((9.0, 23.5, ZD + 1.6), (15.3, 23.5, ZD + 1.0), 18),
        "junction": ((11.6, 22.9, ZD + 1.6), (11.5, 21.2, ZD + 1.0), 20),
        "loophole": ((10.6, 24.9, ZD + 1.6), (11.3, 30.0, ZD + 1.0), 20),
        "plaza": ((-6.0, -27.0, 1.7), (0.0, -10.0, 6.0), 16),
        "trail": ((-3.0, -23.0, 1.7), (2.0, -29.5, 1.2), 18),
        "promenade": ((-21.5, 33.0, 1.7), (-21.5, -10.0, 3.0), 16),
        "exterior_nw": ((-40.0, 45.0, 6.0), (0.0, 10.0, 8.0), 18),
        "exterior_s": ((10.0, -45.0, 18.0), (0.0, 0.0, 6.0), 18),
    }
    only = [a.split("=", 1)[1] for a in ARGS if a.startswith("--only=")]
    for nm, (cam, tgt, lens) in SHOTS.items():
        if only and nm not in only[0].split(","):
            continue
        K.render_preview(P + nm + ".png", cam, tgt, lens=lens, resolution=(960, 540), samples=16)
