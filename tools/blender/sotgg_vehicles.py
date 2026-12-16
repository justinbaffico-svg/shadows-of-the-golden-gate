"""sotgg_vehicles: shared road vehicles for the level kit (docs/13-wayfarer-vehicle-design.md).

`wayfarer(T, at, yaw)` builds the game's driverless ride car, a compact electric crossover fitted out as
a robotaxi, into a `sotgg_kit.Tiered` accumulator and returns its world bounds (lo, hi) for one collision
box. The design is the game's own: no badge, grille, lamp signature, livery or lettering from any real
car or operator. The body has no markings.

Local frame: +X forward, +Y left, +Z up, origin on the ground midway between the axles.

How the shape is made (docs/13 section 3):
- the lower body is one lofted shell through cross-section stations (`_p_loft`), with the wheel arches cut
  into the stations themselves (the section's underside follows the arch over each axle), a dark sill
  band and lower fascias as material zones of the same shell, and the nose and tail closed by caps;
- the glasshouse is a second loft sitting on the beltline with tumblehome; the roof panel, A-pillars and
  C-pillars are body-colour zones of that loft, everything else is dark glass;
- the paint is `carPaint`; dark glass is the same paint darkened by vertex colour (glossy black: the kit's
  `glass` is a pale transparent pane, which over an empty cabin would read grey or see-through); tyres,
  liners, fascias and sensor housings are a matte charcoal (`linen` tinted 2b2d30, roughness 0.86). Lamps, the running light, and the dome ring are emissive materials: no lights.

Mobile geometry is shown on every tier, so Laptop detail only sits on top of it (README rule).
"""

import math

import bmesh
from mathutils import Matrix, Vector

import sotgg_kit as K

# ----------------------------------------------------------------------------- palette (docs/13 section 5)

PAINT = ("carPaint", "ece9e2")             # warm pearl white
# Part roles; wayfarer(look=...) maps each to a material. The charcoal parts default to the paint darkened by
# vertex colour, so on Mobile the whole car body is one draw call; pass look={"trim": ("linen", "2b2d30")}
# for a matte charcoal where the zone has draw calls to spare.
TRIM, LAMP, CYAN, RED = "role:trim", "role:lamp", "role:cyan", "role:red"
LOOK = {
    TRIM: None,                            # charcoal: tyres, liners, sill, fascias, sensor housings
    LAMP: ("emissive", "fff0d8"),          # headlamps, warm white
    CYAN: ("emissive", "3ad8e8"),          # Wayfarer cyan (the Palace pick-up sign cyan)
    RED: ("emissive", "d8262a"),           # tail bar
}
# vertex-colour multipliers on PAINT (linear): dark glass, wheel disc, aero spokes, satin dome cap
C_GLASS = (0.028, 0.032, 0.038)
C_DISC = (0.30, 0.31, 0.32)
C_SPOKE = (0.78, 0.79, 0.80)
C_CAP = (0.06, 0.065, 0.07)
C_TRIM = (0.034, 0.037, 0.042)             # 2b2d30 on the pearl white

# ----------------------------------------------------------------------------- proportions (docs/13 section 2)

AXLE = 1.495
WHEEL_R, TYRE_W, TRACK_Y = 0.37, 0.25, 0.82
ARCH_R = 0.44
NOSE_X, TAIL_X = 2.36, -2.32
DOME_TOP = 1.86

# lower body stations: x, z_bot, z_top, hw, hw_top (docs/13 3.1)
STATIONS = (
    (2.36, 0.34, 0.74, 0.55, 0.50),
    (2.22, 0.24, 0.84, 0.80, 0.72),
    (1.95, 0.20, 0.92, 0.92, 0.82),
    (1.495, 0.20, 0.99, 0.95, 0.84),
    (0.95, 0.20, 1.04, 0.95, 0.84),
    (0.00, 0.20, 1.06, 0.95, 0.84),
    (-0.90, 0.20, 1.10, 0.95, 0.84),
    (-1.495, 0.20, 1.15, 0.965, 0.85),
    (-1.95, 0.22, 1.17, 0.92, 0.80),
    (-2.22, 0.30, 1.13, 0.80, 0.70),
    (-2.32, 0.40, 1.06, 0.62, 0.56),
)
# end stations that round the nose and tail into their caps (x, z_bot, z_top, hw, hw_top)
NOSE_PINCH = (2.385, 0.40, 0.735, 0.42, 0.40)
TAIL_PINCH = (-2.345, 0.46, 1.02, 0.46, 0.42)
WHEEL_SEGMENTS = 20
# Sample the shoulder, upper roll and roof crown once each on the shared shell.
SHELL_POINTS = (0, 1, 2, 3, 4, 6, 7, 9)
ARCH_DX = (-0.445, -0.42, -0.27, 0.0, 0.27, 0.42, 0.445)
SILL_H = 0.12                     # dark sill band height above the underside
FASCIA_FRONT, FASCIA_REAR = 0.54, 0.66
FASCIA_X = 2.15                   # stations at |x| >= this carry the fascia line
CROWN = 0.03                      # hood and deck crown at the centre line

# glasshouse roof centre line (x, z) (docs/13 3.2)
ROOF = ((0.95, 1.05), (0.12, 1.50), (-0.35, 1.565), (-1.20, 1.52), (-1.88, 1.42))
REAR_GLASS = ((-1.90, 1.385), (-2.16, 1.16))
HEADER_X, SPOILER_X, LIP_X = 0.10, -1.88, -1.90


# ----------------------------------------------------------------------------- small maths

def _pchip(xs, ys):
    """Monotone cubic interpolant through (xs ascending, ys): no overshoot between stations."""
    n = len(xs)
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [0.0] * n
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        if d[i - 1] * d[i] <= 0:
            m[i] = 0.0
        else:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])

    def f(x):
        if x <= xs[0]:
            return ys[0] + m[0] * (x - xs[0])
        if x >= xs[-1]:
            return ys[-1] + m[-1] * (x - xs[-1])
        i = max(j for j in range(n - 1) if xs[j] <= x)
        t = (x - xs[i]) / h[i]
        h00, h10 = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t
        h01, h11 = -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2
        return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]
    return f


_ST = sorted(STATIONS)
_F = [_pchip([s[0] for s in _ST], [s[k] for s in _ST]) for k in range(1, 5)]


def body_params(x):
    """(z_bot, z_top, hw, hw_top) of the lower body at x (monotone interpolation of the table)."""
    if abs(x - NOSE_PINCH[0]) < 1e-6:
        return NOSE_PINCH[1:]
    if abs(x - TAIL_PINCH[0]) < 1e-6:
        return TAIL_PINCH[1:]
    return tuple(f(x) for f in _F)


def arch_z(x):
    """Underside of the body at x: the wheel arch over each axle, else None."""
    for xa in (AXLE, -AXLE):
        dx = abs(x - xa)
        if dx <= ARCH_R - 0.005:
            return 0.37 + math.sqrt(ARCH_R ** 2 - dx ** 2)
    return None


def _smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def rake(x, z):
    """Space warp applied to every piece: the top of the nose rolls back (a raked, lower-looking front) and the
    top of the tail leans forward into the deck (no upright tail). Zero behind x = 2.0 and ahead of x = -2.0."""
    if x > 2.0:
        return -0.13 * _smooth(2.0, NOSE_PINCH[0], x) * max(0.0, min(1.0, (z - 0.45) / 0.35)) ** 1.3
    if x < -2.0:
        return 0.10 * _smooth(-2.0, TAIL_PINCH[0], x) * max(0.0, min(1.0, (z - 0.62) / 0.42)) ** 1.3
    return 0.0


def _arc(pts):
    s = [0.0]
    for a, b in zip(pts, pts[1:]):
        s.append(s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    return s


def _at_arc(pts, s_list, s):
    for i in range(len(pts) - 1):
        if s <= s_list[i + 1] or i == len(pts) - 2:
            t = 0.0 if s_list[i + 1] == s_list[i] else (s - s_list[i]) / (s_list[i + 1] - s_list[i])
            t = max(0.0, min(1.0, t))
            return (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t)
    return pts[-1]


def half_section(x):
    """Ten (y, z) points of the left half section from the sill inner edge to the centre line (docs/13 3.1):
    sill inner, tuck, sill band top, side mid (fascia line at the ends), shoulder, two roll points, top edge,
    top mid, centre. Over an axle the low points ride up onto the arch."""
    zb, zt, hw, hwt = body_params(x)
    zs = zb + 0.70 * (zt - zb)
    z0 = zb + SILL_H
    if x >= FASCIA_X:
        zm = FASCIA_FRONT
    elif x <= -FASCIA_X:
        zm = FASCIA_REAR
    else:
        zm = 0.5 * (z0 + zs)
    crown = CROWN if (x > 0.9 or x < -2.1) else 0.02
    crease = 1.0 - _smooth(1.9, 2.23, abs(x))
    pts = [(hw - 0.10, zb), (hw - 0.03, zb + 0.03), (hw, z0), (hw - 0.020 * crease, zm), (hw + 0.012 * crease, zs)]
    for a in (30.0, 60.0):
        r = math.radians(a)
        pts.append((hwt + (hw - hwt) * math.cos(r), zs + (zt - zs) * math.sin(r)))
    pts += [(hwt, zt), (hwt * 0.5, zt + crown * 0.78), (0.0, zt + crown)]
    za = arch_z(x)
    if za is not None and za > pts[1][1]:
        # arch: the low points slide up the side onto the arch edge; the first one tucks 0.08 m in
        prof = pts[1:8]
        s = _arc(prof)
        s0 = None
        for i in range(len(prof) - 1):
            (ya, za_), (yb, zb_) = prof[i], prof[i + 1]
            if za_ <= za <= zb_ and zb_ > za_:
                t = (za - za_) / (zb_ - za_)
                s0 = s[i] + t * (s[i + 1] - s[i])
                break
        if s0 is None:
            s0 = s[-2]
        k = next(i for i in range(len(prof)) if s[i] > s0 + 0.035)      # first nominal point kept
        low = k                                                         # prof[0:k] are re-placed
        new = [_at_arc(prof, s, s0 + j * (s[k] - s0) / low) for j in range(low)]
        edge = new[0]
        new[0] = (edge[0] + 0.014, za + 0.003)
        pts = [(edge[0] - 0.065, za + 0.012)] + new + prof[k:] + pts[8:]
    return pts


# ----------------------------------------------------------------------------- the lofted shell

def _stations_x():
    xs = [NOSE_PINCH[0], 2.36, 2.22, 2.08]
    for xa in (AXLE, -AXLE):
        for dx in ARCH_DX:
            xs.append(xa - dx)
    xs += [0.0, -0.50, -2.08, -2.22, -2.32, TAIL_PINCH[0]]
    return sorted(set(round(v, 4) for v in xs), reverse=True)


def _ring(half):
    """Full ring (left half bottom-up, then the right half top-down) from a half section; the centre point is
    shared. Returns [(y, z)] with index 0 the left sill inner and -1 the right sill inner."""
    left = list(half)
    right = [(-y, z) for (y, z) in reversed(half[:-1])]
    return left + right


def _p_loft(rings, keyfn, caps=None):
    """Loft through rings [(x, [(y, z)...])] (every ring the same length, x descending). Faces between ring
    points i and i+1 of stations a and a+1 get key keyfn(a, i); the closing face from the last ring point back
    to the first gets keyfn(a, -1); `caps` = (front_key_fn, rear_key_fn) closes the two ends, each a
    function of the ring returning [(key, [indices])] polygons. Builds a closed shell, recomputes outward
    normals on it, then returns {key: bmesh piece} so each key can carry its own material."""
    bm = bmesh.new()
    vs = [[bm.verts.new((x, y, z)) for (y, z) in r] for x, r in rings]
    keys = {}
    n = len(rings[0][1])
    for a in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            f = bm.faces.new((vs[a][i], vs[a][j], vs[a + 1][j], vs[a + 1][i]))
            keys[f] = keyfn(a, i if j else -1)
    if caps:
        for end, fn in ((0, caps[0]), (len(rings) - 1, caps[1])):
            for key, idx in fn(rings[end][1]):
                f = bm.faces.new([vs[end][i] for i in idx])
                keys[f] = key
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _split(bm, keys)


def _split(bm, keys):
    """{key: bmesh} from a bmesh whose faces carry keys (None drops the face). Face winding is kept."""
    out = {}
    maps = {}
    for f in bm.faces:
        k = keys.get(f)
        if k is None:
            continue
        piece = out.setdefault(k, bmesh.new())
        vm = maps.setdefault(k, {})
        vv = []
        for v in f.verts:
            if v not in vm:
                vm[v] = piece.verts.new(v.co)
            vv.append(vm[v])
        piece.faces.new(vv)
    bm.free()
    return out


class Body:
    """The lower body rings, kept for placing surface details exactly on the loft."""

    def __init__(self):
        self.xs = _stations_x()
        self.halves = [half_section(x) for x in self.xs]

    def half_at(self, x):
        """Half section at any x by pointwise interpolation between the two built rings (on the loft)."""
        xs = self.xs
        if x >= xs[0]:
            return self.halves[0]
        if x <= xs[-1]:
            return self.halves[-1]
        for a in range(len(xs) - 1):
            if xs[a] >= x >= xs[a + 1]:
                t = (xs[a] - x) / (xs[a] - xs[a + 1])
                return [(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) for p, q in zip(self.halves[a], self.halves[a + 1])]

    def side(self, x, z):
        """(y, ny, nz) on the left side at height z: surface half-width and the outward section normal, or None
        when z is outside the side (searched from the tuck up to the top edge)."""
        half = self.half_at(x)
        h = [half[i] for i in SHELL_POINTS if 1 <= i <= 7]
        for (ya, za), (yb, zb) in zip(h, h[1:]):
            if za <= z <= zb and zb > za:
                t = (z - za) / (zb - za)
                ty, tz = yb - ya, zb - za
                L = math.hypot(ty, tz)
                return ya + ty * t, tz / L, -ty / L
        return None

    def top_z(self, x):
        h = self.half_at(x)
        return h[7][1], h[7][0]          # top edge z, half-width


def _in_arch(x):
    return any(abs(x - xa) <= ARCH_R + 0.006 for xa in (AXLE, -AXLE))


def _body_key(xs, a, i):
    """Material key of a body face: band a (between stations a and a+1), segment i of the ring. None drops a
    face that is never seen: the underside away from the wheel arches, and the top of the body under the
    glasshouse."""
    n_half = len(SHELL_POINTS) - 1
    if i == -1:
        return "trim" if _in_arch(xs[a]) and _in_arch(xs[a + 1]) else None
    seg = i if i < n_half else 2 * n_half - 1 - i     # mirror right half onto left
    seg = SHELL_POINTS[seg]
    if seg >= 7 and 0.90 >= xs[a] and xs[a + 1] >= -2.10:
        return None
    fascia = xs[a] >= FASCIA_X and xs[a + 1] >= FASCIA_X or xs[a] <= -FASCIA_X and xs[a + 1] <= -FASCIA_X
    if seg == 1 and _in_arch(xs[a]) and _in_arch(xs[a + 1]):
        return "paint"  # painted outer fender, with the dark return below it
    if seg == 3 and not fascia:
        return "flank"  # separate normals along the stamped shoulder
    if seg <= 1:
        return "trim"                                 # sill inner and tuck: sill band, arch edge
    if seg == 2 and fascia:
        return "trim"                                 # lower fascia
    return "paint"


def _body_caps(front):
    def fn(ring):
        n = len(ring)
        # ring: 0 sill-in L, 1 tuck, 2 sill top, 3 side mid / fascia line, ... 9 centre ..., n-1 sill-in R
        l3, r3 = 3, n - 4
        upper = list(range(l3, r3 + 1))
        lower = list(range(r3, n)) + list(range(0, l3 + 1))
        return [("paint", upper), ("trim", lower)]
    return fn


# ----------------------------------------------------------------------------- glasshouse

_RX = [p[0] for p in reversed(ROOF + REAR_GLASS)]
_RZ = [p[1] for p in reversed(ROOF + REAR_GLASS)]
_roof_z = _pchip(_RX, _RZ)


def roof_z(x):
    if x <= LIP_X:              # rear glass: a straight fall from the lip to the foot
        (x0, z0), (x1, z1) = REAR_GLASS
        return z0 + (z1 - z0) * (x - x0) / (x1 - x0)
    return _roof_z(x)


def rail_hw(x, belt_hw):
    """Half-width of the glass at the roof rail (tumblehome: 0.64 on the roof, 0.58 at the spoiler)."""
    if x >= HEADER_X:
        t = (x - HEADER_X) / (0.95 - HEADER_X)
        return 0.64 + (belt_hw - 0.06 - 0.64) * t ** 1.4
    if x >= -1.20:
        return 0.64
    if x >= SPOILER_X:
        return 0.64 + (0.58 - 0.64) * (x + 1.20) / (SPOILER_X + 1.20)
    t = (x - SPOILER_X) / (REAR_GLASS[1][0] - SPOILER_X)
    return 0.58 + (belt_hw - 0.05 - 0.58) * t


def _glass_stations():
    return [0.95, 0.66, 0.36, HEADER_X, -0.08, -0.33, -0.85, -1.40, SPOILER_X, LIP_X, -2.04, REAR_GLASS[1][0]]


def glass_half(body, x):
    """Left half of the glasshouse section at x: belt, rail, rail inner, crown mid, centre."""
    zt, hwt = body.top_z(x)
    zb, yb = zt - 0.03, hwt - 0.004
    zr = max(roof_z(x), zb + 0.012)
    hr = rail_hw(x, yb)
    crown = min(0.06, 0.4 * (zr - zb))
    z_rail = zr - crown
    pts = [(yb, zb), (hr, z_rail), (hr - 0.07, z_rail + 0.35 * crown), ((hr - 0.07) * 0.5, zr - 0.08 * crown), (0.0, zr)]
    return pts


def _glass_key(xs, a, i):
    if i == -1:
        return None                                    # the closing face under the belt is never seen
    seg = i if i < 4 else 7 - i                        # 0 side glass, 1 rail band, 2-3 crown
    xm = 0.5 * (xs[a] + xs[a + 1])
    if xm > HEADER_X:
        k = "pillar" if seg == 1 else "glass"          # windscreen with A-pillars
    elif xm > SPOILER_X:
        k = "pillar" if seg >= 2 else "glass"          # roof panel inset from the rail
    elif xm > LIP_X:
        k = "glass" if seg == 0 else "pillar"          # spoiler lip
    else:
        k = "pillar" if seg == 1 else "glass"          # rear glass with C-pillars
    return k


# ----------------------------------------------------------------------------- simple pieces

def _quad_strip(rows, flip=False):
    """Ribbon from rows of points [[p...], [p...]] (two rows, same length): quads, winding as given."""
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in rows[0]]
    b = [bm.verts.new(p) for p in rows[1]]
    for i in range(len(a) - 1):
        f = (a[i], a[i + 1], b[i + 1], b[i])
        bm.faces.new(tuple(reversed(f)) if flip else f)
    return bm


def _poly(pts, normal):
    """One flat polygon facing `normal`."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs)
    bm.normal_update()
    if f.normal.dot(Vector(normal)) < 0:
        f.normal_flip()
    return bm


def _ribbon(bm_rows_fn, normal_check):
    """Ribbon whose faces are flipped to agree with normal_check(face_center) -> expected normal."""
    bm = bm_rows_fn()
    bm.normal_update()
    for f in bm.faces:
        if f.normal.dot(Vector(normal_check(f.calc_center_median()))) < 0:
            f.normal_flip()
    return bm


def _mirror_y(bm):
    """Mirror a piece across y = 0 (winding fixed so normals stay outward)."""
    for v in bm.verts:
        v.co.y = -v.co.y
    for f in bm.faces:
        f.normal_flip()
    return bm


def _lathe_y(profile, segs, sign):
    """Surface of revolution about the local Y axis (profile [(r, h)], h along +Y for sign +1, -Y for -1);
    normals recomputed by the kit (closed or cup-shaped pieces)."""
    p = K._p_lathe(profile, segments=segs, phase=0.0)
    p.transform(Matrix.Rotation(-sign * math.pi / 2, 4, "X"))
    return p


# ----------------------------------------------------------------------------- the car

def wayfarer(T, at, yaw=0.0, glow=None, look=None):
    """Build one Wayfarer into Tiered `T` at ground point `at` heading `yaw` (radians, local +X forward).
    `look` overrides materials per role (TRIM, LAMP, CYAN, RED; see LOOK). `glow`, another Tiered, takes the
    emissive parts instead of `T`: a level can put them in a chunk that already draws those emissive
    materials, so the car adds no draw call there. Returns the world (lo, hi) bounds for one collision box."""
    g, gl = T["mobile"], T["laptop"]
    G = glow or T
    roles = dict(LOOK, **(look or {}))
    M = Matrix.Translation(Vector(at)) @ Matrix.Rotation(yaw, 4, "Z")
    body = Body()
    xs = body.xs

    def add(geo, piece, mat, color=None, soft=False, recalc=False):
        for v in piece.verts:
            v.co.x += rake(v.co.x, v.co.z)
        if mat == TRIM:
            mat = roles[TRIM]
            if mat is None:
                mat, color = PAINT, (color or C_TRIM)
        elif mat in (LAMP, CYAN, RED):
            geo = G["mobile"] if geo is g else G["laptop"]
            # A coloured lens can share the headlamp batch in a draw-limited room.
            if mat == RED and roles[RED] == roles[LAMP]:
                color = (0.20, 0.001, 0.012)
            mat = roles[mat]
        geo.add(piece, mat, M, recalc=recalc, soft=soft, color=color)

    # ---- lower body: one closed loft, split into paint and charcoal zones
    rings = [(x, _ring([h[i] for i in SHELL_POINTS])) for x, h in zip(xs, body.halves)]
    pieces = _p_loft(rings, lambda a, i: _body_key(xs, a, i), caps=(_body_caps(True), _body_caps(False)))
    add(g, pieces["paint"], PAINT, soft=True)
    add(g, pieces["flank"], PAINT, soft=True)
    add(g, pieces["trim"], TRIM, soft=True)

    # ---- wheel wells: inner walls behind each wheel (the arch ceiling is the loft's own underside)
    for xa in (AXLE, -AXLE):
        poly = [(xa - 0.445, 0.19), (xa + 0.445, 0.19)]
        for dx in (0.42, 0.27, 0.0, -0.27, -0.42):
            poly.append((xa + dx, arch_z(xa + dx) - 0.004))
        for sy in (1, -1):
            pts = [(px, sy * 0.66, pz) for px, pz in poly]
            add(g, _poly(pts, (0, sy, 0)), TRIM)

    # ---- glasshouse: dark glass with body-colour roof panel and pillars
    gxs = _glass_stations()
    grings = [(x, _ring(glass_half(body, x))) for x in gxs]
    gp = _p_loft(grings, lambda a, i: _glass_key(gxs, a, i))
    add(g, gp["glass"], PAINT, color=C_GLASS, soft=True)
    add(g, gp["pillar"], PAINT, soft=True)

    # ---- wheels: tyre with a rounded shoulder, recessed disc (Mobile), five aero spokes (Laptop)
    # outer tyre face at y = 0.945, 5 mm inside the body side; disc 25 mm in from the tyre shoulder
    for xa in (AXLE, -AXLE):
        for sy in (1, -1):
            ctr = (xa, sy * TRACK_Y, WHEEL_R)
            prof = [(WHEEL_R, -0.11), (WHEEL_R, 0.065), (0.325, 0.125)]
            add(g, _tube(prof, WHEEL_SEGMENTS, ctr, sy), TRIM, soft=True)
            yd = sy * (TRACK_Y + 0.102)
            disc = [(xa + 0.337 * math.cos(2 * math.pi * k / WHEEL_SEGMENTS), yd, WHEEL_R + 0.337 * math.sin(2 * math.pi * k / WHEEL_SEGMENTS))
                    for k in range(WHEEL_SEGMENTS)]
            add(g, _poly(disc, (0, sy, 0)), PAINT, color=C_DISC)
            # Laptop: five flat spokes and a hub cap standing proud of the disc
            y0 = sy * (TRACK_Y + 0.103)
            for k in range(5):
                a0 = 2 * math.pi * k / 5 + math.pi / 2
                ca, sa = math.cos(a0), math.sin(a0)
                rad, tan = (ca, sa), (-sa, ca)
                poly = [(xa + rad[0] * r + tan[0] * w * sg, WHEEL_R + rad[1] * r + tan[1] * w * sg)
                        for r, w, sg in ((0.07, 0.05, -1), (0.31, 0.03, -1), (0.31, 0.03, 1), (0.07, 0.05, 1))]
                prism = K._p_prism(poly, (0, y0, 0), (1, 0, 0), (0, 0, 1), (0, sy * 0.006, 0))
                add(gl, prism, PAINT, color=C_SPOKE, recalc=True)
            hub = _lathe_y([(0.0, 0.0), (0.075, 0.0), (0.07, 0.012), (0.0, 0.018)], 10, sy)
            hub.transform(Matrix.Translation(Vector((xa, y0, WHEEL_R))))
            add(gl, hub, PAINT, color=C_SPOKE, recalc=True)

    # ---- lamps (Mobile): headlamp strips wrapping the front corners, cyan running light, red tail bar
    _lamps(body, g, add)

    # ---- plates: blank charcoal rectangles, no text
    for fx, zc in ((1, 0.47), (-1, 0.58)):
        x = (NOSE_PINCH[0] if fx > 0 else TAIL_PINCH[0]) + fx * 0.006
        pts = [(x, -0.26, zc - 0.055), (x, 0.26, zc - 0.055), (x, 0.26, zc + 0.055), (x, -0.26, zc + 0.055)]
        add(g, _poly(pts, (fx, 0, 0)), TRIM)

    # ---- sensor suite (docs/13 section 4)
    _sensors(body, g, gl, add)

    # ---- Laptop body details
    _details(body, gl, add)

    lo, hi = K._aabb(M, TAIL_X, -0.96, 0.0, NOSE_X + 0.03, 0.96, DOME_TOP)
    return lo, hi


def _band_on_side(body, x0, x1, z0, z1, off):
    """Ribbon on the left side between x0 and x1 (stations in between), from height z0 to z1, pushed out along
    the section normal by `off`. Returns the two rows of points, or None."""
    xs = [x0] + [x for x in body.xs if min(x0, x1) < x < max(x0, x1)] + [x1]
    xs = sorted(xs, reverse=x0 > x1)
    lo, hi = [], []
    for x in xs:
        a, b = body.side(x, z0), body.side(x, z1)
        if a is None or b is None:
            continue
        lo.append((x, a[0] + a[1] * off, z0 + a[2] * off))
        hi.append((x, b[0] + b[1] * off, z1 + b[2] * off))
    return (lo, hi) if len(lo) > 1 else None


def _side_ribbon(geo_add, geo, body, x0, x1, z0, z1, mat, off=0.006, color=None, both=True):
    rows = _band_on_side(body, x0, x1, z0, z1, off)
    if rows is None:
        return
    for sy in ((1, -1) if both else (1,)):
        bm = _ribbon(lambda: _quad_strip(rows), lambda c: (0, 1, 0.3))
        if sy < 0:
            _mirror_y(bm)
        geo_add(geo, bm, mat, color=color)


def _lamps(body, g, add):
    # headlamps: 0.07 m tall strips round the front corners at z = 0.80, ~0.44 m along the surface
    _side_ribbon(add, g, body, 2.24, 1.84, 0.765, 0.835, LAMP, off=0.006)
    # running light: cyan line at z = 0.70 across the nose (cap plane) and round to the lamps
    zc0, zc1 = 0.69, 0.71
    xp = NOSE_PINCH[0]
    hp = body.half_at(xp)
    yp = _cap_half_width(hp, 0.70)
    rows = [[(xp + 0.006, -yp, zc0), (xp + 0.006, yp, zc0)], [(xp + 0.006, -yp, zc1), (xp + 0.006, yp, zc1)]]
    add(g, _ribbon(lambda: _quad_strip(rows), lambda c: (1, 0, 0)), CYAN)
    _side_ribbon(add, g, body, xp, 2.24, zc0, zc1, CYAN, off=0.006)
    # tail lamp: one full-width red bar, 50 mm tall, beneath the deck across the tail and round its corners
    xt = TAIL_PINCH[0]
    ht = body.half_at(xt)
    z0, z1 = 0.965, 1.015
    y0 = _cap_half_width(ht, z0) + 0.013
    y1 = _cap_half_width(ht, z1) + 0.013
    rows = [[(xt - 0.025, y0, z0), (xt - 0.025, -y0, z0)], [(xt - 0.025, y1, z1), (xt - 0.025, -y1, z1)]]
    add(g, _ribbon(lambda: _quad_strip(rows), lambda c: (-1, 0, 0)), RED)
    rows = _band_on_side(body, xt, -2.10, z0, z1, 0.018)
    for row, y, z in zip(rows, (y0, y1), (z0, z1)):
        # The corner faces look aft as well as sideways. Give the lens
        # clearance along both axes where the painted loft turns inwards.
        row[:] = [(x - 0.035 * _smooth(-2.10, -2.28, x), yy, zz) for x, yy, zz in row]
        row[0] = (xt - 0.025, y, z)
    for sy in (1, -1):
        piece = _ribbon(lambda: _quad_strip(rows), lambda c: (0, 1, 0.3))
        add(g, _mirror_y(piece) if sy < 0 else piece, RED)


def _cap_half_width(half, z):
    h = half[1:8]
    for (ya, za), (yb, zb) in zip(h, h[1:]):
        if za <= z <= zb and zb > za:
            return ya + (yb - ya) * (z - za) / (zb - za)
    return half[2][0]


def _tube(profile, segs, ctr, sy):
    """Open surface of revolution about a horizontal axis along Y through ctr (profile [(r, h)], h outward
    along sy * Y), faces oriented away from ctr. No caps (the wheel disc closes the outer side)."""
    bm = bmesh.new()
    rings = []
    for r, h in profile:
        rings.append([bm.verts.new((ctr[0] + r * math.cos(2 * math.pi * k / segs), ctr[1] + sy * h,
                                    ctr[2] + r * math.sin(2 * math.pi * k / segs))) for k in range(segs)])
    for ra, rb in zip(rings, rings[1:]):
        for k in range(segs):
            j = (k + 1) % segs
            bm.faces.new((ra[k], ra[j], rb[j], rb[k]))
    bm.normal_update()
    c = Vector(ctr)
    for f in bm.faces:
        if f.normal.dot(f.calc_center_median() - c) < 0:
            f.normal_flip()
    return bm


def _rev(profile, segs, ctr, away=None, phase=0.0):
    """Open surface of revolution about a vertical axis through ctr (profile [(r, dz)]; r = 0 makes a fan
    point). No caps. Faces are oriented away from `away` (default: the axis point at the profile's mean dz)."""
    bm = bmesh.new()
    rings = []
    for r, dz in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((ctr[0], ctr[1], ctr[2] + dz))])
        else:
            rings.append([bm.verts.new((ctr[0] + r * math.cos(phase + 2 * math.pi * k / segs),
                                        ctr[1] + r * math.sin(phase + 2 * math.pi * k / segs), ctr[2] + dz))
                          for k in range(segs)])
    for ra, rb in zip(rings, rings[1:]):
        for k in range(segs):
            j = (k + 1) % segs
            if len(ra) == 1:
                bm.faces.new((ra[0], rb[k], rb[j]))
            elif len(rb) == 1:
                bm.faces.new((ra[k], ra[j], rb[0]))
            else:
                bm.faces.new((ra[k], ra[j], rb[j], rb[k]))
    bm.normal_update()
    if away is None:
        away = (ctr[0], ctr[1], ctr[2] + sum(dz for _, dz in profile) / len(profile))
    c = Vector(away)
    for f in bm.faces:
        if f.normal.dot(f.calc_center_median() - c) < 0:
            f.normal_flip()
    return bm


def _sensors(body, g, gl, add):
    # roof plinth: rounded pad 0.56 x 0.40 x 0.05 on the roof at x = -0.25, sitting into the roof arc
    xc = -0.25
    zr = roof_z(xc)
    pad = []
    for k in range(8):
        a = 2 * math.pi * (k + 0.5) / 8
        c, s = math.cos(a), math.sin(a)
        pad.append((xc + 0.28 * math.copysign(abs(c) ** 0.6, c), 0.20 * math.copysign(abs(s) ** 0.6, s)))
    zmin = min(roof_z(px) for px, _ in pad) - 0.015
    piece = K._p_prism(pad, (0, 0, zmin), (1, 0, 0), (0, 1, 0), (0, 0, zr + 0.05 - zmin))
    piece.faces.ensure_lookup_table()
    piece.faces.remove(piece.faces[0])                 # the underside sits inside the roof
    add(g, piece, PAINT, recalc=True)
    zp = zr + 0.05
    # main dome: body-colour base, dark glass band, cyan ring, satin dark cap with a slight crown
    c0 = (xc, 0.0, zp)
    add(g, _rev([(0.15, -0.012), (0.15, 0.073)], 10, c0), PAINT)
    add(g, _rev([(0.15, 0.073), (0.15, 0.163)], 10, c0), PAINT, color=C_GLASS)
    add(g, _rev([(0.153, 0.163), (0.153, 0.178)], 10, c0), CYAN)
    add(g, _rev([(0.149, 0.178), (0.149, 0.190), (0.115, 0.208), (0.0, DOME_TOP - zp)], 10, c0, away=(xc, 0.0, zp + 0.1)),
        PAINT, color=C_CAP)

    # corner pods: front fenders and rear quarters; drums on Mobile, stalk and dark glass band on Laptop
    for px, pz in ((1.72, 0.90), (-1.92, 1.06)):
        s = body.side(px, pz)
        if s is None:
            continue
        for sy in (1, -1):
            yc = sy * (s[0] + 0.035)
            add(g, _rev([(0.06, 0.0), (0.06, 0.10), (0.0, 0.10)], 6, (px, yc, pz - 0.05), away=(px, yc, pz - 0.02)), TRIM)
            add(gl, _rev([(0.064, 0.0), (0.064, 0.035)], 8, (px, yc, pz - 0.005)), PAINT, color=C_GLASS)
            add(gl, K._p_box(px - 0.03, min(yc, sy * s[0] - sy * 0.02), pz - 0.075, px + 0.03,
                             max(yc, sy * s[0] - sy * 0.02), pz - 0.045), TRIM, recalc=True)

    # Laptop: six camera lenses round the plinth, roof rear bar with two lens bumps, nose and tail pods
    for k in range(6):
        a = 2 * math.pi * k / 6
        lx, ly = xc + 0.30 * math.cos(a), 0.215 * math.sin(a)
        Mc = Matrix.Translation(Vector((lx, ly, zp - 0.025))) @ Matrix.Rotation(a, 4, "Z")
        piece = K._p_box(-0.015, -0.02, -0.018, 0.012, 0.02, 0.018)
        piece.transform(Mc)
        add(gl, piece, PAINT, color=C_GLASS, recalc=True)
    xb = -1.55
    zb = roof_z(xb)
    add(gl, K._p_box(xb - 0.05, -0.45, zb - 0.02, xb + 0.05, 0.45, zb + 0.04, bevel=0.012, segments=1), TRIM, recalc=True)
    for sy in (1, -1):
        add(gl, _rev([(0.03, 0.0), (0.028, 0.025), (0.0, 0.03)], 8, (xb, sy * 0.30, zb + 0.04), away=(xb, sy * 0.30, zb + 0.03)),
            PAINT, color=C_GLASS)
    # nose pod: flush dark oval 0.18 x 0.08 at z = 0.60
    xn = NOSE_PINCH[0] + 0.007
    oval = [(xn, 0.09 * math.cos(2 * math.pi * k / 12), 0.60 + 0.04 * math.sin(2 * math.pi * k / 12)) for k in range(12)]
    add(gl, _poly(oval, (1, 0, 0)), PAINT, color=C_GLASS)
    # tail pod: a drum r 0.05 lying on the deck edge above the lamp bar, looking aft, on a short stalk
    xt = TAIL_PINCH[0] + 0.10
    zt = body.top_z(xt)[0] + CROWN
    stalk = K._p_box(xt - 0.02, -0.02, zt - 0.02, xt + 0.02, 0.02, zt + 0.03)
    add(gl, stalk, TRIM, recalc=True)
    pod = _rev([(0.0, 0.0), (0.05, 0.0), (0.05, 0.07), (0.0, 0.07)], 8, (0, 0, 0), away=(0, 0, 0.035))
    pod.transform(Matrix.Translation(Vector((xt + 0.03, 0.0, zt + 0.08))) @ Matrix.Rotation(-math.pi / 2, 4, "Y"))
    add(gl, pod, TRIM)
    lens = _poly([(xt - 0.052, 0.035 * math.cos(2 * math.pi * k / 8), zt + 0.08 + 0.035 * math.sin(2 * math.pi * k / 8))
                  for k in range(8)], (-1, 0, 0))
    add(gl, lens, PAINT, color=C_GLASS)


def _xf(bm, t):
    bm.transform(Matrix.Translation(Vector(t)))
    return bm


def _details(body, gl, add):
    # door seams: dark lines at x = 0.95, -0.25 and -1.35 from the sill band to the beltline, each a low ridge
    # 8 mm wide whose two faces lean 50 degrees off the door (reads as a shut line, never coplanar with it)
    for xs in (0.95, -0.25, -1.35):
        h = body.half_at(xs)
        pts = h[1:8]
        za = arch_z(xs)
        z_start = (za + 0.01) if za is not None else h[2][1]
        rows = ([], [], [])
        for (y, z), k in zip(pts, range(len(pts))):
            if z < z_start - 1e-6:
                continue
            a, b = pts[max(k - 1, 0)], pts[min(k + 1, len(pts) - 1)]
            ty, tz = b[0] - a[0], b[1] - a[1]
            L = math.hypot(ty, tz) or 1.0
            ny, nz = tz / L, -ty / L
            for row, dx, off in zip(rows, (-0.004, 0.0, 0.004), (-0.001, 0.004, -0.001)):
                row.append((xs + dx, y + ny * off, z + nz * off))
        if len(rows[0]) < 2:
            continue
        for sy in (1, -1):
            for pair in ((rows[0], rows[1]), (rows[1], rows[2])):
                bm = _ribbon(lambda: _quad_strip(list(pair)), lambda c: (0, 1, 0.2))
                if sy < 0:
                    _mirror_y(bm)
                add(gl, bm, TRIM)
    # flush door handles: 0.16 x 0.03 dark slots under the beltline
    for xh in (0.30, -0.80):
        zt, _ = body.top_z(xh)
        _side_ribbon(add, gl, body, xh + 0.08, xh - 0.08, zt - 0.13, zt - 0.10, TRIM, off=0.009)
    # charge-port door outline on the left front fender (four thin strips)
    x0, x1, z0, z1 = 1.36, 1.20, 0.86, 0.94
    for (a0, a1, b0, b1) in ((x0, x1, z0, z0 + 0.008), (x0, x1, z1 - 0.008, z1)):
        _side_ribbon(add, gl, body, a0, a1, b0, b1, TRIM, off=0.009, both=False)
    for xe in (x0, x1 + 0.008):
        _side_ribbon(add, gl, body, xe, xe - 0.008, z0, z1, TRIM, off=0.009, both=False)
    # mirrors: teardrop housings on short stalks at the A-pillar base
    xm = 0.86
    zt, hwt = body.top_z(xm)
    for sy in (1, -1):
        house = K._p_lathe([(0.0, 0.0), (0.035, 0.01), (0.05, 0.06), (0.045, 0.14), (0.0, 0.17)], segments=8)
        house.transform(Matrix.Translation(Vector((xm, sy * (hwt + 0.0), zt + 0.10))) @ Matrix.Rotation(-sy * math.pi / 2, 4, "X")
                        @ Matrix.Diagonal((1.0, 1.4, 1.0, 1.0)) @ Matrix.Translation(Vector((0, 0, 0.02))))
        add(gl, house, PAINT, recalc=True)
        add(gl, K._p_box(xm - 0.025, min(sy * (hwt - 0.04), sy * (hwt + 0.03)), zt + 0.02,
                         xm + 0.025, max(sy * (hwt - 0.04), sy * (hwt + 0.03)), zt + 0.10), TRIM, recalc=True)
    # Rolled fender flange. Follow the actual cutout, including the short
    # upright ends, so the bright crown and its turned-under edge meet the shell.
    for xa in (AXLE, -AXLE):
        outer, crown, fold = [], [], []
        # The inner edge is a true semicircle; the shoulder blends it back
        # into the coarser opening in the shared shell.
        radius = 0.423
        arc = [(radius, 0.235)]
        for k in range(17):
            angle = math.pi * k / 16
            arc.append((radius * math.cos(angle), WHEEL_R + radius * math.sin(angle)))
        arc.append((-radius, 0.235))
        for dx, ze in arc:
            x = xa + dx
            h = body.half_at(x)
            # Move the attachment outward from the arc along its radius.
            nx = dx / radius
            nz = max(0.0, (ze - WHEEL_R) / radius)
            xout = x + 0.035 * nx
            zout = ze + 0.035 * nz
            shell = body.half_at(xout)
            side = body.side(xout, max(zout, shell[1][1]))
            outer.append((xout, (side[0] if side else shell[1][0]) + 0.006, zout))
            ye = h[1][0]
            crown.append((x, ye + 0.021, ze))
            fold.append((x, ye - 0.019, ze + 0.005))
        for sy in (1, -1):
            for rows, direction in (([outer, crown], (0, 1, 0.15)), ([crown, fold], (0, 0.2, -1))):
                bm = _ribbon(lambda: _quad_strip(rows), lambda c: direction)
                if sy < 0:
                    _mirror_y(bm)
                add(gl, bm, PAINT, soft=True)
