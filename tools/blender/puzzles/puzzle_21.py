"""Puzzle 21 hero model: the clipper ship's iron strongbox in the chandlery wall (tier B,
docs/12 section 3.3).

    /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
        --python-exit-code 1 --python tools/blender/puzzles/puzzle_21.py [-- --preview <dir>]

Writes public/assets/puzzles/puzzle_21.glb. Deterministic: bmesh only, no randomness, no
operators except the glTF export (and the optional self-review render).

Model rules (src/puzzles/world/README.md): Blender front view = device face (-Y), which the
exporter turns into glTF +Z; +Z up becomes glTF +Y; origin at the centre of the back plate.
Nodes: PART_door (hinge pivot), and as its children PART_dial (spins about its local glTF Z),
PART_lever (pivot on the door face) and PART_pin_1..3 (tumbler indicators that drop as stages
seat). HIT_dial and HIT_lever are root-level boxes with translation only, so their model-space
bounds are translation + accessor min/max (the B4 test reads them that way). No lights.

Size: the parts below are drawn at design size (a 0.98 m flange) and the whole model is scaled
by SCALE (0.8) as each mesh is finished, so the safe is 0.784 m square and 0.275 m deep. The
level's stand-in (WharfStoryProps, `PZLSTAND_puzzle_21_clipper_ship_safe`) is hidden by the tier B
host while the safe is mounted, so the model no longer has to cover it; the manifest's
`mountOffset` sets the back plate against the chandlery wall. HITS are design-size too; the
exported boxes (and PUZZLE21_HITS in the manifest) are HITS x SCALE.

Materials: one per mesh (one draw each) with per-corner colour (COLOR_0) for paint, brass
inlay, wax-filled engraving and the dark interior.

Dial convention: number n is engraved 15n degrees ANTICLOCKWISE from the top index (as the
player sees it), so turning the dial clockwise (+1, "starboard / right") brings the next higher
number under the index, and anticlockwise (-1, "port / left") the next lower one.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import sotgg_kit as K  # noqa: E402  (shared kit: scene reset, box and lathe pieces, colour maths)

REPO_ROOT = K.REPO_ROOT
OUT = os.path.join(REPO_ROOT, "public", "assets", "puzzles", "puzzle_21.glb")
COL = "Col"
SCALE = 0.8                          # design size -> exported size (see the docstring)

# ----------------------------------------------------------------------------- dimensions (m)
W, H, D = 0.98, 0.98, 0.33          # flange: width, height, standoff from the wall
OW, OH = 0.628, 0.708               # door opening
DW, DH = 0.62, 0.70                 # door leaf
Y_F = -(D + 0.014)                  # door front face (Blender y; glTF z = 0.344)
Y_B = -(D - 0.05)                   # door back face
PIVOT = Vector((-DW / 2 - 0.016, Y_F, 0.0))   # hinge axis (vertical)
HINGE_Z = (0.24, -0.24)
DIAL_C = Vector((-0.08, Y_F, 0.04))  # dial centre on the door face
DIAL_R = 0.092
LEVER_C = Vector((0.115, Y_F, -0.015))
LEVER_LEN = 0.15
PIN_X = (-0.145, -0.08, -0.015)
PIN_REST_Z = 0.252                  # unseated (top of slot); a seated pin drops 0.034
PIN_Y = Y_F - 0.005

# Pick boxes in glTF model space (x, y up, z out of the face): keep in step with PUZZLE21_HITS
# in src/puzzles/catC_tech2/puzzle_21_clipper_ship_safe/world/manifest.ts (a test compares them).
HITS = {
    "dial": ((-0.205, -0.085, 0.33), (0.045, 0.165, 0.415)),
    "lever": ((0.065, -0.135, 0.33), (0.305, 0.105, 0.405)),
}

# ----------------------------------------------------------------------------- colours (sRGB hex)
IRON = "35322e"          # blackened ship's iron
IRON_EDGE = "46423c"     # beads, straps, mouldings
IRON_WORN = "5c564c"     # rivet heads and knuckles, polished by hands
INTERIOR = "17130f"
STRIPE = "b08a3c"        # gilt pinstripe
BRASS = "c29a4a"
BRASS_BRIGHT = "e4c477"
BRASS_DARK = "8e6d33"
WAX = "120e0a"           # wax-filled engraving
SLOT = "0b0a09"
LEDGER = "5a2e1c"
PAPER = "cbbd98"


def lin(hex_color):
    return K._hex_rgb(hex_color)[1]


ROT_FACE = Matrix.Rotation(math.radians(90.0), 4, "X")   # lathe +Z axis -> Blender -Y (toward player)


def at(v):
    return Matrix.Translation(Vector(v))


# ----------------------------------------------------------------------------- mesh builder


class Part:
    """One output mesh: pieces are merged with a per-corner colour; one material."""

    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new(COL)   # byte colour, sRGB encoded (as the kit)

    def add(self, piece, color, M=None, smooth=False):
        M = M or Matrix.Identity(4)
        stored = K._col_enc(lin(color))
        piece.verts.ensure_lookup_table()
        piece.verts.index_update()
        verts = [self.bm.verts.new(M @ v.co) for v in piece.verts]
        flip = M.to_3x3().determinant() < 0
        for f in piece.faces:
            ids = [verts[v.index] for v in f.verts]
            if flip:
                ids.reverse()
            nf = self.bm.faces.new(ids)
            nf.smooth = smooth
            for loop in nf.loops:
                loop[self.col] = stored
        piece.free()

    def quad(self, pts, normal, color):
        """Planar quad (or polygon) facing `normal`."""
        pts = [Vector(p) for p in pts]
        bm = bmesh.new()
        n = (pts[1] - pts[0]).cross(pts[2] - pts[1])
        if n.dot(Vector(normal)) < 0:
            pts.reverse()
        bm.faces.new([bm.verts.new(p) for p in pts])
        self.add(bm, color)

    def front_rect(self, x0, z0, x1, z1, y, color):
        self.quad([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], (0, -1, 0), color)

    def box(self, lo, hi, color, bevel=0.0, edges=None):
        self.add(K._p_box(*lo, *hi, bevel=bevel, segments=1, edges=edges), color)

    def lathe(self, profile, color, M, segments=16, smooth=True, phase=None):
        self.add(lathe_piece(profile, segments, phase), color, M, smooth=smooth)

    def finish(self, name, material, origin, parent=None):
        """Mesh in world coordinates -> object with its origin at `origin` (world), scaled by SCALE."""
        bmesh.ops.scale(self.bm, vec=Vector((SCALE, SCALE, SCALE)), verts=self.bm.verts)
        origin = Vector(origin) * SCALE
        bmesh.ops.translate(self.bm, verts=self.bm.verts, vec=-origin)
        if material.name == "safe_brass":
            # Bake the relief of the knurl, domed pins and lever into their vertex finish.
            self.bm.normal_update()
            direction = Vector((-0.55, -0.45, 0.70)).normalized()
            for face in self.bm.faces:
                for loop in face.loops:
                    normal = loop.vert.normal if face.smooth else face.normal
                    shade = 0.42 + 0.65 * max(0.0, normal.dot(direction))
                    rgb = K._col_dec(loop[self.col])
                    loop[self.col] = K._col_enc(tuple(channel * shade for channel in rgb))
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        ca = me.color_attributes.get(COL)
        me.color_attributes.active_color = ca
        me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
        me.materials.append(material)
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if parent is not None:
            ob.parent = parent
            ob.location = Vector(origin) - parent.matrix_world.translation
        else:
            ob.location = Vector(origin)
        bpy.context.view_layer.update()
        return ob


def lathe_piece(profile, segments, phase=None):
    """The kit's lathe without its end caps (every cap here is hidden against a face). Profiles
    run outer-to-inner across a top so faces point out along +Z."""
    bm = K._p_lathe(profile, segments=segments, phase=phase)
    caps = [f for f in bm.faces if len(f.verts) > 4]
    bmesh.ops.delete(bm, geom=caps, context="FACES_ONLY")
    return bm


def material(name, metallic=0.18, roughness=0.55, *, unlit=False, emission_color=None):
    m = bpy.data.materials.new(name)
    m.use_backface_culling = True
    nodes = m.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = COL
    if unlit:
        # Preserve the ivory brass and dark wax as separate vertex colours at night.
        output = nodes.get("Material Output")
        m.node_tree.links.new(attr.outputs["Color"], output.inputs["Surface"])
    else:
        m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission_color:
            bsdf.inputs["Emission Color"].default_value = (*lin(emission_color), 1.0)
            bsdf.inputs["Emission Strength"].default_value = 0.7
    return m


def rivet(part, x, y, z, color=IRON_WORN, r=0.0065):
    """Low domed rivet head on a face pointing -Y (toward the player)."""
    part.add(lathe_piece([(r, 0.0), (r * 0.6, 0.0036), (0.0, 0.0048)], 6, 0.0), color, at((x, y, z)) @ ROT_FACE, smooth=True)


def rivet_row(part, a, b, count, skip=None, **kw):
    a, b = Vector(a), Vector(b)
    for i in range(count):
        t = i / (count - 1) if count > 1 else 0.5
        p = a.lerp(b, t)
        if skip and skip(p):
            continue
        rivet(part, p.x, p.y, p.z, **kw)


def frame_bars(part, xa, za, xb, zb, y0, y1, color, bevel=0.0025):
    """A rectangular raised bead: outer half-size (xa, za), inner (xb, zb), from y0 (front) to y1."""
    for lo, hi in (
        ((-xa, y0, zb), (xa, y1, za)),
        ((-xa, y0, -za), (xa, y1, -zb)),
        ((-xa, y0, -zb), (-xb, y1, zb)),
        ((xb, y0, -zb), (xa, y1, zb)),
    ):
        part.box(lo, hi, color, bevel=bevel, edges={"-y"})


def pinstripe(part, sx, sz, y, w=0.0028, dots=True):
    """Gilt line rectangle of half-size (sx, sz) with a fan of dots inside each corner."""
    part.front_rect(-sx, sz - w, sx, sz, y, STRIPE)
    part.front_rect(-sx, -sz, sx, -sz + w, y, STRIPE)
    part.front_rect(-sx, -sz, -sx + w, sz, y, STRIPE)
    part.front_rect(sx - w, -sz, sx, sz, y, STRIPE)
    if not dots:
        return
    for cx in (-1, 1):
        for cz in (-1, 1):
            for i in range(3):
                a = math.radians(15 + 30 * i)
                x = cx * (sx - 0.018 * math.cos(a) - 0.006)
                z = cz * (sz - 0.018 * math.sin(a) - 0.006)
                part.front_rect(x - 0.002, z - 0.002, x + 0.002, z + 0.002, y, STRIPE)


def text_piece(s, size, resolution=2):
    """Flat filled glyphs from Blender's built-in font, centred, in the XY plane facing +Z."""
    cu = bpy.data.curves.new(f"txt_{s}", type="FONT")
    cu.body = s
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.resolution_u = resolution
    cu.space_character = 0.92
    ob = bpy.data.objects.new(f"txt_{s}", cu)
    bpy.context.scene.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(me)
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob)
    bpy.data.curves.remove(cu)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    return bm


# ----------------------------------------------------------------------------- body (static)


def build_body(m_iron):
    p = Part()
    b = 0.016
    # Shell: bevelled box with the front face removed (the flange ring replaces it).
    shell = K._p_box(-W / 2, -D, -H / 2, W / 2, 0.0, H / 2, bevel=b, segments=1)
    front = [f for f in shell.faces if f.normal.y < -0.99 and abs(f.calc_center_median().y + D) < 1e-6]
    bmesh.ops.delete(shell, geom=front, context="FACES_ONLY")
    p.add(shell, IRON)
    fx, fz = W / 2 - b, H / 2 - b
    ox, oz = OW / 2, OH / 2
    p.front_rect(-fx, oz, fx, fz, -D, IRON)
    p.front_rect(-fx, -fz, fx, -oz, -D, IRON)
    p.front_rect(-fx, -oz, -ox, oz, -D, IRON)
    p.front_rect(ox, -oz, fx, oz, -D, IRON)
    # Jamb (iron, 5 cm) then the dark interior, all facing inward.
    yj, yb = -D + 0.05, -0.235
    for (x0, z0), (x1, z1), n in (
        ((-ox, -oz), (ox, -oz), (0, 0, 1)),
        ((-ox, oz), (ox, oz), (0, 0, -1)),
        ((-ox, -oz), (-ox, oz), (1, 0, 0)),
        ((ox, -oz), (ox, oz), (-1, 0, 0)),
    ):
        p.quad([(x0, -D, z0), (x1, -D, z1), (x1, yj, z1), (x0, yj, z0)], n, IRON_EDGE)
        p.quad([(x0, yj, z0), (x1, yj, z1), (x1, yb, z1), (x0, yb, z0)], n, INTERIOR)
    p.quad([(-ox, yb, -oz), (ox, yb, -oz), (ox, yb, oz), (-ox, yb, oz)], (0, -1, 0), INTERIOR)
    # A ledger and a tied bundle of papers on the floor of the box (seen when the door swings).
    p.box((-0.24, -0.30, -oz), (0.0, -0.24, -oz + 0.05), LEDGER, bevel=0.004)
    p.box((0.04, -0.295, -oz), (0.24, -0.245, -oz + 0.032), PAPER, bevel=0.002)
    p.box((0.13, -0.298, -oz), (0.145, -0.242, -oz + 0.034), "7a2a22")
    # Heavy bead round the outer edge and a lip round the opening.
    frame_bars(p, W / 2 - 0.02, H / 2 - 0.02, W / 2 - 0.052, H / 2 - 0.052, -D - 0.007, -D, IRON_EDGE, bevel=0.003)
    frame_bars(p, ox + 0.024, oz + 0.024, ox, oz, -D - 0.009, -D, IRON_EDGE, bevel=0.003)
    # Gilt line between the bead and the lip.
    pinstripe(p, W / 2 - 0.066, H / 2 - 0.066, -D - 0.0004, dots=False)
    # Rivet rows round the flange band; brass bosses at the corners; maker's plate on top.
    rx, rz = (ox + 0.024 + W / 2 - 0.066) / 2 + 0.0, (oz + 0.024 + H / 2 - 0.066) / 2
    rivet_row(p, (-rx, -D, -rz + 0.08), (-rx, -D, rz - 0.08), 9)
    rivet_row(p, (rx, -D, -rz + 0.08), (rx, -D, rz - 0.08), 9)
    rivet_row(p, (-rx + 0.08, -D, -rz), (rx - 0.08, -D, -rz), 9)
    rivet_row(p, (-rx + 0.08, -D, rz), (rx - 0.08, -D, rz), 9, skip=lambda q: abs(q.x) < 0.16)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.lathe([(0.026, 0.0), (0.024, 0.004), (0.016, 0.009), (0.007, 0.012), (0.0, 0.0125)], BRASS_DARK,
                    at((sx * rx, -D, sz * rz)) @ ROT_FACE, segments=12)
    p.box((-0.135, -D - 0.005, rz - 0.022), (0.135, -D, rz + 0.022), BRASS_DARK, bevel=0.002, edges={"-y"})
    for i, (w_, z_) in enumerate(((0.105, 0.007), (0.07, -0.007))):
        p.front_rect(-w_, z_ + rz - 0.0022, w_, z_ + rz + 0.0022, -D - 0.0052, WAX)
    rivet(p, -0.12, -D - 0.005, rz, r=0.0045, color=BRASS)
    rivet(p, 0.12, -D - 0.005, rz, r=0.0045, color=BRASS)
    # Hinges: leaves on the flange lip and the outer knuckles of each hinge.
    for zc in HINGE_Z:
        p.box((-ox - 0.06, -D - 0.013, zc - 0.05), (PIVOT.x, -D - 0.009, zc + 0.05), IRON_EDGE, bevel=0.002)
        for k0, k1 in ((zc + 0.017, zc + 0.05), (zc - 0.05, zc - 0.017)):
            p.lathe([(0.0, k0 - 0.002), (0.0135, k0), (0.014, (k0 + k1) / 2), (0.0135, k1), (0.0, k1 + 0.002)],
                    IRON_WORN, at((PIVOT.x, PIVOT.y, 0.0)), segments=10)
        rivet(p, -ox - 0.042, -D - 0.013, zc + 0.03)
        rivet(p, -ox - 0.042, -D - 0.013, zc - 0.03)
    return p.finish("SAFE_body", m_iron, (0.0, 0.0, 0.0))


# ----------------------------------------------------------------------------- door and its parts


def build_door(m_iron):
    p = Part()
    p.box((-DW / 2, Y_F, -DH / 2), (DW / 2, Y_B, DH / 2), IRON, bevel=0.007, edges={"-y"})
    # Raised border moulding with rivets, and a gilt pinstripe panel inside it.
    inset, wid, th = 0.018, 0.034, 0.006
    xa, xb = DW / 2 - inset, DW / 2 - inset - wid
    za, zb = DH / 2 - inset, DH / 2 - inset - wid
    yf = Y_F - th
    frame_bars(p, xa, za, xb, zb, yf, Y_F, IRON_EDGE)
    xm, zm = (xa + xb) / 2, (za + zb) / 2
    rivet_row(p, (-xm, yf, zm), (xm, yf, zm), 8)
    rivet_row(p, (-xm, yf, -zm), (xm, yf, -zm), 8)
    rivet_row(p, (-xm, yf, -zm + 0.09), (-xm, yf, zm - 0.09), 5)
    rivet_row(p, (xm, yf, -zm + 0.09), (xm, yf, zm - 0.09), 5)
    pinstripe(p, xb - 0.014, zb - 0.014, Y_F - 0.0004)
    # Brass escutcheon round the dial, with the fixed index at the top.
    p.lathe([(0.12, 0.0005), (0.112, 0.006), (0.097, 0.0045), (0.093, 0.0005)], BRASS_DARK, at(DIAL_C) @ ROT_FACE, segments=32)
    tip = DIAL_C + Vector((0.0, -0.0062, DIAL_R + 0.004))
    tri = bmesh.new()
    v = [tri.verts.new(q) for q in (
        tip + Vector((-0.009, 0.0, 0.018)), tip + Vector((0.009, 0.0, 0.018)), tip,
        tip + Vector((-0.009, 0.0062, 0.018)), tip + Vector((0.009, 0.0062, 0.018)), tip + Vector((0.0, 0.0062, 0.0)),
    )]
    tri.faces.new((v[0], v[2], v[1]))
    tri.faces.new((v[0], v[1], v[4], v[3]))
    tri.faces.new((v[0], v[3], v[5], v[2]))
    tri.faces.new((v[1], v[2], v[5], v[4]))
    p.add(tri, BRASS_BRIGHT)
    # Tumbler window above the dial: iron plate with three dark slots the pins ride in.
    x0, x1 = DIAL_C.x - 0.105, DIAL_C.x + 0.105
    p.box((x0, Y_F - 0.005, 0.19), (x1, Y_F, 0.275), IRON_EDGE, bevel=0.003, edges={"-y"})
    for x in PIN_X:
        p.front_rect(x - 0.0095, PIN_REST_Z - 0.048, x + 0.0095, PIN_REST_Z + 0.014, Y_F - 0.0052, SLOT)
        # seat mark under each slot: a short gilt bar
        p.front_rect(x - 0.012, PIN_REST_Z - 0.057, x + 0.012, PIN_REST_Z - 0.054, Y_F - 0.0052, STRIPE)
    rivet(p, x0 + 0.01, Y_F - 0.005, 0.2325, r=0.005)
    rivet(p, x1 - 0.01, Y_F - 0.005, 0.2325, r=0.005)
    # Keyhole escutcheon above the lever (the strongbox's second lock, long since lost its key).
    kc = Vector((LEVER_C.x + 0.075, Y_F, 0.2))
    p.lathe([(0.024, 0.0), (0.022, 0.003), (0.0, 0.004)], BRASS_DARK, at(kc) @ ROT_FACE, segments=14)
    p.front_rect(kc.x - 0.0035, kc.z - 0.014, kc.x + 0.0035, kc.z - 0.002, Y_F - 0.0041, SLOT)
    p.lathe([(0.0055, 0.0), (0.0, 0.0001)], SLOT, at(kc + Vector((0.0, -0.0041, 0.002))) @ ROT_FACE, segments=8)
    # Plain bronze cartouche below the dial.
    cz = -0.205
    p.lathe([(1.0, 0.0005), (0.95, 0.0045), (0.0, 0.005)], BRASS_DARK,
            at((0.0, Y_F, cz)) @ Matrix.Diagonal((0.15, 1.0, 0.042, 1.0)) @ ROT_FACE, segments=24)
    # Lever rosette.
    p.lathe([(0.036, 0.0), (0.034, 0.004), (0.026, 0.008), (0.0, 0.009)], BRASS_DARK, at(LEVER_C) @ ROT_FACE, segments=16)
    # Short strap hinges over the border, and the middle knuckles on the hinge axis.
    for zc in HINGE_Z:
        p.box((PIVOT.x, Y_F - 0.009, zc - 0.017), (-DW / 2 + 0.085, Y_F - 0.004, zc + 0.017), IRON_EDGE, bevel=0.002, edges={"-y"})
        p.lathe([(0.017, 0.0), (0.0, 0.004)], IRON_EDGE, at((-DW / 2 + 0.085, Y_F - 0.009, zc)) @ ROT_FACE, segments=8)
        rivet(p, -DW / 2 + 0.05, Y_F - 0.009, zc, r=0.0055)
        p.lathe([(0.0, zc - 0.015), (0.0135, zc - 0.0155), (0.014, zc), (0.0135, zc + 0.0155), (0.0, zc + 0.015)],
                IRON_WORN, at((PIVOT.x, PIVOT.y, 0.0)), segments=10)
    # Back of the door: the bolt-work cover plate.
    p.box((-0.25, Y_B, -0.29), (0.25, Y_B + 0.012, 0.29), IRON_EDGE, bevel=0.003)
    for x, z in ((-0.22, 0.26), (0.22, 0.26), (-0.22, -0.26), (0.22, -0.26)):
        p.lathe([(0.008, 0.0), (0.0, 0.003)], IRON_WORN, at((x, Y_B + 0.012, z)) @ Matrix.Rotation(math.radians(-90.0), 4, "X"), segments=6)
    # Project the number window onto the door face, above the seating lever. The view
    # paints the hour onto this UV patch. All other faces sample the plain border.
    uv = p.bm.loops.layers.uv.new("Index window")
    for face in p.bm.faces:
        on_front = all(abs(v.co.y - Y_F) < 1e-6 for v in face.verts)
        for loop in face.loops:
            co = loop.vert.co
            loop[uv].uv = ((co.x - 0.025) / 0.17, (co.z - 0.048) / 0.105) if on_front else (0, 0)
    return p.finish("PART_door", m_iron, PIVOT)


def build_dial(m_brass, parent):
    p = Part()
    M = at(DIAL_C) @ ROT_FACE
    # Skirt and knurled rim: 80 corners alternating out and in make 40 crisp ridges.
    n = 80
    rings = [(0.0, 0.082, False), (0.004, 0.0895, False), (0.0065, DIAL_R, True), (0.0245, DIAL_R, True), (0.0275, 0.0885, False)]
    bm = bmesh.new()
    vr = []
    for z, r, knurl in rings:
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n
            rr = r - (0.0028 if (knurl and i % 2) else 0.0)
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
        vr.append(ring)
    for ra, rb in zip(vr, vr[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
    p.add(bm, BRASS, M, smooth=False)
    # Face: a shallow chamfer then the flat engraved ring, then the hub boss and grip knob.
    p.lathe([(0.0885, 0.0275), (0.084, 0.0292), (0.044, 0.0292)], BRASS_BRIGHT, M, segments=48, smooth=True)
    knob = [(0.044, 0.0292), (0.040, 0.0335), (0.034, 0.035), (0.031, 0.040), (0.030, 0.052),
            (0.028, 0.057), (0.020, 0.0605), (0.0, 0.0615)]
    p.lathe(knob, BRASS, M, segments=18, smooth=True)
    # Engraved graduations: a long stroke at every number, two short strokes between.
    face_z = 0.0294
    for i in range(72):
        a = math.radians(90.0 + 5.0 * i)
        major = i % 3 == 0
        r0, r1 = (0.0745, 0.0855) if major else (0.0795, 0.0855)
        w = 0.0011 if major else 0.0007
        c, s = math.cos(a), math.sin(a)
        tx, ty = -s * w, c * w
        q = bmesh.new()
        vs = [q.verts.new(pt) for pt in (
            (r0 * c - tx, r0 * s - ty, face_z), (r1 * c - tx, r1 * s - ty, face_z),
            (r1 * c + tx, r1 * s + ty, face_z), (r0 * c + tx, r0 * s + ty, face_z))]
        q.faces.new(vs)
        p.add(q, WAX, M)
    # Numbers 0..23, upright toward the rim, anticlockwise from the index.
    for num in range(24):
        a = math.radians(90.0 + 15.0 * num)
        g = text_piece(str(num), 0.0135 if num < 10 else 0.0122)
        Mt = M @ at((0.0615 * math.cos(a), 0.0615 * math.sin(a), face_z + 0.0001)) @ Matrix.Rotation(a - math.pi / 2, 4, "Z")
        p.add(g, WAX, Mt)
    # A cut line on the grip top pointing at the number under the index.
    q = bmesh.new()
    vs = [q.verts.new(pt) for pt in ((-0.0012, 0.004, 0.0617), (0.0012, 0.004, 0.0617), (0.0012, 0.022, 0.0586), (-0.0012, 0.022, 0.0586))]
    q.faces.new(vs)
    p.add(q, WAX, M)
    return p.finish("PART_dial", m_brass, DIAL_C, parent)


def build_lever(m_brass, parent):
    p = Part()
    M = at(LEVER_C) @ ROT_FACE
    p.lathe([(0.0, 0.009), (0.022, 0.009), (0.022, 0.02), (0.018, 0.026), (0.0, 0.027)], "3d3a35", M, segments=14)
    # Tapered arm standing off the door, toward the player's right.
    arm = K._p_prism([(0.0, -0.014), (LEVER_LEN, -0.0095), (LEVER_LEN, 0.0095), (0.0, 0.014)],
                     (0.0, 0.0, 0.0), Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 0.012)))
    p.add(arm, BRASS_DARK, M @ at((0.0, 0.0, 0.012)))
    # Turned brass grip at the end, pointing out of the door.
    grip = [(0.0, 0.012), (0.011, 0.012), (0.009, 0.024), (0.010, 0.036), (0.016, 0.046), (0.014, 0.054), (0.0, 0.057)]
    p.lathe(grip, BRASS, M @ at((LEVER_LEN, 0.0, 0.0)), segments=12)
    return p.finish("PART_lever", m_brass, LEVER_C, parent)


def build_pin(index, m_brass, parent):
    p = Part()
    c = Vector((PIN_X[index], PIN_Y, PIN_REST_Z))
    prof = [(0.0, -0.004), (0.0075, -0.004), (0.0075, 0.012), (0.0115, 0.013), (0.0115, 0.017), (0.008, 0.021), (0.0, 0.0225)]
    p.lathe(prof, BRASS_BRIGHT, at(c) @ ROT_FACE, segments=12)
    return p.finish(f"PART_pin_{index + 1}", m_brass, c, parent)


def build_hits(m_hit):
    for control, (lo, hi) in HITS.items():
        # glTF (x, y, z) -> Blender (x, -z, y)
        blo = Vector((lo[0], -hi[2], lo[1]))
        bhi = Vector((hi[0], -lo[2], hi[1]))
        p = Part()
        p.box(blo, bhi, "ff00ff")
        p.finish(f"HIT_{control}", m_hit, (blo + bhi) / 2)


def build():
    K.reset_scene()
    m_iron = material("safe_iron", emission_color="23201b")
    m_brass = material("safe_brass", unlit=True)
    m_hit = bpy.data.materials.new("hit")
    build_body(m_iron)
    door = build_door(m_iron)
    build_dial(m_brass, door)
    build_lever(m_brass, door)
    for i in range(3):
        build_pin(i, m_brass, door)
    build_hits(m_hit)


def export():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    for ob in bpy.data.objects:
        ob.select_set(ob.type == "MESH")
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
        export_materials="EXPORT", export_texcoords=True, export_normals=True, export_cameras=False,
        export_lights=False, export_extras=False, export_animations=False, export_tangents=False,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_attributes=False,
        export_image_format="NONE",
    )
    K.pack_glb(OUT)
    tris = {}
    for ob in bpy.data.objects:
        if ob.type == "MESH":
            tris[ob.name] = sum(len(poly.vertices) - 2 for poly in ob.data.polygons)
    visible = sum(v for k, v in tris.items() if not k.startswith("HIT_"))
    for k in sorted(tris):
        print(f"[puzzle_21] {k:<12} {tris[k]:>5} triangles")
    print(f"[puzzle_21] visible triangles {visible} -> {os.path.relpath(OUT, REPO_ROOT)}")


def preview(out_dir, door_open=False, dial_steps=0):
    """Self-review stills (not part of the build output)."""
    door = bpy.data.objects["PART_door"]
    dial = bpy.data.objects["PART_dial"]
    for ob in bpy.data.objects:
        if ob.name.startswith("HIT_"):
            ob.hide_render = True
    door.rotation_euler = (0.0, 0.0, math.radians(-70.0) if door_open else 0.0)
    dial.rotation_euler = (0.0, math.radians(15.0 * dial_steps), 0.0)
    tag = "open" if door_open else f"dial{dial_steps}"
    K.render_preview(os.path.join(out_dir, f"p21-front-{tag}.png"), (0.0, -2.2, 0.05), (0.0, -0.2, 0.0), lens=50.0,
                     resolution=(900, 900), fill=60.0, exposure=0.0)
    K.render_preview(os.path.join(out_dir, f"p21-three-quarter-{tag}.png"), (1.1, -1.8, 0.35), (0.0, -0.2, 0.0), lens=50.0,
                     resolution=(900, 900), fill=60.0, exposure=0.0)
    K.render_preview(os.path.join(out_dir, f"p21-dial-{tag}.png"), (0.0, -0.95, 0.04), (0.02, -0.25, 0.04), lens=50.0,
                     resolution=(900, 900), fill=30.0, exposure=0.0)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    build()
    export()
    if "--preview" in argv:
        out_dir = argv[argv.index("--preview") + 1]
        preview(out_dir)
        preview(out_dir, dial_steps=3)
        preview(out_dir, door_open=True)
