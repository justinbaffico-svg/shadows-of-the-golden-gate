"""Puzzle 01 hero model: the Victorian fuse and knife-switch box (docs/12 section 3.3).

    /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
        --python-exit-code 1 --python tools/blender/puzzles/puzzle_01.py

Writes public/assets/puzzles/puzzle_01.glb deterministically (bmesh only, no operators that
depend on context, no randomness). Contract: src/puzzles/world/README.md.

Axes. Geometry is authored here in glTF space (x right, y up, z out of the device face toward
the player, metres, origin at the centre of the back of the slate) and converted to Blender
(x, -z, y) on the way in, so the exported file has the face toward +Z.

Nodes.
  PART_socket_<id>   empty at each fuse seat (riser_a, riser_b, rack_1..4); the fuse unscrews along +Z
  PART_blade_<load>  empty at each knife switch hinge; the blade stands straight out (+Z) at rest
  PART_needle_a/b    ammeter needles (turn about local Z, pointing +Y at rest)
  PART_fuse          one glass plug fuse, instanced at run time onto the six sockets
  PART_blade         one blade and handle, instanced at run time onto the five hinges
  PART_lamp          one tag lamp bulb, instanced at run time onto SEAT_lamp_<load>
  HIT_<control>      pick boxes
Materials (draw calls): slate, oak, metal (vertex colour), ceramic (vertex colour), labels
(atlas UVs, drawn at run time), needle, fuse_window, lamp_glass, hit. Rects in LABEL_RECTS must
match src/puzzles/catA_electrical/puzzle_01_victorian_fuse_box/world/atlas.ts.
"""

import math
import os
import sys

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import sotgg_kit as K  # noqa: E402  (shared kit, used unchanged: reset_scene, tint_rgb, color_encode)

ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
OUT = os.path.join(ROOT, "public", "assets", "puzzles", "puzzle_01.glb")

# ---------------------------------------------------------------------------------------------
# Layout (glTF space, metres). Keep in step with world/layout.ts.
# ---------------------------------------------------------------------------------------------

ZS = 0.028  # slate front face
METER = {"a": (-0.225, 0.300), "b": (0.225, 0.300)}
RISER = {"riser_a": (-0.225, 0.125), "riser_b": (0.225, 0.125)}
RACK = {"rack_1": (-0.06, 0.305), "rack_2": (0.06, 0.305), "rack_3": (-0.06, 0.185), "rack_4": (0.06, 0.185)}
LOADS = ("sconces", "chandelier", "motor", "brake", "hall")
SWITCH_X = {load: -0.26 + 0.13 * i for i, load in enumerate(LOADS)}
HINGE_Y = -0.125
HINGE_Z = ZS + 0.03
JAW_DY = 0.098
BUS_A_Y = 0.040
BUS_B_Y = -0.292
TAG_Y = -0.388
LAMP_Y = -0.322
RISER_SEAT_Z = ZS + 0.026
RACK_SEAT_Z = ZS + 0.022

# Label atlas (1024 x 1024 canvas, pixels, origin top left): x, y, w, h.
LABEL_RECTS = {
    "meter_a": (0, 0, 256, 256),
    "meter_b": (256, 0, 256, 256),
    "plate_riser_a": (512, 0, 256, 64),
    "plate_riser_b": (512, 64, 256, 64),
    "plate_spare": (512, 128, 256, 64),
    "plate_service": (512, 192, 256, 64),
    "tag_sconces": (0, 256, 256, 196),
    "tag_chandelier": (256, 256, 256, 196),
    "tag_motor": (512, 256, 256, 196),
    "tag_brake": (768, 256, 256, 196),
    "tag_hall": (0, 512, 256, 196),
    "fuse_cell": (0, 768, 256, 256),  # cell 0 of the four fuse ratings (10, 15, 20, 30) on row 3
}
ATLAS = 1024.0

# Colours (sRGB hex), multiplied into white materials as vertex colour.
COPPER = "c9774a"
COPPER_DARK = "8f4f2e"
BRASS = "c9a24f"
NICKEL = "b9b6ad"
PORCELAIN = "ebe5d6"
PORCELAIN_SHADE = "d8cfbb"
EBONITE = "231c18"
CLOTH_BLACK = "2b2420"
CLOTH_RED = "6e2a1f"
CLOTH_OCHRE = "8a6a33"
FUSE_GLASS = "e8dcc0"


# ---------------------------------------------------------------------------------------------
# Mesh building
# ---------------------------------------------------------------------------------------------

def bl(p):
    """glTF (x, y up, z out) -> Blender (x, y, z up), face toward -Y."""
    return (p[0], -p[2], p[1])


class Builder:
    """One bmesh per object, with a UV layer and the kit's byte colour layer ("Col")."""

    def __init__(self, name, materials):
        self.name = name
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")
        self.col = self.bm.loops.layers.color.new(K.COLOR_LAYER)
        self.materials = list(materials)
        self.tris = 0
        self.default_uv = (0.002, 0.998)

    def face(self, pts, color="ffffff", mat=0, uvs=None, smooth=False):
        verts = [self.bm.verts.new(bl(p)) for p in pts]
        f = self.bm.faces.new(verts)
        f.material_index = mat
        f.smooth = smooth
        enc = K.color_encode(K.tint_rgb(color))
        for i, loop in enumerate(f.loops):
            loop[self.col] = enc
            loop[self.uv].uv = uvs[i] if uvs else self.default_uv
        self.tris += len(pts) - 2
        return f

    def finish(self, collection, parent=None, location=(0.0, 0.0, 0.0)):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-6)
        # Auto smooth at 40 degrees: every face smooth, edges sharper than that marked sharp.
        self.bm.normal_update()
        for f in self.bm.faces:
            f.smooth = True
        for e in self.bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(math.pi) > math.radians(40):
                e.smooth = False
        me = bpy.data.meshes.new("M_" + self.name)  # mesh names never start PART_ / HIT_
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.materials:
            me.materials.append(m)
        ca = me.color_attributes.get(K.COLOR_LAYER)
        if ca is not None:
            me.color_attributes.active_color = ca
            me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
        ob = bpy.data.objects.new(self.name, me)
        collection.objects.link(ob)
        ob.location = bl(location)
        if parent is not None:
            ob.parent = parent
        return ob


def atlas_uv(rect_name, s, t):
    """(s, t) in 0..1 across a label rect (t down) -> Blender UV (v up)."""
    x, y, w, h = LABEL_RECTS[rect_name]
    return ((x + s * w) / ATLAS, 1.0 - (y + t * h) / ATLAS)


def box(b, lo, hi, color="ffffff", mat=0, front_uv=None, chamfer=0.0):
    """Axis-aligned box; optional chamfer on the four front (+z) edges; optional atlas rect on the front."""
    x0, y0, z0 = lo
    x1, y1, z1 = hi
    c = min(chamfer, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 2)
    zf = z1 - c
    # back
    b.face([(x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (x1, y0, z0)], color, mat)
    # sides up to the chamfer line
    b.face([(x0, y0, z0), (x1, y0, z0), (x1, y0, zf), (x0, y0, zf)], color, mat)
    b.face([(x1, y1, z0), (x0, y1, z0), (x0, y1, zf), (x1, y1, zf)], color, mat)
    b.face([(x0, y1, z0), (x0, y0, z0), (x0, y0, zf), (x0, y1, zf)], color, mat)
    b.face([(x1, y0, z0), (x1, y1, z0), (x1, y1, zf), (x1, y0, zf)], color, mat)
    fx0, fy0, fx1, fy1 = x0 + c, y0 + c, x1 - c, y1 - c
    if c > 0:
        b.face([(x0, y0, zf), (x1, y0, zf), (fx1, fy0, z1), (fx0, fy0, z1)], color, mat)
        b.face([(x1, y1, zf), (x0, y1, zf), (fx0, fy1, z1), (fx1, fy1, z1)], color, mat)
        b.face([(x0, y1, zf), (x0, y0, zf), (fx0, fy0, z1), (fx0, fy1, z1)], color, mat)
        b.face([(x1, y0, zf), (x1, y1, zf), (fx1, fy1, z1), (fx1, fy0, z1)], color, mat)
    uvs = None
    if front_uv:
        uvs = [atlas_uv(front_uv, 0, 1), atlas_uv(front_uv, 1, 1), atlas_uv(front_uv, 1, 0), atlas_uv(front_uv, 0, 0)]
    b.face([(fx0, fy0, z1), (fx1, fy0, z1), (fx1, fy1, z1), (fx0, fy1, z1)], color, mat, uvs)


def lathe(b, centre, profile, segments, color="ffffff", mat=0, axis="z", phase=0.0, cap_uv=None, smooth=True):
    """Revolve [(r, h), ...] about an axis through `centre` ("z": out of the face, "x": across).
    A profile point with r == 0 closes the end. `cap_uv` maps the last ring's flat cap into an atlas
    rect (for dial faces)."""
    cx, cy, cz = centre

    def at(r, h, k):
        a = phase + 2 * math.pi * k / segments
        u, v = r * math.cos(a), r * math.sin(a)
        if axis == "z":
            return (cx + u, cy + v, cz + h)
        return (cx + h, cy + u, cz + v)

    n = len(profile)
    for i in range(n - 1):
        (r0, h0), (r1, h1) = profile[i], profile[i + 1]
        if r0 == 0 and r1 == 0:
            continue
        for k in range(segments):
            if r0 == 0:
                b.face([at(0, h0, 0), at(r1, h1, k + 1), at(r1, h1, k)], color, mat, smooth=smooth)
            elif r1 == 0:
                b.face([at(r0, h0, k), at(r0, h0, k + 1), at(0, h1, 0)], color, mat, smooth=smooth)
            else:
                b.face([at(r0, h0, k), at(r0, h0, k + 1), at(r1, h1, k + 1), at(r1, h1, k)], color, mat, smooth=smooth)
    if cap_uv:
        r, h = profile[-1]
        pts, uvs = [], []
        for k in range(segments):
            a = phase + 2 * math.pi * k / segments
            pts.append(at(r, h, k))
            uvs.append(atlas_uv(cap_uv, 0.5 + 0.5 * math.cos(a), 0.5 - 0.5 * math.sin(a)))
        b.face(pts, "ffffff", cap_uv_mat(b), uvs)


def cap_uv_mat(b):
    return b.cap_mat


def tube(b, path, radius, color, mat=0, sides=6):
    """Cloth-covered wire along a polyline (glTF points), with rounded-off bends (one extra ring per corner)."""
    pts = []
    for i, p in enumerate(path):
        if 0 < i < len(path) - 1:
            prev, nxt = path[i - 1], path[i + 1]
            pts.append(tuple(p[j] + (prev[j] - p[j]) * 0.25 for j in range(3)))
            pts.append(tuple(p[j] + (nxt[j] - p[j]) * 0.25 for j in range(3)))
        else:
            pts.append(p)
    rings = []
    for i, p in enumerate(pts):
        a = pts[max(0, i - 1)]
        c = pts[min(len(pts) - 1, i + 1)]
        d = [c[j] - a[j] for j in range(3)]
        ln = math.sqrt(sum(x * x for x in d)) or 1.0
        d = [x / ln for x in d]
        up = (0.0, 0.0, 1.0) if abs(d[2]) < 0.9 else (1.0, 0.0, 0.0)
        s = (d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0])
        sl = math.sqrt(sum(x * x for x in s))
        s = [x / sl for x in s]
        t = (d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0])
        ring = []
        for k in range(sides):
            a_ = 2 * math.pi * k / sides
            ring.append(tuple(p[j] + radius * (math.cos(a_) * s[j] + math.sin(a_) * t[j]) for j in range(3)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(sides):
            k1 = (k + 1) % sides
            b.face([r0[k], r0[k1], r1[k1], r1[k]], color, mat, smooth=True)
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        b.face(ring[::-1] if flip else ring, color, mat)


def dome_screw(b, x, y, z, r=0.0065, color=BRASS, mat=0):
    lathe(b, (x, y, z), [(r, 0.0), (r * 0.9, r * 0.45), (r * 0.55, r * 0.8), (0.0, r * 0.9)], 8, color, mat)
    # slot
    box(b, (x - r * 0.75, y - 0.0008, z + r * 0.55), (x + r * 0.75, y + 0.0008, z + r * 0.92), "5a4520", mat)


# ---------------------------------------------------------------------------------------------
# Materials
# ---------------------------------------------------------------------------------------------

def material(name, base, rough, metal, alpha=1.0, emission=None):
    m = bpy.data.materials.new(name)
    _, rgb = K._hex_rgb(base)
    m.diffuse_color = (*rgb, alpha)
    nodes = m.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    if emission:
        _, erg = K._hex_rgb(emission)
        bsdf.inputs["Emission Color"].default_value = (*erg, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 1.0
    return m


def build():
    K.reset_scene()
    coll = bpy.data.collections.new("PUZZLE_01")
    bpy.context.scene.collection.children.link(coll)

    M = {
        "slate": material("slate", "3a403f", 0.62, 0.0),
        "oak": material("oak", "6b4428", 0.55, 0.0),
        "metal": material("metal", "ffffff", 0.32, 1.0),
        "ceramic": material("ceramic", "ffffff", 0.38, 0.0),
        "labels": material("labels", "e9dfc6", 0.7, 0.0),
        "needle": material("needle", "1b1612", 0.4, 0.2),
        "fuse_window": material("fuse_window", "ffffff", 0.25, 0.0),
        "lamp_glass": material("lamp_glass", "6a4a22", 0.2, 0.0),
        "hit": material("hit", "ff00ff", 1.0, 0.0),
    }

    root = bpy.data.objects.new("puzzle_01_fuse_box", None)
    coll.objects.link(root)

    def empty(name, loc):
        ob = bpy.data.objects.new(name, None)
        coll.objects.link(ob)
        ob.location = bl(loc)
        ob.parent = root
        return ob

    tris = {}

    # --- Slate panel and oak case -------------------------------------------------------------
    slate = Builder("board_slate", [M["slate"]])
    box(slate, (-0.356, -0.456, 0.0), (0.356, 0.456, ZS), chamfer=0.006)
    # A recessed darker field behind the switch bank, like a second slab.
    box(slate, (-0.335, -0.315, ZS - 0.002), (0.335, 0.075, ZS + 0.004), "c8cccb", chamfer=0.003)
    tris["slate"] = slate.tris
    slate.finish(coll, root)

    oak = Builder("board_oak", [M["oak"]])
    W, H, D, F = 0.40, 0.50, 0.085, 0.046
    grain_a, grain_b = "ffffff", "d9c9b8"
    box(oak, (-W, H - F, 0), (W, H, D), grain_a, chamfer=0.01)          # top rail
    box(oak, (-W, -H, 0), (W, -H + F, D), grain_a, chamfer=0.01)        # bottom rail
    box(oak, (-W, -H + F, 0), (-W + F, H - F, D), grain_b, chamfer=0.01)  # left stile
    box(oak, (W - F, -H + F, 0), (W, H - F, D), grain_b, chamfer=0.01)    # right stile
    # inner bead moulding, a step down toward the slate
    box(oak, (-W + F, H - F - 0.012, 0), (W - F, H - F, ZS + 0.022), "b89c80", chamfer=0.006)
    box(oak, (-W + F, -H + F, 0), (W - F, -H + F + 0.012, ZS + 0.022), "b89c80", chamfer=0.006)
    box(oak, (-W + F, -H + F + 0.012, 0), (-W + F + 0.012, H - F - 0.012, ZS + 0.022), "b89c80", chamfer=0.006)
    box(oak, (W - F - 0.012, -H + F + 0.012, 0), (W - F, H - F - 0.012, ZS + 0.022), "b89c80", chamfer=0.006)
    # crown and plinth
    box(oak, (-W - 0.022, H, 0), (W + 0.022, H + 0.026, D + 0.02), grain_a, chamfer=0.012)
    box(oak, (-W - 0.012, H + 0.026, 0), (W + 0.012, H + 0.040, D + 0.008), grain_b, chamfer=0.006)
    box(oak, (-W - 0.016, -H - 0.024, 0), (W + 0.016, -H, D + 0.012), grain_a, chamfer=0.01)
    tris["oak"] = oak.tris
    oak.finish(coll, root)

    # --- Metal (copper, brass, nickel) and ceramic (porcelain, ebonite, cloth) ------------------
    metal = Builder("board_metal", [M["metal"]])
    cer = Builder("board_ceramic", [M["ceramic"]])
    labels = Builder("board_labels", [M["labels"]])
    labels.cap_mat = 0
    metal.cap_mat = 0  # unused (no caps on metal)

    for x in (-0.33, 0.33):
        for y in (-0.43, 0.43):
            dome_screw(metal, x, y, ZS, 0.008, NICKEL)

    # Ammeters: brass case, bezel, dial face (labels), needle hub.
    for rid, (mx, my) in METER.items():
        lathe(metal, (mx, my, ZS), [(0.084, 0.0), (0.084, 0.006), (0.077, 0.008), (0.077, 0.032),
                                    (0.081, 0.036), (0.079, 0.042), (0.071, 0.044), (0.068, 0.040),
                                    (0.067, 0.030)], 24, BRASS)
        lathe(labels, (mx, my, ZS), [(0.067, 0.030)], 24, cap_uv=f"meter_{rid}")
        lathe(metal, (mx, my, ZS + 0.030), [(0.0075, 0.0), (0.0075, 0.007), (0.004, 0.009), (0.0, 0.0095)], 10, BRASS)
        # terminal posts under the meter case
        for dx in (-0.03, 0.03):
            lathe(metal, (mx + dx, my - 0.094, ZS), [(0.006, 0.0), (0.006, 0.01), (0.0045, 0.012), (0.0045, 0.018), (0.0, 0.019)], 8, BRASS)

    # Riser fuse blocks: porcelain plinth, brass screw collar, brass plate.
    for sid, (sx, sy) in RISER.items():
        box(cer, (sx - 0.055, sy - 0.055, ZS), (sx + 0.055, sy + 0.055, ZS + 0.022), PORCELAIN, chamfer=0.009)
        lathe(metal, (sx, sy, ZS + 0.022), [(0.040, 0.0), (0.040, 0.004), (0.036, 0.006), (0.033, 0.006), (0.033, 0.002)], 16, BRASS)
        for dx, dy in ((-0.043, 0.043), (0.043, -0.043)):
            dome_screw(metal, sx + dx, sy + dy, ZS + 0.022, 0.0055)
        rid = sid.split("_")[1]
        # Riser name plate above its ammeter (below the block the bus bar would hide it).
        py = METER[rid][1] + 0.115
        box(metal, (sx - 0.062, py - 0.016, ZS), (sx + 0.062, py + 0.016, ZS + 0.003), BRASS)
        box(labels, (sx - 0.059, py - 0.013, ZS + 0.003), (sx + 0.059, py + 0.013, ZS + 0.0035), front_uv=f"plate_riser_{rid}")

    # Spare rack: one porcelain block with four collars, and its plate.
    box(cer, (-0.125, 0.118, ZS), (0.125, 0.372, ZS + 0.018), PORCELAIN, chamfer=0.01)
    for sx, sy in RACK.values():
        lathe(metal, (sx, sy, ZS + 0.018), [(0.037, 0.0), (0.037, 0.004), (0.034, 0.006), (0.031, 0.006), (0.031, 0.002)], 16, BRASS)
    for x in (-0.11, 0.11):
        for y in (0.133, 0.357):
            dome_screw(metal, x, y, ZS + 0.018, 0.005)
    box(metal, (-0.09, 0.388, ZS), (0.09, 0.422, ZS + 0.003), BRASS)
    box(labels, (-0.087, 0.391, ZS + 0.003), (0.087, 0.419, ZS + 0.0035), front_uv="plate_spare")
    # service plate at the very top, enamel on brass
    box(metal, (-0.075, 0.428, ZS), (0.075, 0.452, ZS + 0.003), BRASS)
    box(labels, (-0.072, 0.430, ZS + 0.003), (0.072, 0.450, ZS + 0.0035), front_uv="plate_service")

    # Bus bars on porcelain standoffs; risers feed them.
    for y in (BUS_A_Y, BUS_B_Y):
        box(metal, (-0.33, y - 0.008, ZS + 0.010), (0.33, y + 0.008, ZS + 0.017), COPPER, chamfer=0.002)
        for x in (-0.335, -0.065, 0.065, 0.335):
            lathe(cer, (x, y, ZS), [(0.011, 0.0), (0.011, 0.004), (0.008, 0.008), (0.008, 0.010), (0.0, 0.0105)], 10, PORCELAIN)

    # Knife switches: porcelain base, jaws, straps to the bus bars, hinge cheeks, tag lamp socket.
    for load, x in SWITCH_X.items():
        box(cer, (x - 0.038, HINGE_Y - 0.15, ZS), (x + 0.038, HINGE_Y + 0.15, ZS + 0.012), PORCELAIN_SHADE, chamfer=0.004)
        for dy in (-JAW_DY, JAW_DY):
            jy = HINGE_Y + dy
            box(metal, (x - 0.02, jy - 0.013, ZS + 0.012), (x + 0.02, jy + 0.013, ZS + 0.017), BRASS, chamfer=0.0015)
            for dx in (-0.0145, 0.0145):
                box(metal, (x + dx - 0.0022, jy - 0.011, ZS + 0.017), (x + dx + 0.0022, jy + 0.011, ZS + 0.047), COPPER, chamfer=0.001)
            # strap from the jaw block to its bus bar
            y0, y1 = (jy + 0.013, BUS_A_Y - 0.008) if dy > 0 else (BUS_B_Y + 0.008, jy - 0.013)
            box(metal, (x - 0.007, y0, ZS + 0.012), (x + 0.007, y1, ZS + 0.0155), COPPER_DARK)
        for dx in (-0.0215, 0.0215):
            box(metal, (x + dx - 0.003, HINGE_Y - 0.014, ZS + 0.012), (x + dx + 0.003, HINGE_Y + 0.014, HINGE_Z + 0.012), BRASS, chamfer=0.0015)
        for dy in (-0.135, 0.135):
            dome_screw(metal, x, HINGE_Y + dy, ZS + 0.012, 0.0045)
        # lamp socket and tag (with two brass tacks)
        lathe(cer, (x, LAMP_Y, ZS), [(0.0125, 0.0), (0.0125, 0.006), (0.010, 0.009), (0.0, 0.0095)], 12, EBONITE)
        tilt = (-1.6 if LOADS.index(load) % 2 == 0 else 1.4) * math.pi / 180
        cx, cy = x, TAG_Y

        def rot(px, py):
            c, s = math.cos(tilt), math.sin(tilt)
            return (cx + px * c - py * s, cy + px * s + py * c)

        hw, hh = 0.054, 0.041
        corners = [rot(-hw, -hh), rot(hw, -hh), rot(hw, hh), rot(-hw, hh)]
        zt = ZS + 0.0035
        labels.face([(p[0], p[1], zt) for p in corners], "ffffff", 0,
                    [atlas_uv(f"tag_{load}", 0, 1), atlas_uv(f"tag_{load}", 1, 1), atlas_uv(f"tag_{load}", 1, 0), atlas_uv(f"tag_{load}", 0, 0)])
        # tag backing (cloth thickness) so it does not z-fight the slate
        cer.face([(p[0], p[1], ZS + 0.001) for p in corners], "8c7a5c", 0)
        for px in (-hw + 0.008, hw - 0.008):
            tx, ty = rot(px, hh - 0.008)
            lathe(metal, (tx, ty, zt), [(0.0035, 0.0), (0.0025, 0.002), (0.0, 0.0028)], 6, BRASS)

    # Cloth-covered wire runs (knob-and-tube): service feeds into the meters, meters to the riser
    # blocks, riser A to bus A on the left, riser B to bus B down the right side.
    zw = ZS + 0.008
    for rid, color in (("a", CLOTH_BLACK), ("b", CLOTH_RED)):
        mx, my = METER[rid]
        side = -1 if rid == "a" else 1
        tube(cer, [(mx + side * 0.098, 0.47, zw), (mx + side * 0.098, my, zw), (mx + side * 0.08, my, ZS + 0.02)], 0.0055, color)
        for dx in (-0.03, 0.03):
            tube(cer, [(mx + dx, my - 0.094, ZS + 0.016), (mx + dx, my - 0.115, zw), (mx + dx, RISER[f"riser_{rid}"][1] + 0.05, zw)], 0.0045, color)
    tube(cer, [(-0.282, 0.125, zw), (-0.322, 0.125, zw), (-0.322, BUS_A_Y + 0.02, zw), (-0.318, BUS_A_Y + 0.006, ZS + 0.014)], 0.0055, CLOTH_BLACK)
    tube(cer, [(0.282, 0.125, zw), (0.344, 0.125, zw), (0.344, BUS_B_Y + 0.03, zw), (0.33, BUS_B_Y + 0.004, ZS + 0.014)], 0.0055, CLOTH_RED)
    # load wires leave each lamp socket and run out through the bottom rail
    for load, x in SWITCH_X.items():
        tube(cer, [(x + 0.012, LAMP_Y - 0.004, ZS + 0.004), (x + 0.048, LAMP_Y - 0.012, zw), (x + 0.058, -0.47, zw)], 0.004, CLOTH_OCHRE, sides=5)

    for name, b in (("metal", metal), ("ceramic", cer), ("labels", labels)):
        tris[name] = b.tris
        b.finish(coll, root)

    # --- Moving parts ---------------------------------------------------------------------------
    for rid, (mx, my) in METER.items():
        nb = Builder(f"PART_needle_{rid}", [M["needle"]])
        box(nb, (-0.0013, -0.012, -0.0006), (0.0013, 0.058, 0.0006))
        box(nb, (-0.0024, 0.040, -0.0005), (0.0024, 0.046, 0.0005))  # arrow barb
        box(nb, (-0.004, -0.016, -0.0008), (0.004, -0.008, 0.0008))  # counterweight
        tris[f"needle_{rid}"] = nb.tris
        nb.finish(coll, root, (mx, my, ZS + 0.0335))

    for sid, (sx, sy) in {**RISER, **RACK}.items():
        empty(f"PART_socket_{sid}", (sx, sy, RISER_SEAT_Z if sid.startswith("riser") else RACK_SEAT_Z))
    for load, x in SWITCH_X.items():
        empty(f"PART_blade_{load}", (x, HINGE_Y, HINGE_Z))
        empty(f"SEAT_lamp_{load}", (x, LAMP_Y, ZS + 0.006))

    # The fuse: brass Edison screw shell, glass body, mica window (fuse_window, atlas cell 0).
    fz = Builder("PART_fuse", [M["metal"], M["fuse_window"]])
    shell = [(0.0, -0.007), (0.024, -0.007)]
    for i in range(3):
        z = -0.006 + i * 0.0035
        shell += [(0.0255, z + 0.0009), (0.0235, z + 0.0026)]
    shell += [(0.026, 0.0045), (0.029, 0.005)]
    lathe(fz, (0, 0, 0), shell, 14, BRASS, 0)
    fz.cap_mat = 1
    fz.default_uv = atlas_uv("fuse_cell", 0.03, 0.03)
    # body: UVs at the cell's corner, painted body colour in every cell
    lathe(fz, (0, 0, 0), [(0.029, 0.005), (0.0305, 0.008), (0.0305, 0.018), (0.028, 0.022), (0.0245, 0.0235)], 14, "ffffff", 1)
    lathe(fz, (0, 0, 0), [(0.0245, 0.0235)], 14, cap_uv="fuse_cell")
    tris["fuse"] = fz.tris
    fz.finish(coll, root, (0.0, 0.0, -0.2))

    # The blade: twin copper blades, brass hub, ebonite crossbar and turned handle. Rest: along +Z.
    bd = Builder("PART_blade", [M["metal"], M["ceramic"]])
    for dx in (-0.0105, 0.0105):
        box(bd, (dx - 0.002, -0.0085, -0.006), (dx + 0.002, 0.0085, 0.118), COPPER, 0, chamfer=0.0008)
    lathe(bd, (-0.018, 0, 0), [(0.0, 0.0), (0.0065, 0.0), (0.0065, 0.036), (0.0, 0.036)], 12, BRASS, 0, axis="x", smooth=False)
    box(bd, (-0.021, -0.0095, 0.100), (0.021, 0.0095, 0.118), EBONITE, 1, chamfer=0.003)
    lathe(bd, (0, 0, 0.118), [(0.0, 0.0), (0.0085, 0.0), (0.0075, 0.008), (0.0105, 0.02), (0.0135, 0.036),
                              (0.0125, 0.048), (0.0085, 0.056), (0.0, 0.058)], 14, EBONITE, 1)
    tris["blade"] = bd.tris
    bd.finish(coll, root, (0.0, -0.2, -0.2))

    lp = Builder("PART_lamp", [M["lamp_glass"]])
    lathe(lp, (0, 0, 0), [(0.0, -0.001), (0.011, 0.001), (0.0145, 0.009), (0.013, 0.018), (0.0075, 0.024), (0.0, 0.026)], 12)
    tris["lamp"] = lp.tris
    lp.finish(coll, root, (0.2, -0.2, -0.2))

    # --- Pick volumes ---------------------------------------------------------------------------
    hits = {}
    for sid, (sx, sy) in RISER.items():
        hits[f"socket_{sid}"] = ((sx - 0.055, sy - 0.055, 0.0), (sx + 0.055, sy + 0.055, 0.09))
    for sid, (sx, sy) in RACK.items():
        hits[f"socket_{sid}"] = ((sx - 0.055, sy - 0.055, 0.0), (sx + 0.055, sy + 0.055, 0.09))
    for load, x in SWITCH_X.items():
        hits[f"blade_{load}"] = ((x - 0.06, HINGE_Y - 0.165, 0.0), (x + 0.06, HINGE_Y + 0.165, 0.2))
    for cid, (lo, hi) in hits.items():
        hb = Builder(f"HIT_{cid}", [M["hit"]])
        centre = tuple((lo[i] + hi[i]) / 2 for i in range(3))
        half = tuple((hi[i] - lo[i]) / 2 for i in range(3))
        box(hb, tuple(-h for h in half), half)
        hb.finish(coll, root, centre)

    total = sum(tris.values())
    print(f"[puzzle_01] triangles by object: {tris}")
    print(f"[puzzle_01] visible triangles: {total}")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for ob in bpy.context.scene.objects:
        ob.select_set(ob.users_collection[0] is coll if ob.users_collection else False)
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
        export_materials="EXPORT", export_texcoords=True, export_normals=True, export_cameras=False,
        export_lights=False, export_extras=False, export_animations=False, export_tangents=False,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_attributes=False,
        export_image_format="NONE",
    )
    K.pack_glb(OUT)
    print(f"[puzzle_01] wrote {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) / 1024:.1f} KiB)")


build()
