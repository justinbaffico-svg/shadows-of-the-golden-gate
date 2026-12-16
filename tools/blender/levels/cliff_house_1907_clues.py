"""Cliff House 1907 clue geometry: the glb story-state nodes and the set details the 1907 lines name.

Coordinates are Blender world metres, Z up (three.js: x, y = blender z, z = -blender y).

Every story node is ONE highlight node with ONE material (colour comes from vertex colour), so each costs
exactly one draw call and the runtime can hide it by name. Static set dressing built here stays inside
materials its chunk already draws on Mobile, so it adds no draw calls at all.
"""

import math

import bmesh
from mathutils import Matrix, Vector

import sotgg_kit as K

BRASS = "brass"
CREAM = ("paintedTimber", "e8dcc4")    # vertex-tinted carrier for matte painted, wooden and paper things
PORC = "porcelain"                     # vertex-tinted carrier for glossy things (cellar only: not palette-merged)
PLASTER = "plaster"
WARM_GLOW = ("emissive", "ffc98a")

# engine base colours of the vertex-tinted materials (src/scenes/shared/texture-gen.ts)
_BASE = {"cream": "e8dcc4", "porc": "f1efe8", "plaster": "cdbfae", "brass": "c9a043"}


def _ratio(base, hex_color):
    """Vertex-colour multiplier that turns the material's base colour into `hex_color` (clipped at 1)."""
    b, t = K.tint_rgb(_BASE[base]), K.tint_rgb(hex_color)
    return tuple(min(1.0, t[i] / b[i]) for i in range(3))


def _cream(hex_color):
    return _ratio("cream", hex_color)


def _porc(hex_color):
    return _ratio("porc", hex_color)


def tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def rx(a):
    return Matrix.Rotation(a, 4, "X")


def ry(a):
    return Matrix.Rotation(a, 4, "Y")


def rz(a):
    return Matrix.Rotation(a, 4, "Z")


def rod(g, p0, p1, r, material, segments=6, color=None, M=None):
    """Round bar from p0 to p1."""
    P0, P1 = Vector(p0), Vector(p1)
    d = P1 - P0
    length = d.length
    rot = d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    m = tr(*P0) @ rot
    g.add(K._p_lathe([(0.0, 0.0), (r, 0.0), (r, length), (0.0, length)], segments=segments), material,
          m if M is None else M @ m, color=color)


def arc_poly(r_out, r_in, a0, a1, n):
    """C-shaped cross-section: outer arc a0..a1 (degrees), then the inner arc back."""
    out = [(r_out * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r_out * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
           for i in range(n + 1)]
    inner = [(r_in * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r_in * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
             for i in range(n, -1, -1)]
    return out + inner


def quad(g, material, pts, color=None):
    """One single-sided quad; the face normal follows the right-hand rule round `pts`."""
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in pts])
    g.add(bm, material, recalc=False, color=color)


# ============================================================================ 5b1: story nodes (main chunk)


def brush_box(center, z):
    """`Cliff1907BrushBox`: a walnut instrument box on the drafting trestle, its velvet-lined lid hinged on
    the far (-X) side so the open box faces the player, four copper-capped carbon brushes with pigtails in
    the back bay and the brass switchgear T-key in the front bay."""
    cx, cy = center
    g = K.Geo()
    walnut, velvet, carbon = _cream("5a341f"), _cream("24503a"), _cream("2a2927")
    copper, copper_dk, brass = _cream("cf7a48"), _cream("9a5430"), _cream("d3a846")
    hx, hy, top = 0.13, 0.16, 0.055
    g.box((cx - hx, cy - hy, z), (cx + hx, cy + hy, z + 0.012), CREAM, color=walnut)
    for lo, hi in (((cx - hx, cy - hy), (cx - hx + 0.012, cy + hy)), ((cx + hx - 0.012, cy - hy), (cx + hx, cy + hy)),
                   ((cx - hx + 0.012, cy - hy), (cx + hx - 0.012, cy - hy + 0.012)),
                   ((cx - hx + 0.012, cy + hy - 0.012), (cx + hx - 0.012, cy + hy))):
        g.box((lo[0], lo[1], z + 0.012), (hi[0], hi[1], z + top), CREAM, color=walnut)
    g.box((cx - hx + 0.012, cy - hy + 0.012, z + 0.012), (cx + hx - 0.012, cy + hy - 0.012, z + 0.018), CREAM, color=velvet)
    g.box((cx + 0.022, cy - hy + 0.012, z + 0.018), (cx + 0.032, cy + hy - 0.012, z + 0.046), CREAM, color=velvet)   # bay divider
    for k in range(4):
        y = cy + (-0.105, -0.035, 0.035, 0.105)[k]
        g.box((cx - 0.096, y - 0.022, z + 0.018), (cx - 0.040, y + 0.022, z + 0.064), CREAM, color=carbon)
        g.box((cx - 0.098, y - 0.024, z + 0.064), (cx - 0.038, y + 0.024, z + 0.078), CREAM, color=copper)
        # braided pigtail from the cap to a ring terminal on the velvet
        route = [(cx - 0.052, y, z + 0.078), (cx - 0.018, y + 0.008, z + 0.072), (cx + 0.002, y, z + 0.022)]
        for a, b in zip(route, route[1:]):
            rod(g, a, b, 0.0035, CREAM, 3, copper_dk)
        g.box((cx - 0.003, y - 0.010, z + 0.018), (cx + 0.015, y + 0.010, z + 0.024), CREAM, color=copper)
    # brass switchgear T-key lying in the front bay
    kx, kz = cx + 0.074, z + 0.027
    rod(g, (kx, cy - 0.095, kz), (kx, cy + 0.070, kz), 0.008, CREAM, 6, brass)
    rod(g, (kx - 0.040, cy + 0.074, kz), (kx + 0.040, cy + 0.074, kz), 0.010, CREAM, 6, brass)
    g.box((kx - 0.007, cy - 0.118, kz - 0.007), (kx + 0.007, cy - 0.094, kz + 0.007), CREAM, color=brass)
    # open lid, leaning back past upright; the lining faces the player
    lid = tr(cx - hx, cy, z + top) @ ry(math.radians(-104.0))
    g.box((0.0, -hy, 0.006), (2 * hx, hy, 0.020), CREAM, lid, color=walnut)
    g.box((0.014, -hy + 0.014, 0.0), (2 * hx - 0.014, hy - 0.014, 0.006), CREAM, lid, color=velvet)
    for y in (-0.10, 0.10):   # hinges and the front catch
        rod(g, (cx - hx - 0.004, cy + y - 0.02, z + top), (cx - hx - 0.004, cy + y + 0.02, z + top), 0.005, CREAM, 4, brass)
    g.box((cx + hx, cy - 0.018, z + 0.028), (cx + hx + 0.008, cy + 0.018, z + 0.050), CREAM, color=brass)
    g.build("Cliff1907BrushBox", highlight=True)


def oracle_alcove_tag(column_xy, floor):
    """`Cliff1907OracleAlcoveTag`: a jute cord tied round the alcove's west column, dropping to a flat manila
    drayage-tag backing that hangs square to the room (its face is the three.js +Z side)."""
    x, yc = column_xy
    g = K.Geo()
    jute, manila, edge, brass = _cream("a98a5a"), _cream("d2b273"), _cream("9c7e4c"), _cream("c9a043")
    zl, r = floor + 2.35, 0.052        # the column's turning is waisted here, so the loop hugs it on every tier
    corners = [(x - r, yc - r), (x + r, yc - r), (x + r, yc + r), (x - r, yc + r)]
    for a, b in zip(corners, corners[1:] + corners[:1]):
        rod(g, (a[0], a[1], zl), (b[0], b[1], zl), 0.006, CREAM, 4, jute)
        rod(g, (a[0], a[1], zl - 0.014), (b[0], b[1], zl - 0.014), 0.006, CREAM, 4, jute)
    face, back = yc - 0.092, yc - 0.085
    zg = floor + 1.511
    g.lathe([(0.0, -0.012), (0.012, -0.006), (0.012, 0.006), (0.0, 0.012)], (x, yc - r - 0.004, zl - 0.007), CREAM, segments=6, color=jute)
    for sx in (-1, 1):
        rod(g, (x + sx * 0.006, yc - r - 0.004, zl - 0.008), (x + sx * 0.002, face - 0.001, zg + 0.004), 0.0028, CREAM, 4, jute)
    g.box((x - 0.085, face, floor + 1.395), (x + 0.085, back, floor + 1.520), CREAM, color=manila)
    g.box((x - 0.088, face + 0.002, floor + 1.392), (x + 0.088, back + 0.002, floor + 1.523), CREAM, color=edge)
    g.lathe([(0.003, 0.0), (0.007, 0.0), (0.007, 0.003), (0.003, 0.003), (0.003, 0.0)], (0, 0, 0), CREAM, segments=6,
            M=tr(x, face, zg) @ rx(math.pi / 2), color=brass)
    g.build("Cliff1907OracleAlcoveTag", highlight=True)


# ============================================================================ 5b1: static set details


def storm_bar(y_back, floor):
    """Heavy oak storm-bar across the centre sea-window shutters, with iron-black straps and keepers
    (painted-timber vertex tints: no new material)."""
    g = K.Geo()
    oak, oak_dk, iron = _cream("a5783f"), _cream("86602f"), _cream("2e2b28")
    y0, y1 = y_back - 0.07, y_back
    g.box((-1.55, y0, floor + 1.150), (1.55, y1, floor + 1.250), CREAM, color=oak, bevel=0.008)
    for z in (1.176, 1.217):                          # two shallow grain checks in the face
        g.box((-1.20, y0 - 0.002, floor + z), (1.16, y0 + 0.004, floor + z + 0.006), CREAM, color=oak_dk)
    for x in (-1.34, -0.58, 0.58, 1.34):              # strap irons
        g.box((x - 0.030, y0 - 0.010, floor + 1.140), (x + 0.030, y1 - 0.004, floor + 1.260), CREAM, color=iron)
    for x in (-1.34, 1.34):                           # drop-in keepers bolted to the leaves
        g.box((x - 0.050, y0 - 0.022, floor + 1.108), (x + 0.050, y1 - 0.002, floor + 1.140), CREAM, color=iron)
        g.box((x - 0.050, y0 - 0.030, floor + 1.108), (x + 0.050, y0 - 0.022, floor + 1.180), CREAM, color=iron)
    g.build("parlor_storm_bar")


def gasolier_electric_loops(hub, span=0.6, arms=6):
    """The hybrid fixture's new electric work: a flex swag from arm to arm, each carrying a brass socket and
    a small glowing incandescent bulb. `hub` = the gasolier's hub centre."""
    x, y, z = hub
    g, glow = K.Geo(), K.Geo()
    for i in range(arms):
        a0, a1 = 2 * math.pi * i / arms + math.pi / arms, 2 * math.pi * (i + 1) / arms + math.pi / arms
        p0 = Vector((x + (span - 0.05) * math.cos(a0), y + (span - 0.05) * math.sin(a0), z + 0.035))
        p1 = Vector((x + (span - 0.05) * math.cos(a1), y + (span - 0.05) * math.sin(a1), z + 0.035))
        am = (a0 + a1) / 2
        mid = Vector((x + (span - 0.04) * math.cos(am), y + (span - 0.04) * math.sin(am), z - 0.115))
        for a, b in ((p0, mid), (mid, p1)):
            rod(g, a, b, 0.006, BRASS, 3)
        g.lathe([(0.0, -0.05), (0.022, -0.05), (0.018, 0.0), (0.0, 0.0)], tuple(mid), BRASS, segments=4)
        glow.lathe([(0.0, -0.128), (0.036, -0.092), (0.0, -0.048)], tuple(mid), WARM_GLOW, segments=5)
    g.build("parlor_gasolier_flex")
    glow.build("parlor_gasolier_bulbs")


def flue_breast(x0, x1, wall_y, depth, floor, height):
    """Brick chimney flue breast on the land wall: a mortar face with the bricks standing 6 mm proud of it, as
    vertex-tinted plaster (the main chunk draws no brick material, and plaster takes the tint with a matte,
    rough surface)."""
    g = K.Geo()
    rnd = K._lcg(K._seed("flue_breast_1907"))
    yf = wall_y + depth

    def tint(hex_color, k=1.0):
        return tuple(min(1.0, c * k) for c in _ratio("plaster", hex_color))

    mortar = tint("b3a494")
    course, joint, brick, proud = 0.13, 0.016, 0.23, 0.006
    n = int(height / course)
    ch = height / n
    faces = (  # (origin of the mortar plane, along-vector, outward normal, length): wound to look out of the breast
        (Vector((x0 + proud, yf - proud, 0.0)), Vector((1.0, 0.0, 0.0)), Vector((0.0, 1.0, 0.0)), x1 - x0 - 2 * proud),   # front, +Y
        (Vector((x1 - proud, yf - proud, 0.0)), Vector((0.0, -1.0, 0.0)), Vector((1.0, 0.0, 0.0)), depth - proud),       # +X cheek
        (Vector((x0 + proud, wall_y, 0.0)), Vector((0.0, 1.0, 0.0)), Vector((-1.0, 0.0, 0.0)), depth - proud),           # -X cheek
    )
    for fi, (o, u, out, length) in enumerate(faces):
        def face(a0, a1, z0, z1, color, lift=0.0, o=o, u=u, out=out):
            p, q = o + u * a0 + out * lift, o + u * a1 + out * lift
            quad(g, PLASTER, [(p.x, p.y, z0), (p.x, p.y, z1), (q.x, q.y, z1), (q.x, q.y, z0)], color=color)

        face(0.0, length, floor, floor + height, mortar)
        for k in range(n):
            z0, z1 = floor + k * ch + joint, floor + (k + 1) * ch
            a = -((brick + joint) / 2) * ((k + fi) % 2)
            while a < length - 1e-3:
                lo, hi = max(0.0, a), min(length, a + brick)
                if hi - lo > 0.02:
                    face(lo, hi, z0, z1, tint("8e4c3b", 0.78 + 0.44 * rnd()), lift=proud)
                a += brick + joint
    g.build("flue_breast")
    # named to sort last among the solids, so existing obstacle indices (and the zone-load snapshot) stay put
    K.col_box("zz_flue_breast", x0, wall_y, floor, x1, yf, floor + height)


def tar_bucket(name, at, ladle=False):
    """A roofer's tar pail: tapered body, rolled rim, black tar standing below the rim and a bail handle."""
    x, y, z = at
    g = K.Geo()
    pail, rim, tar = _cream("45423d"), _cream("6a645a"), _cream("121110")
    g.lathe([(0.0, 0.0), (0.105, 0.0), (0.130, 0.27), (0.0, 0.27)], (x, y, z), CREAM, segments=10, color=pail)
    g.lathe([(0.118, 0.27), (0.140, 0.27), (0.140, 0.292), (0.118, 0.292), (0.118, 0.27)], (x, y, z), CREAM, segments=10, color=rim)
    g.lathe([(0.0, 0.272), (0.112, 0.272), (0.060, 0.283), (0.0, 0.284)], (x, y, z), CREAM, segments=10, color=tar)
    bail = [(x - 0.130, y, z + 0.265), (x - 0.085, y + 0.060, z + 0.325), (x, y + 0.082, z + 0.345),
            (x + 0.085, y + 0.060, z + 0.325), (x + 0.130, y, z + 0.265)]
    for a, b in zip(bail, bail[1:]):
        rod(g, a, b, 0.005, CREAM, 4, rim)
    g.box((x + 0.060, y - 0.145, z + 0.17), (x + 0.085, y - 0.112, z + 0.285), CREAM, color=tar)       # a run down the side
    if ladle:
        rod(g, (x - 0.03, y - 0.02, z + 0.27), (x - 0.16, y - 0.05, z + 0.52), 0.010, CREAM, 5, pail)
    g.build(name)


def drop_cloth(name, center, size, top_z, yaw=0.0, drop=0.5):
    """A canvas drop cloth thrown over a crate: a flat top 14 mm above the lid and a folded skirt that hangs
    `drop` metres with a wavy hem. Vertex-tinted plaster (matte)."""
    cx, cy = center
    w, d = size
    M = tr(cx, cy, 0.0) @ rz(math.radians(yaw))
    rnd = K._lcg(K._seed(name))
    g = K.Geo()

    def ring(grow, z_of, wave):
        pts = []
        hw, hd = w / 2 + grow, d / 2 + grow
        corners = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
        for i, (ax, ay) in enumerate(corners):
            bx, by = corners[(i + 1) % 4]
            nx, ny = (0, -1) if i == 0 else (1, 0) if i == 1 else (0, 1) if i == 2 else (-1, 0)
            for k in range(4):
                t = k / 4
                out = wave * (k % 2) * (0.6 + 0.8 * rnd())
                pts.append((ax + (bx - ax) * t + nx * out, ay + (by - ay) * t + ny * out, z_of(k)))
        return pts

    top = ring(0.016, lambda _k: top_z + 0.014, 0.0)
    mid = ring(0.032, lambda _k: top_z - 0.07, 0.02)
    hem = ring(0.048, lambda k: top_z - drop * (1.0 - 0.22 * (k % 2)) - 0.08 * rnd(), 0.05)
    canvas = [_ratio("plaster", h) for h in ("c3b391", "a89877", "b6a684")]
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(p) for p in top])
    g.add(bm, PLASTER, M, recalc=False, color=canvas[0])
    for ra, rb in ((top, mid), (mid, hem)):
        for i in range(len(ra)):
            j = (i + 1) % len(ra)
            bm = bmesh.new()
            vs = [bm.verts.new(p) for p in (ra[i], rb[i], rb[j], ra[j])]
            bm.faces.new(vs)
            g.add(bm, PLASTER, M, recalc=False, color=canvas[1 + (i % 2)])
    g.build(name)


def open_till_drawer(at, facing, wood):
    """The register's till drawer pulled open and empty (`at` = the register's own origin): a tray with three
    divisions and its brass pull on the front."""
    M = K.frame(at, facing)
    g = K.Geo()
    g.box((-0.212, 0.180, 0.012), (0.212, 0.382, 0.024), wood, M)
    for a, b in ((-0.212, -0.200), (0.200, 0.212)):
        g.box((a, 0.180, 0.024), (b, 0.382, 0.074), wood, M)
    for x in (-0.068, 0.068):
        g.box((x - 0.005, 0.202, 0.024), (x + 0.005, 0.382, 0.058), wood, M)
    g.box((-0.225, 0.382, 0.008), (0.225, 0.398, 0.094), wood, M, bevel=0.003)
    g.box((-0.050, 0.398, 0.040), (0.050, 0.412, 0.062), BRASS, M, bevel=0.002)
    g.build("register_open_till")


# ============================================================================ 5b2: turret story nodes and details


def obscura_blurred(center, z, radius=1.265, segments=20):
    """`Cliff1907ObscuraBlurred`: the table before the lens goes back, a dim wash of soft grey-blue ribbons
    (vertex colours only, so there is no hard edge anywhere in the picture). Face at z (9 mm under the sharp
    disc, so the two never fight while both are shown)."""
    cx, cy = center
    sea, pale, dark = K.tint_rgb("45535f"), K.tint_rgb("8d9aa2"), K.tint_rgb("2b343b")
    base = K.tint_rgb(_BASE["plaster"])

    def color(co, _n):
        u, v = (co.x - cx) / radius, (co.y - cy) / radius
        band = 0.5 + 0.5 * math.sin(v * 7.5 + 1.6 * math.sin(u * 2.3))
        horizon = math.exp(-((v - 0.36) / 0.20) ** 2)
        rocks = math.exp(-(((u + 0.42) / 0.24) ** 2 + ((v - 0.18) / 0.20) ** 2))
        vignette = 1.0 - 0.45 * min(1.0, u * u + v * v)
        out = []
        for i in range(3):
            c = sea[i] + (pale[i] - sea[i]) * min(1.0, 0.45 * band + 0.75 * horizon)
            c = c + (dark[i] - c) * 0.8 * rocks
            out.append(min(1.0, c * vignette / base[i]))
        return tuple(out)

    radii = (0.22, 0.45, 0.67, 0.85, 1.0)
    bm = bmesh.new()
    mid = bm.verts.new((cx, cy, z))
    rings = [[bm.verts.new((cx + radius * f * math.cos(2 * math.pi * i / segments), cy + radius * f * math.sin(2 * math.pi * i / segments), z))
              for i in range(segments)] for f in radii]
    for i in range(segments):
        bm.faces.new((mid, rings[0][i], rings[0][(i + 1) % segments]))
    for a, b in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((a[i], b[i], b[j], a[j]))
    g = K.Geo()
    g.add(bm, PLASTER, recalc=False, color=color)
    g.build("Cliff1907ObscuraBlurred", highlight=True)


def niche_doors(at, facing):
    """`Cliff1907NicheDoorClosed` / `Cliff1907NicheDoorOpen`: the pair of brass leaves over the azimuth
    pedestal's key niche (opening 0.36 x 0.26 m at 1.22..1.48). Open = both leaves swung flat against the
    column face, the left one where the old fixed door stood."""
    M = K.frame(at, facing)
    for name, spans, knobs in (("Cliff1907NicheDoorClosed", ((-0.192, -0.002), (0.002, 0.192)), (-0.026, 0.026)),
                               ("Cliff1907NicheDoorOpen", ((-0.392, -0.202), (0.202, 0.392)), (-0.360, 0.360))):
        g = K.Geo()
        for a, b in spans:
            g.box((a, 0.200, 1.210), (b, 0.215, 1.490), BRASS, M)
            g.box((a + 0.022, 0.215, 1.236), (b - 0.022, 0.221, 1.464), BRASS, M, color=(0.80, 0.78, 0.74))
        for x in knobs:
            g.lathe([(0.0, 0.0), (0.014, 0.012), (0.0, 0.024)], (0, 0, 0), BRASS, segments=6, M=M @ tr(x, 0.221, 1.35) @ rx(-math.pi / 2))
        for x in (-0.194, 0.194):
            for z in (1.255, 1.445):
                rod(g, (x, 0.218, z - 0.022), (x, 0.218, z + 0.022), 0.007, BRASS, 4, M=M)
        if name.endswith("Closed"):   # keyhole escutcheon across the meeting stiles
            g.box((-0.020, 0.221, 1.285), (0.020, 0.226, 1.325), BRASS, M, color=(0.55, 0.50, 0.40))
            g.box((-0.004, 0.226, 1.292), (0.004, 0.228, 1.315), BRASS, M, color=(0.06, 0.05, 0.04))
        g.build(name, highlight=True)


def vernier_post(at, z_rim):
    """Brass focusing vernier on the projection table rim: foot, stem, graduated collar and a knurled hand
    wheel. `at` = (x, y, wheel height)."""
    x, y, z = at
    g = K.Geo()
    g.lathe([(0.0, 0.0), (0.040, 0.0), (0.034, 0.020), (0.0, 0.024)], (x, y, z_rim), BRASS, segments=8)
    rod(g, (x, y, z_rim + 0.02), (x, y, z - 0.012), 0.013, BRASS, 6)
    g.lathe([(0.0, 0.0), (0.024, 0.0), (0.024, 0.040), (0.0, 0.040)], (x, y, z - 0.115), BRASS, segments=8)
    for i in range(3):   # graduations on the collar, facing outward (+X)
        g.box((x + 0.021, y - 0.003, z - 0.108 + i * 0.012), (x + 0.026, y + 0.003, z - 0.103 + i * 0.012), BRASS, color=(0.20, 0.16, 0.10))
    g.lathe([(0.0, -0.016), (0.046, -0.014), (0.046, 0.012), (0.0, 0.016)], (x, y, z), BRASS, segments=12)
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.0, 0.022)], (x, y, z + 0.015), BRASS, segments=6)
    g.build("projection_vernier_post")


# ============================================================================ 5b3: cellar story nodes


def _carrier_at_cradle(name, center, z, lens):
    """An opened pneumatic carrier lying on the cradle's saddle bars (rest height `z`): leather-lined lower
    shell, brass end caps, the lid shell swung back, and optionally the brass-rimmed meniscus lens."""
    cx, cy = center
    g = K.Geo()
    brass, brass_dk, leather, leather_dk = _porc("cfa650"), _porc("8d6a2c"), _porc("7c4626"), _porc("4d2a17")
    r, half = 0.080, 0.180
    za = z + r
    A, B, E = (0.0, 1.0, 0.0), (0.0, 0.0, 1.0), (2 * (half - 0.022), 0.0, 0.0)
    o = (cx - half + 0.022, cy, za)
    g.prism(arc_poly(r, r - 0.008, 180.0, 360.0, 10), o, A, B, E, PORC, color=brass)
    g.prism(arc_poly(r - 0.008, r - 0.015, 181.0, 359.0, 10), o, A, B, E, PORC, color=leather)
    cap = [(r * 1.04 * math.cos(math.radians(a)), r * math.sin(math.radians(a))) for a in range(180, 361, 18)]
    for sx in (-1, 1):
        g.prism(cap, (cx + sx * half - (0.022 if sx > 0 else 0.0), cy, za), A, B, (0.022, 0.0, 0.0), PORC, color=brass_dk)
    for x in (cx - 0.115, cx + 0.095):   # raised bands (also what rests on the saddle bars)
        g.prism(arc_poly(r + 0.004, r - 0.002, 186.0, 354.0, 10), (x, cy, za), A, B, (0.020, 0.0, 0.0), PORC, color=brass_dk)
    # lid shell hinged on the far (-Y) side, swung back past upright
    hinge = tr(cx, cy - r, za) @ rx(math.radians(112.0)) @ tr(-cx, -(cy - r), -za)
    g.prism(arc_poly(r, r - 0.008, 0.0, 180.0, 10), o, A, B, E, PORC, hinge, color=brass)
    g.prism(arc_poly(r - 0.008, r - 0.015, 1.0, 179.0, 10), o, A, B, E, PORC, hinge, color=leather)
    for x in (cx - 0.10, cx + 0.10):
        rod(g, (x - 0.022, cy - r - 0.004, za), (x + 0.022, cy - r - 0.004, za), 0.007, PORC, 6, brass_dk)
    # padded seat for the glass
    g.box((cx - 0.075, cy - 0.036, za - 0.066), (cx + 0.075, cy + 0.030, za - 0.048), PORC, color=leather_dk, bevel=0.006)
    if lens:
        # the glass stands on the pad, leaning back so its face looks up and out (+Y)
        M = tr(cx, cy - 0.004, za + 0.016) @ rx(math.radians(-90.0 + 30.0))
        g.lathe([(0.052, -0.011), (0.068, -0.011), (0.070, 0.004), (0.062, 0.014), (0.052, 0.010), (0.052, -0.011)], (0, 0, 0), PORC,
                segments=20, M=M, color=brass)
        g.lathe([(0.0, -0.006), (0.030, -0.004), (0.052, 0.002), (0.052, 0.005), (0.028, 0.015), (0.0, 0.019)], (0, 0, 0), PORC,
                segments=20, M=M, color=_porc("9fd2d6"))
        g.lathe([(0.0, 0.019), (0.016, 0.0185), (0.0, 0.0215)], (0.016, 0.012, 0.0), PORC, segments=8, M=M, color=_porc("f4fcfd"))
        for i in range(8):
            a = 2 * math.pi * i / 8
            g.lathe([(0.0, 0.0), (0.005, 0.0), (0.004, 0.004), (0.0, 0.005)], (0.061 * math.cos(a), 0.061 * math.sin(a), 0.012), PORC,
                    segments=6, M=M, color=brass_dk)
    g.build(name, highlight=True)


def lens_carriers(cradle, floor, tube_y, stalled_z=2.20, rest=1.32):
    """The three states of the lens carrier: stuck halfway up the tube (behind the sight slot), arrived at
    the cradle with the lens, and the same carrier empty."""
    cx, cy = cradle
    g = K.Geo()
    brass, brass_dk, leather, rubber = _porc("cfa650"), _porc("8d6a2c"), _porc("8a4e2a"), _porc("221e1b")
    z = floor + stalled_z
    g.lathe([(0.0, -0.100), (0.066, -0.100), (0.066, 0.100), (0.0, 0.100)], (cx, tube_y, z), PORC, segments=12, color=leather)
    for sz in (-1, 1):
        a, b = sorted((sz * 0.100, sz * 0.138))
        g.lathe([(0.0, a), (0.072, a), (0.072, b), (0.0, b)], (cx, tube_y, z), PORC, segments=12, color=brass)
        a, b = sorted((sz * 0.138, sz * 0.156))
        g.lathe([(0.0, a), (0.056, a), (0.056, b), (0.0, b)], (cx, tube_y, z), PORC, segments=12, color=rubber)
    for dz in (-0.045, 0.045):
        g.lathe([(0.065, dz - 0.008), (0.073, dz - 0.008), (0.073, dz + 0.008), (0.065, dz + 0.008), (0.065, dz - 0.008)],
                (cx, tube_y, z), PORC, segments=12, color=brass_dk)
    g.box((cx - 0.012, tube_y + 0.066, z - 0.020), (cx + 0.012, tube_y + 0.080, z + 0.020), PORC, color=brass, bevel=0.002)   # latch
    g.build("Cliff1907LensCarrierStalled", highlight=True)
    _carrier_at_cradle("Cliff1907LensCarrierArrived", cradle, floor + rest, lens=True)
    _carrier_at_cradle("Cliff1907LensCarrierEmpty", cradle, floor + rest, lens=False)


def paralleling_switch(x_face, y, floor):
    """`Cliff1907SwitchOpen` / `Cliff1907SwitchClosed`: the central two-pole paralleling knife switch on the
    marble (board face x = x_face, looking -X): base, hinge blocks, spring jaws, two copper blades joined by
    an ebony handle. Open = blades drawn 55 degrees out of the jaws."""
    base, vein = _porc("c9c5b8"), _porc("8f8a7e")
    copper, copper_dk, brass, ebony = _porc("d08a52"), _porc("96582e"), _porc("c9a043"), _porc("171310")
    zp, zj = floor + 1.19, floor + 1.51
    for name, angle in (("Cliff1907SwitchOpen", -55.0), ("Cliff1907SwitchClosed", 0.0)):
        g = K.Geo()
        g.box((x_face - 0.024, y - 0.160, floor + 1.120), (x_face + 0.002, y + 0.160, floor + 1.580), PORC, color=base, bevel=0.006)
        g.box((x_face - 0.027, y - 0.140, floor + 1.140), (x_face - 0.022, y + 0.140, floor + 1.146), PORC, color=vein)
        for sy in (-0.080, 0.080):
            g.box((x_face - 0.062, y + sy - 0.026, zp - 0.028), (x_face - 0.022, y + sy + 0.026, zp + 0.018), PORC, color=copper_dk, bevel=0.003)
            for side in (-1, 1):
                a, b = sorted((y + sy + side * 0.011, y + sy + side * 0.024))
                g.box((x_face - 0.066, a, zj - 0.024), (x_face - 0.022, b, zj + 0.020), PORC, color=copper, bevel=0.002)
            for z in (floor + 1.140, floor + 1.560):
                rod(g, (x_face - 0.044, y + sy, z), (x_face - 0.024, y + sy, z), 0.014, PORC, 8, brass)
        pivot = tr(x_face - 0.044, y, zp) @ ry(math.radians(angle)) @ tr(-(x_face - 0.044), -y, -zp)
        for sy in (-0.080, 0.080):
            g.box((x_face - 0.052, y + sy - 0.009, zp - 0.012), (x_face - 0.036, y + sy + 0.009, zp + 0.350), PORC, pivot,
                  color=copper, bevel=0.002)
        rod(g, (x_face - 0.044, y - 0.120, zp + 0.352), (x_face - 0.044, y + 0.120, zp + 0.352), 0.016, PORC, 10, ebony, M=pivot)
        rod(g, (x_face - 0.044, y, zp + 0.352), (x_face - 0.118, y, zp + 0.352), 0.013, PORC, 8, ebony, M=pivot)
        g.lathe([(0.0, -0.030), (0.022, -0.018), (0.026, 0.004), (0.018, 0.026), (0.0, 0.030)], (0, 0, 0), PORC, segments=10,
                M=pivot @ tr(x_face - 0.128, y, zp + 0.352) @ ry(-math.pi / 2), color=ebony)
        for sy in (-0.080, 0.080):
            rod(g, (x_face - 0.044, y + sy - 0.030, zp), (x_face - 0.044, y + sy + 0.030, zp), 0.010, PORC, 8, brass)
        g.build(name, highlight=True)
