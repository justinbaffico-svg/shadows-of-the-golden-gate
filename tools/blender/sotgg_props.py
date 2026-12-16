"""sotgg_props: parameterised furniture, fixtures and set-dressing builders for Shadows of the Golden Gate
levels (period San Francisco Victorian, all original designs).

Imported by sotgg_kit at the end of the module, so level scripts call these as `K.<builder>` after
`import sotgg_kit as K`. Every builder follows the kit conventions (README "Conventions"):

- `at` is a floor point (or a wall-face point for wall-mounted pieces) in Blender Z-up metres;
  `facing` ('n'/'s'/'e'/'w' or degrees) is the direction the FRONT faces; local +Y = front.
- Mobile geometry draws on every tier; Laptop/Ultra detail sits on top of it, never replaces it.
- No two faces of different materials face the same way within 8 mm of each other where they overlap
  (check_level COPLANAR_GAP): soft goods are inset or proud by >= 10 mm, nothing has a face in the
  floor plane facing up, and decals (canvases, keyholes) are recessed or raised by >= 10 mm.
- `bookSpines` rows and painting canvases carry explicit UVs (material contract); everything else
  keeps the kit's world-scale cube UVs.
- Each builder returns the objects it made (via Tiered.finish) and emits COL_ solids when `collide`.
"""

import math

from mathutils import Matrix, Vector

import sotgg_kit as K

__all__ = ["book_row", "bookcase", "side_chair", "armchair", "settee", "bed", "faucet", "base_cabinets", "kitchen_stove",
           "dress_shelf", "open_shelves", "china_cabinet", "sideboard", "painting", "rolltop_desk", "rowhouse", "board_fence",
           "picket_fence", "street_tree", "garden_shed", "laundry_line", "rain_barrel", "flower_bed"]

WOOD = "varnishedWood"
VELVET = ("velvet", "6a3040")
LINEN = ("linen", "e8e2d4")
PORCELAIN = "porcelain"
CAST = "castIron"
BRASS = "brass"
GLASS = "glass"


def _V(t):
    """Blender V for a glb V of `t` (the glTF exporter writes v' = 1 - v; the engine samples v' up)."""
    return 1.0 - t


def _rx(a):
    return Matrix.Rotation(a, 4, "X")


def _ry(a):
    return Matrix.Rotation(a, 4, "Y")


def _rz(a):
    return Matrix.Rotation(a, 4, "Z")


def _tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


# a reflection that maps local (x, y, z) -> (x, z, y): sweeps authored in a "horizontal" plane become
# vertical frames on a wall (the profile height becomes the projection out of the wall, +Y)
_WALLPLANE = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def _finish(T, M, lo, hi, collide, extra_cols=()):
    T.cols.append(K._aabb(M, *lo, *hi))
    for c in extra_cols:
        T.cols.append(K._aabb(M, *c[0], *c[1]))
    return T.finish(collide)


# ============================================================================ books


def _row_uv(z0, z1, u_off):
    """bookSpines UVs for one row box: front U = metres along the shelf (+offset), V = 0..1 up the row;
    the top face samples the dark shelf band above the books; sides repeat the end spine."""
    h = max(1e-6, z1 - z0)

    # local +X runs to the viewer's LEFT when facing the front (+Y), so U runs along -X
    def f(co, n):
        if n.z > 0.5:
            return (u_off - co.x, _V(0.985))
        if n.z < -0.5:
            return (u_off - co.x, _V(0.01))
        t = min(1.0, max(0.0, (co.z - z0) / h))
        if abs(n.x) > 0.5:
            return (u_off + co.y * 0.15, _V(t))
        return (u_off - co.x, _V(t))
    return f


def book_row(g, M, x0, x1, y_back, y_front, z, height, seed=0.0, material="bookSpines"):
    """One shelf row of books as a single box with spine UVs (12 triangles)."""
    g.box((x0, y_back, z), (x1, y_front, z + height), material, M, uv=_row_uv(z, z + height, seed))


def _book(g, M, x, y_back, depth, z, thick, height, lean_deg, u, material="bookSpines"):
    """A single loose book (Laptop detail): spine faces +Y; leans about its bottom outer edge."""
    piv = M @ _tr(x, y_back, z) @ _ry(math.radians(-lean_deg))

    def f(co, n, u=u, h=height):
        if abs(n.y) > 0.5:
            return (u - co.x, _V(min(1.0, max(0.0, co.z / h)) * 0.92))
        return (u, _V(0.5))
    g.box((0.0, 0.0, 0.0), (thick, depth, height), material, piv, uv=f)


def bookcase(name, at, facing="n", width=1.2, height=2.2, depth=0.34, shelves=5, wood=WOOD, spines="bookSpines",
             fill=0.86, ornaments=(BRASS, PORCELAIN), collide=True):
    """Open bookcase: recessed plinth, full-depth sides, back, shelves, moulded cornice and a row of books
    on every shelf (one `bookSpines` box per row on all tiers, a few loose leaning books and an ornament
    per shelf on Laptop). `at` = wall face, centre; front faces `facing`."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, h, d = width, height, depth
    st, base_h, top_t = 0.025, 0.10, 0.025
    h_top = h - 0.07
    rnd = K._lcg(K._seed(name))
    # carcass
    for sx in (-1, 1):
        g.box((sx * w / 2 - (st if sx > 0 else 0), 0.0, 0.0), (sx * w / 2 + (0 if sx > 0 else st), d, h_top), wood, M)
    g.box((-w / 2 + st, 0.0, 0.0), (w / 2 - st, d - 0.025, base_h), wood, M)                     # plinth, recessed
    g.box((-w / 2 + st, 0.0, base_h), (w / 2 - st, 0.012, h_top), wood, M)                        # back
    g.box((-w / 2 - 0.015, 0.0, h_top), (w / 2 + 0.015, d + 0.02, h_top + top_t), wood, M)       # top
    cornice = [(0.0, 0.0), (0.008, 0.0), (0.008, 0.008), (0.02, 0.016), (0.034, 0.03), (0.04, 0.04), (0.04, 0.045), (0.0, 0.045)]
    g.sweep(cornice, [(-w / 2 - 0.015, 0.0), (-w / 2 - 0.015, d + 0.02), (w / 2 + 0.015, d + 0.02), (w / 2 + 0.015, 0.0)],
            h_top + top_t, wood, M=M)
    inner_lo, inner_hi = base_h, h_top
    sp = (inner_hi - inner_lo) / shelves
    sh = 0.022
    zs = [inner_lo + sh] + [inner_lo + i * sp + sh / 2 for i in range(1, shelves)]
    g.box((-w / 2 + st, 0.012, inner_lo), (w / 2 - st, d, inner_lo + sh), wood, M)               # bottom board
    for i in range(1, shelves):
        z = inner_lo + i * sp
        g.box((-w / 2 + st, 0.012, z - sh / 2), (w / 2 - st, d - 0.004, z + sh / 2), wood, M)
    # books
    xa, xb = -w / 2 + st + 0.012, w / 2 - st - 0.012
    for b, zb in enumerate(zs):
        top = (inner_lo + (b + 1) * sp - sh / 2) if b < shelves - 1 else inner_hi
        clear = top - zb
        bh = min(0.34, clear - 0.035)
        span = (xb - xa) * (fill - 0.12 * rnd())
        left = rnd() < 0.5
        r0, r1 = (xa, xa + span) if left else (xb - span, xb)
        # split the row into 2-3 runs with different heights and depths so the top line is not a ruler
        n_runs = 2 + int(rnd() * 2)
        cuts = sorted([r0 + (r1 - r0) * (k + 0.25 + 0.5 * rnd()) / n_runs for k in range(n_runs - 1)])
        edges = [r0] + cuts + [r1]
        for k in range(n_runs):
            a0, a1 = edges[k] + (0.004 if k else 0.0), edges[k + 1]
            hh = bh * (0.86 + 0.14 * rnd())
            dd = 0.17 + 0.06 * rnd()
            front = d - 0.03 - 0.015 * rnd()
            book_row(g, M, a0, a1, front - dd, front, zb, hh, seed=round(rnd() * 7.0, 3), material=spines)
        # Laptop: two loose books leaning into the gap and one ornament
        gap0, gap1 = (r1, xb) if left else (xa, r0)
        x = gap0 + 0.004 if left else gap1 - 0.004
        for j in range(2):
            thick = 0.028 + 0.012 * rnd()
            bh2 = bh * (0.8 + 0.12 * rnd())
            lean = (12.0 + 8.0 * rnd()) * (1 if left else -1)
            if abs(gap1 - gap0) < 0.12 + j * 0.05:
                break
            if left:
                _book(gl, M, x, d - 0.25, 0.2, zb, thick, bh2, lean, rnd() * 5.0, spines)
                x += thick + 0.06
            else:
                _book(gl, M, x - thick, d - 0.25, 0.2, zb, thick, bh2, lean, rnd() * 5.0, spines)
                x -= thick + 0.06
        if ornaments and abs(gap1 - gap0) > 0.26 and b % 2 == 0:
            ox = (gap0 + gap1) / 2 + (0.05 if left else -0.05)
            om = ornaments[b // 2 % len(ornaments)]
            if om == BRASS:
                gl.lathe([(0.0, 0.0), (0.045, 0.0), (0.03, 0.02), (0.012, 0.05), (0.035, 0.11), (0.02, 0.15), (0.0, 0.15)],
                         (ox, d * 0.55, zb), om, segments=8, M=M)
            else:
                gl.lathe([(0.0, 0.0), (0.04, 0.0), (0.06, 0.06), (0.05, 0.12), (0.03, 0.15), (0.034, 0.17), (0.0, 0.17)],
                         (ox, d * 0.55, zb), om, segments=8, M=M)
    return _finish(T, M, (-w / 2 - 0.015, 0.0, 0.0), (w / 2 + 0.015, d + 0.02, h), collide)


# ============================================================================ seating


def _cyl_y(g, M, x, y0, y1, z, r, material, segments=8):
    """Horizontal cylinder along local Y (rolled arms, bolsters)."""
    L = y1 - y0
    g.lathe([(0.0, 0.0), (r, 0.0), (r, L), (0.0, L)], (0, 0, 0), material, segments=segments,
            M=M @ _tr(x, y0, z) @ _rx(-math.pi / 2))


def _turned(g, M, x, y, z0, h, r, wood, segments=5):
    g.lathe([(0.0, 0.0), (r * 0.6, 0.0), (r * 0.7, h * 0.45), (r * 1.1, h * 0.75), (r * 0.9, h), (0.0, h)],
            (x, y, z0), wood, segments=segments, M=M)


def side_chair(name, at, facing="n", wood=WOOD, fabric=VELVET, seat_h=0.46, width=0.46, depth=0.47, back_h=0.96, arms=False,
               collide=True):
    """Upholstered side (or carver, `arms=True`) chair: turned front legs, raked back posts, seat rails,
    a domed velvet/leather seat, an upholstered back pad and a crest rail. Origin = floor centre."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    hw, hd = width / 2, depth / 2
    rake = math.radians(9)
    apron = seat_h - 0.045
    for sx in (-1, 1):
        x = sx * (hw - 0.03)
        _turned(g, M, x, hd - 0.03, 0.0, apron, 0.02, wood)
        # back leg (vertical below the seat) and the raked back post above it
        g.box((x - 0.017, -hd + 0.012, 0.0), (x + 0.017, -hd + 0.046, apron), wood, M)
        Mp = M @ _tr(0.0, -hd + 0.029, apron) @ _rx(-rake)
        g.box((x - 0.016, -0.016, 0.0), (x + 0.016, 0.016, back_h - apron), wood, Mp)
        gl.box((x - 0.01, -hd + 0.04, 0.14), (x + 0.01, hd - 0.04, 0.165), wood, M)               # side stretcher
        if arms:
            g.box((x - 0.022, -hd + 0.03, seat_h + 0.2), (x + 0.022, hd - 0.0, seat_h + 0.235), wood, M, bevel=0.008)
            K._post(g, M, x, hd - 0.035, apron, seat_h + 0.2, 0.013, wood)
    g.box((-hw, -hd + 0.03, apron - 0.07), (hw, hd, apron), wood, M)                              # seat rails
    g.box((-hw - 0.012, -hd + 0.035, apron), (hw + 0.012, hd + 0.014, seat_h + 0.035), fabric, M, bevel=0.028, segments=1)
    Mb = M @ _tr(0.0, -hd + 0.029, apron) @ _rx(-rake)
    zb0, zb1 = seat_h - apron + 0.13, back_h - apron - 0.09
    g.box((-hw + 0.04, 0.018, zb0), (hw - 0.04, 0.07, zb1), fabric, Mb, bevel=0.02, segments=1)   # back pad
    g.box((-hw - 0.01, -0.018, zb1 + 0.005), (hw + 0.01, 0.026, back_h - apron), wood, Mb, bevel=0.01, segments=1)   # crest
    gl.box((-hw + 0.03, -0.012, zb0 - 0.05), (hw - 0.03, 0.016, zb0 - 0.02), wood, Mb)          # lower back rail
    return _finish(T, M, (-hw - 0.02, -hd, 0.0), (hw + 0.02, hd + 0.015, back_h), collide)


def _upholstered(name, at, facing, width, depth, seat_h, back_h, wood, fabric, cushions, collide):
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    W, D = width, depth
    leg_h, rail_top = 0.14, seat_h - 0.13
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.lathe([(0.0, 0.0), (0.016, 0.0), (0.026, 0.05), (0.028, leg_h), (0.0, leg_h)],
                    (sx * (W / 2 - 0.055), sy * (D / 2 - 0.06), 0.0), wood, segments=6, M=M)
    g.box((-W / 2, -D / 2, leg_h), (W / 2, D / 2, rail_top), wood, M, bevel=0.012, segments=1)    # show-wood seat rail
    arm_w, arm_top = 0.12, seat_h + 0.19
    # seat cushions between the arms, front 15 mm proud of the rail
    inner = W - 2 * arm_w - 0.01
    cw = (inner - 0.012 * (cushions - 1)) / cushions
    for k in range(cushions):
        x0 = -inner / 2 + k * (cw + 0.012)
        g.box((x0, -D / 2 + 0.17, rail_top), (x0 + cw, D / 2 + 0.015, seat_h + 0.035), fabric, M, bevel=0.04, segments=2)
    # back: tilted cushion with a show-wood camel crest behind it
    Mb = M @ _tr(0.0, -D / 2 + 0.03, rail_top) @ _rx(-math.radians(10))
    bh = back_h - rail_top
    g.box((-W / 2 + 0.07, 0.02, 0.02), (W / 2 - 0.07, 0.17, bh - 0.07), fabric, Mb, bevel=0.05, segments=2)
    n = 8
    crest = [(-W / 2 + 0.05 + (W - 0.1) * i / n, bh - 0.09 + 0.07 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    band = crest + [(x, z - 0.05) for x, z in reversed(crest)]
    g.prism(band, (0, -0.012, 0), (1, 0, 0), (0, 0, 1), (0, 0.042, 0), wood, Mb)
    g.box((-W / 2 + 0.06, -0.002, 0.0), (W / 2 - 0.06, 0.018, bh - 0.1), fabric, Mb)          # back panel behind the cushion
    # arms: upholstered panels with a rolled top and a turned show-wood scroll on the front
    for sx in (-1, 1):
        xo = sx * (W / 2 + 0.01)
        xi = sx * (W / 2 - arm_w)
        g.box((min(xo, xi), -D / 2 + 0.06, rail_top), (max(xo, xi), D / 2 - 0.03, arm_top), fabric, M, bevel=0.02, segments=1)
        xc = sx * (W / 2 - arm_w / 2 + 0.005)
        _cyl_y(g, M, xc, -D / 2 + 0.06, D / 2 - 0.005, arm_top, 0.068, fabric, segments=8)
        gl.lathe([(0.0, 0.0), (0.05, 0.0), (0.056, 0.01), (0.046, 0.022), (0.0, 0.024)], (0, 0, 0), wood, segments=10,
                 M=M @ _tr(xc, D / 2 + 0.01, arm_top) @ _rx(-math.pi / 2))
    # button tufting on the back (Ultra)
    for i in range(cushions * 2 + 1):
        x = -W / 2 + 0.13 + (W - 0.26) * i / (cushions * 2)
        for zz in (0.32, 0.5):
            gu.lathe([(0.0, 0.0), (0.012, 0.0), (0.01, 0.008), (0.0, 0.011)], (0, 0, 0), fabric, segments=6,
                     M=Mb @ _tr(x, 0.17 + 0.004, zz) @ _rx(-math.pi / 2))
    return _finish(T, M, (-W / 2 - 0.02, -D / 2, 0.0), (W / 2 + 0.02, D / 2 + 0.02, back_h), collide)


def armchair(name, at, facing="n", width=0.84, depth=0.8, seat_h=0.44, back_h=1.0, wood=WOOD, fabric=VELVET, collide=True):
    """Victorian upholstered armchair: turned feet, show-wood rail, deep seat cushion, tilted back cushion
    under a camel crest, rolled arms with turned scrolls. Origin = floor centre, front faces `facing`."""
    return _upholstered(name, at, facing, width, depth, seat_h, back_h, wood, fabric, 1, collide)


def settee(name, at, facing="n", width=1.6, depth=0.8, seat_h=0.44, back_h=1.0, wood=WOOD, fabric=VELVET, collide=True):
    """Two- (or three-, width > 1.9 m) seat settee in the armchair's style."""
    return _upholstered(name, at, facing, width, depth, seat_h, back_h, wood, fabric, 3 if width > 1.9 else 2, collide)


# ============================================================================ bed


def bed(name, at, facing="n", width=1.5, length=2.05, post_h=2.1, wood=WOOD, linen=LINEN, cover=VELVET,
        quilt=("linen", "b9a58c"), canopy=True, collide=True):
    """Bed (four-poster when `post_h` > 1.6). `at` = floor centre; the FOOT faces `facing`. Turned posts,
    panelled head- and footboards, rails, a bevelled mattress, a coverlet draped over the rails with a
    turned-down sheet, two soft tilted pillows and a folded quilt at the foot."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    W, L = width, length
    four = post_h > 1.6
    hy, fy = -L / 2 + 0.05, L / 2 - 0.05
    hpost, fpost = (post_h, post_h) if four else (1.4, 0.95)
    for sy, ph in ((-1, hpost), (1, fpost)):
        prof = [(0.0, 0.0), (0.05, 0.0), (0.05, 0.36), (0.062, 0.41), (0.032, 0.5), (0.046, ph * 0.5),
                (0.027, ph * 0.58), (0.042, ph - 0.05), (0.0, ph)]
        for sx in (-1, 1):
            g.lathe(prof, (sx * (W / 2 - 0.05), sy * (L / 2 - 0.05), 0.0), wood, segments=6, M=M)
    # head- and footboards with laptop panels on their bed-facing sides
    for y, ztop, pz in ((hy, 1.3, (0.5, 1.18)), (fy, 0.8, (0.45, 0.7))):
        g.box((-W / 2 + 0.08, y - 0.024, 0.32), (W / 2 - 0.08, y + 0.024, ztop), wood, M, bevel=0.006)
        g.box((-W / 2 + 0.06, y - 0.036, ztop), (W / 2 - 0.06, y + 0.036, ztop + 0.06), wood, M, bevel=0.012, segments=2)
        side = 1                        # headboard panels face the bed, footboard panels face the room
        for k in range(3):
            a0 = -W / 2 + 0.13 + k * (W - 0.26) / 3
            a1 = a0 + (W - 0.26) / 3 - 0.04
            Mp = M @ _tr(0.0, y + side * 0.024, 0.0) @ (Matrix.Identity(4) if side > 0 else _rz(math.pi))
            if side > 0:
                gl.raised_panel(a0, a1, pz[0], pz[1], wood, M=Mp, t_edge=0.01, t_field=0.016, slope=0.03)
            else:
                gl.raised_panel(-a1, -a0, pz[0], pz[1], wood, M=Mp, t_edge=0.01, t_field=0.016, slope=0.03)
    for sx in (-1, 1):
        g.box((sx * (W / 2 - 0.06) - 0.025, hy + 0.03, 0.26), (sx * (W / 2 - 0.06) + 0.025, fy - 0.03, 0.42), wood, M, bevel=0.006)
    # mattress (sheet) and the coverlet block draped over the foot two thirds
    g.box((-W / 2 + 0.075, hy + 0.04, 0.4), (W / 2 - 0.075, fy - 0.065, 0.62), linen, M, bevel=0.045, segments=2)
    y0 = hy + 0.62
    g.box((-W / 2 + 0.018, y0, 0.3), (W / 2 - 0.018, fy - 0.045, 0.665), cover, M, bevel=0.03, segments=1)
    g.box((-W / 2 + 0.004, y0 - 0.055, 0.31), (W / 2 - 0.004, y0 + 0.05, 0.678), linen, M, bevel=0.024, segments=1)   # turn-down
    g.box((-W / 2 + 0.09, fy - 0.43, 0.665), (W / 2 - 0.09, fy - 0.1, 0.735), quilt, M, bevel=0.028, segments=2)       # folded quilt
    gl.box((-W / 2 + 0.1, fy - 0.43 + 0.1, 0.735), (W / 2 - 0.1, fy - 0.43 + 0.115, 0.749), quilt, M, bevel=0.005)       # fold line
    # pillows: soft boxes resting against the headboard, tilted back and turned a touch
    pw = min(0.66, (W - 0.2) / 2)
    for k, sx in enumerate((-1, 1)):
        Mp = M @ _tr(sx * (pw / 2 + 0.012), hy + 0.06, 0.6) @ _rz(math.radians(2.5 * sx)) @ _rx(math.radians(-24))
        g.box((-pw / 2, 0.0, 0.0), (pw / 2, 0.15, 0.4), linen, Mp, bevel=0.06, segments=2)
    if four and canopy:
        zt = post_h - 0.12
        for sy in (-1, 1):
            g.box((-W / 2 + 0.05, sy * (L / 2 - 0.05) - 0.024, zt), (W / 2 - 0.05, sy * (L / 2 - 0.05) + 0.024, zt + 0.07), wood, M)
        for sx in (-1, 1):
            g.box((sx * (W / 2 - 0.05) - 0.024, -L / 2 + 0.074, zt), (sx * (W / 2 - 0.05) + 0.024, L / 2 - 0.074, zt + 0.07), wood, M)
        # valance on Laptop: short velvet drops outside the rails
        for sx in (-1, 1):
            gl.box((sx * (W / 2 - 0.05) + sx * 0.036 - 0.006, -L / 2 + 0.09, zt - 0.22), (sx * (W / 2 - 0.05) + sx * 0.036 + 0.006,
                   L / 2 - 0.09, zt + 0.08), cover, M)
        gl.box((-W / 2 + 0.09, L / 2 - 0.05 + 0.03, zt - 0.22), (W / 2 - 0.09, L / 2 - 0.05 + 0.042, zt + 0.08), cover, M)
    return _finish(T, M, (-W / 2, -L / 2, 0.0), (W / 2, L / 2, max(hpost, fpost)), collide)


# ============================================================================ kitchen


def _door_front(g, gl, M, a0, a1, z0, z1, y, mat, knob=BRASS, knob_side=None, panel=True):
    """A proud cabinet door/drawer front (18 mm) on the plane y with a Laptop fielded panel and knob."""
    g.box((a0, y, z0), (a1, y + 0.018, z1), mat, M)
    if panel and (a1 - a0) > 0.16 and (z1 - z0) > 0.14:
        gl.raised_panel(a0 + 0.05, a1 - 0.05, z0 + 0.05, z1 - 0.05, mat, M=M @ _tr(0.0, y + 0.018, 0.0), t_edge=0.01,
                        t_field=0.016, slope=0.03)
    if knob:
        kx = (a0 + a1) / 2 if knob_side is None else (a1 - 0.05 if knob_side > 0 else a0 + 0.05)
        kz = (z0 + z1) / 2 if knob_side is None else z1 - 0.08
        gl.lathe([(0.0, 0.0), (0.012, 0.0), (0.007, 0.012), (0.016, 0.026), (0.0, 0.032)], (0, 0, 0), knob, segments=6,
                 M=M @ _tr(kx, y + 0.018, kz) @ _rx(-math.pi / 2))


def _basin(g, M, x0, x1, y0, y1, z_bot, z_top, wall=0.03, material=PORCELAIN):
    """A hollow porcelain basin (floor + four walls) open at the top."""
    g.box((x0, y0, z_bot), (x1, y1, z_bot + wall), material, M)
    g.box((x0, y0, z_bot + wall), (x0 + wall, y1, z_top), material, M)
    g.box((x1 - wall, y0, z_bot + wall), (x1, y1, z_top), material, M)
    g.box((x0 + wall, y0, z_bot + wall), (x1 - wall, y0 + wall, z_top), material, M)
    g.box((x0 + wall, y1 - wall, z_bot + wall), (x1 - wall, y1, z_top), material, M)


def faucet(g, M, x, y, z, reach=0.17, metal=BRASS, taps=True, tap_spread=0.11):
    """Deck faucet: pillar, swan spout reaching +Y and a downturned nozzle, plus two cross-handle taps."""
    g.lathe([(0.0, 0.0), (0.024, 0.0), (0.016, 0.012), (0.012, 0.08), (0.0, 0.08)], (x, y, z), metal, segments=8, M=M)
    g.lathe([(0.0, 0.0), (0.011, 0.0), (0.011, reach), (0.0, reach)], (0, 0, 0), metal, segments=6,
            M=M @ _tr(x, y, z + 0.075) @ _rx(-math.pi / 2))
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.009, 0.035), (0.0, 0.035)], (0, 0, 0), metal, segments=6,
            M=M @ _tr(x, y + reach, z + 0.085) @ _rx(math.pi))
    if taps:
        for sx in (-1, 1):
            tx = x + sx * tap_spread
            g.lathe([(0.0, 0.0), (0.02, 0.0), (0.013, 0.01), (0.011, 0.05), (0.0, 0.05)], (tx, y, z), metal, segments=6, M=M)
            g.box((tx - 0.032, y - 0.006, z + 0.05), (tx + 0.032, y + 0.006, z + 0.062), metal, M, bevel=0.003)
            g.box((tx - 0.006, y - 0.032, z + 0.05), (tx + 0.006, y + 0.032, z + 0.062), metal, M, bevel=0.003)


def base_cabinets(name, at, facing="n", length=2.0, depth=0.6, height=0.9, body=("paintedTimber", "c8c6b0"), top=WOOD,
                  sink_at=None, sink_size=(0.62, 0.44), basin=PORCELAIN, faucet_metal=BRASS, drain=CAST, collide=True):
    """Fitted base cabinets: closed carcass and ends, a 75 mm recessed toe kick, proud doors and drawer
    fronts (fielded panels and knobs on Laptop), a bevelled worktop and an optional porcelain apron sink
    (`sink_at` = offset of its centre along the run) with a recessed basin, a drain and a deck faucet
    with two taps. Origin = floor centre at the wall; front faces `facing`."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    L, d, h = length, depth, height
    kick, kick_d = 0.1, 0.075
    face = d - 0.02                       # carcass front; doors stand proud of it
    segs = [(-L / 2, L / 2, False)]
    if sink_at is not None:
        sw, sd = sink_size
        s0, s1 = sink_at - sw / 2, sink_at + sw / 2
        segs = [(-L / 2, s0, False), (s0, s1, True), (s1, L / 2, False)]
    g.box((-L / 2, 0.0, 0.0), (L / 2, face - kick_d, kick), body, M)                               # toe kick
    for a0, a1, is_sink in segs:
        if a1 - a0 < 0.02:
            continue
        ztop = h - 0.29 if is_sink else h - 0.04
        g.box((a0, 0.0, kick), (a1, face, ztop), body, M)
        if not is_sink:
            g.box((a0 - (0.02 if a0 <= -L / 2 + 1e-6 else 0.0), 0.0, h - 0.04),
                  (a1 + (0.02 if a1 >= L / 2 - 1e-6 else 0.0), d + 0.02, h), top, M, bevel=0.008, segments=1, edges={"+z", "+y"})
        # doors (pairs where wide) and a drawer row
        n = max(1, int(round((a1 - a0) / 0.45)))
        bw = (a1 - a0) / n
        zd1 = (h - 0.31) if is_sink else (h - 0.2)
        for i in range(n):
            b0, b1 = a0 + i * bw + 0.004, a0 + (i + 1) * bw - 0.004
            _door_front(g, gl, M, b0, b1, kick + 0.03, zd1, face, body, knob_side=(1 if i % 2 == 0 else -1) if n > 1 else 1)
            if not is_sink:
                _door_front(g, gl, M, b0, b1, h - 0.18, h - 0.06, face, body, panel=False)
    if sink_at is not None:
        sw, sd = sink_size
        x0, x1 = sink_at - sw / 2, sink_at + sw / 2
        by0 = d + 0.02 - sd - 0.01                    # basin back wall
        g.box((x0 - 0.0, 0.0, h - 0.04), (x1, by0, h), top, M, bevel=0.006, segments=1, edges={"+z"})   # worktop strip behind
        _basin(g, M, x0 + 0.006, x1 - 0.006, by0, d + 0.035, h - 0.27, h + 0.015, material=basin)
        g.lathe([(0.0, 0.0), (0.038, 0.0), (0.04, 0.008), (0.022, 0.012), (0.0, 0.012)], ((x0 + x1) / 2, (by0 + d) / 2 + 0.02, h - 0.242),
                drain, segments=10, M=M)
        faucet(g, M, (x0 + x1) / 2, by0 - 0.05, h, reach=0.16, metal=faucet_metal)
    return _finish(T, M, (-L / 2 - 0.02, 0.0, 0.0), (L / 2 + 0.02, d + 0.04, h), collide)


def kitchen_stove(name, at, facing="n", width=1.1, depth=0.66, flue_top=3.4, iron=CAST, trim=BRASS, burners=4, collide=True):
    """Period cast-iron range: cabriole feet, closed body (sides and back), firebox door with ash drawer,
    oven door with a brass handle and dial, cooktop with raised burner lids, high back with a warming
    shelf and a stove pipe to `flue_top` (relative height). Origin = floor centre at the wall."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d = width, depth
    for sx in (-1, 1):
        for y in (0.1, d - 0.08):
            g.lathe([(0.0, 0.0), (0.035, 0.0), (0.022, 0.06), (0.042, 0.14), (0.0, 0.14)],
                    (sx * (w / 2 - 0.07), y, 0.0), iron, segments=6, M=M)
    g.box((-w / 2, 0.06, 0.14), (w / 2, d - 0.03, 0.78), iron, M, bevel=0.012, segments=1)              # body
    g.box((-w / 2 - 0.03, 0.03, 0.78), (w / 2 + 0.03, d + 0.015, 0.815), iron, M, bevel=0.01, segments=1)  # cooktop
    fy = d - 0.03
    xf = -w / 2 + 0.38                                    # firebox | oven split
    # firebox door, ash drawer, oven door (proud by 22 mm)
    g.box((-w / 2 + 0.05, fy, 0.42), (xf - 0.03, fy + 0.022, 0.72), iron, M, bevel=0.01)
    g.box((-w / 2 + 0.05, fy, 0.2), (xf - 0.03, fy + 0.022, 0.37), iron, M, bevel=0.01)
    g.box((xf + 0.02, fy, 0.22), (w / 2 - 0.05, fy + 0.022, 0.7), iron, M, bevel=0.012, segments=2)
    # oven handle (brass rod on two standoffs) and firebox latch: Mobile, they make it read as an oven
    lh = (w / 2 - 0.1) - (xf + 0.085)
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, lh), (0.0, lh)], (0, 0, 0), trim, segments=6,
            M=M @ _tr(xf + 0.085, fy + 0.06, 0.63) @ _ry(math.pi / 2))
    for xx in (xf + 0.1, w / 2 - 0.12):
        g.box((xx - 0.01, fy + 0.022, 0.62), (xx + 0.01, fy + 0.06, 0.64), trim, M)
    g.box(((-w / 2 + xf) / 2 - 0.05, fy + 0.022, 0.6), ((-w / 2 + xf) / 2 + 0.05, fy + 0.04, 0.62), trim, M, bevel=0.004)
    gl.lathe([(0.0, 0.0), (0.04, 0.0), (0.042, 0.008), (0.03, 0.014), (0.0, 0.016)], (0, 0, 0), trim, segments=10,
             M=M @ _tr((xf + w / 2) / 2, fy + 0.022, 0.53) @ _rx(-math.pi / 2))                     # oven dial
    for k in range(4):                                                                              # firebox vents
        gl.box((-w / 2 + 0.09 + k * 0.05, fy + 0.022, 0.48), (-w / 2 + 0.115 + k * 0.05, fy + 0.034, 0.56), iron, M)
    gl.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, w + 0.02), (0.0, w + 0.02)], (0, 0, 0), trim, segments=6,
             M=M @ _tr(-w / 2 - 0.01, d + 0.05, 0.75) @ _ry(math.pi / 2))                          # towel rail
    for xx in (-w / 2 + 0.02, w / 2 - 0.02):
        gl.box((xx - 0.008, d + 0.01, 0.745), (xx + 0.008, d + 0.05, 0.755), trim, M)
    # burner lids with lifter bosses
    cols = 2 if burners <= 4 else 3
    rows = 2
    for i in range(cols):
        for j in range(rows):
            x = -w / 2 + 0.2 + i * (w - 0.4) / max(1, cols - 1)
            y = 0.22 + j * (d - 0.36)
            g.lathe([(0.0, 0.0), (0.106, 0.0), (0.1, 0.013), (0.034, 0.013), (0.0, 0.024)],
                    (x, y, 0.815), iron, segments=10, M=M)
    # back with warming shelf, shelf brackets and the stove pipe
    g.box((-w / 2, 0.0, 0.815), (w / 2, 0.06, 1.35), iron, M, bevel=0.008)
    g.box((-w / 2 - 0.03, 0.0, 1.35), (w / 2 + 0.03, 0.3, 1.39), iron, M, bevel=0.008, segments=2)
    for sx in (-1, 1):
        g.prism([(0.06, 1.35), (0.26, 1.35), (0.06, 1.12)], (sx * (w / 2 - 0.03) - 0.008, 0, 0), (0, 1, 0), (0, 0, 1), (0.016, 0, 0), iron, M)
    px = w / 2 - 0.24
    g.lathe([(0.0, 0.0), (0.075, 0.0), (0.075, flue_top - 1.39), (0.0, flue_top - 1.39)], (px, 0.14, 1.39), iron, segments=10, M=M)
    gl.lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.05), (0.0, 0.05)], (px, 0.14, 1.39 + 0.55), iron, segments=10, M=M)
    gl.lathe([(0.0, 0.0), (0.13, 0.0), (0.13, 0.02), (0.0, 0.02)], (px, 0.14, flue_top - 0.02), iron, segments=10, M=M)
    return _finish(T, M, (-w / 2 - 0.03, 0.0, 0.0), (w / 2 + 0.03, d + 0.06, 1.39), collide)


# ============================================================================ shelf dressing

_ITEM_W = {"plates": 0.25, "plate_up": 0.22, "bowls": 0.17, "cups": 0.2, "jars": 0.14, "tins": 0.11, "bottles": 0.09,
           "crate": 0.36, "sack": 0.34, "pans": 0.24}


def _item(g, M, kind, x, y, z, clear, rnd, mats):
    """One dressing item standing on (x = left edge, y = centre depth, z). Returns its width."""
    w = _ITEM_W[kind]
    cx = x + w / 2
    if kind == "plates":
        hh = min(clear - 0.02, 0.03 + 0.012 * int(3 + rnd() * 6))
        g.lathe([(0.0, 0.0), (0.075, 0.0), (0.11, 0.012), (0.118, hh), (0.0, hh)], (cx, y, z), mats["china"], segments=8, M=M)
    elif kind == "plate_up":
        # display plate standing on edge against the back, leaning back 14 degrees
        Mp = M @ _tr(cx, y - 0.02, z + 0.105) @ _rx(-math.radians(90 - 14))
        g.lathe([(0.0, -0.008), (0.06, -0.008), (0.105, 0.004), (0.0, 0.004)], (0, 0, 0), mats["china"], segments=8, M=Mp)
    elif kind == "bowls":
        g.lathe([(0.0, 0.0), (0.04, 0.0), (0.07, 0.04), (0.08, 0.075), (0.072, 0.075), (0.05, 0.04), (0.0, 0.03)],
                (cx, y, z), mats["china"], segments=8, M=M)
        g.lathe([(0.0, 0.0), (0.034, 0.0), (0.06, 0.034), (0.068, 0.064), (0.061, 0.064), (0.042, 0.034), (0.0, 0.026)],
                (cx, y, z + 0.035), mats["china"], segments=8, M=M)
    elif kind == "cups":
        for k in (-1, 1):
            g.lathe([(0.0, 0.0), (0.028, 0.0), (0.04, 0.06), (0.0, 0.06)], (cx + k * 0.05, y, z), mats["china"], segments=6, M=M)
    elif kind == "jars":
        hh = min(clear - 0.03, 0.14 + 0.08 * rnd())
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.06, hh * 0.3), (0.05, hh * 0.9), (0.045, hh), (0.0, hh + 0.02)],
                (cx, y, z), mats["jar"], segments=6, M=M)
    elif kind == "tins":
        hh = min(clear - 0.02, 0.1 + 0.07 * rnd())
        g.lathe([(0.0, 0.0), (0.045, 0.0), (0.045, hh), (0.0, hh)], (cx, y, z), mats["tin"], segments=6, M=M)
    elif kind == "bottles":
        hh = min(clear - 0.02, 0.24 + 0.06 * rnd())
        g.lathe([(0.0, 0.0), (0.035, 0.0), (0.036, hh * 0.62), (0.014, hh * 0.8), (0.012, hh), (0.0, hh)], (cx, y, z),
                mats["bottle"], segments=6, M=M)
    elif kind == "pans":
        g.lathe([(0.0, 0.0), (0.1, 0.0), (0.11, 0.07), (0.0, 0.07)], (cx, y, z), mats["tin"], segments=10, M=M)
    elif kind == "crate":
        hh = min(clear - 0.03, 0.26)
        g.box((x + 0.01, y - 0.15, z), (x + w - 0.01, y + 0.15, z + hh), mats["crate"], M, bevel=0.008)
    elif kind == "sack":
        hh = min(clear - 0.03, 0.3)
        g.box((x + 0.01, y - 0.13, z), (x + w - 0.01, y + 0.12, z + hh), mats["sack"], M, bevel=0.06, segments=2)
    return w


def dress_shelf(T, M, x0, x1, y, z, clear, kinds=("plates", "bowls", "jars"), seed="shelf", mobile_every=3, materials=None,
                gap=0.03):
    """Fill one shelf line (local frame M, from x0 to x1, items centred at depth y, standing on z, with
    `clear` headroom) with deterministic crockery/stores. Every `mobile_every`-th item goes on Mobile,
    the rest on Laptop (a reduced but never empty Mobile shelf)."""
    mats = {"china": PORCELAIN, "jar": PORCELAIN, "tin": BRASS, "bottle": GLASS, "crate": WOOD, "sack": LINEN}
    mats.update(materials or {})
    rnd = K._lcg(K._seed(seed))
    x = x0 + 0.02 + 0.03 * rnd()
    k = 0
    while True:
        kind = kinds[int(rnd() * len(kinds)) % len(kinds)]
        if x + _ITEM_W[kind] > x1 - 0.01:
            break
        tgt = T["mobile"] if (k % mobile_every == 0) else T["laptop"]
        if kind == "bottles" and mats["bottle"] == GLASS:
            tgt = T["laptop"]                     # glass is Laptop-only, like window panes
        x += _item(tgt, M, kind, x, y, z, clear, rnd, mats) + gap * (0.6 + 0.8 * rnd())
        k += 1


def open_shelves(name, at, facing="n", width=1.2, height=2.0, depth=0.4, shelves=4, wood=WOOD,
                 kinds=("jars", "tins", "plates", "bowls", "bottles", "crate", "sack"), materials=None, bottom="sack", collide=True):
    """Pantry / utility shelving: uprights, plank shelves with a front lip, and every shelf stocked by
    dress_shelf (sacks or crates on the floor under the bottom shelf when `bottom`). Origin = floor
    centre at the wall."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g = T["mobile"]
    w, h, d = width, height, depth
    for sx in (-1, 1):
        g.box((sx * w / 2 - (0.04 if sx > 0 else 0.0), 0.0, 0.0), (sx * w / 2 + (0.0 if sx > 0 else 0.04), d, h), wood, M, bevel=0.004)
    z_first = 0.3 if bottom else 0.08
    zs = [z_first + (h - 0.06 - z_first) * k / shelves for k in range(shelves + 1)]
    for k, z in enumerate(zs):
        g.box((-w / 2 + 0.04, 0.0, z - 0.022), (w / 2 - 0.04, d, z), wood, M, bevel=0.003, edges={"+y"})
        if k < shelves:
            clear = zs[k + 1] - z - 0.03
            dress_shelf(T, M, -w / 2 + 0.04, w / 2 - 0.04, d * 0.5, z, clear, kinds, seed=f"{name}_{k}", materials=materials)
    if bottom:
        dress_shelf(T, M, -w / 2 + 0.04, w / 2 - 0.04, d * 0.5, 0.0, z_first - 0.04, (bottom,), seed=f"{name}_floor",
                    materials=materials, mobile_every=1, gap=0.02)
    return _finish(T, M, (-w / 2, 0.0, 0.0), (w / 2, d, h), collide)


# ============================================================================ case furniture


def _carcass(g, gl, M, w, d, z0, z1, wood, doors, drawers, top_overhang=0.02, top=None):
    """Closed carcass on a plinth: ends, back, top with overhang, proud doors and drawer fronts."""
    pl = 0.08
    g.box((-w / 2 + 0.02, 0.0, z0), (w / 2 - 0.02, d - 0.03, z0 + pl), wood, M)                      # recessed plinth
    g.box((-w / 2, 0.0, z0 + pl), (w / 2, d - 0.018, z1 - 0.03), wood, M, bevel=0.004)
    g.box((-w / 2 - top_overhang, 0.0, z1 - 0.03), (w / 2 + top_overhang, d + top_overhang, z1), top or wood, M, bevel=0.01,
          segments=2, edges={"+z", "+y", "+x", "-x"})
    face = d - 0.018
    zr = z1 - 0.03 - (0.16 if drawers else 0.0)
    if drawers:
        for i in range(drawers):
            a0 = -w / 2 + 0.03 + i * (w - 0.06) / drawers
            a1 = a0 + (w - 0.06) / drawers
            _door_front(g, gl, M, a0 + 0.004, a1 - 0.004, zr + 0.02, z1 - 0.05, face, wood, panel=False)
    if doors:
        bw = (w - 0.06) / doors
        for i in range(doors):
            a0 = -w / 2 + 0.03 + i * bw
            _door_front(g, gl, M, a0 + 0.004, a0 + bw - 0.004, z0 + pl + 0.03, zr - 0.01, face, wood,
                        knob_side=(1 if i % 2 == 0 else -1) if doors > 1 else 1)


def china_cabinet(name, at, facing="n", width=1.15, depth=0.46, height=2.15, wood=WOOD, china=PORCELAIN, glass=GLASS,
                  collide=True):
    """China cabinet: a closed base cupboard with doors, and an upper case with two glazed doors (glass on
    Laptop), shelves of upright plates, bowls and cups, a moulded cornice. Origin = floor centre at the wall."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, H = width, depth, height
    zb = 0.86
    _carcass(g, gl, M, w, d, 0.0, zb, wood, doors=2, drawers=1)
    du = d - 0.1
    x0, x1 = -w / 2 + 0.03, w / 2 - 0.03
    zt = H - 0.08
    for sx in (-1, 1):
        g.box((sx * x1 - (0.03 if sx > 0 else 0), 0.0, zb), (sx * x1 + (0 if sx > 0 else 0.03), du, zt), wood, M)
    g.box((x0 + 0.03, 0.0, zb), (x1 - 0.03, 0.012, zt), wood, M)                                        # back
    g.box((x0 + 0.03, 0.012, zb), (x1 - 0.03, du - 0.03, zb + 0.02), wood, M)                            # floor
    g.box((x0 - 0.01, 0.0, zt), (x1 + 0.01, du + 0.02, zt + 0.03), wood, M)
    cornice = [(0.0, 0.0), (0.01, 0.0), (0.01, 0.01), (0.03, 0.025), (0.05, 0.045), (0.05, 0.06), (0.0, 0.06)]
    g.sweep(cornice, [(x0 - 0.01, 0.0), (x0 - 0.01, du + 0.02), (x1 + 0.01, du + 0.02), (x1 + 0.01, 0.0)], zt + 0.03, wood, M=M)
    n_sh = 3
    zs = [zb + 0.02 + (zt - zb - 0.02) * k / (n_sh + 1) for k in range(n_sh + 1)]
    for k, z in enumerate(zs):
        if k:
            g.box((x0 + 0.03, 0.012, z - 0.016), (x1 - 0.03, du - 0.035, z), wood, M)
        clear = (zs[k + 1] if k < n_sh else zt) - z - 0.02
        kinds = ("plate_up",) if k % 2 == 1 else ("plate_up", "bowls", "cups")
        dress_shelf(T, M, x0 + 0.03, x1 - 0.03, du * 0.5, z, clear, kinds, seed=f"{name}_{k}", mobile_every=2,
                    materials={"china": china}, gap=0.012)
    # glazed doors: stiles, rails and two glazing bars per door; panes on Laptop
    fy0, fy1 = du - 0.03, du
    half = (x1 - x0 - 0.06) / 2
    for i in range(2):
        a0 = x0 + 0.03 + i * half + 0.003
        a1 = a0 + half - 0.006
        z0d, z1d = zb + 0.02, zt - 0.005
        for (b0, c0, b1, c1) in ((a0, z0d, a0 + 0.045, z1d), (a1 - 0.045, z0d, a1, z1d), (a0 + 0.045, z0d, a1 - 0.045, z0d + 0.06),
                                 (a0 + 0.045, z1d - 0.06, a1 - 0.045, z1d)):
            g.box((b0, fy0, c0), (b1, fy1, c1), wood, M)
        for k in (1, 2):
            zz = z0d + 0.06 + (z1d - z0d - 0.12) * k / 3
            g.box((a0 + 0.045, fy0 + 0.006, zz - 0.01), (a1 - 0.045, fy1 - 0.006, zz + 0.01), wood, M)
        gl.box((a0 + 0.045, fy0 + 0.012, z0d + 0.06), (a1 - 0.045, fy0 + 0.018, z1d - 0.06), glass, M)
        gl.lathe([(0.0, 0.0), (0.009, 0.0), (0.006, 0.012), (0.011, 0.02), (0.0, 0.024)], (0, 0, 0), BRASS, segments=6,
                 M=M @ _tr(a1 - 0.025 if i == 0 else a0 + 0.025, fy1, (z0d + z1d) / 2) @ _rx(-math.pi / 2))
    return _finish(T, M, (-w / 2 - 0.02, 0.0, 0.0), (w / 2 + 0.02, d + 0.02, H), collide)


def sideboard(name, at, facing="n", width=1.8, depth=0.55, height=0.92, wood=WOOD, doors=3, drawers=3, dressing=True,
              picture="paintingLandscape", collide=True):
    """Sideboard closed on all sides (ends, back, top) with drawers over doors, a shaped back gallery
    and, when `dressing`, a pair of brass candlesticks, a porcelain bowl and a small framed picture
    leaning on the gallery (Laptop). Origin = floor centre at the wall."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = width, depth, height
    _carcass(g, gl, M, w, d, 0.0, h, wood, doors=doors, drawers=drawers, top_overhang=0.025)
    n = 12
    prof = [(-w / 2 + 0.03 + (w - 0.06) * i / n, h + 0.1 + 0.08 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    g.prism([(-w / 2 + 0.03, h)] + prof + [(w / 2 - 0.03, h)], (0, 0.0, 0), (1, 0, 0), (0, 0, 1), (0, 0.022, 0), wood, M)
    if dressing:
        for sx in (-1, 1):
            g.lathe([(0.0, 0.0), (0.055, 0.0), (0.05, 0.015), (0.016, 0.04), (0.012, 0.2), (0.03, 0.23), (0.016, 0.25), (0.0, 0.25)],
                    (sx * (w / 2 - 0.2), d * 0.45, h), BRASS, segments=8, M=M)
            g.lathe([(0.0, 0.0), (0.011, 0.0), (0.011, 0.14), (0.0, 0.15)], (sx * (w / 2 - 0.2), d * 0.45, h + 0.25), PORCELAIN,
                    segments=6, M=M)
        gl.lathe([(0.0, 0.0), (0.06, 0.0), (0.12, 0.05), (0.15, 0.1), (0.14, 0.1), (0.1, 0.055), (0.0, 0.045)], (0.32, d * 0.55, h),
                 PORCELAIN, segments=12, M=M)
        if picture:
            Mp = M @ _tr(-0.15, 0.09, h) @ _rx(math.radians(10))
            _framed(gl, Mp, 0.0, 0.16, 0.42, 0.32, picture, frame_mat=BRASS, moulding=0.04)
    return _finish(T, M, (-w / 2 - 0.025, 0.0, 0.0), (w / 2 + 0.025, d + 0.025, h), collide)


# ============================================================================ pictures


def _framed(g, M, cx, cz, w, h, subject, frame_mat=BRASS, moulding=0.07, depth=0.045):
    """Moulded frame (mitred sweep) and a canvas with 0..1 UVs, on the local plane y = 0 (wall), front +Y."""
    m = min(moulding, 0.3 * min(w, h))
    x0, x1, z0, z1 = cx - w / 2, cx + w / 2, cz - h / 2, cz + h / 2
    prof = [(0.0, 0.0), (m, 0.0), (m, depth * 0.4), (m - 0.012, depth * 0.62), (m * 0.55, depth), (m * 0.22, depth * 0.88), (0.0, depth * 0.66)]
    path = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    g.sweep(prof, path, 0.0, frame_mat, closed=True, M=M @ _WALLPLANE)
    cx0, cx1, cz0, cz1 = x0 + m - 0.01, x1 - m + 0.01, z0 + m - 0.01, z1 - m + 0.01

    def f(co, n):
        return ((cx1 - co.x) / (cx1 - cx0), _V((co.z - cz0) / (cz1 - cz0)))   # U to the viewer's right
    g.box((cx0, 0.01, cz0), (cx1, depth * 0.4 - 0.001, cz1), subject, M, uv=f)


def painting(name, at, facing="n", width=0.8, height=0.6, subject="paintingLandscape", frame_mat=BRASS, moulding=0.07,
             tier_level=None):
    """Framed painting on a wall: `at` = centre of the picture on the wall face. `subject` is one of
    paintingLandscape / paintingPortrait / paintingSeascape (canvas UVs 0..1, no tiling)."""
    x, y, z = at
    M = K.frame((x, y, 0.0), facing)
    T = K.Tiered(name)
    _framed(T["mobile"], M, 0.0, z, width, height, subject, frame_mat, moulding)
    objs = T.finish(collide=False)
    if tier_level:
        for o in objs:
            K.tier(o, tier_level)
    return objs


# ============================================================================ desks


def rolltop_desk(name, at, facing="n", width=1.4, depth=0.8, wood=WOOD, locked=True, escutcheon=BRASS, keyhole=CAST, collide=True,
                 lock_rail=False, shutter_node=None, gallery_node=None, blotter=("linen", "d8d0b8")):
    """Roll-top desk: twin four-drawer pedestals, knee hole, writing bed, S-curved side cheeks, back and top,
    a slatted quarter-round tambour and a bottom rail with a recessed keyhole in a brass escutcheon and two
    lifts. `locked=False` rolls the tambour up and shows the pigeonhole gallery. Origin = floor centre of
    the BACK edge (against the wall); front faces `facing`."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    w, d = width, depth
    ped, bed_z = 0.42, 0.73
    for sx in (-1, 1):
        x0, x1 = sorted((sx * w / 2, sx * (w / 2 - ped)))
        g.box((x0, 0.0, 0.0), (x1, d - 0.02, bed_z), wood, M, bevel=0.006)
        for k in range(4):
            z0 = 0.07 + k * 0.163
            _door_front(g, gl, M, x0 + 0.025, x1 - 0.025, z0, z0 + 0.145, d - 0.02, wood, panel=False)
    g.box((-w / 2 + ped, 0.0, 0.1), (w / 2 - ped, 0.025, bed_z), wood, M)                             # modesty panel
    _door_front(g, gl, M, -w / 2 + ped + 0.01, w / 2 - ped - 0.01, bed_z - 0.1, bed_z - 0.01, d - 0.02, wood, panel=False)
    g.box((-w / 2 - 0.012, 0.0, bed_z), (w / 2 + 0.012, d + 0.015, bed_z + 0.035), wood, M, bevel=0.01, segments=2, edges={"+z", "+y"})
    zb = bed_z + 0.035
    H = 0.5
    R, yc = 0.36, 0.2                      # tambour radius and the arc's start depth
    prof = [(0.0, 0.0), (0.0, H), (yc, H), (yc + 0.12, H - 0.04), (yc + 0.25, H - 0.16), (yc + 0.33, H - 0.3), (yc + R, 0.0)]
    for sx in (-1, 1):
        g.prism(prof, (sx * w / 2 - (0.032 if sx > 0 else 0.0), 0.0, zb), (0, 1, 0), (0, 0, 1), (0.032, 0, 0), wood, M)
    g.box((-w / 2 + 0.032, 0.0, zb), (w / 2 - 0.032, 0.02, zb + H), wood, M)                          # back
    g.box((-w / 2 - 0.006, 0.0, zb + H), (w / 2 + 0.006, yc + 0.03, zb + H + 0.035), wood, M, bevel=0.008, segments=2)
    xi0, xi1 = -w / 2 + 0.032, w / 2 - 0.032
    rz_rail = 0.074
    if locked or shutter_node:
        shutter = K.Geo() if shutter_node else g
        joints = shutter if shutter_node else gl
        # elliptical quarter tambour from the top board down to the bottom rail just above the writing bed
        steps = 8
        Rz = H - rz_rail + 0.004
        zc = zb + H - Rz

        def pt(a):
            return yc + R * math.sin(a), zc + Rz * math.cos(a)
        arc_o = [pt(i * (math.pi / 2) / steps) for i in range(steps + 1)]
        arc_i = [(y - 0.018, z) for y, z in reversed(arc_o)]
        shutter.prism([(y, z) for y, z in arc_o + arc_i], (xi0, 0, 0), (0, 1, 0), (0, 0, 1), (xi1 - xi0, 0, 0), wood, M)
        for i in range(1, steps * 2):                        # slat joints (Laptop)
            a = i * (math.pi / 2) / (steps * 2)
            yy, zz = pt(a)
            th = math.atan2(math.cos(a) / Rz, math.sin(a) / R)
            joints.box((xi0, -0.003, -0.0025), (xi1, 0.006, 0.0025), wood, M @ _tr(0.0, yy, zz) @ _rx(th))
        if shutter_node:
            shutter.build(shutter_node, highlight=True)
    if locked or lock_rail:
        # Bottom rail with a recessed lock behind a pierced brass escutcheon.
        ry = yc + R
        rz0, rz1 = zb + 0.002, zb + rz_rail
        ez = (rz0 + rz1) / 2
        bx, bz = 0.031, 0.028
        g.box((xi0, ry - 0.03, rz0), (-bx, ry + 0.012, rz1), wood, M, bevel=0.004)
        g.box((bx, ry - 0.03, rz0), (xi1, ry + 0.012, rz1), wood, M, bevel=0.004)
        g.box((-bx, ry - 0.03, rz0), (bx, ry + 0.012, ez - bz), wood, M)
        g.box((-bx, ry - 0.03, ez + bz), (bx, ry + 0.012, rz1), wood, M)
        g.box((-bx, ry - 0.03, ez - bz), (bx, ry - 0.004, ez + bz), keyhole, M)
        ey0, ey1 = ry + 0.012, ry + 0.021
        # Two solid halves leave the round bow and narrow stem open to the darker lock body.
        rim = [(0.027, -0.035), (0.054, -0.022), (0.074, -0.008), (0.080, 0.003),
               (0.073, 0.012), (0.061, 0.021), (0.027, 0.035)]
        keyway = [(0.0, 0.035), (0.0, 0.024), (0.011, 0.020), (0.016, 0.012), (0.017, 0.003),
                  (0.013, -0.004), (0.008, -0.008), (0.008, -0.023), (0.0, -0.023), (0.0, -0.035)]
        for sx in (-1, 1):
            profile = [(sx * x, z) for x, z in rim + keyway]
            g.prism(profile, (0, ey0, ez), (1, 0, 0), (0, 0, 1), (0, ey1 - ey0, 0), escutcheon, M)
            # Low slotted screw heads at the wings add a highlight without introducing a material.
            gl.lathe([(0.0, 0.0), (0.008, 0.0), (0.007, 0.004), (0.0, 0.005)], (0, 0, 0), escutcheon, segments=8,
                     M=M @ _tr(sx * 0.048, ey1, ez + 0.002) @ _rx(-math.pi / 2))
            gl.box((sx * 0.048 - 0.005, ey1 + 0.005, ez + 0.001),
                   (sx * 0.048 + 0.005, ey1 + 0.006, ez + 0.003), keyhole, M)
        for sx in (-1, 1):                                       # lifts
            g.box((sx * 0.32 - 0.04, ey0, ez - 0.012), (sx * 0.32 + 0.04, ey0 + 0.016, ez + 0.012), escutcheon, M, bevel=0.004)
    if not locked:
        gallery = K.Geo() if gallery_node else g
        # open: tambour rolled away; pigeonhole gallery on the writing bed
        gd = 0.26
        gallery.box((xi0, 0.02, zb), (xi1, gd, zb + 0.012), wood, M)
        for k in range(1, 3):
            gallery.box((xi0, 0.02, zb + k * 0.14), (xi1, gd, zb + k * 0.14 + 0.01), wood, M)
        for i in range(1, 8):
            x = xi0 + (xi1 - xi0) * i / 8
            gallery.box((x - 0.005, 0.02, zb), (x + 0.005, gd, zb + 0.29), wood, M)
        if gallery_node:
            gallery.build(gallery_node, highlight=True)
            # One folded liner inside a lower cubby leaves the writing bed free for the story paper.
            gl.box((xi0 + 0.012, 0.03, zb + 0.012), (xi0 + (xi1 - xi0) / 8 - 0.012, gd - 0.012, zb + 0.022), blotter, M)
        else:
            gl.box((xi0 + 0.05, 0.025, zb + 0.012), (xi1 - 0.05, gd - 0.06, zb + 0.1), blotter, M)
    left, right = -w / 2 - 0.012, w / 2 + 0.012
    top = zb + H + 0.035
    if not locked and gallery_node:
        # The pedestal blocks walking. Above it, preserve sight into the open cubbies
        # for clicks on the lock rail and items sitting at the shelf mouths.
        back = ((left, 0.0, zb), (right, gd - 0.11, top))
        return _finish(T, M, (left, 0.0, 0.0), (right, d + 0.015, zb), collide, extra_cols=(back,))
    return _finish(T, M, (left, 0.0, 0.0), (right, d + 0.015, top), collide)


# ============================================================================ exterior


def _window(g, gl, M, x0, x1, z0, z1, pane, trim, y=0.0, hood=True, muntins=True, surround=True):
    """Facade window on the plane y: trim surround, pane 15 mm in front of it; Laptop sill, hood, muntins.
    `surround=False` puts the surround on Laptop too (small windows on a bay)."""
    (g if surround else gl).box((x0 - 0.09, y, z0 - 0.06), (x1 + 0.09, y + 0.03, z1 + 0.06), trim, M)
    g.box((x0, y + 0.03, z0), (x1, y + 0.045, z1), pane, M)
    gl.box((x0 - 0.12, y, z0 - 0.11), (x1 + 0.12, y + 0.08, z0 - 0.06), trim, M)
    if hood:
        gl.box((x0 - 0.14, y, z1 + 0.06), (x1 + 0.14, y + 0.11, z1 + 0.15), trim, M)
    if muntins:
        xm, zm = (x0 + x1) / 2, (z0 + z1) / 2
        gl.box((xm - 0.018, y + 0.045, z0), (xm + 0.018, y + 0.06, z1), trim, M)
        gl.box((x0, y + 0.045, zm - 0.022), (x1, y + 0.06, zm + 0.022), trim, M)


def rowhouse(name, x0, x1, y, facing="n", z_ground=0.0, z_floor=0.9, eave=7.6, depth=10.0, body=("paintedTimber", "8a9aaa"),
             trim=("paintedTimber", "e8dcc4"), base=("rock", "8a8478"), door=("varnishedWood", "6a4a30"),
             lit=("emissive", "6a5a48"), dark="wroughtIron", bay="left", lit_ratio=0.45, side_windows=(), stoop=True,
             cornice=True, back=False):
    """Neighbouring Victorian row house, cheap enough to line a street (about 400 Mobile triangles):
    a massing block, stone water table, two-storey canted bay, entry door with a lit transom and a stoop,
    hooded upper windows (lit or dark, deterministic), corner boards and a bracketed cornice.
    The facade lies on y (for facing 'n'/'s') or x (for 'e'/'w') between x0 and x1 (along the street);
    the massing runs `depth` metres back. `side_windows` = [(side, offset, storey)] with side 'l'/'r'
    puts windows on a side wall (alleys). `back=True` drops the bay, stoop and cornice brackets (rear views)."""
    if facing in ("n", "s"):
        a0, a1 = sorted((x0, x1))
        if facing == "n":
            M = K._axes_frame((a0, y, 0.0), (1, 0, 0), (0, 1, 0))
        else:
            M = K._axes_frame((a1, y, 0.0), (-1, 0, 0), (0, -1, 0))
    else:
        a0, a1 = sorted((x0, x1))
        if facing == "e":
            M = K._axes_frame((y, a1, 0.0), (0, -1, 0), (1, 0, 0))
        else:
            M = K._axes_frame((y, a0, 0.0), (0, 1, 0), (-1, 0, 0))
    w = a1 - a0
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    rnd = K._lcg(K._seed(name))
    storey = (eave - z_floor) / 2
    g.box((0.0, -depth, z_ground - 0.05), (w, 0.0, eave), body, M)                                         # massing
    g.box((0.0, 0.0, z_ground - 0.02), (w, 0.05, z_floor - 0.08), base, M)                                 # water table
    g.box((0.0, 0.0, z_floor - 0.08), (w, 0.07, z_floor), trim, M)
    for xa in (0.0, w - 0.16):
        g.box((xa, 0.0, z_floor), (xa + 0.16, 0.03, eave - 0.32), trim, M)
    has_bay = bay and not back
    bay_cx = w * (0.3 if bay == "left" else 0.7)
    door_cx = w * (0.78 if bay == "left" else 0.22) if has_bay else w * 0.5
    bh = min(1.25, w * 0.17)

    def pane():
        return lit if rnd() < lit_ratio else dark
    if has_bay:
        fh, dd = bh * 0.62, 0.78
        pts = [Vector((bay_cx - bh, 0.0)), Vector((bay_cx - fh, dd)), Vector((bay_cx + fh, dd)), Vector((bay_cx + bh, 0.0))]
        g.prism([(p.x, p.y) for p in pts], (0, 0, z_floor), (1, 0, 0), (0, 1, 0), (0, 0, eave - 0.3 - z_floor), body, M)
        g.box((bay_cx - bh - 0.08, -0.02, z_ground - 0.02), (bay_cx + bh + 0.08, dd + 0.06, z_floor + 0.02), base, M)
        g.prism([(-bh - 0.08, -0.0), (-fh - 0.06, dd + 0.08), (fh + 0.06, dd + 0.08), (bh + 0.08, 0.0)], (bay_cx, 0.0, eave - 0.3),
                (1, 0, 0), (0, 1, 0), (0, 0, 0.3), trim, M)
        for k in range(3):
            P, Q = pts[k], pts[k + 1]
            A = (Q - P).normalized()
            No = Vector((-A.y, A.x))
            Lk = (Q - P).length
            Mo = M @ K._axes_frame((P.x, P.y, 0.0), (A.x, A.y, 0), (No.x, No.y, 0))
            for zf in (z_floor, z_floor + storey):
                _window(g, gl, Mo, 0.16, Lk - 0.16, zf + 0.8, zf + storey - 0.55, pane(), trim, hood=False, muntins=k == 1,
                        surround=False)
    else:
        for xc in (w * 0.25,):
            for zf in (z_floor, z_floor + storey):
                _window(g, gl, M, xc - 0.5, xc + 0.5, zf + 0.85, zf + storey - 0.5, pane(), trim)
    # entry: door, transom, surround, stoop
    if not back:
        g.box((door_cx - 0.62, 0.0, z_floor), (door_cx + 0.62, 0.04, z_floor + 2.9), trim, M)
        g.box((door_cx - 0.48, 0.04, z_floor), (door_cx + 0.48, 0.06, z_floor + 2.25), door, M)
        g.box((door_cx - 0.48, 0.04, z_floor + 2.32), (door_cx + 0.48, 0.055, z_floor + 2.7), lit, M)
        g.box((door_cx - 0.75, 0.0, z_floor + 2.9), (door_cx + 0.75, 0.3, z_floor + 3.02), trim, M)
        if stoop and z_floor - z_ground > 0.1:
            steps = max(1, int(round((z_floor - z_ground) / 0.18)))
            for k in range(steps):
                zt = z_ground + (k + 1) * (z_floor - z_ground) / steps
                g.box((door_cx - 0.7, 0.07, z_ground - 0.02), (door_cx + 0.7, 0.07 + 0.3 * (steps - k), zt), base, M)
    else:
        g.box((door_cx - 0.45, 0.0, z_floor - 0.6), (door_cx + 0.45, 0.04, z_floor + 1.5), door, M)
    # upper windows over the door
    _window(g, gl, M, door_cx - 0.45, door_cx + 0.45, z_floor + storey + 0.8, z_floor + 2 * storey - 0.55, pane(), trim)
    if not has_bay:
        _window(g, gl, M, w * 0.75 - 0.45, w * 0.75 + 0.45, z_floor + storey + 0.8, z_floor + 2 * storey - 0.55, pane(), trim)
    # cornice with brackets (Laptop)
    if cornice:
        g.box((-0.05, 0.0, eave - 0.3), (w + 0.05, 0.4, eave), trim, M, bevel=0.02, edges={"+y"})
        if not back:
            n = max(2, int(w / 0.9))
            for i in range(n + 1):
                xb = 0.1 + (w - 0.2) * i / n
                gl.box((xb - 0.04, 0.4, eave - 0.3), (xb + 0.04, 0.46, eave - 0.06), trim, M)
    # side walls (alleys)
    for side, off, st_i in side_windows:
        zf = z_floor + st_i * storey
        if side == "l":
            Ms = M @ K._axes_frame((0.0, -off, 0.0), (0, 1, 0), (-1, 0, 0))
        else:
            Ms = M @ K._axes_frame((w, -off, 0.0), (0, -1, 0), (1, 0, 0))
        _window(g, gl, Ms, -0.45, 0.45, zf + 0.85, zf + storey - 0.5, pane(), trim)
    return T.finish(collide=False)


def board_fence(name, p0, p1, z, height=1.8, boards=("pierPlanks", "8a7a66"), post_every=2.4, cap=True, collide=True):
    """Close-boarded yard fence: one board slab (the plank texture draws the boards), posts on one side
    every `post_every` m, top and bottom rails (Laptop) and a cap rail."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    P, Q = Vector((p0[0], p0[1])), Vector((p1[0], p1[1]))
    L = (Q - P).length
    A = (Q - P).normalized()
    N = Vector((-A.y, A.x))
    M = K._axes_frame((P.x, P.y, z), (A.x, A.y, 0), (N.x, N.y, 0))
    g.box((0.0, -0.012, -0.02), (L, 0.012, height), boards, M)
    n = max(1, int(round(L / post_every)))
    for i in range(n + 1):
        a = min(L - 0.05, max(0.05, L * i / n))
        g.box((a - 0.045, 0.012, -0.02), (a + 0.045, 0.1, height + 0.05), boards, M)
    if cap:
        g.box((-0.02, -0.03, height), (L + 0.02, 0.11, height + 0.035), boards, M)
    for zz in (0.25, height - 0.3):
        gl.box((0.0, 0.012, zz), (L, 0.05, zz + 0.09), boards, M)
    if collide:
        lo, hi = K._aabb(M, 0.0, -0.03, 0.0, L, 0.11, height)
        K.col_box(name, *lo, *hi)
    return T.finish(collide=False)


def picket_fence(name, p0, p1, z, height=1.0, spacing=0.12, wood=("paintedTimber", "e8dcc4"), post_every=2.0, collide=True):
    """Picket fence: posts with caps and two rails on Mobile, the pickets on Laptop with a slim Mobile
    stand-in board behind them."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    P, Q = Vector((p0[0], p0[1])), Vector((p1[0], p1[1]))
    L = (Q - P).length
    A = (Q - P).normalized()
    N = Vector((-A.y, A.x))
    M = K._axes_frame((P.x, P.y, z), (A.x, A.y, 0), (N.x, N.y, 0))
    n = max(1, int(round(L / post_every)))
    for i in range(n + 1):
        a = min(L - 0.04, max(0.04, L * i / n))
        g.box((a - 0.04, -0.04, -0.02), (a + 0.04, 0.04, height + 0.1), wood, M)
        g.box((a - 0.055, -0.055, height + 0.1), (a + 0.055, 0.055, height + 0.14), wood, M)
    for zz in (0.2, height - 0.25):
        g.box((0.0, -0.04, zz), (L, -0.01, zz + 0.07), wood, M)
    k = int(L / spacing)
    for i in range(k):
        a = (i + 0.5) * L / k
        gl.prism([(a - 0.032, -0.02), (a + 0.032, -0.02), (a + 0.032, height - 0.06), (a, height), (a - 0.032, height - 0.06)],
                 (0, -0.06, 0), (1, 0, 0), (0, 0, 1), (0, 0.02, 0), wood, M)
    if collide:
        lo, hi = K._aabb(M, 0.0, -0.06, 0.0, L, 0.06, height)
        K.col_box(name, *lo, *hi)
    return T.finish(collide=False)


def street_tree(name, at, height=6.0, crown=2.4, trunk=("rock", "6a5e52"), leaf=("foliage", "5a6e44"), collide=True):
    """Street or yard tree: tapered trunk with two limbs and three overlapping low-poly crown masses."""
    x, y, z = at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    s = height / 6.0
    g.lathe([(0.0, 0.0), (0.2 * s, 0.0), (0.15 * s, 0.5 * s), (0.11 * s, 2.6 * s), (0.06 * s, 3.4 * s), (0.0, 3.5 * s)], (x, y, z),
            trunk, segments=6)
    rnd = K._lcg(K._seed(name))
    for k in range(3):
        a = 2 * math.pi * k / 3 + rnd()
        r = crown * (0.62 + 0.2 * rnd())
        cx, cy = x + math.cos(a) * crown * 0.35, y + math.sin(a) * crown * 0.35
        cz = z + height * (0.55 + 0.08 * k)
        if k == 0:                      # Mobile: one central crown; Laptop adds two offset masses
            cx, cy, r = x, y, crown * 0.85
        (g if k == 0 else gl).lathe([(0.0, 0.0), (r * 0.8, r * 0.25), (r, r * 0.75), (r * 0.55, r * 1.35), (0.0, r * 1.5)],
                                    (cx, cy, cz - r * 0.5), leaf, segments=6, phase=a)
        gl.lathe([(0.0, 0.0), (0.06 * s, 0.0), (0.03 * s, 1.4 * s), (0.0, 1.45 * s)], (0, 0, 0), trunk, segments=4,
                 M=_tr(x, y, z + 2.4 * s) @ _rz(a) @ _ry(0.7))
    if collide:
        K.col_box(name, x - 0.22 * s, y - 0.22 * s, z, x + 0.22 * s, y + 0.22 * s, z + 2.5)
    return T.finish(collide=False)


def garden_shed(name, at, facing="n", width=2.2, depth=1.8, height=2.1, boards=("pierPlanks", "8a7a66"), roof=("concrete", "5c5a57"),
                trim=("paintedTimber", "e8dcc4"), collide=True):
    """Small timber garden shed: board walls, a door with strap hinges, a four-pane window, a gable roof."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = width, depth, height
    g.box((-w / 2, -d / 2, -0.02), (w / 2, d / 2, h), boards, M)
    ridge = h + 0.65
    g.prism([(-w / 2, h), (0.0, ridge), (w / 2, h)], (0, -d / 2 + 0.001, 0), (1, 0, 0), (0, 0, 1), (0, d - 0.002, 0), boards, M)
    k = (ridge - h) / (w / 2)
    for sx in (-1, 1):
        x2 = w / 2 + 0.18
        zb0, zb1 = ridge + 0.03, ridge + 0.03 - k * x2          # underside parallel to the gable, 3 cm above it
        pts = [(0.0, zb0), (sx * x2, zb1), (sx * x2, zb1 + 0.06), (0.0, zb0 + 0.06)]
        g.prism(pts, (0, -d / 2 - 0.15, 0), (1, 0, 0), (0, 0, 1), (0, d + 0.3, 0), roof, M)
    g.box((-0.38, d / 2, 0.0), (0.38, d / 2 + 0.035, 1.85), trim, M)
    g.box((-0.33, d / 2 + 0.035, 0.0), (0.33, d / 2 + 0.05, 1.8), boards, M)
    for zz in (0.35, 1.45):
        gl.box((-0.3, d / 2 + 0.05, zz), (0.05, d / 2 + 0.062, zz + 0.04), "wroughtIron", M)
    Ms = M @ _rz(-math.pi / 2)
    _window(g, gl, Ms @ _tr(0.0, w / 2, 0.0), -0.3, 0.3, 1.0, 1.55, "wroughtIron", trim, hood=False)
    if collide:
        lo, hi = K._aabb(M, -w / 2, -d / 2, 0.0, w / 2, d / 2, h)
        K.col_box(name, *lo, *hi)
    return T.finish(collide=False)


def laundry_line(name, p0, p1, z, height=2.1, cloth=("linen", "e8e2d4"), post=("varnishedWood", "6a5440"), items=4):
    """Two T-posts with a line and a few hanging cloths (cloths and line on Laptop)."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    P, Q = Vector((p0[0], p0[1])), Vector((p1[0], p1[1]))
    L = (Q - P).length
    A = (Q - P).normalized()
    N = Vector((-A.y, A.x))
    M = K._axes_frame((P.x, P.y, z), (A.x, A.y, 0), (N.x, N.y, 0))
    for a in (0.0, L):
        g.box((a - 0.04, -0.04, -0.02), (a + 0.04, 0.04, height), post, M)
        g.box((a - 0.03, -0.35, height - 0.08), (a + 0.03, 0.35, height - 0.02), post, M)
    for yy in (-0.3, 0.3):
        gl.box((0.0, yy - 0.004, height - 0.1), (L, yy + 0.004, height - 0.092), post, M)
    rnd = K._lcg(K._seed(name))
    for i in range(items):
        a = L * (i + 0.6) / (items + 0.4)
        cw, ch = 0.45 + 0.3 * rnd(), 0.5 + 0.35 * rnd()
        yy = -0.3 if i % 2 == 0 else 0.3
        gl.box((a - cw / 2, yy - 0.006, height - 0.104 - ch), (a + cw / 2, yy + 0.006, height - 0.104), cloth, M)
    lo, hi = K._aabb(M, -0.05, -0.05, 0.0, 0.05, 0.05, height)
    K.col_box(name + "_a", *lo, *hi)
    lo, hi = K._aabb(M, L - 0.05, -0.05, 0.0, L + 0.05, 0.05, height)
    K.col_box(name + "_b", *lo, *hi)
    return T.finish(collide=False)


def rain_barrel(name, at, radius=0.32, height=0.85, wood=("varnishedWood", "6a5440"), hoops="wroughtIron", collide=True):
    """Coopered rain barrel with iron hoops (hoops on Laptop)."""
    x, y, z = at
    T = K.Tiered(name)
    T["mobile"].lathe([(0.0, 0.0), (radius * 0.86, 0.0), (radius, height * 0.5), (radius * 0.86, height), (0.0, height)], (x, y, z),
                      wood, segments=10)
    for zz in (0.12, height - 0.12):
        f = 0.86 + 0.14 * (1 - abs(zz - height / 2) / (height / 2))
        T["laptop"].lathe([(0.0, 0.0), (radius * f + 0.012, 0.0), (radius * f + 0.012, 0.04), (0.0, 0.04)], (x, y, z + zz - 0.02), hoops,
                          segments=10)
    T.cols.append(((x - radius, y - radius, z), (x + radius, y + radius, z + height)))
    return T.finish(collide)


def flower_bed(name, x0, y0, x1, y1, z, edging=("rock", "8a8478"), soil=("rock", "4a3a2e"), leaf=("foliage", "5a6e44"), plants=6):
    """Raised bed: stone edging, soil and a row of low shrubs."""
    T = K.Tiered(name)
    g = T["mobile"]
    g.box((x0, y0, z - 0.02), (x1, y1, z + 0.18), edging)
    g.box((x0 + 0.08, y0 + 0.08, z + 0.18), (x1 - 0.08, y1 - 0.08, z + 0.2), soil)
    rnd = K._lcg(K._seed(name))
    L = max(x1 - x0, y1 - y0)
    along_x = (x1 - x0) >= (y1 - y0)
    for i in range(plants):
        t = (i + 0.5) / plants
        px = x0 + (x1 - x0) * (t if along_x else 0.5)
        py = y0 + (y1 - y0) * (0.5 if along_x else t)
        r = min(0.3, 0.6 * L / plants) * (0.8 + 0.4 * rnd())
        (g if i % 2 == 0 else T["laptop"]).lathe([(0.0, 0.0), (r, r * 0.4), (r * 0.8, r * 1.1), (0.0, r * 1.3)], (px, py, z + 0.19), leaf,
                                                 segments=6)
    return T.finish(collide=False)
