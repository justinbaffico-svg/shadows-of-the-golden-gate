"""level_3_wharf_parts: waterfront builders for level_3_wharf (Fisherman's Wharf district).

Original designs (genre feel only): concrete and steel utility stairs, sliding hatches and a rolling
pier gate (doors), pier decks with pilings and railings, a cable car, its turntable and the gripman
kiosk, small fishing boats, sea lions on floats, street furniture and two-storey waterfront shops.

Conventions follow sotgg_kit (README "Conventions"): Blender Z-up metres, `facing` 'n'/'s'/'e'/'w'
or degrees, Mobile geometry first with Laptop detail on top, no two faces of different materials
facing the same way within 8 mm (check f), things on the ground sink below grade.
"""

import math

import bmesh

from mathutils import Matrix, Vector

import sotgg_kit as K
import sotgg_outdoor as O

RISE_MAX = 0.30
LIT_HEX = "f2c890"       # lit windows seen from outdoors: one tint for every `window:*` style (matches level_3_wharf.py)


def _tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def _rz(a):
    return Matrix.Rotation(a, 4, "Z")


def _rx(a):
    return Matrix.Rotation(a, 4, "X")


def _ry(a):
    return Matrix.Rotation(a, 4, "Y")


DIRS = {"n": (0, 1), "s": (0, -1), "e": (1, 0), "w": (-1, 0)}


# ============================================================================ stairs
def utility_stair(name, start, direction, rise, run, width, steps, mat=("concrete", "8a8780"), nosing=("castIron", "2e2c2a"),
                  rails=("l", "r"), rail_mat=("castIron", "2e2c2a"), z_base=None, rail_from=1, walls=(), rail_to=None):
    """Straight solid-block stair (concrete or timber): `start` = floor point at the face of the first riser on the
    centreline, `direction` = uphill. Tread k (1..steps) has its top at start.z + k*rise; NAV_<name>_tread_<kk>
    per tread, stepped COL_<name>_under_<kk> solids, pipe handrails on the listed sides ('l'/'r' of uphill) with
    COL_ rails outside the tread width. Returns key points."""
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
        # cast-iron nosing strip: 12 mm proud of the tread top and of the riser face (never coplanar)
        gl.box((u0 - 0.012, -Wh + 0.04, zt - 0.03), (u0 + 0.05, Wh - 0.04, zt + 0.012), nosing, M)
        lo, hi = K._aabb(M, u0, -Wh, 0, u1, Wh, 0)
        K.nav_box(f"{name}_tread_{k:02d}", lo.x, lo.y, hi.x, hi.y, z0 + zt)
        if k >= 4:   # one tread lower than the kit's: a 0.25 m run is the capsule radius, the body reaches two treads ahead
            lo, hi = K._aabb(M, u0, -Wh, zb - z0, u1, Wh, (k - 3) * rise - 0.02)
            K.col_box(f"{name}_under_{k:02d}", *lo, *hi)
    L = steps * run
    H = steps * rise
    for side in rails:
        v = (Wh + 0.06) if side == "l" else -(Wh + 0.06)
        ua = (rail_from - 1) * run + 0.12
        ub = (rail_to * run if rail_to else L) - 0.1
        n = max(2, int((ub - ua) / 1.2) + 1)
        for i in range(n):
            u = ua + (ub - ua) * i / (n - 1)
            kk = min(steps, max(1, int(u / run) + 1))
            zf = kk * rise
            g.lathe([(0.0, 0.0), (0.022, 0.0), (0.022, 0.95), (0.0, 0.95)], (0, 0, 0), rail_mat, segments=6, M=M @ _tr(u, v, zf))
        za, zbb = (int(ua / run) + 1) * rise + 0.95, (rail_to or steps) * rise + 0.95
        A, B = Vector((ua, v, za)), Vector((ub, v, zbb))
        d = (B - A)
        Lr = d.length
        dn = d.normalized()
        up = Vector((0, 0, 1)) - dn * dn.z
        up.normalize()
        side_v = dn.cross(up)
        Mr = M @ Matrix(((dn.x, side_v.x, up.x, A.x), (dn.y, side_v.y, up.y, A.y), (dn.z, side_v.z, up.z, A.z), (0, 0, 0, 1)))
        g.lathe([(0.0, 0.0), (0.026, 0.0), (0.026, Lr), (0.0, Lr)], (0, 0, 0), rail_mat, segments=6, M=Mr @ _ry(math.pi / 2))
        lo, hi = K._aabb(M, ua - 0.05, v - 0.04, 0.0, ub + 0.05, v + 0.04, zbb + 0.05)
        K.col_box(f"{name}_rail_{side}", *lo, *hi)
    for side in walls:
        v0, v1 = (Wh, Wh + 0.2) if side == "l" else (-Wh - 0.2, -Wh)
        g.box((-0.1, v0, zb - z0), (L + 0.1, v1, H + 2.6), mat, M)
        lo, hi = K._aabb(M, -0.1, v0, zb - z0, L + 0.1, v1, H + 2.6)
        K.col_box(f"{name}_wall_{side}", *lo, *hi)
    T.finish(collide=False)
    top = M @ Vector((L, 0, H))
    return {"top_center": (top.x, top.y, top.z), "length": L, "frame": M}


# ============================================================================ doors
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


def floor_hatch(door_id, x0, y0, x1, y1, z_top, offset, from_zone, to_zone, transition_hotspot, plate=("castIron", "2e2c2a"),
                bolt="brass", kind="steel", solid_z=(-0.35, 1.0)):
    """Sliding floor hatch over a stair opening: DOOR_<id> (slides by `offset`, Blender metres) plus its closed
    solid COL_door_<id> over the opening (z_top + solid_z). kind 'steel' = chequer-ribbed steel plate with a
    pentagonal traction bolt; 'planks' = a ledged plank trapdoor with a ring pull and strap hinges."""
    g = K.Geo()
    t = 0.05
    zb = z_top + 0.012
    if kind == "steel":
        g.box((x0 - 0.04, y0 - 0.04, zb), (x1 + 0.04, y1 + 0.04, zb + t), plate, bevel=0.008)
        # raised ribs (12 mm) across the plate
        n = max(3, int((y1 - y0) / 0.22))
        for i in range(n):
            yy = y0 + 0.06 + (y1 - y0 - 0.12) * (i + 0.5) / n
            g.box((x0 + 0.06, yy - 0.015, zb + t), (x1 - 0.06, yy + 0.015, zb + t + 0.012), plate)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        g.lathe([(0.0, 0.0), (0.11, 0.0), (0.11, 0.035), (0.0, 0.035)], (cx, cy, zb + t + 0.012), plate, segments=10)
        g.lathe([(0.0, 0.0), (0.06, 0.0), (0.06, 0.05), (0.0, 0.05)], (cx, cy, zb + t + 0.047), bolt, segments=5)
        for sx in (x0 + 0.12, x1 - 0.12):
            g.box((sx - 0.05, y1 - 0.18, zb + t), (sx + 0.05, y1 - 0.06, zb + t + 0.03), plate)
    else:
        g.box((x0 - 0.03, y0 - 0.03, zb), (x1 + 0.03, y1 + 0.03, zb + t), plate, bevel=0.006)
        for i in range(3):
            yy = y0 + 0.2 + (y1 - y0 - 0.4) * i / 2
            g.box((x0 + 0.05, yy - 0.05, zb + t), (x1 - 0.05, yy + 0.05, zb + t + 0.014), plate)
            g.box((x0 + 0.07, yy - 0.025, zb + t + 0.014), (x0 + 0.35, yy + 0.025, zb + t + 0.026), bolt)
        cx = (x0 + x1) / 2
        g.lathe([(0.075, 0.0), (0.09, 0.0), (0.09, 0.014), (0.075, 0.014)], (cx + 0.2, (y0 + y1) / 2 + 0.36, zb + t), bolt, segments=10)
    o = g.build(f"DOOR_{door_id}")
    _door_props(o, door_id, from_zone, to_zone, "slide", transition_hotspot, offset=offset)
    K.col_box(f"door_{door_id}", x0, y0, z_top + solid_z[0], x1, y1, z_top + solid_z[1])
    return o


def rolling_gate(door_id, x0, x1, y, z, height, offset_x, from_zone, to_zone, transition_hotspot, iron=("castIron", "2e2c2a"),
                 starts_open=True):
    """Rolling iron pier gate spanning x0..x1 on the line y (it runs on a floor track and slides by offset_x along x).
    Bottom and top rails, vertical bars, diagonal braces and finials."""
    g = K.Geo()
    L = x1 - x0
    g.box((x0, y - 0.03, z + 0.06), (x1, y + 0.03, z + 0.16), iron)
    g.box((x0, y - 0.03, z + height - 0.1), (x1, y + 0.03, z + height), iron)
    g.box((x0, y - 0.02, z + height * 0.55), (x1, y + 0.02, z + height * 0.55 + 0.06), iron)
    n = int(L / 0.16)
    for i in range(n + 1):
        x = x0 + L * i / n
        g.box((x - 0.012, y - 0.012, z + 0.16), (x + 0.012, y + 0.012, z + height - 0.1), iron)
        g.prism([(x - 0.025, z + height), (x, z + height + 0.12), (x + 0.025, z + height)], (0, y - 0.006, 0), (1, 0, 0), (0, 0, 1),
                (0, 0.012, 0), iron)
    for sx in (x0 + 0.05, x1 - 0.05):
        g.box((sx - 0.04, y - 0.04, z + 0.04), (sx + 0.04, y + 0.04, z + height + 0.05), iron)
    for k in range(int(L / 2.0)):
        a = x0 + 2.0 * k + 0.1
        g.prism([(a, z + 0.16), (a + 0.06, z + 0.16), (a + 1.9, z + height * 0.55), (a + 1.84, z + height * 0.55)], (0, y + 0.012, 0),
                (1, 0, 0), (0, 0, 1), (0, 0.014, 0), iron)
    for xw in (x0 + 0.4, x1 - 0.4):
        g.lathe([(0.0, 0.0), (0.07, 0.0), (0.07, 0.05), (0.0, 0.05)], (0, 0, 0), iron, segments=8,
                M=_tr(xw, y, z + 0.07) @ _rx(math.pi / 2) @ _tr(0, 0, -0.025))
    o = g.build(f"DOOR_{door_id}")
    _door_props(o, door_id, from_zone, to_zone, "slide", transition_hotspot, starts_open=starts_open, offset=(offset_x, 0.0, 0.0))
    K.col_box(f"door_{door_id}", x0, y - 0.08, z, x1, y + 0.08, z + height)
    return o


# ============================================================================ pier
def piling(g, x, y, z_top, z_bot, r=0.17, mat=("varnishedWood", "4a3a2e"), seg=6):
    g.lathe([(0.0, 0.0), (r * 1.05, 0.0), (r, z_top - z_bot - 0.05), (r * 0.8, z_top - z_bot), (0.0, z_top - z_bot)], (x, y, z_bot), mat,
            segments=seg)


def pier_deck(name, x0, y0, x1, y1, z, water, planks=("pierPlanks", "8a7660"), beams=("varnishedWood", "4a3a2e"), pile_every=3.0,
              edges=("n", "s", "e", "w"), nav=True, thickness=0.12, skirt=True, piles=True):
    """Timber pier deck slab (plank texture) on a fascia/stringer skirt, with pilings to the water along the listed
    edges and a pile grid underneath (Laptop). Emits NAV_<name> at z."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((x0, y0, z - thickness), (x1, y1, z), planks)
    if skirt:
        # fascia 25 mm outboard of the deck edge (never in the deck's side planes)
        if "s" in edges:
            g.box((x0 - 0.025, y0 - 0.025, z - 0.45), (x1 + 0.025, y0, z - 0.03), beams)
        if "n" in edges:
            g.box((x0 - 0.025, y1, z - 0.45), (x1 + 0.025, y1 + 0.025, z - 0.03), beams)
        if "w" in edges:
            g.box((x0 - 0.025, y0, z - 0.45), (x0, y1, z - 0.03), beams)
        if "e" in edges:
            g.box((x1, y0, z - 0.45), (x1 + 0.025, y1, z - 0.03), beams)
    if piles:
        def edge_piles(p0, p1, out):
            L = (Vector(p1) - Vector(p0)).length
            n = max(1, int(round(L / pile_every)))
            for i in range(n + 1):
                t = i / n
                px = p0[0] + (p1[0] - p0[0]) * t + out[0] * 0.2
                py = p0[1] + (p1[1] - p0[1]) * t + out[1] * 0.2
                piling(g, px, py, z + 0.12, water - 1.5)
        if "s" in edges:
            edge_piles((x0, y0), (x1, y0), (0, -1))
        if "n" in edges:
            edge_piles((x0, y1), (x1, y1), (0, 1))
        if "w" in edges:
            edge_piles((x0, y0), (x0, y1), (-1, 0))
        if "e" in edges:
            edge_piles((x1, y0), (x1, y1), (1, 0))
        # under-deck grid (Laptop): stringers and inner piles
        nx = max(1, int((x1 - x0) / pile_every))
        for i in range(1, nx):
            xx = x0 + (x1 - x0) * i / nx
            gl.box((xx - 0.1, y0 + 0.15, z - 0.4), (xx + 0.1, y1 - 0.15, z - thickness - 0.01), beams)
            ny = max(1, int((y1 - y0) / (pile_every * 1.5)))
            for j in range(1, ny):
                yy = y0 + (y1 - y0) * j / ny
                piling(gl, xx, yy, z - 0.4, water - 1.5, r=0.16)
    if nav:
        K.nav_box(name, x0, y0, x1, y1, z)
    return T.finish(collide=False)


def timber_rail(name, pts, z, height=1.05, wood=("paintedTimber", "e8dcc4"), post_every=2.0, collide=True, pickets=False):
    """Pier railing along a polyline: square posts with caps, a wide cap rail, a mid rail (Mobile) and
    balusters (Laptop when pickets). COL_ solid per segment."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    for si, (p, q) in enumerate(zip(pts, pts[1:])):
        P, Q = Vector((p[0], p[1], 0)), Vector((q[0], q[1], 0))
        L = (Q - P).length
        u = (Q - P).normalized()
        M = K._axes_frame((P.x, P.y, z), (u.x, u.y, 0), (-u.y, u.x, 0))
        n = max(1, int(round(L / post_every)))
        for i in range(n + 1):
            a = min(L - 0.06, max(0.06, L * i / n))
            g.box((a - 0.06, -0.06, -0.02), (a + 0.06, 0.06, height - 0.06), wood, M)
            gl.box((a - 0.075, -0.075, height - 0.06), (a + 0.075, 0.075, height - 0.03), wood, M)
        g.box((0.0, -0.09, height - 0.03), (L, 0.09, height + 0.02), wood, M, bevel=0.01, edges={"+z"})
        g.box((0.0, -0.025, height * 0.45), (L, 0.025, height * 0.45 + 0.09), wood, M)
        if pickets:
            k = int(L / 0.18)
            for i in range(k):
                a = (i + 0.5) * L / k
                gl.box((a - 0.02, -0.02, 0.08), (a + 0.02, 0.02, height - 0.03), wood, M)
            g.box((0.0, -0.025, 0.06), (L, 0.025, 0.14), wood, M)
        if collide:
            lo, hi = K._aabb(M, 0.0, -0.1, 0.0, L, 0.1, height + 0.05)
            K.col_box(f"{name}_{si}", *lo, *hi)
    return T.finish(collide=False)


def pipe_rail(name, pts, z, height=1.0, mat=("castIron", "2e2c2a"), post_every=1.8, collide=True):
    """Steel pipe guard rail: posts and two rails (pipes as 6-sided lathes)."""
    T = K.Tiered(name)
    g = T["mobile"]
    for si, (p, q) in enumerate(zip(pts, pts[1:])):
        P, Q = Vector((p[0], p[1], 0)), Vector((q[0], q[1], 0))
        L = (Q - P).length
        u = (Q - P).normalized()
        yaw = math.atan2(u.y, u.x)
        n = max(1, int(round(L / post_every)))
        for i in range(n + 1):
            a = L * i / n
            pp = P + u * a
            g.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, height), (0.0, height)], (pp.x, pp.y, z - 0.02), mat, segments=6)
        for zz in (height * 0.5, height - 0.03):
            g.lathe([(0.0, 0.0), (0.025, 0.0), (0.025, L), (0.0, L)], (0, 0, 0), mat, segments=6,
                    M=_tr(P.x, P.y, z + zz) @ _rz(yaw) @ _ry(math.pi / 2))
        if collide:
            M = K._axes_frame((P.x, P.y, z), (u.x, u.y, 0), (-u.y, u.x, 0))
            lo, hi = K._aabb(M, -0.04, -0.05, 0.0, L + 0.04, 0.05, height + 0.05)
            K.col_box(f"{name}_{si}", *lo, *hi)
    return T.finish(collide=False)


def bollard(g, gl, x, y, z, mat=("castIron", "2e2c2a"), h=0.75, mooring=False):
    if mooring:
        g.lathe([(0.0, 0.0), (0.2, 0.0), (0.2, 0.06), (0.14, 0.1), (0.13, 0.32), (0.19, 0.38), (0.19, 0.46), (0.0, 0.48)], (x, y, z - 0.02),
                mat, segments=8)
    else:
        g.lathe([(0.0, 0.0), (0.12, 0.0), (0.11, h * 0.8), (0.13, h * 0.86), (0.08, h), (0.0, h + 0.03)], (x, y, z - 0.02), mat, segments=8)


def cleat(g, x, y, z, yaw=0.0, mat=("castIron", "2e2c2a")):
    M = _tr(x, y, z) @ _rz(yaw)
    g.box((-0.06, -0.05, -0.01), (0.06, 0.05, 0.08), mat, M)
    g.box((-0.22, -0.035, 0.08), (0.22, 0.035, 0.12), mat, M, bevel=0.012)


def life_ring_post(g, gl, x, y, z, yaw, post=("paintedTimber", "e8dcc4"), ring=("paintedTimber", "7a1c26")):
    M = _tr(x, y, z) @ _rz(yaw)
    g.box((-0.05, -0.05, -0.02), (0.05, 0.05, 1.5), post, M)
    g.box((-0.18, 0.05, 1.3), (0.18, 0.08, 1.38), post, M)
    g.lathe([(0.26, -0.04), (0.34, -0.04), (0.34, 0.04), (0.26, 0.04)], (0, 0, 0), ring, segments=12,
            M=M @ _tr(0, 0.13, 1.0) @ _rx(math.pi / 2))


# ============================================================================ boats
def _hull_bm(length, beam, depth, sheer=0.25, stations=9):
    """Displacement hull: U sections lofted along local +Y (bow at +Y), deck at z=depth (+ sheer at the bow),
    keel at z=0. Returns a bmesh (closed)."""
    import bmesh
    bm = bmesh.new()
    rings = []
    for i in range(stations + 1):
        t = i / stations
        y = -length / 2 + length * t
        # beam: full aft (transom 80 %), full at 35 %, pointed at the bow
        if t < 0.7:
            f = 0.82 + 0.18 * math.sin(math.pi / 2 * min(1.0, t / 0.4))
        else:
            f = max(0.0, math.cos(min(1.0, (t - 0.7) / 0.3) * math.pi / 2)) ** 0.8
        w = max(beam / 2 * f, 0.02)
        top = depth + sheer * t * t
        kz = 0.05 + 0.25 * max(0.0, t - 0.75) / 0.25
        pts = [(-w, top), (-w * 0.98, top * 0.62), (-w * 0.78, top * 0.25), (-w * 0.35, kz * 0.6), (0.0, kz * 0.2)]
        pts = pts + [(-x, z) for x, z in reversed(pts[:-1])]
        rings.append([bm.verts.new((x, y, z)) for x, z in pts])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for j in range(n - 1):
            bm.faces.new((a[j], a[j + 1], b[j + 1], b[j]))
        bm.faces.new((a[n - 1], a[0], b[0], b[n - 1]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    tops = [f for f in bm.faces if len(f.verts) == 4 and all(abs(v.co.z - (depth + sheer * ((v.co.y + length / 2) / length) ** 2)) < 1e-5
                                                               for v in f.verts)]
    bmesh.ops.delete(bm, geom=tops, context="FACES")
    return bm


def fishing_boat(name, at, facing="n", length=8.0, beam=2.6, depth=1.3, hull=("paintedTimber", "3a4e62"), topsides=("paintedTimber", "e8dcc4"),
                 cabin=("paintedTimber", "e8dcc4"), trim=("varnishedWood", "4a3a2e"), mast=True, waterline=0.0, collide=False):
    """Small wooden fishing/charter boat floating with its waterline at at.z: hull (two colours), deck, wheelhouse
    with windows, mast and boom (Laptop: rails, net drum, buoys). Bow faces `facing`."""
    M = K.frame(at, facing) @ _tr(0, 0, -0.55)   # local +Y = facing = bow; keel 0.55 m below the waterline
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    import bmesh
    low = _hull_bm(length, beam, depth)
    bmesh.ops.delete(low, geom=[f for f in low.faces if f.calc_center_median().z >= depth * 0.6], context="FACES")
    g.add(low, hull, M, recalc=False)
    top = _hull_bm(length, beam, depth)
    bmesh.ops.delete(top, geom=[f for f in top.faces if f.calc_center_median().z < depth * 0.6], context="FACES")
    g.add(top, topsides, M, recalc=False)
    # deck (inset 6 cm from the sheer)
    dz = depth + 0.02
    g.slab([(-beam / 2 * 0.86, -length / 2 + 0.15, dz), (beam / 2 * 0.86, -length / 2 + 0.15, dz), (beam / 2 * 0.8, length * 0.2, dz),
            (0.0, length / 2 - 0.4, dz), (-beam / 2 * 0.8, length * 0.2, dz)], 0.04, trim, normal_hint=(0, 0, 1), M=M)
    # wheelhouse
    cy0, cy1 = -length * 0.05, length * 0.22
    cw = beam * 0.32
    g.box((-cw, cy0, dz), (cw, cy1, dz + 1.75), cabin, M, bevel=0.03)
    g.box((-cw - 0.08, cy0 - 0.08, dz + 1.75), (cw + 0.08, cy1 + 0.08, dz + 1.85), trim, M, bevel=0.02)
    for sx in (-1, 1):
        g.box((sx * (cw + 0.01) - 0.005, cy0 + 0.25, dz + 1.05), (sx * (cw + 0.01) + 0.005, cy1 - 0.25, dz + 1.55), ("castIron", "2e2c2a"), M)
    g.box((-cw + 0.15, cy1 + 0.005, dz + 1.05), (cw - 0.15, cy1 + 0.015, dz + 1.55), ("castIron", "2e2c2a"), M)
    if mast:
        g.lathe([(0.0, 0.0), (0.06, 0.0), (0.04, 5.0), (0.0, 5.05)], (0, cy1 + 0.6, dz), trim, segments=6, M=M)
        gl.lathe([(0.0, 0.0), (0.035, 0.0), (0.03, 2.6), (0.0, 2.62)], (0, 0, 0), trim, segments=5,
                 M=M @ _tr(0, cy1 + 0.6, dz + 2.0) @ _rx(-math.pi / 2 - 0.25))
    # rails and gear (Laptop)
    for sx in (-1, 1):
        gl.box((sx * beam / 2 * 0.86 - 0.02, -length / 2 + 0.2, depth + 0.02), (sx * beam / 2 * 0.86 + 0.02, length * 0.25, depth + 0.5), trim, M)
    gl.lathe([(0.0, 0.0), (0.3, 0.0), (0.3, 0.7), (0.0, 0.7)], (0, 0, 0), ("castIron", "2e2c2a"), segments=10,
             M=M @ _tr(0, -length * 0.3, dz + 0.45) @ _ry(math.pi / 2) @ _tr(0, 0, -0.35))
    for i, (bx, by) in enumerate(((beam * 0.48, -length * 0.15), (beam * 0.48, length * 0.05), (-beam * 0.48, -length * 0.1))):
        gl.lathe([(0.0, 0.0), (0.12, 0.05), (0.12, 0.3), (0.0, 0.35)], (0, 0, 0), ("paintedTimber", "7a1c26"), segments=6,
                 M=M @ _tr(bx * (1 if bx > 0 else 1) + (0.08 if bx > 0 else -0.08), by, depth * 0.7) @ _ry(math.pi / 2))
    if collide:
        lo, hi = K._aabb(M, -beam / 2, -length / 2, 0.0, beam / 2, length / 2, depth + 2.0)
        K.col_box(name, *lo, *hi)
    return T.finish(collide=False)


def sea_lion(g, x, y, z, yaw, scale=1.0, mat=("leather", "4a3a2c"), pose="lie"):
    """A sea lion lying on a float (one lathe body, head and two flippers)."""
    s = scale
    if pose == "lie":
        M = _tr(x, y, z) @ _rz(yaw) @ _ry(math.pi / 2)
        g.lathe([(0.0, 0.0), (0.12 * s, 0.05 * s), (0.26 * s, 0.35 * s), (0.3 * s, 0.75 * s), (0.25 * s, 1.15 * s), (0.14 * s, 1.45 * s),
                 (0.11 * s, 1.6 * s), (0.0, 1.66 * s)], (0, 0, 0), mat, segments=8, M=M @ _tr(-0.22 * s, 0, -0.8 * s))
    else:  # upright: chest raised, head up
        M = _tr(x, y, z) @ _rz(yaw)
        g.lathe([(0.0, 0.0), (0.32 * s, 0.05 * s), (0.36 * s, 0.35 * s), (0.28 * s, 0.75 * s), (0.17 * s, 1.0 * s), (0.13 * s, 1.15 * s),
                 (0.0, 1.22 * s)], (0, 0, 0), mat, segments=8, M=M @ _rx(0.35))
        g.lathe([(0.0, 0.0), (0.18 * s, 0.05 * s), (0.2 * s, 0.4 * s), (0.1 * s, 0.75 * s), (0.0, 0.8 * s)], (0, 0, 0), mat, segments=6,
                M=M @ _tr(0, -0.15 * s, 0.12 * s) @ _rx(math.pi / 2 + 0.1))
    for sx in (-1, 1):
        g.box((-0.04 * s, -0.12 * s, 0.0), (0.04 * s, 0.12 * s, 0.03 * s), mat, _tr(x, y, z) @ _rz(yaw) @ _tr(sx * 0.3 * s, 0.25 * s, 0.01))


# ============================================================================ cable car, turntable, kiosk
def turntable(name, cx, cy, z, r=4.5, deck=("pierPlanks", "8a7660"), rim=("castIron", "2e2c2a"), rail=("castIron", "2e2c2a"),
              rail_yaw=0.0, segs=24):
    """Cable car turntable flush with the plaza: a radial-plank deck 20 mm proud, a cast-iron rim ring, rails across
    the deck at `rail_yaw` (the table is turning), a centre pin plate and push bars at the rim (Laptop)."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    zt = z + 0.02
    g.lathe([(0.0, -0.27), (r - 0.18, -0.27), (r - 0.18, zt - z), (0.0, zt - z)], (cx, cy, z), deck, segments=segs)
    g.lathe([(r - 0.18, -0.25), (r, -0.25), (r, zt - z + 0.012), (r - 0.18, zt - z + 0.012)], (cx, cy, z), rim, segments=segs)
    M = _tr(cx, cy, zt) @ _rz(rail_yaw)
    for sx in (-0.762, 0.762):
        g.box((sx - 0.035, -(r - 0.25), 0.0), (sx + 0.035, r - 0.25, 0.045), rail, M)
    g.box((-0.02, -(r - 0.25), 0.0), (0.02, r - 0.25, 0.015), rail, M)
    gl.lathe([(0.0, 0.0), (0.35, 0.0), (0.35, 0.018), (0.0, 0.018)], (cx, cy, zt), rim, segments=12)
    return T.finish(collide=False)


def cable_car_lamps(at, yaw_deg, length=8.3):
    """World positions of the two saloon ceiling lamps of `cable_car` (bulb centres), for the lamp markers."""
    M = _tr(*at) @ _rz(math.radians(yaw_deg))
    sy = length / 2 - 1.75
    return [M @ Vector((0.0, k * sy * 0.5, 0.62 + 1.78)) for k in (-1, 1)]


def cable_car(name, at, yaw_deg, body=("paintedTimber", "7a1c26"), cream=("paintedTimber", "e8dcc4"), wood=("varnishedWood", "4a3a2e"),
              iron=("castIron", "2e2c2a"), brass="brass", glow=("emissive", "ffc98a"), lit=("emissive", "a07a4a"), length=8.3):
    """Original single-ended wooden cable car (about 8.3 x 2.45 m, 3.05 m over the running boards): open end
    platforms with brass grab rails, a saloon whose sides are open window bays (0.78 x 0.9 m openings between 0.04 m
    posts) with a bench under each side, a clerestory roof 0.25 m high with trim strips, two
    ceiling lamps, 0.3 m running boards at 0.35 m on iron brackets, bogies and a bell (docs/11 B1-4: the far side of
    the street shows through the saloon). Origin at rail level on the car centre; long axis along local Y rotated by
    yaw_deg. `lit` is the lamp globe material."""
    M = _tr(*at) @ _rz(math.radians(yaw_deg))
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    L, W = length, 2.45
    hl, hw = L / 2, W / 2
    zf = 0.62                         # floor
    # bogies and wheels
    for yb in (-(hl - 1.75), hl - 1.75):
        g.box((-0.9, yb - 0.75, 0.12), (0.9, yb + 0.75, 0.5), iron, M)
        for yw in (yb - 0.5, yb + 0.5):
            for sx in (-0.762, 0.762):
                g.lathe([(0.0, 0.0), (0.27, 0.0), (0.27, 0.08), (0.0, 0.08)], (0, 0, 0), iron, segments=10,
                        M=M @ _tr(sx - 0.04, yw, 0.33) @ _ry(math.pi / 2))
    # underframe and floor
    g.box((-hw, -hl, zf - 0.14), (hw, hl, zf), wood, M, bevel=0.02)
    # running boards: 0.3 m wide at 0.35 m (top face), on iron brackets under the underframe
    for sx in (-1, 1):
        xa, xb = (hw + 0.01, hw + 0.31) if sx > 0 else (-hw - 0.31, -hw - 0.01)
        g.box((xa, -hl + 0.1, 0.31), (xb, hl - 0.1, 0.35), wood, M, bevel=0.008)
        for yb in (-hl + 0.4, -hl * 0.5, 0.0, hl * 0.5, hl - 0.4):          # iron stubs from the board into the underframe
            xs0, xs1 = (hw - 0.02, hw + 0.04) if sx > 0 else (-hw - 0.04, -hw + 0.02)
            g.box((xs0, yb - 0.025, 0.34), (xs1, yb + 0.025, zf - 0.1), iron, M)
    # saloon (middle section): maroon lower panels, cream sill rail, open window bays
    sy = hl - 1.75
    n = max(3, int(round(2 * sy / 0.82)))
    pitch = 2 * sy / n
    post = 0.04
    for sx in (-1, 1):
        x_out = sx * (hw - 0.04)
        g.box((x_out - 0.04, -sy, zf), (x_out + 0.04, sy, zf + 1.0), body, M, bevel=0.012)                 # side panel
        g.box((x_out - 0.05, -sy, zf + 1.0), (x_out + 0.05, sy, zf + 1.04), cream, M)                      # sill rail
        for i in range(n + 1):                                                                              # posts between the openings
            y = -sy + pitch * i
            g.box((x_out - 0.05, y - post / 2, zf + 1.04), (x_out + 0.05, y + post / 2, zf + 1.92), cream, M)
        g.box((x_out - 0.05, -sy, zf + 1.92), (x_out + 0.05, sy, zf + 2.02), cream, M)                      # head rail
        gl.box((x_out + sx * 0.012, -sy + 0.1, zf + 0.62), (x_out + sx * 0.024, sy - 0.1, zf + 0.66), brass, M)   # gold pinstripe, 12 mm proud
        # bench under the window: seat, back rail against the panel, three pedestals, inside the saloon
        xi = sx * (hw - 0.09)
        xs0, xs1 = sorted((xi, xi - sx * 0.42))
        gl.box((xs0, -sy + 0.25, zf + 0.42), (xs1, sy - 0.25, zf + 0.49), wood, M, bevel=0.006)
        xb0, xb1 = sorted((xi, xi - sx * 0.05))
        gl.box((xb0, -sy + 0.25, zf + 0.49), (xb1, sy - 0.25, zf + 0.92), wood, M, bevel=0.006)
        for yy in (-sy + 0.45, 0.0, sy - 0.45):
            gl.box((min(xi - sx * 0.38, xi - sx * 0.3), yy - 0.04, zf), (max(xi - sx * 0.38, xi - sx * 0.3), yy + 0.04, zf + 0.42), wood, M)
        # overhead grab rail, brass, along each side of the aisle
        gl.lathe([(0.0, 0.0), (0.018, 0.0), (0.018, 2 * sy - 0.8), (0.0, 2 * sy - 0.8)], (0, 0, 0), brass, segments=5,
                M=M @ _tr(sx * (hw - 0.55), -sy + 0.4, zf + 1.75) @ _rx(-math.pi / 2))
    # end bulkheads with a door opening each (open to the platforms)
    for sg in (-1, 1):
        y = sg * sy
        g.box((-hw + 0.04, y - 0.05, zf + 1.0), (-0.45, y + 0.05, zf + 2.02), cream, M)
        g.box((0.45, y - 0.05, zf + 1.0), (hw - 0.04, y + 0.05, zf + 2.02), cream, M)
        g.box((-0.45, y - 0.05, zf + 1.85), (0.45, y + 0.05, zf + 2.02), cream, M)
    # ceiling lamps (globes under the roof deck) and the saloon ceiling
    for k in (-1, 1):
        lam = M @ Vector((0.0, k * sy * 0.5, zf + 1.78))
        g.lathe([(0.0, -0.07), (0.07, -0.05), (0.09, 0.0), (0.07, 0.07), (0.0, 0.09)], (lam.x, lam.y, lam.z), lit, segments=8)
        g.lathe([(0.0, 0.09), (0.04, 0.09), (0.04, 0.14), (0.0, 0.14)], (lam.x, lam.y, lam.z), brass, segments=6)
    # open end platforms with outside benches and grab poles
    for sg in (-1, 1):
        y0, y1 = sorted((sg * sy, sg * hl))
        for sx in (-1, 1):
            xa, xb = (hw - 0.5, hw - 0.05) if sx > 0 else (-hw + 0.05, -hw + 0.5)
            g.box((xa, y0 + 0.15, zf + 0.42), (xb, y1 - 0.12, zf + 0.5), wood, M, bevel=0.01)
            g.box((xa + 0.05, y0 + 0.2, zf), (xa + 0.12, y1 - 0.2, zf + 0.42), wood, M)
            for yy in (y0 + 0.2, y1 - 0.2):
                g.lathe([(0.0, 0.0), (0.022, 0.0), (0.022, 1.98), (0.0, 1.98)], (sx * (hw - 0.08), yy, zf), brass, segments=6, M=M)
        # dash (end panel) and headlight
        ye = sg * (hl - 0.05)
        g.box((-hw + 0.1, ye - 0.04, zf), (hw - 0.1, ye + 0.04, zf + 0.95), body, M, bevel=0.012)
        g.lathe([(0.0, 0.0), (0.13, 0.0), (0.13, 0.12), (0.0, 0.12)], (0, 0, 0), glow, segments=8,
                M=M @ _tr(0, ye + sg * 0.04, zf + 0.7) @ _rx(-sg * math.pi / 2))
    # Roof deck, clerestory trim and cap.
    zr = zf + 2.02
    g.box((-hw - 0.05, -hl + 0.05, zr), (hw + 0.05, hl - 0.05, zr + 0.1), wood, M, bevel=0.03)
    g.box((-0.62, -hl + 0.3, zr + 0.1), (0.62, hl - 0.3, zr + 0.35), cream, M, bevel=0.02)
    g.box((-0.7, -hl + 0.25, zr + 0.35), (0.7, hl - 0.25, zr + 0.41), wood, M, bevel=0.02)
    for sx in (-1, 1):
        gl.box((sx * 0.635 - 0.006, -hl + 0.6, zr + 0.16), (sx * 0.635 + 0.006, hl - 0.6, zr + 0.3), body, M)
    # bell on the roof and grip lever (Laptop detail)
    g.lathe([(0.0, 0.0), (0.16, 0.0), (0.14, 0.05), (0.09, 0.2), (0.05, 0.24), (0.0, 0.26)], (0, hl - 0.6, zr + 0.41), brass, segments=10,
            M=M)
    gl.box((-0.03, -0.03, zf), (0.03, 0.03, zf + 1.3), iron, M @ _tr(0.3, sy + 0.4, 0) @ _rx(0.2))
    return T.finish(collide=False)


def octagon_kiosk(name, cx, cy, z, r=1.65, h=2.7, body=("paintedTimber", "7a1c26"), trim=("paintedTimber", "e8dcc4"),
                  roof=("castIron", "2e2c2a"), glass="glass", door_dir=math.pi, window_glow=("emissive", "a07a4a")):
    """Gripman's octagonal kiosk: panelled lower walls, a window band (glass with a lit interior back panel),
    a door on side door_dir, an eaves band and a pointed cast-iron roof with a finial."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    ph = math.pi / 8
    g.lathe([(r * 1.04, -0.05), (r * 1.04, 0.15), (r, 0.15), (r, h), (0.0, h)], (cx, cy, z), body, segments=8, phase=ph)
    # sill band and eaves band: separate rings standing proud of the body (no shared planes)
    g.lathe([(r * 1.02, 1.0), (r * 1.06, 1.0), (r * 1.06, 1.06), (r * 1.02, 1.06)], (cx, cy, z), trim, segments=8, phase=ph)
    g.lathe([(r * 1.03, h - 0.25), (r * 1.1, h - 0.25), (r * 1.1, h - 0.012), (r * 1.03, h - 0.012)], (cx, cy, z), trim, segments=8, phase=ph)
    # windows: dark-lit panes on 6 of 8 faces, proud by 15 mm
    for i in range(8):
        a = ph + math.pi / 8 + 2 * math.pi * i / 8 - math.pi / 8
        a = 2 * math.pi * i / 8 + math.pi / 8 + ph - math.pi / 8
        ang = 2 * math.pi * (i + 0.5) / 8 + ph
        side_w = 2 * r * math.sin(math.pi / 8)
        apo = r * math.cos(math.pi / 8)
        Mf = _tr(cx, cy, z) @ _rz(ang - math.pi / 2) @ _tr(0, apo, 0)
        if abs(((ang - door_dir + math.pi) % (2 * math.pi)) - math.pi) < math.pi / 8 + 1e-6:
            g.box((-side_w * 0.36, 0.0, 0.16), (side_w * 0.36, 0.02, 2.15), ("varnishedWood", "4a3a2e"), Mf)
            gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.06), (0.0, 0.06)], (0, 0, 0), "brass", segments=6,
                     M=Mf @ _tr(side_w * 0.25, 0.02, 1.05) @ _rx(-math.pi / 2))
            continue
        # Phase 4c: interior-mapped pane (one room per face, each its own cell) in a frame with a sill and a
        # glazing bar; the pane stands 15 mm proud of the body, the frame and bar 10 mm proud of the pane
        if window_glow[0].startswith("window:"):
            lit_pane_cell(g, (-side_w * 0.4, 0.0, 1.12), (side_w * 0.4, 0.015, h - 0.4), window_glow, cell=7 + i, M=Mf)
        else:
            g.box((-side_w * 0.4, 0.0, 1.12), (side_w * 0.4, 0.015, h - 0.4), window_glow, Mf)
        gl.box((-side_w * 0.44, 0.0, 1.07), (side_w * 0.44, 0.06, 1.12), trim, Mf)                     # sill
        gl.box((-side_w * 0.44, 0.0, h - 0.4), (side_w * 0.44, 0.03, h - 0.33), trim, Mf)               # head
        gl.box((-0.02, 0.025, 1.12), (0.02, 0.04, h - 0.4), trim, Mf)                                   # glazing bar
    g.lathe([(r * 1.13, 0.0), (r * 1.13, 0.08), (0.12, 0.95), (0.05, 1.05), (0.0, 1.05)], (cx, cy, z + h), roof, segments=8, phase=ph)
    g.lathe([(0.0, 0.0), (0.06, 0.0), (0.09, 0.12), (0.03, 0.3), (0.0, 0.45)], (cx, cy, z + h + 1.0), "brass", segments=6)
    T.finish(collide=False)
    # A central cross plus corner slices closely covers the octagonal skirt.
    radius = r * 1.04
    apothem = radius * math.cos(ph)
    knee = radius * math.sin(ph)
    K.col_box(name, cx - apothem, cy - knee, z, cx + apothem, cy + knee, z + h)
    for i, end in enumerate((0.72, 0.91, 1.0)):
        start = (knee, apothem * 0.72, apothem * 0.91)[i]
        x0, x1 = apothem + knee - start, apothem * end
        K.col_box(f"{name}_n{i}", cx - x0, cy + start, z, cx + x0, cy + x1, z + h)
        K.col_box(f"{name}_s{i}", cx - x0, cy - x1, z, cx + x0, cy - start, z + h)


# ============================================================================ Phase 4c: lit panes and lamp glass
def shopfront(*args, **kwargs):
    """sotgg_outdoor.shopfront. (This wrapper used to flip the door knob, which the shared builder placed inside
    the leaf; that is fixed in the library, so it is a plain pass-through kept for the level script's calls.)"""
    return O.shopfront(*args, **kwargs)


def lit_pane_cell(g, lo, hi, material, cell=0, bays=1, M=None):
    """sotgg_outdoor.lit_pane with a U offset. The window shader seeds each bay's fake room (lit or dark, picture,
    shelf goods) from floor(U); lit_pane always starts U at 0, so every one-bay pane in a facade would show the
    same room. Passing a different `cell` per window gives each its own room. Same UV contract otherwise
    (U = one unit per bay along the pane's long horizontal axis, V 0..1 up the pane, flipped for glTF)."""
    x0, y0, z0 = (min(a, b) for a, b in zip(lo, hi))
    x1, y1, z1 = (max(a, b) for a, b in zip(lo, hi))
    along_x = (x1 - x0) >= (y1 - y0)
    width = max((x1 - x0) if along_x else (y1 - y0), 1e-6)
    dz = max(z1 - z0, 1e-6)

    def uv(co, _nrm):
        u = ((co.x - x0) if along_x else (co.y - y0)) / width * bays
        return (cell + u, 1.0 - (co.z - z0) / dz)

    g.box((x0, y0, z0), (x1, y1, z1), material, M, uv=uv)


def lamp_pendant(name, ceiling_at, drop=0.5, glass=("lamp", "ffc98a"), metal=("castIron", "2e2c2a"), rose=("paintedTimber", "e8dcc4")):
    """K.pendant_lamp for outdoor stalls and booths: same rose, rod, gallery and globe, but the globe is lamp glass
    (dim by day) instead of always-on emissive. Returns the bulb location."""
    x, y, zc = ceiling_at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.16, -0.03), (0.06, -0.05), (0.0, -0.052)], (x, y, zc), rose, segments=10)
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, -drop + 0.12), (0.0, -drop + 0.12)], (x, y, zc - 0.05), metal, segments=5)
    zb = zc - 0.05 - drop
    g.lathe([(0.0, 0.17), (0.03, 0.17), (0.05, 0.13), (0.075, 0.1), (0.0, 0.1)], (x, y, zb), metal, segments=10)
    g.lathe([(0.0, -0.11), (0.06, -0.095), (0.095, -0.04), (0.1, 0.03), (0.07, 0.09), (0.0, 0.1)], (x, y, zb), glass, segments=8)
    gl.lathe([(0.0, -0.105), (0.02, -0.105), (0.025, -0.12), (0.008, -0.14), (0.0, -0.145)], (x, y, zb), metal, segments=6)
    T.finish(collide=False)
    return Vector((x, y, zb))


def bracket_lantern(name, at, facing, iron=("castIron", "2e2c2a"), glass=("lamp", "ffc98a"), reach=0.34):
    """Outdoor wall lantern on a scrolled bracket: back plate, arm, four-pane lamp-glass lantern with a cap.
    `at` = point on the wall face, `facing` = way the wall faces. Returns the bulb location (world)."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.07, 0.0, -0.2), (0.07, 0.03, 0.14), iron, M)
    g.box((-0.015, 0.03, 0.06), (0.015, reach + 0.02, 0.09), iron, M)
    gl.box((-0.012, 0.03, -0.12), (0.012, 0.06, 0.06), iron, M)
    lm = M @ _tr(0.0, reach, -0.26)
    g.lathe([(0.0, 0.0), (0.06, 0.0), (0.085, 0.24), (0.0, 0.24)], (0, 0, 0), glass, segments=4, phase=math.pi / 4, M=lm)
    g.lathe([(0.0, 0.24), (0.115, 0.24), (0.115, 0.27), (0.0, 0.36)], (0, 0, 0), iron, segments=4, phase=math.pi / 4, M=lm)
    g.lathe([(0.0, -0.06), (0.07, -0.02), (0.07, 0.0), (0.0, 0.0)], (0, 0, 0), iron, segments=4, phase=math.pi / 4, M=lm)
    T.finish(collide=False)
    return lm @ Vector((0.0, 0.0, 0.12))


# ============================================================================ street furniture
def park_bench(name, at, facing, length=1.8, wood=("varnishedWood", "4a3a2e"), iron=("castIron", "2e2c2a"), collide=True):
    """Promenade bench: two cast-iron end frames (leg, seat bearer, back upright) and wooden slats that sit 10 mm
    clear of the iron (no shared planes)."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    hl = length / 2
    for sx in (-hl + 0.15, hl - 0.15):
        g.box((sx - 0.03, -0.24, -0.02), (sx + 0.03, 0.2, 0.43), iron, M)
        g.box((sx - 0.03, -0.3, 0.43), (sx + 0.03, -0.25, 0.88), iron, M)
    for k in range(4):
        y0 = -0.22 + k * 0.105
        g.box((-hl, y0, 0.44), (hl, y0 + 0.09, 0.47), wood, M, bevel=0.006)
    for k in range(3):
        z0 = 0.53 + k * 0.11
        g.box((-hl, -0.245, z0), (hl, -0.215, z0 + 0.085), wood, M, bevel=0.006)
    T.cols.append(K._aabb(M, -hl, -0.3, 0.0, hl, 0.2, 0.9))
    return T.finish(collide)


def litter_bin(g, x, y, z, mat=("castIron", "2e2c2a")):
    g.lathe([(0.0, 0.0), (0.24, 0.0), (0.26, 0.85), (0.29, 0.88), (0.29, 0.95), (0.0, 0.95)], (x, y, z - 0.02), mat, segments=8)


def payphone(name, at, facing, metal=("castIron", "2e2c2a"), trim="brass", collide=True):
    """Old pay telephone on a pedestal with a little hood."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.08, -0.08, -0.02), (0.08, 0.08, 1.05), metal, M)
    g.box((-0.22, -0.12, 1.05), (0.22, 0.16, 1.62), metal, M, bevel=0.02)
    g.box((-0.3, -0.18, 1.62), (0.3, 0.32, 1.7), metal, M, bevel=0.02)
    g.box((-0.18, 0.16, 1.15), (0.18, 0.175, 1.55), metal, M)
    g.box((-0.06, 0.175, 1.3), (0.06, 0.2, 1.48), trim, M)
    gl.box((0.12, 0.175, 1.22), (0.17, 0.25, 1.52), metal, M, bevel=0.015)
    T.cols.append(K._aabb(M, -0.3, -0.18, 0.0, 0.3, 0.32, 1.7))
    return T.finish(collide)


def awning(g, x0, x1, y_wall, z_top, depth, drop, cloth, facing="s"):
    """Sloped fabric shop awning with a valance, projecting from a wall face (facing s = toward -Y)."""
    sg = -1 if facing == "s" else 1
    y1 = y_wall + sg * depth
    g.slab([(x0, y_wall + sg * 0.02, z_top), (x1, y_wall + sg * 0.02, z_top), (x1, y1, z_top - drop), (x0, y1, z_top - drop)], 0.03, cloth,
           normal_hint=(0, sg * 0.3, 1))
    yv0, yv1 = sorted((y1, y1 + sg * 0.03))
    g.box((x0, yv0, z_top - drop - 0.28), (x1, yv1, z_top - drop), cloth)


# ============================================================================ the shopfront street (docs/11 B1 item 1)
def street_block(name, x0, x1, y_front, depth, storeys, body, trim, sign, z=0.15, awn=None, side_l=False, side_r=False, base=None,
                 far_bays=(), ground_h=4.05, storey_h=3.3, bay_w=5.0, window_w=0.3, cell0=0, collide=True):
    """Waterfront commercial block on the south side of the street, wall plane `y_front`, front facing +Y, on the
    sidewalk at height `z` (A4 facade kit, one shopfront per bay).

    The wall is made of sheets with real openings; the building mass behind it starts `O.FACADE_BACK` (1.15 m)
    behind the wall plane, so nothing lies on the plane. Each bay is a 0.35 m inset shop (stall riser, display room
    0.9 m deep with props, recessed door 0.6 m deep, transom, fascia, awning) from `O._shop`; the upper floors are
    two real windows a bay (0.18 m reveal, 0.06 m sill, 0.5 m room box, bars and curtains on Laptop). Pilasters,
    string course, cornice with bed mould, and a parapet with a coping finish the front. A side wall (`side_l`,
    `side_r`: the end faces the hill street) gets the same windows.
    far_bays: bay indices more than 40 m from any support (reveals and lit panes only, no door).
    Collision: one solid for the building mass, one slab per gap between shops, and O._facade_col per shop
    (door recess walkable to 0.6 m, blocked beyond)."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    F = O._Face(y_front, z, "n")
    W = x1 - x0
    nb = max(1, int(round(W / bay_w)))
    bw = W / nb
    top = ground_h + (storeys - 1) * storey_h
    cornice, parapet, FB = 0.35, 0.7, O.FACADE_BACK
    ptop = top + 0.26 + parapet
    pil_w = 0.5
    sl = side_l
    sr = side_r

    # --- the shops, one per bay, 0.35 m in from the bay edge so a pilaster strip stands between neighbours
    spans = []            # (a0, a1, dspan)
    for b in range(nb):
        a0, a1 = x0 + b * bw + 0.35, x0 + (b + 1) * bw - 0.35
        far = b in far_bays
        door_at = None if far else (0.5, 0.12, 0.88)[(b + len(name)) % 3]
        dspan, _ = O._shop(F, T, a0, a1, ground_h, body, trim, base or O.facade_style("brick")["base"], LIT_HEX, ("varnishedWood", "4a3a2e"),
                           sign, awn, None, door_at, "window:shop", (name, b), far=far)
        spans.append((a0, a1, dspan))
        # shop end returns (the shop box is a hole in the wall: close its sides and lid behind the wall plane)
        F.quad(g, body, [(a0, 0, -0.03), (a0, -FB, -0.03), (a0, -FB, ground_h), (a0, 0, ground_h)], (1, 0, 0))
        F.quad(g, body, [(a1, 0, -0.03), (a1, -FB, -0.03), (a1, -FB, ground_h), (a1, 0, ground_h)], (-1, 0, 0))

    # --- ground floor wall between the shops (the sheets the pilaster strips stand on)
    edges = [x0] + [v for a0, a1, _ in spans for v in (a0, a1)] + [x1]
    for i in range(0, len(edges), 2):
        if edges[i + 1] - edges[i] > 1e-4:
            F.quad(g, body, [(edges[i], 0, -0.03), (edges[i + 1], 0, -0.03), (edges[i + 1], 0, ground_h), (edges[i], 0, ground_h)], (0, 1, 0))
    gaps = [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2) if edges[i + 1] - edges[i] > 1e-4]

    # --- upper floors: wall sheets with window holes, windows with room boxes
    ww = None
    for fi in range(1, storeys):
        fh = ground_h + (fi - 1) * storey_h
        hs, hh = fh + 0.8, fh + 2.5
        holes = []
        for b, (a0, a1, _d) in enumerate(spans):
            w = (a1 - a0) * window_w
            for k in range(2):
                wa = a0 + (a1 - a0) * (0.14 + 0.46 * k)
                holes.append((wa, wa + w, hs, hh))
        for hi_, (wa, wb, hs_, hh_) in enumerate(holes):
            O._window(F, T, wa, wb, hs_, hh_, body, trim, LIT_HEX, "window:room", O.WINDOW_REVEAL, O.UPPER_ROOM, (2, 2),
                      (name, fi, hi_), None, False, O.INTERIOR, "glass")
        F.quad(g, body, [(x0, 0, fh), (x1, 0, fh), (x1, 0, hs), (x0, 0, hs)], (0, 1, 0))
        F.quad(g, body, [(x0, 0, hh), (x1, 0, hh), (x1, 0, fh + storey_h), (x0, 0, fh + storey_h)], (0, 1, 0))
        ed = [x0] + [v for h in holes for v in (h[0], h[1])] + [x1]
        for i in range(0, len(ed), 2):
            if ed[i + 1] - ed[i] > 1e-4:
                F.quad(g, body, [(ed[i], 0, hs), (ed[i + 1], 0, hs), (ed[i + 1], 0, hh), (ed[i], 0, hh)], (0, 1, 0))
        if fi >= 2:
            F.box(gl, trim, x0, x1, 0.0, 0.05, fh - 0.06, fh + 0.06, "ftu")                       # string course

    # --- pilaster strips on the wall plane between bays, ends, cornice, parapet, returns
    for b in range(nb + 1):
        xp = x0 + b * bw
        pa, pb = max(x0, xp - pil_w / 2), min(x1, xp + pil_w / 2)
        F.box(g, trim, pa, pb, 0.0, 0.06, -0.03, top - 0.02, "flr")
    ce0 = x0 - cornice * 0.4
    ce1 = x1 + cornice * 0.4
    F.box(g, trim, ce0, ce1, 0.0, cornice, top, top + 0.26, "flrtu")
    F.box(gl, trim, x0 - 0.04, x1 + 0.04, 0.0, cornice * 0.5, top - 0.16, top, "flru")
    for b in range(nb + 1):                                                                        # brackets over the pilasters
        xp = x0 + b * bw
        pa, pb = max(x0, xp - pil_w / 2), min(x1, xp + pil_w / 2)
        F.box(gl, trim, pa + 0.04, pb - 0.04, 0.0, cornice * 0.8, top - 0.34, top - 0.16, "flru")
    F.quad(g, body, [(x0, 0, top + 0.26), (x1, 0, top + 0.26), (x1, 0, ptop), (x0, 0, ptop)], (0, 1, 0))
    F.box(g, trim, x0 - 0.03, x1 + 0.03, -0.2, 0.05, ptop, ptop + 0.08, "flrtu")
    if not sl:
        F.quad(g, body, [(x0, 0, -0.03), (x0, -FB, -0.03), (x0, -FB, ptop), (x0, 0, ptop)], (-1, 0, 0))
    if not sr:
        F.quad(g, body, [(x1, 0, -0.03), (x1, -FB, -0.03), (x1, -FB, ptop), (x1, 0, ptop)], (1, 0, 0))
    F.quad(g, body, [(x0, -0.2, ptop), (x1, -0.2, ptop), (x1, -FB, ptop), (x0, -FB, ptop)], (0, 0, 1))
    F.flush()

    # --- the building mass behind the wall
    # the mass starts 1.10 m behind the plane: 2 cm behind the shop rooms' back panes (0.18 + 0.9 m), so no pane is proud of it
    MASS = 1.10
    yb1 = y_front - MASS
    yb0 = y_front - depth
    mx0, mx1 = x0 + (MASS if sl else 0.0), x1 - (MASS if sr else 0.0)
    g.box((mx0, yb0, 0.0 - 0.1), (mx1, yb1, z + ptop), body)
    # the shop boxes reach behind the plane: they sit in front of the mass (0.9 + 0.18 < 1.15)

    # --- side walls (the end of a block that faces the hill street)
    for flag, xs, sg in ((sl, x0, -1), (sr, x1, 1)):
        if not flag:
            continue
        _side_wall(T, name, xs, sg, y_front, yb0, z, ground_h, storey_h, storeys, body, trim, ptop, top, MASS)

    T.finish(collide=False)

    # --- collision
    if collide:
        K.col_box(name, x0, yb0, 0.0, x1, yb1 + 0.02, z + ptop)
        for gi, (ga, gb) in enumerate(gaps):
            K.col_box(f"{name}_gap{gi}", ga, yb1, 0.0, gb, y_front + 0.12, z + ground_h)
        for b, (a0, a1, dspan) in enumerate(spans):
            O._facade_col(f"{name}_sf{b}", F, a0, a1, 0.0, ground_h, dspan, back=FB, recess=O.DOOR_RECESS)
    return T


def _side_wall(T, name, xs, sg, y_front, y_back, z, ground_h, storey_h, storeys, body, trim, ptop, top, FB):
    """End wall of a block at x = xs (sg = -1 faces -X, +1 faces +X): wall sheets with real window holes, window
    modules (0.18 m reveal, 0.5 m room box), a corner pilaster at the back and a cornice. The building mass behind it
    is set back FB (the caller shortens it), so the sheets sit on no face. Local frame: outward = +local Y; local a runs
    along -world Y when sg = +1 and along +world Y when sg = -1."""
    g, gl = T["mobile"], T["laptop"]
    ang = -math.pi / 2 if sg > 0 else math.pi / 2
    M = _tr(xs, 0.0, 0.0) @ _rz(ang)
    F = O._Face(0.0, z, "n", M)
    if sg > 0:
        lo, hi = -y_front, -y_back          # street end at lo
        win = lambda s0, s1: (lo + s0, lo + s1)
        corner = (hi - 0.5, hi)
    else:
        lo, hi = y_back, y_front            # street end at hi
        win = lambda s0, s1: (hi - s1, hi - s0)
        corner = (lo, lo + 0.5)
    for fi in range(1, storeys):
        fh = ground_h + (fi - 1) * storey_h
        hs, hh = fh + 0.8, fh + 2.5
        holes = sorted((*win(1.2 + k * 3.4, 2.4 + k * 3.4), hs, hh) for k in range(2))
        for hi_, (wa, wb, hs_, hh_) in enumerate(holes):
            O._window(F, T, wa, wb, hs_, hh_, body, trim, LIT_HEX, "window:room", O.WINDOW_REVEAL, O.UPPER_ROOM, (2, 2),
                      (name, "side", sg, fi, hi_), None, False, O.INTERIOR, "glass")
        F.quad(g, body, [(lo, 0, fh), (hi, 0, fh), (hi, 0, hs), (lo, 0, hs)], (0, 1, 0))
        F.quad(g, body, [(lo, 0, hh), (hi, 0, hh), (hi, 0, fh + storey_h), (lo, 0, fh + storey_h)], (0, 1, 0))
        ed = [lo] + [v for h in holes for v in (h[0], h[1])] + [hi]
        for i in range(0, len(ed), 2):
            if ed[i + 1] - ed[i] > 1e-4:
                F.quad(g, body, [(ed[i], 0, hs), (ed[i + 1], 0, hs), (ed[i + 1], 0, hh), (ed[i], 0, hh)], (0, 1, 0))
    F.quad(g, body, [(lo, 0, -0.03), (hi, 0, -0.03), (hi, 0, ground_h), (lo, 0, ground_h)], (0, 1, 0))
    F.quad(g, body, [(lo, 0, top + 0.26), (hi, 0, top + 0.26), (hi, 0, ptop), (lo, 0, ptop)], (0, 1, 0))
    F.box(g, trim, lo, hi, 0.0, 0.35, top, top + 0.26, "flrtu")
    F.box(g, trim, lo, hi, -0.2, 0.05, ptop, ptop + 0.08, "flrtu")
    F.box(g, trim, corner[0], corner[1], 0.0, 0.06, -0.03, top - 0.02, "flr")
    # lid over the set-back gap and the closing wall at the rear
    F.quad(g, body, [(lo, -0.2, ptop), (hi, -0.2, ptop), (hi, -FB, ptop), (lo, -FB, ptop)], (0, 0, 1))
    F.flush()


# ============================================================================ puzzle devices (Phase 5 push-in shots)
def _torus(R, r, nu, nv):
    """Ring about local Z (in the XY plane), major radius R, tube radius r."""
    import bmesh
    bm = bmesh.new()
    rings = []
    for i in range(nu):
        a = 2 * math.pi * i / nu
        rings.append([bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
                      for b in (2 * math.pi * j / nv for j in range(nv))])
    for i in range(nu):
        a, b2 = rings[i], rings[(i + 1) % nu]
        for j in range(nv):
            bm.faces.new((a[j], b2[j], b2[(j + 1) % nv], a[(j + 1) % nv]))
    return bm


def _rod(g, p0, p1, r, material, segments=6):
    """Round bar from p0 to p1 (faces phased off the world axes so no side lies flush with a neighbour)."""
    P0, P1 = Vector(p0), Vector(p1)
    d = P1 - P0
    L = d.length
    if L < 1e-4:
        return
    M = _tr(*P0) @ d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    g.lathe([(0.0, 0.0), (r, 0.0), (r, L), (0.0, L)], (0, 0, 0), material, segments=segments, M=M, phase=math.pi / segments + 0.13)


def tensioner_station(name, x, y_back, z, rope_z, rope_to, ceiling_z, rib_ys=(), iron=("castIron", "4a4a48"),
                      dark=("castIron", "2e2c2a"), brass="brass", dial=("paintedTimber", "e8dcc4"), wheel=None):
    """Sheave tensioner control station (about 1890): a cast-iron pedestal on a floor plate in front of the relay
    cage, a gearbox head with a spoked handwheel facing +Y, a brass-bezelled tension gauge on a stalk above it,
    and the tension link: a rod up from the head to a ceiling sheave, then a wire rope on hangers along +Y at
    `rope_z`, a corner sheave turning it toward the rig, and a drop sheave whose link bar ends on the rig's last idler axle.
    `rope_to` = (y_end, z_axle, x_axle, x_drop). Hangers stop at the ribs (`rib_ys`, (y0, y1, z_bottom)) or the ceiling."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    wheel = wheel or dark                                   # the handwheel's own finish (oxide-red paint reads against the cage)
    yc = y_back + 0.18
    # floor plate (sunk 2 cm) and fluted pedestal
    g.box((x - 0.22, y_back, z - 0.02), (x + 0.22, y_back + 0.36, z + 0.05), iron, bevel=0.012)
    g.lathe([(0.0, 0.0), (0.11, 0.0), (0.11, 0.035), (0.07, 0.1), (0.058, 0.78), (0.08, 0.84), (0.08, 0.88), (0.0, 0.88)],
            (x, yc, z + 0.05), iron, segments=10)
    for k in range(4):                                      # hold-down bolts (Laptop)
        gl.lathe([(0.0, 0.0), (0.02, 0.0), (0.02, 0.03), (0.0, 0.035)],
                 (x + (-0.17 if k % 2 else 0.17), y_back + (0.06 if k < 2 else 0.3), z + 0.05), brass, segments=6)
    # gearbox head (worm housing) with a bearing boss toward the operator
    zh0, zh1 = z + 0.9, z + 1.14
    g.box((x - 0.15, y_back + 0.05, zh0), (x + 0.15, y_back + 0.33, zh1), iron, bevel=0.02, segments=1)
    zc = (zh0 + zh1) / 2
    g.lathe([(0.0, 0.0), (0.07, 0.0), (0.07, 0.06), (0.05, 0.08), (0.0, 0.08)], (0, 0, 0), iron, segments=10,
            M=_tr(x, y_back + 0.33, zc) @ _rx(-math.pi / 2))
    gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.04), (0.0, 0.05)], (x + 0.09, y_back + 0.2, zh1), brass, segments=6)   # oil cup
    # handwheel: rim, five spokes, hub and a turned handle
    yw = y_back + 0.49
    _rod(g, (x, y_back + 0.4, zc), (x, yw + 0.03, zc), 0.025, dark, segments=6)
    rim = K.Geo()
    rim.add(_torus(0.22, 0.022, 20, 6), wheel, _tr(x, yw, zc) @ _rx(-math.pi / 2))
    for k in range(5):
        a = math.pi / 2 + k * 2 * math.pi / 5
        _rod(rim, (x, yw, zc), (x + 0.21 * math.cos(a), yw, zc + 0.21 * math.sin(a)), 0.012, wheel, segments=4)
    rim.lathe([(0.0, 0.0), (0.045, 0.0), (0.045, 0.07), (0.0, 0.07)], (0, 0, 0), wheel, segments=8,
            M=_tr(x, yw - 0.035, zc) @ _rx(-math.pi / 2))
    rim.build("PZLSTAND_puzzle_02_substation_sheave_tensioner")
    ha = math.radians(30)
    hx, hz = x + 0.22 * math.cos(ha), zc + 0.22 * math.sin(ha)
    gl.lathe([(0.0, 0.0), (0.016, 0.0), (0.02, 0.05), (0.018, 0.1), (0.0, 0.11)], (0, 0, 0), brass, segments=6,
             M=_tr(hx, yw + 0.01, hz) @ _rx(-math.pi / 2))
    # tension gauge on a stalk, face tilted 12 degrees up toward the operator
    gz = z + 1.46
    gy = y_back + 0.2
    _rod(g, (x, gy, zh1 - 0.01), (x, gy, gz - 0.12), 0.022, iron, segments=6)
    tilt = math.radians(12)
    MG = _tr(x, gy, gz) @ _rx(-math.pi / 2 + tilt)          # local +Z = out of the dial
    g.lathe([(0.0, -0.05), (0.15, -0.05), (0.15, 0.02), (0.0, 0.02)], (0, 0, 0), iron, segments=16, M=MG)      # case
    g.lathe([(0.0, 0.032), (0.128, 0.032), (0.128, 0.034), (0.0, 0.034)], (0, 0, 0), dial, segments=16, M=MG)  # dial face
    g.add(_torus(0.138, 0.016, 16, 5), brass, MG @ _tr(0, 0, 0.034))                                          # bezel
    for k in range(9):                                      # scale ticks over 270 degrees, then the needle and its hub
        a = math.radians(225 - k * 33.75)
        ca, sa = math.cos(a), math.sin(a)
        L0, L1 = (0.085, 0.118) if k % 2 == 0 else (0.1, 0.118)
        _rod(gl, MG @ Vector((L0 * ca, L0 * sa, 0.046)), MG @ Vector((L1 * ca, L1 * sa, 0.046)), 0.004, dark, segments=3)
    na = math.radians(118)
    _rod(gl, MG @ Vector((-0.02 * math.cos(na), -0.02 * math.sin(na), 0.05)), MG @ Vector((0.105 * math.cos(na), 0.105 * math.sin(na), 0.05)),
         0.005, dark, segments=3)
    gl.lathe([(0.0, 0.0), (0.014, 0.0), (0.014, 0.012), (0.0, 0.014)], (0, 0, 0), brass, segments=6, M=MG @ _tr(0, 0, 0.044))
    # tension link: rod up from the head to a ceiling sheave, wire rope north on hangers, drop sheave, link to the rig
    R = 0.08
    yl = y_back + 0.1
    c0 = Vector((x, yl + R, rope_z - R))
    _rod(g, (x, yl, zh1 - 0.02), (x, yl, c0.z), 0.016, dark, segments=6)
    y_end, z_axle, x_axle, x_drop = rope_to
    c1 = Vector((x - R, y_end - R, rope_z))                 # corner sheave (vertical axle): the run turns toward the rig
    c2 = Vector((x_drop + R, y_end, rope_z - R))            # drop sheave over the rig
    _rod(g, (x, c0.y, rope_z), (x, c1.y, rope_z), 0.013, dark, segments=5)
    _rod(g, (c1.x, y_end, rope_z), (c2.x, y_end, rope_z), 0.013, dark, segments=5)
    _rod(g, (x_drop, y_end, c2.z), (x_drop, y_end, z_axle), 0.013, dark, segments=5)
    _rod(g, (x_drop, y_end, z_axle), (x_axle, y_end, z_axle), 0.02, iron, segments=6)
    gl.lathe([(0.0, 0.0), (0.026, 0.0), (0.03, 0.03), (0.03, 0.17), (0.026, 0.2), (0.0, 0.2)], (x_drop, y_end, z_axle + 0.25), iron,
             segments=6)                                    # turnbuckle on the drop
    groove = [(0.0, -0.03), (R + 0.02, -0.03), (R + 0.02, -0.012), (R - 0.01, -0.006), (R - 0.01, 0.006), (R + 0.02, 0.012),
              (R + 0.02, 0.03), (0.0, 0.03)]
    for c, Mr in ((c0, _ry(math.pi / 2)), (c1, Matrix.Identity(4)), (c2, _rx(math.pi / 2))):
        g.lathe(groove, (0, 0, 0), iron, segments=12, M=_tr(*c) @ Mr)
        top = c.z + (0.035 if c is c1 else 0.0)
        g.box((c.x - 0.015, c.y - 0.015, top), (c.x + 0.015, c.y + 0.015, ceiling_z + 0.01), dark)            # hanger bar to the slab
    yh = c0.y
    while True:
        yh += 1.5
        if yh > c1.y - 0.5:
            break
        top = ceiling_z + 0.01
        for (r0, r1, rz) in rib_ys:
            if r0 - 0.05 <= yh <= r1 + 0.05:
                top = rz + 0.01
        _rod(g, (x, yh, rope_z - 0.03), (x, yh, top), 0.01, dark, segments=4)
        g.box((x - 0.025, yh - 0.025, rope_z - 0.035), (x + 0.025, yh + 0.025, rope_z + 0.03), dark)             # rope clip
    T.cols.append(((x - 0.23, y_back, z), (x + 0.23, y_back + 0.62, z + 1.62)))
    return T.finish(collide=True)


def radar_set(name, console_at, mast_at, roof_z, tilt_deg=35.0, pedestal_h=0.86, yaw_deg=0.0, body=("castIron", "6a6e6c"), brass="brass",
              screen=("emissive", "0f3d24"), trace=("emissive", "2ecc71"), cable=("castIron", "2e2c2a")):
    """Small marine radar set (1960s pattern) on a launch's wheelhouse roof: a cast pedestal carrying the display
    unit tilted `tilt_deg` up from a screen whose azimuth is set by yaw_deg, with a round screen in a brass bezel under a three-sided hood,
    range and gain knobs; and the open-array scanner on a short mast at `mast_at`, its cable run along the roof."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    cx, cy = console_at
    ztop = roof_z + pedestal_h
    g.box((cx - 0.2, cy - 0.16, roof_z - 0.02), (cx + 0.2, cy + 0.16, roof_z + 0.04), body, bevel=0.01)
    g.box((cx - 0.13, cy - 0.1, roof_z + 0.04), (cx + 0.13, cy + 0.1, ztop), body, bevel=0.015)
    g.box((cx - 0.19, cy - 0.14, ztop), (cx + 0.19, cy + 0.14, ztop + 0.04), body, bevel=0.01)
    t = math.radians(tilt_deg)
    M = _tr(cx, cy, ztop + 0.2) @ _rz(math.radians(yaw_deg)) @ _rx(-t)  # local -Y = out of the screen
    g.box((-0.24, -0.15, -0.2), (0.24, 0.17, 0.2), body, M, bevel=0.02, segments=1)
    # hood: top and two cheeks 0.2 m deep, open at the bottom
    g.box((-0.25, -0.36, 0.17), (0.25, -0.15, 0.2), body, M)
    for sx in (-1, 1):
        g.box((sx * 0.25 - 0.015, -0.36, -0.2), (sx * 0.25 + 0.015, -0.15, 0.17), body, M)
    # brass bezel and the screen (12 mm proud of the face), knobs below it
    MS = M @ _tr(0, -0.15, 0.02) @ _rx(math.pi / 2)          # local +Z = out of the screen
    g.add(_torus(0.145, 0.016, 18, 5), brass, MS @ _tr(0, 0, 0.012))
    g.lathe([(0.0, 0.0), (0.135, 0.0), (0.135, 0.012), (0.0, 0.014)], (0, 0, 0), screen, segments=18, M=MS)
    # phosphor trace on the dark screen: two range rings and the sweep line, 12 mm off the glass (Laptop)
    for rr in (0.055, 0.105):
        gl.add(_torus(rr, 0.0035, 20, 3), trace, MS @ _tr(0, 0, 0.026))
    _rod(gl, MS @ Vector((0, 0, 0.026)), MS @ Vector((0.12 * math.cos(0.7), 0.12 * math.sin(0.7), 0.026)), 0.004, trace, segments=3)
    for aa, dd in ((2.2, 0.08), (0.4, 0.06), (4.1, 0.1)):  # three echoes (shoal, buoy, a hull)
        gl.lathe([(0.0, 0.0), (0.008, 0.0), (0.0, 0.006)], (0, 0, 0), trace, segments=5,
                 M=MS @ _tr(dd * math.cos(aa), dd * math.sin(aa), 0.024))
    for k in range(4):
        gl.lathe([(0.0, 0.0), (0.02, 0.0), (0.02, 0.025), (0.012, 0.035), (0.0, 0.035)], (0, 0, 0), brass, segments=6,
                 M=M @ _tr(-0.18 + k * 0.12, -0.15, -0.165) @ _rx(math.pi / 2))
    # scanner mast, gearbox and the open-array antenna (slotted waveguide bar), yawed off the boat's axes
    mx, my = mast_at
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.12, 0.03), (0.05, 0.06), (0.045, 0.9), (0.0, 0.9)], (mx, my, roof_z - 0.01), body, segments=8)
    g.box((mx - 0.13, my - 0.1, roof_z + 0.9), (mx + 0.13, my + 0.1, roof_z + 1.08), body, bevel=0.015)
    g.lathe([(0.0, 0.0), (0.04, 0.0), (0.04, 0.08), (0.0, 0.08)], (mx, my, roof_z + 1.08), body, segments=8)
    MA = _tr(mx, my, roof_z + 1.24) @ _rz(math.radians(28))
    g.box((-0.06, -0.62, -0.08), (0.06, 0.62, 0.08), body, MA, bevel=0.02, segments=1)
    gl.box((-0.072, -0.6, -0.012), (-0.06, 0.6, 0.012), brass, MA)
    # cable from the mast foot across the roof to the pedestal (Laptop)
    _rod(gl, (mx, my, roof_z + 0.025), (cx + 0.13, cy, roof_z + 0.025), 0.012, cable, segments=4)
    return T.finish(collide=False)


def chowder_counter_details(g, x0, y0, y1, z, iron, brick, cream, wood, cork, glow):
    """Working counter, facing south. Leave the front landing strip clear for the finds."""
    # Hood over a refractory-lined deck oven. The bread sits behind its dark opening.
    x = x0 + 0.76
    g.box((x - 0.54, y1 - 0.58, z + 1.09), (x + 0.54, y1 - 0.34, z + 1.51), brick, bevel=0.012)
    g.box((x - 0.43, y1 - 0.59, z + 1.17), (x + 0.43, y1 - 0.58, z + 1.39), glow)
    g.prism([(-0.55, 1.51), (0.55, 1.51), (0.34, 1.81), (-0.34, 1.81)],
            (x, y1 - 0.64, z), (1, 0, 0), (0, 0, 1), (0, 0.29, 0), iron)
    for dx in (-0.23, 0.23):
        g.box((x + dx - 0.099, y1 - 0.657, z + 1.509),
              (x + dx + 0.099, y1 - 0.638, z + 1.539), "brass")
        m = _tr(x + dx, y1 - 0.645, z + 1.60) @ _rx(math.pi / 2)
        g.lathe([(0, 0), (0.055, 0), (0.055, 0.021), (0.046, 0.026), (0, 0.026)],
                (0, 0, 0), "brass", segments=12, M=m)
        # Use a single brass cap with a recessed face and a pressed-in pointer.
        g.lathe([(0, 0), (0.035, 0), (0.035, 0.004), (0, 0.004)],
                (0, 0, 0.025), "brass", segments=10, M=m, color=(0.67, 0.58, 0.36))
        _rod(g, m @ Vector((0, 0, 0.03)), m @ Vector((0.024, 0.012, 0.03)), 0.003, iron, 4)
    # Bar tray, hammered brass cup, and a stepped till with a bank of key tops.
    x = x0 + 2.40
    g.box((x - 0.084, y0 - 0.008, z + 1.08), (x + 0.084, y0 + 0.212, z + 1.095), iron, bevel=0.007)
    for dx in (-0.085, 0.079):
        g.box((x + dx, y0 - 0.008, z + 1.093), (x + dx + 0.006, y0 + 0.212, z + 1.105), iron)
    g.lathe([(0, 0), (0.058, 0), (0.071, 0.08), (0.070, 0.095), (0.063, 0.095), (0.055, 0.013), (0, 0.013)],
            (x0 + 2.99, y0 + 0.165, z + 1.08), "brass", segments=12)
    x = x0 + 3.42
    g.box((x - 0.18, y0 + 0.15, z + 1.08), (x + 0.18, y0 + 0.43, z + 1.16), wood, bevel=0.009)
    g.prism([(0.155, 1.16), (0.415, 1.16), (0.415, 1.34), (0.277, 1.34), (0.16, 1.23)],
            (x - 0.16, y0, z), (0, 1, 0), (0, 0, 1), (0.32, 0, 0), "brass")
    g.box((x - 0.095, y0 + 0.273, z + 1.285), (x + 0.095, y0 + 0.279, z + 1.323), iron)
    for dx in (-0.108, -0.054, 0, 0.054, 0.108):
        g.box((x + dx - 0.011, y0 + 0.188, z + 1.249),
              (x + dx + 0.011, y0 + 0.208, z + 1.262), cream)
    # Clip rail on a thin ticket backing. Set the corkboard on the left return
    # in front of the rear fittings, at a readable height from the apron.
    x = x0 + 1.89
    g.box((x - 0.33, y0 + 0.065, z + 1.14), (x + 0.33, y0 + 0.087, z + 1.305), wood)
    g.box((x - 0.33, y0 + 0.051, z + 1.305), (x + 0.33, y0 + 0.066, z + 1.34), "brass")
    for dx in (-0.29, 0.29):
        g.box((x + dx - 0.019, y0 + 0.065, z + 1.08), (x + dx + 0.019, y0 + 0.13, z + 1.14), wood)
    x = x0 + 0.78
    g.box((x - 0.37, y0 + 0.177, z + 1.76), (x + 0.37, y0 + 0.196, z + 2.22), wood)
    for dx in (-0.338, 0.338):
        g.box((x + dx - 0.012, y0 + 0.16, z + 1.79), (x + dx + 0.012, y0 + 0.178, z + 2.19), wood)
    g.box((x - 0.326, y0 + 0.154, z + 1.79), (x + 0.326, y0 + 0.178, z + 2.19), cork)
    for dx in (-0.32, 0.32):
        _rod(g, (x + dx, y0 + 0.18, z + 2.22), (x + dx, y0 + 0.18, z + 2.62), 0.009, iron, 5)


def grab_rungs(g, x, y, heights, material, side=1):
    """Shallow U-shaped grab irons at the shaft walls, clear of the stair treads."""
    for z in heights:
        p0, p1 = (x, y - 0.16, z), (x, y + 0.16, z)
        q0, q1 = (x + side * 0.095, p0[1], z), (x + side * 0.095, p1[1], z)
        for a, b in ((p0, q0), (q0, q1), (q1, p1)):
            _rod(g, a, b, 0.014, material, 6)


def haulage_cable(west, east, rig, floor_z, material):
    """One 1¼-inch cable routed around the two wheel rims and over the take-up idler."""
    radius, z = 1.84, floor_z + 0.65
    wx, wy = west
    ex, ey = east
    rx, ry = rig

    def rim(x, y, start, end, count):
        return [(x + radius * math.cos(math.radians(start + (end - start) * i / count)),
                 y + radius * math.sin(math.radians(start + (end - start) * i / count)), z)
                for i in range(count + 1)]

    # The guide chase runs under the slab to the centre track slot at x = 0.
    path = [(0, ey + 0.85, -0.27), (0.36, ey + 0.85, -0.35),
            (ex + radius - 0.22, ey + 0.85, -0.35), (ex + radius, ey + 0.85, -0.52),
            (ex + radius, ey + 0.85, -0.91),
            (ex + radius, ey + 0.70, -1.15), (ex + radius, ey + 0.48, z + 0.11),
            (ex + radius, ey + 0.26, z), (ex + radius, ey, z)]
    path += rim(wx, wy, 0, -180, 24)
    path += rim(ex, ey, 180, 127, 10)
    # Take-up pulley is the third idler, with an axle along X.
    take_up = rx + 0.70
    path += [(take_up, ry - 0.32, floor_z + 1.10), (take_up, ry - 0.307, floor_z + 1.29),
             (take_up, ry - 0.21, floor_z + 1.445), (take_up, ry - 0.035, floor_z + 1.532),
             (take_up, ry + 0.15, floor_z + 1.493), (take_up, ry + 0.52, -0.49),
             (take_up - 0.21, ry + 0.63, -0.35), (0.36, ry + 0.63, -0.35),
             (0, ry + 0.63, -0.27)]
    # A single swept tube keeps each join watertight. Choose the cross-section
    # frames from the tangent so the turn up into the slot does not collapse.
    bm = bmesh.new()
    rings = []
    wire_r, sides = 0.03175 / 2, 8
    points = [Vector(p) for p in path]
    axis = Vector((0, 1, 0))
    for i, p in enumerate(points):
        tangent = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        axis = (axis - tangent * axis.dot(tangent)).normalized()
        other = tangent.cross(axis)
        rings.append([bm.verts.new(p + wire_r * (axis * math.cos(k * math.tau / sides)
                                               + other * math.sin(k * math.tau / sides))) for k in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            n = (k + 1) % sides
            bm.faces.new((a[k], a[n], b[n], b[k]))
    bm.faces.new(tuple(reversed(rings[0])))
    bm.faces.new(tuple(rings[-1]))
    g = K.Geo()
    g.add(bm, material, soft=True)
    # Iron guide collars disappear into the under-street slab.
    for x, y in ((ex + radius, ey + 0.85), (take_up, ry + 0.63)):
        g.lathe([(0.02, -0.09), (0.08, -0.09), (0.08, 0), (0.02, 0)],
                (x, y, -0.50), material, segments=8)
    g.build("vault_haulage_cable")
