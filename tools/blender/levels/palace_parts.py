"""palace_parts: landmark builders for level_6_palace (Palace of Fine Arts, lagoon, keynote pavilion, sub-plinth chamber).

Original designs in the general spirit of a 1915 exposition rotunda and colonnade (travertine-coloured
Corinthian columns, coffered dome, weeping figures on plinths) and a 2026 lagoon-side keynote (stage,
truss, LED wall, folding chairs, marquee, pop-up tent). Nothing is copied from any existing game.

Conventions follow sotgg_kit (tools/blender/README.md): Blender Z-up metres, Mobile geometry first with
Laptop detail standing on top of it (never replacing it), finishes >= 10 mm proud, nothing coplanar
with a different material over a visible area, things on the ground sink 2-5 cm below grade.
"""

import math

import bmesh
from mathutils import Matrix, Vector

import sotgg_kit as K
import sotgg_outdoor as O

RISE_MAX = 0.30
DIRS = {"n": (0, 1), "s": (0, -1), "e": (1, 0), "w": (-1, 0)}


def _tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def _rz(a):
    return Matrix.Rotation(a, 4, "Z")


def _rx(a):
    return Matrix.Rotation(a, 4, "X")


def _ry(a):
    return Matrix.Rotation(a, 4, "Y")


def seg_frame(p0, p1, z):
    """Frame along a horizontal segment: local X along it, Y to its left, Z up. Returns (M, length)."""
    P0, P1 = Vector((p0[0], p0[1], 0.0)), Vector((p1[0], p1[1], 0.0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    return K._axes_frame((P0.x, P0.y, z), (u.x, u.y, 0.0), (-u.y, u.x, 0.0)), L


def tag(*vals):
    """Name-safe tag from coordinates (decimetres, `m` for minus): unique names for per-instance builders."""
    return "_".join(("m" if v < 0 else "") + str(abs(int(round(v * 10)))) for v in vals)


def polar(cx, cy, r, phi):
    return (cx + r * math.cos(phi), cy + r * math.sin(phi))


# ============================================================================ raw bmesh pieces


def hexa_bm(pts):
    """Hexahedron from 8 points: bottom quad p0..p3 then top quad p4..p7 (same winding)."""
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in pts]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([v[i] for i in f])
    return bm


def flat_bm(poly, z):
    """One upward-facing face from a convex plan polygon [(x, y)] at height z (a laptop paving tile, no sides)."""
    bm = bmesh.new()
    area = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    pts = poly if area > 0 else list(reversed(poly))
    bm.faces.new([bm.verts.new((x, y, z)) for x, y in pts])
    return bm


def rev_bm(profile, segments=16, phase=None, closed=False, a0=0.0, a1=None):
    """Surface of revolution about local Z without end caps. profile [(r, z)]; closed joins last to first."""
    full = a1 is None
    ph = (math.pi / segments if phase is None else phase) if full else 0.0
    n = segments if full else segments + 1
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        ring = []
        for i in range(n):
            a = ph + (2 * math.pi * i / segments if full else a0 + (a1 - a0) * i / segments)
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    pairs = list(zip(rings, rings[1:]))
    if closed:
        pairs.append((rings[-1], rings[0]))
    for ra, rb in pairs:
        for i in range(segments):
            j = (i + 1) % n if full else i + 1
            try:
                bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
            except ValueError:
                pass
    return bm


def fluted_bm(r0, r1, h, flutes=16, depth=0.07):
    """Open tapered shaft with sharp-arris flutes (2 vertices per flute), no caps."""
    bm = bmesh.new()
    n = flutes * 2
    rings = []
    for r, z in ((r0, 0.0), (r1, h)):
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n
            rr = r if i % 2 == 0 else r * (1.0 - depth)
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), z)))
        rings.append(ring)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
    return bm


def add_hexa(g, pts, mat):
    g.add(hexa_bm(pts), mat)


def annulus_sector(g, cx, cy, ri, ro, phi0, phi1, z0, z1, mat, n=None):
    """Annular sector slab (plan) from phi0 to phi1, as n hexahedra."""
    n = n or max(1, int(abs(phi1 - phi0) / math.radians(7.5)))
    for k in range(n):
        a = phi0 + (phi1 - phi0) * k / n
        b = phi0 + (phi1 - phi0) * (k + 1) / n
        p = [polar(cx, cy, ri, a), polar(cx, cy, ro, a), polar(cx, cy, ro, b), polar(cx, cy, ri, b)]
        if b < a:
            p = [p[0], p[3], p[2], p[1]]
        add_hexa(g, [(x, y, z0) for x, y in p] + [(x, y, z1) for x, y in p], mat)


def clip_poly(poly, a, b, c):
    """Keep the part of convex polygon `poly` [(x, y)] where a*x + b*y <= c."""
    out = []
    n = len(poly)
    for i in range(n):
        p, q = poly[i], poly[(i + 1) % n]
        fp, fq = a * p[0] + b * p[1] - c, a * q[0] + b * q[1] - c
        if fp <= 0:
            out.append(p)
        if (fp < 0 < fq) or (fq < 0 < fp):
            t = fp / (fp - fq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def circle_poly(cx, cy, r, n=32, phase=0.0):
    return [(cx + r * math.cos(phase + 2 * math.pi * k / n), cy + r * math.sin(phase + 2 * math.pi * k / n)) for k in range(n)]


def slab_poly(g, poly, z_top, thick, mat):
    if len(poly) >= 3:
        g.slab([(x, y, z_top) for x, y in poly], thick, mat, normal_hint=(0, 0, 1))


def rot_rect_cols(name, cx, cy, w, d, ang, z0, z1, n=None):
    """Axis-aligned COL_ boxes approximating a rectangle w (along ang) x d rotated by ang (radians):
    sliced along its length into n pieces, each piece's box fitted inside the rotated outline."""
    ux, uy = math.cos(ang), math.sin(ang)
    c, s = abs(ux), abs(uy)
    if min(c, s) < 1e-3:                 # axis aligned
        hx, hy = (w / 2, d / 2) if c > s else (d / 2, w / 2)
        K.col_box(name, cx - hx, cy - hy, z0, cx + hx, cy + hy, z1)
        return
    n = n or max(2, int(w / max(d, 0.4)) + 1)
    seg = w / n
    for k in range(n):
        t = -w / 2 + seg * (k + 0.5)
        px, py = cx + ux * t, cy + uy * t
        # inscribed box of a seg x d piece rotated by ang: half sizes shrink with the rotation
        hx = max(0.08, 0.5 * (seg * c + d * s) * 0.62)
        hy = max(0.08, 0.5 * (seg * s + d * c) * 0.62)
        K.col_box(f"{name}_{k}", px - hx, py - hy, z0, px + hx, py + hy, z1)


# ============================================================================ stairs and doors


def utility_stair(name, start, direction, rise, run, width, steps, mat, nosing=None, rails=("l", "r"), rail_mat=("brass", "7a5e3a"),
                  z_base=None, rail_v=None, rail_from=1, rail_to=None):
    """Straight solid-block stair: `start` = floor point at the face of the first riser on the centreline,
    `direction` = uphill. NAV_<name>_tread_<kk> per tread, stepped COL_ solids under the flight, wall-bracket
    handrails at +/- rail_v (default just inside the tread edge). Returns key points."""
    if rise > RISE_MAX + 1e-9:
        raise ValueError(f"stair rise {rise} exceeds {RISE_MAX}")
    fx, fy = DIRS[direction]
    U = Vector((fx, fy, 0.0))
    Lf = Vector((-fy, fx, 0.0))
    M = K._axes_frame(start, U, Lf)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    z0 = start[2]
    zb = (z0 - 0.3) if z_base is None else z_base
    Wh = width / 2
    for k in range(1, steps + 1):
        u0, u1 = (k - 1) * run, k * run
        zt = k * rise
        g.box((u0, -Wh, zb - z0), (u1, Wh, zt), mat, M)
        if nosing is not None:
            gl.box((u0 - 0.012, -Wh + 0.05, zt - 0.03), (u0 + 0.04, Wh - 0.05, zt + 0.012), nosing, M)
        lo, hi = K._aabb(M, u0, -Wh, 0, u1, Wh, 0)
        K.nav_box(f"{name}_tread_{k:02d}", lo.x, lo.y, hi.x, hi.y, z0 + zt)
        if k >= 4:
            lo, hi = K._aabb(M, u0, -Wh, zb - z0, u1, Wh, (k - 3) * rise - 0.02)
            K.col_box(f"{name}_under_{k:02d}", *lo, *hi)
    L = steps * run
    H = steps * rise
    rv = (Wh - 0.07) if rail_v is None else rail_v
    for side in rails:
        v = rv if side == "l" else -rv
        vw = (Wh + 0.004) if side == "l" else -(Wh + 0.004)
        ua = (rail_from - 1) * run + 0.15
        ub = (rail_to * run if rail_to else L) - 0.15
        za, zbb = (int(ua / run) + 1) * rise + 0.9, (int(ub / run) + 1) * rise + 0.9
        A, B = Vector((ua, v, za)), Vector((ub, v, zbb))
        d = (B - A)
        Lr = d.length
        dn = d.normalized()
        up = Vector((0, 0, 1)) - dn * dn.z
        up.normalize()
        sv = dn.cross(up)
        Mr = M @ Matrix(((dn.x, sv.x, up.x, A.x), (dn.y, sv.y, up.y, A.y), (dn.z, sv.z, up.z, A.z), (0, 0, 0, 1)))
        g.lathe([(0.0, 0.0), (0.024, 0.0), (0.024, Lr), (0.0, Lr)], (0, 0, 0), rail_mat, segments=6, M=Mr @ _ry(math.pi / 2))
        nb = max(2, int(Lr / 1.3) + 1)
        for i in range(nb):
            t = i / (nb - 1)
            P = A + d * t
            # bracket from the wall to the rail
            g.box((P.x - 0.015, min(v, vw), P.z - 0.08), (P.x + 0.015, max(v, vw), P.z - 0.03), rail_mat, M)
    T.finish(collide=False)
    top = M @ Vector((L, 0, H))
    return {"top_center": (top.x, top.y, top.z), "length": L, "frame": M}


def _door_props(obj, door_id, from_zone, to_zone, motion, transition_hotspot=None, starts_open=False, offset=None, open_yaw=None):
    obj["sotgg_door_id"] = door_id
    obj["sotgg_from_zone"] = from_zone
    obj["sotgg_to_zone"] = to_zone
    obj["sotgg_motion"] = motion
    if motion == "slide":
        obj["sotgg_slide_offset"] = list(offset)
    else:
        obj["sotgg_open_yaw"] = float(open_yaw)
    if transition_hotspot:
        obj["sotgg_transition_hotspot"] = transition_hotspot
    obj["sotgg_starts_open"] = bool(starts_open)
    obj["sotgg_solid_id"] = f"door_{door_id}"


def stone_hatch(door_id, x0, y0, x1, y1, z_top, offset, from_zone, to_zone, transition_hotspot, stone, bronze, solid_z=(-0.35, 0.25)):
    """Travertine floor slab over a stair opening, framed in a bronze band with two flush ring pulls and
    an engraved compass inlay; slides by `offset` (it sinks into the floor as it goes). DOOR_<id> plus its
    closed solid COL_door_<id> (low: a kerb the capsule cannot step onto)."""
    g = K.Geo()
    zb = z_top + 0.012
    t = 0.05
    g.box((x0 + 0.04, y0 + 0.04, zb - 0.02), (x1 - 0.04, y1 - 0.04, zb + t), stone, bevel=0.006)
    for (a0, b0, a1, b1) in ((x0, y0, x1, y0 + 0.04), (x0, y1 - 0.04, x1, y1), (x0, y0 + 0.04, x0 + 0.04, y1 - 0.04),
                             (x1 - 0.04, y0 + 0.04, x1, y1 - 0.04)):
        g.box((a0, b0, zb - 0.02), (a1, b1, zb + t + 0.012), bronze)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    g.lathe([(0.0, 0.0), (0.32, 0.0), (0.32, 0.012), (0.0, 0.012)], (cx, cy, zb + t), bronze, segments=16)
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.2, 0.024), (0.0, 0.024)], (cx, cy, zb + t), stone, segments=8, phase=0.0)
    for px in (x0 + 0.3, x1 - 0.3):
        g.lathe([(0.07, 0.0), (0.09, 0.0), (0.09, 0.014), (0.07, 0.014)], (px, cy, zb + t), bronze, segments=10)
    o = g.build(f"DOOR_{door_id}")
    _door_props(o, door_id, from_zone, to_zone, "slide", transition_hotspot, offset=offset)
    K.col_box(f"door_{door_id}", x0, y0, z_top + solid_z[0], x1, y1, z_top + solid_z[1])
    return o


def bronze_gate(door_id, x0, x1, y, z, height, offset_x, from_zone, to_zone, transition_hotspot, iron=("castIron", "2e2c2a"),
                bronze=("brass", "7a5e3a"), starts_open=True):
    """Sliding wrought-iron gate with bronze rosettes and spear finials, spanning x0..x1 on line y."""
    g = K.Geo()
    L = x1 - x0
    g.box((x0, y - 0.03, z + 0.06), (x1, y + 0.03, z + 0.16), iron)
    g.box((x0, y - 0.03, z + height - 0.12), (x1, y + 0.03, z + height - 0.02), iron)
    g.box((x0, y - 0.025, z + height * 0.5), (x1, y + 0.025, z + height * 0.5 + 0.07), iron)
    n = int(L / 0.18)
    for i in range(n + 1):
        x = x0 + L * i / n
        g.box((x - 0.013, y - 0.013, z + 0.16), (x + 0.013, y + 0.013, z + height + 0.08), iron)
        g.prism([(x - 0.03, z + height + 0.08), (x, z + height + 0.2), (x + 0.03, z + height + 0.08)], (0, y - 0.008, 0),
                (1, 0, 0), (0, 0, 1), (0, 0.016, 0), bronze)
    for k in range(int(L / 0.6)):
        xc = x0 + 0.3 + 0.6 * k
        g.add(K._p_lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.02), (0.0, 0.02)], segments=8), bronze,
              _tr(xc, y + 0.026, z + height * 0.5 + 0.035) @ _rx(-math.pi / 2))
    for sx in (x0 + 0.04, x1 - 0.04):
        g.box((sx - 0.045, y - 0.045, z + 0.04), (sx + 0.045, y + 0.045, z + height + 0.05), iron)
    o = g.build(f"DOOR_{door_id}")
    _door_props(o, door_id, from_zone, to_zone, "slide", transition_hotspot, starts_open=starts_open, offset=(offset_x, 0.0, 0.0))
    K.col_box(f"door_{door_id}", x0, y - 0.08, z, x1, y + 0.08, z + height)
    return o


# ============================================================================ classical orders


def column(T, x, y, z, h, r, stone, *, mobile_seg=10, cap=True, plinth=True, flutes=16, lite=False, two_tier=False):
    """Corinthian column standing on z: square plinth, moulded base, tapered shaft (Laptop: sharp-arris
    fluting around a slimmer Mobile shaft), bell capital with acanthus leaves and corner volutes (Laptop)
    under a square abacus. Returns the abacus top z."""
    g, gl = T["mobile"], T["laptop"]
    ph = 0.36 * r if plinth else 0.0
    if plinth:
        g.box((x - 1.32 * r, y - 1.32 * r, z - 0.02), (x + 1.32 * r, y + 1.32 * r, z + ph), stone, bevel=0.0 if lite else 0.01)
    bh = 0.42 * r
    if lite:
        g.lathe([(1.2 * r, 0.0), (1.2 * r, 0.14 * r), (0.98 * r, 0.42 * r), (0.0, 0.42 * r)], (x, y, z + ph), stone, segments=mobile_seg)
    else:
        g.lathe([(1.2 * r, 0.0), (1.2 * r, 0.1 * r), (1.06 * r, 0.22 * r), (1.12 * r, 0.3 * r), (0.98 * r, 0.42 * r), (0.0, 0.42 * r)],
                (x, y, z + ph), stone, segments=mobile_seg)
    ch = 1.15 * r * 2 * 0.85 if cap else 0.3 * r
    z_s0 = z + ph + bh
    z_s1 = z + h - ch
    rt = 0.94 * r                         # entasis: the shaft tapers 6 percent from foot to capital (docs/11 B5-3)
    g.lathe([(0.88 * r, 0.0), (0.88 * rt, z_s1 - z_s0), (0.0, z_s1 - z_s0)], (x, y, z_s0 - 0.01), stone, segments=mobile_seg)
    gl.add(fluted_bm(r * 0.99, rt * 0.99, z_s1 - z_s0 - 0.04, flutes=flutes), stone, _tr(x, y, z_s0 + 0.0))
    if cap:
        bell = ([(rt * 1.04, 0.0), (rt * 1.12, ch * 0.45), (rt * 1.42, ch * 0.82), (0.0, ch * 0.82)] if lite else
                [(rt * 1.04, 0.0), (rt * 1.1, 0.06), (rt * 1.0, 0.1), (rt * 1.12, ch * 0.45), (rt * 1.42, ch * 0.82), (0.0, ch * 0.82)])
        g.lathe(bell, (x, y, z_s1 - 0.005), stone, segments=mobile_seg)
        a = 1.5 * rt
        g.box((x - a, y - a, z_s1 + ch * 0.82 - 0.01), (x + a, y + a, z + h), stone, bevel=0.0 if lite else 0.012)
        # acanthus: two tiers of eight leaves leaning out from the bell; volutes under the abacus corners
        for tier, (zz, hh, rr) in enumerate(((0.06, 0.4, 1.06),) if lite and not two_tier else ((0.06, 0.4, 1.06), (0.3, 0.42, 1.22))):
            for k in range(8):
                ang = 2 * math.pi * (k + 0.5 * tier) / 8
                Ml = _tr(x, y, z_s1 + ch * zz) @ _rz(ang) @ _tr(rt * rr, 0, 0) @ _ry(-0.35)
                gl.prism([(-0.11 * r, 0.0), (0.11 * r, 0.0), (0.07 * r, ch * hh * 0.8), (0.0, ch * hh), (-0.07 * r, ch * hh * 0.8)],
                         (0, 0.0, 0), (0, 1, 0), (0, 0, 1), (0.035 * r, 0, 0), stone, Ml)
        for k in range(4):
            ang = math.pi / 4 + k * math.pi / 2
            px, py = x + math.cos(ang) * rt * 1.5, y + math.sin(ang) * rt * 1.5
            gl.add(K._p_lathe([(0.0, 0.0), (0.12 * r, 0.0), (0.12 * r, 0.16 * r), (0.0, 0.16 * r)], segments=5 if lite else 8), stone,
                   _tr(px, py, z_s1 + ch * 0.66) @ _rz(ang) @ _ry(math.pi / 2) @ _tr(0, 0, -0.08 * r))
    else:
        g.box((x - 1.1 * r, y - 1.1 * r, z_s1 - 0.005), (x + 1.1 * r, y + 1.1 * r, z + h), stone, bevel=0.01)
    return z + h


# ============================================================================ sculpture, urns, planters, balustrades


def urn(g, x, y, z, s, mat, segments=12):
    """Classical garden urn on a short socle: foot, gadrooned body, rolled lip (one lathe)."""
    prof = [(0.0, 0.0), (0.2, 0.0), (0.2, 0.06), (0.12, 0.1), (0.1, 0.22), (0.18, 0.3), (0.3, 0.42), (0.33, 0.56), (0.28, 0.7),
            (0.31, 0.74), (0.34, 0.8), (0.3, 0.82), (0.24, 0.78), (0.0, 0.78)]
    g.lathe([(r * s, zz * s) for r, zz in prof], (x, y, z), mat, segments=segments)


def planter(T, x, y, z, w, d, h, stone, leaf, soil, shrubs=True):
    """Travertine planter box with a moulded cap, a soil bed 6 cm under the cap and clipped shrubs."""
    g, gl = T["mobile"], T["laptop"]
    g.box((x - w / 2, y - d / 2, z - 0.03), (x + w / 2, y + d / 2, z + h - 0.06), stone)
    t = 0.07
    for (a0, b0, a1, b1) in ((x - w / 2 - 0.02, y - d / 2 - 0.02, x + w / 2 + 0.02, y - d / 2 + t),
                             (x - w / 2 - 0.02, y + d / 2 - t, x + w / 2 + 0.02, y + d / 2 + 0.02),
                             (x - w / 2 - 0.02, y - d / 2 + t, x - w / 2 + t, y + d / 2 - t),
                             (x + w / 2 - t, y - d / 2 + t, x + w / 2 + 0.02, y + d / 2 - t)):
        g.box((a0, b0, z + h - 0.06), (a1, b1, z + h), stone)
    g.box((x - w / 2 + t, y - d / 2 + t, z + h - 0.2), (x + w / 2 - t, y + d / 2 - t, z + h - 0.075), soil)
    if shrubs:
        n = max(1, int(w / 0.8))
        for k in range(n):
            px = x - w / 2 + w * (k + 0.5) / n
            rr = min(d * 0.42, 0.45)
            O.shrub(f"{T.name}_shrub_{tag(px, y)}", (px, y, z + h - 0.12), radius=rr, height=rr * 1.5, leaf=leaf,
                    tier_level=None if k % 2 == 0 else "laptop")


def balustrade(name, pts, z, stone, height=1.0, spacing=0.36, collide=True, col_name=None, pier_every=0.0):
    """Stone balustrade along a polyline: plinth, square Mobile balusters (Laptop: turned vase balusters
    around them), moulded rail, piers at the ends (and every `pier_every` m)."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    for si, (p0, p1) in enumerate(zip(pts, pts[1:])):
        M, L = seg_frame(p0, p1, z)
        g.box((0.0, -0.17, -0.03), (L, 0.17, 0.16), stone, M, bevel=0.01)
        g.box((0.0, -0.15, height - 0.14), (L, 0.15, height), stone, M, bevel=0.015)
        n = max(1, int(L / spacing))
        for i in range(n):
            a = L * (i + 0.5) / n
            if i % 2 == 0:     # Mobile keeps every second square baluster (docs/11 B5 budget); the Laptop vases fill every bay
                g.box((a - 0.035, -0.035, 0.16), (a + 0.035, 0.035, height - 0.14), stone, M)
            gl.add(K._p_lathe([(0.06, 0.0), (0.1, 0.26), (0.05, 0.56), (0.06, 0.64)], segments=5), stone,
                   M @ _tr(a, 0, 0.16) @ Matrix.Diagonal((1.0, 1.0, (height - 0.3) / 0.64, 1.0)))
        piers = [0.0, L]
        if pier_every > 0:
            k = int(L / pier_every)
            piers += [L * i / (k + 1) for i in range(1, k + 1)] if k else []
        for a in piers:
            a = min(max(a, 0.2), L - 0.2)
            g.box((a - 0.2, -0.2, -0.03), (a + 0.2, 0.2, height + 0.05), stone, M, bevel=0.012)
            gl.box((a - 0.23, -0.23, height + 0.05), (a + 0.23, 0.23, height + 0.11), stone, M, bevel=0.01)
        if collide:
            lo, hi = K._aabb(M, -0.05, -0.2, 0.0, L + 0.05, 0.2, height + 0.05)
            K.col_box(f"{col_name or name}_{si}", *lo, *hi)
    return T.finish(collide=False)


def weeping_figure(T, x, y, z, facing_phi, stone, *, simple=False):
    """A standing draped figure grieving against a square pillar at her side: long skirt, slightly bowed
    torso, one forearm laid on the pillar top with the bowed head resting on it, the other arm hanging,
    a fold of drapery down the back (an original, simple sculptural mass about 2 m tall). Her front
    faces facing_phi; the pillar stands at her right (local +X)."""
    g, gl = T["mobile"], T["laptop"]
    M = _tr(x, y, z) @ _rz(facing_phi - math.pi / 2)    # local +Y = front
    # pillar with a moulded cap
    g.box((0.32, -0.24, 0.0), (0.8, 0.24, 1.42), stone, M, bevel=0.0 if simple else .02)
    g.box((0.28, -0.28, 1.42), (0.84, 0.28, 1.5), stone, M, bevel=0.0 if simple else .015)
    gl.box((0.28, -0.28, 0.0), (0.84, 0.28, 0.12), stone, M, bevel=0.01)
    # long draped skirt, hem flared on the ground
    g.add(K._p_lathe([(0.0, 0.0), (0.36, 0.0), (0.34, 0.12), (0.27, 0.6), (0.21, 1.05), (0.19, 1.12), (0.0, 1.14)], segments=6 if simple else 10), stone, M)
    # torso leaning towards the pillar and bowed forward
    Mt = M @ _tr(0.02, 0.0, 1.08) @ _ry(0.28) @ _rx(0.22)
    g.add(K._p_lathe([(0.0, 0.0), (0.19, 0.0), (0.21, 0.22), (0.2, 0.42), (0.13, 0.52), (0.0, 0.55)], segments=6 if simple else 8), stone, Mt)
    # forearm laid along the pillar top, head resting on it
    g.box((0.22, -0.02, 1.5), (0.72, 0.16, 1.6), stone, M, bevel=0.0 if simple else .03)
    g.add(K._p_lathe([(0.0, 0.0), (0.09, 0.02), (0.12, 0.11), (0.11, 0.2), (0.0, 0.25)], segments=8), stone,
          M @ _tr(0.36, 0.1, 1.58) @ _ry(0.9) @ _rx(0.4))
    # upper arm from the shoulder down to the forearm, other arm hanging at her side
    g.box((0.12, -0.02, 1.42), (0.3, 0.14, 1.6), stone, M, bevel=0.0 if simple else .03)
    g.add(K._p_lathe([(0.0, 0.0), (0.055, 0.0), (0.05, 0.62), (0.0, 0.64)], segments=6), stone, M @ _tr(-0.2, 0.02, 0.92) @ _ry(-0.12))
    # hair knot and a drapery fold down the back (Laptop)
    gl.add(K._p_lathe([(0.0, 0.0), (0.06, 0.0), (0.05, 0.07), (0.0, 0.08)], segments=8), stone, M @ _tr(0.3, 0.02, 1.8) @ _ry(0.9))
    gl.box((-0.07, -0.24, 0.12), (0.05, -0.17, 1.45), stone, M, bevel=0.02)


def folding_chair(g, gl, x, y, z, phi, frame, seat):
    """Event chair: four legs (the back pair runs up as the back posts), seat, back panel. Faces phi."""
    M = _tr(x, y, z) @ _rz(phi - math.pi / 2)
    for sx in (-0.19, 0.19):
        g.box((sx - 0.015, 0.16, -0.02), (sx + 0.015, 0.19, 0.44), frame, M)
        g.box((sx - 0.015, -0.24, -0.02), (sx + 0.015, -0.21, 0.9), frame, M)
    g.box((-0.23, -0.2, 0.44), (0.23, 0.22, 0.48), seat, M)
    g.box((-0.17, -0.26, 0.6), (0.17, -0.245, 0.86), seat, M)
    gl.box((-0.175, 0.165, 0.2), (0.175, 0.185, 0.23), frame, M)


def truss(g, p0, p1, size, mat, gl=None):
    """Square aluminium box truss between two 3D points: four chords (Mobile) and zig-zag lacing (Laptop)."""
    P0, P1 = Vector(p0), Vector(p1)
    d = P1 - P0
    L = d.length
    dn = d.normalized()
    up = Vector((0, 0, 1)) if abs(dn.z) < 0.9 else Vector((1, 0, 0))
    sv = dn.cross(up).normalized()
    uv = sv.cross(dn).normalized()
    M = Matrix(((dn.x, sv.x, uv.x, P0.x), (dn.y, sv.y, uv.y, P0.y), (dn.z, sv.z, uv.z, P0.z), (0, 0, 0, 1)))
    h = size / 2
    for a in (-h, h):
        for b in (-h, h):
            g.add(K._p_lathe([(0.0, 0.0), (0.024, 0.0), (0.024, L), (0.0, L)], segments=5), mat, M @ _tr(0, a, b) @ _ry(math.pi / 2))
    if gl is not None:
        n = max(1, int(L / (size * 2.5)))
        for i in range(n):
            u0, u1 = L * i / n, L * (i + 1) / n
            for (a0, b0, a1, b1) in ((-h, -h, -h, h), (h, -h, h, h)):
                A = M @ Vector((u0, a0, b0))
                B = M @ Vector((u1, a1, b1))
                e = B - A
                ln = e.length
                en = e.normalized()
                upv = Vector((0, 0, 1)) if abs(en.z) < 0.95 else Vector((1, 0, 0))
                s2 = en.cross(upv).normalized()
                u2 = s2.cross(en)
                Me = Matrix(((s2.x, u2.x, en.x, A.x), (s2.y, u2.y, en.y, A.y), (s2.z, u2.z, en.z, A.z), (0, 0, 0, 1)))
                gl.add(K._p_lathe([(0.0, 0.0), (0.012, 0.0), (0.012, ln), (0.0, ln)], segments=4), mat, Me)


# ============================================================================ lamps and garden beds (Phase 4c)
# Trees and shrubs come from the shared outdoor library (sotgg_outdoor: O.tree, O.shrub); the
# level-local cypress / eucalyptus / shrub lathes that stood here are gone.


def bracket_lantern(name, at, facing, metal, glass=("lamp", "ffc98a"), reach=0.34):
    """Wall bracket lantern for the gate pylons (K.wall_sconce has always-on `emissive` glass; an outdoor
    lamp head needs `lamp` glass, dim by day): backplate, square arm, four-sided lantern with a cap.
    `at` = backplate centre on the wall face. Returns the bulb location."""
    x, y, z = at
    M = K.frame((x, y, z), facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.07, 0.0, -0.16), (0.07, 0.025, 0.16), metal, M, bevel=0.01)
    g.box((-0.018, 0.025, -0.018), (0.018, reach, 0.018), metal, M)
    gl.box((-0.012, 0.025, -0.14), (0.012, 0.05, 0.0), metal, M)                    # brace (Laptop)
    g.lathe([(0.0, -0.06), (0.07, -0.06), (0.1, 0.0), (0.0, 0.0)], (0, reach, 0.0), metal, segments=4, phase=math.pi / 4, M=M)
    g.lathe([(0.0, 0.0), (0.095, 0.0), (0.125, 0.3), (0.0, 0.3)], (0, reach, 0.0), glass, segments=4, phase=math.pi / 4, M=M)
    g.lathe([(0.0, 0.0), (0.17, 0.0), (0.15, 0.03), (0.04, 0.15), (0.0, 0.2)], (0, reach, 0.3), metal, segments=4, phase=math.pi / 4,
            M=M)
    T.finish(collide=False)
    return M @ Vector((0, reach, 0.16))


def garden_bed(name, x0, y0, x1, y1, z, stone, soil, kerb=0.18):
    """Raised planting bed on the lawn: a travertine kerb (four bevelled boards, `kerb` high) round a
    mulch bed 6 cm under its top. One COL_ over the whole bed so nobody walks through what grows in it
    (the kerb shows the boundary on every tier, whatever is planted on Laptop only)."""
    T = K.Tiered(name)
    g = T["mobile"]
    t = 0.14
    for (a0, b0, a1, b1) in ((x0, y0, x1, y0 + t), (x0, y1 - t, x1, y1), (x0, y0 + t, x0 + t, y1 - t), (x1 - t, y0 + t, x1, y1 - t)):
        g.box((a0, b0, z - 0.05), (a1, b1, z + kerb), stone)
    g.box((x0 + t, y0 + t, z - 0.05), (x1 - t, y1 - t, z + kerb - 0.06), soil)
    T.finish(collide=False)
    K.col_box(name, x0, y0, z, x1, y1, z + 1.0)


# ============================================================================ event dressing


def marquee(T, x0, y0, x1, y1, z, h, cloth, frame, open_side="s", ridge=1.1):
    """Event marquee: aluminium poles, valance, gabled roof (ridge along x), cloth walls on three sides
    (the `open_side` stays open with a valance). Walls stand 15 mm inside the pole line."""
    g, gl = T["mobile"], T["laptop"]
    zr = z + h
    mid_x = (x0 + x1) / 2
    for side, py in (("s", y0), ("n", y1)):
        xs = (x0, x1) if side == open_side else (x0, mid_x, x1)
        for px in xs:
            g.box((px - .04, py - .04, z - .02), (px + .04, py + .04, zr), frame)
        if side == open_side:
            g.box((x0, py - .04, zr - .16), (x1, py + .04, zr - .012), frame)
    ym = (y0 + y1) / 2
    for sy, ya in ((1, y0), (-1, y1)):
        g.slab([(x0 - 0.15, ya - sy * 0.15, zr), (x1 + 0.15, ya - sy * 0.15, zr), (x1 + 0.15, ym, zr + ridge), (x0 - 0.15, ym, zr + ridge)],
               0.03, cloth, normal_hint=(0, -sy, 1))
    for xa, sx in ((x0, 1), (x1, -1)):
        g.prism([(y0, zr + 0.001), (y1, zr + 0.001), (ym, zr + ridge - 0.02)], (xa + sx * 0.03, 0, 0), (0, 1, 0), (0, 0, 1),
                (sx * 0.02, 0, 0), cloth)
    sides = {"n": (x0, y1 - 0.06, x1, y1 - 0.045), "s": (x0, y0 + 0.045, x1, y0 + 0.06),
             "w": (x0 + 0.045, y0, x0 + 0.06, y1), "e": (x1 - 0.06, y0, x1 - 0.045, y1)}
    for side, (a0, b0, a1, b1) in sides.items():
        if side == open_side:
            g.box((a0, b0, zr - 0.35), (a1, b1, zr - 0.02), cloth)
        else:
            g.box((a0, b0, z - 0.01), (a1, b1, zr - 0.02), cloth)
            K.col_box(f"marquee_{side}_{int(x0 * 10)}_{int(y0 * 10)}", a0 - 0.03, b0 - 0.03, z, a1 + 0.03, b1 + 0.03, zr)


def popup_tent(T, x0, y0, x1, y1, z, h, cloth, frame, name):
    """Square pop-up canopy: four legs with feet, scissor brace (Laptop), pyramid roof, valance."""
    g, gl = T["mobile"], T["laptop"]
    for px in (x0, x1):
        for py in (y0, y1):
            g.box((px - 0.03, py - 0.03, z - 0.02), (px + 0.03, py + 0.03, z + h), frame)
            g.box((px - 0.09, py - 0.09, z - 0.02), (px + 0.09, py + 0.09, z + 0.015), frame)
            K.col_box(f"{name}_leg_{int(px * 10)}_{int(py * 10)}", px - 0.06, py - 0.06, z, px + 0.06, py + 0.06, z + h)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    e = 0.05
    corners = [(x0 - e, y0 - e), (x1 + e, y0 - e), (x1 + e, y1 + e), (x0 - e, y1 + e)]
    for i in range(4):
        a, b = corners[i], corners[(i + 1) % 4]
        g.slab([(a[0], a[1], z + h), (b[0], b[1], z + h), (cx, cy, z + h + 0.9)], 0.025, cloth, normal_hint=(0, 0, 1))
    for (a0, b0, a1, b1) in ((x0 - e, y0 - e - 0.012, x1 + e, y0 - e), (x0 - e, y1 + e, x1 + e, y1 + e + 0.012),
                             (x0 - e - 0.012, y0 - e, x0 - e, y1 + e), (x1 + e, y0 - e, x1 + e + 0.012, y1 + e)):
        g.box((a0, b0, z + h - 0.28), (a1, b1, z + h - 0.01), cloth)
    for (ax, ay, bx, by) in ((x0, y0, x1, y0), (x0, y1, x1, y1), (x0, y0, x0, y1), (x1, y0, x1, y1)):
        gl.box((min(ax, bx) - 0.012, min(ay, by) - 0.012, z + h - 0.12), (max(ax, bx) + 0.012, max(ay, by) + 0.012, z + h - 0.09), frame)


def speaker_box(g, gl, x, y, z, phi, w=0.55, d=0.45, h=0.75, body=("castIron", "1e1e20"), grille=("castIron", "3a3a3e")):
    M = _tr(x, y, z) @ _rz(phi - math.pi / 2)
    g.box((-w / 2, -d / 2, 0.0), (w / 2, d / 2, h), body, M, bevel=0.015)
    g.box((-w / 2 + 0.04, d / 2, 0.05), (w / 2 - 0.04, d / 2 + 0.012, h - 0.05), grille, M)
    gl.add(K._p_lathe([(0.0, 0.0), (w * 0.3, 0.0), (w * 0.3, 0.012), (0.0, 0.012)], segments=12), body,
           M @ _tr(0, d / 2 + 0.012, h * 0.38) @ _rx(-math.pi / 2))


def road_case(g, gl, x, y, z, w, d, h, body, metal, phi=0.0):
    M = _tr(x, y, z) @ _rz(phi)
    g.box((-w / 2, -d / 2, 0.0), (w / 2, d / 2, h), body, M, bevel=0.012)
    gl.box((-w / 2 - 0.012, -d / 2 - 0.012, -0.012), (w / 2 + 0.012, d / 2 + 0.012, 0.04), metal, M)
    gl.box((-w / 2 - 0.012, -d / 2 - 0.012, h - 0.04), (w / 2 + 0.012, d / 2 + 0.012, h + 0.012), metal, M)
    gl.box((-w / 2 - 0.024, -0.08, h * 0.5 - 0.03), (-w / 2, 0.08, h * 0.5 + 0.03), metal, M)
    gl.box((w / 2, -0.08, h * 0.5 - 0.03), (w / 2 + 0.024, 0.08, h * 0.5 + 0.03), metal, M)


def arched_window(g, gl, M, a0, a1, z0, z1, frame, pane):
    """Arched window on a wall frame M (x along the wall, y out of the face): stone surround 30 mm proud,
    a lit pane (`O.lit_pane`, a `window:*` material) 12 mm proud of the wall whose square head is
    masked by stone spandrels. The dressed arch ring and mullions are Laptop detail."""
    w = a1 - a0
    r = w / 2
    cx = (a0 + a1) / 2
    zs = z1 - r
    # the pane runs 20 mm under the jambs and spandrels on both sides so its end faces are buried
    O.lit_pane(g, (a0 - 0.02, 0.012, z0), (a1 + 0.02, 0.024, z1 - 0.02), pane, bays=1, M=M)
    pts = [(cx + r * math.cos(math.pi * i / 10), zs + r * math.sin(math.pi * i / 10)) for i in range(11)]
    # spandrels: the corners of the pane's square head, outside the arch
    g.prism([(cx, z1), (a1 + 0.04, z1), (a1 + 0.04, zs)] + pts[:5], (0, 0.0, 0), (1, 0, 0), (0, 0, 1), (0, 0.05, 0), frame, M)
    g.prism([(a0 - 0.04, zs), (a0 - 0.04, z1), (cx, z1)] + pts[6:], (0, 0.0, 0), (1, 0, 0), (0, 0, 1), (0, 0.05, 0), frame, M)
    # surround: jambs + arch ring
    g.box((a0 - 0.12, 0.0, z0 - 0.12), (a1 + 0.12, 0.05, z0), frame, M)
    for a in (a0 - 0.12, a1):
        g.box((a, 0.0, z0), (a + 0.12, 0.05, zs), frame, M)
    ring_o = [(cx + (r + 0.12) * math.cos(math.pi * i / 10), zs + (r + 0.12) * math.sin(math.pi * i / 10)) for i in range(11)]
    gl.prism(ring_o + list(reversed(pts)), (0, 0.0, 0), (1, 0, 0), (0, 0, 1), (0, 0.05, 0), frame, M)
    gl.box((cx - 0.03, 0.024, z0), (cx + 0.03, 0.044, z1 - 0.02), frame, M)
    gl.box((a0, 0.024, zs - 0.03), (a1, 0.044, zs + 0.03), frame, M)
    for k in (1, 3):
        xm = a0 + w * k / 4
        gl.box((xm - 0.018, 0.024, z0), (xm + 0.018, 0.04, zs - 0.03), frame, M)
    gl.box((a0, 0.024, z0 + (zs - z0) * 0.5 - 0.018), (a1, 0.04, z0 + (zs - z0) * 0.5 + 0.018), frame, M)


def batch_tints(obj, palettes):
    """Keep a chunk's variants of one material kind as vertex tints on a shared material."""
    mesh = obj.data
    replacements = {}
    for i, material in enumerate(mesh.materials):
        base = palettes.get(material.name)
        if base and material.name != base.name:
            tint = tuple(material.diffuse_color[channel] / base.diffuse_color[channel] for channel in range(3))
            replacements[i] = (base, tint)
    if not replacements:
        return

    attr = mesh.color_attributes.get(K.COLOR_LAYER)
    had_color = attr is not None
    if attr is None:
        attr = mesh.color_attributes.new(name=K.COLOR_LAYER, type="BYTE_COLOR", domain="CORNER")
    for polygon in mesh.polygons:
        replacement = replacements.get(polygon.material_index)
        tint = replacement[1] if replacement else (1, 1, 1)
        for index in polygon.loop_indices:
            current = attr.data[index].color if had_color else (1, 1, 1, 1)
            attr.data[index].color = (*[current[channel] * tint[channel] for channel in range(3)], 1)
    for i, (base, _) in replacements.items():
        mesh.materials[i] = base
