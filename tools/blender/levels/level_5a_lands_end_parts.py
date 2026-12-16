"""Landmark builders for level_5a_lands_end (Lands End, the Sutro Baths ruins and the basalt sea cave).

Original designs; genre feel only. Everything is deterministic (hash noise, no random module) and
built with the kit primitives (Geo / Tiered / nav_box / col_box), so the coplanar and collision rules
of tools/blender/README.md apply: finishes stand >= 10 mm proud, things on the ground sink 2-5 cm,
nothing faces up in a floor plane.

Blender axes for this level: +X north, +Y west (the Pacific), +Z up.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

import sotgg_kit as K
import sotgg_outdoor as O


# ----------------------------------------------------------------------------- matrices and noise


def tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def rz(a):
    return Matrix.Rotation(a, 4, "Z")


def rx(a):
    return Matrix.Rotation(a, 4, "X")


def ry(a):
    return Matrix.Rotation(a, 4, "Y")


def _hash(ix, iy, iz, seed):
    h = (ix * 374761393 + iy * 668265263 + iz * 1274126177 + seed * 2246822519) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1103515245) & 0xFFFFFFFF
    h ^= h >> 16
    return (h & 0xFFFFFF) / float(0xFFFFFF)


def _smooth(t):
    return t * t * (3 - 2 * t)


def vnoise(x, y, z, seed):
    """Value noise in [0, 1], trilinear with smoothstep."""
    ix, iy, iz = math.floor(x), math.floor(y), math.floor(z)
    fx, fy, fz = _smooth(x - ix), _smooth(y - iy), _smooth(z - iz)
    acc = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (fx if dx else 1 - fx) * (fy if dy else 1 - fy) * (fz if dz else 1 - fz)
                acc += w * _hash(ix + dx, iy + dy, iz + dz, seed)
    return acc


def fbm(x, y, z, seed, octaves=3):
    amp, freq, tot, norm = 1.0, 1.0, 0.0, 0.0
    for o in range(octaves):
        tot += amp * vnoise(x * freq, y * freq, z * freq, seed + o * 31)
        norm += amp
        amp *= 0.5
        freq *= 2.03
    return tot / norm


def rnd_seq(seed):
    """Deterministic stream of floats in [0, 1)."""
    state = [seed & 0xFFFFFFFF or 1]

    def nxt():
        state[0] = (1664525 * state[0] + 1013904223) & 0xFFFFFFFF
        return state[0] / 4294967296.0

    return nxt


def seed_of(s):
    h = 2166136261
    for ch in s:
        h = ((h ^ ord(ch)) * 16777619) & 0xFFFFFFFF
    return h


# ----------------------------------------------------------------------------- organic pieces


def rock(g, center, size, material, seed, yaw=0.0, subdiv=1, rough=0.32, flat=0.35, tilt=(0.0, 0.0), ledges=0.0):
    """One rock through the shared builder (sotgg_outdoor.rock): smooth-shaded displaced icosphere."""
    O.rock(g, center, size, material, seed, yaw=yaw, subdiv=subdiv, rough=rough, flat=flat, tilt=tilt, ledges=ledges)


def crag_piece(size, seed, subdiv=1, ledges=0.13, top=0.62):
    """Bedded cliff block through the shared rock builder: O.p_rock stepped into horizontal beds, its top trimmed
    flat like its base so stacked blocks read as the beds of one cliff rather than a pile of pebbles. Subdiv 1
    is kept a little smoother (less roughness) so its 20 triangles read as a block rather than a crystal."""
    bm = O.p_rock(size, seed, subdiv, rough=0.22 if subdiv < 2 else 0.3, flat=0.5, ledges=ledges)
    zt = top * size[2]
    for v in bm.verts:
        if v.co.z > zt:
            v.co.z = zt
    return bm


def crag_block(g, gl, center, size, material, seed, yaw=0.0, ledges=0.13, shell_subdiv=3):
    """One cliff block: an icosphere of subdiv 1 (20 triangles) for every tier, plus (with `gl`, Laptop) a shell of
    subdiv 3 (320 triangles) 4 % larger round it, so Laptop sees smooth bedded rock while the Mobile piece stays
    hidden inside (README: Laptop detail sits on top of Mobile). Icosphere subdiv 1/2/3 = 20/80/320 triangles."""
    M = tr(*center) @ rz(yaw)
    g.add(crag_piece(size, seed, 1, ledges), material, M)
    if gl is not None:
        gl.add(crag_piece((size[0] * 1.04, size[1] * 1.04, size[2] * 1.04), seed, shell_subdiv, ledges), material, M)


def crag_wall(g, pts, z0, z1, material, seed, size=(4.6, 3.0, 3.2), outward=None, avoid=(), near_z=5.0, recede=0.0,
              tiers=None, step=0.82, gl=None, alt=None, shell=None, shell_subdiv=3):
    """Cliff face of stacked crag blocks along a polyline of (x, y), from z0 up to z1. `outward` = unit (x, y)
    the face looks towards (default: right of the polyline); each tier steps back by `recede` m. Blocks whose
    box hits an `avoid` box ((x0, y0, z0), (x1, y1, z1)) are skipped. Blocks are built by `crag_block`
    (O.p_rock with ledges); `shell` (a Laptop Geo) receives their smooth shells: subdiv `shell_subdiv` below
    `near_z` (eye level from a walk), subdiv 2 above. `gl` gets an extra row of small rocks at the foot (laptop)."""
    r = rnd_seq(seed)
    segs = []
    for i in range(len(pts) - 1):
        a, b = Vector((*pts[i], 0)), Vector((*pts[i + 1], 0))
        segs.append((a, b, (b - a).length))
    total = sum(s[2] for s in segs)
    sx, sy, sz = size
    n_t = tiers or max(1, int(math.ceil((z1 - z0) / (sz * 1.35))))
    for t in range(n_t):
        zc = z0 + (z1 - z0) * (t + 0.5) / n_t
        scale = 1.0 + 0.25 * t / max(1, n_t - 1)
        dist = r() * sx * 0.5
        while dist < total:
            # locate dist on the polyline
            acc = 0.0
            for a, b, Ls in segs:
                if acc + Ls >= dist:
                    u = (b - a).normalized()
                    p = a + u * (dist - acc)
                    break
                acc += Ls
            out = Vector((outward[0], outward[1], 0)) if outward is not None else Vector((u.y, -u.x, 0))
            s = (sx * scale * (0.75 + 0.5 * r()), sy * scale * (0.75 + 0.4 * r()), sz * (0.75 + 0.45 * r()))
            c = p - out * (recede * t + sy * 0.35 * r()) + Vector((0, 0, zc + (r() - 0.5) * sz * 0.5))
            yaw = math.atan2(u.y, u.x) + (r() - 0.5) * 0.5
            ex = abs(math.cos(yaw)) * s[0] * 1.3 + abs(math.sin(yaw)) * s[1] * 1.3
            ey = abs(math.sin(yaw)) * s[0] * 1.3 + abs(math.cos(yaw)) * s[1] * 1.3
            lo = (c.x - ex, c.y - ey, c.z - s[2])
            hi = (c.x + ex, c.y + ey, c.z + s[2])
            if not any(lo[0] < A[1][0] and hi[0] > A[0][0] and lo[1] < A[1][1] and hi[1] > A[0][1] and lo[2] < A[1][2] and hi[2] > A[0][2]
                       for A in avoid):
                mat = material if (t + int(dist / (sx * 2.2))) % 3 else (alt or material)
                crag_block(g, shell, (c.x, c.y, c.z), s, mat, seed * 131 + t * 977 + int(dist * 10), yaw=yaw,
                           shell_subdiv=shell_subdiv if c.z < near_z else 2)
            dist += sx * scale * step * (0.8 + 0.4 * r())
    if gl is not None:
        dist = 0.0
        while dist < total:
            acc = 0.0
            for a, b, Ls in segs:
                if acc + Ls >= dist:
                    u = (b - a).normalized()
                    p = a + u * (dist - acc)
                    break
                acc += Ls
            out = Vector((outward[0], outward[1], 0)) if outward is not None else Vector((u.y, -u.x, 0))
            s = 0.5 + 0.7 * r()
            c = p + out * (sy * 0.9 + 0.6 * r()) + Vector((0, 0, z0 - 0.2))
            if not any(c.x + s > A[0][0] and c.x - s < A[1][0] and c.y + s > A[0][1] and c.y - s < A[1][1] and c.z + s > A[0][2]
                       and c.z - s < A[1][2] for A in avoid):
                rock(gl, (c.x, c.y, c.z), (s * 1.2, s, s * 0.7), material, seed + int(dist * 10) + 7, subdiv=1)
            dist += 1.6 + 1.6 * r()


def heightfield(g, xs, ys, fz, material_of, M=None):
    """Grid surface over the coordinate lists xs, ys with z = fz(x, y). `material_of(nz, z)` picks a
    material per quad from its normal's z and mean height (grass on the flats, rock on the steeps)."""
    bm = bmesh.new()
    vs = [[bm.verts.new((x, y, fz(x, y))) for x in xs] for y in ys]
    quads = []
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            f = bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
            quads.append(f)
    bm.normal_update()
    by_mat = {}
    for f in quads:
        zc = sum(v.co.z for v in f.verts) / 4
        m = material_of(f.normal.z, zc)
        by_mat.setdefault(m, []).append(f)
    # one piece per material (Geo.add copies a temp bmesh; split faces by material)
    for m, faces in by_mat.items():
        sub = bmesh.new()
        idx = {}
        for f in faces:
            vv = []
            for v in f.verts:
                if v.index not in idx:
                    pass
                vv.append(v)
            nv = []
            for v in vv:
                key = (round(v.co.x, 5), round(v.co.y, 5))
                if key not in idx:
                    idx[key] = sub.verts.new(v.co)
                nv.append(idx[key])
            sub.faces.new(nv)
        g.add(sub, m, M, recalc=False)
    bm.free()


def vertical_sheet(g, p0, p1, z0, z1, material, seed, depth=0.8, cell=1.2, rough_z=True, outward=None):
    """Craggy near-vertical rock face from p0 to p1 (x, y), z0..z1. The face's front is the RIGHT
    of p0->p1 (or `outward`); noise pushes it in and out by up to `depth`, more at mid height."""
    P0, P1 = Vector((*p0, 0.0)), Vector((*p1, 0.0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    out = Vector(outward) if outward is not None else Vector((u.y, -u.x, 0.0))
    na = max(2, int(L / cell) + 1)
    nz = max(2, int((z1 - z0) / cell) + 1)
    bm = bmesh.new()
    grid = []
    for j in range(nz):
        t = j / (nz - 1)
        z = z0 + (z1 - z0) * t
        row = []
        for i in range(na):
            s = i / (na - 1)
            base = P0 + u * (L * s)
            d = depth * (fbm(base.x * 0.35, base.y * 0.35, z * 0.45, seed) - 0.45) * 2.0
            if i in (0, na - 1):
                d = min(d, 0.0) - 0.15        # ends tuck back into neighbouring rock
            zz = z + (0.25 * (fbm(base.x, base.y, z, seed + 7) - 0.5) if rough_z and 0 < j < nz - 1 else 0.0)
            row.append(bm.verts.new(base + out * d + Vector((0, 0, zz))))
        grid.append(row)
    for j in range(nz - 1):
        for i in range(na - 1):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    # make the faces point outward
    f0 = bm.faces[0]
    if f0.normal.dot(out) < 0:
        for f in bm.faces:
            f.normal_flip()
    g.add(bm, material, recalc=False)


def hex_column(g, x, y, z0, z1, r, material, seed, tilt=0.14, chamfer=0.06, hang=False):
    """Basalt column (columnar jointing): an irregular 6-sided prism (each side's radius and angle jittered, as
    real joints are never regular), its free end a slanted, chamfered break. `hang=True` makes a pendant: the
    base is buried in the ceiling at z1 and the broken end points down to z0. 28 triangles, flat-faced."""
    rr = rnd_seq(seed)
    ph = rr() * math.pi / 3
    angs = [ph + 2 * math.pi * i / 6 + (rr() - 0.5) * 0.24 for i in range(6)]
    rads = [r * (0.86 + 0.24 * rr()) for _ in range(6)]
    sa = rr() * 2 * math.pi
    slope = tilt * (0.35 + 0.65 * rr())
    base_z, end_z, sgn = (z1, z0, -1.0) if hang else (z0, z1, 1.0)
    bm = bmesh.new()

    def ring(k, z_at, plane):
        out = []
        for a, rad in zip(angs, rads):
            px, py = math.cos(a) * rad * k, math.sin(a) * rad * k
            dz = slope * (px * math.cos(sa) + py * math.sin(sa)) if plane else 0.0
            out.append(bm.verts.new((x + px, y + py, z_at + dz)))
        return out

    r0 = ring(1.0, base_z, False)
    r1 = ring(1.0, end_z - sgn * chamfer, True)
    r2 = ring(0.8, end_z, True)
    for ra, rb in ((r0, r1), (r1, r2)):
        for i in range(6):
            j = (i + 1) % 6
            bm.faces.new((ra[i], ra[j], rb[j], rb[i]) if not hang else (rb[i], rb[j], ra[j], ra[i]))
    bm.faces.new(r2 if not hang else list(reversed(r2)))
    g.add(bm, material)


# ----------------------------------------------------------------------------- outdoor structures


def concrete_flight(name, start, direction, rise, run, width, steps, mat, cheek=None, cheek_h=0.18, nose=0.025):
    """Outdoor stair, authored uphill like K.stairs: `start` = foot of the first riser on the centreline,
    tread k (1..steps) tops out at start.z + k*rise. Solid cast blocks with a pencil-round nosing; optional
    cheek walls (`cheek` = 'left'|'right'|'both') standing `cheek_h` above the pitch line. Emits
    NAV_<name>_tread_<kk>. Returns {'top_center', 'length'}."""
    if rise > K.STEP_MAX + 1e-9:
        raise ValueError(f"stair rise {rise} exceeds {K.STEP_MAX}")
    fwd = {"n": (0, 1), "s": (0, -1), "e": (1, 0), "w": (-1, 0)}[direction]
    U = Vector((fwd[0], fwd[1], 0.0))
    Lf = Vector((-U.y, U.x, 0.0))
    M = K._axes_frame(start, U, Lf)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    Wh = width / 2
    ct = 0.22
    sides = {"left": [1], "right": [-1], "both": [1, -1], None: []}[cheek]
    v_lo = -Wh + (ct if -1 in sides else 0.0)
    v_hi = Wh - (ct if 1 in sides else 0.0)
    for k in range(1, steps + 1):
        u0, u1 = (k - 1) * run, k * run
        zt = k * rise
        # block: from the tread top down one rise plus a hidden foot (overlaps the block below; same material)
        g.box((u0 - (nose if k > 1 else 0.0), v_lo, zt - rise - 0.3), (u1, v_hi, zt), mat, M, bevel=0.012, segments=1, edges={"-x"})
        lo, hi = K._aabb(M, u0, v_lo, 0, u1, v_hi, 0)
        K.nav_box(f"{name}_tread_{k:02d}", lo.x, lo.y, hi.x, hi.y, start[2] + zt)
    L = steps * run
    H = steps * rise
    for s in sides:
        v0, v1 = (Wh - ct, Wh) if s > 0 else (-Wh, -Wh + ct)
        poly = [(0.0, -0.4), (L, H - 0.4), (L, H + cheek_h + rise), (0.0, cheek_h + rise)]
        g.prism(poly, (0, v0, 0), (1, 0, 0), (0, 0, 1), (0, v1 - v0, 0), mat, M)
        lo, hi = K._aabb(M, -0.05, v0, 0.0, L, v1, H + cheek_h + rise)
        K.col_box(f"{name}_cheek_{'l' if s > 0 else 'r'}", lo.x, lo.y, start[2] + rise + 0.05, hi.x, hi.y, hi.z)
    T.finish(collide=False)
    end = M @ Vector((L, 0, H))
    return {"top_center": (end.x, end.y, end.z), "length": L, "M": M}


def pipe_rail(name, pts, z_of, height=1.05, metal="wroughtIron", post_every=1.8, collide=True, rails=2, mid=True):
    """Two-rail pipe railing along a polyline of (x, y) points; `z_of(x, y)` gives the walking surface
    under each post (stairs pass their pitch). Posts are 6-sided tubes; Mobile keeps posts and the top
    rail, Laptop adds the middle rail. Emits one COL_ per segment."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    r_post, r_rail = 0.028, 0.024
    for i in range(len(pts) - 1):
        a, b = Vector((*pts[i], 0)), Vector((*pts[i + 1], 0))
        L = (b - a).length
        n = max(1, int(math.ceil(L / post_every)))
        prev = None
        for k in range(n + 1):
            if k == 0 and i > 0:
                prev = (a.x, a.y, z_of(a.x, a.y))
                continue
            p = a + (b - a) * (k / n)
            zz = z_of(p.x, p.y)
            # Mobile: a plain 6-sided post (about 24 triangles); Laptop adds the base flange on top
            g.lathe([(0.0, 0.0), (r_post, 0.0), (r_post, height), (0.0, height)],
                    (p.x, p.y, zz - 0.03), metal, segments=6, phase=math.pi / 6 + 0.13)
            gl.lathe([(r_post, 0.0), (r_post * 1.6, 0.0), (r_post * 1.6, 0.04), (r_post, 0.06)],
                     (p.x, p.y, zz - 0.03), metal, segments=8, phase=math.pi / 8 + 0.13)
            cur = (p.x, p.y, zz)
            if prev is not None:
                for kk, hz in enumerate((height - 0.02, height * 0.52)[:rails]):
                    if kk == 1 and not mid:
                        continue
                    _tube(g if kk == 0 else gl, (prev[0], prev[1], prev[2] + hz), (cur[0], cur[1], cur[2] + hz), r_rail, metal, segments=5)
            prev = cur
        if collide:
            lo = (min(a.x, b.x) - 0.06, min(a.y, b.y) - 0.06, min(z_of(a.x, a.y), z_of(b.x, b.y)) + 0.05)
            hi = (max(a.x, b.x) + 0.06, max(a.y, b.y) + 0.06, max(z_of(a.x, a.y), z_of(b.x, b.y)) + height + 0.05)
            K.col_box(f"{name}_{i}", *lo, *hi)
    T.finish(collide=False)


def _tube(g, p0, p1, r, material, segments=8):
    P0, P1 = Vector(p0), Vector(p1)
    d = P1 - P0
    L = d.length
    if L < 1e-4:
        return
    q = d.normalized().to_track_quat("Z", "Y")
    M = tr(*P0) @ q.to_matrix().to_4x4()
    # phase off the axes: no tube face lies in a world-axis plane (they would z-fight flush neighbours)
    g.lathe([(0.0, 0.0), (r, 0.0), (r, L), (0.0, L)], (0, 0, 0), material, segments=segments, M=M, phase=math.pi / segments + 0.13)


def tube(g, p0, p1, r, material, segments=8):
    _tube(g, p0, p1, r, material, segments)


def parapet(g, p0, p1, z, height=1.12, thick=0.5, body=("concrete", "a29e94"), cap=None, gaps=()):
    """Cast concrete parapet along p0->p1 with a projecting cap and a recessed base course. `gaps` are
    (a0, a1) distances along the run left open."""
    P0, P1 = Vector((*p0, 0)), Vector((*p1, 0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    M = K._axes_frame((P0.x, P0.y, z), u, Vector((-u.y, u.x, 0)))
    cap = cap or body
    spans, a = [], 0.0
    for g0, g1 in sorted(gaps):
        spans.append((a, g0))
        a = g1
    spans.append((a, L))
    for a0, a1 in spans:
        if a1 - a0 < 0.05:
            continue
        g.box((a0, -thick / 2, -0.05), (a1, thick / 2, height - 0.14), body, M)
        g.box((a0 - 0.0, -thick / 2 - 0.05, height - 0.14), (a1, thick / 2 + 0.05, height), cap, M, bevel=0.02, segments=1)
    return M


def ruin_wall(g, p0, p1, z0, height, thick, material, seed, arches=(), broken=0.9, rebar=None, gl=None):
    """Weathered cast-concrete wall with arched openings `arches` = (a_centre, width, spring) and a broken,
    stepped top (lost up to `broken` m). Laptop gets rust-stained rebar stubs at the breaks."""
    P0, P1 = Vector((*p0, 0)), Vector((*p1, 0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    M = K._axes_frame((P0.x, P0.y, z0), u, Vector((-u.y, u.x, 0)))
    r = rnd_seq(seed)
    # columns of 0.6-1.4 m with their own broken heights; openings cut by splitting columns
    cuts = [0.0]
    a = 0.0
    while a < L - 0.3:
        a = min(L, a + 0.7 + 0.8 * r())
        cuts.append(a)
    if cuts[-1] < L:
        cuts.append(L)
    for i in range(len(cuts) - 1):
        a0, a1 = cuts[i], cuts[i + 1]
        h = height - broken * (fbm(a0 * 0.4, seed * 0.01, 0.0, seed) ** 1.5) * 1.6
        h = max(height * 0.35, min(height, h))
        for (ac, w, spring) in arches:
            pass
        segs = [(a0, a1)]
        for (ac, w, spring) in arches:
            nxt = []
            for s0, s1 in segs:
                o0, o1 = ac - w / 2, ac + w / 2
                if s1 <= o0 or s0 >= o1:
                    nxt.append((s0, s1))
                    continue
                if s0 < o0:
                    nxt.append((s0, o0))
                if s1 > o1:
                    nxt.append((o1, s1))
                # the part over the opening: a lintel band with an arched soffit
                l0, l1 = max(s0, o0), min(s1, o1)
                if h > spring + 0.25:
                    poly = [(l0, h), (l0, _arch_z(l0, ac, w, spring)), (l1, _arch_z(l1, ac, w, spring)), (l1, h)]
                    steps_ = 4
                    pts = [(l0, h)]
                    for kk in range(steps_ + 1):
                        aa = l0 + (l1 - l0) * kk / steps_
                        pts.append((aa, _arch_z(aa, ac, w, spring)))
                    pts.append((l1, h))
                    g.prism(list(reversed(pts)), (0, -thick / 2, 0), (1, 0, 0), (0, 0, 1), (0, thick, 0), material, M)
            segs = nxt
        for s0, s1 in segs:
            if s1 - s0 > 0.02:
                g.box((s0, -thick / 2, -0.05), (s1, thick / 2, h), material, M)
        if gl is not None and rebar is not None and h < height - 0.2 and r() > 0.4:
            for kk in range(2):
                aa = a0 + (a1 - a0) * (0.3 + 0.4 * kk)
                p = M @ Vector((aa, (kk - 0.5) * thick * 0.5, h))
                _tube(gl, (p.x, p.y, p.z - 0.05), (p.x + 0.04 * (r() - 0.5), p.y + 0.04 * (r() - 0.5), p.z + 0.25 + 0.3 * r()), 0.009,
                      rebar, segments=4)
    return M


def _arch_z(a, ac, w, spring):
    t = max(-1.0, min(1.0, (a - ac) / (w / 2)))
    return spring + (w / 2) * math.sqrt(max(0.0, 1 - t * t)) * 0.9


def iron_gate(door_id, hinge_pt, width, height, closed_dir, open_yaw, from_zone, to_zone, transition_hotspot, iron, frame=None,
              solid=None, bars=0.12, grille=False, starts_open=False):
    """Hinged wrought-iron gate as door node DOOR_<door_id> (origin at the hinge pin). `closed_dir` = unit
    (x, y) from the hinge along the closed leaf; `open_yaw` = delta added when open (radians, +CCW).
    `solid` = (lo, hi) of the closed-door COL box. grille=True makes a riveted flat-bar lattice (cave)."""
    g = K.Geo()
    w, h = width, height
    # frame
    g.box((0.0, -0.03, 0.04), (0.06, 0.03, h), iron)
    g.box((w - 0.06, -0.03, 0.04), (w, 0.03, h), iron)
    g.box((0.0, -0.03, 0.04), (w, 0.03, 0.11), iron)
    g.box((0.0, -0.03, h - 0.07), (w, 0.03, h), iron)
    g.box((0.0, -0.025, h * 0.5 - 0.03), (w, 0.025, h * 0.5 + 0.03), iron)
    n = max(2, int((w - 0.12) / bars))
    for i in range(1, n):
        a = 0.06 + (w - 0.12) * i / n
        if grille:
            g.box((a - 0.022, -0.008, 0.11), (a + 0.022, 0.008, h - 0.07), iron)
        else:
            g.lathe([(0.0, 0.0), (0.011, 0.0), (0.011, h - 0.12), (0.0, h - 0.12)], (a, 0.0, 0.08), iron, segments=5)
            g.prism([(a - 0.03, h - 0.02), (a, h + 0.1), (a + 0.03, h - 0.02)], (0, -0.006, 0), (1, 0, 0), (0, 0, 1), (0, 0.012, 0), iron)
    if grille:
        for zz in (0.55, 1.05, 1.55):
            if zz < h - 0.2:
                g.box((0.06, -0.012, zz - 0.02), (w - 0.06, 0.012, zz + 0.02), iron)
        # hasp and padlock plate
        g.box((w - 0.2, -0.05, h * 0.5 - 0.12), (w - 0.06, -0.025, h * 0.5 + 0.06), iron)
    else:
        # scroll panel under the top rail and a latch
        for i in range(0, n, 2):                             # rings in the frieze under the top rail (every second bay: Mobile budget)
            a = 0.06 + (w - 0.12) * (i + 0.5) / n
            g.add(_p_ring(0.045, 0.008, 8, 3), iron, tr(a, 0.0, h - 0.2) @ rx(math.pi / 2))
        g.box((w - 0.16, -0.06, h * 0.5 - 0.06), (w - 0.06, -0.025, h * 0.5 + 0.08), iron)
    yaw = math.atan2(closed_dir[1], closed_dir[0])
    mw = tr(*hinge_pt) @ rz(yaw)
    name = f"DOOR_{door_id}"
    obj = g.build(name, matrix_world=mw)
    obj["sotgg_door_id"] = door_id
    obj["sotgg_from_zone"] = from_zone
    obj["sotgg_to_zone"] = to_zone
    obj["sotgg_motion"] = "hinged"
    obj["sotgg_open_yaw"] = float(open_yaw)
    if transition_hotspot:
        obj["sotgg_transition_hotspot"] = transition_hotspot
    obj["sotgg_starts_open"] = bool(starts_open)
    obj["sotgg_solid_id"] = f"door_{door_id}"
    lo, hi = solid
    K.col_box(f"door_{door_id}", *lo, *hi)
    return obj


def _p_ring(R, r, nu, nv):
    bm = bmesh.new()
    rings = []
    for i in range(nu):
        a = 2 * math.pi * i / nu
        rings.append([bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
                      for b in [2 * math.pi * j / nv for j in range(nv)]])
    for i in range(nu):
        for j in range(nv):
            a, b2 = rings[i], rings[(i + 1) % nu]
            bm.faces.new((a[j], b2[j], b2[(j + 1) % nv], a[(j + 1) % nv]))
    return bm


def lamp_post(name, at, iron=("wroughtIron", "2e3236"), glass=("lamp", "ffd6a0"), height=3.6, arm=0.0, collide=True):
    """Present-day park lamp: tapered octagonal steel pole on a cast base, lantern head with a glowing
    globe. `arm` > 0 adds a crook arm (head offset along +Y local). Returns the bulb location."""
    x, y, z = at
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.17, 0.0), (0.17, 0.12), (0.12, 0.2), (0.1, 0.5), (0.07, 0.6), (0.055, height - 0.35), (0.0, height - 0.35)],
            (x, y, z - 0.02), iron, segments=8)
    hz = z + height - 0.35
    g.lathe([(0.0, 0.0), (0.09, 0.0), (0.2, 0.08), (0.2, 0.1), (0.0, 0.1)], (x, y, hz), iron, segments=8)
    g.lathe([(0.0, 0.1), (0.14, 0.12), (0.17, 0.3), (0.12, 0.46), (0.0, 0.5)], (x, y, hz), glass, segments=8)
    g.lathe([(0.0, 0.0), (0.22, 0.0), (0.2, 0.04), (0.06, 0.14), (0.0, 0.2)], (x, y, hz + 0.48), iron, segments=8)
    gl.lathe([(0.0, 0.0), (0.02, 0.0), (0.02, 0.1), (0.0, 0.1)], (x, y, hz + 0.66), iron, segments=4)
    T.cols.append(((x - 0.18, y - 0.18, z), (x + 0.18, y + 0.18, z + height)))
    T.finish(collide)
    return Vector((x, y, hz + 0.3))


def bollard_light(name, at, iron=("wroughtIron", "2e3236"), glass=("lamp", "ffd6a0")):
    """Low path bollard (0.75 m) with a band of lamp glass (dim by day); no collision (stands at a rail line)."""
    x, y, z = at
    g = K.Geo()
    g.lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.55), (0.0, 0.55)], (x, y, z - 0.03), iron, segments=8)
    g.lathe([(0.0, 0.0), (0.085, 0.0), (0.085, 0.1), (0.0, 0.1)], (x, y, z + 0.54), glass, segments=8)
    g.lathe([(0.0, 0.0), (0.11, 0.0), (0.1, 0.05), (0.0, 0.07)], (x, y, z + 0.66), iron, segments=8)
    g.build(name)
    return Vector((x, y, z + 0.6))


def bench(name, at, facing, length=1.8, wood=("varnishedWood", "6e5a44"), iron=("wroughtIron", "2e3236"), back=True, collide=True):
    """Park bench: two cast-iron ends, slatted seat and back."""
    M = K.frame(at, facing)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    Lh = length / 2
    for sx in (-Lh + 0.12, Lh - 0.12):
        g.box((sx - 0.03, -0.24, 0.0), (sx + 0.03, 0.2, 0.06), iron, M)
        g.box((sx - 0.025, -0.2, 0.0), (sx + 0.025, -0.15, 0.44), iron, M)
        g.box((sx - 0.025, 0.12, 0.0), (sx + 0.025, 0.17, 0.44), iron, M)
        g.box((sx - 0.025, -0.24, 0.4), (sx + 0.025, 0.22, 0.45), iron, M)
        if back:
            g.prism([(0.12, 0.42), (0.18, 0.42), (0.26, 0.9), (0.2, 0.9)], (sx - 0.025, 0, 0), (0, 1, 0), (0, 0, 1), (0.05, 0, 0), iron, M)
            g.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.04), (0.0, 0.04)], (0, 0, 0), iron, segments=6,
                    M=M @ tr(sx - 0.02, 0.18, 0.62) @ ry(math.pi / 2))
    for i in range(4):
        y0 = -0.22 + i * 0.115
        g.box((-Lh, y0, 0.45), (Lh, y0 + 0.095, 0.49), wood, M, bevel=0.008, segments=1)
    if back:
        for i in range(3):
            zz = 0.56 + i * 0.12
            yy = 0.2 + (zz - 0.42) * 0.17
            g.box((-Lh, yy - 0.012, zz), (Lh, yy + 0.022, zz + 0.09), wood, M, bevel=0.006, segments=1)
    T.cols.append(K._aabb(M, -Lh, -0.26, 0.0, Lh, 0.3, 0.9))
    return T.finish(collide)


def coin_binoculars(name, at, facing, metal=("castIron", "5f6b66"), eye=("castIron", "2a2d2c"), highlight=False):
    """Coin-operated tower viewer: pedestal on a round base, yoke, binocular head with twin eyecups and
    lens hoods, coin box with slot. Head faces `facing` (the view)."""
    M = K.frame(at, facing)
    g = K.Geo()
    g.lathe([(0.0, 0.0), (0.26, 0.0), (0.26, 0.06), (0.16, 0.1), (0.1, 0.18), (0.085, 1.0), (0.11, 1.04), (0.0, 1.04)], (0, 0, -0.02),
            metal, segments=10, M=M)
    g.box((-0.12, -0.05, 1.02), (0.12, 0.05, 1.14), metal, M, bevel=0.02, segments=1)
    for sx in (-0.17, 0.17):
        g.box((sx - 0.025, -0.06, 1.1), (sx + 0.025, 0.06, 1.34), metal, M, bevel=0.01, segments=1)
    Mh = M @ tr(0, 0, 1.3) @ rx(-0.12)
    g.box((-0.15, -0.2, -0.12), (0.15, 0.18, 0.11), metal, Mh, bevel=0.035, segments=2)
    for sx in (-0.075, 0.075):
        g.lathe([(0.0, 0.0), (0.06, 0.0), (0.07, 0.1), (0.0, 0.1)], (0, 0, 0), eye, segments=10, M=Mh @ tr(sx, 0.17, 0.0) @ rx(-math.pi / 2))
        g.lathe([(0.0, 0.0), (0.045, 0.0), (0.05, 0.09), (0.0, 0.09)], (0, 0, 0), eye, segments=10, M=Mh @ tr(sx, -0.19, 0.0) @ rx(math.pi / 2))
    g.box((-0.09, -0.24, 0.85), (0.09, -0.08, 1.0), metal, M, bevel=0.012, segments=1)
    g.box((-0.012, -0.252, 0.93), (0.012, -0.236, 0.97), eye, M)
    o = g.build(name, highlight=highlight)
    lo, hi = K._aabb(M, -0.27, -0.27, 0.0, 0.27, 0.27, 1.5)
    K.col_box(name, lo.x, lo.y, lo.z, hi.x, hi.y, hi.z)
    return o


def plaque(g, center, facing, width, height, metal=("brass", "9c7a44"), depth=0.03, M=None):
    """Flat bronze backing for a painted plaque, with a 6 mm edge bevel."""
    Mf = M if M is not None else K.frame(center, facing)
    w, h = width / 2, height / 2
    g.box((-w, 0.0, -h), (w, depth, h), metal, Mf, bevel=0.006, segments=1)


# ----------------------------------------------------------------------------- Phase 4c: headland walk and dressing


def post_fence(name, pts, z, height=1.0, wood=("varnishedWood", "6e5a44"), post_every=2.4, collide=True, gaps=()):
    """Park trail fence along a polyline of (x, y) on ground height `z` (or a callable z(x, y)): square timber
    posts sunk 0.3 m and a top rail (Mobile), a mid rail (Laptop). One COL_ per segment. `gaps` = list of
    ((x0, y0), (x1, y1)) boxes where no post, rail or collision is built (openings)."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    zf = z if callable(z) else (lambda x, y: z)

    def in_gap(x, y):
        return any(min(a[0], b[0]) - 1e-6 <= x <= max(a[0], b[0]) + 1e-6 and min(a[1], b[1]) - 1e-6 <= y <= max(a[1], b[1]) + 1e-6
                   for a, b in gaps)

    k = 0
    for i in range(len(pts) - 1):
        a, b = Vector((*pts[i], 0)), Vector((*pts[i + 1], 0))
        L = (b - a).length
        if L < 0.05:
            continue
        u = (b - a) / L
        M = K._axes_frame((a.x, a.y, 0.0), u, Vector((-u.y, u.x, 0)))
        n = max(1, int(math.ceil(L / post_every)))
        for j in range(n + 1):
            if j == 0 and i > 0:
                continue
            t = L * j / n
            p = a + u * t
            if in_gap(p.x, p.y):
                continue
            zz = zf(p.x, p.y)
            g.box((t - 0.06, -0.06, zz - 0.3), (t + 0.06, 0.06, zz + height), wood, M @ tr(0, 0, 0))
        for j in range(n):
            t0, t1 = L * j / n, L * (j + 1) / n
            p0, p1 = a + u * t0, a + u * t1
            if in_gap(p0.x, p0.y) or in_gap(p1.x, p1.y) or in_gap((p0.x + p1.x) / 2, (p0.y + p1.y) / 2):
                continue
            z0, z1 = zf(p0.x, p0.y), zf(p1.x, p1.y)
            for (zr, gg, hh) in ((height - 0.1, g, 0.09), (height * 0.5, gl, 0.07)):
                if abs(z1 - z0) < 1e-3:
                    gg.box((t0 + 0.06, -0.035, z0 + zr - hh / 2), (t1 - 0.06, 0.035, z0 + zr + hh / 2), wood, M)
                else:
                    gg.prism([(t0 + 0.06, z0 + zr - hh / 2), (t1 - 0.06, z1 + zr - hh / 2), (t1 - 0.06, z1 + zr + hh / 2),
                              (t0 + 0.06, z0 + zr + hh / 2)], (0, -0.035, 0), (1, 0, 0), (0, 0, 1), (0, 0.07, 0), wood, M)
            if collide:
                lo = (min(p0.x, p1.x) - 0.08, min(p0.y, p1.y) - 0.08, min(z0, z1) + 0.05)
                hi = (max(p0.x, p1.x) + 0.08, max(p0.y, p1.y) + 0.08, max(z0, z1) + height)
                K.col_box(f"{name}_{k}", *lo, *hi)
                k += 1
    T.finish(collide=False)


def wall_lantern(g, gl, at, out, glass=("lamp", "ffd6a0"), iron=("wroughtIron", "2e3236"), arm=0.38):
    """Bracket lantern on a wall face: `at` = point on the wall face, `out` = unit (x, y) away from the wall.
    A flat-bar arm with a scroll stay (Laptop), a four-sided lantern of lamp glass under a cap. Returns the
    bulb location (centre of the glass)."""
    x, y, z = at
    ox, oy = out
    yaw = math.atan2(oy, ox)
    M = tr(x, y, z) @ rz(yaw)                 # local +X = out from the wall
    g.box((-0.02, -0.06, -0.1), (0.012, 0.06, 0.1), iron, M)                 # wall plate (12 mm proud)
    g.box((0.0, -0.016, -0.02), (arm, 0.016, 0.02), iron, M)                 # arm
    gl.prism([(0.012, -0.32), (0.04, -0.32), (arm * 0.62, -0.02), (arm * 0.55, -0.02)], (0, -0.008, 0), (1, 0, 0), (0, 0, 1),
             (0, 0.016, 0), iron, M)                                        # stay
    cx = arm - 0.02
    g.lathe([(0.0, 0.0), (0.03, 0.0), (0.03, 0.06), (0.0, 0.06)], (0, 0, 0), iron, segments=4, M=M @ tr(cx, 0, -0.08))
    g.lathe([(0.0, 0.0), (0.09, 0.0), (0.12, 0.3), (0.0, 0.3)], (0, 0, 0), glass, segments=4, phase=math.pi / 4,
            M=M @ tr(cx, 0, -0.4))
    g.lathe([(0.0, 0.0), (0.16, 0.0), (0.14, 0.04), (0.04, 0.12), (0.0, 0.14)], (0, 0, 0), iron, segments=4, phase=math.pi / 4,
            M=M @ tr(cx, 0, -0.1))
    g.lathe([(0.0, 0.0), (0.1, 0.0), (0.06, 0.05), (0.0, 0.05)], (0, 0, 0), iron, segments=4, phase=math.pi / 4,
            M=M @ tr(cx, 0, -0.45))
    b = M @ Vector((cx, 0, -0.25))
    return (b.x, b.y, b.z)


def cage_lamp(g, gl, at, out, glass=("emissive", "ffd6a0"), iron=("wroughtIron", "2e3236")):
    """Park-service bulkhead work lamp on a rock wall (always lit): cast back box, glass globe, guard bars
    (Laptop). `at` = point on the wall face, `out` = unit (x, y) into the cave. Returns the bulb location."""
    x, y, z = at
    M = tr(x, y, z) @ rz(math.atan2(out[1], out[0]))
    g.box((-0.06, -0.11, -0.15), (0.08, 0.11, 0.15), iron, M, bevel=0.015, segments=1)
    g.lathe([(0.0, 0.0), (0.075, 0.0), (0.085, 0.06), (0.06, 0.14), (0.0, 0.16)], (0, 0, 0), glass, segments=6,
            M=M @ tr(0.08, 0, 0) @ ry(math.pi / 2))
    for k in range(3):
        a = k * math.pi / 3
        _tube(gl, M @ Vector((0.08, 0.09 * math.cos(a), 0.09 * math.sin(a))), M @ Vector((0.25, 0.0, 0.0)), 0.007, iron, segments=4)
        _tube(gl, M @ Vector((0.08, -0.09 * math.cos(a), -0.09 * math.sin(a))), M @ Vector((0.25, 0.0, 0.0)), 0.007, iron, segments=4)
    b = M @ Vector((0.17, 0, 0))
    return (b.x, b.y, b.z)


def path_strip(g, pts, width, z, material, thick=0.14, top=0.012):
    """Gravel trail along a polyline of (x, y) on flat ground `z`: one box per segment and a disc at every joint
    (all one material, so the overlaps share a plane harmlessly). The top stands `top` above `z`."""
    if callable(z):
        zf = z
    else:
        zf = (lambda x, y: z)
    w = width / 2
    for i in range(len(pts) - 1):
        a, b = Vector((*pts[i], 0)), Vector((*pts[i + 1], 0))
        L = (b - a).length
        u = (b - a) / L
        za = zf(a.x, a.y)
        M = K._axes_frame((a.x, a.y, za), u, Vector((-u.y, u.x, 0)))
        g.box((0.0, -w, top - thick), (L, w, top), material, M)
    for p in pts[1:-1]:
        g.lathe([(0.0, 0.0), (w, 0.0), (w, thick), (0.0, thick)], (p[0], p[1], zf(*p) + top - thick), material, segments=8,
                phase=0.13)


def sign_board(g, at, facing, width=1.0, height=0.6, post=("varnishedWood", "6e5a44"), face=("paintedTimber", "4e6a5a"),
               post_h=1.05, posts=2, tilt=0.0):
    """Trail sign: one or two square posts and a painted board on top (raised text bands on Laptop are
    left out: the board reads as a sign at walking distance). Returns the board's matrix."""
    M = K.frame(at, facing)
    hw = width / 2
    xs = (-hw + 0.08, hw - 0.08) if posts == 2 else (0.0,)
    for px in xs:
        g.box((px - 0.045, -0.045, -0.3), (px + 0.045, 0.045, post_h + height * 0.6), post, M)
    g.box((-hw, 0.045, post_h), (hw, 0.07, post_h + height), face, M)
    return M


def labyrinth_stones(g, center, rings=4, spacing=0.75, material=("rock", "77726a"), seed=1):
    """A ring labyrinth of small field stones laid on the turf (walkable; no collision): `rings` concentric
    circles with a staggered gap in each so a path winds to the centre. Low lathe stones, ~20 triangles each."""
    cx, cy, cz = center
    r = rnd_seq(seed)
    for k in range(1, rings + 1):
        R = k * spacing
        n = int(2 * math.pi * R / 0.42)
        gap = (0.0 if k % 2 else math.pi) + 0.3 * k
        for i in range(n):
            a = 2 * math.pi * i / n
            d = (a - gap + math.pi) % (2 * math.pi) - math.pi
            if abs(d) < 0.55 / R:
                continue
            s = 0.1 + 0.05 * r()
            g.lathe([(0.0, 0.0), (s, 0.0), (s * 0.75, s * 0.55), (0.0, s * 0.6)], (cx + R * math.cos(a), cy + R * math.sin(a), cz - 0.03),
                    material, segments=5, phase=r() * 6.28)


def flagpole(g, gl, at, height=9.0, metal=("castIron", "5f6b66"), base=("concrete", "a19c8f")):
    """Tapered steel flagpole on a stepped plinth with a ball finial and halyard cleat (Laptop)."""
    x, y, z = at
    g.box((x - 0.5, y - 0.5, z - 0.05), (x + 0.5, y + 0.5, z + 0.25), base, bevel=0.02, segments=1)
    g.box((x - 0.32, y - 0.32, z + 0.25), (x + 0.32, y + 0.32, z + 0.45), base, bevel=0.02, segments=1)
    g.lathe([(0.0, 0.0), (0.07, 0.0), (0.035, height), (0.0, height)], (x, y, z + 0.45), metal, segments=6)
    g.lathe([(0.0, 0.0), (0.06, 0.04), (0.07, 0.1), (0.04, 0.16), (0.0, 0.17)], (x, y, z + 0.45 + height), metal, segments=6)
    gl.box((x + 0.05, y - 0.012, z + 1.4), (x + 0.07, y + 0.012, z + 1.6), metal)
    _tube(gl, (x + 0.05, y, z + 1.5), (x + 0.05, y, z + 0.45 + height - 0.1), 0.004, metal, segments=3)


def _spur_wheel(g, gl, c, r, width, teeth, material, spokes=0):
    """Cast spur wheel on a shaft along +Y at `c`: rim and hub (Mobile), arms when `spokes`, cut teeth (Laptop).
    Faces the -Y side, so it reads face-on from there."""
    M = tr(*c) @ rx(math.pi / 2)                              # lathe axis -> -Y
    h = width / 2
    if spokes:
        g.lathe([(r - 0.05, -h), (r, -h), (r, h), (r - 0.05, h)], (0, 0, 0), material, segments=max(16, teeth), M=M)
        g.lathe([(0.0, -h - 0.02), (0.06, -h - 0.02), (0.06, h + 0.02), (0.0, h + 0.02)], (0, 0, 0), material, segments=8, M=M)
        for k in range(spokes):
            a = 2 * math.pi * k / spokes + 0.3
            _tube(g, (c[0] + 0.05 * math.cos(a), c[1], c[2] + 0.05 * math.sin(a)),
                  (c[0] + (r - 0.04) * math.cos(a), c[1], c[2] + (r - 0.04) * math.sin(a)), 0.018, material, segments=4)
    else:
        g.lathe([(0.0, -h), (r, -h), (r, h), (0.0, h)], (0, 0, 0), material, segments=max(10, teeth), M=M)
    for k in range(teeth):
        a = 2 * math.pi * (k + 0.5) / teeth
        Mt = tr(c[0] + r * math.cos(a), c[1], c[2] + r * math.sin(a)) @ ry(-a)
        gl.box((-0.004, -h, -0.012), (0.026, h, 0.012), material, Mt)


def drain_sluice_gate(name, x, y_e, y_w, z, z_bed, iron, rust, brass, lift=0.0):
    """Drain sluice gate across a floor channel running along X (about 1895, salt-rusted): a riveted iron gate in
    channel guides against both trough walls, a cast headstock across the top, a toothed rack from the gate up
    through the headstock, a pinion on a cross shaft, a spoked spur wheel and a crank pinion whose outer bearings
    sit on a cast pedestal on the -Y bank, and the hand crank there (the operator's side). `lift` raises the gate."""
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    yc = (y_e + y_w) / 2
    z_head0, z_head1 = z + 0.95, z + 1.08
    zs = z + 1.2                                             # shaft line
    # guides (channel iron) bolted inside both trough walls, bed to headstock
    for y0, y1 in ((y_e, y_e + 0.1), (y_w - 0.1, y_w)):
        g.box((x - 0.1, y0, z_bed - 0.02), (x - 0.03, y1, z_head0), rust)
        g.box((x + 0.03, y0, z_bed - 0.02), (x + 0.1, y1, z_head0), rust)
        g.box((x - 0.1, y0 if y0 < yc else y1 - 0.025, z_bed - 0.02), (x + 0.1, y0 + 0.025 if y0 < yc else y1, z_head0), rust)
        ya, yb = (y0 - 0.1, y0 - 0.012) if y0 < yc else (y1 + 0.012, y1 + 0.1)
        gl.box((x - 0.2, ya, z - 0.01), (x + 0.2, yb, z + 0.02), iron)           # foot flange on the floor edge (Laptop)
    # gate leaf: plate with horizontal stiffeners and rivet rows, in the guide slots
    zg0 = z_bed + lift
    zg1 = z + 0.3 + lift                                     # shut: the leaf stands 0.3 m proud of the floor
    g.box((x - 0.016, y_e + 0.05, zg0), (x + 0.016, y_w - 0.05, zg1), rust)
    for k in range(3):
        zz = zg0 + 0.12 + k * (zg1 - zg0 - 0.24) / 2
        for sx in (-1, 1):
            g.box((x + sx * 0.016 - (0.0 if sx > 0 else 0.03), y_e + 0.11, zz - 0.035), (x + sx * 0.016 + (0.03 if sx > 0 else 0.0), y_w - 0.11, zz + 0.035),
                  rust)
            for j in range(6):
                yy = y_e + 0.16 + j * (y_w - y_e - 0.32) / 5
                gl.lathe([(0.0, 0.0), (0.014, 0.0), (0.0, 0.016)], (0, 0, 0), iron, segments=5,
                         M=tr(x + sx * 0.046, yy, zz) @ ry(sx * math.pi / 2))
    # headstock across the heads of both guides, 0.14 m over each bank
    g.box((x - 0.11, y_e - 0.14, z_head0), (x + 0.2, y_w + 0.12, z_head1), iron, bevel=0.015, segments=1)
    # bank pedestal: a fluted cast column on a floor plate under a bearing bracket that carries the outer ends of
    # the pinion shaft and the crank shaft
    xp = x + 0.1                                             # rack pinion and spur wheel shaft
    xs = xp - 0.35                                           # crank shaft
    yb0 = y_e - 0.42                                         # bracket centre line
    pcx = (xs + xp) / 2
    g.box((pcx - 0.2, yb0 - 0.16, z - 0.02), (pcx + 0.2, yb0 + 0.16, z + 0.05), iron, bevel=0.012)
    g.lathe([(0.0, 0.0), (0.12, 0.0), (0.12, 0.04), (0.075, 0.12), (0.058, zs - 0.2 - z), (0.08, zs - 0.15 - z), (0.0, zs - 0.12 - z)],
            (pcx, yb0, z + 0.05), iron, segments=10)
    g.box((xs - 0.08, yb0 - 0.05, zs - 0.09), (xp + 0.08, yb0 + 0.05, zs + 0.07), iron, bevel=0.015, segments=1)
    gl.box((xs + 0.06, yb0 - 0.062, zs - 0.075), (xp - 0.06, yb0 - 0.049, zs - 0.01), brass)      # maker's plate (12 mm proud)
    # rack: flat bar from the gate's top edge through the headstock, teeth facing +X (Laptop)
    rx0, rx1 = x - 0.015, x + 0.015
    g.box((rx0, yc - 0.04, zg1 - 0.05), (rx1, yc + 0.04, z + 1.78 + lift), rust)
    for k in range(int((z + 1.74 + lift - zg1) / 0.06)):
        zz = zg1 + 0.03 + k * 0.06
        gl.box((rx1 - 0.002, yc - 0.035, zz), (rx1 + 0.022, yc + 0.035, zz + 0.03), rust)
    g.box((rx0 - 0.02, yc - 0.06, z + 1.78 + lift), (rx1 + 0.02, yc + 0.06, z + 1.82 + lift), rust)   # stop cap
    # cross shaft (axis +Y) on two bearing blocks, rack pinion over the channel, spur wheel and crank pinion on the bank
    for yb in (yc + 0.2, y_e - 0.05):
        g.box((xp - 0.07, yb - 0.05, z_head1), (xp + 0.07, yb + 0.05, zs + 0.06), iron, bevel=0.01)
        gl.lathe([(0.0, 0.0), (0.018, 0.0), (0.018, 0.035), (0.0, 0.04)], (xp + 0.04, yb, zs + 0.06), brass, segments=6)  # oil cup
    _tube(g, (xp, yc + 0.28, zs), (xp, yb0 - 0.07, zs), 0.025, iron, segments=6)
    _spur_wheel(g, gl, (xp, yc, zs), 0.075, 0.05, 10, iron)             # narrower than the rack (no flush side faces)
    yw = y_e - 0.26
    _spur_wheel(g, gl, (xp, yw, zs), 0.27, 0.06, 36, iron, spokes=6)
    _tube(g, (xs, yw + 0.06, zs), (xs, yb0 - 0.18, zs), 0.025, iron, segments=6)
    _spur_wheel(g, gl, (xs, yw, zs), 0.065, 0.06, 9, iron)
    # hand crank: arm and turned handle toward the operator, with a pawl on a ratchet (Laptop)
    yk = yb0 - 0.14
    ak = math.radians(-35)
    hx, hz = xs + 0.3 * math.cos(ak), zs + 0.3 * math.sin(ak)
    g.box((-0.03, -0.02, -0.02), (0.32, 0.02, 0.02), iron, tr(xs, yk, zs) @ ry(-ak))
    g.lathe([(0.0, 0.0), (0.04, 0.0), (0.04, 0.05), (0.0, 0.05)], (0, 0, 0), iron, segments=8, M=tr(xs, yk + 0.025, zs) @ rx(math.pi / 2))
    g.lathe([(0.0, 0.0), (0.02, 0.0), (0.026, 0.05), (0.024, 0.13), (0.03, 0.15), (0.0, 0.16)], (0, 0, 0), iron, segments=6,
            M=tr(hx, yk - 0.015, hz) @ rx(math.pi / 2))
    gl.box((xs - 0.2, yb0 - 0.035, zs + 0.03), (xs - 0.06, yb0 + 0.035, zs + 0.055), iron)                # ratchet pawl
    T.cols.append(((xs - 0.14, y_e - 0.75, z), (xp + 0.32, y_e - 0.15, zs + 0.33)))         # bank pedestal, gearing, crank
    T.cols.append(((x - 0.12, y_e - 0.14, z), (x + 0.22, y_w + 0.13, z + 1.86 + lift)))     # guides, headstock, rack
    return T.finish(collide=True)
