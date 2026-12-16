"""fort_point_parts: landmark builders for level_4_fort_point (Civil War brick fort under the bridge).

Kept out of the shared kit on purpose (Phase 4 file slice): masonry walls with arched openings,
segmental vaults, solid granite stair flights, a square-spiral stair tower, heavy plank and ashlar
doors that emit DOOR_ markers like `sotgg_kit.door`, and the ordnance / harbour dressing the four
Fort Point zones need. Everything is Blender Z-up metres and goes through the kit's Geo accumulator,
so normals, UVs, chunks and tiers behave exactly like the kit's own builders.

No-flicker rules followed here (check f in check_level.py):
- wall pieces partition the wall (they abut, never overlap); trims of another material (granite
  rings, sills, string courses, plinths) stand >= 12 mm proud of the face they dress;
- a vault block spans exactly between its walls (abutting faces face opposite ways);
- props stand on the floor with feet or sink 2-5 cm into grade.
"""

import math

from mathutils import Matrix, Vector

import sotgg_kit as K

PROUD = 0.03          # trims stand this far off the face they dress


def _tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def _rz(a):
    return Matrix.Rotation(a, 4, "Z")


def _ry(a):
    return Matrix.Rotation(a, 4, "Y")


def _rx(a):
    return Matrix.Rotation(a, 4, "X")


def arc(cx, cz, r, a0, a1, n):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cz + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


# ============================================================================ walls with openings


class Op:
    """An opening in a wall, in the wall's own coordinates: `a0..a1` along the wall, absolute
    `sill` and `head` heights. kind: 'rect' | 'arch' (semicircular head, springs at head - w/2) |
    'seg' (segmental head of the given `rise`, springs at head - rise). An opening is passable
    (a doorway, cut through the collision too) when its sill is within 5 cm of the wall foot."""

    def __init__(self, a0, a1, sill, head, kind="arch", rise=None, passable=None, ring=True, nav=None):
        self.a0, self.a1, self.sill, self.head, self.kind = float(a0), float(a1), float(sill), float(head), kind
        w = self.a1 - self.a0
        self.rise = w / 2 if kind == "arch" else (rise if rise is not None else w * 0.18) if kind == "seg" else 0.0
        self._passable = passable
        self.ring = ring
        self.nav = nav            # NAV id for a doorway support through the wall (None = no support)

    @property
    def w(self):
        return self.a1 - self.a0

    @property
    def segs(self):
        """Curve resolution scaled to the opening: small windows 6, doorways 8, wide arches 12."""
        return 6 if self.w <= 1.25 else 8 if self.w <= 2.0 else 12

    @property
    def cx(self):
        return (self.a0 + self.a1) / 2

    @property
    def spring(self):
        return self.head - self.rise if self.kind in ("arch", "seg") else self.head

    def passable(self, z0):
        return self._passable if self._passable is not None else self.sill <= z0 + 0.05

    def circle(self):
        """(centre z, radius) of the head curve."""
        hw = self.w / 2
        if self.kind == "arch":
            return self.spring, hw
        R = (hw * hw + self.rise * self.rise) / (2 * self.rise)
        return self.head - R, R

    def head_curve(self, n=12, extra=0.0):
        """Head curve from the left springing to the right springing, radius grown by `extra`."""
        cz, R = self.circle()
        hw = self.w / 2
        th = math.asin(min(1.0, hw / R))
        if self.kind == "arch":
            return arc(self.cx, cz, R + extra, math.pi, 0.0, n)
        return arc(self.cx, cz, R + extra, math.pi / 2 + th, math.pi / 2 - th, n)


def wall_frame(axis, c0):
    """Local (a along the wall, d through it from c0, z) -> world. axis 'x': the wall runs along X,
    its thickness spans Y from c0; axis 'y': it runs along Y and its thickness spans X from c0."""
    if axis == "x":
        return K._axes_frame((0.0, c0, 0.0), (1, 0, 0), (0, 1, 0))
    return K._axes_frame((c0, 0.0, 0.0), (0, 1, 0), (1, 0, 0))


def _intervals(a0, a1, z0, z1, holes):
    """Cut [a0, a1] x [z0, z1] by axis-aligned holes (ha0, ha1, hz0, hz1). Returns merged elementary
    intervals [(u0, u1, [(zs, ze), ...])] of the remaining solid (adjacent intervals with the same
    vertical solids are merged, so a plain stretch of wall stays one box)."""
    cuts = sorted({a0, a1} | {min(max(h[0], a0), a1) for h in holes} | {min(max(h[1], a0), a1) for h in holes})
    out = []
    for u0, u1 in zip(cuts, cuts[1:]):
        if u1 - u0 < 1e-6:
            continue
        um = (u0 + u1) / 2
        cover = sorted((max(h[2], z0), min(h[3], z1)) for h in holes if h[0] < um < h[1])
        solid, cur = [], z0
        for hz0, hz1 in cover:
            if hz0 > cur + 1e-6:
                solid.append((cur, hz0))
            cur = max(cur, hz1)
        if z1 > cur + 1e-6:
            solid.append((cur, z1))
        key = [(round(s, 6), round(e, 6)) for s, e in solid]
        if out and out[-1][3] == key and abs(out[-1][1] - u0) < 1e-6:
            out[-1] = (out[-1][0], u1, out[-1][2], key)
        else:
            out.append((u0, u1, solid, key))
    return [(u0, u1, solid) for u0, u1, solid, _ in out]


def _split_bands(rect, bands, mat):
    """Split (a0, a1, z0, z1) at band tops; bands = [(z_top, material)] from the bottom."""
    a0, a1, z0, z1 = rect
    out, lo = [], z0
    for top, m in bands:
        if top <= lo + 1e-6:
            continue
        hi = min(top, z1)
        if hi > lo + 1e-6:
            out.append(((a0, a1, lo, hi), m))
        lo = hi
        if lo >= z1 - 1e-6:
            return out
    if z1 > lo + 1e-6:
        out.append(((a0, a1, lo, z1), mat))
    return out


def wall(g, axis, a0, a1, c0, c1, z0, z1, mat, ops=(), bands=(), col=None, segs=10, emit_nav=True, thr_mat=("concrete", "aaa69c")):
    """Masonry wall along `axis` from a0 to a1, thickness c0..c1, height z0..z1, cut by `ops`.
    Builds into Geo `g`. Head curves are true soffits (prism faces). `col` = COL_ id prefix: the
    collision is split around passable openings only (windows stay solid), stops at the springing
    of an arched doorway (which must be >= 1.85 m above its sill) and stays 5 cm under a raised
    doorway's sill. A doorway whose sill is at the wall foot gets a 0.3 m granite threshold slab
    (the wall itself has nothing under it). Doorway supports are emitted for openings with `nav`."""
    t = c1 - c0
    M = wall_frame(axis, c0)
    ops = sorted(ops, key=lambda o: (o.a0, o.sill))
    # Openings may stack (an upper doorway over a lower one) or nest (a narrow window over a wide
    # one): the wall is cut into elementary intervals along it; in each, every covering opening
    # removes [sill, head]; arched heads then get their spandrel material back as two prisms.
    for (u0, u1, solid) in _intervals(a0, a1, z0, z1, [(o.a0, o.a1, o.sill, o.head) for o in ops]):
        for zz0, zz1 in solid:
            for (ra0, ra1, rz0, rz1), m in _split_bands((u0, u1, zz0, zz1), bands, mat):
                g.box((ra0, 0.0, rz0), (ra1, t, rz1), m, M)
    for op in ops:
        if op.kind == "rect":
            continue
        s, top = op.spring, op.head
        curve = op.head_curve(op.segs)
        mid = len(curve) // 2
        left = [(op.a0, top), (op.a0, s)] + curve[1:mid + 1] + [(op.cx, top)]
        right = [(op.cx, top)] + curve[mid:-1] + [(op.a1, s), (op.a1, top)]
        if top - s > 1e-4:
            # the spandrels fill [spring, head] around the curve; above the head the interval solids resume
            for poly in (left, right):
                if len({(round(p[0], 6), round(p[1], 6)) for p in poly}) >= 3:
                    g.prism(poly, (0, 0, 0), (1, 0, 0), (0, 0, 1), (0, t, 0), mat, M)
    for op in ops:
        if op.passable(z0) and op.sill <= z0 + 1e-6 and thr_mat is not None:
            g.box((op.a0, 0.0, op.sill - 0.3), (op.a1, t, op.sill), thr_mat, M)
    if col:
        gaps = []
        for op in ops:
            if not op.passable(z0):
                continue
            top = op.spring if op.kind != "rect" else op.head
            if top - op.sill < 1.85:
                raise ValueError(f"{col}: doorway at {op.a0:.2f} clears only {top - op.sill:.2f} m")
            lo_z = op.sill - 0.05 if op.sill - 0.05 > z0 + 0.05 else z0
            gaps.append((op.a0, op.a1, lo_z, top))
        for k, (u0, u1, solid) in enumerate(_intervals(a0, a1, z0, z1, gaps)):
            for j, (zz0, zz1) in enumerate(solid):
                lo, hi = K._aabb(M, u0, 0.0, zz0, u1, t, zz1)
                K.col_box(f"{col}_{k}_{j}", *lo, *hi)
    if emit_nav:
        for op in ops:
            if op.nav and op.passable(z0):
                lo, hi = K._aabb(M, op.a0, 0.0, 0.0, op.a1, t, 0.0)
                K.nav_box(op.nav, lo.x, lo.y, hi.x, hi.y, op.sill)
    return M


def head_infill(g, axis, c_face, inward, ops, depth=0.25, thick=0.06, mat=("paintedTimber", "56604c")):
    """Fill the head of a closed doorway above its leaf (spring to head curve) with a timber
    fanlight board set back like the leaf."""
    M = wall_frame(axis, c_face)
    d0, d1 = (depth, depth + thick) if inward > 0 else (-depth - thick, -depth)
    for op in ops:
        if op.kind == "rect":
            continue
        poly = op.head_curve(op.segs)[::-1]
        g.prism(poly, (0, d0, 0), (1, 0, 0), (0, 0, 1), (0, d1 - d0, 0), mat, M)


def arch_rings(g, axis, c_face, out_sign, ops, mat, width=0.32, depth=PROUD, keystone=True, imposts=True, gd=None):
    """Granite voussoir rings (and keystones / impost blocks, built into `gd`, default `g`) standing
    proud of a wall face. `c_face` = the face coordinate, `out_sign` = +1 if the face looks towards +c."""
    M = wall_frame(axis, c_face)
    d0, d1 = (0.0, depth) if out_sign > 0 else (-depth, 0.0)
    gd = gd or g
    for op in ops:
        if op.kind == "rect" or not op.ring:
            continue
        inner = op.head_curve(op.segs, 0.012)
        outer = op.head_curve(op.segs, width)
        poly = outer + list(reversed(inner))
        g.prism(poly, (0, d0, 0), (1, 0, 0), (0, 0, 1), (0, d1 - d0, 0), mat, M)
        if keystone:
            cz, R = op.circle()
            top = cz + R
            kw = 0.18 + width * 0.25
            gd.prism([(op.cx - kw * 0.7, top - 0.02), (op.cx + kw * 0.7, top - 0.02), (op.cx + kw, top + width + 0.1),
                     (op.cx - kw, top + width + 0.1)], (0, d0 * 1.6 if out_sign < 0 else d0, 0), (1, 0, 0), (0, 0, 1),
                    (0, (d1 - d0) * 1.6, 0), mat, M)
        if imposts:
            s = op.spring
            for a in (op.a0, op.a1):
                sg = -1 if a == op.a0 else 1
                gd.box((a - (width if sg < 0 else 0.0), d0, s - 0.16), (a + (width if sg > 0 else 0.0), d1, s), mat, M)


def sill_trims(g, axis, c_face, out_sign, ops, mat, depth=0.06, height=0.1):
    """Projecting granite sills under windows (not under doorways)."""
    M = wall_frame(axis, c_face)
    d0, d1 = (0.0, depth) if out_sign > 0 else (-depth, 0.0)
    for op in ops:
        if op._passable or op.sill < 0.3:
            continue
        g.box((op.a0 - 0.08, d0, op.sill - height), (op.a1 + 0.08, d1, op.sill), mat, M)


def face_band(g, axis, c_face, out_sign, a0, a1, z0, z1, mat, ops=(), depth=PROUD, gap=0.0):
    """A proud band (plinth, string course, coping) along a face, interrupted where an opening
    crosses the band's height range."""
    M = wall_frame(axis, c_face)
    d0, d1 = (0.0, depth) if out_sign > 0 else (-depth, 0.0)
    cur = a0
    for op in sorted(ops, key=lambda o: o.a0):
        top = op.head
        if op.sill < z1 and top > z0 and op.a1 > a0 and op.a0 < a1:
            if op.a0 - gap > cur + 1e-6:
                g.box((cur, d0, z0), (op.a0 - gap, d1, z1), mat, M)
            cur = max(cur, op.a1 + gap)
    if a1 > cur + 1e-6:
        g.box((cur, d0, z0), (a1, d1, z1), mat, M)


def weather_streaks(g, axis, c_face, out_sign, ops, mat, length=1.5, strength=0.6, cell=0.25, seed=1, proud=0.012, trim=0.1, floor=0.64):
    """Rain streaks under the window sills of a masonry face (docs/11 B3-10), as vertex colour. A wall
    face is a few big quads, so the streaks are a thin grid of the same material standing `proud` m off
    the face (world UVs, so the courses of the wall carry straight on through the strip), darkened by
    a per-corner multiplier that is strongest under the sill, fades down to nothing over `length`, and
    varies from column to column. Only windows (not doorways) with at least 0.4 m of wall between the
    sill trim and `floor` get one. Build into the Laptop Geo: 2 rows x one column per `cell` metres, front and back, about 70 triangles a window."""
    import bmesh
    M = wall_frame(axis, c_face)
    d = out_sign * proud
    n = 0
    for op in sorted(ops, key=lambda o: (o.a0, o.sill)):
        if op._passable or op.sill < 0.3:
            continue
        z_top = op.sill - trim
        z_bot = max(z_top - length, floor)
        if z_top - z_bot < 0.4:
            continue
        a_lo, a_hi = op.a0 - 0.05, op.a1 + 0.05
        nc = max(2, int(round((a_hi - a_lo) / cell)))
        bm = bmesh.new()
        rows = 2
        front = [[bm.verts.new((a_lo + (a_hi - a_lo) * i / nc, d, z_top - (z_top - z_bot) * j / rows)) for i in range(nc + 1)] for j in range(rows + 1)]
        # a closed thin slab, not an open sheet: the checks (and any ray) count a sheet as one crossing and lose
        # track of what is inside the wall behind it. The back lies on the wall face (facing into the wall, so it
        # never fights the face it lies on); recalc_face_normals then orients the closed slab outwards.
        back = [[bm.verts.new((v.co.x, 0.0, v.co.z)) for v in row] for row in front]
        for j in range(rows):
            for i in range(nc):
                bm.faces.new((front[j][i], front[j][i + 1], front[j + 1][i + 1], front[j + 1][i]))
                bm.faces.new((back[j][i], back[j + 1][i], back[j + 1][i + 1], back[j][i + 1]))
        for i in range(nc):
            bm.faces.new((front[0][i], back[0][i], back[0][i + 1], front[0][i + 1]))
            bm.faces.new((front[rows][i], front[rows][i + 1], back[rows][i + 1], back[rows][i]))
        for j in range(rows):
            bm.faces.new((front[j][0], front[j + 1][0], back[j + 1][0], back[j][0]))
            bm.faces.new((front[j][nc], back[j][nc], back[j + 1][nc], front[j + 1][nc]))
        k = n

        def shade(co, _nrm, a_lo=a_lo, a_hi=a_hi, z_top=z_top, z_bot=z_bot, k=k):
            a = co[0] if axis == "x" else co[1]
            t = min(1.0, max(0.0, (z_top - co[2]) / max(1e-6, z_top - z_bot)))
            col = int(round((a - a_lo) / cell))
            h = ((math.sin(col * 12.9898 + k * 78.233 + seed * 3.1) * 43758.5453) % 1.0)
            env = math.sin(math.pi * min(1.0, max(0.0, (a - a_lo) / (a_hi - a_lo)))) ** 0.35
            m = 1.0 - strength * (1.0 - t) ** 1.2 * (0.5 + 0.5 * h) * env
            return (m, m, m)

        g.add(bm, mat, M, color=shade)
        n += 1
    return n


# ============================================================================ vaults


def _cube_uv(co, nrm):
    """The kit's world cube projection (1 UV = 1 m, three.js axes), for the flat faces of a piece whose
    curved faces carry their own UVs."""
    ax = max(range(3), key=lambda i: abs(nrm[i]))
    if ax == 0:
        return (-co[1], co[2])
    if ax == 1:
        return (co[0], co[2])
    return (co[0], -co[1])


def vault_uv(axis, c_lo, c_hi, spring, rise):
    """Explicit-UV function for a vault or rib built in world coordinates (docs/11 B3-4): on the curved
    soffit U runs along the vault axis (the same direction and scale as the courses of the walls it
    springs from) and V is the arc length from the springing, so bricks keep 1 UV = 1 m and the vault
    courses run with the wall courses instead of across them. Flat faces keep the cube projection."""
    hw = (c_hi - c_lo) / 2
    mid = (c_lo + c_hi) / 2
    R = (hw * hw + rise * rise) / (2 * rise)
    zc = spring + rise - R
    th0 = math.asin(min(1.0, hw / R))

    def f(co, nrm):
        if max(abs(nrm[0]), abs(nrm[1]), abs(nrm[2])) > 0.9999:
            return _cube_uv(co, nrm)
        across, along = (co[0] - mid, -co[1]) if axis == "y" else (co[1] - mid, co[0])
        th = math.atan2(across, co[2] - zc)
        return (along, spring + R * (th0 - abs(th)))

    return f


def vault(g, axis, a0, a1, c_lo, c_hi, spring, rise, top, mat, segs=10, course_uv=False):
    """Segmental vault block running along `axis` from a0 to a1, spanning c_lo..c_hi across it:
    the soffit springs at `spring`, rises by `rise`, and the block is filled up to `top`. A rise of
    half the span gives a semicircular barrel. `course_uv=True` (Fort Point) gives the soffit vault_uv()
    UVs; `segs` must then be even (the crown is a vertex). Other levels import this module and keep
    the default cube projection."""
    hw = (c_hi - c_lo) / 2
    cx = (c_lo + c_hi) / 2
    op = Op(c_lo, c_hi, 0.0, spring + rise, kind="arch" if abs(rise - hw) < 1e-6 else "seg", rise=rise)
    curve = op.head_curve(segs)
    mid = len(curve) // 2
    left = [(c_lo, top), (c_lo, spring)] + curve[1:mid + 1] + [(cx, top)]
    right = [(cx, top)] + curve[mid:-1] + [(c_hi, spring), (c_hi, top)]
    if axis == "x":
        origin, A, E = (a0, 0, 0), (0, 1, 0), (a1 - a0, 0, 0)
    else:
        origin, A, E = (0, a0, 0), (1, 0, 0), (0, a1 - a0, 0)
    uv = vault_uv(axis, c_lo, c_hi, spring, rise) if course_uv else None
    for poly in (left, right):
        g.add(K._p_prism(poly, origin, A, (0, 0, 1), E), mat, uv=uv)


def ribs(g, axis, positions, c_lo, c_hi, spring, rise, mat, width=0.36, drop=0.1, segs=10, course_uv=False):
    """Transverse brick or granite ribs under a vault (each `drop` below the soffit)."""
    op = Op(c_lo, c_hi, 0.0, spring + rise, kind="arch" if abs(rise - (c_hi - c_lo) / 2) < 1e-6 else "seg", rise=rise)
    outer = op.head_curve(segs, 0.0)
    inner = op.head_curve(segs, -drop)
    poly = outer + list(reversed(inner))
    uv = vault_uv(axis, c_lo, c_hi, spring, rise) if course_uv else None
    for p in positions:
        if axis == "x":
            piece = K._p_prism(poly, (p - width / 2, 0, 0), (0, 1, 0), (0, 0, 1), (width, 0, 0))
        else:
            piece = K._p_prism(poly, (0, p - width / 2, 0), (1, 0, 0), (0, 0, 1), (0, width, 0))
        g.add(piece, mat, uv=uv)


# ============================================================================ stairs


def flight(g, name, x0, y0, x1, y1, direction, z_base, z_top, n, mat, thick=0.45, nosing=0.025, nav=True, solid_to=None):
    """Solid granite flight over the rectangle, rising towards `direction` from z_base (the floor in
    front of tread 1) to z_top (tread n is flush with the landing it meets). Each step is a block
    `thick` deep under its tread (or down to `solid_to` for steps built on the ground) with a small
    nosing. Emits NAV_<name>_tread_<kk>, tread 1 the lowest."""
    rise = (z_top - z_base) / n
    if rise > K.STEP_MAX + 1e-9:
        raise ValueError(f"{name}: rise {rise:.3f} > {K.STEP_MAX}")
    for k in range(1, n + 1):
        if direction in ("n", "s"):
            L = y1 - y0
            f0, f1 = (k - 1) / n, k / n
            if direction == "n":
                ya, yb = y0 + L * f0, y0 + L * f1
                nose = (ya - nosing, ya)
            else:
                ya, yb = y1 - L * f1, y1 - L * f0
                nose = (yb, yb + nosing)
            xa, xb = x0, x1
        else:
            L = x1 - x0
            f0, f1 = (k - 1) / n, k / n
            if direction == "e":
                xa, xb = x0 + L * f0, x0 + L * f1
                nose = (xa - nosing, xa)
            else:
                xa, xb = x1 - L * f1, x1 - L * f0
                nose = (xb, xb + nosing)
            ya, yb = y0, y1
        zt = z_base + k * rise
        zb = solid_to if solid_to is not None else zt - thick
        g.box((xa, ya, zb), (xb, yb, zt), mat)
        if k > 1 or solid_to is None:
            if direction in ("n", "s"):
                g.box((xa, nose[0], zt - 0.05), (xb, nose[1], zt), mat)
            else:
                g.box((nose[0], ya, zt - 0.05), (nose[1], yb, zt), mat)
        if nav:
            K.nav_box(f"{name}_tread_{k:02d}", xa, ya, xb, yb, zt)
    return rise


CORNERS = ("sw", "se", "ne", "nw")   # counter-clockwise seen from above


def spiral_tower_stair(g, gl, name, x0, y0, x1, y1, z_start, revolutions, start, mat, landing=1.2, steps=6, tier_h=3.6,
                       core_mat=None, core_top=None, solid_first=True):
    """Square-spiral granite stair around a solid core inside the room x0..x1 / y0..y1 (interior).
    Climbs counter-clockwise from the `start` corner landing at z_start; every quarter is a flight of
    `steps` treads (the last flush with the next corner landing), so each revolution rises `tier_h`
    and arrives back over the start corner. Returns {corner: [landing heights]}. Emits NAV_ supports
    for landings and treads, COL_ for the core."""
    L = landing
    rects = {"sw": (x0, y0, x0 + L, y0 + L), "se": (x1 - L, y0, x1, y0 + L), "ne": (x1 - L, y1 - L, x1, y1),
             "nw": (x0, y1 - L, x0 + L, y1)}
    # flights between corner i and i+1 (counter-clockwise): south side runs east, east side north, ...
    sides = {("sw", "se"): ((x0 + L, y0, x1 - L, y1 - (y1 - y0) + L), "e"),
             ("se", "ne"): ((x1 - L, y0 + L, x1, y1 - L), "n"),
             ("ne", "nw"): ((x0 + L, y1 - L, x1 - L, y1), "w"),
             ("nw", "sw"): ((x0, y0 + L, x0 + L, y1 - L), "s")}
    q = tier_h / 4
    idx = CORNERS.index(start)
    heights = {c: [] for c in CORNERS}
    z = z_start
    for qn in range(revolutions * 4 + 1):
        c = CORNERS[(idx + qn) % 4]
        lx0, ly0, lx1, ly1 = rects[c]
        lid = f"{name}_{c}_{qn // 4}{qn % 4}"
        g.box((lx0, ly0, z - 0.45), (lx1, ly1, z), mat)
        K.nav_box(lid, lx0, ly0, lx1, ly1, z)
        heights[c].append(round(z, 4))
        if qn == revolutions * 4:
            break
        nxt = CORNERS[(idx + qn + 1) % 4]
        (fx0, fy0, fx1, fy1), d = sides[(c, nxt)]
        # the first revolution is built solid down to the tower floor (a masonry newel wall around the
        # entry landing); higher flights show a stepped soffit
        flight(g, f"{name}_f{qn:02d}", fx0, fy0, fx1, fy1, d, z, z + q, steps, mat, thick=0.42,
               solid_to=(z_start - 0.45) if (solid_first and qn < 4) else None)
        z += q
    # solid core
    cm = core_mat or mat
    top = core_top if core_top is not None else z + 2.4
    g.box((x0 + L, y0 + L, z_start - 0.5), (x1 - L, y1 - L, top), cm)
    K.col_box(f"{name}_core", x0 + L, y0 + L, z_start - 0.5, x1 - L, y1 - L, top)
    return heights


# ============================================================================ doors (DOOR_ markers like sotgg_kit.door)


def _door_marker(obj, door_id, from_zone, to_zone, open_yaw, hotspot=None, starts_open=False):
    obj["sotgg_door_id"] = door_id
    obj["sotgg_from_zone"] = from_zone
    obj["sotgg_to_zone"] = to_zone or from_zone
    obj["sotgg_motion"] = "hinged"
    obj["sotgg_open_yaw"] = open_yaw
    if hotspot:
        obj["sotgg_transition_hotspot"] = hotspot
    obj["sotgg_starts_open"] = bool(starts_open)
    obj["sotgg_solid_id"] = f"door_{door_id}"
    return obj


def _leaf_frame(hinge, along, into):
    """World matrix at the hinge pin: local +X runs along the leaf (towards the latch side), local +Y
    points into the side the leaf swings to. Returns (matrix, open_yaw)."""
    A = Vector((along[0], along[1], 0.0)).normalized()
    I = Vector((into[0], into[1], 0.0)).normalized()
    left = Vector((-A.y, A.x, 0.0))
    yaw = math.atan2(A.y, A.x)
    open_yaw = math.pi / 2 if left.dot(I) > 0 else -math.pi / 2
    mw = _tr(*hinge) @ _rz(yaw)
    return mw, open_yaw, left.dot(I) > 0


def plank_leaf(g, width, height, thick, wood, iron, studs=None, ring=True):
    """Ledged oak leaf with iron strap hinges, optional studs (Laptop Geo `studs`) and a ring pull, in
    leaf space: x 0..width from the hinge, y 0..thick, the y = thick face towards the swing side."""
    y0, y1 = 0.0, thick
    nb = max(3, int(round(width / 0.16)))
    bw = width / nb
    for i in range(nb):
        x = i * bw
        g.box((x + 0.003, y0, 0.0), (x + bw - 0.003, y1, height), wood)
    # ledges on the back face (the side the leaf does not swing to)
    for zz in (0.25, height * 0.5, height - 0.35):
        g.box((0.04, y0 - 0.035, zz - 0.07), (width - 0.04, y0, zz + 0.07), wood)
    # iron strap hinges on the swing face
    for zz in (0.32, height - 0.45):
        g.box((-0.02, y1, zz - 0.04), (width * 0.82, y1 + 0.012, zz + 0.04), iron)
    if ring:
        rx, rz = width - 0.18, height * 0.48
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.012), (0.0, 0.016)], (0, 0, 0), iron, segments=8,
                M=_tr(rx, y1, rz) @ _rx(-math.pi / 2))
        g.lathe([(0.06, 0.0), (0.085, 0.0), (0.085, 0.016), (0.06, 0.016)], (0, 0, 0), iron, segments=10,
                M=_tr(rx, y1 + 0.016, rz - 0.07) @ _rx(-math.pi / 2))
    if studs is not None:
        for zz in (0.32, height - 0.45):
            for k in range(6):
                x = 0.06 + k * (width * 0.76 / 5)
                studs.box((x - 0.02, y1 + 0.012, zz - 0.02), (x + 0.02, y1 + 0.024, zz + 0.02), iron)


DOOR_SET_BACK = 0.2   # a door leaf stands this far behind the face it swings from (docs/11 B3-7)
LINTEL_H = 0.25       # granite lintel height over a doorway


def door_surround(name, hinge, along, into, width, height, jamb=(0.22, 0.22), lintel=LINTEL_H, proud=0.05, stone=("concrete", "938f86")):
    """Static granite surround of a doorway on the face the leaf swings from: a lintel `lintel` high
    across the head and a jamb course either side (`jamb` = (hinge side, latch side) widths: a
    doorway near a return wall gets a narrower jamb so the stone never runs into that wall), standing
    `proud` off the wall so the DOOR_SET_BACK reveal between the face and the leaf reads as a shadowed
    recess, not a flush sheet. Built in the current chunk; no collision (the doorway solid already
    fills the opening)."""
    mw, _, _ = _leaf_frame(hinge, along, into)
    jh, jl = jamb
    g = K.Geo()
    g.box((-jh, 0.0, 0.0), (0.0, proud, height + lintel), stone, mw)
    g.box((width, 0.0, 0.0), (width + jl, proud, height + lintel), stone, mw)
    g.box((0.0, 0.0, height), (width, proud, height + lintel), stone, mw)
    # courses: joints cut into the jambs as proud blocks every 0.45 m
    for k in range(int(height / 0.45)):
        z0 = 0.45 * k + 0.22
        for x0, x1, w in ((-jh - 0.03, 0.0, jh), (width, width + jl + 0.03, jl)):
            if w > 0.15:
                g.box((x0, 0.0, z0), (x1, proud + 0.012, z0 + 0.22), stone, mw, bevel=0.01, segments=1)
    return g.build(name)


def plank_door(door_id, hinge, along, into, width, height, wall_span, from_zone, to_zone, hotspot=None, thick=0.08,
               wood=("varnishedWood", "6a4a32"), iron="castIron", starts_open=False, jamb=(0.22, 0.22)):
    """Interactive plank door. `hinge` = pin at floor level on the face of the swing side, `along` =
    direction from the hinge to the latch jamb, `into` = the side it swings to. `wall_span` = (lo, hi)
    world corners of the doorway solid (the opening through the whole wall). The leaf is set
    DOOR_SET_BACK into the wall and framed by a granite lintel and jambs (door_surround); the door
    solid is the whole doorway and travels with the leaf's door id."""
    mw, open_yaw, _ = _leaf_frame(hinge, along, into)
    g = K.Geo()
    plank_leaf(g, width, height, thick, wood, iron)
    # the leaf sits in the depth of the doorway, DOOR_SET_BACK inside the face it swings from: its straps
    # and ring pull (32 mm proud of the boards) stay inside the reveal and nothing lies on the wall face
    obj = g.build(f"DOOR_{door_id}", matrix_world=mw @ _tr(0.0, -thick - DOOR_SET_BACK, 0.012))
    _door_marker(obj, door_id, from_zone, to_zone, open_yaw, hotspot, starts_open)
    K.col_box(f"door_{door_id}", *wall_span[0], *wall_span[1])
    door_surround(f"{door_id}_surround", hinge, along, into, width, height + 0.02, jamb=jamb)
    return obj


def static_plank_leaf(name, hinge, along, into, width, height, open_deg=0.0, thick=0.08, wood=("varnishedWood", "6a4a32"),
                      iron="castIron", tier_level=None, collide=True):
    """A non-interactive plank leaf merged into the static mesh (a locked store door, a gate thrown open)."""
    mw, open_yaw, _ = _leaf_frame(hinge, along, into)
    if open_deg:
        mw = mw @ _rz(math.copysign(math.radians(open_deg), open_yaw))
    g = K.Geo()
    plank_leaf(g, width, height, thick, wood, iron)
    M = mw @ _tr(0.0, -thick - 0.04, 0.012)
    obj = g.build(name, tier=tier_level, matrix_world=M)
    if collide and not open_deg:
        lo, hi = K._aabb(M, 0.0, -0.04, 0.0, width, thick + 0.04, height)
        K.col_box(name, *lo, *hi)
    return obj


def ashlar_door(door_id, hinge, along, into, width, height, thick, wall_span, from_zone, to_zone, hotspot, stone, bronze, mark,
                mark_shade=None):
    """The counterscarp entrance: a granite ashlar facing block pivoting on bronze trunnions at one
    jamb, with a chiselled margin and the carved compass-rose mason's mark the Columbiad sight finds.
    `mark_shade` = (disc, points) vertex-colour multipliers, for a mark carved in the block's own
    stone (it then reads by relief and tone, with no extra draw call)."""
    mw, open_yaw, _ = _leaf_frame(hinge, along, into)
    g = K.Geo()
    # leaf space: x 0..width from the pivot, y -thick..0; the y = -thick face is the courtyard face
    g.box((0.006, -thick + 0.02, 0.006), (width - 0.006, -0.004, height), stone, bevel=0.02, segments=1)
    # drafted margin: the dressed face panel stands 20 mm proud of the block, inset 60 mm
    g.box((0.07, -thick, 0.07), (width - 0.07, -thick + 0.02, height - 0.07), stone, bevel=0.008, segments=1)
    # carved mason's mark: a compass-rose medallion standing proud of the panel
    cx, cz = width / 2, 1.25
    y_face = -thick
    disc, points = (None, None) if mark_shade is None else ((mark_shade[0],) * 3, (mark_shade[1],) * 3)
    g.lathe([(0.0, 0.0), (0.24, 0.0), (0.24, 0.02), (0.2, 0.03), (0.0, 0.034)], (0, 0, 0), mark, segments=16,
            M=_tr(cx, y_face, cz) @ _rx(math.pi / 2), color=disc)
    for k in range(4):
        R = _tr(cx, y_face - 0.034, cz) @ Matrix.Rotation(k * math.pi / 2, 4, "Y")
        g.prism([(0.0, 0.0), (0.04, 0.0), (0.0, 0.3)], (0, 0, 0), (1, 0, 0), (0, 0, 1), (0, -0.014, 0), mark, M=R, color=points)
        g.prism([(-0.04, 0.0), (0.0, 0.0), (0.0, 0.3)], (0, 0, 0), (1, 0, 0), (0, 0, 1), (0, -0.014, 0), mark, M=R, color=points)
    # bronze trunnion pins top and bottom at the pivot
    for zz, h in ((-0.002, 0.12), (height - 0.118, 0.12)):
        g.lathe([(0.0, 0.0), (0.07, 0.0), (0.07, h), (0.0, h)], (0.07, -thick / 2, zz), bronze, segments=10)
    obj = g.build(f"DOOR_{door_id}", matrix_world=mw)
    _door_marker(obj, door_id, from_zone, to_zone, open_yaw, hotspot, False)
    K.col_box(f"door_{door_id}", *wall_span[0], *wall_span[1])
    return obj


# ============================================================================ lights and fittings


def wall_lantern(T, at, facing, iron="castIron", glass_hex="ffc98a", reach=0.32, bracket=True, glass=None):
    """Iron wall lantern on a scroll bracket. `at` = point on the wall face at lantern height. Returns
    the lamp centre for a marker light. `glass` = glass material (default always-on emissive; outdoor
    lanterns pass ("lamp", hex), which is dim by day)."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    g.box((-0.08, 0.0, -0.18), (0.08, 0.025, 0.12), iron, M)                   # back plate
    g.box((-0.018, 0.0, 0.05), (0.018, reach, 0.09), iron, M)                   # arm
    gl.box((-0.012, 0.0, -0.12), (0.012, reach * 0.7, -0.09), iron, M @ _tr(0, 0, 0) @ _rx(0.45))
    cy = reach + 0.02
    g.box((-0.1, cy - 0.1, -0.22), (0.1, cy + 0.1, -0.2), iron, M)              # base plate
    g.box((-0.085, cy - 0.085, -0.2), (0.085, cy + 0.085, 0.06), glass or f"emissive:{glass_hex}", M)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.box((sx * 0.09 - 0.01, cy + sy * 0.09 - 0.01, -0.2), (sx * 0.09 + 0.01, cy + sy * 0.09 + 0.01, 0.06), iron, M)
    g.lathe([(0.13, 0.0), (0.0, 0.14)], (0, cy, 0.06), iron, segments=4, M=M, phase=math.pi / 4)
    g.lathe([(0.0, 0.0), (0.02, 0.0), (0.0, 0.06)], (0, cy, 0.19), iron, segments=4, M=M)
    c = M @ Vector((0.0, cy, -0.07))
    return (c.x, c.y, c.z)


def hanging_lantern(T, ceiling_at, drop, iron="castIron", glass_hex="ffc98a", size=0.2, glass=None):
    """Ship's-style iron lantern on a chain from a vault or beam. Returns the lamp centre."""
    g, gl = T["mobile"], T["laptop"]
    x, y, z = ceiling_at
    zc = z - drop
    g.box((x - 0.01, y - 0.01, zc + size * 1.4), (x + 0.01, y + 0.01, z + 0.05), iron)          # chain (Mobile rod)
    s = size / 2
    g.box((x - s - 0.02, y - s - 0.02, zc - size * 0.7), (x + s + 0.02, y + s + 0.02, zc - size * 0.6), iron)
    g.lathe([(0.0, 0.0), (s * 0.9, 0.0), (s * 0.9, size * 1.25), (0.0, size * 1.25)], (x, y, zc - size * 0.6),
            glass or f"emissive:{glass_hex}", segments=6)
    for k in range(6):
        a = k * math.pi / 3
        px, py = x + math.cos(a) * s, y + math.sin(a) * s
        g.box((px - 0.008, py - 0.008, zc - size * 0.6), (px + 0.008, py + 0.008, zc + size * 0.65), iron)
    g.lathe([(s * 1.25, 0.0), (s * 0.3, size * 0.5), (0.0, size * 0.55)], (x, y, zc + size * 0.65), iron, segments=6)
    gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.04), (0.0, 0.05)], (x, y, zc + size * 1.2), iron, segments=6)
    return (x, y, zc)


def lamp_post(T, at, height=3.4, iron="castIron", glass_hex="ffc98a", base_mat=None, collide=True, name=None, glass=None):
    """Cast-iron lamp standard with a four-sided lantern. Returns the lamp centre. Outdoor lamps pass
    glass=("lamp", hex) (lamp glass, dim by day)."""
    g, gl = T["mobile"], T["laptop"]
    x, y, z = at
    g.lathe([(0.0, 0.0), (0.18, 0.0), (0.17, 0.08), (0.12, 0.12), (0.1, 0.5), (0.065, 0.62), (0.06, height - 0.45),
             (0.08, height - 0.38), (0.0, height - 0.36)], (x, y, z - 0.03), iron, segments=8)
    zc = z + height - 0.1
    g.box((x - 0.17, y - 0.17, zc - 0.3), (x + 0.17, y + 0.17, zc - 0.27), iron)
    g.box((x - 0.14, y - 0.14, zc - 0.27), (x + 0.14, y + 0.14, zc + 0.12), glass or f"emissive:{glass_hex}")
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.box((x + sx * 0.15 - 0.012, y + sy * 0.15 - 0.012, zc - 0.27), (x + sx * 0.15 + 0.012, y + sy * 0.15 + 0.012, zc + 0.12), iron)
    g.lathe([(0.21, 0.0), (0.0, 0.2)], (x, y, zc + 0.12), iron, segments=4, phase=math.pi / 4)
    gl.lathe([(0.0, 0.0), (0.025, 0.0), (0.0, 0.1)], (x, y, zc + 0.32), iron, segments=4)
    for k in range(2):
        a = k * math.pi
        gl.box((x - 0.25 if k == 0 else x + 0.06, y - 0.012, z + height - 0.62), (x - 0.06 if k == 0 else x + 0.25, y + 0.012, z + height - 0.6), iron)
    if collide and name:
        K.col_box(name, x - 0.18, y - 0.18, z, x + 0.18, y + 0.18, z + height)
    return (x, y, zc - 0.06)


# ============================================================================ ordnance and fort dressing


def cannonball_pyramid(T, at, layers=5, r=0.11, iron="castIron", base=("varnishedWood", "5a4030"), brass="brass", frame=True,
                       col_trim_s=0.0):
    """Square-based pyramid of round shot on a timber shot-frame with a brass corner plate. Mobile shows
    only the balls on the outside of each layer (the ones you can see). `col_trim_s` pulls the solid's
    south (-Y) face in by that much, so a point on the front balls is not buried in it."""
    g, gl = T["mobile"], T["laptop"]
    x, y, z = at
    n0 = layers
    side = n0 * 2 * r
    zb = z + 0.12
    if frame:
        g.box((x - side / 2 - 0.1, y - side / 2 - 0.1, z - 0.02), (x + side / 2 + 0.1, y + side / 2 + 0.1, zb), base, bevel=0.01, segments=1)
        gl.box((x - side / 2 - 0.12, y - side / 2 - 0.12, zb - 0.03), (x - side / 2 + 0.06, y - side / 2 + 0.06, zb + 0.012), brass)
    prof = [(0.0, -r), (r * 0.72, -r * 0.7), (r, 0.0), (r * 0.72, r * 0.7), (0.0, r)]
    for L in range(layers):
        n = n0 - L
        zc = zb + r + L * r * math.sqrt(2)
        off = -(n - 1) * r
        for i in range(n):
            for j in range(n):
                if not (i in (0, n - 1) or j in (0, n - 1)):
                    continue            # hidden inside the pile
                cx, cy = x + off + 2 * r * i, y + off + 2 * r * j
                g.lathe([(pr, pz + zc) for pr, pz in prof], (cx, cy, 0), iron, segments=6)
    T.cols.append(((x - side / 2 - 0.1, y - side / 2 - 0.1 + col_trim_s, z), (x + side / 2 + 0.1, y + side / 2 + 0.1, zb + layers * r * 1.5)))


def columbiad(T, pivot, facing_deg, iron="castIron", wood=("varnishedWood", "5a4030"), brass="brass", rail=True, rail_r=2.8,
              elevation_deg=6.0, barrel_len=2.7, name="columbiad", body=True):
    """A 10-inch Columbiad on a centre-pintle iron barbette carriage: tapered bottle-shaped barrel with
    cascabel and trunnions, two iron cheek frames on a chassis with traverse wheels, and an iron
    traverse rail circle let into the deck around the pintle. `facing_deg` = muzzle direction (degrees
    from +Y, counter-clockwise). Emits one COL_ for the carriage. `body=False` lays the traverse rails
    only (no gun and no solids): the caller builds the gun itself."""
    g, gl = T["mobile"], T["laptop"]
    px, py, pz = pivot
    yaw = math.radians(facing_deg)
    M = _tr(px, py, pz) @ _rz(yaw)
    # traverse rails: inner pintle ring and the outer wheel circle (flat iron bands 12 mm proud of the deck)
    if rail:
        for rr, w in ((0.45, 0.16), (rail_r, 0.12)):
            n = 20 if rr > 1 else 8
            pts_o = [(math.cos(2 * math.pi * i / n) * (rr + w / 2), math.sin(2 * math.pi * i / n) * (rr + w / 2)) for i in range(n)]
            pts_i = [(math.cos(2 * math.pi * i / n) * (rr - w / 2), math.sin(2 * math.pi * i / n) * (rr - w / 2)) for i in range(n)]
            for i in range(n):
                j = (i + 1) % n
                quad = [pts_i[i], pts_o[i], pts_o[j], pts_i[j]]
                g.prism(quad, (px, py, pz - 0.02), (1, 0, 0), (0, 1, 0), (0, 0, 0.03), iron)
    if not body:
        return
    # chassis: two long iron rails from the pintle back to the traverse wheels
    for sx in (-0.42, 0.42):
        g.box((sx - 0.07, -rail_r - 0.05, 0.12), (sx + 0.07, 0.35, 0.32), iron, M, bevel=0.01, segments=1)
    g.box((-0.5, -0.25, 0.1), (0.5, 0.25, 0.34), iron, M)                                     # pintle transom
    g.box((-0.5, -rail_r + 0.1, 0.12), (0.5, -rail_r + 0.35, 0.32), iron, M)                  # rear transom
    for sx in (-0.42, 0.42):                                                                   # traverse wheels
        g.lathe([(0.0, -0.05), (0.13, -0.05), (0.13, 0.05), (0.0, 0.05)], (0, 0, 0), iron, segments=10,
                M=M @ _tr(sx, -rail_r, 0.13) @ _ry(math.pi / 2))
    # top carriage: two triangular cheek frames with the trunnion beds
    th = 1.45
    for sx in (-0.36, 0.36):
        g.prism([(-1.7, 0.32), (0.25, 0.32), (0.05, th + 0.05), (-0.35, th + 0.05)], (sx - 0.05, 0, 0), (0, 1, 0), (0, 0, 1),
                (0.1, 0, 0), iron, M)
        gl.box((sx - 0.06, -1.6, 0.32), (sx + 0.06, -1.45, 0.62), iron, M)                   # elevating gear block
    gl.lathe([(0.0, -0.36), (0.2, -0.36), (0.2, -0.32), (0.05, -0.3), (0.05, 0.3), (0.2, 0.32), (0.2, 0.36), (0.0, 0.36)],
             (0, 0, 0), iron, segments=12, M=M @ _tr(0.0, -1.5, 0.55) @ _ry(math.pi / 2))      # elevating screw wheel
    # barrel: bottle-shaped lathe along local +Y, elevated about the trunnion axis
    E = M @ _tr(0.0, -0.15, th) @ _rx(math.radians(elevation_deg)) @ _rx(-math.pi / 2)
    L = barrel_len
    prof = [(0.0, 1.05), (0.12, 1.05), (0.18, 0.98), (0.3, 0.9), (0.38, 0.75), (0.42, 0.5), (0.42, 0.0), (0.36, -0.9),
            (0.27, -L + 0.85), (0.24, -L + 0.3), (0.26, -L + 0.18), (0.26, -L + 0.06), (0.2, -L), (0.13, -L), (0.13, -L + 0.4),
            (0.0, -L + 0.4)]
    # the profile runs from the breech (+) to the muzzle (-); flip so the muzzle points along +Y
    prof = [(r_, -zz) for r_, zz in prof]
    g.lathe(prof, (0, 0, 0), iron, segments=10, M=E)
    g.lathe([(0.0, 1.05), (0.1, 1.08), (0.12, 1.2), (0.07, 1.32), (0.0, 1.35)], (0, 0, 0), iron, segments=8, M=E @ _rx(math.pi))
    # trunnions
    g.lathe([(0.0, -0.62), (0.11, -0.62), (0.11, 0.62), (0.0, 0.62)], (0, 0, 0), iron, segments=8,
            M=M @ _tr(0.0, -0.15, th) @ _ry(math.pi / 2))
    # brass sight and elevation scale (Laptop)
    gl.box((-0.03, -0.75, th + 0.4), (0.03, -0.55, th + 0.5), brass, M)
    gl.prism([(0.0, 0.0), (0.5, 0.0), (0.0, 0.5)], (0.42, -0.6, th - 0.3), (0, -1, 0), (0, 0, 1), (0.012, 0, 0), brass, M)
    # solid for the carriage and barrel; the low chassis rails out to the wheels stay walk-over (0.3 m)
    # (the rail rings are sunk flush: their tops are 0.01 m over the paving, so they need no step support)
    # COL_<name>_carriage: 1.1 x 2.4 x 1.2 m, yawed with the gun (AABB of the yawed box), from the
    # pintle transom back to the rear transom; COL_<name>_barrel: the bottle barrel forward of the
    # carriage, up to 2.2 m (the muzzle is above the capsule's head room).
    lo, hi = K._aabb(M, -0.55, -1.5, 0.0, 0.55, 0.9, 1.2)
    K.col_box(f"{name}_carriage", *lo, *hi)
    lo, hi = K._aabb(M, -0.45, 0.9, 0.0, 0.45, barrel_len - 0.15, 2.2)
    K.col_box(f"{name}_barrel", *lo, *hi)


KEG_SEGS_MOBILE, KEG_SEGS_LAPTOP = 8, 14
KEG_COVER = 1.0 / math.cos(math.pi / KEG_SEGS_LAPTOP)    # a 14-gon with this circumradius lies outside the 8-gon it covers


def powder_keg(g, center, r=0.26, h=0.62, wood=("varnishedWood", "6a4a30"), hoop="copper", lying=False, segments=KEG_SEGS_MOBILE, gl=None, stave_uv=False):
    """Copper-hooped powder keg (bulged staves, three hoops, head). `stave_uv=True` wraps the staves at
    world scale (1 UV = 1 m: U is the arc length round the keg, V the height), so the grain is the size
    of real oak staves. `g` carries the 8-sided keg every tier draws; `gl` (the Laptop Geo) adds a
    14-sided shell and hoops over it, so Laptop and Ultra read round and Mobile keeps 8 sides."""
    x, y, z = center
    M = _tr(x, y, z) if not lying else _tr(x, y, z + r) @ _ry(math.pi / 2) @ _tr(0, 0, -h / 2)
    for tgt, seg, grow in ((g, segments, 1.0), (gl, KEG_SEGS_LAPTOP, KEG_COVER)):
        if tgt is None:
            continue
        rr0 = r * grow
        prof = [(0.0, 0.0), (rr0 * 0.86, 0.0), (rr0, h * 0.5), (rr0 * 0.86, h), (0.0, h)]
        tgt.lathe(prof, (0, 0, 0), wood, segments=seg, M=M, uv=K.uv_cylinder(r) if stave_uv else None)
        for hz, rr in ((0.06, r * 0.9), (h * 0.5, r * 1.012), (h - 0.06, r * 0.9)):
            rr *= grow if tgt is gl else 1.0
            tgt.lathe([(0.0, hz - 0.025), (rr + 0.012, hz - 0.025), (rr + 0.012, hz + 0.025), (0.0, hz + 0.025)], (0, 0, 0), hoop,
                      segments=seg, M=M)


def keg_rack(T, name, x0, y0, x1, y1, z, wood=("varnishedWood", "6a4a30"), hoop="copper", tiers=2, along="y", round_kegs=False):
    """Timber gantry rack (two tiers) of powder kegs lying on their sides; Mobile keeps every keg on the
    lower tier, Laptop fills the upper tier. `round_kegs=True` (Fort Point): Laptop and Ultra draw 14-sided
    staves (a shell over the Mobile 8-sided keg on the lower tier, 14-sided kegs on the upper tier)
    with world-scale stave UVs; other levels import this module and keep 8 sides."""
    g, gl = T["mobile"], T["laptop"]
    for px in (x0 + 0.03, x1 - 0.03):
        for py in (y0 + 0.03, y1 - 0.03):
            g.box((px - 0.04, py - 0.04, z), (px + 0.04, py + 0.04, z + 1.55), wood)
    L = (y1 - y0) if along == "y" else (x1 - x0)
    n = max(1, int(L // 0.7))
    for ti in range(tiers):
        zz = z + 0.18 + ti * 0.72
        g.box((x0, y0, zz - 0.06), (x1, y1, zz), wood)
        for k in range(n):
            f = (k + 0.5) / n
            if along == "y":
                cx, cy = (x0 + x1) / 2, y0 + L * f
                M = _tr(cx, cy, zz + 0.26) @ _ry(math.pi / 2) @ _tr(0, 0, -0.31)
            else:
                cx, cy = x0 + L * f, (y0 + y1) / 2
                M = _tr(cx, cy, zz + 0.26) @ _rx(math.pi / 2) @ _tr(0, 0, -0.31)
            tgt = g if ti == 0 else gl
            r, h = 0.25, 0.62
            if round_kegs:
                # (target, sides, radius growth): the lower tier keeps its 8-sided keg for Mobile
                pieces = [(tgt, 8, 1.0)] + ([(gl, KEG_SEGS_LAPTOP, KEG_COVER)] if ti == 0 else [])
                if ti > 0:
                    pieces = [(gl, KEG_SEGS_LAPTOP, 1.0)]
            else:
                pieces = [(tgt, 8, 1.0)]
            for dst, seg, grow in pieces:
                rg = r * grow
                dst.lathe([(0.0, 0.0), (rg * 0.86, 0.0), (rg, h * 0.5), (rg * 0.86, h), (0.0, h)], (0, 0, 0), wood, segments=seg, M=M,
                          uv=K.uv_cylinder(r) if round_kegs else None)
                for hz, rr in ((0.07, r * 0.9), (h - 0.07, r * 0.9)):
                    rr *= grow
                    dst.lathe([(0.0, hz - 0.02), (rr + 0.012, hz - 0.02), (rr + 0.012, hz + 0.02), (0.0, hz + 0.02)], (0, 0, 0), hoop,
                              segments=seg, M=M)
    T.cols.append(((x0 - 0.06, y0 - 0.06, z), (x1 + 0.06, y1 + 0.06, z + 1.6)))


def workbench_copper(T, at, facing, wood=("varnishedWood", "6a4a30"), copper="copper", iron="castIron", size=(1.8, 1.0), height=0.96,
                     dressing=True):
    """Non-sparking cartridge bench: closed timber carcass with drawers, a copper-sheathed top with an
    upstand, a sponge-ramrod and worm hook laid on it, and a shot canister. `dressing=False` leaves
    the top bare (the caller lays its own, story-gated, things on it)."""
    g, gl = T["mobile"], T["laptop"]
    w, d = size
    M = K.frame(at, facing)
    g.box((-w / 2 + 0.04, -d / 2 + 0.04, 0.0), (w / 2 - 0.04, d / 2 - 0.06, 0.1), wood, M)
    g.box((-w / 2, -d / 2, 0.1), (w / 2, d / 2, height - 0.05), wood, M, bevel=0.01, segments=1)
    for k in range(3):
        x0 = -w / 2 + 0.08 + k * (w - 0.16) / 3
        g.box((x0 + 0.02, -d / 2 - 0.016, height - 0.36), (x0 + (w - 0.16) / 3 - 0.02, -d / 2, height - 0.12), wood, M)
        gl.box((x0 + (w - 0.16) / 6 - 0.04, -d / 2 - 0.04, height - 0.26), (x0 + (w - 0.16) / 6 + 0.04, -d / 2 - 0.016, height - 0.22), copper, M)
    g.box((-w / 2 - 0.03, -d / 2 - 0.03, height - 0.05), (w / 2 + 0.03, d / 2 + 0.03, height), copper, M)
    g.box((-w / 2 - 0.03, d / 2 - 0.02, height), (w / 2 + 0.03, d / 2 + 0.03, height + 0.12), copper, M)
    if dressing:
        # ramrod with sponge head and worm hook, and the iron shot canister
        g.lathe([(0.0, 0.0), (0.028, 0.0), (0.028, 2.0), (0.0, 2.0)], (0, 0, 0), wood, segments=6,
                M=M @ _tr(-1.0, -0.1, height + 0.03) @ _ry(math.pi / 2))
        g.lathe([(0.0, 0.0), (0.07, 0.0), (0.07, 0.22), (0.0, 0.22)], (0, 0, 0), ("linen", "8a7a62"), segments=8,
                M=M @ _tr(1.0, -0.1, height + 0.03) @ _ry(math.pi / 2))
        gl.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, 0.18), (0.0, 0.18)], (0, 0, 0), iron, segments=5,
                 M=M @ _tr(-1.0, -0.1, height + 0.03) @ _ry(-math.pi / 2))
        g.lathe([(0.0, 0.0), (0.14, 0.0), (0.14, 0.3), (0.12, 0.32), (0.0, 0.32)], (-0.45, 0.25, height), iron, segments=10, M=M)
    lo, hi = K._aabb(M, -w / 2 - 0.03, -d / 2 - 0.03, 0.0, w / 2 + 0.03, d / 2 + 0.03, height + 0.12)
    T.cols.append((tuple(lo), tuple(hi)))


def quoin_cart(T, at, facing, wood=("varnishedWood", "7a5638"), iron="castIron", wedges=("varnishedWood", "a07a50")):
    """Two-wheeled ordnance hand cart with a slatted tray; the graded oak elevation quoins on it are a
    React prop (they disappear when picked up), so the tray is left bare apart from a chock."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    g.box((-0.55, -0.4, 0.42), (0.55, 0.4, 0.5), wood, M)
    for sx in (-0.55, 0.5):
        g.box((sx, -0.4, 0.5), (sx + 0.05, 0.4, 0.68), wood, M)
    for sy in (-0.4, 0.35):
        g.box((-0.55, sy, 0.5), (0.55, sy + 0.05, 0.68), wood, M)
    for sx in (-0.62, 0.62):
        g.lathe([(0.0, -0.04), (0.36, -0.04), (0.36, 0.04), (0.0, 0.04)], (0, 0, 0), wood, segments=12,
                M=M @ _tr(sx, 0.0, 0.36) @ _ry(math.pi / 2))
        g.lathe([(0.33, -0.055), (0.375, -0.055), (0.375, 0.055), (0.33, 0.055)], (0, 0, 0), iron, segments=12,
                M=M @ _tr(sx, 0.0, 0.36) @ _ry(math.pi / 2))
    g.box((-0.7, -0.03, 0.33), (0.7, 0.03, 0.39), iron, M)
    for sx in (-0.3, 0.3):
        g.box((sx - 0.03, 0.4, 0.45), (sx + 0.03, 1.25, 0.5), wood, M)                     # handles
    g.box((-0.3, 1.1, 0.0), (-0.24, 1.16, 0.47), wood, M)                                   # prop leg
    g.box((0.24, 1.1, 0.0), (0.3, 1.16, 0.47), wood, M)
    lo, hi = K._aabb(M, -0.7, -0.45, 0.0, 0.7, 1.3, 0.75)
    T.cols.append((tuple(lo), tuple(hi)))


def quoin_rack(T, at, facing, wood=("varnishedWood", "6a4a30")):
    """Wall rack with graded slots for elevation quoins (the quoins themselves are React props)."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    g.box((-0.7, 0.0, 0.0), (0.7, 0.55, 0.06), wood, M)
    for sx in (-0.7, 0.64):
        g.box((sx, 0.0, 0.0), (sx + 0.06, 0.55, 1.1), wood, M)
    for zz in (0.5, 1.04):
        g.box((-0.7, 0.0, zz), (0.7, 0.55, zz + 0.06), wood, M)
    g.box((-0.7, 0.0, 0.0), (0.7, 0.03, 1.1), wood, M)
    for k in range(1, 5):
        gl.box((-0.7 + k * 0.28 - 0.015, 0.03, 0.56), (-0.7 + k * 0.28 + 0.015, 0.5, 0.72), wood, M)
    lo, hi = K._aabb(M, -0.72, 0.0, 0.0, 0.72, 0.56, 1.12)
    T.cols.append((tuple(lo), tuple(hi)))


def junction_box(T, at, facing, iron="castIron", copper="copper", gutta=("leather", "2a2420")):
    """1864 harbour-mine junction box: riveted iron cabinet on a granite plinth, a copper terminal
    board behind a hinged lid propped open, gutta-percha cables running down into a floor duct."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    g.box((-0.48, 0.0, -0.02), (0.48, 0.62, 0.3), ("concrete", "aaa69c"), M, bevel=0.015, segments=1)
    g.box((-0.38, 0.06, 0.3), (0.38, 0.56, 1.42), iron, M, bevel=0.012, segments=1)
    g.box((-0.32, 0.56, 0.6), (0.32, 0.575, 1.32), copper, M)                                # terminal board
    for k in range(4):
        for j in range(3):
            g.lathe([(0.0, 0.0), (0.022, 0.0), (0.022, 0.04), (0.0, 0.05)], (0, 0, 0), "brass", segments=6,
                    M=M @ _tr(-0.24 + k * 0.16, 0.575, 0.75 + j * 0.2) @ _rx(-math.pi / 2))
    g.box((-0.4, 0.56, 1.42), (0.4, 0.6, 1.46), iron, M)
    gl.prism([(0.0, 0.0), (0.04, 0.0), (0.04, 0.82), (0.0, 0.82)], (0.0, 0.0, 0.0), (0, 1, 0), (0, 0, 1), (0.8, 0, 0), iron,
             M @ _tr(-0.4, 0.6, 1.42) @ _rx(-0.9))                                          # lid, propped open
    for k in range(3):
        x = -0.2 + k * 0.2
        g.box((x - 0.025, 0.2, -0.02), (x + 0.025, 0.25, 0.32), gutta, M)
        g.box((x - 0.025, 0.25, 0.27), (x + 0.025, 0.56, 0.32), gutta, M)
    for k in range(5):
        for j in range(2):
            gl.lathe([(0.0, 0.0), (0.012, 0.0), (0.0, 0.01)], (0, 0, 0), iron, segments=4,
                     M=M @ _tr(-0.34 + k * 0.17, 0.562, 0.36 + j * 1.0) @ _rx(-math.pi / 2))
    lo, hi = K._aabb(M, -0.48, 0.0, 0.0, 0.48, 0.66, 1.5)
    T.cols.append((tuple(lo), tuple(hi)))


def reliquary_niche(T, at, facing, stone, lead=("castIron", "6a6c70"), brass="brass", plate_front=False):
    """Lead-lined ordnance niche: a granite pedestal with moulded cap and base under a round-headed
    recess lined in lead, with a brass War Department plate. The wax-sealed brass cylinder on top is
    a React prop (gone once the Bastion Ring is claimed). By default the plate is Laptop detail on
    the back (-Y of `facing`) face; `plate_front=True` mounts it on the face the pedestal looks to,
    on every tier."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    g.box((-0.6, -0.5, -0.02), (0.6, 0.5, 0.16), stone, M, bevel=0.02, segments=1)
    g.box((-0.48, -0.4, 0.16), (0.48, 0.4, 1.0), stone, M, bevel=0.012, segments=1)
    g.box((-0.58, -0.48, 1.0), (0.58, 0.48, 1.12), stone, M, bevel=0.02, segments=1)
    g.box((-0.5, -0.4, 1.12), (0.5, 0.4, 1.13), lead, M)
    if plate_front:
        g.box((-0.23, 0.4, 0.49), (0.23, 0.415, 0.75), brass, M)      # 10 mm margin round a 0.44 x 0.24 face
    else:
        gl.box((-0.22, -0.415, 0.5), (0.22, -0.4, 0.74), brass, M)
    lo, hi = K._aabb(M, -0.6, -0.5, 0.0, 0.6, 0.5, 1.15)
    T.cols.append((tuple(lo), tuple(hi)))


def foghorn_station(T, at, facing, stone, brass="brass", iron="castIron"):
    """Acoustic rangefinder: a granite pedestal carrying a brass Helmholtz resonator sphere with a
    graduated azimuth ring, an ear trumpet and a tilted listening horn aimed at the bridge."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    g.lathe([(0.0, 0.0), (0.5, 0.0), (0.5, 0.12), (0.4, 0.2), (0.34, 0.25), (0.32, 1.0), (0.42, 1.08), (0.42, 1.16), (0.0, 1.16)],
            (0, 0, -0.02), stone, segments=10, M=M)
    g.lathe([(0.36, 0.0), (0.4, 0.0), (0.4, 0.04), (0.36, 0.04)], (0, 0, 1.16), brass, segments=16, M=M)   # azimuth ring
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.05, 0.2), (0.0, 0.2)], (0, 0, 1.14), iron, segments=6, M=M)
    sph = [(0.0, -0.16), (0.11, -0.12), (0.16, 0.0), (0.11, 0.12), (0.0, 0.16)]
    g.lathe([(r_, z_ + 1.5) for r_, z_ in sph], (0, 0, 0), brass, segments=10, M=M)
    g.lathe([(0.03, 0.0), (0.045, 0.0), (0.12, 0.42), (0.26, 0.7), (0.24, 0.72), (0.1, 0.44), (0.025, 0.02)], (0, 0, 0), brass,
            segments=12, M=M @ _tr(0.0, 0.08, 1.5) @ _rx(-1.15))                              # listening horn
    gl.lathe([(0.0, 0.0), (0.02, 0.0), (0.02, 0.22), (0.0, 0.22)], (0, 0, 0), brass, segments=6,
             M=M @ _tr(0.12, -0.05, 1.5) @ _ry(1.2))                                          # ear tube
    gl.box((-0.02, -0.4, 1.17), (0.02, -0.36, 1.2), iron, M)                                  # index pointer
    lo, hi = K._aabb(M, -0.5, -0.5, 0.0, 0.5, 0.9, 1.9)
    T.cols.append((tuple(lo), tuple(hi)))


def chain_rail(T, p0, p1, z, posts=2.0, iron="castIron", stone=None, height=0.95, collide=True, name=None):
    """Seawall railing: iron posts with ball finials and two swagged chains (Mobile: straight bars)."""
    g, gl = T["mobile"], T["laptop"]
    P, Q = Vector((p0[0], p0[1])), Vector((p1[0], p1[1]))
    Lh = (Q - P).length
    A = (Q - P).normalized()
    n = max(1, int(round(Lh / posts)))
    for i in range(n + 1):
        c = P + A * (Lh * i / n)
        if stone:
            g.box((c.x - 0.14, c.y - 0.14, z - 0.03), (c.x + 0.14, c.y + 0.14, z + 0.1), stone)
        g.lathe([(0.0, 0.0), (0.05, 0.0), (0.04, 0.1), (0.035, height - 0.05), (0.06, height), (0.0, height + 0.08)],
                (c.x, c.y, z), iron, segments=4, phase=math.pi / 4)
        if i < n:
            d = P + A * (Lh * (i + 1) / n)
            seg = Vector((d.x - c.x, d.y - c.y, 0.0))
            Mb = _tr(c.x, c.y, z + height - 0.14) @ _rz(math.atan2(seg.y, seg.x))
            g.box((0.0, -0.012, -0.012), (seg.length, 0.012, 0.012), iron, Mb)
            for hz, sag in ((height - 0.22, 0.1), (height * 0.5, 0.08)):
                segsn = 4
                for k in range(segsn):
                    f0, f1 = k / segsn, (k + 1) / segsn
                    a0 = c + (d - c) * f0
                    a1 = c + (d - c) * f1
                    z0 = z + hz - sag * 4 * f0 * (1 - f0)
                    z1 = z + hz - sag * 4 * f1 * (1 - f1)
                    seg = Vector((a1.x - a0.x, a1.y - a0.y, z1 - z0))
                    Lseg = seg.length
                    yaw = math.atan2(seg.y, seg.x)
                    pitch = math.atan2(seg.z, math.hypot(seg.x, seg.y))
                    Mseg = _tr(a0.x, a0.y, z0) @ _rz(yaw) @ _ry(-pitch)
                    gl.box((0.0, -0.014, -0.014), (Lseg, 0.014, 0.014), iron, Mseg)
    if collide and name:
        lo = (min(p0[0], p1[0]) - 0.08, min(p0[1], p1[1]) - 0.08, z)
        hi = (max(p0[0], p1[0]) + 0.08, max(p0[1], p1[1]) + 0.08, z + height + 0.1)
        K.col_box(name, *lo, *hi)


def bench(T, at, facing, wood=("varnishedWood", "7a5a3a"), iron="castIron", length=1.8):
    """Park bench: iron end frames, slatted seat and back."""
    g, gl = T["mobile"], T["laptop"]
    M = K.frame(at, facing)
    for sx in (-length / 2 + 0.08, length / 2 - 0.08):
        g.prism([(-0.25, 0.0), (-0.18, 0.0), (-0.16, 0.39), (0.22, 0.39), (0.24, 0.0), (0.3, 0.0), (0.28, 0.43), (0.3, 0.86),
                 (0.25, 0.86), (0.22, 0.44), (-0.2, 0.44)], (sx - 0.02, 0, 0), (0, 1, 0), (0, 0, 1), (0.04, 0, 0), iron, M)
    for k in range(4):
        y = -0.18 + k * 0.1
        g.box((-length / 2, y, 0.44), (length / 2, y + 0.07, 0.47), wood, M)
    for k in range(3):
        zz = 0.56 + k * 0.1
        g.box((-length / 2, 0.24 + k * 0.012, zz), (length / 2, 0.27 + k * 0.012, zz + 0.07), wood, M)
    lo, hi = K._aabb(M, -length / 2, -0.26, 0.0, length / 2, 0.32, 0.9)
    T.cols.append((tuple(lo), tuple(hi)))


def bollard(g, at, iron="castIron", height=0.9):
    x, y, z = at
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.1, 0.1), (0.08, height - 0.15), (0.11, height - 0.1), (0.09, height), (0.0, height + 0.04)],
            (x, y, z - 0.03), iron, segments=8)


def cartridge_rack(T, x0, y0, x1, y1, z, along="y", wood=("varnishedWood", "6a4a30"), bag=("linen", "c8b890"), shelves=4, height=2.3):
    """Tall open timber rack of flannel powder cartridges (bagged charges lying in rows), with a Laptop
    row of small kegs on the top shelf. Emits a COL_ via T.cols."""
    g, gl = T["mobile"], T["laptop"]
    for px in (x0 + 0.03, x1 - 0.03):
        for py in (y0 + 0.03, y1 - 0.03):
            g.box((px - 0.035, py - 0.035, z), (px + 0.035, py + 0.035, z + height), wood)
    L = (y1 - y0) if along == "y" else (x1 - x0)
    D = (x1 - x0) if along == "y" else (y1 - y0)
    for k in range(shelves):
        zz = z + 0.2 + k * (height - 0.3) / shelves
        g.box((x0, y0, zz - 0.035), (x1, y1, zz), wood)
        n = max(2, int(L / 0.24))
        for i in range(n):
            f = (i + 0.5) / n
            r = 0.085
            if along == "y":
                cy = y0 + L * f
                M = _tr(x0 + 0.04, cy, zz + r) @ _ry(math.pi / 2)
            else:
                cx = x0 + L * f
                M = _tr(cx, y0 + 0.04, zz + r) @ _rx(-math.pi / 2)
            (g if k < shelves - 1 else gl).lathe([(0.0, 0.0), (r, 0.0), (r, D - 0.08), (0.0, D - 0.08)], (0, 0, 0), bag, segments=6, M=M)
    T.cols.append(((x0 - 0.04, y0 - 0.04, z), (x1 + 0.04, y1 + 0.04, z + height)))


def shot_rack(T, x0, y0, x1, y1, z, along="y", wood=("varnishedWood", "6a4a30"), iron="castIron", rows=2, r=0.11):
    """Low timber shot rack: two slotted rails per tier holding a row of round shot."""
    g, gl = T["mobile"], T["laptop"]
    L = (y1 - y0) if along == "y" else (x1 - x0)
    prof = [(0.0, -r), (r * 0.72, -r * 0.7), (r, 0.0), (r * 0.72, r * 0.7), (0.0, r)]
    for k in range(rows):
        zz = z + 0.25 + k * 0.45
        for e in (0, 1):
            if along == "y":
                xa = x0 + e * (x1 - x0 - 0.06)
                g.box((xa, y0, zz - 0.05), (xa + 0.06, y1, zz + 0.02), wood)
            else:
                ya = y0 + e * (y1 - y0 - 0.06)
                g.box((x0, ya, zz - 0.05), (x1, ya + 0.06, zz + 0.02), wood)
        n = max(2, int(L / (2 * r + 0.02)))
        for i in range(n):
            f = (i + 0.5) / n
            cx, cy = ((x0 + x1) / 2, y0 + L * f) if along == "y" else (x0 + L * f, (y0 + y1) / 2)
            g.lathe([(pr, pz + zz + r * 0.55) for pr, pz in prof], (cx, cy, 0), iron, segments=6)
    for px in (x0 + 0.03, x1 - 0.03):
        for py in (y0 + 0.03, y1 - 0.03):
            g.box((px - 0.03, py - 0.03, z), (px + 0.03, py + 0.03, z + 0.25 + (rows - 1) * 0.45 + 0.05), wood)
    T.cols.append(((x0 - 0.03, y0 - 0.03, z), (x1 + 0.03, y1 + 0.03, z + 0.4 + (rows - 1) * 0.45 + 0.3)))


def sea_mine(T, at, iron=("castIron", "4a4440"), wood=("varnishedWood", "5a4030"), brass="brass"):
    """1860s harbour torpedo on a timber cradle: an iron keg-shaped case with a lifting ring and five
    brass contact horns."""
    g, gl = T["mobile"], T["laptop"]
    x, y, z = at
    for sy in (-0.35, 0.35):
        g.prism([(-0.5, 0.0), (0.5, 0.0), (0.45, 0.34), (0.2, 0.28), (0.0, 0.25), (-0.2, 0.28), (-0.45, 0.34)], (x, y + sy - 0.04, z),
                (1, 0, 0), (0, 0, 1), (0, 0.08, 0), wood)
    zc = z + 0.62
    g.lathe([(0.0, -0.42), (0.28, -0.38), (0.42, -0.15), (0.44, 0.0), (0.42, 0.15), (0.28, 0.38), (0.0, 0.42)], (x, y, zc), iron, segments=10)
    for k in range(5):
        a = k * 2 * math.pi / 5
        Mh = _tr(x + math.cos(a) * 0.2, y + math.sin(a) * 0.2, zc + 0.36) @ _rz(a) @ _ry(0.5)
        g.lathe([(0.0, 0.0), (0.035, 0.0), (0.03, 0.14), (0.045, 0.16), (0.0, 0.19)], (0, 0, 0), brass, segments=5, M=Mh)
    gl.lathe([(0.06, 0.0), (0.085, 0.0), (0.085, 0.02), (0.06, 0.02)], (0, 0, 0), iron, segments=8, M=_tr(x, y, zc + 0.43) @ _rx(math.pi / 2))
    T.cols.append(((x - 0.55, y - 0.5, z), (x + 0.55, y + 0.5, z + 1.1)))


def plank_table(T, at, size, facing, wood=("varnishedWood", "6a4a30"), height=0.8):
    """Trestle table of heavy planks."""
    g, gl = T["mobile"], T["laptop"]
    w, d = size
    M = K.frame(at, facing)
    g.box((-w / 2, -d / 2, height - 0.06), (w / 2, d / 2, height), wood, M)
    for sx in (-w / 2 + 0.15, w / 2 - 0.15):
        g.prism([(-d / 2 + 0.05, 0.0), (d / 2 - 0.05, 0.0), (0.06, height - 0.06), (-0.06, height - 0.06)], (sx - 0.04, 0, 0), (0, 1, 0), (0, 0, 1),
                (0.08, 0, 0), wood, M)
    g.box((-w / 2 + 0.15, -0.04, 0.25), (w / 2 - 0.15, 0.04, 0.33), wood, M)
    lo, hi = K._aabb(M, -w / 2, -d / 2, 0.0, w / 2, d / 2, height)
    T.cols.append((tuple(lo), tuple(hi)))


def ladder(g, base, top, wood=("varnishedWood", "7a5a3a"), width=0.45):
    """A plain wooden ladder leaning from `base` (floor) to `top` (against a wall)."""
    B, Tp = Vector(base), Vector(top)
    d = Tp - B
    L = d.length
    yaw = math.atan2(d.y, d.x)
    pitch = math.atan2(d.z, math.hypot(d.x, d.y))
    M = _tr(*B) @ _rz(yaw) @ _ry(-pitch)
    for sy in (-width / 2, width / 2):
        g.box((0.0, sy - 0.025, -0.03), (L, sy + 0.025, 0.03), wood, M)
    n = int(L / 0.3)
    for k in range(1, n):
        g.box((k * 0.3 - 0.02, -width / 2, -0.015), (k * 0.3 + 0.02, width / 2, 0.015), wood, M)
