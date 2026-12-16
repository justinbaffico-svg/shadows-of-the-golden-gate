"""presidio_parts: landmark-specific builders for level_2_presidio (Presidio archive and battery).

Original designs in the spirit of a Presidio army post (brick, white trim, tile roofs), a concrete
Endicott-era coastal battery and a Signal Corps plotting bunker. Every builder writes Blender Z-up
world geometry through the kit (`sotgg_kit`), keeps Mobile lean (Laptop adds detail on top, never
replacing Mobile geometry) and follows the no-flicker rules in tools/blender/README.md: finishes
stand >= 10 mm proud, nothing shares a plane with a different material over a visible area.
"""

import math

from mathutils import Matrix, Vector

import sotgg_kit as K
import sotgg_outdoor as O

WOOD = "varnishedWood"
BRASS = "brass"
IRON = "castIron"
GLASS = "glass"


def _tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def _rz(a):
    return Matrix.Rotation(a, 4, "Z")


def _rx(a):
    return Matrix.Rotation(a, 4, "X")


def _ry(a):
    return Matrix.Rotation(a, 4, "Y")


def _seg_frame(p0, p1, z):
    """Frame along a horizontal segment: local X along it, Y to its left, Z up. Returns (M, length)."""
    P0, P1 = Vector((p0[0], p0[1], 0.0)), Vector((p1[0], p1[1], 0.0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    return K._axes_frame((P0.x, P0.y, z), (u.x, u.y, 0.0), (-u.y, u.x, 0.0)), L


def _lift(T, cols, dz):
    """Move every tier's geometry and the collision boxes up by dz (builders authored from z = 0)."""
    if not dz:
        return cols
    for t in K.TIERS:
        T[t].bm.transform(Matrix.Translation(Vector((0.0, 0.0, dz))))
    return [((a[0], a[1], a[2] + dz), (b[0], b[1], b[2] + dz)) for a, b in cols]


def _finish(T, cols, collide=True, tier_level=None):
    T.cols.extend(cols)
    objs = T.finish(collide)
    if tier_level:
        for o in objs:
            K.tier(o, tier_level)
    return objs


# ============================================================================ vegetation and ground


# Trees, shrubs and boulders come from the shared outdoor library (sotgg_outdoor: O.tree, O.shrub,
# O.boulder, O.rock; Phase 4c). The level-local stacked-lathe cypress / eucalyptus / shrub / boulder
# builders that used to live here were the placeholder look it replaces.


def surface(g, rows, material, flip=False):
    """Open quad surface from a grid of 3D points rows[j][i] (i along +X, j along +Y), facing up/out.
    Single-sided (terrain, cliff faces): only seen from its front."""
    import bmesh
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in row] for row in rows]
    for j in range(len(rows) - 1):
        for i in range(len(rows[j]) - 1):
            q = [vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]]
            if flip:
                q.reverse()
            bm.faces.new(q)
    g.add(bm, material, recalc=False)


def path_strip(g, pts, width, z, material, thickness=0.06):
    """Gravel path along a polyline: one slab per segment plus an octagonal pad at every joint
    (same material, so the overlaps merge into one surface)."""
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy)
        nx, ny = -dy / L * width / 2, dx / L * width / 2
        poly = [(ax + nx, ay + ny, z), (ax - nx, ay - ny, z), (bx - nx, by - ny, z), (bx + nx, by + ny, z)]
        g.slab(poly, thickness, material, normal_hint=(0, 0, 1))
    for (px, py) in pts[1:-1]:
        r = width / 2
        poly = [(px + r * math.cos(math.pi / 8 + k * math.pi / 4), py + r * math.sin(math.pi / 8 + k * math.pi / 4), z) for k in range(8)]
        g.slab(poly, thickness, material, normal_hint=(0, 0, 1))


# ============================================================================ archive windows


def clear_sash(name, op, material=("paintedTimber", "e8dcc4"), glass=None):
    """B7-6: the kit's double-hung sash (`K.window_sash`: two sashes, muntins, stops, lock) with NO pane.
    The engine's `glass` is a 28 percent white physical pane that reads as milk from inside and hides the
    reading room from outside (`2a_military_archive-06-door-day.jpg`); the window opening is the same size
    and the muntins still divide it, so the room reads through it by day and by lamplight. The pane was
    Laptop-only, so Mobile is unchanged. `glass` is accepted and ignored so the signature matches."""
    if op.M is None:
        raise ValueError("clear_sash needs an opening already resolved by room()")
    T = K.Tiered(name)
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    M, jt = op.M, K.Opening.JAMB
    a0, a1 = op.offset + jt, op.offset + op.width - jt
    z0, z1 = op.sill, op.head - jt
    mid = (z0 + z1) / 2
    st, tr, mr, br, mu = 0.05, 0.05, 0.035, 0.075, 0.02
    cols, rows = op.lites
    dl, du = -0.02, -0.062
    for (sz0, sz1, dfront, which) in ((z0, mid + mr / 2, dl, "lower"), (mid - mr / 2, z1, du, "upper")):
        d0, d1 = dfront - 0.038, dfront
        g.box((a0, d0, sz0), (a0 + st, d1, sz1), material, M)
        g.box((a1 - st, d0, sz0), (a1, d1, sz1), material, M)
        bot = br if which == "lower" else mr
        top = mr if which == "lower" else tr
        g.box((a0 + st, d0, sz0), (a1 - st, d1, sz0 + bot), material, M)
        g.box((a0 + st, d0, sz1 - top), (a1 - st, d1, sz1), material, M)
        ga0, ga1, gz0, gz1 = a0 + st, a1 - st, sz0 + bot, sz1 - top
        for c in range(1, cols):
            a = ga0 + (ga1 - ga0) * c / cols
            g.box((a - mu / 2, d0 + 0.006, gz0), (a + mu / 2, d1 - 0.004, gz1), material, M)
        for r in range(1, rows // 2 if rows > 2 else 1):
            z = gz0 + (gz1 - gz0) * r / (rows // 2)
            g.box((ga0, d0 + 0.006, z - mu / 2), (ga1, d1 - 0.004, z + mu / 2), material, M)
    for a, b in ((a0, a0 + 0.018), (a1 - 0.018, a1)):
        gl.box((a, dl + 0.001, z0), (b, dl + 0.016, z1), material, M, bevel=0.003, edges={"+y"})
        gl.box((a, du + 0.001, z0), (b, dl - 0.039, z1), material, M)
    gu.box((0.5 * (a0 + a1) - 0.035, dl - 0.03, mid + mr / 2), (0.5 * (a0 + a1) + 0.035, dl - 0.01, mid + mr / 2 + 0.012),
           "brass", M, bevel=0.003)
    for a in (a0 + 0.15, a1 - 0.15):
        gu.box((a - 0.02, dl, z0 + 0.03), (a + 0.02, dl + 0.018, z0 + 0.045), "brass", M, bevel=0.004)
    return T.finish(collide=False)


# ============================================================================ railings, signs, benches, lamps


def pipe_rail(name, pts, z, height=1.05, material=("wroughtIron", "4a5052"), post_every=1.8, collide=True, col_name=None):
    """Galvanised-pipe safety railing along a polyline of axis-aligned or diagonal segments: posts,
    top rail and mid rail. One COL_ per segment (axis-aligned bounding box)."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    cols = []
    for si, (p0, p1) in enumerate(zip(pts, pts[1:])):
        M, L = _seg_frame(p0, p1, z)
        n = max(1, int(math.ceil(L / post_every)))
        for i in range(n + 1):
            a = L * i / n
            # B7-5: posts start 0.03 m below the deck surface (no gap, whatever the deck's rounding) and stand on a
            # 0.12 m square base plate (Mobile too: one box, same material, no new draw call)
            g.lathe([(0.0, -0.03), (0.026, -0.03), (0.026, height), (0.0, height + 0.01)], (a, 0, 0), material, segments=6, M=M)
            g.box((a - 0.06, -0.06, 0.0), (a + 0.06, 0.06, 0.012), material, M)
            gl.lathe([(0.0, 0.012), (0.045, 0.012), (0.035, 0.05), (0.0, 0.055)], (a, 0, 0), material, segments=6, M=M)
        for zz, r in ((height - 0.02, 0.022), (height * 0.5, 0.018)):
            g.add(K._p_lathe([(0.0, 0.0), (r, 0.0), (r, L), (0.0, L)], segments=6), material, M @ _tr(0, 0, zz) @ _ry(math.pi / 2))
        lo, hi = K._aabb(M, -0.04, -0.05, 0.0, L + 0.04, 0.05, height + 0.05)
        cols.append((tuple(lo), tuple(hi)))
    T.cols.extend(cols)
    objs = T.finish(collide=False)
    if collide:
        for i, (lo, hi) in enumerate(cols):
            K.col_box(f"{col_name or name}_{i}", *lo, *hi)
    return objs


def sign_panel(name, at, facing="n", width=1.1, height=0.75, z_bottom=0.75, face="paintingLandscape", frame=("wroughtIron", "4a5052"),
               posts=2, collide=True):
    """Park interpretive panel: two posts and a slightly leaned-back lectern panel tilted toward a standing viewer."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, h = width, height
    tilt = math.radians(22)
    Mp = M @ _tr(0, 0.05, z_bottom) @ _rx(tilt)
    for sx in ((-1, 1) if posts == 2 else (0,)):
        px = sx * (w / 2 - 0.06)
        g.box((px - 0.04, -0.05, -0.05), (px + 0.04, 0.03, z_bottom + 0.04), frame, M, bevel=0.008)
        g.box((px - 0.03, -0.08, 0.04), (px + 0.03, -0.02, h * 0.62), frame, Mp, bevel=0.006)
    g.box((-w / 2, -0.03, 0.0), (w / 2, 0.0, h), frame, Mp, bevel=0.01)
    # printed graphic 10 mm proud of the frame back, framed by a raised lip
    g.box((-w / 2 + 0.05, 0.0, 0.05), (w / 2 - 0.05, 0.01, h - 0.05), face, Mp, uv=lambda co, n: ((co.x + w / 2 - 0.05) / (w - 0.1),
                                                                                                    1.0 - (co.z - 0.05) / (h - 0.1)))
    for (a0, a1, z0, z1) in ((-w / 2, w / 2, 0.0, 0.05), (-w / 2, w / 2, h - 0.05, h), (-w / 2, -w / 2 + 0.05, 0.05, h - 0.05),
                             (w / 2 - 0.05, w / 2, 0.05, h - 0.05)):
        gl.box((a0, 0.0, z0), (a1, 0.022, z1), frame, Mp, bevel=0.004)
    lo, hi = K._aabb(M, -w / 2, -h * math.sin(tilt) - 0.1, 0.0, w / 2, 0.25, z_bottom + h * math.cos(tilt))
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def bench(name, at, facing="n", length=1.8, slats=("varnishedWood", "6a5440"), ends=("castIron"), collide=True):
    """Park bench: cast-iron scroll ends, five seat slats and three back slats."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    L = length
    for sx in (-1, 1):
        x = sx * (L / 2 - 0.08)
        side = [(-0.24, 0.0), (-0.2, 0.0), (-0.16, 0.38), (0.2, 0.38), (0.22, 0.0), (0.26, 0.0), (0.24, 0.42), (0.26, 0.62),
                (-0.18, 0.86), (-0.22, 0.84), (-0.2, 0.42)]
        g.prism(side, (x - 0.02, 0, 0), (0, 1, 0), (0, 0, 1), (0.04, 0, 0), ends, M)
    for k in range(5):
        y0 = -0.2 + k * 0.085
        g.box((-L / 2, y0, 0.4), (L / 2, y0 + 0.07, 0.43), slats, M, bevel=0.006)
    Mb = M @ _tr(0, -0.2, 0.43) @ _rx(-math.radians(14))
    for k in range(3):
        z0 = 0.06 + k * 0.12
        g.box((-L / 2, -0.03, z0), (L / 2, 0.0, z0 + 0.09), slats, Mb, bevel=0.006)
    gl.box((-L / 2 + 0.1, -0.05, 0.36), (L / 2 - 0.1, 0.25, 0.39), ends, M)
    lo, hi = K._aabb(M, -L / 2, -0.3, 0.0, L / 2, 0.3, 0.9)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def bulkhead_light(name, at, facing="n", glass="ffc98a", metal=("castIron"), z_off=0.0, outdoor=False):
    """Wall-mounted caged bulkhead lamp (battery and bunker). `at` = centre on the wall face. Returns bulb.
    outdoor=True: the glass is `lamp:` (dim by day, Phase 4c); indoors it stays always-on `emissive:`."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.11, 0.0, -0.13), (0.11, 0.03, 0.13), metal, M, bevel=0.01)
    g.add(K._p_lathe([(0.0, 0.0), (0.08, 0.0), (0.085, 0.07), (0.06, 0.13), (0.0, 0.14)], segments=8), ("lamp" if outdoor else "emissive", glass),
          M @ _tr(0, 0.03, 0) @ _rx(-math.pi / 2))
    for k in range(4):
        a = k * math.pi / 4
        Mc = M @ _tr(0, 0.03, 0) @ _rx(-math.pi / 2) @ _rz(a)
        gl.box((-0.095, -0.006, 0.0), (0.095, 0.006, 0.012), metal, Mc @ _tr(0, 0, 0.13))
    T.finish(collide=False)
    return M @ Vector((0, 0.12, 0))


def porch_lantern(name, ceiling_at, drop=0.45, glass="ffc98a", metal=("wroughtIron", "4a5052"), rose=("paintedTimber", "e8dcc4")):
    """Hanging four-pane porch lantern under a porch ceiling: rose, rod, cap, `lamp:` glass (dim by day,
    Phase 4c), bottom; corner bars on Laptop. Returns the bulb location."""
    x, y, zc = ceiling_at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.1, -0.03), (0.0, -0.035)], (x, y, zc - 0.01), rose, segments=8)
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, -drop), (0.0, -drop)], (x, y, zc - 0.04), metal, segments=5)
    zt = zc - 0.04 - drop
    g.lathe([(0.0, 0.0), (0.03, 0.0), (0.17, -0.1), (0.15, -0.12), (0.0, -0.12)], (x, y, zt), metal, segments=4, phase=math.pi / 4)
    g.lathe([(0.0, -0.12), (0.14, -0.12), (0.11, -0.44), (0.0, -0.44)], (x, y, zt), ("lamp", glass), segments=4, phase=math.pi / 4)
    g.lathe([(0.0, -0.44), (0.12, -0.44), (0.07, -0.5), (0.0, -0.53)], (x, y, zt), metal, segments=4, phase=math.pi / 4)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        px, py = x + 0.128 * math.cos(a), y + 0.128 * math.sin(a)
        gl.box((px - 0.01, py - 0.01, zt - 0.44), (px + 0.01, py + 0.01, zt - 0.12), metal)
    T.finish(collide=False)
    return Vector((x, y, zt - 0.28))


def cage_lamp(name, ceiling_at, drop=0.35, glass="ffc98a", metal=("castIron"), shade=("paintedTimber", "6a6e64")):
    """Industrial pendant: conduit drop, enamel shade and a caged bulb. Returns the bulb location."""
    x, y, zc = ceiling_at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.06, 0.0), (0.05, -0.04), (0.0, -0.045)], (x, y, zc), metal, segments=6)
    g.lathe([(0.0, 0.0), (0.014, 0.0), (0.014, -drop), (0.0, -drop)], (x, y, zc - 0.04), metal, segments=5)
    zs = zc - 0.04 - drop
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.2, -0.12), (0.21, -0.14), (0.0, -0.14)], (x, y, zs), shade, segments=10)
    g.lathe([(0.0, -0.13), (0.06, -0.15), (0.065, -0.22), (0.0, -0.26)], (x, y, zs), ("emissive", glass), segments=8)
    for k in range(3):
        Mc = _tr(x, y, zs) @ _rz(k * math.pi / 3)
        gl.box((-0.078, -0.005, -0.27), (-0.07, 0.005, -0.14), metal, Mc)
        gl.box((0.07, -0.005, -0.27), (0.078, 0.005, -0.14), metal, Mc)
    T.finish(collide=False)
    return Vector((x, y, zs - 0.2))


# ============================================================================ battery


def pipe(g, p0, p1, r, material, segments=6):
    """Straight round pipe from p0 to p1 (any direction), open ends capped flat."""
    a, b = Vector(p0), Vector(p1)
    L = (b - a).length
    rot = (b - a).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    g.lathe([(0.0, 0.0), (r, 0.0), (r, L), (0.0, L)], (0, 0, 0), material, segments=segments, M=_tr(*a) @ rot)


def annulus(g, cx, cy, z0, z1, ri, ro, material, n=16):
    """Flat ring of `n` trapezoid prisms (no caps over the hole)."""
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        poly = [(cx + ri * math.cos(a0), cy + ri * math.sin(a0)), (cx + ro * math.cos(a0), cy + ro * math.sin(a0)),
                (cx + ro * math.cos(a1), cy + ro * math.sin(a1)), (cx + ri * math.cos(a1), cy + ri * math.sin(a1))]
        g.prism(poly, (0, 0, z0), (1, 0, 0), (0, 1, 0), (0, 0, z1 - z0), material)


def gun_emplacement(name, center, z, ring_r=2.7, ped_r=0.82, ped_h=0.68, conc=("concrete", "8f8d86"), iron=("castIron"),
                    rust=("rustedSteel"), collide=True):
    """Disappearing-gun emplacement floor: a raised concrete loading ring with an iron traverse rail
    (both 20-30 mm proud of the deck) and the octagonal gun pedestal with its iron base plate and a
    ring of anchor bolts (the carriage is long gone)."""
    cx, cy = center
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    annulus(g, cx, cy, z, z + 0.03, ring_r - 0.35, ring_r, conc, n=16)
    annulus(g, cx, cy, z + 0.03, z + 0.06, ring_r - 0.24, ring_r - 0.12, rust, n=16)
    g.lathe([(0.0, 0.0), (ped_r, 0.0), (ped_r, ped_h - 0.07), (ped_r - 0.07, ped_h), (0.0, ped_h)], (cx, cy, z), conc, segments=8,
            phase=math.pi / 8)
    g.lathe([(0.0, 0.0), (ped_r - 0.16, 0.0), (ped_r - 0.16, 0.03), (0.0, 0.03)], (cx, cy, z + ped_h), iron, segments=12)
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.18, 0.05), (0.0, 0.06)], (cx, cy, z + ped_h + 0.03), rust, segments=8)
    nb = 24
    for k in range(nb):
        a = 2 * math.pi * k / nb
        bx, by = cx + (ped_r - 0.28) * math.cos(a), cy + (ped_r - 0.28) * math.sin(a)
        (g if k % 3 == 0 else gl).lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.04), (0.018, 0.045), (0.018, 0.08), (0.0, 0.085)],
                                        (bx, by, z + ped_h + 0.03), rust, segments=6)
    return _finish(T, [((cx - ped_r, cy - ped_r, z), (cx + ped_r, cy + ped_r, z + ped_h + 0.1))], collide)


# ============================================================================ chart sheets (B7-3)

CHART_VARIANTS = 4


def chart_sheet(g, origin, A, B, N, w, h, variant, water, land, line, pin, margin=0.035):
    """A coastal-defence chart drawn as thin layers on a paper board (the engine has no chart canvas, so the
    chart is geometry: sea panel, land, grid, range arcs, soundings). `origin` is the board's lower-left corner
    on its paper face, `A` runs along the width, `B` up, `N` out of the face (all unit vectors); `w` x `h` is the
    paper in metres. Every layer starts 2 to 6 mm inside the paper, each at its own depth so no two bottoms share a plane: the sea stands 14 mm, the land a 24 mm relief and the lines (5 to 8 mm wide)
    stand 34 mm, so any two different materials differ by 10 mm or more in height and none share a plane. `variant` 0..3: coast outline, survey grid, range arcs, harbour mouth.
    `water`, `land`, `line` and `pin` are materials (the level passes materials it already uses: dark iron sea, tan
    land, brass lines, so the chart adds no new (chunk, material) pair)."""
    A, B, N = Vector(A), Vector(B), Vector(N)
    m = margin
    u0, u1, v0, v1 = m, w - m, m, h - m
    cw, ch = u1 - u0, v1 - v0

    ins = 0.012       # land, lines and arcs stay 12 mm inside the sea's edge so none of their sides share its plane

    def X(fx, fy):
        return (u0 + ins + (cw - 2 * ins) * fx, v0 + ins + (ch - 2 * ins) * fy)

    def layer(pts, lo, thick, mat):
        g.prism([(float(a), float(b)) for a, b in pts], tuple(Vector(origin) + N * lo), tuple(A), tuple(B), tuple(N * thick), mat)

    def seg(p, q, lw, lo=-0.006, thick=0.040, mat=None):
        dx, dy = q[0] - p[0], q[1] - p[1]
        L = math.hypot(dx, dy) or 1e-6
        nx, ny = -dy / L * lw / 2, dx / L * lw / 2
        layer([(p[0] + nx, p[1] + ny), (q[0] + nx, q[1] + ny), (q[0] - nx, q[1] - ny), (p[0] - nx, p[1] - ny)], lo, thick, mat or line)

    def arc(c, r, a0, a1, lw, n=14, mat=None):
        o = [(c[0] + (r + lw / 2) * math.cos(a0 + (a1 - a0) * k / n), c[1] + (r + lw / 2) * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
        i = [(c[0] + (r - lw / 2) * math.cos(a0 + (a1 - a0) * k / n), c[1] + (r - lw / 2) * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n, -1, -1)]
        layer(o + i, -0.006, 0.040, mat or line)

    def pin_at(p):
        g.lathe([(0.0, 0.0), (0.006, 0.0), (0.006, 0.036), (0.012, 0.038), (0.012, 0.044), (0.0, 0.047)], (0.0, 0.0, 0.0), pin, segments=6,
                M=Matrix.Translation(Vector(origin) + A * p[0] + B * p[1]) @ _basis(A, B, N))

    layer([(u0, v0), (u1, v0), (u1, v1), (u0, v1)], -0.002, 0.016, water)          # the sea
    k = variant % CHART_VARIANTS
    if k == 0:       # a headland down the west edge, an island, a coarse grid
        layer([X(0, 0), X(0, 1), X(0.2, 1), X(0.26, 0.82), X(0.17, 0.66), X(0.3, 0.5), X(0.22, 0.3), X(0.36, 0.12), X(0.32, 0)], -0.004, 0.028, land)
        layer([X(0.62, 0.62), X(0.72, 0.7), X(0.8, 0.62), X(0.74, 0.5), X(0.64, 0.52)], -0.004, 0.028, land)
        for i in range(1, 5):
            seg(X(i / 5, 0), X(i / 5, 1), 0.006)
        for j in range(1, 4):
            seg(X(0, j / 4), X(1, j / 4), 0.006)
        pin_at(X(0.38, 0.34))
        pin_at(X(0.68, 0.56))
    elif k == 1:     # a bay and a spit in the south-east, fine survey grid with soundings
        layer([X(1, 0), X(1, 0.55), X(0.82, 0.5), X(0.78, 0.36), X(0.62, 0.3), X(0.58, 0.14), X(0.44, 0.0)], -0.004, 0.028, land)
        layer([X(0, 1), X(0.34, 1), X(0.3, 0.86), X(0.16, 0.8), X(0, 0.84)], -0.004, 0.028, land)
        for i in range(1, 9):
            seg(X(i / 9, 0), X(i / 9, 1), 0.0045)
        for j in range(1, 6):
            seg(X(0, j / 6), X(1, j / 6), 0.0045)
        for fx, fy in ((0.2, 0.4), (0.33, 0.55), (0.45, 0.3), (0.5, 0.62), (0.28, 0.2), (0.6, 0.78), (0.72, 0.66)):
            pin_at(X(fx, fy))
    elif k == 2:     # a battery on the southern shore throwing three range arcs and the bearing lines
        layer([X(0, 0), X(1, 0), X(1, 0.18), X(0.8, 0.22), X(0.6, 0.15), X(0.4, 0.2), X(0.2, 0.14), X(0, 0.2)], -0.004, 0.028, land)
        c = X(0.5, 0.2)
        for r, wd in ((0.22, 0.008), (0.4, 0.008), (0.58, 0.01)):
            arc(c, r * min(cw, ch * 1.6), math.radians(18), math.radians(162), wd, n=18)
        for deg in (30, 60, 90, 120, 150):
            a = math.radians(deg)
            seg(c, (c[0] + 0.62 * ch * 1.5 * math.cos(a), min(v1, c[1] + 0.62 * ch * 1.5 * math.sin(a))), 0.004)
        pin_at(c)
    else:            # the harbour mouth: two headlands, the channel and its soundings, a fort on each
        layer([X(0, 0), X(0.42, 0), X(0.42, 0.18), X(0.34, 0.3), X(0.2, 0.34), X(0.1, 0.5), X(0, 0.56)], -0.004, 0.028, land)
        layer([X(1, 0), X(0.58, 0), X(0.58, 0.2), X(0.66, 0.32), X(0.8, 0.38), X(0.9, 0.6), X(1, 0.66)], -0.004, 0.028, land)
        for j in range(0, 8):
            seg(X(0.5, 0.04 + j * 0.12), X(0.5, 0.1 + j * 0.12), 0.007)
        for fx, fy in ((0.43, 0.22), (0.57, 0.24), (0.5, 0.5), (0.46, 0.7), (0.54, 0.84)):
            pin_at(X(fx, fy))
        arc(X(0.5, 0.0), 0.5 * ch, math.radians(35), math.radians(145), 0.007, n=14)


def _basis(A, B, N):
    """4x4 matrix whose columns are A, B, N (a local-frame -> world rotation)."""
    A, B, N = Vector(A), Vector(B), Vector(N)
    return Matrix(((A.x, B.x, N.x, 0.0), (A.y, B.y, N.y, 0.0), (A.z, B.z, N.z, 0.0), (0.0, 0.0, 0.0, 1.0)))


def map_rack_door(door_id, op, from_zone, to_zone, transition_hotspot, slide=1.62, frame=("castIron"), board=("linen", "d6caa6"),
                  land=("paintedTimber", "9a9a78"), grid=("castIron"), pins=BRASS):
    """The sliding steel map rack that hides the bunker doorway: a riveted steel frame on two top
    rollers holding a coastal-defence chart board (paper board, painted coastline, grid lines and brass
    pins). It hangs 30 mm off the battery wall over the doorway (`op`, resolved by room()) and slides
    along the wall towards +along-wall by `slide` metres when the door opens."""
    Mw, t = op.M, op.t
    a0, a1 = op.offset - 0.06, op.offset + op.width + 0.06
    w = a1 - a0
    zb, zt = op.sill + 0.04, op.head + 0.2
    # door space: local X along the wall, Y outwards from the wall face (towards the deck), Z up
    origin = op.world(a0, -t - 0.03, 0.0)
    A = (Mw.to_3x3() @ Vector((1, 0, 0))).normalized()
    N = -(Mw.to_3x3() @ Vector((0, 1, 0))).normalized()
    mw = K._axes_frame(origin, A, N)
    g = K.Geo()
    d = 0.11
    # frame: stiles, rails, mid rail
    for (x0, x1, z0, z1) in ((0.0, 0.08, zb, zt), (w - 0.08, w, zb, zt), (0.0, w, zb, zb + 0.1), (0.0, w, zt - 0.12, zt),
                             (0.0, w, zb + 0.62, zb + 0.7)):
        g.box((x0, 0.0, z0), (x1, d, z1), frame, bevel=0.006)
    # chart board: paper 10 mm behind the frame face; the chart (sea, land, grid, arcs, pins) on the deck face and a
    # second chart on the back, which is what shows through the doorway from the vestibule (B7-3)
    bz0, bz1 = zb + 0.7, zt - 0.12
    g.box((0.08, 0.02, bz0), (w - 0.08, d - 0.045, bz1), board)
    yb = d - 0.045
    chart_sheet(g, (0.08, yb, bz0), (1, 0, 0), (0, 0, 1), (0, 1, 0), w - 0.16, bz1 - bz0, 0, frame, land, pins, pins)
    chart_sheet(g, (w - 0.08, 0.02, bz0), (-1, 0, 0), (0, 0, 1), (0, -1, 0), w - 0.16, bz1 - bz0, 2, frame, land, pins, pins)
    # lower panel: riveted steel sheet 10 mm proud of the frame
    g.box((0.08, d, zb + 0.1), (w - 0.08, d + 0.01, zb + 0.62), frame)
    # rollers on top and a pull handle
    for x in (0.25, w - 0.25):
        g.box((x - 0.03, 0.02, zt), (x + 0.03, 0.06, zt + 0.12), frame)
        g.add(K._p_lathe([(0.0, -0.02), (0.06, -0.02), (0.06, 0.02), (0.0, 0.02)], segments=10), frame,
              _tr(x, 0.04, zt + 0.15) @ _rx(math.pi / 2))
    g.add(K._p_lathe([(0.0, 0.0), (0.016, 0.0), (0.016, 0.5), (0.0, 0.5)], segments=6), BRASS, _tr(w - 0.16, d + 0.07, zb + 0.75))
    for zz in (zb + 0.78, zb + 1.22):
        g.box((w - 0.18, d, zz - 0.02), (w - 0.14, d + 0.07, zz + 0.02), BRASS)
    name = f"DOOR_{door_id}"
    obj = g.build(name, matrix_world=mw)
    obj["sotgg_door_id"] = door_id
    obj["sotgg_from_zone"] = from_zone
    obj["sotgg_to_zone"] = to_zone
    obj["sotgg_motion"] = "slide"
    off = A * slide
    obj["sotgg_slide_offset"] = [off.x, off.y, off.z]
    if transition_hotspot:
        obj["sotgg_transition_hotspot"] = transition_hotspot
    obj["sotgg_starts_open"] = False
    obj["sotgg_solid_id"] = f"door_{door_id}"
    lo, hi = K._aabb(Mw, op.offset, -op.t, op.sill, op.offset + op.width, 0.0, op.head)
    K.col_box(f"door_{door_id}", *lo, *hi)
    return obj


def rack_rail(name, p0, p1, z, material=("castIron")):
    """Overhead runner rail for the map rack, on brackets off the wall (wall on the right of p0->p1)."""
    M, L = _seg_frame(p0, p1, z)
    g = K.Geo()
    g.box((0.0, -0.21, 0.0), (L, -0.15, 0.08), material)
    g.box((0.0, -0.23, 0.08), (L, -0.13, 0.1), material)
    for a in (0.15, L / 2, L - 0.15):
        g.box((a - 0.04, -0.21, 0.08), (a + 0.04, -0.012, 0.16), material)
    return g.build(name)


def recessed_keyway(g, face, width, height, depth, metal):
    """Two chamfered plates framing a round key bow and its straight stem."""
    half_w, half_h = width / 2, height / 2
    chamfer, radius, mouth_y = width * 0.13, width * 0.22, height * 0.08
    stem = radius * 0.51
    end = -math.acos(stem / radius)
    cutout = [math.pi / 2 + (end - math.pi / 2) * i / 8 for i in range(9)]
    profile = [(0, -half_h), (half_w - chamfer, -half_h), (half_w, -half_h + chamfer),
               (half_w, half_h - chamfer), (half_w - chamfer, half_h), (0, half_h)]
    profile.extend((radius * math.cos(a), mouth_y + radius * math.sin(a)) for a in cutout)
    profile.extend(((stem, -height * 0.33), (0, -height * 0.33)))
    for side in (-1, 1):
        g.prism([(side * x, y) for x, y in profile], (0, 0, 0),
                (1, 0, 0), (0, 1, 0), (0, 0, depth), metal, M=face)


def blast_door_leaf(name, hinge_at, open_dir, width=1.4, height=2.15, steel=("castIron"), trim=("rustedSteel")):
    """Static steel blast-door leaf standing open: a 120 mm plate with a raised border, a hand wheel,
    four dogging levers and two heavy barrel hinges. `hinge_at` = hinge pin at the floor; the leaf runs
    along unit vector `open_dir` (Blender XY) from the pin."""
    x, y, z = hinge_at
    u = Vector((open_dir[0], open_dir[1], 0.0)).normalized()
    M = K._axes_frame((x, y, z), u, (-u.y, u.x, 0.0))
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, h = width, height
    g.box((0.05, -0.06, 0.02), (w, 0.06, h), steel, bevel=0.01, M=M)
    for sy in (-1, 1):
        y0 = 0.06 if sy > 0 else -0.072
        for (a0, a1, z0, z1) in ((0.12, w - 0.07, 0.1, 0.18), (0.12, w - 0.07, h - 0.16, h - 0.08), (0.12, 0.2, 0.18, h - 0.16),
                                 (w - 0.15, w - 0.07, 0.18, h - 0.16)):
            g.box((a0, y0, z0), (a1, y0 + 0.012, z1), steel, M=M)
        # hand wheel on its hub
        hub = M @ _tr(w * 0.55, sy * 0.06, h * 0.52) @ _rx(-sy * math.pi / 2)
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.08), (0.0, 0.085)], (0, 0, 0), trim, segments=8, M=hub)
        ring = [(0.2 + 0.02 * math.cos(k * math.pi / 3), 0.08 + 0.02 * math.sin(k * math.pi / 3)) for k in range(7)]
        g.lathe(ring, (0, 0, 0), trim, segments=12, M=hub)
        for k in range(3):
            gl.box((-0.2, -0.008, 0.07), (0.2, 0.008, 0.09), trim, M=hub @ _rz(k * math.pi / 3))
        for zz in (0.35, h - 0.35):
            gl.box((w - 0.32, y0 if sy > 0 else y0 - 0.02, zz - 0.025), (w - 0.06, y0 + 0.032 if sy > 0 else y0 + 0.012, zz + 0.025), trim, M=M)
    # The landing side has the mortise lock below and to the side of the wheel.
    lock = M @ _tr(w * 0.82, 0.06, 1.0) @ _rx(-math.pi / 2)
    g.box((-0.072, -0.086, 0), (0.072, 0.086, 0.015), steel, M=lock, bevel=0.005)
    recessed_keyway(g, lock @ _tr(0, 0, 0.015), 0.12, 0.146, 0.017, BRASS)
    for zz in (0.3, h - 0.45):
        g.lathe([(0.0, 0.0), (0.06, 0.0), (0.06, 0.32), (0.0, 0.32)], (0.0, 0.0, zz), trim, segments=8, M=M)
    lo, hi = K._aabb(M, 0.0, -0.08, 0.0, w, 0.08, h)
    return _finish(T, [(tuple(lo), tuple(hi))], True)


def iron_door_static(name, at, facing, width=1.3, height=2.2, steel=("rustedSteel"), frame=("castIron"), double=True):
    """Shut riveted magazine doors on a battery wall (decor): frame, two leaves 20 mm proud, hasp."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, h = width, height
    g.box((-w / 2 - 0.1, 0.0, 0.0), (w / 2 + 0.1, 0.03, h + 0.1), frame, M)
    leaves = ((-w / 2, -0.01), (0.01, w / 2)) if double else ((-w / 2, w / 2),)
    for (a0, a1) in leaves:
        g.box((a0, 0.03, 0.02), (a1, 0.06, h), steel, M, bevel=0.006)
        for zz in (0.25, h / 2, h - 0.25):
            gl.box((a0 + 0.06, 0.06, zz - 0.03), (a1 - 0.06, 0.072, zz + 0.03), steel, M)
    g.box((-0.06, 0.06, h * 0.48), (0.06, 0.09, h * 0.56), frame, M)
    T.finish(collide=False)


# ============================================================================ archive furniture


def catalog_bank(name, x0, x1, y_wall, z, height=2.25, depth=0.72, wood=("varnishedWood", "4a2a1a"), niche=None, pull=BRASS,
                 ledger=("leather", "5a3020"), page=("linen", "e2d8bc"), collide=True):
    """Card-catalogue cabinet bank along a north wall (front faces -Y): plinth, carcass, cornice and a
    grid of small drawers (Mobile: one proud drawer strip per row; Laptop: drawer dividers, brass pulls
    and label frames). `niche` = (xa, xb, za, zb) cuts a glazed display niche holding an open ledger."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    yf = y_wall - depth
    g.box((x0 + 0.03, yf + 0.04, z), (x1 - 0.03, y_wall, z + 0.1), wood, bevel=0.004)
    if niche:
        xa, xb, za, zb = niche
        back = yf + 0.34
        g.box((x0, yf, z + 0.1), (xa - 0.04, y_wall, z + height - 0.08), wood, bevel=0.006)
        g.box((xb + 0.04, yf, z + 0.1), (x1, y_wall, z + height - 0.08), wood, bevel=0.006)
        g.box((xa - 0.04, yf, z + 0.1), (xb + 0.04, y_wall, za - 0.04), wood)
        g.box((xa - 0.04, yf, zb + 0.04), (xb + 0.04, y_wall, z + height - 0.08), wood)
        g.box((xa - 0.04, back + 0.02, za - 0.04), (xb + 0.04, y_wall, zb + 0.04), wood)
    else:
        g.box((x0, yf, z + 0.1), (x1, y_wall, z + height - 0.08), wood, bevel=0.006)
    g.box((x0 - 0.03, yf - 0.04, z + height - 0.08), (x1 + 0.03, y_wall, z + height), wood, bevel=0.012, segments=2,
          edges={"-y", "+z", "-x", "+x"})
    rows = 9
    zr0, zr1 = z + 0.18, z + height - 0.16
    pitch = (zr1 - zr0) / rows
    cols = max(1, int(round((x1 - x0 - 0.1) / 0.36)))
    cw = (x1 - x0 - 0.1) / cols
    for r in range(rows):
        za, zb = zr0 + r * pitch + 0.012, zr0 + (r + 1) * pitch - 0.012
        segs = [(x0 + 0.05, x1 - 0.05)]
        if niche and za < niche[3] and zb > niche[2]:
            segs = [(x0 + 0.05, niche[0] - 0.04), (niche[1] + 0.04, x1 - 0.05)]
        for (sa, sb) in segs:
            if sb - sa < 0.05:
                continue
            g.box((sa, yf - 0.012, za), (sb, yf, zb), wood)
        for c in range(cols):
            cx = x0 + 0.05 + (c + 0.5) * cw
            if any(sa <= cx <= sb for sa, sb in segs):
                g.box((cx - 0.03, yf - 0.04, (za + zb) / 2 - 0.01), (cx + 0.03, yf - 0.012, (za + zb) / 2 + 0.01), pull)
                gl.box((cx - 0.035, yf - 0.024, zb - 0.045), (cx + 0.035, yf - 0.012, zb - 0.022), pull)
            xd = x0 + 0.05 + c * cw
            if c > 0 and any(sa < xd < sb for sa, sb in segs):
                gl.box((xd - 0.006, yf - 0.02, za), (xd + 0.006, yf - 0.012, zb), wood)
    if niche:
        xa, xb, za, zb = niche
        # recess lining (dark wood) set 0.34 m back, warm display strip, ledger on slanted rest, glass front
        back = yf + 0.34
        g.box((xa, back, za), (xb, back + 0.02, zb), wood)
        g.box((xa - 0.04, yf - 0.02, za - 0.04), (xb + 0.04, back, za), wood)
        g.box((xa - 0.04, yf - 0.02, zb), (xb + 0.04, back, zb + 0.04), wood)
        for xx in (xa - 0.04, xb):
            g.box((xx, yf - 0.02, za), (xx + 0.04, back, zb), wood)
        g.box((xa + 0.06, yf + 0.06, zb - 0.015), (xb - 0.06, yf + 0.11, zb), ("emissive", "ffc98a"))
        Ml = _tr((xa + xb) / 2, yf + 0.19, za + 0.045) @ _rx(math.radians(24))
        g.box((-0.26, -0.12, 0.02), (0.26, 0.12, 0.06), ledger, Ml)
        g.box((-0.25, -0.115, 0.06), (0.25, 0.115, 0.075), page, Ml)
        g.box((xa, yf + 0.01, za), (xb, yf + 0.016, zb), GLASS)
    return _finish(T, [((x0 - 0.03, yf - 0.04, z), (x1 + 0.03, y_wall, z + height))], collide)


def relief_table(name, center, size=(2.75, 1.62), height=0.92, wood=("varnishedWood", "4e2c1c"), water=("concrete", "4a6670"),
                 land=("stucco", "a8946a"), hills=("stucco", "8a7450"), glass=GLASS, collide=True, z0=0.0):
    """The harbour defence relief table: a heavy six-legged table with a raised rim holding a modelled
    relief of the harbour mouth (water, two shores, headlands, an island) under a glass lid (Laptop)."""
    cx, cy = center
    w, d = size
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    z = height
    for sx in (-1, 0, 1):
        for sy in (-1, 1):
            lx, ly = cx + sx * (w / 2 - 0.12), cy + sy * (d / 2 - 0.12)
            K._post(g, None, lx, ly, 0.0, z - 0.1, 0.045, wood)
            gl.lathe(K._scaled(K.LEG_PROFILE, z - 0.24, 0.06), (lx, ly, 0.0), wood, segments=8)
    g.box((cx - w / 2 + 0.06, cy - d / 2 + 0.06, z - 0.2), (cx + w / 2 - 0.06, cy + d / 2 - 0.06, z - 0.06), wood, bevel=0.01)
    g.box((cx - w / 2, cy - d / 2, z - 0.06), (cx + w / 2, cy + d / 2, z - 0.02), wood, bevel=0.012)
    # rim
    r = 0.07
    for (x0, y0, x1, y1) in ((cx - w / 2, cy - d / 2, cx + w / 2, cy - d / 2 + r), (cx - w / 2, cy + d / 2 - r, cx + w / 2, cy + d / 2),
                             (cx - w / 2, cy - d / 2 + r, cx - w / 2 + r, cy + d / 2 - r), (cx + w / 2 - r, cy - d / 2 + r, cx + w / 2, cy + d / 2 - r)):
        g.box((x0, y0, z - 0.02), (x1, y1, z + 0.08), wood, bevel=0.01)
    wz = z + 0.02
    g.box((cx - w / 2 + r, cy - d / 2 + r, z - 0.02), (cx + w / 2 - r, cy + d / 2 - r, wz), water)
    # south shore (city side) and north headlands, each a low slab 25-45 mm above the water
    south = [(cx - w / 2 + r, cy - d / 2 + r), (cx + w / 2 - r, cy - d / 2 + r), (cx + w / 2 - r, cy - 0.18), (cx + 0.7, cy - 0.12),
             (cx + 0.15, cy - 0.3), (cx - 0.5, cy - 0.22), (cx - 0.95, cy - 0.06), (cx - w / 2 + r, cy - 0.12)]
    north = [(cx - w / 2 + r, cy + 0.28), (cx - 0.7, cy + 0.2), (cx - 0.25, cy + 0.34), (cx + 0.2, cy + 0.3), (cx + 0.55, cy + 0.42),
             (cx + w / 2 - r, cy + 0.38), (cx + w / 2 - r, cy + d / 2 - r), (cx - w / 2 + r, cy + d / 2 - r)]
    for poly, hz in ((south, 0.03), (north, 0.045)):
        g.prism(poly, (0, 0, wz - 0.01), (1, 0, 0), (0, 1, 0), (0, 0, hz + 0.01), land)
    for (hx, hy, hr, hh, zb) in ((-0.78, -0.22, 0.26, 0.16, 0.03), (-0.95, 0.42, 0.24, 0.2, 0.045), (0.6, 0.55, 0.3, 0.14, 0.045)):
        g.lathe([(0.0, 0.0), (hr, 0.0), (hr * 0.55, hh * 0.6), (0.0, hh)], (cx + hx, cy + hy, wz + zb), hills, segments=8)
    g.lathe([(0.0, 0.0), (0.14, 0.0), (0.1, 0.06), (0.0, 0.08)], (cx + 0.42, cy + 0.08, wz), hills, segments=8)
    # glass lid on a brass edge
    g.box((cx - w / 2 + 0.02, cy - d / 2 + 0.02, z + 0.2), (cx + w / 2 - 0.02, cy + d / 2 - 0.02, z + 0.212), glass)
    for (x0, y0, x1, y1) in ((cx - w / 2 + 0.02, cy - d / 2 + 0.02, cx + w / 2 - 0.02, cy - d / 2 + 0.04),
                             (cx - w / 2 + 0.02, cy + d / 2 - 0.04, cx + w / 2 - 0.02, cy + d / 2 - 0.02)):
        gl.box((x0, y0, z + 0.08), (x1, y1, z + 0.216), BRASS)
    return _finish(T, _lift(T, [((cx - w / 2, cy - d / 2, 0.0), (cx + w / 2, cy + d / 2, z + 0.22))], z0), collide)


def reference_desk(name, front_x, y0, y1, back_x, z, height=0.78, wood=("varnishedWood", "4a2418"), top=("leather", "3a4a30"),
                   drawer_y=None, drawer_front=False, escutcheon=BRASS, keyhole=IRON, collide=True):
    """U-shaped curator's reference desk on a west wall: a front counter (x front_x-0.5..front_x, y0..y1,
    modesty panel facing +X) and two return arms back towards `back_x`; the curator stands inside the U.
    When `drawer_front` is True, the locked mahogany pedestal drawer (with brass escutcheon and real
    keyhole) sits on the public (+X) face centred on `drawer_y`; otherwise on the inner (-X) face.
    Leather writing surfaces 12 mm proud of the tops."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    fx0, fx1 = front_x - 0.5, front_x
    arm = 0.55
    pieces = [(fx0, y0, fx1, y1), (back_x, y0, fx0, y0 + arm), (back_x, y1 - arm, fx0, y1)]
    for (a0, b0, a1, b1) in pieces:
        g.box((a0 + 0.03, b0 + 0.03, z), (a1 - 0.03, b1 - 0.03, z + 0.08), wood)
        g.box((a0, b0, z + 0.08), (a1, b1, z + height - 0.04), wood, bevel=0.006)
        g.box((a0 - 0.02, b0 - 0.02, z + height - 0.04), (a1 + 0.02, b1 + 0.02, z + height), wood, bevel=0.01, segments=2,
              edges={"+z", "v+x", "v-x", "v+y", "v-y"})
        g.box((a0 + 0.06, b0 + 0.06, z + height), (a1 - 0.06, b1 - 0.06, z + height + 0.012), top)
    dy = drawer_y if drawer_y is not None else (y0 + y1) / 2
    # modesty panel on the public (east) face: raised panels (laptop) on a 12 mm board
    g.box((fx1, y0 + 0.06, z + 0.12), (fx1 + 0.012, y1 - 0.06, z + height - 0.08), wood)
    n = max(2, int(round((y1 - y0) / 0.6)))
    for k in range(n):
        b0 = y0 + 0.1 + k * (y1 - y0 - 0.2) / n
        b1 = b0 + (y1 - y0 - 0.2) / n - 0.06
        if drawer_front and b0 - 0.04 <= dy <= b1 + 0.04:
            # locked mahogany pedestal drawer in this front bay, facing +X into the reading room
            dz0, dz1 = z + height - 0.28, z + height - 0.10
            zc = (dz0 + dz1) / 2
            g.box((fx1 + 0.012, dy - 0.24, dz0), (fx1 + 0.026, dy + 0.24, dz1), wood, bevel=0.003)
            g.box((fx1 + 0.026, dy - 0.052, zc - 0.064), (fx1 + 0.040, dy + 0.052, zc + 0.064), keyhole)
            lock = _tr(fx1 + 0.040, dy, zc) @ _rz(math.pi / 2) @ _rx(math.pi / 2)
            recessed_keyway(g, lock, 0.089, 0.114, 0.017, escutcheon)
            continue
        gl.raised_panel(b0, b1, z + 0.18, z + height - 0.14, wood, M=_tr(fx1 + 0.012, 0, 0) @ K._axes_frame((0, 0, 0), (0, 1, 0), (1, 0, 0)),
                        t_edge=0.004, t_field=0.01, slope=0.04)
    # drawers on the inner face of the front counter
    inner_y = (y0 + y1) / 2 if drawer_front else dy
    for (b0, b1, z0, z1, locked) in ((inner_y - 0.3, inner_y + 0.3, z + height - 0.22, z + height - 0.06, not drawer_front),
                                    (y0 + 0.62, inner_y - 0.36, z + height - 0.22, z + height - 0.06, False),
                                    (inner_y + 0.36, y1 - 0.62, z + height - 0.22, z + height - 0.06, False)):
        if b1 - b0 < 0.15:
            continue
        g.box((fx0 - 0.014, b0, z0), (fx0, b1, z1), wood, bevel=0.003)
        if locked:
            zc = (z0 + z1) / 2
            g.box((fx0 - 0.028, dy - 0.052, zc - 0.064), (fx0 - 0.014, dy + 0.052, zc + 0.064), keyhole)
            lock = _tr(fx0 - 0.028, dy, zc) @ _rz(-math.pi / 2) @ _rx(math.pi / 2)
            recessed_keyway(g, lock, 0.089, 0.114, 0.017, escutcheon)
        else:
            gl.box((fx0 - 0.03, (b0 + b1) / 2 - 0.06, (z0 + z1) / 2 - 0.01), (fx0 - 0.014, (b0 + b1) / 2 + 0.06, (z0 + z1) / 2 + 0.01), BRASS)
    cols = [((a0 - 0.02, b0 - 0.02, z), (a1 + 0.02, b1 + 0.02, z + height)) for (a0, b0, a1, b1) in pieces]
    T.cols.extend(cols)
    objs = T.finish(collide=False)
    if collide:
        for i, (lo, hi) in enumerate(cols):
            K.col_box(f"{name}_{i}", *lo, *hi)
    return objs


def bankers_lamp(name, at, shade="5a9a6a", metal=BRASS, facing=0.0):
    """Brass banker's lamp with a green glass shade (emissive). Returns the bulb location."""
    x, y, z = at
    M = _tr(x, y, z) @ _rz(math.radians(facing))
    g = K.Geo()
    g.box((-0.1, -0.07, 0.0), (0.1, 0.07, 0.025), metal, M, bevel=0.008)
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, 0.3), (0.0, 0.3)], (0, 0, 0.02), metal, segments=6, M=M)
    Ms = M @ _tr(0, 0.02, 0.33) @ _ry(math.pi / 2)
    g.add(K._p_prism([(-0.04, -0.07), (0.06, -0.12), (0.06, 0.12), (-0.04, 0.07)], (0, 0, -0.17), (1, 0, 0), (0, 1, 0), (0, 0, 0.34)),
          ("emissive", shade), Ms)
    g.build(name)
    return Vector((x, y, z + 0.3))


def telephone(name, at, metal=IRON, mouthpiece_pitch=-1.4):
    """Candlestick telephone with its receiver on the hook."""
    x, y, z = at
    g = K.Geo()
    g.lathe([(0.0, 0.0), (0.07, 0.0), (0.06, 0.03), (0.016, 0.05), (0.014, 0.24), (0.03, 0.26), (0.035, 0.3), (0.0, 0.31)], (x, y, z), metal,
            segments=8)
    g.add(K._p_lathe([(0.0, 0.0), (0.02, 0.0), (0.024, 0.06), (0.0, 0.065)], segments=6), metal, _tr(x + 0.035, y, z + 0.29) @ _rx(mouthpiece_pitch))
    g.add(K._p_lathe([(0.0, 0.0), (0.016, 0.0), (0.02, 0.12), (0.0, 0.125)], segments=6), metal, _tr(x - 0.05, y, z + 0.12))
    return g.build(name)


def stand_reading(name, at, facing, paper=("linen", "d8c8a0")):
    """Slanted document stand holding a folder of scorched scan sheets."""
    M = K.frame(at, facing)
    g = K.Geo()
    g.box((-0.2, -0.12, 0.0), (0.2, 0.08, 0.02), WOOD, M, bevel=0.004)
    Mp = M @ _tr(0, -0.08, 0.02) @ _rx(-math.radians(55))
    g.box((-0.18, 0.0, 0.0), (0.18, 0.02, 0.28), WOOD, Mp)
    g.box((-0.16, 0.02, 0.02), (0.16, 0.032, 0.26), paper, Mp)
    g.box((-0.12, 0.032, 0.06), (0.1, 0.04, 0.2), ("sootBrick", "4a3a30"), Mp)
    return g.build(name)


def pigeonholes(name, at, facing, width=0.5, height=0.32, depth=0.22, wood=("varnishedWood", "4a2418"), paper=("linen", "e2d8bc")):
    """Small letter rack on a desk: 2 x 3 pigeonholes, a few folded passes and letters inside."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, h, d = width, height, depth
    g.box((-w / 2, -d / 2, 0.0), (w / 2, -d / 2 + 0.012, h), wood, M)
    for xx in (-w / 2, w / 2 - 0.012, -w / 6 - 0.006, w / 6 - 0.006):
        g.box((xx, -d / 2 + 0.012, 0.0), (xx + 0.012, d / 2, h), wood, M)
    for zz in (0.0, h / 2 - 0.006, h - 0.012):
        g.box((-w / 2 + 0.012, -d / 2 + 0.012, zz), (w / 2 - 0.012, d / 2, zz + 0.012), wood, M)
    cw = w / 3 - 0.012
    for (xx, zz) in ((-w / 3, 0.012), (0.0, h / 2 + 0.006), (w / 3, 0.012)):
        gl.box((xx - cw / 2 + 0.015, -d / 2 + 0.03, zz), (xx + cw / 2 - 0.015, d / 2 - 0.02, zz + 0.05), paper, M)
    T.finish(collide=False)


def exhibit_table(name, x0, y0, x1, y1, z, height=0.9, wood=("varnishedWood", "4e2c1c"), glow=("emissive", "ffc98a"), paper=("linen", "e2d8bc"),
                  collide=True):
    """Signal Corps telegraph exhibit table: panelled base, top with an inset backlit lightbox (glass
    over a glowing panel), a telegraph key and sounder on wooden bases, and the empty brass mount for
    the two-ring wig-wag cipher disc. Returns key points."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    zt = z + height
    g.box((x0 + 0.04, y0 + 0.04, z), (x1 - 0.04, y1 - 0.04, z + 0.1), wood, bevel=0.004)
    g.box((x0 + 0.02, y0 + 0.02, z + 0.1), (x1 - 0.02, y1 - 0.02, zt - 0.05), wood, bevel=0.006)
    g.box((x0, y0, zt - 0.05), (x1, y1, zt), wood, bevel=0.01, segments=2, edges={"+z", "v+x", "v-x", "v+y", "v-y"})
    # base panels on the long (Y) sides (laptop)
    for xx, sg in ((x0 + 0.02, -1), (x1 - 0.02, 1)):
        n = max(2, int(round((y1 - y0) / 0.6)))
        for k in range(n):
            b0 = y0 + 0.1 + k * (y1 - y0 - 0.2) / n
            gl.box((xx if sg > 0 else xx - 0.012, b0, z + 0.2), (xx + 0.012 if sg > 0 else xx, b0 + (y1 - y0 - 0.2) / n - 0.08, zt - 0.15), wood)
    # lightbox: brass-framed glowing panel set into the top (glow 12 mm above the top, glass on laptop)
    cx = (x0 + x1) / 2 - 0.1
    ly0, ly1 = y1 - 1.35, y1 - 0.25
    g.box((cx - 0.4, ly0 - 0.04, zt), (cx + 0.4, ly1 + 0.04, zt + 0.03), BRASS)
    g.box((cx - 0.36, ly0, zt + 0.03), (cx + 0.36, ly1, zt + 0.042), glow)
    g.box((cx - 0.36, ly0, zt + 0.05), (cx + 0.36, ly1, zt + 0.056), GLASS)
    # torn telegraph tape strips on the glass (laptop, 6 mm above it)
    for k, (dx, dy, L) in enumerate(((-0.2, 0.15, 0.5), (0.05, 0.3, 0.42), (-0.1, 0.55, 0.36), (0.12, 0.72, 0.3))):
        gl.box((cx + dx - 0.02, ly0 + dy, zt + 0.056), (cx + dx + 0.02, ly0 + dy + L * 0.4, zt + 0.06), paper)
    # empty brass mount for the cipher disc (two concentric rings on a base)
    mx, my = cx + 0.25, y0 + 0.42
    g.lathe([(0.0, 0.0), (0.22, 0.0), (0.22, 0.025), (0.0, 0.025)], (mx, my, zt), wood, segments=12)
    annulus(g, mx, my, zt + 0.025, zt + 0.045, 0.1, 0.19, BRASS, n=12)
    # telegraph key and sounder on wooden bases
    for (kx, ky, kind) in ((cx - 0.25, y0 + 0.22, "key"), (cx - 0.25, y0 + 0.6, "sounder")):
        g.box((kx - 0.12, ky - 0.08, zt), (kx + 0.12, ky + 0.08, zt + 0.03), wood, bevel=0.004)
        if kind == "key":
            g.box((kx - 0.1, ky - 0.012, zt + 0.05), (kx + 0.08, ky + 0.012, zt + 0.065), BRASS)
            g.lathe([(0.0, 0.0), (0.015, 0.0), (0.015, 0.03), (0.0, 0.032)], (kx - 0.08, ky, zt + 0.03), BRASS, segments=6)
            g.lathe([(0.0, 0.0), (0.008, 0.0), (0.008, 0.03), (0.022, 0.035), (0.022, 0.045), (0.0, 0.048)], (kx + 0.08, ky, zt + 0.065),
                    ("castIron"), segments=8)
        else:
            for sx in (-1, 1):
                g.lathe([(0.0, 0.0), (0.025, 0.0), (0.025, 0.07), (0.0, 0.072)], (kx + sx * 0.05, ky, zt + 0.03), ("castIron"), segments=8)
            g.box((kx - 0.09, ky - 0.012, zt + 0.1), (kx + 0.09, ky + 0.012, zt + 0.115), BRASS)
    return _finish(T, [((x0, y0, z), (x1, y1, zt + 0.06))], collide)


def flat_file(name, at, facing, width=1.3, depth=0.9, height=0.95, wood=("varnishedWood", "4e2c1c"), pull=BRASS, collide=True):
    """Map chest: plinth, carcass, eight shallow drawers 12 mm proud with brass pulls, a top."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = width, depth, height
    g.box((-w / 2 + 0.03, 0.03, 0.0), (w / 2 - 0.03, d - 0.02, 0.09), wood, M)
    g.box((-w / 2, 0.0, 0.09), (w / 2, d, h - 0.04), wood, M, bevel=0.006)
    g.box((-w / 2 - 0.02, -0.01, h - 0.04), (w / 2 + 0.02, d + 0.02, h), wood, M, bevel=0.01)
    n = 8
    for k in range(n):
        z0 = 0.12 + k * (h - 0.2) / n
        z1 = z0 + (h - 0.2) / n - 0.012
        g.box((-w / 2 + 0.03, d, z0), (w / 2 - 0.03, d + 0.012, z1), wood, M)
        for sx in (-1, 1):
            gl.box((sx * w / 4 - 0.05, d + 0.012, (z0 + z1) / 2 - 0.008), (sx * w / 4 + 0.05, d + 0.03, (z0 + z1) / 2 + 0.008), pull, M)
    lo, hi = K._aabb(M, -w / 2 - 0.02, 0.0, 0.0, w / 2 + 0.02, d + 0.03, h)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def filing_cabinet(name, at, facing, width=0.48, depth=0.66, height=1.32, body=("paintedTimber", "6a6e64"), pull=BRASS, card=("linen", "e2d8bc"),
                   collide=True):
    """Steel four-drawer filing cabinet (olive drab): body, drawer fronts 12 mm proud, pulls, card frames."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = width, depth, height
    g.box((-w / 2, 0.0, 0.0), (w / 2, d, h), body, M, bevel=0.01)
    for k in range(4):
        z0 = 0.05 + k * (h - 0.08) / 4
        z1 = z0 + (h - 0.08) / 4 - 0.02
        g.box((-w / 2 + 0.02, d, z0), (w / 2 - 0.02, d + 0.012, z1), body, M, bevel=0.004)
        gl.box((-0.07, d + 0.012, z1 - 0.12), (0.07, d + 0.03, z1 - 0.1), pull, M)
        gl.box((-0.04, d + 0.012, z1 - 0.07), (0.04, d + 0.024, z1 - 0.03), card, M)
    lo, hi = K._aabb(M, -w / 2, 0.0, 0.0, w / 2, d + 0.03, h)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def archive_shelving(name, at, facing, width=2.0, height=2.3, depth=0.45, shelves=6, steel=("paintedTimber", "6a6e64"),
                     boxes=("paintedTimber", "a8987a"), boxes_b=None, label=("linen", "e2d8bc"), seed=0, double=False, collide=True):
    """Steel archive shelving: angle uprights, shelves, every shelf filled with document boxes (a row of
    box fronts per shelf on Mobile; Laptop adds individual boxes with label strips and gaps).
    `double=True` makes a free-standing double-sided unit centred on `at` (boxes on both faces)."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    rnd = K._lcg(K._seed(name) + seed)
    boxes_b = boxes_b or boxes
    w, h, d = width, height, depth
    yb, yf = (-d, d) if double else (0.0, d)
    for sx in (-1, 1):
        for yy in ((yb, yb + 0.04), (yf - 0.04, yf)):
            g.box((sx * w / 2 - 0.02, yy[0], 0.0), (sx * w / 2 + 0.02, yy[1], h), steel, M)
    zs = [0.08 + (h - 0.12) * k / shelves for k in range(shelves + 1)]
    for zz in zs:
        g.box((-w / 2 + 0.02, yb + 0.01, zz), (w / 2 - 0.02, yf - 0.01, zz + 0.025), steel, M)
    if double:
        gl.box((-w / 2 + 0.02, -0.006, 0.08), (w / 2 - 0.02, 0.006, h - 0.04), steel, M)
    faces = [(0.01, d - 0.02, 1)] + ([(-d + 0.02, -0.01, -1)] if double else [])
    for k in range(shelves):
        z0 = zs[k] + 0.025
        clear = zs[k + 1] - z0 - 0.05
        for (ya, yz, sg) in faces:
            bh = min(clear, 0.26 + 0.06 * rnd())
            mat_k = boxes if rnd() > 0.35 else boxes_b
            fill = 0.7 + 0.28 * rnd()
            xa, xb = -w / 2 + 0.04, -w / 2 + 0.04 + (w - 0.08) * fill
            if rnd() > 0.5:
                xa, xb = w / 2 - 0.04 - (w - 0.08) * fill, w / 2 - 0.04
            g.box((xa, min(ya, yz), z0), (xb, max(ya, yz), z0 + bh), mat_k, M)
            nb = int((xb - xa) / 0.11)
            for b in range(1, nb):
                xx = xa + b * (xb - xa) / nb
                yface = max(ya, yz) if sg > 0 else min(ya, yz)
                ya_, yb_ = sorted((yface, yface + sg * 0.012))
                gl.box((xx - 0.004, ya_, z0 + 0.02), (xx + 0.004, yb_, z0 + bh - 0.02), steel, M)
                gl.box((xx - (xb - xa) / nb + 0.025, ya_, z0 + bh * 0.62), (xx - 0.025, yb_, z0 + bh * 0.62 + 0.05), label, M)
    lo, hi = K._aabb(M, -w / 2 - 0.02, yb, 0.0, w / 2 + 0.02, yf, h)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def vitrine(name, x0, y0, x1, y1, z, base_h=0.82, top_h=1.85, wood=("varnishedWood", "4e2c1c"), glass=GLASS,
            flag_a=("linen", "e2d8bc"), flag_b=("paintedTimber", "9a3a2e"), staff=("varnishedWood", "4e2c1c"), mount=("leather", "5a3020"),
            collide=True):
    """Free-standing museum vitrine: panelled base, slender corner posts, glazed case (Laptop panes) and
    a moulded top. Inside: two crossed wig-wag signal flags on staffs (a white flag with a red square and
    a red flag with a white square) and a framed bullion manifest page on a slanted mount."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((x0 + 0.04, y0 + 0.04, z), (x1 - 0.04, y1 - 0.04, z + 0.1), wood)
    g.box((x0, y0, z + 0.1), (x1, y1, z + base_h), wood, bevel=0.008)
    g.box((x0 - 0.02, y0 - 0.02, z + base_h), (x1 + 0.02, y1 + 0.02, z + base_h + 0.04), wood, bevel=0.01)
    zc0 = z + base_h + 0.04
    for (px, py) in ((x0, y0), (x1 - 0.05, y0), (x0, y1 - 0.05), (x1 - 0.05, y1 - 0.05)):
        g.box((px, py, zc0), (px + 0.05, py + 0.05, z + top_h - 0.06), wood)
    g.box((x0 - 0.02, y0 - 0.02, z + top_h - 0.06), (x1 + 0.02, y1 + 0.02, z + top_h), wood, bevel=0.01)
    for (a, b, c, dd) in ((x0 + 0.05, y0 + 0.02, x1 - 0.05, y0 + 0.026), (x0 + 0.05, y1 - 0.026, x1 - 0.05, y1 - 0.02),
                          (x0 + 0.02, y0 + 0.05, x0 + 0.026, y1 - 0.05), (x1 - 0.026, y0 + 0.05, x1 - 0.02, y1 - 0.05)):
        g.box((a, b, zc0), (c, dd, z + top_h - 0.06), glass)
    # mount board, manifest page and crossed flags
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    g.box((cx - 0.3, cy - 0.5, zc0), (cx + 0.3, cy + 0.5, zc0 + 0.03), mount)
    for k, (ang, fa, fb) in enumerate(((0.5, flag_a, flag_b), (-0.5, flag_b, flag_a))):
        Ms = _tr(cx, cy, zc0 + 0.03) @ _rz(math.pi / 2) @ _tr(0.0, 0.03 * (1 if k else -1), 0.0) @ _ry(ang)
        g.add(K._p_lathe([(0.0, 0.0), (0.012, 0.0), (0.012, 0.92), (0.0, 0.93)], segments=5), staff, Ms)
        g.box((0.015, -0.004, 0.52), (0.42, 0.004, 0.9), fa, Ms)
        g.box((0.15, -0.016, 0.62), (0.29, 0.016, 0.8), fb, Ms)
    return _finish(T, [((x0 - 0.02, y0 - 0.02, z), (x1 + 0.02, y1 + 0.02, z + top_h))], collide)


def cannon(name, at, facing, iron=IRON, carriage=("paintedTimber", "4a4a3e"), collide=True):
    """Ornamental muzzle-loading cannon on a garrison carriage (front-lawn display)."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    for sx in (-1, 1):
        side = [(-0.8, 0.0), (0.55, 0.0), (0.55, 0.36), (0.25, 0.52), (-0.35, 0.52), (-0.8, 0.22)]
        g.prism([(-b, c) for b, c in side], (sx * 0.24 - 0.04, 0, 0), (0, 1, 0), (0, 0, 1), (0.08, 0, 0), carriage, M)
    g.box((-0.24, -0.6, 0.12), (0.24, 0.45, 0.22), carriage, M)
    for (yy) in (-0.55, 0.42):
        g.add(K._p_lathe([(0.0, -0.3), (0.13, -0.3), (0.13, 0.3), (0.0, 0.3)], segments=8), iron, M @ _tr(0, yy, 0.13) @ _ry(math.pi / 2))
    barrel = [(0.0, 0.0), (0.15, 0.0), (0.19, 0.06), (0.2, 0.3), (0.17, 0.75), (0.13, 1.6), (0.15, 1.68), (0.15, 1.75), (0.0, 1.75)]
    g.add(K._p_lathe(barrel, segments=10), iron, M @ _tr(0, -0.45, 0.62) @ _rx(-math.pi / 2 + 0.08))
    gl.add(K._p_lathe([(0.0, -0.32), (0.05, -0.32), (0.05, 0.32), (0.0, 0.32)], segments=6), iron, M @ _tr(0, 0.0, 0.62) @ _ry(math.pi / 2))
    lo, hi = K._aabb(M, -0.35, -0.85, 0.0, 0.35, 1.35, 0.9)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def shuttle_stop(name, at, facing, pole=("castIron"), plate=("paintedTimber", "2e4a5a"), plate_b=("paintedTimber", "e8dcc4"),
                 bench_slats=("varnishedWood", "6a5440"), collide=True):
    """Post shuttle stop: a sign pole with a route plate and timetable case, and a bench beside it."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.04, 2.7), (0.0, 2.72)], (0, 0, 0), pole, segments=6, M=M)
    g.box((-0.32, 0.04, 2.1), (0.32, 0.07, 2.62), plate, M, bevel=0.01)
    g.box((-0.26, 0.07, 2.18), (0.26, 0.082, 2.3), plate_b, M)
    g.box((-0.26, 0.07, 2.4), (0.26, 0.082, 2.54), plate_b, M)
    g.box((-0.18, 0.04, 1.2), (0.18, 0.1, 1.62), plate, M, bevel=0.008)
    g.box((-0.15, 0.1, 1.24), (0.15, 0.11, 1.58), plate_b, M)
    g.box((-0.15, 0.11, 1.24), (0.15, 0.116, 1.58), GLASS, M)
    T.cols.append(tuple(map(tuple, K._aabb(M, -0.1, -0.1, 0.0, 0.1, 0.12, 2.7))))
    objs = T.finish(collide)
    # Close the sliver between the sign pole and bench so a player capsule cannot wedge there.
    bench(f"{name}_bench", tuple(M @ Vector((1.15, -0.2, 0.0))), facing, length=1.6, slats=bench_slats, collide=collide)
    return objs


def post_building(name, x0, x1, y_front, facing, z, depth=12.0, eave=7.4, body=("redBrick", "8a4a3c"), trim=("paintedTimber", "e8dcc4"),
                  roof=("concrete", "7a4a3a"), lit=("window:room", "ffd9a0"), dark=("castIron"), porch=True, lit_ratio=0.4, bays=6,
                  stone=("concrete", "b0aa9c"), collide=False):
    """Background two-storey brick barracks of the post: massing, stone base, white-trimmed windows
    (lit or dark, deterministic), a long two-storey porch on square posts, and a hipped tile roof.
    Lit panes are `O.lit_pane` (window:room, a fake room behind the glass on Laptop, Phase 4c)."""
    rnd = K._lcg(K._seed(name))
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    sg = 1 if facing == "s" else -1           # 'n': facade faces +Y, the building runs back towards -Y
    y_back = y_front + sg * depth
    ya, yb = sorted((y_front, y_back))
    g.box((x0, ya, z - 0.25), (x1, yb, z + eave), body)
    g.box((x0 - 0.04, ya - 0.04, z - 0.27), (x1 + 0.04, yb + 0.04, z + 0.6), stone)
    yo = y_front - sg * 0.012
    W = x1 - x0
    for st, (zl, zh) in enumerate(((z + 1.1, z + 3.0), (z + 4.3, z + 6.2))):
        for b in range(bays):
            cx = x0 + W * (b + 0.5) / bays
            mat_w = lit if rnd() < lit_ratio else dark
            yy0, yy1 = sorted((yo, yo - sg * 0.02))
            g.box((cx - 0.55, yy0, zl - 0.12), (cx + 0.55, yy1, zh + 0.15), trim)
            yy0, yy1 = sorted((yo - sg * 0.02, yo - sg * 0.032))
            if mat_w is lit:
                O.lit_pane(g, (cx - 0.42, yy0, zl), (cx + 0.42, yy1, zh), lit, bays=1, lit=True)
            else:
                g.box((cx - 0.42, yy0, zl), (cx + 0.42, yy1, zh), mat_w)
            for k in (1,):
                gl.box((cx - 0.42, min(yo - sg * 0.032, yo - sg * 0.044), (zl + zh) / 2 - 0.02), (cx + 0.42, max(yo - sg * 0.032, yo - sg * 0.044),
                                                                                                    (zl + zh) / 2 + 0.02), trim)
    if porch:
        pd = 2.6
        yp0, yp1 = sorted((y_front - sg * 0.02, y_front - sg * pd))
        g.box((x0 + 0.3, yp0, z), (x1 - 0.3, yp1, z + 0.5), stone)
        g.box((x0 + 0.2, yp0, z + 3.45), (x1 - 0.2, yp1, z + 3.65), trim)
        g.box((x0 + 0.2, yp0, z + 6.65), (x1 - 0.2, yp1, z + 6.85), trim)
        n = bays + 1
        for k in range(n):
            px = x0 + 0.45 + (W - 0.9) * k / (n - 1)
            py = y_front - sg * (pd - 0.2)
            K._post(g, None, px, py, z + 0.5, z + 6.65, 0.09, trim)
            gl.box((px - 0.12, py - 0.12, z + 0.5), (px + 0.12, py + 0.12, z + 0.7), trim)
        for zr in (z + 0.5 + 0.95, z + 3.65 + 0.95):
            yr0, yr1 = sorted((y_front - sg * (pd - 0.24), y_front - sg * (pd - 0.18)))
            gl.box((x0 + 0.45, yr0, zr), (x1 - 0.45, yr1, zr + 0.05), trim)
    T.finish(collide=False)
    K.hip_roof(f"{name}_roof", x0, ya, x1, yb, z + eave, pitch_deg=28.0, overhang=0.5, roof=roof)
    if collide:
        K.col_box(name, x0, ya, z, x1, yb, z + eave)


def brick_wall(name, p0, p1, z, height=2.1, brick=("redBrick", "8a4a3c"), cap=("concrete", "a8a49a"), pier_every=3.0, collide=True):
    """Garden wall: brick run 0.3 thick, piers every `pier_every`, a concrete coping proud of both."""
    M, L = _seg_frame(p0, p1, z)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((0.0, -0.15, -0.05), (L, 0.15, height), brick, M)
    g.box((-0.03, -0.19, height), (L + 0.03, 0.19, height + 0.08), cap, M, bevel=0.01)
    n = max(1, int(round(L / pier_every)))
    for i in range(n + 1):
        a = min(L - 0.2, max(0.2, L * i / n))
        g.box((a - 0.2, -0.2, -0.05), (a + 0.2, 0.2, height + 0.2), brick, M)
        g.box((a - 0.25, -0.25, height + 0.2), (a + 0.25, 0.25, height + 0.3), cap, M, bevel=0.012)
    lo, hi = K._aabb(M, 0.0, -0.25, 0.0, L, 0.25, height + 0.3)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def iron_gate(name, p0, p1, z, height=1.9, iron=("wroughtIron"), plate=("paintedTimber", "e8dcc4"), collide=True):
    """Shut wrought-iron double gate between brick piers (decor), with a small enamel plate."""
    M, L = _seg_frame(p0, p1, z)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    for zz in (0.12, 0.9, height - 0.1):
        g.box((0.02, -0.02, zz), (L - 0.02, 0.02, zz + 0.05), iron, M)
    n = int(L / 0.12)
    for i in range(n):
        a = 0.06 + (L - 0.12) * (i + 0.5) / n
        (g if i % 3 == 0 else gl).box((a - 0.01, -0.01, 0.05), (a + 0.01, 0.01, height + 0.08), iron, M)
    g.box((L / 2 - 0.015, -0.02, 0.05), (L / 2 + 0.015, 0.02, height + 0.05), iron, M)
    g.box((L / 2 - 0.2, 0.02, 1.1), (L / 2 + 0.2, 0.032, 1.3), plate, M)
    lo, hi = K._aabb(M, 0.0, -0.05, 0.0, L, 0.05, height + 0.1)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def trail_gate(name, p0, p1, z, pipe=("wroughtIron", "4a5052"), sign=("paintedTimber", "6a4a2e"), chain=IRON, collide=True):
    """Pipe barrier gate across a trail with a hanging chain and a 'closed' plate (decor + COL_)."""
    M, L = _seg_frame(p0, p1, z)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    for a in (0.06, L - 0.06):
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 1.15), (0.06, 1.18), (0.0, 1.22)], (a, 0, 0), pipe, segments=8, M=M)
    for zz, r in ((1.0, 0.03), (0.55, 0.025)):
        g.add(K._p_lathe([(0.0, 0.0), (r, 0.0), (r, L - 0.12), (0.0, L - 0.12)], segments=6), pipe, M @ _tr(0.06, 0, zz) @ _ry(math.pi / 2))
    g.box((L / 2 - 0.3, 0.03, 0.62), (L / 2 + 0.3, 0.05, 0.94), sign, M, bevel=0.008)
    for k in range(9):
        a = L / 2 - 0.45 + k * 0.1
        dz = 0.18 * math.sin(math.pi * k / 8)
        gl.box((a - 0.035, -0.07, 1.0 - dz - 0.02), (a + 0.035, -0.058, 1.0 - dz + 0.02), chain, M)
    lo, hi = K._aabb(M, 0.0, -0.08, 0.0, L, 0.08, 1.9)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


# ============================================================================ bunker equipment


def plotting_table(name, center, size=(2.18, 1.38), height=0.94, steel=("castIron"), grid=("emissive", "7ad8a0"), arm=BRASS,
                   edge=("paintedTimber", "6a6e64"), axis_y=True, collide=True, z0=0.0):
    """Coastal-artillery plotting board: steel frame on four legs with stretchers, a backlit
    fire-control grid (green glow), a raised edge rail, a brass plotting arm on a pivot and a
    protractor ring. `size` = (along Y, along X) when axis_y."""
    cx, cy = center
    a, b = size if axis_y else (size[1], size[0])
    hx, hy = b / 2, a / 2
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    z = height
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.box((cx + sx * (hx - 0.06) - 0.035, cy + sy * (hy - 0.06) - 0.035, 0.0),
                  (cx + sx * (hx - 0.06) + 0.035, cy + sy * (hy - 0.06) + 0.035, z - 0.08), steel)
    for zz in (0.18,):
        g.box((cx - hx + 0.06, cy - 0.02, zz), (cx + hx - 0.06, cy + 0.02, zz + 0.04), steel)
    g.box((cx - hx + 0.02, cy - hy + 0.02, z - 0.12), (cx + hx - 0.02, cy + hy - 0.02, z - 0.04), edge)
    g.box((cx - hx + 0.1, cy - hy + 0.1, z - 0.04), (cx + hx - 0.1, cy + hy - 0.1, z - 0.02), grid)
    for (x0, y0, x1, y1) in ((cx - hx, cy - hy, cx + hx, cy - hy + 0.1), (cx - hx, cy + hy - 0.1, cx + hx, cy + hy),
                             (cx - hx, cy - hy + 0.1, cx - hx + 0.1, cy + hy - 0.1), (cx + hx - 0.1, cy - hy + 0.1, cx + hx, cy + hy - 0.1)):
        g.box((x0, y0, z - 0.12), (x1, y1, z + 0.02), steel, bevel=0.006)
    # grid lines (laptop): thin dark rules 3 mm above the glow
    n = 8
    for k in range(1, n):
        xx = cx - hx + 0.1 + (2 * hx - 0.2) * k / n
        gl.box((xx - 0.003, cy - hy + 0.1, z - 0.02), (xx + 0.003, cy + hy - 0.1, z - 0.015), steel)
        yy = cy - hy + 0.1 + (2 * hy - 0.2) * k / n
        gl.box((cx - hx + 0.1, yy - 0.003, z - 0.02), (cx + hx - 0.1, yy + 0.003, z - 0.015), steel)
    px, py = cx - hx + 0.18, cy - hy + 0.18
    g.lathe([(0.0, 0.0), (0.06, 0.0), (0.06, 0.06), (0.0, 0.065)], (px, py, z + 0.02), arm, segments=10)
    Ma = _tr(px, py, z + 0.05) @ _rz(math.atan2(2 * hy - 0.5, 2 * hx - 0.5))
    g.box((0.0, -0.025, 0.0), (min(2 * hx, 2 * hy) * 1.1, 0.025, 0.015), arm, Ma)
    gl.lathe([(0.0, 0.0), (0.04, 0.0), (0.04, 0.02), (0.0, 0.02)], (0, 0, 0), arm, segments=8, M=Ma @ _tr(0.9, 0, 0.015))
    annulus(gl, cx + 0.25, cy + 0.1, z - 0.015, z - 0.005, 0.18, 0.22, arm, n=12)
    return _finish(T, _lift(T, [((cx - hx, cy - hy, 0.0), (cx + hx, cy + hy, z + 0.05))], z0), collide)


def relay_rack(name, x0, x1, y_wall, z, facing_sign, height=2.25, depth=0.62, steel=("paintedTimber", "5a6258"), relay=("castIron"),
               lamp=("emissive", "ffb060"), lamp_g=("emissive", "7ad8a0"), cable=("rustedSteel"), collide=True):
    """Signal Corps telephone and plotting relay switchboard: a run of grey steel cabinets along a wall
    (front faces +Y when facing_sign=1, -Y when -1): plinth, carcass, inset relay panels with rows of
    relay cans, jack strips, amber and green indicator lamps, and a cable trough on top."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    s = facing_sign
    yf = y_wall + s * depth
    ya, yb = sorted((y_wall, yf))
    g.box((x0 + 0.03, ya, z), (x1 - 0.03, yb, z + 0.1), steel)
    g.box((x0, ya, z + 0.1), (x1, yb, z + height), steel, bevel=0.008)
    n = max(1, int(round((x1 - x0) / 0.8)))
    w = (x1 - x0) / n
    for c in range(n):
        a0, a1 = x0 + c * w + 0.06, x0 + (c + 1) * w - 0.06
        # recessed panel opening framed by 12 mm proud stiles
        for (p0, p1, q0, q1) in ((a0 - 0.04, a0, z + 0.2, z + height - 0.1), (a1, a1 + 0.04, z + 0.2, z + height - 0.1)):
            y0, y1 = sorted((yf, yf + s * 0.012))
            g.box((p0, y0, q0), (p1, y1, q1), steel)
        rows = 7
        for r in range(rows):
            zz = z + 0.35 + r * 0.24
            y0, y1 = sorted((yf, yf + s * 0.03))
            g.box((a0, y0, zz), (a1, y1, zz + 0.16), relay)
            for k in range(int((a1 - a0) / 0.09)):
                xx = a0 + 0.045 + k * 0.09
                gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.05), (0.0, 0.055)], (0, 0, 0), relay, segments=6,
                         M=_tr(xx, yf + s * 0.03, zz + 0.08) @ _rx(-s * math.pi / 2))
            for k in range(3):
                xx = a0 + 0.12 + k * (a1 - a0 - 0.24) / 2
                y0, y1 = sorted((yf + s * 0.03, yf + s * 0.045))
                (g if r % 2 == 0 else gl).box((xx - 0.02, y0, zz + 0.17), (xx + 0.02, y1, zz + 0.21), lamp if (r + k + c) % 3 else lamp_g)
    for r in range(6):
        zz = z + 0.35 + r * 0.3
        yb_ = y_wall - s * 0.03
        gl.add(K._p_lathe([(0.0, 0.0), (0.025, 0.0), (0.025, x1 - x0 - 0.2), (0.0, x1 - x0 - 0.2)], segments=6), cable,
               _tr(x0 + 0.1, yb_, zz) @ _ry(math.pi / 2))
        y0_, y1_ = sorted((y_wall, y_wall - s * 0.012))
        g.box((x0 + 0.08, y0_, zz + 0.06), (x1 - 0.08, y1_, zz + 0.16), relay)
    y0, y1 = sorted((y_wall + s * 0.05, y_wall + s * (depth - 0.08)))
    g.box((x0 + 0.04, y0, z + height), (x1 - 0.04, y1, z + height + 0.14), cable)
    for k in range(int((x1 - x0) / 0.35)):
        xx = x0 + 0.2 + k * 0.35
        gl.add(K._p_lathe([(0.0, 0.0), (0.02, 0.0), (0.02, 0.6), (0.0, 0.6)], segments=5), cable,
               _tr(xx, (y0 + y1) / 2, z + height + 0.12))
    return _finish(T, [((x0, ya, z), (x1, yb + (0.05 if s > 0 else 0.0), z + height + 0.14))], collide)


def range_drums(name, y0, y1, x_wall, z, facing_sign, depth=0.72, height=1.44, iron=("castIron"), brass=BRASS, collide=True):
    """Mechanical range-table drums on a cast-iron stand along a wall (front faces +X when facing_sign=1):
    a cabinet stand, three brass drums on a common shaft with graduated rings, crank handles and a
    sloped reading shelf."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    s = facing_sign
    xf = x_wall + s * depth
    xa, xb = sorted((x_wall, xf))
    g.box((xa, y0 + 0.03, z), (xb, y1 - 0.03, z + 0.1), iron)
    g.box((xa, y0, z + 0.1), (xb, y1, z + 0.95), iron, bevel=0.008)
    for (b0, b1) in ((y0 + 0.08, (y0 + y1) / 2 - 0.04), ((y0 + y1) / 2 + 0.04, y1 - 0.08)):
        x0_, x1_ = sorted((xf, xf + s * 0.012))
        g.box((x0_, b0, z + 0.2), (x1_, b1, z + 0.85), iron)
    for sy in (y0 + 0.05, y1 - 0.11):
        g.box((xa + 0.15, sy, z + 0.95), (xb - 0.1, sy + 0.06, z + height - 0.05), iron)
    n = 3
    xc = (xa + xb) / 2 + s * 0.05
    for k in range(n):
        yc = y0 + (y1 - y0) * (k + 0.5) / n
        Md = _tr(xc, yc, z + 1.18) @ _rx(math.pi / 2)
        g.add(K._p_lathe([(0.0, -0.17), (0.22, -0.17), (0.22, 0.17), (0.0, 0.17)], segments=12), brass, Md)
        for dz in (-0.1, 0.0, 0.1):
            gl.add(K._p_lathe([(0.0, -0.012), (0.226, -0.012), (0.226, 0.012), (0.0, 0.012)], segments=12), iron, Md @ _tr(0, 0, dz))
    g.add(K._p_lathe([(0.0, 0.0), (0.025, 0.0), (0.025, y1 - y0 - 0.1), (0.0, y1 - y0 - 0.1)], segments=6), iron,
          _tr(xc, y0 + 0.05, z + 1.18) @ _rx(-math.pi / 2))
    gl.box((xc - 0.02, y1 - 0.05, z + 1.18 - 0.02), (xc + 0.02, y1 + 0.05, z + 1.18 + 0.25), iron)
    gl.lathe([(0.0, 0.0), (0.02, 0.0), (0.02, 0.1), (0.0, 0.1)], (xc, y1 + 0.05, z + 1.4), ("varnishedWood", "4a2a1a"), segments=6)
    return _finish(T, [((xa, y0, z), (xb, y1, z + height))], collide)


def chime_crate(name, at, facing, size=(1.08, 0.78, 0.88), wood=("varnishedWood", "7a5a3c"), straw=("sand", "c2a868"), brass=BRASS, collide=True):
    """Open packing crate (lid propped against it) bedded with straw holding four tuned brass
    exposition chimes of graduated length on a felt cradle."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = size
    t = 0.025
    g.box((-w / 2, -d / 2, 0.0), (w / 2, d / 2, t), wood, M)
    for (x0, y0, x1, y1) in ((-w / 2, -d / 2, w / 2, -d / 2 + t), (-w / 2, d / 2 - t, w / 2, d / 2), (-w / 2, -d / 2 + t, -w / 2 + t, d / 2 - t),
                             (w / 2 - t, -d / 2 + t, w / 2, d / 2 - t)):
        g.box((x0, y0, t), (x1, y1, h), wood, M)
    for zz in (0.12, h - 0.1):
        gl.box((-w / 2 - 0.01, -d / 2 - 0.01, zz - 0.03), (w / 2 + 0.01, d / 2 + 0.01, zz + 0.03), wood, M)
    g.box((-w / 2 + t, -d / 2 + t, t), (w / 2 - t, d / 2 - t, h - 0.14), straw, M)
    for k in range(4):
        L = 0.46 - k * 0.05
        x = -0.22 + k * 0.15
        g.add(K._p_lathe([(0.0, -L / 2), (0.032, -L / 2), (0.032, L / 2), (0.0, L / 2)], segments=10), brass,
              M @ _tr(x, 0.0, h - 0.1) @ _rx(math.pi / 2))
    Ml = M @ _tr(0.0, -d / 2 - 0.05, 0.0) @ _rx(math.radians(12))
    g.box((-w / 2, -t, 0.0), (w / 2, 0.0, h + 0.05), wood, Ml)
    lo, hi = K._aabb(M, -w / 2, -d / 2 - 0.3, 0.0, w / 2, d / 2, h)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def ledger_crate(name, at, facing, size=(1.15, 0.82, 0.92), wood=("varnishedWood", "6e5036"), paper=("linen", "d8caa4"),
                 ledger=("leather", "4a2a1a"), collide=True):
    """Stencilled war-department crate with its lid off: ledgers and an audit file stacked on top."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = size
    g.box((-w / 2, -d / 2, 0.0), (w / 2, d / 2, h), wood, M, bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            xa, xb = (-w / 2 - 0.012, -w / 2 + 0.03) if sx < 0 else (w / 2 - 0.03, w / 2 + 0.012)
            ya, yb = (-d / 2 - 0.012, -d / 2 + 0.03) if sy < 0 else (d / 2 - 0.03, d / 2 + 0.012)
            gl.box((xa, ya, 0.0), (xb, yb, h), wood, M)
    for zz in (0.1, h - 0.1):
        g.box((-w / 2 - 0.012, -d / 2 - 0.012, zz - 0.03), (w / 2 + 0.012, d / 2 + 0.012, zz + 0.03), wood, M)
    g.box((-0.38, -0.18, h), (0.0, 0.14, h + 0.07), ledger, M)
    g.box((-0.36, -0.16, h + 0.07), (-0.02, 0.12, h + 0.08), paper, M)
    g.box((0.08, -0.2, h), (0.42, 0.2, h + 0.035), paper, M)
    gl.box((0.1, -0.18, h + 0.035), (0.4, 0.18, h + 0.05), paper, M)
    lo, hi = K._aabb(M, -w / 2, -d / 2, 0.0, w / 2, d / 2, h + 0.08)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def switchboard_desk(name, at, facing, wood=("varnishedWood", "4e3a28"), steel=("paintedTimber", "5a6258"), jack=("castIron"),
                     lamp=("emissive", "ffb060"), book=("leather", "5a3020"), collide=True):
    """Field telephone switchboard on a plank desk: a cabinet with jack panel, drop shutters, cord
    pairs and a headset, plus a log book."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.7, -0.35, 0.72), (0.7, 0.35, 0.76), wood, M, bevel=0.008)
    for sx in (-1, 1):
        g.box((sx * 0.66 - 0.03, -0.3, 0.0), (sx * 0.66 + 0.03, 0.3, 0.72), wood, M)
    gl.box((-0.63, -0.02, 0.15), (0.63, 0.02, 0.2), wood, M)
    g.box((-0.45, -0.32, 0.76), (0.45, 0.02, 1.34), steel, M, bevel=0.008)
    g.box((-0.4, 0.02, 0.9), (0.4, 0.032, 1.3), jack, M)
    for r in range(3):
        for c in range(8):
            gl.box((-0.36 + c * 0.1, 0.032, 1.0 + r * 0.1), (-0.32 + c * 0.1, 0.045, 1.04 + r * 0.1), lamp if (r * 8 + c) % 5 == 0 else BRASS, M)
    g.box((-0.42, 0.02, 0.76), (0.42, 0.25, 0.86), steel, M)
    g.box((0.5, -0.1, 0.76), (0.66, 0.12, 0.79), book, M)
    lo, hi = K._aabb(M, -0.72, -0.37, 0.0, 0.72, 0.37, 1.34)
    return _finish(T, [(tuple(lo), tuple(hi))], collide)


def carriage_remnant(name, center, z, ped_h=0.6, rust=("rustedSteel"), iron=("castIron"), collide=False):
    """What is left of a disappearing carriage on the east pedestal: a rusted racer ring, two
    side frames with their trunnion bearings and a fallen counterweight block (non-interactive decor)."""
    cx, cy = center
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    zt = z + ped_h + 0.03
    annulus(g, cx, cy, zt, zt + 0.08, 0.55, 0.72, rust, n=12)
    for sx in (-1, 1):
        side = [(-0.55, 0.0), (0.55, 0.0), (0.42, 0.62), (0.1, 0.95), (-0.25, 0.9), (-0.5, 0.35)]
        g.prism(side, (cx + sx * 0.42 - 0.04, cy, zt + 0.08), (0, 1, 0), (0, 0, 1), (0.08, 0, 0), rust)
        g.add(K._p_lathe([(0.0, -0.06), (0.14, -0.06), (0.14, 0.06), (0.0, 0.06)], segments=10), iron,
              _tr(cx + sx * 0.42, cy + 0.05, zt + 0.95) @ _ry(math.pi / 2))
    gl.box((cx - 0.38, cy - 0.5, zt + 0.08), (cx + 0.38, cy - 0.42, zt + 0.3), rust)
    g.box((cx + 0.9, cy - 1.6, z), (cx + 1.6, cy - 0.9, z + 0.45), iron, bevel=0.02)
    return _finish(T, [((cx - 0.75, cy - 0.75, z), (cx + 0.75, cy + 0.75, zt + 1.1)), ((cx + 0.9, cy - 1.6, z), (cx + 1.6, cy - 0.9, z + 0.45))],
                   collide)
