"""cliff_house_1907_parts: landmark builders for level_5b_cliff_house_1907 (the 1907 seaside pleasure house).

Original designs in the spirit of a turn-of-the-century gingerbread seaside resort: a parlor bar and
buffet, a penny-arcade promenade, an electrical renovation in progress (timber scaffolding, a drafting
trestle), a dynamo cellar with bipolar dynamos, an overhead line shaft, a marble switchboard and a
pneumatic hoist, and a turret camera obscura. Trees and rock come from the shared outdoor library
(`sotgg_outdoor`, Phase 4c); only the terrain heightfield helper stays local.

Every builder writes Blender Z-up world geometry through the kit (`sotgg_kit`), keeps Mobile lean
(Laptop adds detail on top, never replacing Mobile geometry) and follows the no-flicker rules in
tools/blender/README.md: finishes stand >= 10 mm proud, nothing shares a plane with a different
material over a visible area, things lying on a surface are >= 10 mm thick.
"""

import math

import bmesh
from mathutils import Matrix, Vector

import sotgg_kit as K

WOOD = "varnishedWood"
BRASS = "brass"
IRON = "castIron"
COPPER = "copper"
GLASS = "glass"
PORC = "porcelain"


def _tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def _rz(a):
    return Matrix.Rotation(a, 4, "Z")


def _rx(a):
    return Matrix.Rotation(a, 4, "X")


def _ry(a):
    return Matrix.Rotation(a, 4, "Y")


def _finish(T, cols, collide=True, tier_level=None, col_name=None):
    objs = T.finish(collide=False)
    if collide:
        for i, (lo, hi) in enumerate(cols):
            nm = col_name or T.name
            K.col_box(nm if len(cols) == 1 else f"{nm}_{i}", *lo, *hi)
    if tier_level:
        for o in objs:
            K.tier(o, tier_level)
    return objs


def _wcols(M, boxes):
    """Local boxes -> world AABBs."""
    out = []
    for lo, hi in boxes:
        a, b = K._aabb(M, *lo, *hi)
        out.append((tuple(a), tuple(b)))
    return out


def cyl(g, p0, p1, r, material, segments=8, r1=None):
    """Cylinder (or cone frustum with r1) from point p0 to p1."""
    P0, P1 = Vector(p0), Vector(p1)
    d = P1 - P0
    L = d.length
    rot = d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    r1 = r if r1 is None else r1
    g.add(K._p_lathe([(0.0, 0.0), (r, 0.0), (r1, L), (0.0, L)], segments=segments), material, _tr(*P0) @ rot)


def ring(g, center, axis, r_in, r_out, half_w, material, segments=16):
    """Flat annulus (washer) of width 2*half_w around `axis` (unit vector) at `center`."""
    rot = Vector(axis).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    bm = bmesh.new()
    inner_b, inner_t, outer_b, outer_t = [], [], [], []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        c, s = math.cos(a), math.sin(a)
        inner_b.append(bm.verts.new((r_in * c, r_in * s, -half_w)))
        inner_t.append(bm.verts.new((r_in * c, r_in * s, half_w)))
        outer_b.append(bm.verts.new((r_out * c, r_out * s, -half_w)))
        outer_t.append(bm.verts.new((r_out * c, r_out * s, half_w)))
    for i in range(segments):
        j = (i + 1) % segments
        bm.faces.new((outer_b[i], outer_b[j], outer_t[j], outer_t[i]))
        bm.faces.new((inner_b[j], inner_b[i], inner_t[i], inner_t[j]))
        bm.faces.new((outer_t[i], outer_t[j], inner_t[j], inner_t[i]))
        bm.faces.new((outer_b[j], outer_b[i], inner_b[i], inner_b[j]))
    g.add(bm, material, _tr(*center) @ rot)


# ============================================================================ lighting fixtures


def arc_lamp(name, ceiling_at, drop=1.2, glass_hex="dcecff", metal=IRON):
    """Enclosed carbon-arc lamp: ceiling hook, suspension rod, regulator housing with a ventilated cap,
    a large opal globe and a gallery ring below. Returns the bulb location."""
    x, y, zc = ceiling_at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.09, -0.04), (0.0, -0.05)], (x, y, zc), metal, segments=8)
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, drop - 0.7), (0.0, drop - 0.7)], (x, y, zc - drop + 0.65), metal, segments=5)
    zh = zc - drop
    # regulator housing (cylinder with a domed cap)
    g.lathe([(0.0, 0.18), (0.11, 0.18), (0.11, 0.55), (0.07, 0.62), (0.0, 0.66)], (x, y, zh), metal, segments=10)
    gl.lathe([(0.0, 0.0), (0.125, 0.0), (0.125, 0.03), (0.0, 0.03)], (x, y, zh + 0.36), BRASS, segments=10)
    # gallery ring and opal globe
    g.lathe([(0.0, 0.14), (0.15, 0.14), (0.15, 0.18), (0.0, 0.18)], (x, y, zh), BRASS, segments=10)
    globe = [(0.0, -0.3), (0.08, -0.29), (0.15, -0.22), (0.19, -0.1), (0.2, 0.0), (0.17, 0.1), (0.12, 0.14), (0.0, 0.14)]
    g.lathe(globe, (x, y, zh), ("emissive", glass_hex), segments=10)
    gl.lathe([(0.0, -0.32), (0.05, -0.32), (0.04, -0.29), (0.0, -0.29)], (x, y, zh), metal, segments=8)
    T.finish(collide=False)
    return Vector((x, y, zh - 0.08))


def bracket_lantern(name, at, facing="n", metal=IRON, glass_hex="ffc98a"):
    """Wall-bracket lantern for verandas: scrolled arm, four-pane lantern with a cap. `at` = backplate
    centre on the wall face. Returns the bulb location."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.06, 0.0, -0.12), (0.06, 0.02, 0.12), metal, M, bevel=0.01, segments=1)
    g.box((-0.015, 0.02, 0.02), (0.015, 0.34, 0.05), metal, M)
    gl.prism([(0.02, 0.0), (0.3, 0.0), (0.3, 0.02), (0.06, -0.14), (0.02, -0.14)], (-0.01, 0, 0.02), (0, 1, 0), (0, 0, 1), (0.02, 0, 0), metal, M)
    g.box((-0.1, 0.24, -0.06), (0.1, 0.44, -0.04), metal, M)
    g.box((-0.08, 0.26, -0.04), (0.08, 0.42, 0.22), ("lamp", glass_hex), M)   # Phase 4c lamp glass: dim by day, lit at night
    for sx in (-1, 1):
        for sy in (0.25, 0.43):
            gl.box((sx * 0.09 - 0.01, sy - 0.01, -0.04), (sx * 0.09 + 0.01, sy + 0.01, 0.24), metal, M)
    g.lathe([(0.0, 0.0), (0.14, 0.0), (0.03, 0.12), (0.0, 0.14)], (0, 0.34, 0.22), metal, segments=4, M=M @ _rz(math.pi / 4))
    T.finish(collide=False)
    return M @ Vector((0, 0.34, 0.09))


# ============================================================================ exterior millwork


def rail_run(name, p0, p1, z, height=1.0, material=("paintedTimber", "f0e8d4"), post_every=2.6, spacing=0.3, collide=True, col_pad=0.06):
    """Veranda railing from p0 to p1 (x, y) on a floor at z: square posts with caps, a moulded top rail
    and a bottom rail on Mobile with every third sawn baluster; the remaining balusters on Laptop.
    One COL_ along the run."""
    M, L = _seg(p0, p1, z)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((0.0, -0.045, height - 0.07), (L, 0.045, height), material, M, bevel=0.012, segments=1)
    g.box((0.0, -0.035, 0.06), (L, 0.035, 0.13), material, M)
    n = max(1, int(round(L / post_every)))
    for i in range(n + 1):
        a = min(L - 0.05, max(0.05, L * i / n))
        g.box((a - 0.05, -0.05, 0.0), (a + 0.05, 0.05, height + 0.06), material, M)
    nb = max(1, int(L / spacing))
    for i in range(nb):
        a = (i + 0.5) * L / nb
        (g if i % 5 == 2 else gl).box((a - 0.016, -0.016, 0.13), (a + 0.016, 0.016, height - 0.07), material, M)
    lo, hi = K._aabb(M, 0.0, -col_pad, 0.0, L, col_pad, height + 0.1)
    T.finish(collide=False)
    if collide:
        K.col_box(name, *lo, *hi)


def _seg(p0, p1, z):
    P0, P1 = Vector((p0[0], p0[1], 0.0)), Vector((p1[0], p1[1], 0.0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    return K._axes_frame((P0.x, P0.y, z), (u.x, u.y, 0.0), (-u.y, u.x, 0.0)), L


def fret_valance(name, p0, p1, z0, z1, material=("paintedTimber", "f0e8d4"), spacing=0.3):
    """Gingerbread valance between two veranda posts: top and bottom rails and corner brackets on
    Mobile, a row of sawn sticks with a scalloped drop on Laptop."""
    M, L = _seg(p0, p1, 0.0)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((0.0, -0.03, z1 - 0.07), (L, 0.03, z1), material, M)
    g.box((0.0, -0.025, z0), (L, 0.025, z0 + 0.05), material, M)
    for a, s in ((0.0, 1), (L, -1)):
        g.prism([(0.0, 0.0), (s * 0.45, 0.0), (0.0, -0.45)], (a, -0.02, z0), (1, 0, 0), (0, 0, 1), (0, 0.04, 0), material, M)
    n = max(1, int(L / spacing))
    for i in range(n):
        a = (i + 0.5) * L / n
        gl.box((a - 0.012, -0.012, z0 + 0.05), (a + 0.012, 0.012, z1 - 0.07), material, M)
        if i % 2 == 0:
            gl.box((a - 0.03, -0.012, z0 - 0.06), (a + 0.03, 0.012, z0), material, M)
    T.finish(collide=False)


def slat_bench(name, at, facing="n", length=1.7, slats=("varnishedWood", "4a2616"), ends=IRON, collide=True):
    """Promenade bench: two cast-iron scroll ends, four seat slats and two back slats (lean Mobile)."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    for sx in (-1, 1):
        x = sx * (length / 2 - 0.08)
        g.box((x - 0.02, 0.14, 0.0), (x + 0.02, 0.2, 0.42), ends, M)          # front leg
        g.box((x - 0.02, -0.24, 0.0), (x + 0.02, -0.18, 0.88), ends, M)       # back leg and back post
        g.box((x - 0.02, -0.18, 0.36), (x + 0.02, 0.14, 0.42), ends, M)       # seat bearer
        gl.box((x - 0.016, -0.18, 0.06), (x + 0.016, 0.14, 0.1), ends, M)     # stretcher
    for k in range(4):
        y = 0.18 - k * 0.11
        g.box((-length / 2, y - 0.045, 0.43), (length / 2, y + 0.045, 0.46), slats, M)
    for k, z in enumerate((0.58, 0.74)):
        g.box((-length / 2, -0.17, z), (length / 2, -0.14, z + 0.09), slats, M)
    cols = _wcols(M, [((-length / 2, -0.3, 0.0), (length / 2, 0.25, 0.9))])
    return _finish(T, cols, collide)


# ============================================================================ parlor and bar furniture


def upright_piano(name, at, facing="n", wood=("varnishedWood", "4a2616"), keys="porcelain", black=IRON, collide=True):
    """Upright parlor piano: plinth, closed case with fielded panels, keybed on turned legs, white and
    black keys, open fallboard, music desk, candle brackets (Laptop), pedals and a round stool."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = 1.52, 0.62, 1.32
    g.box((-w / 2, 0.0, 0.0), (w / 2, d - 0.3, 0.08), wood, M)                      # plinth (back part)
    g.box((-w / 2, 0.0, 0.08), (w / 2, d - 0.32, h), wood, M, bevel=0.01, segments=1)  # main case
    g.box((-w / 2 - 0.02, -0.01, h), (w / 2 + 0.02, d - 0.3, h + 0.05), wood, M, bevel=0.012, segments=1)   # lid
    # cheeks either side of the keyboard
    for sx in (-1, 1):
        g.box((sx * w / 2 - (0.06 if sx > 0 else 0.0), d - 0.32, 0.62), (sx * w / 2 + (0.0 if sx > 0 else 0.06), d, 0.86), wood, M,
              bevel=0.01, segments=1)
        # turned leg under the keybed with a toe block
        gl.lathe([(0.0, 0.0), (0.04, 0.0), (0.03, 0.08), (0.045, 0.3), (0.025, 0.5), (0.035, 0.62), (0.0, 0.62)],
                 (sx * (w / 2 - 0.05), d - 0.07, 0.0), wood, segments=8, M=M)
        g.box((sx * (w / 2 - 0.05) - 0.025, d - 0.095, 0.0), (sx * (w / 2 - 0.05) + 0.025, d - 0.045, 0.62), wood, M)
    # keybed and keys
    g.box((-w / 2 + 0.06, d - 0.32, 0.62), (w / 2 - 0.06, d - 0.01, 0.7), wood, M)
    g.box((-w / 2 + 0.07, d - 0.3, 0.7), (w / 2 - 0.07, d - 0.03, 0.725), keys, M)
    kx0, kx1 = -w / 2 + 0.08, w / 2 - 0.08
    n_oct = 7
    ow = (kx1 - kx0) / n_oct
    for o in range(n_oct):
        for j in (0.09, 0.22, 0.48, 0.61, 0.74):
            x = kx0 + o * ow + j * ow
            T["mobile" if (o + int(j * 10)) % 2 == 0 else "laptop"].box((x - 0.007, d - 0.3, 0.725), (x + 0.007, d - 0.12, 0.745), black, M)
    # fallboard (open, standing back) and music desk
    g.box((-w / 2 + 0.07, d - 0.36, 0.76), (w / 2 - 0.07, d - 0.32, 0.92), wood, M)
    gl.prism([(0.0, 0.0), (0.36, 0.0), (0.36, 0.02), (0.0, 0.02)], (-0.45, d - 0.34, 0.95), (1, 0, 0), (0, 0.12, 0.99), (0, 0, 0.0), wood, M)
    g.box((-0.45, d - 0.36, 0.95), (0.45, d - 0.32, 1.25), wood, M)
    # fielded panels on the upper front (Laptop) and a sheet of music (12 mm proud of the desk)
    for sx in (-1, 1):
        gl.raised_panel(sx * 0.5 - 0.2, sx * 0.5 + 0.2, 0.95, 1.25, wood, M=M @ _tr(0, d - 0.32, 0) @ Matrix.Scale(1, 4),
                        t_edge=0.006, t_field=0.012)
    g.box((-0.18, d - 0.32, 1.0), (0.18, d - 0.308, 1.22), ("linen", "e8e0c8"), M)
    gl.raised_panel(-0.55, 0.55, 0.15, 0.55, wood, M=M @ _tr(0, d - 0.32, 0), t_edge=0.006, t_field=0.012)
    # pedals
    for px in (-0.09, 0.0, 0.09):
        gl.box((px - 0.02, d - 0.32, 0.1), (px + 0.02, d - 0.18, 0.12), BRASS, M)
    # candle brackets
    for sx in (-1, 1):
        gl.box((sx * 0.62 - 0.015, d - 0.32, 1.1), (sx * 0.62 + 0.015, d - 0.18, 1.12), BRASS, M)
        gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.012, 0.03), (0.012, 0.12), (0.0, 0.12)], (sx * 0.62, d - 0.2, 1.12), BRASS, segments=6, M=M)
    # round stool on a pedestal with three claw feet (lathe)
    g.lathe([(0.0, 0.0), (0.18, 0.0), (0.12, 0.04), (0.04, 0.08), (0.03, 0.42), (0.17, 0.44), (0.17, 0.52), (0.0, 0.53)],
            (0.0, d + 0.42, 0.0), wood, segments=10, M=M)
    gl.lathe([(0.0, 0.0), (0.165, 0.0), (0.165, 0.035), (0.0, 0.05)], (0.0, d + 0.42, 0.52), ("velvet", "6a2a30"), segments=10, M=M)
    cols = _wcols(M, [((-w / 2, 0.0, 0.0), (w / 2, d, h + 0.05)), ((-0.19, d + 0.23, 0.0), (0.19, d + 0.61, 0.55))])
    return _finish(T, cols, collide)


def bar_counter(name, x0, x1, y_front, z, facing="n", depth=0.62, height=1.08, wood=("varnishedWood", "4a2616"), top=None,
                rail=BRASS, collide=True):
    """Saloon bar counter running along X with its customer front on `facing` ('n' = +Y, 's' = -Y):
    plinth, panelled front with pilasters, thick moulded top, brass foot rail on brackets, a few
    spittoons (Laptop) and a back shelf of glasses under the top on the bartender's side."""
    sgn = 1.0 if facing == "n" else -1.0
    top = top or wood
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    yf, yb = y_front, y_front - sgn * depth
    ylo, yhi = min(yf, yb), max(yf, yb)
    g.box((x0 + 0.04, ylo + 0.06, z), (x1 - 0.04, yhi - 0.06, z + 0.1), wood)                        # plinth
    g.box((x0, ylo + 0.02, z + 0.1), (x1, yhi - 0.02, z + height - 0.06), wood)                         # body
    g.box((x0 - 0.04, ylo - 0.04, z + height - 0.06), (x1 + 0.04, yhi + 0.04, z + height), top, bevel=0.015, segments=2)
    # front pilasters and fielded panels (Laptop) on the customer face
    n = max(1, int((x1 - x0) / 0.9))
    face_y = yf if sgn > 0 else yf
    for i in range(n + 1):
        xa = x0 + (x1 - x0) * i / n
        lo_y, hi_y = (face_y - 0.02, face_y + 0.02) if sgn > 0 else (face_y - 0.02, face_y + 0.02)
        g.box((xa - 0.05, lo_y, z + 0.1), (xa + 0.05, hi_y, z + height - 0.06), wood)
    Mf = K._axes_frame((0, face_y - sgn * 0.02, 0), (sgn, 0, 0), (0, sgn, 0))
    for i in range(n):
        xa, xb = x0 + (x1 - x0) * i / n + 0.07, x0 + (x1 - x0) * (i + 1) / n - 0.07
        a0, a1 = sorted((sgn * xa, sgn * xb))
        gl.raised_panel(a0, a1, z + 0.2, z + height - 0.18, wood, M=Mf, t_edge=0.008, t_field=0.016)
    # brass foot rail on brackets
    ry = yf + sgn * 0.22
    g.add(K._p_lathe([(0.0, 0.0), (0.025, 0.0), (0.025, x1 - x0 - 0.1), (0.0, x1 - x0 - 0.1)], segments=6), rail,
          _tr(x0 + 0.05, ry, z + 0.2) @ _ry(math.pi / 2))
    nb = max(2, int((x1 - x0) / 1.2) + 1)
    for i in range(nb):
        xa = x0 + 0.1 + (x1 - x0 - 0.2) * i / (nb - 1)
        g.box((xa - 0.012, min(yf, ry) - 0.01, z + 0.18), (xa + 0.012, max(yf, ry) + 0.01, z + 0.22), rail)
    for i in range(max(1, nb - 1)):
        xa = x0 + 0.7 + (x1 - x0 - 1.4) * i / max(1, nb - 2)
        gl.lathe([(0.0, 0.0), (0.1, 0.0), (0.13, 0.08), (0.09, 0.18), (0.13, 0.22), (0.12, 0.24), (0.0, 0.14)], (xa, yf + sgn * 0.45, z),
                 rail, segments=8)
    # back shelf with glasses (bartender side)
    sy0 = yb + sgn * 0.0
    g.box((x0 + 0.05, min(sy0, sy0 + sgn * 0.0) - (0.0 if sgn > 0 else 0.0), z + 0.1), (x0 + 0.06, sy0, z + 0.11), wood)
    for i in range(int((x1 - x0) / 0.24)):
        xa = x0 + 0.15 + i * 0.24
        if xa > x1 - 0.15:
            break
        gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.035, 0.1), (0.0, 0.1)], (xa, yb - sgn * 0.08, z + height), GLASS, segments=6)
    cols = [((x0 - 0.04, ylo - 0.04, z), (x1 + 0.04, yhi + 0.04, z + height))]
    return _finish(T, cols, collide)


def back_bar(name, x0, x1, y_wall, z, facing="s", depth=0.5, wood=("varnishedWood", "4a2616"), mirror=("porcelain", "7a868a"),
             bottles=(GLASS,), collide=True):
    """Back bar against a wall (front on `facing` 'n'/'s'): closed base cupboards, counter, a tall
    mirrored back between fluted columns, two shelves of bottles and a carved cornice."""
    sgn = 1.0 if facing == "n" else -1.0
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    yw, yf = y_wall, y_wall + sgn * depth
    ylo, yhi = min(yw, yf), max(yw, yf)
    g.box((x0 + 0.03, ylo + (0.0 if sgn > 0 else 0.06), z), (x1 - 0.03, yhi - (0.06 if sgn > 0 else 0.0), z + 0.1), wood)
    g.box((x0, ylo, z + 0.1), (x1, yhi, z + 0.9), wood)
    g.box((x0 - 0.03, ylo, z + 0.9), (x1 + 0.03, yhi + (0.03 if sgn > 0 else 0.0) - (0.0 if sgn > 0 else -0.0), z + 0.95), wood, bevel=0.01,
          segments=1)
    # cupboard doors (Laptop) on the front
    n = max(1, int((x1 - x0) / 0.6))
    Mf = K._axes_frame((0, yf, 0), (sgn, 0, 0), (0, sgn, 0))
    for i in range(n):
        xa, xb = x0 + (x1 - x0) * i / n + 0.04, x0 + (x1 - x0) * (i + 1) / n - 0.04
        a0, a1 = sorted((sgn * xa, sgn * xb))
        gl.raised_panel(a0, a1, z + 0.18, z + 0.84, wood, M=Mf, t_edge=0.008, t_field=0.016)
    # mirrored back: panel 30 mm off the wall, framed by columns; mirror face 12 mm in front of the frame back
    by0 = yw + sgn * 0.03
    g.box((x0, min(yw, by0), z + 0.95), (x1, max(yw, by0), z + 2.6), wood)
    my = by0 + sgn * 0.012
    g.box((x0 + 0.22, min(by0, my), z + 1.05), (x1 - 0.22, max(by0, my), z + 2.35), mirror)
    nc = max(2, int((x1 - x0) / 1.3) + 1)
    for i in range(nc):
        xa = x0 + 0.11 + (x1 - x0 - 0.22) * i / (nc - 1)
        g.lathe([(0.0, 0.0), (0.07, 0.0), (0.06, 0.08), (0.05, 1.3), (0.07, 1.38), (0.0, 1.4)], (xa, by0 + sgn * 0.07, z + 0.95), wood,
                segments=8)
    # cornice
    g.box((x0 - 0.06, min(yw, by0 + sgn * 0.2), z + 2.6), (x1 + 0.06, max(yw, by0 + sgn * 0.2), z + 2.75), wood, bevel=0.02, segments=1)
    gl.box((x0 + 0.3, min(by0 + sgn * 0.02, by0 + sgn * 0.08), z + 2.75), (x1 - 0.3, max(by0 + sgn * 0.02, by0 + sgn * 0.08), z + 2.95), wood,
           bevel=0.02, segments=1)
    # two bottle shelves in front of the mirror
    Ms = K._axes_frame((0, by0 + sgn * 0.012, 0), (sgn, 0, 0), (0, sgn, 0))
    for k, zs in enumerate((z + 1.25, z + 1.75)):
        g.box((x0 + 0.2, min(my, my + sgn * 0.2), zs - 0.025), (x1 - 0.2, max(my, my + sgn * 0.2), zs), wood)
        a0, a1 = sorted((sgn * (x0 + 0.24), sgn * (x1 - 0.24)))
        K.dress_shelf(T, Ms, a0, a1, 0.11, zs, 0.4, kinds=("bottles", "bottles", "jars", "bottles"), seed=f"{name}_{k}", mobile_every=2,
                      materials={"bottle": bottles[k % len(bottles)], "jar": bottles[(k + 1) % len(bottles)]}, gap=0.4)
    # bottles and a pair of glasses on the counter
    Mc = K._axes_frame((0, yf - sgn * 0.25, 0), (sgn, 0, 0), (0, sgn, 0))
    a0, a1 = sorted((sgn * (x0 + 0.2), sgn * (x1 - 0.2)))
    K.dress_shelf(T, Mc, a0, a1, 0.0, z + 0.95, 0.4, kinds=("bottles", "jars", "bottles"), seed=f"{name}_c", mobile_every=3,
                  materials={"bottle": bottles[-1], "jar": bottles[0]}, gap=0.5)
    cols = [((x0 - 0.06, ylo, z), (x1 + 0.06, yhi, z + 2.75))]
    return _finish(T, cols, collide)


def cash_register(name, at, facing="n", metal=BRASS, wood=("varnishedWood", "4a2616"), drawer_open=False):
    """Ornate brass cash register: cash drawer base, body with a stepped bank of round-topped keys,
    a crank handle on the side and an arched top with the amount flags. Origin = centre of its base."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.24, -0.2, 0.0), (0.24, 0.2, 0.1), wood, M, bevel=0.006, segments=1)          # drawer
    if not drawer_open:
        gl.box((-0.05, 0.2, 0.035), (0.05, 0.212, 0.06), metal, M)
    g.box((-0.22, -0.16, 0.1), (0.22, 0.12, 0.3), metal, M, bevel=0.01, segments=1)
    g.prism([(0.12, 0.1), (0.2, 0.1), (0.12, 0.26), (-0.16, 0.42), (-0.16, 0.3)], (-0.22, 0, 0), (0, 1, 0), (0, 0, 1), (0.44, 0, 0), metal, M)
    # key stems with caps in four rows on the slope
    for r in range(4):
        yk = 0.16 - r * 0.07
        zk = 0.14 + r * 0.04
        for c in range(6):
            xk = -0.18 + c * 0.072
            (g if r == 0 else gl).lathe([(0.0, 0.0), (0.006, 0.0), (0.006, 0.04), (0.018, 0.045), (0.018, 0.06), (0.0, 0.062)],
                                        (xk, yk, zk), metal if r % 2 else PORC, segments=6, M=M)
    # arched top with the amount window
    g.box((-0.2, -0.16, 0.42), (0.2, -0.04, 0.56), metal, M, bevel=0.012, segments=1)
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.2, 0.012), (0.0, 0.012)], (0.0, -0.1, 0.56), metal, segments=12, M=M @ _rx(math.pi / 2) @ _tr(0, 0, 0))
    g.box((-0.125, -0.04, 0.445), (0.125, -0.028, 0.535), ("linen", "e8e0c8"), M)           # amount window, backs the NO SALE flag
    # crank on the right side
    gl.box((0.22, -0.02, 0.18), (0.26, 0.02, 0.22), metal, M)
    gl.box((0.255, -0.02, 0.2), (0.275, 0.02, 0.36), metal, M)
    gl.lathe([(0.0, 0.0), (0.016, 0.0), (0.016, 0.07), (0.0, 0.07)], (0.0, 0.0, 0.0), wood, segments=6, M=M @ _tr(0.275, 0.0, 0.34) @ _ry(math.pi / 2))
    T.finish(collide=False)


def reception_counter(name, x0, x1, y_front, z, facing="s", depth=0.95, height=1.1, wood=("varnishedWood", "4a2616"),
                      top=("leather", "3a2418"), paper=("linen", "e8e0c8"), collide=True):
    """Hotel reception counter (front on `facing`): plinth, panelled front, a leather-inset top, an open
    guest register, a call bell and an inkstand (Laptop). Returns the top height."""
    sgn = 1.0 if facing == "n" else -1.0
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    yf, yb = y_front, y_front - sgn * depth
    ylo, yhi = min(yf, yb), max(yf, yb)
    g.box((x0 + 0.05, ylo + 0.05, z), (x1 - 0.05, yhi - 0.05, z + 0.1), wood)
    g.box((x0, ylo, z + 0.1), (x1, yhi, z + height - 0.05), wood)
    g.box((x0 - 0.05, ylo - 0.05, z + height - 0.05), (x1 + 0.05, yhi + 0.05, z + height), wood, bevel=0.012, segments=1)
    g.box((x0 + 0.08, ylo + 0.08, z + height), (x1 - 0.08, yhi - 0.08, z + height + 0.012), top)
    Mf = K._axes_frame((0, yf, 0), (sgn, 0, 0), (0, sgn, 0))
    n = max(1, int((x1 - x0) / 0.8))
    for i in range(n):
        xa, xb = x0 + (x1 - x0) * i / n + 0.06, x0 + (x1 - x0) * (i + 1) / n - 0.06
        a0, a1 = sorted((sgn * xa, sgn * xb))
        gl.raised_panel(a0, a1, z + 0.2, z + height - 0.15, wood, M=Mf, t_edge=0.008, t_field=0.016)
    zt = z + height + 0.012
    cx = x0 + 0.55
    cy = (ylo + yhi) / 2
    # open register: two leather boards and the page blocks on top (each >= 10 mm proud)
    g.box((cx - 0.3, cy - 0.2, zt), (cx + 0.3, cy + 0.2, zt + 0.012), ("leather", "3a2418"))
    g.box((cx - 0.285, cy - 0.185, zt + 0.012), (cx - 0.005, cy + 0.185, zt + 0.03), paper)
    g.box((cx + 0.005, cy - 0.185, zt + 0.012), (cx + 0.285, cy + 0.185, zt + 0.03), paper)
    gl.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.012), (0.035, 0.03), (0.04, 0.06), (0.0, 0.075)], (x1 - 0.35, cy + sgn * 0.2, zt), BRASS,
             segments=10)
    gl.box((x1 - 0.8, cy - 0.08, zt), (x1 - 0.6, cy + 0.08, zt + 0.03), BRASS)
    cols = [((x0 - 0.05, ylo - 0.05, z), (x1 + 0.05, yhi + 0.05, z + height))]
    _finish(T, cols, collide)
    return zt


def round_table(name, at, radius=0.45, height=0.74, wood=("varnishedWood", "4a2616"), top=None, cloth=None, collide=True, segments=14):
    """Pedestal café table: tripod feet, turned column, round top (optional cloth disc 12 mm proud)."""
    x, y, z = at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    top = top or wood
    g.lathe([(0.0, 0.0), (0.06, 0.0), (0.05, 0.1), (0.035, 0.2), (0.045, 0.45), (0.03, height - 0.06), (0.06, height - 0.04),
             (0.0, height - 0.03)], (x, y, z), wood, segments=8)
    for k in range(3):
        a = k * 2 * math.pi / 3
        g.prism([(0.0, 0.0), (radius * 0.75, 0.0), (radius * 0.75, 0.03), (0.08, 0.16), (0.0, 0.16)], (0, -0.022, 0), (1, 0, 0), (0, 0, 1),
                (0, 0.044, 0), wood, _tr(x, y, z) @ _rz(a))
    g.lathe([(0.0, 0.0), (radius, 0.0), (radius, 0.035), (0.0, 0.035)], (x, y, z + height - 0.035), top, segments=segments)
    if cloth:
        g.lathe([(0.0, 0.0), (radius + 0.06, 0.0), (radius + 0.06, 0.012), (0.0, 0.012)], (x, y, z + height), cloth, segments=segments)
    cols = [((x - radius * 0.75, y - radius * 0.75, z), (x + radius * 0.75, y + radius * 0.75, z + height))]
    return _finish(T, cols, collide)


def bentwood_chair(name, at, facing="n", wood=("varnishedWood", "4a2616"), seat=("velvet", "6a2a30"), collide=True):
    """Cafe bentwood chair: four splayed legs, a round seat with a cushion pad, two back posts with a
    rail (Mobile) and a lower splat on Laptop. B6-3: three-sided legs and posts (1.5 cm thick,
    invisible at the table), a six-sided seat, no hoop or leg ring."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        cyl(g, M @ Vector((sx * 0.2, sy * 0.2, 0.0)), M @ Vector((sx * 0.16, sy * 0.16, 0.44)), 0.015, wood, segments=3)
    g.lathe([(0.0, 0.0), (0.21, 0.0), (0.21, 0.04), (0.0, 0.04)], (0, 0, 0.44), wood, segments=6, M=M)
    g.lathe([(0.0, 0.0), (0.18, 0.0), (0.18, 0.012), (0.0, 0.012)], (0, 0, 0.48), seat, segments=6, M=M)
    for sx in (-1, 1):
        cyl(g, M @ Vector((sx * 0.17, -0.17, 0.44)), M @ Vector((sx * 0.17, -0.2, 0.9)), 0.013, wood, segments=3)
    g.box((-0.18, -0.215, 0.84), (0.18, -0.185, 0.9), wood, M)
    gl.box((-0.12, -0.215, 0.62), (0.12, -0.185, 0.68), wood, M)
    cols = _wcols(M, [((-0.22, -0.22, 0.0), (0.22, 0.22, 0.9))])
    return _finish(T, cols, collide)


# ============================================================================ renovation: scaffolding and drafting


def scaffold(name, x0, y0, x1, y1, z, height, decks=(1.6, 3.2), timber=("pierPlanks", "8a6a48"), plank=None, cable=BRASS, collide=True):
    """Timber renovation scaffold: square poles on sole boards, ledgers, diagonal braces, plank decks
    with toe boards, a ladder, a cable drum and a toolbox on the bottom deck."""
    plank = plank or timber
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    nx = max(1, int(round((x1 - x0) / 1.8)))
    xs = [x0 + (x1 - x0) * i / nx for i in range(nx + 1)]
    for x in xs:
        for y in (y0, y1):
            g.box((x - 0.045, y - 0.045, z), (x + 0.045, y + 0.045, z + height), timber)
            gl.box((x - 0.12, y - 0.1, z), (x + 0.12, y + 0.1, z + 0.03), timber)
    for dz in decks + (height - 0.1,):
        for y in (y0, y1):
            g.box((x0 - 0.06, y - 0.08, z + dz - 0.12), (x1 + 0.06, y - 0.045, z + dz), timber)
        for x in xs:
            g.box((x - 0.035, y0 - 0.06, z + dz - 0.2), (x + 0.035, y1 + 0.06, z + dz - 0.12), timber)
    for dz in decks:
        g.box((x0 - 0.1, y0 - 0.02, z + dz), (x1 + 0.1, y1 + 0.02, z + dz + 0.05), plank)
        gl.box((x0 - 0.1, y1 + 0.02, z + dz + 0.05), (x1 + 0.1, y1 + 0.05, z + dz + 0.2), plank)
    # diagonal braces on the back face
    for i in range(nx):
        a, b = xs[i], xs[i + 1]
        cyl(gl, (a, y0 - 0.07, z + 0.2), (b, y0 - 0.07, z + decks[0] - 0.2), 0.03, timber, segments=4)
        cyl(gl, (b, y0 - 0.07, z + decks[0] + 0.1), (a, y0 - 0.07, z + (decks[1] if len(decks) > 1 else height) - 0.25), 0.03, timber, segments=4)
    # ladder leaning on the front at the low end
    lx = x0 + 0.5
    for sx in (-0.22, 0.22):
        cyl(g, (lx + sx, y1 + 0.75, z), (lx + sx, y1 + 0.12, z + decks[0] + 0.9), 0.025, timber, segments=4)
    for k in range(1, 8):
        t = k / 8
        yy = y1 + 0.75 - 0.63 * t
        zz = z + (decks[0] + 0.9) * t
        gl.add(K._p_lathe([(0.0, 0.0), (0.018, 0.0), (0.018, 0.44), (0.0, 0.44)], segments=4), timber, _tr(lx - 0.22, yy, zz) @ _ry(math.pi / 2))
    # cable drum and toolbox on the bottom deck
    zd = z + decks[0] + 0.05
    g.lathe([(0.0, 0.0), (0.26, 0.0), (0.26, 0.04), (0.12, 0.04), (0.12, 0.28), (0.26, 0.28), (0.26, 0.32), (0.0, 0.32)], (0, 0, 0), timber,
            segments=10, M=_tr(x1 - 0.6, (y0 + y1) / 2, zd + 0.26) @ _rx(math.pi / 2) @ _tr(0, 0, -0.16))
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.2, 0.24), (0.0, 0.24)], (0, 0, 0), cable, segments=10,
            M=_tr(x1 - 0.6, (y0 + y1) / 2, zd + 0.26) @ _rx(math.pi / 2) @ _tr(0, 0, -0.12))
    gl.box((x0 + 1.0, y0 + 0.1, zd), (x0 + 1.5, y0 + 0.35, zd + 0.22), ("pierPlanks", "8a6a48"), bevel=0.01, segments=1)
    cols = [((x0 - 0.12, y0 - 0.12, z), (x1 + 0.12, y1 + 0.12, z + height))]
    return _finish(T, cols, collide)


def drafting_trestle(name, at, facing="n", size=(2.0, 1.1), height=0.9, wood=("varnishedWood", "4a2616"),
                     blueprint=("linen", "3a6a9a"), paper=("linen", "e8e0c8"), collide=True):
    """Engineer's drafting trestle: two A-frame trestles with a stretcher, a breadboard top, a flat stack of
    blueprint sheets (12 mm, nothing lies on it: the painted drawing card sits flush), rolled drawings across
    the far end and a T-square. The brush box on the near end is the `Cliff1907BrushBox` story node.
    Origin = floor centre."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d = size
    for sx in (-1, 1):
        x = sx * (w / 2 - 0.2)
        for sy in (-1, 1):
            cyl(g, M @ Vector((x, sy * (d / 2 - 0.05), 0.0)), M @ Vector((x, sy * 0.08, height - 0.05)), 0.03, wood, segments=4)
        g.box((x - 0.04, -d / 2 + 0.1, height - 0.1), (x + 0.04, d / 2 - 0.1, height - 0.05), wood, M)
        g.box((x - 0.03, -d / 2 + 0.2, 0.3), (x + 0.03, d / 2 - 0.2, 0.35), wood, M)
    g.box((-w / 2 + 0.2, -0.03, 0.4), (w / 2 - 0.2, 0.03, 0.46), wood, M)
    g.box((-w / 2, -d / 2, height - 0.05), (w / 2, d / 2, height), wood, M, bevel=0.006, segments=1)
    zt = height
    # blueprint stack, 12 mm proud
    g.box((-0.21, -0.33, zt), (0.66, 0.27, zt + 0.012), blueprint, M)
    # rolled drawings, laid across the far end of the top
    for k, (xx, rr) in enumerate(((-0.93, 0.035), (-0.85, 0.03), (-0.76, 0.04))):
        (g if k == 0 else gl).add(K._p_lathe([(0.0, 0.0), (rr, 0.0), (rr, 0.7), (0.0, 0.7)], segments=8),
                                  blueprint if k != 1 else paper, M @ _tr(xx, -0.35, zt + rr) @ _rx(-math.pi / 2))
    # T-square
    gl.box((0.7, -0.45, zt), (0.75, 0.45, zt + 0.015), wood, M)
    gl.box((0.75, -0.02, zt), (0.95, 0.02, zt + 0.012), wood, M)
    cols = _wcols(M, [((-w / 2, -d / 2, 0.0), (w / 2, d / 2, height))])
    return _finish(T, cols, collide)


# ============================================================================ penny arcade


def mutoscope(name, at, facing="n", iron=IRON, case=("varnishedWood", "4a2616"), trim=BRASS, card="paintingPortrait", collide=True):
    """Coin-operated picture viewer: fluted cast-iron pedestal, a case with a hooded eyepiece, a crank,
    a coin slot plate and a framed title card on top."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.24, 0.0), (0.2, 0.06), (0.1, 0.14), (0.08, 0.7), (0.12, 0.76), (0.0, 0.77)], (0, 0, 0), iron, segments=8, M=M)
    g.box((-0.24, -0.26, 0.77), (0.24, 0.22, 1.32), case, M, bevel=0.015, segments=1)
    g.box((-0.26, -0.28, 1.32), (0.26, 0.24, 1.36), trim, M, bevel=0.006, segments=1)
    # hood around the eyepiece
    g.prism([(0.0, 0.0), (0.0, 0.2), (0.16, 0.12), (0.16, 0.0)], (-0.15, 0.22, 1.12), (0, 1, 0), (0, 0, 1), (0.3, 0, 0), iron, M)
    gl.box((-0.1, 0.38, 1.16), (0.1, 0.392, 1.24), ("emissive", "2a2420"), M)
    # crank
    gl.box((0.24, -0.02, 1.0), (0.27, 0.02, 1.04), iron, M)
    gl.box((0.265, -0.02, 1.02), (0.285, 0.02, 1.2), iron, M)
    gl.lathe([(0.0, 0.0), (0.016, 0.0), (0.016, 0.06), (0.0, 0.06)], (0, 0, 0), "varnishedWood", segments=6, M=M @ _tr(0.285, 0.0, 1.18) @ _ry(math.pi / 2))
    # coin plate and title card
    g.box((-0.08, 0.22, 0.92), (0.08, 0.232, 1.04), trim, M)
    K.painting(name + "_card", tuple(M @ Vector((0.0, -0.02, 1.58))), facing=facing, width=0.42,
               height=0.4, subject=card, frame_mat=trim, moulding=0.04)
    g.box((-0.02, -0.04, 1.36), (0.02, 0.0, 1.38), trim, M)
    cols = _wcols(M, [((-0.26, -0.28, 0.0), (0.26, 0.4, 1.8))])
    return _finish(T, cols, collide)


def strength_tester(name, at, facing="n", case=("varnishedWood", "4a2616"), trim=BRASS, face="porcelain", iron=IRON, collide=True):
    """Grip-strength machine: tall cabinet on a plinth, a round enamel dial with a brass bezel and needle,
    two brass grip handles and a pediment top."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.32, -0.25, 0.0), (0.32, 0.22, 0.12), iron, M)
    g.box((-0.28, -0.22, 0.12), (0.28, 0.18, 1.7), case, M, bevel=0.015, segments=1)
    g.prism([(-0.34, 0.0), (0.34, 0.0), (0.0, 0.26)], (0, -0.24, 1.7), (1, 0, 0), (0, 0, 1), (0, 0.44, 0), trim, M)
    ring(g, M @ Vector((0.0, 0.2, 1.35)), M.to_3x3() @ Vector((0, 1, 0)), 0.2, 0.25, 0.02, trim, segments=16)
    g.add(K._p_lathe([(0.0, 0.0), (0.205, 0.0), (0.205, 0.012), (0.0, 0.012)], segments=16), face, M @ _tr(0, 0.19, 1.35) @ _rx(-math.pi / 2))
    gl.box((-0.006, 0.212, 1.35), (0.006, 0.222, 1.52), iron, M @ _tr(0, 0, 1.35) @ _ry(0.6) @ _tr(0, 0, -1.35))
    for sx in (-1, 1):
        g.box((sx * 0.16 - 0.03, 0.18, 0.95), (sx * 0.16 + 0.03, 0.3, 0.99), trim, M)
        g.add(K._p_lathe([(0.0, 0.0), (0.022, 0.0), (0.022, 0.14), (0.0, 0.14)], segments=6), trim, M @ _tr(sx * 0.16, 0.3, 0.9) @ _tr(0, 0, 0))
    cols = _wcols(M, [((-0.34, -0.25, 0.0), (0.34, 0.32, 1.96))])
    return _finish(T, cols, collide)


def orchestrion(name, at, facing="n", case=("varnishedWood", "4a2616"), pipes=BRASS, panel="paintingLandscape", glow=("emissive", "ffc98a"),
                collide=True):
    """Coin-operated orchestrion: a tall carved cabinet with a painted lower panel, a glazed upper bay
    of brass pipes and a drum, carved pilasters, a crested top and two lamp globes."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = 1.7, 0.7, 2.7
    g.box((-w / 2, 0.0, 0.0), (w / 2, d, 0.12), case, M)
    g.box((-w / 2 + 0.03, 0.03, 0.12), (w / 2 - 0.03, d - 0.02, 1.1), case, M)
    g.box((-w / 2 + 0.03, 0.03, 1.1), (w / 2 - 0.03, d - 0.25, h), case, M)
    g.box((-w / 2, 0.0, h), (w / 2, d, h + 0.12), case, M, bevel=0.02, segments=1)
    g.prism([(-0.6, 0.0), (0.6, 0.0), (0.4, 0.22), (0.0, 0.32), (-0.4, 0.22)], (0, d - 0.15, h + 0.12), (1, 0, 0), (0, 0, 1), (0, 0.06, 0), case, M)
    # pilasters
    for sx in (-1, 1):
        g.box((sx * (w / 2 - 0.06) - 0.06, d - 0.25, 1.1), (sx * (w / 2 - 0.06) + 0.06, d - 0.02, h), case, M)
    # lower painted panel (canvas inside a moulded frame, 10 mm inside)
    K.painting(name + "_panel", tuple(M @ Vector((0.0, d - 0.02, 0.62))), facing=facing, width=1.2,
               height=0.7, subject=panel, frame_mat=pipes, moulding=0.05)
    # pipes in the upper bay (a back board 0.2 behind the face)
    g.box((-w / 2 + 0.15, d - 0.45, 1.15), (w / 2 - 0.15, d - 0.25, 1.17), case, M)
    for k in range(9):
        x = -0.6 + k * 0.15
        hh = 0.6 + 0.5 * (1 - abs(k - 4) / 4)
        (g if k % 2 == 0 else gl).lathe([(0.0, 0.0), (0.035, 0.0), (0.035, hh), (0.025, hh + 0.04), (0.0, hh + 0.04)], (x, d - 0.36, 1.25), pipes,
                                        segments=8, M=M)
    gl.add(K._p_lathe([(0.0, 0.0), (0.16, 0.0), (0.16, 0.14), (0.0, 0.14)], segments=12), ("linen", "e8e0c8"),
           M @ _tr(0.0, d - 0.42, 1.38) @ _rx(-math.pi / 2))
    gl.box((-w / 2 + 0.12, d - 0.22, 1.12), (w / 2 - 0.12, d - 0.205, h - 0.05), GLASS, M)
    for sx in (-1, 1):
        g.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.06), (0.07, 0.1), (0.07, 0.2), (0.0, 0.24)], (sx * 0.74, d - 0.1, h + 0.12), glow, segments=8, M=M)
    cols = _wcols(M, [((-w / 2, 0.0, 0.0), (w / 2, d, h + 0.3))])
    return _finish(T, cols, collide)


def ticket_kiosk(name, at, facing="n", wood=("varnishedWood", "4a2616"), glass=GLASS, trim=BRASS, collide=True):
    """Arcade change booth: panelled lower box, a glazed upper box with a brass grille window, a domed
    roof and a change tray."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.6, -0.6, 0.0), (0.6, 0.6, 1.05), wood, M, bevel=0.01, segments=1)
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        g.box((sx * 0.6 - 0.04, sy * 0.6 - 0.04, 1.05), (sx * 0.6 + 0.04, sy * 0.6 + 0.04, 2.1), wood, M)
    g.box((-0.66, -0.66, 2.1), (0.66, 0.66, 2.22), wood, M, bevel=0.015, segments=1)
    g.lathe([(0.0, 0.0), (0.66, 0.0), (0.5, 0.18), (0.25, 0.3), (0.06, 0.36), (0.0, 0.5)], (0, 0, 2.22), trim, segments=4, M=M @ _rz(math.pi / 4))
    gl.box((-0.56, 0.585, 1.05), (0.56, 0.595, 2.1), glass, M)
    gl.box((-0.56, -0.595, 1.05), (0.56, -0.585, 2.1), glass, M)
    gl.box((0.585, -0.56, 1.05), (0.595, 0.56, 2.1), glass, M)
    gl.box((-0.595, -0.56, 1.05), (-0.585, 0.56, 2.1), glass, M)
    g.box((-0.25, 0.6, 1.05), (0.25, 0.75, 1.09), trim, M)
    for k in range(5):
        g.box((-0.2 + k * 0.1 - 0.006, 0.6, 1.25), (-0.2 + k * 0.1 + 0.006, 0.616, 1.6), trim, M)
    cols = _wcols(M, [((-0.66, -0.66, 0.0), (0.66, 0.75, 2.5))])
    return _finish(T, cols, collide)


# ============================================================================ dynamo cellar


def dynamo(name, center, z, wood=("varnishedWood", "4a2616"), iron=IRON, copper=COPPER, brass=BRASS, paint=("paintedTimber", "2e4a3a"),
           governor=False, collide=True):
    """Bipolar dynamo (shaft along Blender +X at z+1.15): cast-iron bedplate, two vertical field legs
    wound with copper coils, a yoke, pole pieces around a laminated armature with end windings, the
    commutator at -X with a brush rocker and carbon brushes, bearing pedestals with oil cups, the shaft
    and a hub for the (React) flywheel at +X, terminal studs and cables. `governor` adds a brass bridge
    with a spindle for the (React) flyball governor."""
    cx, cy = center
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    zs = z + 1.15
    # bedplate with a moulded plinth
    g.box((cx - 0.75, cy - 0.95, z), (cx + 0.75, cy + 0.95, z + 0.24), paint, bevel=0.02, segments=1)
    g.box((cx - 0.68, cy - 0.88, z + 0.24), (cx + 0.68, cy + 0.88, z + 0.3), paint, bevel=0.01, segments=1)
    # yoke and field legs with coils
    g.box((cx - 0.28, cy - 0.66, z + 0.3), (cx + 0.28, cy + 0.66, z + 0.42), paint, bevel=0.015, segments=1)
    for sy in (-1, 1):
        g.lathe([(0.0, 0.0), (0.17, 0.0), (0.17, 0.46), (0.0, 0.46)], (cx, cy + sy * 0.44, z + 0.42), paint, segments=10)
        g.lathe([(0.0, 0.0), (0.245, 0.0), (0.255, 0.03), (0.255, 0.33), (0.245, 0.36), (0.0, 0.36)], (cx, cy + sy * 0.44, z + 0.47), copper,
                segments=12)
        gl.lathe([(0.0, 0.0), (0.262, 0.0), (0.262, 0.02), (0.0, 0.02)], (cx, cy + sy * 0.44, z + 0.6), copper, segments=12)
        gl.lathe([(0.0, 0.0), (0.262, 0.0), (0.262, 0.02), (0.0, 0.02)], (cx, cy + sy * 0.44, z + 0.72), copper, segments=12)
        # pole piece embracing the armature
        g.box((cx - 0.3, cy + sy * 0.19 - (0.0 if sy > 0 else 0.44), z + 0.88), (cx + 0.3, cy + sy * 0.19 + (0.44 if sy > 0 else 0.0), z + 1.42),
              paint, bevel=0.02, segments=1)
    # armature (laminated drum) with copper end windings
    g.add(K._p_lathe([(0.0, -0.29), (0.15, -0.29), (0.15, 0.29), (0.0, 0.29)], segments=12), iron, _tr(cx, cy, zs) @ _ry(math.pi / 2))
    for sx in (-1, 1):
        g.add(K._p_lathe([(0.0, 0.0), (0.155, 0.0), (0.13, 0.05), (0.0, 0.05)], segments=12), copper,
              _tr(cx + sx * 0.3, cy, zs) @ _ry(sx * math.pi / 2))
    # shaft, commutator, brushes
    g.add(K._p_lathe([(0.0, 0.0), (0.04, 0.0), (0.04, 1.42), (0.0, 1.42)], segments=8), iron, _tr(cx - 0.72, cy, zs) @ _ry(math.pi / 2))
    g.add(K._p_lathe([(0.0, 0.0), (0.095, 0.0), (0.095, 0.13), (0.0, 0.13)], segments=12), copper, _tr(cx - 0.48, cy, zs) @ _ry(math.pi / 2))
    for sz in (-1, 1):
        g.box((cx - 0.45, cy - 0.03, zs + sz * 0.1 - (0.05 if sz < 0 else 0.0)), (cx - 0.39, cy + 0.03, zs + sz * 0.1 + (0.05 if sz > 0 else 0.0)),
              IRON)
        g.box((cx - 0.47, cy - 0.05, zs + sz * 0.15 - 0.02), (cx - 0.37, cy + 0.05, zs + sz * 0.15 + 0.02), brass)
    g.box((cx - 0.43, cy - 0.32, zs - 0.02), (cx - 0.41, cy + 0.32, zs + 0.02), brass)      # rocker
    gl.box((cx - 0.43, cy - 0.04, zs + 0.15), (cx - 0.41, cy + 0.04, zs + 0.3), brass)
    # bearing pedestals with oil cups
    for bx in (cx - 0.62, cx + 0.62):
        g.box((bx - 0.07, cy - 0.12, z + 0.3), (bx + 0.07, cy + 0.12, zs - 0.05), iron, bevel=0.01, segments=1)
        g.box((bx - 0.08, cy - 0.09, zs - 0.06), (bx + 0.08, cy + 0.09, zs + 0.07), iron, bevel=0.015, segments=1)
        gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.04, 0.05), (0.04, 0.08), (0.0, 0.085)], (bx, cy, zs + 0.07), brass, segments=8)
    # flywheel hub (the spinning rim is a React prop)
    g.add(K._p_lathe([(0.0, -0.06), (0.1, -0.06), (0.1, 0.06), (0.0, 0.06)], segments=10), iron, _tr(cx + 0.45, cy, zs) @ _ry(math.pi / 2))
    for k in range(6):
        a = k * math.pi / 3
        gl.box((cx + 0.43, cy - 0.025, zs + 0.1), (cx + 0.47, cy + 0.025, zs + 0.5), iron, _tr(cx + 0.45, cy, zs) @ _rx(a) @ _tr(-cx - 0.45, -cy, -zs))
    # terminal studs and cables dropping to the floor towards the switchboard side
    for sy in (-1, 1):
        g.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.06), (0.0, 0.06)], (cx - 0.6, cy + sy * 0.7, z + 0.3), brass, segments=6)
        cyl(gl, (cx - 0.6, cy + sy * 0.7, z + 0.36), (cx - 0.6, cy + sy * 0.7, z + 0.9), 0.018, IRON, segments=5)
    cols = [((cx - 0.75, cy - 0.95, z), (cx + 0.75, cy + 0.95, z + 1.6))]
    if governor:
        g.box((cx - 0.3, cy - 0.64, z + 1.42), (cx + 0.3, cy + 0.64, z + 1.48), brass, bevel=0.01, segments=1)
        g.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.42), (0.05, 0.44), (0.05, 0.5), (0.0, 0.52)], (cx - 0.2, cy, z + 1.48), brass, segments=8)
        gl.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.04), (0.0, 0.04)], (cx - 0.2, cy, z + 1.62), brass, segments=8)
        cols.append(((cx - 0.32, cy - 0.3, z + 1.42), (cx - 0.08, cy + 0.3, z + 2.0)))
    return _finish(T, cols, collide)


def line_shaft(name, x, y0, y1, z, pulleys, hangers_every=2.6, iron=IRON, belt=("leather", "3a2418"), ceiling=None):
    """Overhead line shaft along Y at height z (x fixed) hung from the ceiling on drop hangers, with belt
    pulleys. pulleys = [(y, r, belt_to)] where belt_to = (y_center, z_center, r_wheel) draws a flat belt
    down to a wheel in the same vertical plane (outer tangents)."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.add(K._p_lathe([(0.0, 0.0), (0.035, 0.0), (0.035, y1 - y0), (0.0, y1 - y0)], segments=8), iron, _tr(x, y0, z) @ _rx(-math.pi / 2))
    ceiling = ceiling if ceiling is not None else z + 0.5
    n = max(1, int((y1 - y0) / hangers_every))
    for i in range(n + 1):
        y = y0 + 0.2 + (y1 - y0 - 0.4) * i / n
        g.prism([(-0.18, 0.0), (0.18, 0.0), (0.05, ceiling - z - 0.02), (-0.05, ceiling - z - 0.02)], (0, y - 0.03, z), (1, 0, 0), (0, 0, 1),
                (0, 0.06, 0), iron, _tr(x, 0, 0))
        g.box((x - 0.07, y - 0.06, z - 0.07), (x + 0.07, y + 0.06, z + 0.07), iron, bevel=0.01, segments=1)
        gl.box((x - 0.22, y - 0.12, ceiling - 0.04), (x + 0.22, y + 0.12, ceiling - 0.012), iron)
    for (py, pr, to) in pulleys:
        g.add(K._p_lathe([(0.04, -0.07), (pr, -0.07), (pr, 0.07), (0.04, 0.07)], segments=14), iron, _tr(x, py, z) @ _ry(math.pi / 2))
        if to:
            wy, wz, wr = to
            for s in (-1, 1):
                p0 = Vector((x, py + s * pr, z))
                p1 = Vector((x, wy + s * wr, wz))
                d = p1 - p0
                L = d.length
                rot = d.normalized().to_track_quat("Z", "X").to_matrix().to_4x4()
                g.add(K._p_box(-0.006, -0.06, 0.0, 0.006, 0.06, L), belt, _tr(*p0) @ rot)
    T.finish(collide=False)


def switchboard(name, x_face, y0, y1, z, height=2.8, marble=("porcelain", "e4e2da"), frame=IRON, copper=COPPER, brass=BRASS,
                gauges=(), skip=(), collide=True):
    """Marble switchboard facing -X with its front face on the plane x = x_face: an iron frame and
    plinth, three marble panels, bus bars along the top, rows of knife switches (porcelain bases,
    copper blades and jaws, ebony handles), rheostat hand wheels on the lower panel, brass bezel rings
    for the (React) gauge faces at `gauges` = [(y, z_rel)], a nameplate and cable runs behind. `skip` =
    [(y, z_rel)] leaves the knife switch at that place out (the paralleling switch story node goes there)."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    xf = x_face
    xb = xf + 0.06
    g.box((xf - 0.02, y0 - 0.06, z), (xb + 0.3, y1 + 0.06, z + 0.16), frame, bevel=0.01, segments=1)          # plinth
    g.box((xf, y0, z + 0.16), (xb, y1, z + height), marble)                                                    # marble
    n = 3
    for i in range(n + 1):
        ya = y0 + (y1 - y0) * i / n
        g.box((xf - 0.03, ya - 0.04, z + 0.16), (xf, ya + 0.04, z + height + 0.08), frame)                     # frame stiles
    g.box((xf - 0.03, y0 - 0.04, z + height), (xb, y1 + 0.04, z + height + 0.1), frame, bevel=0.01, segments=1)
    g.box((xf - 0.03, y0, z + 1.0), (xf, y1, z + 1.04), frame)
    # bus bars along the top
    for k in range(3):
        g.box((xf - 0.06, y0 + 0.08, z + height - 0.13 - k * 0.07), (xf - 0.04, y1 - 0.08, z + height - 0.10 - k * 0.07), copper)
    # knife switches in two rows on the upper panels
    nsw = int((y1 - y0 - 0.3) / 0.32)
    for r, zr in enumerate((z + 1.35, z + 1.8)):
        for i in range(nsw):
            yy = y0 + 0.25 + i * (y1 - y0 - 0.5) / max(1, nsw - 1)
            if any(abs(yy - gy) < 0.38 and abs(zr - (z + gz)) < 0.42 for gy, gz in gauges):
                continue
            if any(abs(yy - sy) < 0.2 and abs(zr - (z + sz)) < 0.2 for sy, sz in skip):
                continue
            tgt = g if (i + r) % 2 == 0 else gl
            tgt.box((xf - 0.045, yy - 0.06, zr - 0.12), (xf, yy + 0.06, zr + 0.12), PORC)
            tgt.box((xf - 0.075, yy - 0.012, zr - 0.08), (xf - 0.045, yy + 0.012, zr - 0.04), copper)
            tgt.box((xf - 0.075, yy - 0.012, zr + 0.04), (xf - 0.045, yy + 0.012, zr + 0.08), copper)
            # blade thrown closed (vertical) with a handle sticking out
            gl.box((xf - 0.1, yy - 0.008, zr - 0.07), (xf - 0.085, yy + 0.008, zr + 0.1), copper)
            gl.lathe([(0.0, 0.0), (0.012, 0.0), (0.015, 0.06), (0.0, 0.07)], (0, 0, 0), IRON, segments=6,
                     M=_tr(xf - 0.12, yy, zr + 0.11) @ _ry(-math.pi / 2))
    # rheostat wheels on the lower panel
    for i in range(3):
        yy = y0 + (y1 - y0) * (i + 0.5) / 3
        ring(g, (xf - 0.08, yy, z + 0.62), (1, 0, 0), 0.13, 0.16, 0.015, IRON, segments=12)
        g.box((xf - 0.08, yy - 0.012, z + 0.48), (xf - 0.0, yy + 0.012, z + 0.76), IRON)
        g.box((xf - 0.08, yy - 0.14, z + 0.608), (xf - 0.0, yy + 0.14, z + 0.632), IRON)
        gl.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.08), (0.0, 0.08)], (0, 0, 0), brass, segments=8, M=_tr(xf - 0.08, yy, z + 0.62) @ _ry(-math.pi / 2))
    # brass bezels for the gauge faces (the faces themselves are React, 0.28 m radius)
    for gy, gz in gauges:
        ring(g, (xf - 0.04, gy, z + gz), (1, 0, 0), 0.29, 0.34, 0.04, brass, segments=16)
    # nameplate
    g.box((xf - 0.015, (y0 + y1) / 2 - 0.51, z + height - 0.43), (xf, (y0 + y1) / 2 + 0.51, z + height - 0.29), brass)
    cols = [((xf - 0.1, y0 - 0.06, z), (xb + 0.3, y1 + 0.06, z + height + 0.1))]
    return _finish(T, cols, collide)


def pneumatic_hoist(name, center, z, ceiling_z, iron=IRON, brass=BRASS, wood=("varnishedWood", "4a2616"), collide=True):
    """Pneumatic lens hoist: a cast-iron pedestal with a brass cradle ring at 1.32 m and two saddle bars
    across it (the carrier story nodes rest there), a brass carrier tube rising to the ceiling with a
    bell-mouth receiver and valve wheel, an open sight slot on the tube's +Y face at 2.02..2.38 m (a stuck
    carrier shows through it), and a riveted air receiver tank with a gauge beside it."""
    cx, cy = center
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.42, 0.0), (0.4, 0.08), (0.3, 0.14), (0.24, 0.9), (0.3, 1.2), (0.0, 1.22)], (cx, cy, z), iron, segments=12)
    ring(g, (cx, cy, z + 1.27), (0, 0, 1), 0.3, 0.36, 0.05, brass, segments=16)
    for k in range(3):
        a = k * 2 * math.pi / 3
        cyl(g, (cx + 0.26 * math.cos(a), cy + 0.26 * math.sin(a), z + 1.2), (cx + 0.33 * math.cos(a), cy + 0.33 * math.sin(a), z + 1.27), 0.02, brass, 5)
    for sx in (-1, 1):   # saddle bars, flush with the top of the ring
        g.box((cx + sx * 0.105 - 0.018, cy - 0.33, z + 1.295), (cx + sx * 0.105 + 0.018, cy + 0.33, z + 1.32), brass)
    # carrier tube behind the cradle up to the ceiling, bell mouth over the cradle; a C-section sight slot
    ty = cy - 0.55
    R, r_in, s0, s1 = 0.10, 0.088, 2.02, 2.38
    g.lathe([(0.0, 0.0), (R, 0.0), (R, s0 - 1.7), (r_in, s0 - 1.7), (0.0, s0 - 1.72)], (cx, ty, z + 1.7), brass, segments=14)
    g.lathe([(0.0, 0.02), (r_in, 0.0), (R, 0.0), (R, ceiling_z - z - s1), (0.0, ceiling_z - z - s1)], (cx, ty, z + s1), brass,
            segments=14)
    n, a0, a1 = 16, 145.0, 395.0
    c_section = [(R * math.cos(math.radians(a0 + (a1 - a0) * i / n)), R * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
                 for i in range(n + 1)]
    c_section += [(r_in * math.cos(math.radians(a0 + (a1 - a0) * i / n)), r_in * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
                  for i in range(n, -1, -1)]
    g.prism(c_section, (cx, ty, z + s0), (1, 0, 0), (0, 1, 0), (0, 0, s1 - s0), brass)
    for zz in (s0 - 0.012, s1 + 0.012):
        ring(g, (cx, ty, z + zz), (0, 0, 1), 0.098, 0.116, 0.016, brass, segments=14)
    cyl(g, (cx, ty, z + 1.75), (cx, cy - 0.1, z + 1.75), 0.07, brass, 8)
    g.lathe([(0.0, 0.0), (0.09, 0.0), (0.2, -0.16), (0.19, -0.18), (0.0, -0.02)], (cx, cy, z + 1.8), brass, segments=12)
    cyl(g, (cx, cy - 0.1, z + 1.75), (cx, cy, z + 1.8), 0.07, brass, 8)
    ring(gl, (cx + 0.15, ty, z + 1.9), (1, 0, 0), 0.07, 0.11, 0.012, iron, segments=10)
    cyl(gl, (cx + 0.09, ty, z + 1.9), (cx + 0.15, ty, z + 1.9), 0.014, iron, 6)
    # air receiver tank and gauge
    tx = cx + 0.95
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.3, 0.05), (0.32, 0.2), (0.32, 1.5), (0.25, 1.62), (0.0, 1.66)], (tx, ty + 0.1, z), iron, segments=10)
    gl.lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.03), (0.0, 0.03)], (0, 0, 0), brass, segments=10, M=_tr(tx, ty + 0.1 + 0.32, z + 1.2) @ _rx(-math.pi / 2))
    cyl(g, (tx, ty + 0.1, z + 1.66), (tx, ty + 0.1, z + 1.95), 0.035, brass, 6)
    cyl(g, (tx, ty + 0.1, z + 1.95), (cx, ty, z + 1.95), 0.035, brass, 6)
    cols = [((cx - 0.42, cy - 0.42, z), (cx + 0.42, cy + 0.42, z + 1.3)), ((cx - 0.1, ty - 0.1, z), (tx + 0.33, ty + 0.43, z + 2.0))]
    return _finish(T, cols, collide)


def tube_run(name, pts, r=0.045, material=BRASS, tier_level=None):
    """Pneumatic message tubes along a 3D polyline with elbow balls at the joints."""
    g = K.Geo()
    for p, q in zip(pts, pts[1:]):
        cyl(g, p, q, r, material, segments=6)
    for p in pts[1:-1]:
        g.lathe([(0.0, -r * 1.3), (r * 1.3, -r * 0.6), (r * 1.3, r * 0.6), (0.0, r * 1.3)], p, material, segments=6)
    return g.build(name, tier=tier_level)


def tube_station(name, at, facing="n", brass=BRASS, wood=("varnishedWood", "4a2616")):
    """Wall-mounted pneumatic tube station: a backboard, two brass terminals with hinged mouths, a
    carrier basket and a speaking tube with a whistle cap."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.45, 0.0, -0.5), (0.45, 0.03, 0.5), wood, M, bevel=0.008, segments=1)
    for sx in (-1, 1):
        g.lathe([(0.0, 0.0), (0.07, 0.0), (0.07, 0.6), (0.1, 0.65), (0.1, 0.72), (0.0, 0.72)], (0, 0, 0), brass, segments=8,
                M=M @ _tr(sx * 0.22, 0.12, -0.45))
        g.box((sx * 0.22 - 0.03, 0.03, -0.3), (sx * 0.22 + 0.03, 0.06, 0.2), brass, M)
    gl.box((-0.12, 0.03, -0.42), (0.12, 0.2, -0.36), brass, M)
    gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.12), (0.045, 0.14), (0.0, 0.16)], (0, 0, 0), brass, segments=8, M=M @ _tr(0.0, 0.08, 0.2))
    T.finish(collide=False)


def tool_rack(name, at, facing="n", wood=("varnishedWood", "4a2616"), iron=IRON):
    """Wall board with spanners, an oil can shelf and coils of wire hanging on pegs."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.7, 0.0, -0.45), (0.7, 0.025, 0.45), wood, M)
    g.box((-0.6, 0.025, -0.4), (0.6, 0.18, -0.37), wood, M)
    for k in range(3):
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.06, 0.1), (0.02, 0.16), (0.0, 0.16)], (0, 0, 0), iron, segments=6, M=M @ _tr(-0.45 + k * 0.2, 0.1, -0.37))
    for k in range(6):
        gl.box((0.0 + k * 0.1 - 0.01, 0.025, -0.15), (0.0 + k * 0.1 + 0.01, 0.045, 0.25 - 0.03 * k), iron, M)
    ring(g, M @ Vector((-0.4, 0.06, 0.15)), M.to_3x3() @ Vector((0, 1, 0)), 0.1, 0.14, 0.03, COPPER, segments=10)
    T.finish(collide=False)


# ============================================================================ camera obscura


def projection_table(name, center, z, wood=("varnishedWood", "4a2616"), rail=("varnishedWood", "4a2616"), brass=BRASS, gap_dir=None, collide=True):
    """Camera obscura viewing table: a turned drum pedestal with a moulded plinth and a raised rim ring
    around the (React) white dish, a mahogany viewing rail on turned posts encircling it (open towards
    `gap_dir` (x, y) for the azimuth pedestal), and a brass crank boss on the rim."""
    cx, cy = center
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (1.22, 0.0), (1.22, 0.08), (1.12, 0.12), (1.08, 0.82), (1.32, 0.88), (1.32, 0.93), (0.0, 0.93)], (cx, cy, z), wood,
            segments=16)        # 16 sides: the rim's inner flats still clear the 1.265 m picture discs
    ring(g, (cx, cy, z + 0.975), (0, 0, 1), 1.3, 1.42, 0.045, wood, segments=16)
    gl.lathe([(0.0, 0.0), (1.25, 0.0), (1.25, 0.03), (0.0, 0.03)], (cx, cy, z + 0.3), brass, segments=24)
    # crank boss and handle on the east rim
    g.box((cx + 1.4, cy - 0.06, z + 0.84), (cx + 1.5, cy + 0.06, z + 0.98), brass)
    ring(g, (cx + 1.54, cy, z + 0.95), (1, 0, 0), 0.1, 0.13, 0.015, brass, segments=10)
    gl.box((cx + 1.5, cy - 0.012, z + 0.94), (cx + 1.58, cy + 0.012, z + 0.96), brass)
    # viewing rail
    R = 1.62
    n = 20
    skip = set()
    if gap_dir is not None:
        ga = math.atan2(gap_dir[1], gap_dir[0])
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            if abs((a - ga + math.pi) % (2 * math.pi) - math.pi) < 0.33:
                skip.add(i)
    for i in range(n):
        if i in skip:
            continue
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        p0 = (cx + R * math.cos(a0), cy + R * math.sin(a0), z + 0.95)
        p1 = (cx + R * math.cos(a1), cy + R * math.sin(a1), z + 0.95)
        cyl(g, p0, p1, 0.035, rail, segments=6)
        if (i % 2 == 0) or (i + 1) % n in skip or (i - 1) % n in skip:
            gl.lathe([(0.0, 0.0), (0.05, 0.0), (0.03, 0.08), (0.025, 0.85), (0.04, 0.9), (0.0, 0.92)], (p0[0], p0[1], z), rail, segments=6)
            g.box((p0[0] - 0.02, p0[1] - 0.02, z), (p0[0] + 0.02, p0[1] + 0.02, z + 0.92), rail)
    cols = [((cx - 1.42, cy - 1.42, z), (cx + 1.42, cy + 1.42, z + 1.02))]
    return _finish(T, cols, collide)


def table_image(name, center, z, radius=1.265, hole=None, hole_r=0.18, subject="paintingSeascape", segments=48, lift=1.012,
                highlight=False):
    """B6-1: the picture on the camera obscura table. The white dish itself is a React prop (zone_5b2 props, top at
    z + 1.0 m, with a flash spot at 1.01), so the glb lays one painted disc 12 mm over it, with a round hole where
    the semaphore flash spot sits. `subject` is a painting* material, whose UVs run 0..1 across the picture:
    the shore view painted by the shared texture generator, sky towards +Y (the sea). One face, `segments` + hole."""
    from mathutils import geometry

    cx, cy = center
    outer = [Vector((radius * math.cos(2 * math.pi * i / segments), radius * math.sin(2 * math.pi * i / segments), 0.0)) for i in range(segments)]
    rings = [outer]
    if hole is not None:
        hx, hy = hole[0] - cx, hole[1] - cy
        rings.append([Vector((hx + hole_r * math.cos(2 * math.pi * i / 16), hy + hole_r * math.sin(2 * math.pi * i / 16), 0.0)) for i in range(16)][::-1])
    flat = [v for r in rings for v in r]
    tris = geometry.tessellate_polygon(rings)
    bm = bmesh.new()
    verts = [bm.verts.new(v) for v in flat]
    for a, b, c in tris:
        bm.faces.new((verts[a], verts[b], verts[c]))
    bm.normal_update()
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    g = K.Geo()
    g.add(bm, subject, _tr(cx, cy, z + lift), recalc=False, uv=lambda co, _n: (co.x / (2 * radius) + 0.5, co.y / (2 * radius) + 0.5))
    return g.build(name, highlight=highlight)


def oil_lamp(name, at, shade=("paintedTimber", "e8dcc4"), brass=BRASS, glow=("emissive", "ffc98a")):
    """B6-1: a shaded oil lamp standing on a surface at `at`: brass font and foot, a glowing chimney and a flared
    cream shade. Returns the flame position (the light marker goes there)."""
    x, y, z = at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.075, 0.0), (0.06, 0.03), (0.035, 0.07), (0.07, 0.12), (0.08, 0.17), (0.03, 0.2), (0.0, 0.2)], (x, y, z), brass, segments=8)
    g.lathe([(0.0, 0.0), (0.03, 0.0), (0.035, 0.1), (0.02, 0.14), (0.0, 0.14)], (x, y, z + 0.2), glow, segments=6)
    g.lathe([(0.0, 0.0), (0.07, 0.0), (0.14, 0.14), (0.0, 0.14)], (x, y, z + 0.27), shade, segments=8)
    T.finish(collide=False)
    return Vector((x, y, z + 0.3))


def azimuth_pedestal(name, at, facing="n", brass=BRASS, wood=("varnishedWood", "4a2616"), dark=("paintedTimber", "e8dcc4"),
                     collide=True):
    """Vernier azimuth pedestal: a panelled wooden column with a recessed key niche (front, 1.22-1.48 m;
    its brass doors are the `Cliff1907NicheDoor*` story nodes), a flat square brass vernier plate on top
    (nothing stands on it: the painted azimuth arc sits flush) and a crank wheel. `dark` is tinted by
    vertex colour for the back of the niche."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g = T["mobile"]
    g.box((-0.3, -0.24, 0.0), (0.3, 0.24, 0.1), wood, M)
    # column built around the niche: back, sides, bottom and top blocks (the niche is a real recess)
    g.box((-0.26, -0.2, 0.1), (0.26, -0.02, 1.48), wood, M)
    g.box((-0.26, -0.02, 0.1), (0.26, 0.2, 1.22), wood, M)
    for sx in (-1, 1):
        g.box((sx * 0.26 - (0.08 if sx > 0 else 0.0), -0.02, 1.22), (sx * 0.26 + (0.0 if sx < 0 else 0.0) + (0.08 if sx < 0 else 0.0), 0.2, 1.48),
              wood, M)
    g.box((-0.26, -0.02, 1.48), (0.26, 0.2, 1.52), wood, M)
    g.box((-0.18, -0.02, 1.22), (0.18, 0.0, 1.48), dark, M, color=(0.025, 0.020, 0.018))   # dark back of the niche
    g.box((-0.29, -0.29, 1.52), (0.29, 0.29, 1.54), brass, M)                                # vernier plate
    # crank wheel on the right side
    ring(g, M @ Vector((0.3, 0.0, 1.0)), M.to_3x3() @ Vector((1, 0, 0)), 0.1, 0.14, 0.015, brass, segments=10)
    g.box((0.26, -0.015, 0.985), (0.3, 0.015, 1.015), brass, M)
    cols = _wcols(M, [((-0.3, -0.24, 0.0), (0.32, 0.24, 1.56))])
    return _finish(T, cols, collide)


def engineer_desk(name, at, facing="n", width=1.2, depth=0.7, wood=("varnishedWood", "4a2616"), top=("leather", "3a2418"),
                  paper=("linen", "e8e0c8"), brass=BRASS, ceiling=None, collide=True):
    """Engineer's writing desk: two drawer pedestals, a leather top, a pneumatic receiver bell fed by a
    brass tube from the ceiling (when `ceiling`), an open sketchbook ledger and an inkstand."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = width, depth, 0.78
    for sx in (-1, 1):
        g.box((sx * (w / 2 - 0.2) - 0.2, 0.02, 0.0), (sx * (w / 2 - 0.2) + 0.2, d - 0.02, h - 0.04), wood, M)
        for k in range(3):
            zk = 0.08 + k * 0.22
            gl.box((sx * (w / 2 - 0.2) - 0.17, d - 0.02, zk), (sx * (w / 2 - 0.2) + 0.17, d - 0.008, zk + 0.18), wood, M)
            gl.box((sx * (w / 2 - 0.2) - 0.04, d - 0.008, zk + 0.08), (sx * (w / 2 - 0.2) + 0.04, d + 0.006, zk + 0.1), brass, M)
    g.box((-w / 2 + 0.4, 0.02, h - 0.14), (w / 2 - 0.4, d - 0.04, h - 0.04), wood, M)
    g.box((-w / 2 - 0.02, -0.02, h - 0.04), (w / 2 + 0.02, d + 0.02, h), wood, M, bevel=0.008, segments=1)
    g.box((-w / 2 + 0.05, 0.03, h), (w / 2 - 0.05, d - 0.03, h + 0.012), top, M)
    zt = h + 0.012
    # receiver bell at the back right, fed from the ceiling
    rx, ry = w / 2 - 0.22, 0.14
    bell = K.Geo()
    bell.lathe([(0.0, 0.0), (0.12, 0.0), (0.12, 0.03), (0.06, 0.06), (0.05, 0.22), (0.09, 0.3), (0.0, 0.3)], (rx, ry, zt), brass, segments=10, M=M)
    bell.build("PZLSTAND_hotspot_5b2_pneumatic_hoist_receiver")
    if ceiling is not None:
        g.lathe([(0.0, 0.0), (0.045, 0.0), (0.045, ceiling - (at[2] + zt + 0.3)), (0.0, ceiling - (at[2] + zt + 0.3))], (rx, ry, zt + 0.3), brass,
                segments=6, M=M)
    # open sketchbook ledger and inkstand
    g.box((-0.3, 0.2, zt), (0.15, 0.52, zt + 0.012), ("leather", "3a2418"), M)
    g.box((-0.285, 0.215, zt + 0.012), (-0.075, 0.505, zt + 0.03), paper, M)
    g.box((-0.07, 0.215, zt + 0.012), (0.14, 0.505, zt + 0.03), paper, M)
    gl.box((0.2, 0.25, zt), (0.36, 0.35, zt + 0.03), brass, M)
    gl.lathe([(0.0, 0.0), (0.025, 0.0), (0.025, 0.05), (0.0, 0.05)], (0.24, 0.3, zt + 0.03), GLASS, segments=6, M=M)
    cols = _wcols(M, [((-w / 2 - 0.02, -0.02, 0.0), (w / 2 + 0.02, d + 0.02, h + 0.3))])
    return _finish(T, cols, collide)


def louvered_shutter(g, gl, M, a0, a1, z0, z1, wood, louvers=True, trim_on_laptop=False):
    """One folding shutter leaf in frame M (local x along the wall, y out of it, z up), 25 mm thick:
    stiles, rails, and louvre blades on Laptop over a solid Mobile panel set 8 mm back."""
    g.box((a0, 0.0, z0), (a1, 0.012, z1), wood, M)
    frame = gl if trim_on_laptop else g
    frame.box((a0, 0.012, z0), (a0 + 0.05, 0.035, z1), wood, M)
    frame.box((a1 - 0.05, 0.012, z0), (a1, 0.035, z1), wood, M)
    frame.box((a0 + 0.05, 0.012, z0), (a1 - 0.05, 0.035, z0 + 0.08), wood, M)
    frame.box((a0 + 0.05, 0.012, z1 - 0.08), (a1 - 0.05, 0.035, z1), wood, M)
    frame.box((a0 + 0.05, 0.012, (z0 + z1) / 2 - 0.03), (a1 - 0.05, 0.035, (z0 + z1) / 2 + 0.03), wood, M)
    if louvers:
        n = int((z1 - z0 - 0.22) / 0.105)
        for k in range(n):
            zz = z0 + 0.1 + k * (z1 - z0 - 0.2) / n
            gl.prism([(0.014, 0.0), (0.032, 0.0), (0.032, 0.012), (0.014, 0.04)], (a0 + 0.05, 0, zz), (0, 1, 0), (0, 0, 1), (a1 - a0 - 0.1, 0, 0), wood,
                     M)


def telescope(name, at, facing=0.0, brass=BRASS, wood=("varnishedWood", "4a2616"), collide=True):
    """Brass telescope on a wooden tripod, pointing out to sea (`facing` in degrees, Blender yaw)."""
    x, y, z = at
    M = _tr(x, y, z) @ _rz(math.radians(facing))
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    for k in range(3):
        a = k * 2 * math.pi / 3 + 0.3
        cyl(g, M @ Vector((0.42 * math.cos(a), 0.42 * math.sin(a), 0.0)), M @ Vector((0.0, 0.0, 1.15)), 0.022, wood, segments=5)
    g.lathe([(0.0, 0.0), (0.06, 0.0), (0.06, 0.08), (0.0, 0.08)], (0, 0, 1.12), brass, segments=8, M=M)
    Mt = M @ _tr(0, 0, 1.28) @ _rx(-math.radians(84))
    g.add(K._p_lathe([(0.0, -0.45), (0.045, -0.45), (0.05, 0.1), (0.06, 0.12), (0.06, 0.55), (0.07, 0.6), (0.0, 0.6)], segments=10), brass, Mt)
    gl.add(K._p_lathe([(0.0, -0.6), (0.03, -0.6), (0.03, -0.44), (0.0, -0.44)], segments=8), brass, Mt)
    cols = [((x - 0.35, y - 0.35, z), (x + 0.35, y + 0.35, z + 1.4))]
    return _finish(T, cols, collide)


def palm_stand(name, at, scale=1.0, pot=("porcelain", "3a5a6a"), leaf=("foliage", "4e6a3a"), stand=("varnishedWood", "4a2616"), collide=True):
    """Parlor palm in a glazed jardinière on a turned stand."""
    x, y, z = at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.16, 0.04), (0.06, 0.1), (0.05, 0.45), (0.2, 0.5), (0.0, 0.52)], (x, y, z), stand, segments=8)
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.2, 0.08), (0.22, 0.3), (0.18, 0.34), (0.0, 0.3)], (x, y, z + 0.52), pot, segments=10)
    rnd = K._lcg(K._seed(name))
    for k in range(7):
        a = k * 2 * math.pi / 7 + rnd() * 0.4
        tilt = 0.6 + rnd() * 0.5
        L = (0.8 + 0.4 * rnd()) * scale
        Mf = _tr(x, y, z + 0.8) @ _rz(a) @ _ry(tilt)
        (g if k % 2 == 0 else gl).prism([(0.0, 0.0), (L * 0.4, 0.09 * scale), (L, 0.0), (L * 0.4, -0.09 * scale)], (0, 0, 0), (0, 0, 1), (0, 1, 0),
                                        (0.012, 0, 0), leaf, Mf @ _ry(-math.pi / 2))
    cols = [((x - 0.22, y - 0.22, z), (x + 0.22, y + 0.22, z + 1.4))]
    return _finish(T, cols, collide)


def coal_bunker_door(name, at, facing="n", iron=IRON, frame=("concrete", "6a6460")):
    """Shut iron door in a stone surround (the emergency stair to the sea cave behind it is never
    entered): strap hinges, a drop bar in brackets and a hand-painted warning board."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.75, 0.0, 0.0), (0.75, 0.16, 0.18), frame, M)
    for sx in (-1, 1):
        g.box((sx * 0.62 - 0.13, 0.0, 0.18), (sx * 0.62 + 0.13, 0.16, 2.35), frame, M)
    g.box((-0.75, 0.0, 2.35), (0.75, 0.18, 2.6), frame, M)
    g.box((-0.49, 0.0, 0.18), (0.49, 0.06, 2.35), iron, M)
    for zz in (0.5, 1.3, 2.0):
        g.box((-0.48, 0.06, zz - 0.04), (0.1, 0.075, zz + 0.04), iron, M)
    g.box((-0.6, 0.075, 1.12), (0.6, 0.12, 1.2), iron, M)
    for sx in (-1, 1):
        g.box((sx * 0.55 - 0.04, 0.06, 1.08), (sx * 0.55 + 0.04, 0.13, 1.24), iron, M)
    g.box((-0.31, 0.06, 1.54), (0.31, 0.085, 1.86), ("paintedTimber", "e8dcc4"), M)     # warning board, every tier
    T.finish(collide=False)


# ============================================================================ terrain (local copies of the generic helpers)


def surface(g, rows, material, flip=False):
    """Open quad surface from a grid of 3D points rows[j][i], single-sided (terrain and cliff faces)."""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in row] for row in rows]
    for j in range(len(rows) - 1):
        for i in range(len(rows[j]) - 1):
            q = [vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]]
            if flip:
                q.reverse()
            bm.faces.new(q)
    g.add(bm, material, recalc=False)


def heightfield(g, xs, ys, fz, material_of, ridge_cells=()):
    """Grid surface over xs, ys with z = fz(x, y); `material_of(nz, z, x, y)` picks the material of each
    quad (None skips it; one sub-mesh per material). Faces point up (single-sided terrain)."""
    by_mat = {}
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            pts = [(xs[i], ys[j]), (xs[i + 1], ys[j]), (xs[i + 1], ys[j + 1]), (xs[i], ys[j + 1])]
            q = [Vector((x, y, fz(x, y))) for x, y in pts]
            n = (q[1] - q[0]).cross(q[3] - q[0]).normalized()
            zc = sum(v.z for v in q) / 4
            xc, yc = sum(p[0] for p in pts) / 4, sum(p[1] for p in pts) / 4
            m = material_of(n.z, zc, xc, yc)
            if m is None:
                continue
            by_mat.setdefault(m if isinstance(m, str) else tuple(m), []).append(q)
    for m, quads in by_mat.items():
        bm = bmesh.new()
        idx = {}
        for q in quads:
            vs = []
            for v in q:
                key = (round(v.x, 4), round(v.y, 4))
                if key not in idx:
                    idx[key] = bm.verts.new(v)
                vs.append(idx[key])
            if (q[0].x, q[0].y) in ridge_cells:
                bm.faces.new((vs[0], vs[1], vs[3]))
                bm.faces.new((vs[1], vs[2], vs[3]))
            else:
                bm.faces.new(vs)
        g.add(bm, m, recalc=False)


# ============================================================================ Phase 4c exterior dressing (land facade, porch, lamps, distance)


def lit_pane_at(g, lo, hi, material, bays=1, u0=0):
    """O.lit_pane with the bay index starting at `u0`. The `window:room` shader picks each bay's room
    (lit or dark) from floor(U), and O.lit_pane always starts U at 0, so every single-bay pane shows
    room 0, which is one of the dark ones (rooms 0, 2, 3 and 10 are dark; 1 and 4-9 are lit). Same
    geometry and UV contract as O.lit_pane otherwise (U = one unit per bay, V = 0..1 up the pane)."""
    x0, y0, z0 = (min(a, b) for a, b in zip(lo, hi))
    x1, y1, z1 = (max(a, b) for a, b in zip(lo, hi))
    along_x = (x1 - x0) >= (y1 - y0)
    width = (x1 - x0) if along_x else (y1 - y0)
    dz = max(z1 - z0, 1e-6)

    def uv(co, _nrm):
        u = ((co.x - x0) if along_x else (co.y - y0)) / max(width, 1e-6) * bays
        return (u0 + u, 1.0 - (co.z - z0) / dz)

    g.box((x0, y0, z0), (x1, y1, z1), material, uv=uv)


def porch_lantern(name, ceiling_at, drop=0.55, metal=IRON, glass_hex="ffc98a"):
    """Hanging porch lantern: ceiling rose, rod, four-pane lantern with `lamp` glass (dim by day, lit at
    night) under a pyramid cap. The kit's pendant_lamp has always-on `emissive` glass, so outdoor
    lanterns use this instead. Returns the bulb location."""
    x, y, zc = ceiling_at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, -0.05), (0.08, -0.04), (0.1, 0.0), (0.0, 0.0)], (x, y, zc), metal, segments=6)
    zl = zc - drop
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, drop - 0.6), (0.0, drop - 0.6)], (x, y, zl + 0.55), metal, segments=4)
    g.lathe([(0.0, 0.0), (0.06, 0.0), (0.12, 0.05), (0.0, 0.05)], (x, y, zl), metal, segments=4, phase=math.pi / 4)
    g.lathe([(0.0, 0.05), (0.11, 0.05), (0.15, 0.36), (0.0, 0.36)], (x, y, zl), ("lamp", glass_hex), segments=4, phase=math.pi / 4)
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.18, 0.03), (0.04, 0.16), (0.0, 0.2)], (x, y, zl + 0.36), metal, segments=4, phase=math.pi / 4)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        px, py = x + 0.135 * math.cos(a), y + 0.135 * math.sin(a)
        gl.box((px - 0.01, py - 0.01, zl + 0.05), (px + 0.01, py + 0.01, zl + 0.37), metal)
    T.finish(collide=False)
    return Vector((x, y, zl + 0.22))


def post_brackets(g, posts, z_top, plane, axis="x", span=0.5, drop=0.5, material=("paintedTimber", "f0e8d4"), sides=(-1, 1),
                  post_half=0.09, thick=0.05):
    """Sawn porch brackets (a stepped quarter-fan in profile) either side of each post head, in the
    vertical plane of the frieze: axis "x" = the plane y=`plane` (brackets run along x), "y" = x=`plane`.
    `posts` = post centres along the axis; `sides` = which sides of each post get one (-1, 1)."""
    for c in posts:
        for sx in sides:
            a0 = c + sx * post_half
            poly = [(0.0, 0.0), (span, 0.0), (span * 0.72, -drop * 0.22), (span * 0.36, -drop * 0.5), (0.1, -drop * 0.82), (0.0, -drop)]
            poly = [(a0 + sx * a, z_top + b) for a, b in poly]
            if sx < 0:
                poly.reverse()
            if axis == "x":
                g.prism(poly, (0, plane - thick / 2, 0), (1, 0, 0), (0, 0, 1), (0, thick, 0), material)
            else:
                g.prism(poly, (plane - thick / 2, 0, 0), (0, 1, 0), (0, 0, 1), (thick, 0, 0), material)


def _wall_with_hole(F, g, material, w0, w1, h0, h1, a0, a1, b0, b1):
    """Flat wall quads (outward face only) across w0..w1 x h0..h1 round the opening a0..a1 x b0..b1, in the wall frame of `F`."""
    for p in (((w0, h0), (w1, b0)), ((w0, b1), (w1, h1)), ((w0, b0), (a0, b1)), ((a1, b0), (w1, b1))):
        (x0, z0), (x1, z1) = p
        if x1 - x0 > 1e-4 and z1 - z0 > 1e-4:
            F.quad(g, material, [(x0, 0.0, z0), (x1, 0.0, z0), (x1, 0.0, z1), (x0, 0.0, z1)], (0, 1, 0))


def _wall_frame(origin, out):
    """Frame for the A4 window kit on a wall facing the horizontal unit vector `out`: local x runs along the wall (turned
    90 degrees left of `out`), local -y is out of the wall, z is up. A proper rotation, so single-sided faces keep their winding."""
    ox, oy = out
    return K._axes_frame(origin, (-oy, ox, 0.0), (-ox, -oy, 0.0))


def bartizan(name, cx, cy, radius, z0, drum_h, cone_h, body, trim, roof, finial, lit=("window:room", "ffcf94"), glow="ffcf94"):
    """B6-8: octagonal corner turret (the kit's turret_top, redrawn): the drum is eight flat wall quads and the four window faces
    are real openings with the A4 window cell in them (reveals, a sloped sill, a room box behind the glass, and on Laptop the
    glass, sash bars and curtains), instead of lamp-glass cards on a solid drum. Trim bands, hat roof and finial as before."""
    from sotgg_outdoor import _Face, window_module

    T = K.Tiered(name)
    g = T["mobile"]
    R = radius
    ro = R / math.cos(math.pi / 8)
    W = 2 * R * math.tan(math.pi / 8)
    g.lathe([(0.0, 0.0), (ro + 0.06, 0.0), (ro + 0.06, 0.12), (0.0, 0.12)], (cx, cy, z0 + drum_h - 0.12), trim, segments=8, phase=math.pi / 8)
    g.lathe([(0.0, 0.0), (ro + 0.08, 0.0), (ro + 0.08, 0.092), (0.0, 0.092)], (cx, cy, z0 - 0.012), trim, segments=8, phase=math.pi / 8)
    ww = W * 0.55
    for i in range(8):
        a = i * math.pi / 4
        out = (math.cos(a), math.sin(a))
        M = _wall_frame((cx + R * out[0], cy + R * out[1], z0), out)
        F = _Face(0.0, 0.0, "s", M)
        if i % 2:
            F.quad(g, body, [(-W / 2, 0.0, 0.0), (W / 2, 0.0, 0.0), (W / 2, 0.0, drum_h), (-W / 2, 0.0, drum_h)], (0, 1, 0))
            F.flush()
            continue
        h0, h1 = 0.3, drum_h - 0.3
        _wall_with_hole(F, g, body, -W / 2, W / 2, 0.0, drum_h, -ww / 2, ww / 2, h0, h1)
        F.flush()
        window_module(T, -ww / 2, ww / 2, h0, h1, 0.0, 0.0, "s", M, body=body, trim=trim, glow=glow, style=lit[0], reveal=0.12, room=0.4,
                      lites=(2, 3), key=(name, i), lit=True)
    zc = z0 + drum_h
    g.lathe([(0.0, 0.0), (ro + 0.3, 0.0), (ro + 0.3, 0.06), (0.0, cone_h)], (cx, cy, zc), roof, segments=8, phase=math.pi / 8)
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.03, 0.2), (0.07, 0.3), (0.02, 0.45), (0.01, 0.8), (0.0, 0.85)], (cx, cy, zc + cone_h - 0.05), finial, segments=8)
    T.finish(collide=False)


def box_bay(name, x0, x1, wall_y, depth, z0, z1, body, trim, roof, lit, tier_level="laptop", room=0):
    """Square-cornered oriel bay on a land wall that faces -Y (outer siding face at `wall_y`), standing on sawn corbels. B6-8: the
    three window faces are real openings in flat wall quads with the A4 window cell in each (reveals, sloped sill, a room box
    behind the glass, and on Laptop glass, sash bars and curtains), where they were `window:room` cards laid 12 to 25 mm over a
    solid box. Casings, sill band, apron, cornice, shed roof and corbels as before. Laptop-only dressing. It closes no opening:
    the wall behind stays blank inside. `room` (0-2) shifts which fake rooms show."""
    from sotgg_outdoor import _Face, window_module

    T = K.Tiered(name)
    g = T["mobile"]
    yf = wall_y - depth
    zs, zh = z0 + 0.85, z1 - 0.45
    xm = (x0 + x1) / 2
    # front (faces -Y), left cheek (faces -X), right cheek (faces +X)
    faces = (
        (_wall_frame((0.0, yf, z0), (0.0, -1.0)), x0, x1, x0 + 0.2, x1 - 0.2, (3, 2), 4 + room),
        (_wall_frame((x0, wall_y, z0), (-1.0, 0.0)), 0.0, depth, 0.14, depth - 0.14, (1, 2), 1),
        (_wall_frame((x1, yf, z0), (1.0, 0.0)), 0.0, depth, 0.14, depth - 0.14, (1, 2), 7 + room),
    )
    for (M, w0, w1, a0, a1, lites, seed), nm in zip(faces, ("front", "left", "right")):
        F = _Face(0.0, 0.0, "s", M)
        # the front frame runs along world x (so its local x is world x); the cheeks run from the wall out to the front
        _wall_with_hole(F, g, body, w0, w1, 0.0, z1 - z0, a0, a1, zs - z0, zh - z0)
        F.flush()
        window_module(T, a0, a1, zs - z0, zh - z0, 0.0, 0.0, "s", M, body=body, trim=trim, glow=lit[1], style=lit[0], reveal=0.12,
                      room=(depth - 0.12 - 0.012) if nm == "front" else 0.3, lites=lites, key=(name, nm, seed), lit=True)
    # bay floor (seen from below), the cheeks' return to the wall are the cheek quads themselves
    g.box((x0, yf, z0 - 0.0), (x1, wall_y + 0.01, z0 + 0.012), body)
    # casings round the openings (outside the reveal), sill band, apron, cornice
    for a, b in ((x0 + 0.06, x0 + 0.19), (x1 - 0.19, x1 - 0.06)):
        g.box((a, yf - 0.05, zs - 0.06), (b, yf + 0.01, zh + 0.06), trim)
    g.box((x0 + 0.06, yf - 0.05, zh + 0.06), (x1 - 0.06, yf + 0.01, zh + 0.16), trim)
    for xa, xb in ((x0 - 0.05, x0 + 0.01), (x1 - 0.01, x1 + 0.05)):
        g.box((xa, yf + 0.05, zs - 0.06), (xb, yf + 0.13, zh + 0.06), trim)
        g.box((xa, wall_y - 0.13, zs - 0.06), (xb, wall_y - 0.02, zh + 0.06), trim)
        g.box((xa, yf + 0.05, zh + 0.06), (xb, wall_y - 0.02, zh + 0.16), trim)
    g.box((x0 - 0.07, yf - 0.07, zs - 0.12), (x1 + 0.07, wall_y - 0.02, zs - 0.06), trim, bevel=0.01, edges={"-y", "+z"})
    g.box((x0 + 0.25, yf - 0.025, z0 + 0.2), (x1 - 0.25, yf - 0.012, zs - 0.25), trim)
    g.box((x0 - 0.12, yf - 0.12, z1 - 0.02), (x1 + 0.12, wall_y - 0.02, z1 + 0.16), trim, bevel=0.015, edges={"-y", "+z"})
    # shed roof from the cornice back up to the wall
    g.slab([(x0 - 0.16, yf - 0.16, z1 + 0.17), (x1 + 0.16, yf - 0.16, z1 + 0.17), (x1 + 0.16, wall_y - 0.02, z1 + 0.17 + depth * 0.7),
            (x0 - 0.16, wall_y - 0.02, z1 + 0.17 + depth * 0.7)], 0.06, roof, normal_hint=(0, -0.5, 1))
    # corbels under the bay
    for xc in (x0 + 0.22, xm, x1 - 0.22):
        g.prism([(0.0, 0.0), (-depth + 0.04, 0.0), (-depth + 0.18, -0.2), (-0.27, -0.64), (0.0, -0.72)],
                (xc - 0.05, wall_y + 0.025, z0 + 0.03), (0, 1, 0), (0, 0, 1), (0.1, 0, 0), trim)
    return _finish(T, [], False, tier_level)


def gable_dressing(name, x0, x1, gable_y, z_base, pitch_deg, trim, lit, outward=-1):
    """Laptop dressing for a plain gable end whose outer face is the plane y=`gable_y` (outward = -1:
    faces -Y): a belt band along its foot, a lit attic window (lit_pane_at, `window:room`) with casing,
    sill, cross muntins and a pedimented hood, and king-post stick work in the apex."""
    g = K.Geo()
    s = outward
    tp = math.tan(math.radians(pitch_deg))
    xc = (x0 + x1) / 2
    zr = z_base + (x1 - x0) / 2 * tp

    def yb(a, b):   # out-of-wall interval a..b (metres, a < b) -> world y range
        return tuple(sorted((gable_y + s * a, gable_y + s * b)))

    def box(xa, xb, za, zb, a, b, bevel=0.0):
        y0, y1 = yb(a, b)
        g.box((xa, y0, za), (xb, y1, zb), trim, bevel=bevel)

    def half_at(z):
        return (zr - z) / tp

    box(x0 + 0.02, x1 - 0.02, z_base + 0.02, z_base + 0.2, -0.02, 0.07)
    box(xc - half_at(z_base + 0.42) + 0.05, xc + half_at(z_base + 0.42) - 0.05, z_base + 0.3, z_base + 0.42, -0.02, 0.05)
    # attic window
    w, zs, zh = 0.6, z_base + 0.85, z_base + 2.05
    y0, y1 = yb(0.012, 0.025)
    lit_pane_at(g, (xc - w, y0, zs), (xc + w, y1, zh), lit, bays=1, u0=1)
    for a, b in ((xc - w - 0.11, xc - w), (xc + w, xc + w + 0.11)):
        box(a, b, zs, zh, -0.02, 0.05)
    box(xc - w - 0.15, xc + w + 0.15, zs - 0.1, zs, -0.02, 0.09, bevel=0.01)
    box(xc - w - 0.11, xc + w + 0.11, zh, zh + 0.12, -0.02, 0.05)
    box(xc - 0.035, xc + 0.035, zs, zh, 0.03, 0.055)
    box(xc - w, xc + w, (zs + zh) / 2 - 0.035, (zs + zh) / 2 + 0.035, 0.03, 0.055)
    y0, y1 = yb(-0.01, 0.06)
    g.prism([(xc - w - 0.2, zh + 0.12), (xc + w + 0.2, zh + 0.12), (xc, zh + 0.5)], (0, y0, 0), (1, 0, 0), (0, 0, 1), (0, y1 - y0, 0), trim)
    # stick work: collar and king post up to the apex, with two raking struts
    zcol = zh + 0.75
    box(xc - half_at(zcol + 0.1) + 0.06, xc + half_at(zcol + 0.1) - 0.06, zcol, zcol + 0.1, -0.02, 0.05)
    box(xc - 0.06, xc + 0.06, zcol + 0.1, zr - 0.35, -0.02, 0.05)
    y0, y1 = yb(-0.01, 0.04)
    for sx in (-1, 1):
        poly = [(xc + sx * 1.2, zcol + 0.1), (xc + sx * 1.02, zcol + 0.1), (xc + sx * 0.06, zcol + 0.95), (xc + sx * 0.06, zcol + 1.13)]
        if sx < 0:
            poly.reverse()
        g.prism(poly, (0, y0, 0), (1, 0, 0), (0, 0, 1), (0, y1 - y0, 0), trim)
    return g.build(name, tier="laptop")


def window_shutters(g, gl, centers, wall_y, sill_z, head_z, width, wood, casing=0.11):
    """Pair of open louvred shutters beside each window on a wall facing -Y whose outer siding face is
    y=`wall_y`. Leaves stand 12 mm off the siding, clear of the casings."""
    M = K._axes_frame((0.0, wall_y - 0.012, 0.0), (-1.0, 0.0, 0.0), (0.0, -1.0, 0.0))   # local x = -X, local y = out (-Y), z up
    for c in centers:
        for a0, a1 in ((c - width / 2 - casing - 0.02 - width / 2, c - width / 2 - casing - 0.02),
                       (c + width / 2 + casing + 0.02, c + width / 2 + casing + 0.02 + width / 2)):
            louvered_shutter(g, gl, M, -a1, -a0, sill_z - 0.05, head_z, wood, louvers=False)


def sutro_baths(name, bx0, bx1, by0, by1, stone, body, trim, lit=None):
    """Sutro Baths in the cove (seen at 90-170 m): Mobile = sea-wall plinth, hall block, five glazed
    roof ridges and the entrance pavilion (as before). Laptop adds the long clerestories down both
    sides (lit panes), buttress piers, ridge ventilators, the pavilion's pediment and columns, and
    the stepped tank terraces down to the sea wall."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((bx0, by0, -3.6), (bx1, by1, 2.0), stone)
    g.box((bx0 + 1.0, by0 + 1.0, 2.0), (bx1 - 1.0, by1 - 1.0, 9.0), body)
    n = 5
    span = (by1 - by0 - 2.0) / n
    for k in range(n):
        y0 = by0 + 1.0 + k * span
        y1 = y0 + span
        g.prism([(y0, 9.0), (y1, 9.0), ((y0 + y1) / 2, 14.0)], (bx0 + 1.0, 0, 0), (0, 1, 0), (0, 0, 1), (bx1 - bx0 - 2.0, 0, 0), trim)
        gl.box((bx0 + 1.2, (y0 + y1) / 2 - 0.25, 13.7), (bx1 - 1.2, (y0 + y1) / 2 + 0.25, 14.4), body)   # ridge ventilator
    g.box((bx0 - 4.0, by0 + 10.0, 2.0), (bx0 + 1.0, by0 + 22.0, 16.0), body)
    # entrance pavilion: pediment and a portico of columns (Laptop)
    gl.prism([(by0 + 9.6, 16.0), (by0 + 22.4, 16.0), (by0 + 16.0, 19.0)], (bx0 - 5.4, 0, 0), (0, 1, 0), (0, 0, 1), (6.5, 0, 0), trim)
    for k in range(6):
        yc = by0 + 10.8 + k * 2.08
        gl.lathe([(0.0, 0.0), (0.42, 0.0), (0.36, 0.3), (0.32, 11.2), (0.42, 11.6), (0.0, 11.6)], (bx0 - 4.9, yc, 2.0), trim, segments=8)
    gl.box((bx0 - 5.4, by0 + 9.6, 13.6), (bx0 - 3.95, by0 + 22.4, 16.0), trim)
    # clerestory glazing down both long sides, between piers
    zl0, zl1 = 3.2, 8.2
    bays = int((bx1 - bx0 - 4.0) / 3.0)
    if lit is not None:
        lit_pane_at(gl, (bx0 + 2.0, by0 + 1.0 - 0.03, zl0), (bx1 - 2.0, by0 + 1.0 - 0.015, zl1), lit, bays=bays, u0=4)
        lit_pane_at(gl, (bx0 + 2.0, by1 - 1.0 + 0.015, zl0), (bx1 - 2.0, by1 - 1.0 + 0.03, zl1), lit, bays=bays, u0=4)
    for k in range(bays + 1):
        x = bx0 + 2.0 + k * (bx1 - bx0 - 4.0) / bays
        for yy0, yy1 in ((by0 + 0.6, by0 + 1.0 - 0.05), (by1 - 1.0 + 0.05, by1 - 0.6)):
            gl.box((x - 0.3, yy0, 2.0), (x + 0.3, yy1, 9.3), trim)
    gl.box((bx0 + 1.0, by0 + 0.7, 8.4), (bx1 - 1.0, by0 + 1.0 - 0.05, 9.2), trim)
    gl.box((bx0 + 1.0, by1 - 1.0 + 0.05, 8.4), (bx1 - 1.0, by1 - 0.7, 9.2), trim)
    # stepped terraces of the tanks falling to the sea wall on the ocean side
    for k in range(3):
        gl.box((bx0 + 6.0 + 18.0 * k, by1 - 0.2, -3.0 + 1.6 * k), (bx0 + 22.0 + 18.0 * k, by1 + 4.0 - 1.2 * k, -2.0 + 1.6 * k), stone)
    T.finish(collide=False)
