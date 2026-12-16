"""sotgg_outdoor: shared outdoor builders for every landmark level (Phase 4c).

One place for the things each level used to hand-roll (and that read as placeholders): rock and
boulders, trees and shrubs, lit windows and shopfronts. Same rules as sotgg_kit / sotgg_props:
deterministic (hash noise, no `random`), bmesh only, world-space geometry, Blender Z-up metres.

    import sotgg_outdoor as O

Materials used here (engine side: src/scenes/shared/texture-gen.ts, src/levels/materials.ts)
- ("rock", tint)          bedded stone; use it for cliffs and boulders (no more tinted stucco)
- ("bark", tint)          furrowed bark for every trunk and limb
- ("foliage", tint)       solid leaf: hedge cores and the dark cores of shrubs
- ("foliageCard", tint)   alpha-cutout leaf sprays: tree crowns on every tier, hedge fringe, skirts, tufts
- ("window:shop" | "window:room" | "window:frost", tint)   lit panes with a fake interior
- ("plaster", "2b2723")   INTERIOR: room-box walls and silhouette props behind windows (one per chunk)
- ("lamp", tint)          lamp glass that is dim by day (K.street_lamp uses it)

Trees and foliage (docs/11-geometry-and-look-spec.md, A3)
    tree(name, at, kind="cypress", height=9.0, spread=None, lean_deg=None, bark=None, leaf=None, card=None,
         seed=None, collide=True, cards=True, density=1.0) -> [objects]
         kind = "cypress" | "eucalyptus" | "plane" | "pine" ("broadleaf" = "plane")
    tree_far(name, at, kind="cypress", height=9.0, spread=None, lean_deg=None, card=None, bark=None, seed=None)
    shrub(name, at, radius=0.8, height=1.0, leaf=None, card=None, seed=None, tier_level=None, cards=True)
    hedge(name, lo, hi, leaf=None, card=None, seed=None, collide=True, station=0.7)       same call as K.hedge
    grass_tufts(name, paths, count=120, reach=8.0, z=0.0, z_of=None, seed=None, avoid=(), clear=0.9,
                height=(0.22, 0.42), material=None, inside=None)
    lawn(name, x0, y0, x1, y1, z=0.0, z_of=None, cell=2.0, paths=(), path_width=1.2, material=("grass", None),
         tier_level="laptop", lift=0.012)
    leaf_card(g, at, normal, width, height, material, roll=0.0)                 kept for level scripts
    leaf_shell(g, center, radii, count, material, r, card=(1.5, 2.3), outward=0.65, top_bias=0.25)   kept
    bend_normals(obj) -> faces bent        FOLIAGE_ATLAS, GROUND_CARD_BEND: switches, see their comments
A tree is trunk, limbs and leaf cards; there is no crown lump. See tree() for what each tier gets.

Facades with real depth (docs/11-geometry-and-look-spec.md, A4)
    facade(name, x0, x1, y, z, storeys=2, style="brick", M=None, facing="s", ground="shop", ground_h=3.4,
           storey_h=3.2, bays=None, window=(1.1, 1.75), sill_h=0.8, body=None, trim=None, base=None, glow="ffd9a0",
           lit=None, cornice=0.35, parapet=0.7, pilaster=(0.32, 0.12), pilaster_every=None, awning=None, door_at=0.5,
           sign=None, door=("varnishedWood", "4a3626"), shop_style="window:shop", shop_bays=None, far=False, collide=True) -> [objects]
    shopfront(name, x0, x1, y, z, facing="s", height=3.4, depth=0.35, body, trim, base, glow="ffd9a0", door, sign=None,
              awning=None, bays=None, door_at=0.5, style="window:shop", collide=True, M=None, inset=0.0, far=False,
              closed=True)        old calls keep working (shallow); target look: depth=0.0, inset=O.FACADE_BACK
    window_module(T, a0, a1, h0, h1, y, z=0.0, facing="s", M=None, body, trim, glow="ffd9a0", style="window:room",
                  reveal=0.18, room=0.5, lites=(2, 2), key=None, lit=None, far=False, interior=INTERIOR, glass="glass",
                  curtains=True)
    room_box(T, a0, a1, h0, h1, y, z=0.0, facing="s", M=None, front=0.18, depth=0.9, style="window:shop",
             glow="ffd9a0", bays=1, props=3, key=None, lit=None, interior=INTERIOR)
    lit_pane(g, lo, hi, material=("window:room", "ffd9a0"), bays=None, M=None, bay_width=2.4, lit=None, key=None)
    facade_style(style) -> {"body", "trim", "base"}      siding_kind() -> "siding" | "paintedTimber"
A facade() reaches FACADE_BACK (1.15 m) behind its wall plane: openings are real holes with reveals,
and the lit `window:*` material sits on the back wall of a shallow room box. The building body
behind must start on that line, with no face on the wall plane. shopfront() keeps its old call:
by default it stands 0.35 m in front of the wall plane with a shallow display, so a level that
has not been reworked still builds and reads; see its docstring for the full-depth call.

Rock and cliff (docs/11-geometry-and-look-spec.md, A2)
    p_rock(size, seed, subdiv=2, rough=0.26, flat=0.35, ledges=0.0, over=None, top=None) -> bmesh
    rock(g, center, size, material=ROCK, seed=1, yaw=0.0, subdiv=2, rough=0.26, flat=0.35, tilt=(0, 0), ledges=0.0,
         soft=False, over=None)
    boulder(name, at, size=(1.2, 0.9, 0.7), material=ROCK, seed=None, collide=True, tier_level=None, hero=None)
    rock_scatter(g, area, count, material=ROCK, seed=1, size=(0.5, 1.6), z=0.0, z_of=None, gl=None)
    crag_piece(size, seed, subdiv=1, ledges=0.13, top=0.62, over=None) -> bmesh
    crag_block(g, gl, center, size, material, seed, yaw=0.0, ledges=0.13, shell_subdiv=3)
    crag_wall(g, pts, z0, z1, material, seed, size=(4.6, 3.0, 3.2), outward=None, avoid=(), near_z=5.0, recede=0.0,
              tiers=None, step=0.82, gl=None, alt=None, shell=None, shell_subdiv=3, hero=None)
    vertical_sheet(g, p0, p1, z0, z1, material, seed, depth=0.8, cell=1.2, rough_z=True, outward=None)
    hex_column(g, x, y, z0, z1, r, material, seed, tilt=0.14, chamfer=0.06, hang=False)
    rubble(g, pts, z=0.0, z_of=None, material=ROCK, seed=1, every=1.3, size=(0.25, 0.9), spread=1.1, gl=None)
    rock_skirt(gl, pts, z=0.0, z_of=None, kind="grass", seed=1, spacing=0.4, height=(0.28, 0.5), spread=0.3,
               material=None)
    hero_near(p, dist=10.0) -> bool           True when p is within `dist` of a NAV_ support built so far
    outcrop(center, radius, dip_deg=14.0, dip_dir_deg=None, seed=None, bed=0.55)
    desire_line(pts, width=1.2)
    paint(objs=None, water_z=None, seed=1) -> number of meshes painted

Vertex colour. `paint()` writes a corner colour attribute (`COLOR_ATTR`, linear RGB, multiplied into
albedo by the engine once the exporter writes COLOR_0) on every `rock` and `grass` face of the scene:
strata bands following a tilted plane per outcrop (two greys and an ochre), darker cavities, a wet
dark band up to 1.5 m above `water_z`, moss and lichen on up-facing rock; two greens on a 6 m noise
and worn dirt along `desire_line()` paths on grass. Call it once, after everything is built and
before `K.export_level()`. Faces of other materials are left alone (white). The attribute survives
the export merge of today's kit and is simply not exported until the exporter asks for it.
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

import sotgg_kit as K

ROCK = ("rock", "77726a")
BARK = ("bark", "5a4a3c")
BARK_PALE = ("bark", "b3a892")
LEAF_DARK = ("foliage", "36492f")
LEAF_GREY = ("foliage", "5f6e55")
LEAF_GREEN = ("foliage", "4a5f37")
CARD_DARK = ("foliageCard", "3c5131")
CARD_GREY = ("foliageCard", "66755a")
CARD_GREEN = ("foliageCard", "506839")


# ----------------------------------------------------------------------------- matrices and noise


def tr(x, y, z):
    return Matrix.Translation(Vector((x, y, z)))


def rx(a):
    return Matrix.Rotation(a, 4, "X")


def ry(a):
    return Matrix.Rotation(a, 4, "Y")


def rz(a):
    return Matrix.Rotation(a, 4, "Z")


def seed_of(s):
    """Stable 32-bit seed from a name (FNV-1a)."""
    h = 2166136261
    for ch in str(s).encode():
        h = ((h ^ ch) * 16777619) & 0xFFFFFFFF
    return h


def rnd_seq(seed):
    """Deterministic stream of floats in [0, 1)."""
    state = [seed & 0xFFFFFFFF or 1]

    def nxt():
        state[0] = (1664525 * state[0] + 1013904223) & 0xFFFFFFFF
        return state[0] / 4294967296.0

    return nxt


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


# ----------------------------------------------------------------------------- rock


def p_rock(size, seed, subdiv=2, rough=0.26, flat=0.35, ledges=0.0, over=None, top=None):
    """Rock piece: a noise-displaced icosphere scaled to `size` (x, y, z half-extents) with its base
    flattened at -flat * size.z so it sits on (or sinks into) the ground. Two noise octaves give a
    broad shape plus chipped faces; `ledges` (0..0.15) steps the radius in horizontal beds so a stack
    of pieces reads as layered cliff. `top` (0..1) trims the crown flat at top * size.z.
    Blender 5.2 icosphere counts: subdiv 1 = 20 triangles (a faceted gem: small or distant pieces,
    Mobile), 2 = 80, 3 = 320 (near hero rocks only).
    over   a coarser subdiv (1 or 2): this piece is a Laptop shell for the same rock at that subdiv,
           so every vertex is pushed out until it clears the coarse piece by 2.5 %. The coarse piece
           then never pokes through its shell, whatever the noise does."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=1.0)
    sx, sy, sz = size
    for v in bm.verts:
        n = v.co.normalized()
        d = 1.0 + rough * (fbm(n.x * 1.6 + 3.1, n.y * 1.6, n.z * 1.6, seed) - 0.5) * 2.0
        d += rough * 0.38 * (vnoise(n.x * 4.3, n.y * 4.3, n.z * 4.3 + 9.0, seed + 5) - 0.5) * 2.0
        p = n * d
        if ledges > 0.0:
            band = math.floor((p.z + 1.2) * 2.4)
            k = 1.0 + ledges * (((band * 7 + seed) % 3) - 1)
            p.x *= k
            p.y *= k
        z = max(p.z, -flat)
        if top is not None:
            z = min(z, top)
        v.co = Vector((p.x * sx, p.y * sy, z * sz))
    if over is not None and over < subdiv:
        inner = p_rock(size, seed, over, rough, flat, ledges, top=top)
        tree = BVHTree.FromBMesh(inner)
        for v in bm.verts:
            ln = v.co.length
            if ln < 1e-6:
                continue
            hit = tree.ray_cast(Vector((0.0, 0.0, 0.0)), v.co / ln)
            if hit[0] is not None and ln < hit[3] * 1.025:
                v.co = v.co * (hit[3] * 1.025 / ln)
        inner.free()
    return bm


def rock(g, center, size, material=ROCK, seed=1, yaw=0.0, subdiv=2, rough=0.26, flat=0.35, tilt=(0.0, 0.0), ledges=0.0,
         soft=False, over=None):
    """Add one rock to Geo `g` (see p_rock). `center` is the middle of the rock, not its base.
    `soft` shades it smooth whatever its edge angles (subdiv 3 hero shells: weathered, not chipped).
    `over` = the subdiv of the same rock already built for Mobile, which this one must enclose."""
    M = tr(*center) @ rz(yaw) @ rx(tilt[0]) @ ry(tilt[1])
    g.add(p_rock(size, seed, subdiv, rough, flat, ledges, over=over), material, M, soft=soft)


def boulder(name, at, size=(1.2, 0.9, 0.7), material=ROCK, seed=None, collide=True, tier_level=None, hero=None):
    """Free-standing boulder resting on the ground at `at` (its base sinks 12 %). `size` = full
    width, depth, height. Emits COL_<name> when collide.
    hero   True, or "auto" with a NAV_ support within 10 m (see hero_near): Laptop and Ultra get a
           smooth-shaded subdiv 3 shell (320 triangles) that encloses the base piece. None (default): no shell."""
    x, y, z = at
    sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 1.35
    sd = seed_of(name) if seed is None else seed
    g = K.Geo()
    yaw = (sd % 628) / 100.0
    base = 2 if max(size) > 0.9 else 1
    rock(g, (x, y, z + sz * 0.23), (sx, sy, sz), material, sd, yaw=yaw, subdiv=base)
    obj = g.build(name, tier=tier_level)
    if tier_level is None and (hero is True or (hero == "auto" and hero_near(at))):
        gh = K.Geo()
        rock(gh, (x, y, z + sz * 0.23), (sx, sy, sz), material, sd, yaw=yaw, subdiv=3, soft=True, over=base)
        gh.build(f"{name}_laptop", tier="laptop")
    if collide:
        K.col_box(name, x - sx * 0.8, y - sy * 0.8, z, x + sx * 0.8, y + sy * 0.8, z + size[2] * 0.85)
    return obj


def rock_scatter(g, area, count, material=ROCK, seed=1, size=(0.5, 1.6), z=0.0, z_of=None, gl=None):
    """Scatter `count` small rocks over area (x0, y0, x1, y1) on the ground (z, or z_of(x, y)).
    The larger half goes to `g`; with `gl` (a laptop Geo) the smaller half is Laptop-only."""
    r = rnd_seq(seed)
    x0, y0, x1, y1 = area
    for k in range(count):
        x, y = x0 + (x1 - x0) * r(), y0 + (y1 - y0) * r()
        s = size[0] + (size[1] - size[0]) * r() ** 2
        zz = z_of(x, y) if z_of else z
        target = g if (gl is None or k % 2 == 0) else gl
        rock(target, (x, y, zz + s * 0.12), (s * (0.5 + 0.2 * r()), s * (0.4 + 0.2 * r()), s * (0.28 + 0.16 * r())), material,
             seed + 13 * k, yaw=r() * 6.28, subdiv=1 if s < 1.0 else 2)


# ----------------------------------------------------------------------------- cliffs (A2)


def hero_near(p, dist=10.0):
    """True when point `p` (x, y[, z]) lies within `dist` metres (horizontally) of a walkable support
    (a NAV_ marker) that exists at call time. Build the supports before the rock that asks."""
    x, y = p[0], p[1]
    for o in bpy.data.objects:
        if not o.name.startswith("NAV_") or o.type != "MESH":
            continue
        xs = [(o.matrix_world @ Vector(c)).x for c in o.bound_box]
        ys = [(o.matrix_world @ Vector(c)).y for c in o.bound_box]
        dx = max(min(xs) - x, 0.0, x - max(xs))
        dy = max(min(ys) - y, 0.0, y - max(ys))
        if dx * dx + dy * dy <= dist * dist:
            return True
    return False


def crag_piece(size, seed, subdiv=1, ledges=0.13, top=0.62, over=None):
    """Bedded cliff block: p_rock stepped into horizontal beds, its top trimmed flat like its base so
    stacked blocks read as the beds of one cliff rather than a pile of pebbles. Subdiv 1 is kept a
    little smoother (less roughness) so its 20 triangles read as a block rather than a crystal.
    `over`: see p_rock (the shell of a block encloses the block)."""
    if over is None:
        return p_rock(size, seed, subdiv, rough=0.22 if subdiv < 2 else 0.3, flat=0.5, ledges=ledges, top=top)
    bm = p_rock(size, seed, subdiv, rough=0.3, flat=0.5, ledges=ledges, top=top)
    inner = p_rock(size, seed, over, rough=0.22 if over < 2 else 0.3, flat=0.5, ledges=ledges, top=top)
    tree = BVHTree.FromBMesh(inner)
    for v in bm.verts:
        ln = v.co.length
        if ln < 1e-6:
            continue
        hit = tree.ray_cast(Vector((0.0, 0.0, 0.0)), v.co / ln)
        if hit[0] is not None and ln < hit[3] * 1.025:
            v.co = v.co * (hit[3] * 1.025 / ln)
    inner.free()
    return bm


def crag_block(g, gl, center, size, material, seed, yaw=0.0, ledges=0.13, shell_subdiv=3):
    """One cliff block: an icosphere of subdiv 1 (20 triangles) for every tier, plus (with `gl`, a
    Laptop Geo) a shell of `shell_subdiv` (3 = 320 triangles, 2 = 80) that encloses it, so Laptop
    sees smooth bedded rock while the Mobile piece stays hidden inside."""
    M = tr(*center) @ rz(yaw)
    g.add(crag_piece(size, seed, 1, ledges), material, M)
    if gl is not None:
        gl.add(crag_piece(size, seed, shell_subdiv, ledges, over=1), material, M)


def _walk(pts):
    """Polyline of (x, y) as [(a, b, length)] plus its total length."""
    segs = []
    for i in range(len(pts) - 1):
        a, b = Vector((pts[i][0], pts[i][1], 0.0)), Vector((pts[i + 1][0], pts[i + 1][1], 0.0))
        if (b - a).length > 1e-6:
            segs.append((a, b, (b - a).length))
    return segs, sum(s[2] for s in segs)


def _at(segs, dist):
    """Point and unit direction at arc length `dist` along `segs`."""
    acc = 0.0
    for a, b, ls in segs:
        if acc + ls >= dist:
            u = (b - a).normalized()
            return a + u * (dist - acc), u
        acc += ls
    a, b, _ = segs[-1]
    return b.copy(), (b - a).normalized()


def crag_wall(g, pts, z0, z1, material, seed, size=(4.6, 3.0, 3.2), outward=None, avoid=(), near_z=5.0, recede=0.0,
              tiers=None, step=0.82, gl=None, alt=None, shell=None, shell_subdiv=3, hero=None):
    """Cliff face of stacked crag blocks along a polyline of (x, y), from z0 up to z1. `outward` =
    unit (x, y) the face looks towards (default: right of the polyline); each tier steps back by
    `recede` m. Blocks whose box hits an `avoid` box ((x0, y0, z0), (x1, y1, z1)) are skipped.
    shell   a Laptop Geo that receives the smooth shells.
    hero    None: shells are subdiv `shell_subdiv` below `near_z` and subdiv 2 above (the Lands End
            rule). "auto": subdiv 3 for blocks within 10 m of a NAV_ support, subdiv 2 elsewhere
            (spec A2 item 4). A callable (x, y, z) -> bool decides per block.
    gl      a Laptop Geo that gets an extra row of small rocks at the foot.
    The wall registers itself as an outcrop (see `outcrop`) so `paint()` gives it one bedding plane."""
    r = rnd_seq(seed)
    segs, total = _walk(pts)
    sx, sy, sz = size
    n_t = tiers or max(1, int(math.ceil((z1 - z0) / (sz * 1.35))))
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    outcrop(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (z0 + z1) / 2),
            0.5 * math.hypot(max(xs) - min(xs), max(ys) - min(ys)) + sx, seed=seed)
    for t in range(n_t):
        zc = z0 + (z1 - z0) * (t + 0.5) / n_t
        scale = 1.0 + 0.25 * t / max(1, n_t - 1)
        dist = r() * sx * 0.5
        while dist < total:
            p, u = _at(segs, dist)
            out = Vector((outward[0], outward[1], 0)) if outward is not None else Vector((u.y, -u.x, 0))
            s = (sx * scale * (0.75 + 0.5 * r()), sy * scale * (0.75 + 0.4 * r()), sz * (0.75 + 0.45 * r()))
            c = p - out * (recede * t + sy * 0.35 * r()) + Vector((0, 0, zc + (r() - 0.5) * sz * 0.5))
            yaw = math.atan2(u.y, u.x) + (r() - 0.5) * 0.5
            ex = abs(math.cos(yaw)) * s[0] * 1.3 + abs(math.sin(yaw)) * s[1] * 1.3
            ey = abs(math.sin(yaw)) * s[0] * 1.3 + abs(math.cos(yaw)) * s[1] * 1.3
            lo = (c.x - ex, c.y - ey, c.z - s[2])
            hi = (c.x + ex, c.y + ey, c.z + s[2])
            if not any(lo[0] < A[1][0] and hi[0] > A[0][0] and lo[1] < A[1][1] and hi[1] > A[0][1] and lo[2] < A[1][2]
                       and hi[2] > A[0][2] for A in avoid):
                mat = material if (t + int(dist / (sx * 2.2))) % 3 else (alt or material)
                if hero is None:
                    sub = shell_subdiv if c.z < near_z else 2
                elif hero == "auto":
                    sub = 3 if hero_near(c) else 2
                else:
                    sub = 3 if hero(c.x, c.y, c.z) else 2
                crag_block(g, shell, (c.x, c.y, c.z), s, mat, seed * 131 + t * 977 + int(dist * 10), yaw=yaw, shell_subdiv=sub)
            dist += sx * scale * step * (0.8 + 0.4 * r())
    if gl is not None:
        dist = 0.0
        while dist < total:
            p, u = _at(segs, dist)
            out = Vector((outward[0], outward[1], 0)) if outward is not None else Vector((u.y, -u.x, 0))
            s = 0.5 + 0.7 * r()
            c = p + out * (sy * 0.9 + 0.6 * r()) + Vector((0, 0, z0 - 0.2))
            if not any(c.x + s > A[0][0] and c.x - s < A[1][0] and c.y + s > A[0][1] and c.y - s < A[1][1] and c.z + s > A[0][2]
                       and c.z - s < A[1][2] for A in avoid):
                rock(gl, (c.x, c.y, c.z), (s * 1.2, s, s * 0.7), material, seed + int(dist * 10) + 7, subdiv=1)
            dist += 1.6 + 1.6 * r()


def vertical_sheet(g, p0, p1, z0, z1, material, seed, depth=0.8, cell=1.2, rough_z=True, outward=None):
    """Craggy near-vertical rock face from p0 to p1 (x, y), z0..z1. The face's front is the RIGHT
    of p0->p1 (or `outward`); noise pushes it in and out by up to `depth`, more at mid height.
    Two triangles per `cell` x `cell` metres."""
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
    if bm.faces[0].normal.dot(out) < 0:      # make the faces point outward
        for f in bm.faces:
            f.normal_flip()
    g.add(bm, material, recalc=False)


def hex_column(g, x, y, z0, z1, r, material, seed, tilt=0.14, chamfer=0.06, hang=False):
    """Basalt column (columnar jointing): an irregular 6-sided prism (each side's radius and angle
    jittered, as real joints are never regular), its free end a slanted, chamfered break.
    `hang=True` makes a pendant: the base is buried in the ceiling at z1 and the broken end points
    down to z0. 28 triangles, flat-faced."""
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


def rubble(g, pts, z=0.0, z_of=None, material=ROCK, seed=1, every=1.3, size=(0.25, 0.9), spread=1.1, gl=None):
    """Fallen stones along a cliff foot: one rock about every `every` metres of the polyline `pts`
    (x, y), thrown up to `spread` m to the RIGHT of it (the side a crag_wall faces), sunk 15 % into
    the ground (z, or z_of(x, y)). Sizes are skewed small. Every third stone goes to `g` (all
    tiers), the rest to `gl` (Laptop) when given. 20 triangles a stone, 80 above 0.7 m."""
    r = rnd_seq(seed)
    segs, total = _walk(pts)
    dist, k = every * r(), 0
    while dist < total:
        p, u = _at(segs, dist)
        out = Vector((u.y, -u.x, 0.0))
        s = size[0] + (size[1] - size[0]) * r() ** 2.2
        q = p + out * (spread * r() ** 1.5 + s * 0.3) + u * (r() - 0.5) * every
        zz = z_of(q.x, q.y) if z_of else z
        target = g if (gl is None or k % 3 == 0) else gl
        rock(target, (q.x, q.y, zz + s * 0.2), (s * (0.5 + 0.25 * r()), s * (0.4 + 0.2 * r()), s * (0.3 + 0.2 * r())),
             material, seed + 17 * k, yaw=r() * 6.28, subdiv=1 if s < 0.7 else 2, tilt=((r() - 0.5) * 0.5, (r() - 0.5) * 0.5))
        dist += every * (0.6 + 0.8 * r())
        k += 1


SKIRT_GRASS = ("foliageCard", "5c6c34")
SKIRT_ICEPLANT = ("foliageCard", "56704a")


def rock_skirt(gl, pts, z=0.0, z_of=None, kind="grass", seed=1, spacing=0.4, height=(0.28, 0.5), spread=0.3, material=None):
    """Contact cards where rock meets turf: upright leaf-spray quads along the polyline `pts`
    (x, y), one about every `spacing` metres, turned at random and thrown `spread` m either side, so
    the line where a boulder or cliff enters the lawn is hidden by growth. `kind` = "grass" (taller,
    yellow-green) or "iceplant" (low, wide, grey-green). Normals point up so the cards take the
    lawn's light. Pass a Laptop Geo: a clump is two crossed cards (4 triangles), about 400
    triangles for 40 m of contact at the default spacing."""
    if kind not in ("grass", "iceplant"):
        raise ValueError(f"sotgg_outdoor: unknown skirt kind {kind!r}")
    mat = material or (SKIRT_GRASS if kind == "grass" else SKIRT_ICEPLANT)
    r = rnd_seq(seed)
    segs, total = _walk(pts)
    dist = spacing * r()
    while dist < total:
        p, u = _at(segs, dist)
        side = Vector((u.y, -u.x, 0.0)) * (r() - 0.5) * 2.0 * spread
        h = height[0] + (height[1] - height[0]) * r()
        w = h * (1.1 + 0.6 * r()) if kind == "grass" else h * (2.2 + 0.8 * r())
        if kind == "iceplant":
            h *= 0.75
        q = p + side
        zz = z_of(q.x, q.y) if z_of else z
        a = math.atan2(u.y, u.x) + (r() - 0.5) * 2.2
        for k in range(2):                                  # two crossed cards: a clump from every side
            ak = a + k * (math.pi / 2 + 0.4 * (r() - 0.5))
            _card(gl, (q.x, q.y, zz + h * 0.5 - 0.04), (math.sin(ak), -math.cos(ak), 0.0), w * (1.0 - 0.25 * k), h, mat,
                  bend=(0.0, 0.0, 1.0), uv=_card_uv_for(ATLAS_ROW["grass"], int(r() * 97), r() < 0.5))
        dist += spacing * (0.6 + 0.8 * r())


# ----------------------------------------------------------------------------- vertex colour (A2, A3)

COLOR_ATTR = getattr(K, "COLOR_ATTR", "Col")
NORMAL_PROP = "sotgg_bent_normals"
PAINT_PROP = "sotgg_painted"

ROCK_TONES = ((1.0, 0.985, 0.96), (0.72, 0.73, 0.76), (0.97, 0.87, 0.7))      # light grey, dark grey, ochre
ROCK_WET = (0.42, 0.45, 0.47)
ROCK_MOSS = (0.74, 0.84, 0.58)
ROCK_LICHEN = (1.0, 0.93, 0.66)
GRASS_TONES = ((1.0, 1.0, 1.0), (0.74, 0.86, 0.62))
GRASS_DIRT = (1.05, 0.78, 0.52)

_OUTCROPS = []      # (cx, cy, cz, radius, nx, ny, nz, seed, bed)
_DESIRE = []        # (segs, half width)


def outcrop(center, radius, dip_deg=14.0, dip_dir_deg=None, seed=None, bed=0.55):
    """Register a bedding plane for `paint()`: rock within `radius` (horizontal) of `center` gets
    strata that dip `dip_deg` below horizontal towards compass direction `dip_dir_deg` (Blender XY
    degrees; default: picked from the seed), in beds about `bed` metres thick (0.3 to 0.8 m once
    warped). `crag_wall` registers itself; call this for hand-built outcrops. Rock outside every
    outcrop uses a gentle level-wide plane."""
    sd = seed_of((round(center[0], 1), round(center[1], 1))) if seed is None else seed
    a = math.radians(dip_dir_deg if dip_dir_deg is not None else (sd % 360))
    d = math.radians(dip_deg)
    n = (math.cos(a) * math.sin(d), math.sin(a) * math.sin(d), math.cos(d))
    _OUTCROPS.append((center[0], center[1], center[2] if len(center) > 2 else 0.0, radius, n[0], n[1], n[2], sd & 0xFFFF, bed))


def desire_line(pts, width=1.2):
    """Register a worn path across lawn for `paint()`: grass within `width / 2` of the polyline
    `pts` (x, y) is tinted to bare dirt, fading out over another half width."""
    _DESIRE.append((_walk(pts)[0], width / 2.0))


def _mix(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)


def _step(e0, e1, x):
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def rock_color(p, n, cavity=0.0, edge=0.6, water_z=None, seed=1):
    """Linear RGB multiplier for a rock vertex at world `p` with normal `n`. `cavity` > 0 where the
    surface is concave, `edge` = mean edge length at the vertex (beds are never thinner than the
    mesh can show, so a 20-triangle block gets broad beds and a subdiv 3 shell gets 0.3 to 0.8 m)."""
    best, bw = None, 1.0
    for oc in _OUTCROPS:
        w = math.hypot(p.x - oc[0], p.y - oc[1]) / oc[3]
        if w < bw:
            best, bw = oc, w
    if best is None:
        nx, ny, nz, sd, bed = 0.12, 0.07, 0.99, seed, 0.55
    else:
        nx, ny, nz, sd, bed = best[4], best[5], best[6], best[7], best[8]
    cell = max(bed, 0.85 * edge)
    s = (p.x * nx + p.y * ny + p.z * nz) / cell
    s += 0.45 * math.sin(s * 1.7 + sd) + 0.35 * (vnoise(p.x * 0.11, p.y * 0.11, p.z * 0.11, sd + 3) - 0.5)
    band = math.floor(s)
    h = _hash(int(band), 7, 13, sd)
    tone = ROCK_TONES[0] if h < 0.46 else (ROCK_TONES[1] if h < 0.8 else ROCK_TONES[2])
    # soften the bed boundary a little and break the tone up within a bed
    nxt = _hash(int(band) + 1, 7, 13, sd)
    tone2 = ROCK_TONES[0] if nxt < 0.46 else (ROCK_TONES[1] if nxt < 0.8 else ROCK_TONES[2])
    c = _mix(tone, tone2, _step(0.78, 1.0, s - band))
    k = 0.9 + 0.2 * vnoise(p.x * 0.9, p.y * 0.9, p.z * 0.9, sd + 11)
    c = (c[0] * k, c[1] * k, c[2] * k)
    if cavity > 0.0:
        k = 1.0 - 0.42 * min(1.0, cavity * 2.6)
        c = (c[0] * k, c[1] * k, c[2] * k)
    if n.z > 0.45:
        m = _step(0.45, 0.9, n.z)
        patch = vnoise(p.x * 0.5, p.y * 0.5, p.z * 0.5, sd + 23)
        c = _mix(c, (c[0] * ROCK_MOSS[0], c[1] * ROCK_MOSS[1], c[2] * ROCK_MOSS[2]), m * _step(0.4, 0.75, patch) * 0.8)
        c = _mix(c, ROCK_LICHEN, m * _step(0.6, 0.85, vnoise(p.x * 0.6, p.y * 0.6, p.z * 0.6, sd + 29)) * 0.22)
    if water_z is not None:
        top = 1.5 * (0.55 + 0.45 * vnoise(p.x * 0.3, p.y * 0.3, 0.0, sd + 31))
        wet = 1.0 - _step(0.25 * top, top, p.z - water_z)
        c = _mix(c, (c[0] * ROCK_WET[0], c[1] * ROCK_WET[1], c[2] * ROCK_WET[2]), wet)
    return c


def grass_color(p, n, seed=1):
    """Linear RGB multiplier for a lawn vertex: two greens on a 6 m noise, a finer mottle, and bare
    dirt along registered desire lines."""
    t = _step(0.34, 0.66, fbm(p.x / 6.0, p.y / 6.0, 0.0, seed + 41, 2))
    c = _mix(GRASS_TONES[0], GRASS_TONES[1], t)
    k = 0.93 + 0.14 * vnoise(p.x * 0.8, p.y * 0.8, 0.0, seed + 43)
    c = (c[0] * k, c[1] * k, c[2] * k)
    for segs, half in _DESIRE:
        d = 1e9
        for a, b, ls in segs:
            u = (b - a) / ls
            q = Vector((p.x, p.y, 0.0)) - a
            along = min(ls, max(0.0, q.dot(u)))
            d = min(d, (q - u * along).length)
        if d < 2.0 * half:
            ragged = half * (0.75 + 0.5 * vnoise(p.x * 0.7, p.y * 0.7, 0.0, seed + 47))
            c = _mix(c, GRASS_DIRT, 1.0 - _step(ragged, 2.0 * ragged, d))
    return c


def _kind_of(material):
    parts = material.name.split(":") if material is not None else ()
    return parts[1] if len(parts) > 1 and parts[0] == "pbr" else None


def paint_object(obj, colour_of):
    """Write corner colours on `obj`. `colour_of(kind, co, normal, cavity, edge)` returns linear
    (r, g, b) or None to leave the corner white; `kind` is the pbr kind of the face's material."""
    me = obj.data
    kinds = [_kind_of(m) for m in me.materials]
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    mw = obj.matrix_world
    rot = mw.to_3x3()
    layer = bm.loops.layers.color.get(COLOR_ATTR) or bm.loops.layers.color.new(COLOR_ATTR)
    cache, hit = {}, False
    for f in bm.faces:
        kind = kinds[f.material_index] if f.material_index < len(kinds) else None
        for lp in f.loops:
            v = lp.vert
            key = (v.index, kind)
            if key not in cache:
                co, nrm = mw @ v.co, (rot @ v.normal).normalized()
                cav, edge = 0.0, 0.0
                if v.link_edges:
                    for e in v.link_edges:
                        d = e.other_vert(v).co - v.co
                        edge += d.length
                        if d.length > 1e-9:
                            cav += d.normalized().dot(v.normal)
                    cav /= len(v.link_edges)
                    edge /= len(v.link_edges)
                cache[key] = colour_of(kind, co, nrm, cav, edge)
            c = cache[key]
            if c is None:
                lp[layer] = (1.0, 1.0, 1.0, 1.0)
            else:
                hit = True
                lp[layer] = (min(1.0, max(0.0, c[0])), min(1.0, max(0.0, c[1])), min(1.0, max(0.0, c[2])), 1.0)
    if hit:
        obj[PAINT_PROP] = True
        bm.to_mesh(me)
        attr = me.color_attributes.get(COLOR_ATTR)
        if attr is not None:
            me.color_attributes.active_color = attr
            me.color_attributes.render_color_index = list(me.color_attributes).index(attr)
    bm.free()
    return hit


def paint(objs=None, water_z=None, seed=1):
    """Finishing pass for the whole scene (or the given objects): rock strata, cavities, wet band
    and moss; lawn tones and desire lines; and the bent normals of leaf cards that were added to a
    level's own Geo (rock_skirt, grass_tufts, leaf_shell). Call once, last thing before
    `K.export_level()`.
    water_z   level of standing or tidal water: rock is dark and wet up to 1.5 m above it.
    objs      paint just these (a tide-line group with its own water_z, say). The scene-wide call
              then leaves them alone: an object is only painted once unless it is named again.
    Returns the number of meshes that got colours."""
    explicit = objs is not None
    if objs is None:
        objs = [o for o in bpy.data.objects if o.type == "MESH" and not K._is_marker(o.name) and not o.name.startswith("PREVIEW_")]

    def colour_of(kind, co, nrm, cav, edge):
        if kind == "rock":
            return rock_color(co, nrm, cav, edge, water_z, seed)
        if kind == "grass":
            return grass_color(co, nrm, seed)
        return None

    done = 0
    for o in sorted(objs, key=lambda o: o.name):
        if (explicit or not o.get(PAINT_PROP)) and any(_kind_of(m) in ("rock", "grass") for m in o.data.materials):
            done += 1 if paint_object(o, colour_of) else 0
        if not o.get(NORMAL_PROP) and any(_kind_of(m) == "foliageCard" for m in o.data.materials):
            bend_normals(o)
    return done


def lawn(name, x0, y0, x1, y1, z=0.0, z_of=None, cell=2.0, paths=(), path_width=1.2, material=("grass", None),
         tier_level="laptop", lift=0.012):
    """Lawn that can take the two-tone vertex colour: a grid of `cell` metre quads over the
    rectangle, `lift` above the ground it covers (z, or z_of(x, y)). `paths` = polylines of (x, y)
    worn to dirt (each is registered with `desire_line`). The default is Laptop and Ultra only, laid
    over the flat Mobile ground the level already has, so the Mobile triangle count does not change;
    tier_level=None builds it for every tier. Colours are written by `paint()`. No collision, no
    NAV_ support. 2 triangles per cell: 40 x 30 m at 2 m = 600."""
    for pts in paths:
        desire_line(pts, path_width)
    nx, ny = max(1, int(round((x1 - x0) / cell))), max(1, int(round((y1 - y0) / cell)))
    bm = bmesh.new()
    vs = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            row.append(bm.verts.new((x, y, (z_of(x, y) if z_of else z) + lift)))
        vs.append(row)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
    g = K.Geo()
    g.add(bm, material, recalc=False)
    return g.build(name, tier=tier_level)


# ----------------------------------------------------------------------------- foliage


def _p_card(n=1, bow=0.0):
    """Unit quad in the local XZ plane (front face and normal towards +Y), centred on the origin.
    n = 2 makes it a 2 x 2 patch whose middle is pushed `bow` towards +Y (a cupped spray: 8
    triangles that catch the light unevenly, where a flat quad reads as a sheet of card)."""
    bm = bmesh.new()
    vs = [[bm.verts.new((-0.5 + i / n, bow * (1.0 - abs(2.0 * i / n - 1.0)) * (1.0 - abs(2.0 * j / n - 1.0)), -0.5 + j / n))
           for i in range(n + 1)] for j in range(n + 1)]
    for j in range(n):
        for i in range(n):
            bm.faces.new((vs[j][i + 1], vs[j][i], vs[j + 1][i], vs[j + 1][i + 1]))
    return bm


FOLIAGE_ATLAS = None    # (columns, rows) once the foliage atlas lands in texture-gen.ts; None = one spray, UV 0..1
ATLAS_ROW = {"cypress": 0, "eucalyptus": 1, "plane": 2, "broadleaf": 2, "pine": 0, "shrub": 2, "hedge": 2, "grass": 3}


CARD_CROP = 0.1         # leaf cards show the middle of the spray texture: denser leaf, less empty margin


def _card_uv_for(row=0, pick=0, flip=False, crop=None):
    """UV writer for a leaf card: the spray texture today (cropped by `crop` on every side); with
    FOLIAGE_ATLAS = (cols, rows) the cell (pick % cols, row) of the atlas (row 0 at the top of the
    image). `flip` mirrors U."""
    c = CARD_CROP if crop is None else crop
    if FOLIAGE_ATLAS is None:
        k = 1.0 - 2.0 * c
        if flip:
            return lambda co, _n: (c + k * (0.5 - co.x), c + k * (co.z + 0.5))
        return lambda co, _n: (c + k * (co.x + 0.5), c + k * (co.z + 0.5))
    cols, rows = FOLIAGE_ATLAS
    cu, cv = pick % cols, row % rows

    def uv(co, _n):
        u = (0.5 - co.x) if flip else (co.x + 0.5)
        # 2 % inset keeps mip bleed from the neighbouring cell out; Blender V = 1 - image row
        return ((cu + 0.02 + 0.96 * u) / cols, 1.0 - (cv + 0.98 - 0.96 * (co.z + 0.5)) / rows)

    return uv


def _card_uv(co, _nrm):
    return (co.x + 0.5, co.z + 0.5)


# Ground cards (skirts, grass tufts) want their normals straight up so both faces take the lawn's
# light. three.js flips the normal on back faces of a double-sided material, which turns "up" into
# "down" and the back of every card black. Until the cutout shader undoes that flip (note for the
# materials owner: one line in CUTOUT_NORMAL), ground cards keep their geometric normals.
GROUND_CARD_BEND = False

_BENT = {}      # face centroid (mm) -> ("dir", normal) | ("from", centre, up bias)


def _bent_key(co):
    return (int(round(co.x * 1000.0)), int(round(co.y * 1000.0)), int(round(co.z * 1000.0)))


def _card(g, at, normal, width, height, material, roll=0.0, bend=None, around=None, up=0.35, n=1, bow=0.0, uv=None):
    """One leaf card centred on `at`, its front face towards `normal`, rolled about it.
    bend     a fixed shading normal for the whole card (skirt and grass cards: straight up), or
    around   a crown centre: every corner is shaded as if it sat on a ball round that point,
             lifted `up` towards the sky, so a crown of cards lights as one volume.
    The bend is applied by `paint()` (or by the builder that owns the object): Geo cannot carry
    normals, so it is remembered here by face position."""
    nv = Vector(normal)
    if nv.length < 1e-6:
        nv = Vector((0.0, 1.0, 0.0))
    rot = nv.normalized().to_track_quat("Y", "Z").to_matrix().to_4x4()
    M = tr(*at) @ rot @ ry(roll) @ Matrix.Diagonal((width, 1.0, height, 1.0))
    piece = _p_card(n, bow / max(width, 1e-6) if n > 1 else 0.0)
    if bend is not None and not GROUND_CARD_BEND:
        bend = None
    if bend is not None or around is not None:
        for f in piece.faces:
            c = M @ f.calc_center_median()
            _BENT[_bent_key(c)] = ("dir", Vector(bend).normalized()) if bend is not None else ("from", Vector(around), up)
    g.add(piece, material, M, recalc=False, uv=uv or _card_uv)


def bend_normals(obj):
    """Apply the remembered card normals to `obj` (custom split normals; they survive the export
    merge). Returns the number of faces bent."""
    if not _BENT:
        return 0
    me = obj.data
    mw = obj.matrix_world
    inv = mw.to_3x3().inverted_safe()
    normals = [tuple(cn.vector) for cn in me.corner_normals]
    hits = 0
    for poly in me.polygons:
        rec = _BENT.get(_bent_key(mw @ poly.center))
        if rec is None:
            continue
        hits += 1
        for li in poly.loop_indices:
            if rec[0] == "dir":
                nw = rec[1]
            else:
                d = (mw @ me.vertices[me.loops[li].vertex_index].co) - rec[1]
                nw = (d.normalized() if d.length > 1e-6 else Vector((0.0, 0.0, 1.0))) + Vector((0.0, 0.0, rec[2]))
            normals[li] = tuple((inv @ nw).normalized())
    if hits:
        me.normals_split_custom_set(normals)
        obj[NORMAL_PROP] = hits
    return hits


def leaf_card(g, at, normal, width, height, material, roll=0.0):
    """One leaf-spray quad centred on `at`, facing `normal`, rolled about it."""
    n = Vector(normal)
    if n.length < 1e-6:
        n = Vector((0.0, 1.0, 0.0))
    rot = n.normalized().to_track_quat("Y", "Z").to_matrix().to_4x4()
    M = tr(*at) @ rot @ ry(roll) @ Matrix.Diagonal((width, 1.0, height, 1.0))
    g.add(_p_card(), material, M, recalc=False, uv=_card_uv)


def leaf_shell(g, center, radii, count, material, r, card=(1.5, 2.3), outward=0.65, top_bias=0.25):
    """`count` leaf sprays on the surface of an ellipsoid (centre, radii x/y/z): most face
    outward (they make the silhouette from every side), the rest are turned at random so the crown
    never shows a clean edge. `top_bias` > 0 thins the underside, which nobody sees lit."""
    cx, cy, cz = center
    ax, ay, az = radii
    golden = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(count):
        t = (i + 0.5) / count
        zc = 1.0 - (2.0 - top_bias) * t                 # +1 (top) .. about -1 (underside)
        ring = math.sqrt(max(0.0, 1.0 - zc * zc))
        a = golden * i + 0.9 * (r() - 0.5)
        d = Vector((math.cos(a) * ring, math.sin(a) * ring, zc))
        shell = 0.82 + 0.3 * r()
        pos = Vector((cx + d.x * ax * shell, cy + d.y * ay * shell, cz + d.z * az * shell))
        nrm = Vector((d.x / ax, d.y / ay, d.z / az))
        if r() > outward:
            nrm = Vector((r() - 0.5, r() - 0.5, 0.6 * (r() - 0.5)))
        else:
            nrm = nrm.normalized() + Vector((r() - 0.5, r() - 0.5, r() - 0.5)) * 0.7
        s = card[0] + (card[1] - card[0]) * r()
        leaf_card(g, pos, nrm, s, s * (0.8 + 0.3 * r()), material, roll=r() * 6.28)


def _limb(g, p0, p1, r0, r1, material, segments=5):
    """Tapered branch from p0 to p1."""
    a, b = Vector(p0), Vector(p1)
    L = (b - a).length
    if L < 1e-4:
        return
    rot = (b - a).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    g.lathe([(0.0, 0.0), (r0, 0.0), (r1, L), (0.0, L + r1 * 0.5)], (0, 0, 0), material, segments=segments, M=tr(*a) @ rot)


def _bough(g, p0, p1, r0, r1, material, segments=5, sag=0.0, seed=1):
    """A limb in two straight runs with a knee between them (lifted or sagged by `sag` metres and
    pushed a little sideways), so no branch is a ruled cone. Returns the knee."""
    a, b = Vector(p0), Vector(p1)
    side = (b - a).cross(Vector((0.0, 0.0, 1.0)))
    side = side.normalized() if side.length > 1e-6 else Vector((1.0, 0.0, 0.0))
    k = a.lerp(b, 0.5) + Vector((0.0, 0.0, sag)) + side * ((_hash(seed, 3, 5, 7) - 0.5) * 0.25 * (b - a).length)
    rm = r0 + (r1 - r0) * 0.55
    _limb(g, a, k, r0, rm, material, segments)
    _limb(g, k, b, rm * 0.96, r1, material, segments)
    return k


BARK_TILE_U = 1.2       # metres of bark texture across U (texture-gen.ts `bark.tileMeters[0]`)


def _trunk(g, base, top, r0, r1, material, bend=(0.0, 0.0), segments=7, flare=1.45, sections=4):
    """Trunk as a bent, tapered tube from `base` to `top` (four sections, three for Mobile), with a root flare: the
    ring at the ground is `flare` (>= 1.4) times the girth half a metre up, and sits 8 cm under the
    ground so no cut end shows. `bend` offsets the middle sideways in x and y so no trunk is a
    ruled cone. Bark UVs are written here, 1 UV = 1 m: V runs up the trunk, U runs round it and
    closes on a whole number of bark tiles, so there is no seam and no stretch.
    Returns the section centres."""
    b, t = Vector(base), Vector(top)
    length = max((t - b).length, 1e-3)
    # the flare ring sits just under the ground; the next ring ~0.5 m up carries the true girth
    stations = [0.0, min(0.2, 0.5 / length), 0.42, 0.74, 1.0]
    radii = [r0 * flare, r0, r0 + (r1 - r0) * 0.45, r0 + (r1 - r0) * 0.78, r1]
    if sections == 3:                                       # Mobile: one ring fewer up the bole
        stations = [0.0, min(0.2, 0.5 / length), 0.6, 1.0]
        radii = [r0 * flare, r0, r0 + (r1 - r0) * 0.62, r1]
    pts = []
    for f in stations:
        p = b.lerp(t, f)
        w = math.sin(f * math.pi)
        pts.append(Vector((p.x + bend[0] * w, p.y + bend[1] * w, p.z)))
    girth = max(1, int(round(2.0 * math.pi * r0 / BARK_TILE_U))) * BARK_TILE_U
    bm = bmesh.new()
    rings, where = [], {}
    for k, (p, rr) in enumerate(zip(pts, radii)):
        zz = p.z - (0.08 if k == 0 else 0.0)
        ring = []
        for i in range(segments):
            v = bm.verts.new((p.x + rr * math.cos(2 * math.pi * i / segments + 0.3 * k),
                              p.y + rr * math.sin(2 * math.pi * i / segments + 0.3 * k), zz))
            where[_bent_key(v.co)] = (i, k)
            ring.append(v)
        rings.append(ring)
    for ra, rb in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
    cap = bm.verts.new((pts[-1].x, pts[-1].y, pts[-1].z + r1 * 0.6))
    for i in range(segments):
        bm.faces.new((rings[-1][i], rings[-1][(i + 1) % segments], cap))

    def uv(co, nrm):
        rec = where.get(_bent_key(co))
        if rec is None:                                     # the cap point
            return (0.5 * girth, co.z - b.z)
        i, k = rec
        c = pts[k]
        # the face that closes the ring holds column 0 again: read that one as column `segments`
        face_col = ((math.atan2(nrm.y, nrm.x) - 0.3 * k) / (2 * math.pi) * segments) % segments
        col = i + segments if (i == 0 and face_col > segments * 0.5) else i
        return (col / segments * girth, c.z - b.z)

    g.add(bm, material, uv=uv)
    return pts


TREE_KINDS = ("cypress", "eucalyptus", "plane", "pine")
TREE_ALIASES = {"broadleaf": "plane"}
CARD_NEAR_MAX = 0.9     # widest leaf card below CARD_NEAR_H (within reach of the eye), metres
CARD_NEAR_H = 5.5       # cards higher than this above the tree's foot may grow (nobody stands 6 m from them)
MOBILE_ONLY_PROP = "sotgg_tier_max"     # set to "mobile" on crown shells: see the note in tree()
MOBILE_ONLY_TIER = bool(getattr(K, "MOBILE_ONLY_TIER", False))   # True once the kit and engine can hide a node above Mobile

LEAF_SHADE = ("foliage", "26341f")      # the dark inner shell of a Mobile crown


def _mass_cards(g, c, radii, count, material, r, size, crown_c, z_foot, n=1, row=0, droop=0.0, top_bias=0.2, flat=0.0,
                layer=(0.86, 1.12)):
    """`count` leaf cards on the ellipsoid (centre c, radii): each faces outward (its back is
    never the side you see from outside the crown) with some scatter, and is shaded as part of a
    ball round a point between the mass and the whole crown. `droop` (0..1) hangs the cards
    (eucalyptus), `flat` (0..1) lays them towards level (cypress pads). `layer` = the band of the
    ellipsoid's radius the cards sit in: (0.86, 1.12) is the outer coat, (0.4, 0.8) an inner fill
    that closes the view through the crown. Returns the card centres."""
    cx, cy, cz = c
    ax, ay, az = radii
    golden = math.pi * (3.0 - math.sqrt(5.0))
    around = Vector(c).lerp(Vector(crown_c), 0.55)
    out = []
    for i in range(count):
        t = (i + 0.5) / count
        zc = 1.0 - (2.0 - top_bias) * t
        ring = math.sqrt(max(0.0, 1.0 - zc * zc))
        a = golden * i + 0.9 * (r() - 0.5) + 6.28 * _hash(int(cx * 10), int(cy * 10), 3, 5)
        d = Vector((math.cos(a) * ring, math.sin(a) * ring, zc))
        shell = layer[0] + (layer[1] - layer[0]) * r()
        pos = Vector((cx + d.x * ax * shell, cy + d.y * ay * shell, cz + d.z * az * shell))
        nrm = Vector((d.x / ax, d.y / ay, d.z / az)).normalized()
        nrm = nrm + Vector((r() - 0.5, r() - 0.5, r() - 0.5)) * (0.8 if layer[1] > 0.85 else 1.6)
        if droop > 0.0:
            nrm.z *= (1.0 - droop)                         # hanging sprays: faces stay near vertical
        if flat > 0.0:
            nrm = nrm.normalized().lerp(Vector((0.0, 0.0, 1.0 if d.z > -0.3 else -1.0)), flat * 0.7)
        s = size[0] + (size[1] - size[0]) * r()
        grow = 1.0 + 0.45 * _step(CARD_NEAR_H, CARD_NEAR_H + 4.0, pos.z - z_foot)
        w = min(s, CARD_NEAR_MAX) if grow <= 1.0 else s * grow
        h = w * (1.25 + 0.3 * r()) if droop > 0.0 else w * (0.85 + 0.25 * r())
        roll = (r() - 0.5) * (0.5 if droop > 0.0 else 6.28)
        _card(g, pos, nrm, w, h, material, roll=roll, around=around, n=n, bow=0.16 * w,
              uv=_card_uv_for(row, int(r() * 97), r() < 0.5))
        out.append(pos)
    return out


def tree(name, at, kind="cypress", height=9.0, spread=None, lean_deg=None, bark=None, leaf=None, card=None, seed=None,
         collide=True, cards=True, density=1.0):
    """A tree standing at `at` (ground point): branch-and-card, no crown lumps (spec A3).

    kind
      "cypress"     wind-sculpted Monterey cypress: stout leaning trunk, spreading limbs, flat layered
                    pads streaming downwind. `lean_deg` = compass direction (Blender XY degrees) the
                    crown streams towards.
      "eucalyptus"  blue gum: tall pale trunk, a few high limbs, loose hanging grey-green sprays.
      "plane"       rounded street or park tree: straight trunk, four limbs, one full crown.
                    ("broadleaf" is accepted as the old name.)
      "pine"        dark conical conifer with tiered whorls.
    height   overall height in metres; spread = crown radius (defaults per kind).
    cards    False drops the Laptop cards and twigs and thins the Mobile cards to 60 % (a backdrop
             tree beyond 25 m; use tree_far beyond 40 m)
    density  scales the number of cards on every tier (0.5 to 1.0 is the tested range)
    bark, leaf, card   materials: trunk and limbs, the Mobile inner shell, the leaf cards.

    Mobile (shown on every tier): six-sided trunk with a root flare, two limbs and about 75 flat
    leaf cards. 195 to 210 triangles.
    Laptop and Ultra add: an eight-sided trunk round the Mobile one, a bough to every mass, twigs,
    and about 170 more cards in two coats (an outer coat that makes the silhouette and an inner
    fill that closes the view through the crown). 780 to 950 triangles in all.
    Cards are 0.6 to 0.9 m; cards more than 5.5 m above the tree's foot grow to 1.3 m (nobody
    stands within 6 m of them). Card normals are bent away from the crown centre so the crown
    shades as one volume, and cards deep in the crown are darkened through vertex colour; both are
    applied here. There is no crown shell on any tier.

    The spec's Mobile crown (a dark inner shell at 70 % radius and 14 to 20 cards) needs a tier
    that is hidden on Laptop, which today's kit does not have: a Mobile node is drawn on every
    tier, and the shell showed through the Laptop cards as the faceted lump this kit replaces.
    With K.MOBILE_ONLY_TIER set, the shells are built as `<name>_shell`, tagged
    `sotgg_tier_max = "mobile"`, and the Mobile card count drops to the spec's.
    Collision: COL_<name> around the trunk only (crowns never block)."""
    kind = TREE_ALIASES.get(kind, kind)
    if kind not in TREE_KINDS:
        raise ValueError(f"sotgg_outdoor: unknown tree kind {kind!r}")
    x, y, z = at
    sd = seed_of(name) if seed is None else seed
    r = rnd_seq(sd)
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    gs = K.Geo()                                   # Mobile-only crown shells
    h = float(height)
    row = ATLAS_ROW[kind]
    masses = []     # (centre, radii, laptop cards, mobile cards, shell?)
    droop = flat = 0.0
    size = (0.62, 0.9)

    if kind == "cypress":
        bark = bark or BARK
        leaf, card = leaf or LEAF_SHADE, card or CARD_DARK
        sp = spread or h * 0.5
        a = math.radians(lean_deg if lean_deg is not None else 360.0 * r())
        ux, uy = math.cos(a), math.sin(a)
        top = Vector((x + ux * h * 0.14, y + uy * h * 0.14, z + h * 0.66))
        r0, r1, bend, flare = 0.043 * h, 0.02 * h, (-uy * 0.22 * r(), ux * 0.22 * r()), 1.5
        fork_f = 0.56
        # pads: (height fraction, radius fraction, thickness fraction, downwind offset fraction)
        pads = [(0.7, 0.8, 0.075, 0.25), (0.87, 0.62, 0.07, 0.6), (0.56, 0.58, 0.065, -0.05), (0.78, 0.46, 0.06, -0.3),
                (0.97, 0.4, 0.055, 0.85)]
        for k, (fz, fr, ft, fo) in enumerate(pads):
            rad = sp * fr * (0.9 + 0.2 * r())
            side = (r() - 0.5) * sp * 0.5
            c = (x + ux * (h * 0.14 + sp * fo) - uy * side, y + uy * (h * 0.14 + sp * fo) + ux * side, z + h * fz)
            masses.append((c, (rad * 1.15, rad * 0.9, h * ft * 1.5), (44, 38, 34, 28, 22)[k], (22, 19, 16, 14, 11)[k], k < 3))
        flat = 0.75
        col = 0.34
    elif kind == "eucalyptus":
        bark = bark or BARK_PALE
        leaf, card = leaf or LEAF_SHADE, card or CARD_GREY
        cr = spread or h * 0.22
        top = Vector((x + (r() - 0.5) * 0.8, y + (r() - 0.5) * 0.8, z + h * 0.84))
        r0, r1, bend, flare = 0.021 * h, 0.008 * h, ((r() - 0.5) * 0.7, (r() - 0.5) * 0.7), 1.4
        fork_f = 0.6
        for k, (fz, fr) in enumerate([(0.74, 1.0), (0.9, 0.8), (0.62, 0.7), (0.82, 0.68), (0.98, 0.52)]):
            rad = cr * fr * (0.85 + 0.3 * r())
            ang = 6.28 * r()
            off = cr * (0.3 + 0.7 * r()) * (0.4 if k == 0 else 1.0)
            c = (x + math.cos(ang) * off, y + math.sin(ang) * off, z + h * fz)
            masses.append((c, (rad, rad * 0.92, rad * 1.25), (42, 36, 32, 30, 24)[k], (21, 18, 16, 14, 11)[k], k < 3))
        droop = 0.75
        size = (0.55, 0.8)
        col = 0.3
    elif kind == "plane":
        bark = bark or BARK
        leaf, card = leaf or LEAF_SHADE, card or CARD_GREEN
        cr = spread or h * 0.34
        top = Vector((x + (r() - 0.5) * 0.3, y + (r() - 0.5) * 0.3, z + h * 0.46))
        r0, r1, bend, flare = 0.03 * h, 0.019 * h, ((r() - 0.5) * 0.25, (r() - 0.5) * 0.25), 1.45
        fork_f = 0.86
        cz = z + h - cr * 0.98
        masses.append(((x, y, cz + cr * 0.12), (cr * 0.95, cr * 0.92, cr * 0.86), 70, 36, True))
        for k in range(4):
            ang = 2 * math.pi * k / 4 + r()
            c = (x + math.cos(ang) * cr * 0.56, y + math.sin(ang) * cr * 0.56, cz + cr * (0.0 - 0.3 * r()))
            masses.append((c, (cr * 0.56, cr * 0.52, cr * 0.5), 26, 12, k < 2))
        col = 0.24
    else:  # pine
        bark = bark or BARK
        leaf, card = leaf or LEAF_SHADE, card or CARD_DARK
        cr = spread or h * 0.24
        top = Vector((x, y, z + h * 0.94))
        r0, r1, bend, flare = 0.022 * h, 0.006 * h, ((r() - 0.5) * 0.3, (r() - 0.5) * 0.3), 1.4
        fork_f = 0.4
        tiers = 5
        for k in range(tiers):
            f = k / (tiers - 1.0)
            rad = cr * (1.0 - 0.74 * f)
            masses.append(((x, y, z + h * (0.34 + 0.58 * f)), (rad, rad, rad * 0.42 + 0.15), (44, 40, 34, 28, 22)[k],
                           (24, 21, 18, 15, 12)[k], k in (0, 2, 4)))
        droop = 0.45
        col = 0.26

    crown_c = Vector((sum(m[0][0] for m in masses), sum(m[0][1] for m in masses), sum(m[0][2] for m in masses))) / len(masses)
    crown_r = max((Vector(m[0]) - crown_c).length + max(m[1]) for m in masses)

    # trunks: the Mobile one is slimmer so it hides inside the Laptop one (an 8-gon's flats sit at
    # 0.924 of its corner radius; 0.88 keeps the 6-gon's corners inside them)
    base = Vector((x, y, z))
    _trunk(g, base, top, r0 * 0.86, r1 * 0.86, bark, bend=bend, segments=6, flare=flare, sections=3)
    pts = _trunk(gl, base, top, r0, r1, bark, bend=bend, segments=8, flare=flare)
    fork = pts[2].lerp(pts[4], max(0.0, (fork_f - 0.42) / 0.58)) if fork_f > 0.42 else pts[1].lerp(pts[2], fork_f / 0.42)

    for k, (c, radii, n_l, n_m, shell) in enumerate(masses):
        cv = Vector(c)
        foot = Vector((c[0], c[1], c[2] - radii[2] * 0.45))
        start = fork + Vector((0.0, 0.0, (k - 1) * 0.06 * h * (0.4 if kind != "pine" else 0.0)))
        if kind == "pine":
            start = Vector((x, y, c[2] - radii[2] * 0.3))
        rl0 = max(0.035, r1 * (0.95 - 0.1 * k))
        # limbs: two thin Mobile ones, and a Laptop bough over each of them and to every other mass
        if kind != "pine":
            if k < 2:
                _limb(g, start, foot, rl0 * 0.8, 0.02, bark, segments=3)
            knee = _bough(gl, start, foot, rl0, 0.03, bark, segments=5, sag=0.07 * (foot - start).length, seed=sd + k)
        else:
            knee = start
        if shell and MOBILE_ONLY_TIER:
            gs.add(p_rock((radii[0] * 0.7, radii[1] * 0.7, radii[2] * 0.7), sd + 17 * k, 1, 0.24, 1.0), leaf,
                   tr(*c) @ rz(6.28 * r()), soft=True)
        nm = max(2, n_m // 3) if MOBILE_ONLY_TIER else max(3, int(round(n_m * 0.86 * density * (1.0 if cards else 0.6))))
        _mass_cards(g, c, radii, nm, card, r, (0.8, 0.9), crown_c, z, n=1, row=row, droop=droop, flat=flat, layer=(0.7, 1.05))
        if cards:
            nl = max(0, int(round(n_l * density)))
            got = _mass_cards(gl, c, radii, nl - nl // 3, card, r, size, crown_c, z, n=1, row=row, droop=droop, flat=flat)
            _mass_cards(gl, c, radii, nl // 3, card, r, size, crown_c, z, n=1, row=row, droop=droop, flat=flat * 0.5,
                        layer=(0.35, 0.8))
            # twigs run from the bough towards two of the sprays, so cards hang on wood, not in air
            for j in (0, len(got) // 2):
                if j < len(got) and kind != "pine":
                    _limb(gl, knee.lerp(foot, 0.6), cv.lerp(got[j], 0.6), 0.028, 0.012, bark, segments=3)
            if kind == "pine":
                for j in range(0, len(got), 9):
                    _limb(gl, start, cv.lerp(got[j], 0.75), 0.03, 0.012, bark, segments=3)

    T.cols.append(((x - col, y - col, z), (x + col, y + col, z + 2.6)))
    objs = T.finish(collide)
    shell_obj = gs.build(f"{name}_shell")
    if shell_obj is not None:
        shell_obj[MOBILE_ONLY_PROP] = "mobile"
        objs.append(shell_obj)

    def colour_of(mkind, co, nrm, cav, edge):
        if mkind == "foliageCard":
            t = min(1.0, (co - crown_c).length / max(crown_r, 1e-3))
            lift = 0.5 + 0.5 * min(1.0, max(-1.0, (co.z - crown_c.z) / max(crown_r, 1e-3)))
            k = (0.5 + 0.5 * t * t) * (0.78 + 0.22 * lift) * (0.92 + 0.16 * _hash(int(co.x * 7), int(co.y * 7), int(co.z * 7), sd))
            return (k, k, k * 0.96)
        return None

    for o in objs:
        bend_normals(o)
        if any(_kind_of(m) == "foliageCard" for m in o.data.materials):
            paint_object(o, colour_of)
    return objs


FAR_CARD = {"cypress": ("foliageCard", "3c5131"), "eucalyptus": ("foliageCard", "66755a"), "plane": ("foliageCard", "506839"),
            "pine": ("foliageCard", "3c5131")}


def seat_trunk_on_mesh(tree, terrain):
    """Fit the bottom ring of a world-space trunk to the actual triangulated bank."""
    vertices = tree.data.vertices
    lowest = min(v.co.z for v in vertices)
    for v in vertices:
        if v.co.z <= lowest + 0.007:
            hit, point, _, _ = terrain.ray_cast((v.co.x, v.co.y, 200), (0, 0, -1))
            if not hit:
                raise ValueError(f"{tree.name}: missing terrain under trunk")
            v.co.z = point.z - 0.02
    tree.data.update()


def tree_far(name, at, kind="cypress", height=9.0, spread=None, lean_deg=None, card=None, bark=None, seed=None):
    """Impostor for a tree more than 40 m from any walkable support: a crossed trunk and eight big
    leaf sprays set out on the crown's outline. No collision, the same on every tier. 24 triangles
    (16 of leaf, 8 of trunk: the bark material is one-sided, so each trunk quad has a back).
    The spec asks for 4 triangles with a baked crown card. No crown image exists (the leaf texture
    is one spray and does not tile), so the crown is cut from eight sprays instead; when a crown
    cell lands in the foliage atlas this can drop to the two crossed quads."""
    kind = TREE_ALIASES.get(kind, kind)
    if kind not in TREE_KINDS:
        raise ValueError(f"sotgg_outdoor: unknown tree kind {kind!r}")
    x, y, z = at
    sd = seed_of(name) if seed is None else seed
    r = rnd_seq(sd)
    h = float(height)
    card = card or FAR_CARD[kind]
    bark = bark or (BARK_PALE if kind == "eucalyptus" else BARK)
    sp = spread or h * {"cypress": 0.5, "eucalyptus": 0.22, "plane": 0.34, "pine": 0.24}[kind]
    a = math.radians(lean_deg) if lean_deg is not None else 6.28 * r()
    ux, uy = (math.cos(a), math.sin(a)) if kind == "cypress" else (0.0, 0.0)
    # crown stations: (height fraction, sideways fraction of spread, card size as a fraction of spread)
    plan = {"cypress": ((0.62, -0.5, 1.2), (0.7, 0.3, 1.5), (0.8, 0.9, 1.2), (0.9, 0.5, 1.0)),
            "eucalyptus": ((0.6, -0.4, 1.7), (0.72, 0.3, 2.0), (0.84, -0.2, 1.8), (0.96, 0.2, 1.4)),
            "plane": ((0.5, -0.45, 1.3), (0.62, 0.45, 1.4), (0.78, -0.15, 1.5), (0.9, 0.2, 1.1)),
            "pine": ((0.4, 0.0, 1.9), (0.58, 0.0, 1.5), (0.76, 0.0, 1.1), (0.92, 0.0, 0.7))}[kind]
    g = K.Geo()
    yaw0 = 6.28 * r()
    crown_c = (x + ux * sp * 0.3, y + uy * sp * 0.3, z + h * 0.72)
    for q in range(2):
        yaw = yaw0 + q * math.pi / 2
        cx, cy = math.cos(yaw), math.sin(yaw)
        for fz, fs, fw in plan:
            w = sp * fw * (0.9 + 0.2 * r())
            off = sp * fs * (1.0 if q == 0 else -0.8)
            pos = (x + cx * off + ux * sp * 0.35 * fz, y + cy * off + uy * sp * 0.35 * fz, z + h * fz)
            _card(g, pos, (-cy, cx, 0.15), w, w * (0.75 if kind in ("cypress", "pine") else 1.05), card, roll=0.5 * (r() - 0.5),
                  around=crown_c, uv=_card_uv_for(ATLAS_ROW[kind], int(r() * 97), r() < 0.5, crop=0.04))
        tw = max(0.1, 0.028 * h)
        top = h * plan[0][0]
        for side in (1.0, -1.0):
            bm = bmesh.new()
            pts = [(-tw, -0.05), (tw, -0.05), (tw * 0.55, top), (-tw * 0.55, top)]
            vs = [bm.verts.new((x + cx * d + ux * sp * 0.35 * (zz / h), y + cy * d + uy * sp * 0.35 * (zz / h), z + zz)) for d, zz in pts]
            bm.faces.new(vs if side > 0 else list(reversed(vs)))
            g.add(bm, bark, recalc=False)
    obj = g.build(name)
    bend_normals(obj)
    return obj


SHRUB_CARD = ("foliageCard", "445a30")


def shrub(name, at, radius=0.8, height=1.0, leaf=None, card=None, seed=None, tier_level=None, cards=True):
    """Low shrub. Mobile: a dark lumpy core at 75 % size and three leaf cards (26 triangles).
    Laptop adds twelve cupped cards round it (96 more). No collision. `tier_level="laptop"` makes
    the whole shrub Laptop-only dressing; `cards=False` leaves just the core and its five cards."""
    x, y, z = at
    sd = seed_of(name) if seed is None else seed
    r = rnd_seq(sd)
    leaf, card = leaf or LEAF_SHADE, card or SHRUB_CARD
    T = K.Tiered(name)
    core = T["laptop"] if tier_level == "laptop" else T["mobile"]
    c = (x, y, z + height * 0.5)
    radii = (radius, radius * (0.85 + 0.25 * r()), height * 0.55)
    core.add(p_rock((radii[0] * 0.75, radii[1] * 0.75, height * 0.5), sd, 1, 0.24, 0.6), leaf,
             tr(x, y, z + height * 0.32) @ rz(6.28 * r()), soft=True)
    s = (min(0.9, 0.45 + 0.35 * radius), min(0.9, 0.6 + 0.4 * radius))
    _mass_cards(core, c, radii, 3, card, r, s, Vector(c), z, n=1, row=ATLAS_ROW["shrub"], top_bias=0.9)
    if cards:
        _mass_cards(T["laptop"], c, radii, 12, card, r, s, Vector(c), z, n=2, row=ATLAS_ROW["shrub"], top_bias=0.6)
    objs = T.finish(collide=False)
    cc = Vector((x, y, z + height * 0.35))

    def colour_of(mkind, co, nrm, cav, edge):
        if mkind != "foliageCard":
            return None
        k = 0.55 + 0.45 * min(1.0, (co - cc).length / max(radius, height * 0.6))
        return (k, k, k * 0.96)

    for o in objs:
        bend_normals(o)
        paint_object(o, colour_of)
    return objs


HEDGE_LEAF = ("foliage", "3d5230")
HEDGE_CARD = ("foliageCard", "4c6636")


def hedge(name, lo, hi, leaf=None, card=None, seed=None, collide=True, station=0.7, face_cards=1):
    """Clipped hedge filling the box lo..hi (same call as K.hedge): a solid core whose top line
    rises and dips by up to 12 cm every `station` metres and whose faces bulge and pinch a little,
    so it is not a ruled box, plus a fringe of small leaf cards along the top edges and across the
    faces (Laptop and Ultra). The long axis is taken from the box.
    Mobile: 14 triangles per station (a 10 m hedge: about 210). Laptop adds about 14 cards
    (2 triangles each) per metre. `face_cards` > 1 lays that many cards a station on each face (a close-up
    hedge: the core no longer reads as a dark box); the default 1 is the original output. Emits COL_<name>
    (the full box) when collide."""
    leaf, card = leaf or HEDGE_LEAF, card or HEDGE_CARD
    x0, y0, z0 = (min(a, b) for a, b in zip(lo, hi))
    x1, y1, z1 = (max(a, b) for a, b in zip(lo, hi))
    sd = seed_of(name) if seed is None else seed
    r = rnd_seq(sd)
    along_x = (x1 - x0) >= (y1 - y0)
    L = (x1 - x0) if along_x else (y1 - y0)
    W = (y1 - y0) if along_x else (x1 - x0)
    H = z1 - z0
    n = max(1, int(round(L / station)))

    def world(s, d, zz):                        # s along, d across (centred), zz up
        return (x0 + s, (y0 + y1) / 2 + d, z0 + zz) if along_x else ((x0 + x1) / 2 + d, y0 + s, z0 + zz)

    bm = bmesh.new()
    rings, tops = [], []
    for i in range(n + 1):
        s = L * i / n
        end = i in (0, n)
        hw = W / 2 * (0.93 + 0.07 * r()) if not end else W / 2 * 0.9
        top = H - 0.12 * r() if not end else H - 0.1
        sh = 0.1 + 0.05 * r()                   # shoulder: the top is narrower than the body
        prof = [(-hw * 0.94, -0.04), (-hw, H * 0.45), (-hw + sh, top - 0.05 * r()), (0.03 * (r() - 0.5), top + 0.03),
                (hw - sh, top - 0.05 * r()), (hw, H * 0.45), (hw * 0.94, -0.04)]
        rings.append([bm.verts.new(world(s, d, zz)) for d, zz in prof])
        tops.append((s, hw, top))
    for ra, rb in zip(rings, rings[1:]):
        for j in range(len(ra) - 1):
            bm.faces.new((ra[j], rb[j], rb[j + 1], ra[j + 1]) if along_x else (ra[j + 1], rb[j + 1], rb[j], ra[j]))
    bm.faces.new(list(reversed(rings[0])) if along_x else rings[0])
    bm.faces.new(rings[-1] if along_x else list(reversed(rings[-1])))
    T = K.Tiered(name)
    T["mobile"].add(bm, leaf, soft=True)
    # fringe: cards leaning out over both top edges, standing on the top, and flat against the faces
    gl = T["laptop"]
    k = 0
    s = 0.15
    while s < L - 0.1:
        i = min(n - 1, int(s / L * n))
        hw, top = tops[i][1], min(tops[i][2], tops[i + 1][2])
        for side in (-1.0, 1.0):
            w = 0.34 + 0.2 * r()
            if face_cards == 1:
                spots = [(side * (hw + 0.02), H * (0.3 + 0.5 * r()), (0.0, side, 0.15))]                 # face
            else:       # denser coat: `face_cards` cards a station, one in each band of the face
                spots = [(side * (hw + 0.02 + 0.02 * kk), H * (0.12 + 0.76 * (kk + r()) / face_cards), (0.0, side, 0.15))
                         for kk in range(face_cards)]
            for d, zz, nrm in [(side * (hw - 0.05), top - 0.03, (0.0, side * 0.8, 0.9))] + spots:       # top edge, leaning out; face(s)
                p = world(s + 0.2 * (r() - 0.5), d, zz + 0.05 * (r() - 0.5))
                nv = (nrm[0], nrm[1], nrm[2]) if along_x else (nrm[1], nrm[0], nrm[2])
                _card(gl, p, nv, w, w * (0.8 + 0.3 * r()), card, roll=6.28 * r(),
                      around=world(s, 0.0, H * 0.3), up=0.5, uv=_card_uv_for(ATLAS_ROW["hedge"], k, r() < 0.5))
                k += 1
        if r() < 0.6:                                                                                # a sprig standing on the top
            w = 0.3 + 0.16 * r()
            a = 6.28 * r()
            _card(gl, world(s, (r() - 0.5) * hw, top + w * 0.3), (math.cos(a), math.sin(a), 0.5), w, w, card, roll=0.4 * (r() - 0.5),
                  around=world(s, 0.0, H * 0.3), up=0.5, uv=_card_uv_for(ATLAS_ROW["hedge"], k))
            k += 1
        s += 0.26 + 0.1 * r()
    objs = T.finish(collide=False)
    for o in objs:
        bend_normals(o)
    if collide:
        K.col_box(name, x0, y0, z0, x1, y1, z1)
    return objs


TUFT_CARD = ("foliageCard", "55662f")


def grass_tufts(name, paths, count=120, reach=8.0, z=0.0, z_of=None, seed=None, avoid=(), clear=0.9, height=(0.22, 0.42),
                material=None, inside=None):
    """Grass tufts beside paths: `count` clumps of two crossed leaf cards (4 triangles each)
    scattered within `reach` metres of the polylines `paths` (each a list of (x, y)), thicker near
    the path and none within `clear` metres of its centre line. `avoid` = boxes (x0, y0, x1, y1)
    to keep clear; `inside` = a box (x0, y0, x1, y1) the tufts must stay in (the lawn).
    Laptop and Ultra only, one merged object (one draw call with the level's other leaf cards of
    this tint): 120 tufts = 480 triangles. No collision."""
    sd = seed_of(name) if seed is None else seed
    r = rnd_seq(sd)
    mat = material or TUFT_CARD
    walks = [_walk(p) for p in paths]
    total = sum(w[1] for w in walks)
    g = K.Geo()
    placed, tries = 0, 0
    while placed < count and tries < count * 30 and total > 0:
        tries += 1
        pick = r() * total
        for segs, ln in walks:
            if pick <= ln:
                break
            pick -= ln
        p, u = _at(segs, pick)
        off = clear + (reach - clear) * r() ** 1.8
        q = p + Vector((u.y, -u.x, 0.0)) * (off if r() < 0.5 else -off)
        if inside is not None and not (inside[0] <= q.x <= inside[2] and inside[1] <= q.y <= inside[3]):
            continue
        if any(b[0] <= q.x <= b[2] and b[1] <= q.y <= b[3] for b in avoid):
            continue
        h = height[0] + (height[1] - height[0]) * r()
        w = h * (1.3 + 0.7 * r())
        zz = z_of(q.x, q.y) if z_of else z
        a = 6.28 * r()
        for kk in range(2):
            ak = a + kk * (math.pi / 2 + 0.5 * (r() - 0.5))
            _card(g, (q.x, q.y, zz + h * 0.5 - 0.04), (math.cos(ak), math.sin(ak), 0.0), w, h, mat, bend=(0.0, 0.0, 1.0),
                  uv=_card_uv_for(ATLAS_ROW["grass"], placed + kk, r() < 0.5))
        placed += 1
    obj = g.build(name, tier="laptop")
    if obj is not None:
        bend_normals(obj)
    return obj


# ----------------------------------------------------------------------------- lit windows and shopfronts


def window_cell_seed(cu, cv):
    """The per-bay random value the engine's window shader derives from a pane's UV cell (mirrors
    `sotggWHash(cellId + 3.7)` in src/levels/materials.ts). A `window:room` bay is dark when this
    is below 0.3; it also drives each bay's warmth and where its picture hangs."""
    px, py = ((cu + 3.7) * 0.1031) % 1.0, ((cv + 3.7) * 0.1030) % 1.0
    d = px * (py + 33.33) + py * (px + 33.33)
    px, py = px + d, py + d
    return ((px + py) * px) % 1.0


def lit_pane(g, lo, hi, material=("window:room", "ffd9a0"), bays=None, M=None, bay_width=2.4, lit=None, key=None):
    """A lit window pane: the thin box lo..hi whose UVs suit the `window:*` materials (U = one unit
    per bay across the pane's long horizontal axis, V = 0..1 up the pane). Each bay shows its own
    fake room, so pass bays = the number of windows this one pane stands for (default: one per
    `bay_width` metres). Keep the pane 10 mm or more proud of the wall behind it.

    Every pane gets its own room: its UVs are shifted by whole cells picked from the pane's
    position (or from `key`, any hashable, when panes are built in a local frame and placed by M),
    so two one-bay panes never show the same interior.
    lit   None: the shader decides per bay (about three `window:room` bays in ten are dark).
          True: every bay of this pane is a lit room. False: every bay is dark."""
    x0, y0, z0 = (min(a, b) for a, b in zip(lo, hi))
    x1, y1, z1 = (max(a, b) for a, b in zip(lo, hi))
    along_x = (x1 - x0) >= (y1 - y0)
    width = (x1 - x0) if along_x else (y1 - y0)
    n = bays if bays is not None else max(1, int(round(width / bay_width)))
    dz = max(z1 - z0, 1e-6)
    cu, cv = _pane_cells(n, key if key is not None else (round(x0, 2), round(y0, 2), round(z0, 2), round(x1, 2), round(y1, 2)), lit)

    def uv(co, _nrm):
        u = ((co.x - x0) if along_x else (co.y - y0)) / max(width, 1e-6) * n
        # Blender V is flipped by the glTF exporter: the engine sees v = t + cv
        return (cu + u, 1.0 - (co.z - z0) / dz - cv)

    g.box((x0, y0, z0), (x1, y1, z1), material, M, uv=uv)


# ----------------------------------------------------------------------------- facades with real depth (A4)

INTERIOR = ("plaster", "2b2723")        # room-box walls and silhouette props: one dark material per chunk
FACADE_BACK = 1.15                      # how far a facade reaches behind its wall plane (reveal + deepest room box)
SHOP_REVEAL, SHOP_ROOM, DOOR_RECESS = 0.18, 0.9, 0.6
WINDOW_REVEAL, UPPER_ROOM = 0.18, 0.5


def siding_kind():
    """The horizontal-lap timber kind. `siding` is in the kit's PBR_KINDS table; `paintedTimber` is kept
    only as a fallback for a kit that predates it."""
    return "siding" if "siding" in K.PBR_KINDS else "paintedTimber"


def facade_style(style):
    """Default materials of a facade style: body, trim, base (base course or skirt board)."""
    if style == "brick":
        return {"body": ("redBrick", "8a4a3c"), "trim": ("paintedTimber", "e8dcc4"), "base": ("paving", "8d887e")}
    if style == "stucco":
        return {"body": ("stucco", "cfc4ae"), "trim": ("paintedTimber", "efe6d2"), "base": ("concrete", "8d887e")}
    if style == "stone":
        return {"body": ("paving", "a39c8e"), "trim": ("paving", "c4bdae"), "base": ("paving", "8d887e")}
    if style == "siding":
        return {"body": (siding_kind(), "8a9a8a"), "trim": ("paintedTimber", "e8dcc4"), "base": ("paintedTimber", "e8dcc4")}
    raise ValueError(f"sotgg_outdoor: unknown facade style {style!r} (brick, stucco, stone, siding)")


class _Face:
    """Sheet builder in a wall frame: `a` runs along the wall (world X), `d` out of the wall plane
    towards the street (negative = into the building), `h` up from the wall's foot. Faces are
    single-sided and wound to face the normal given, so a facade costs two triangles a surface."""

    def __init__(self, y, z, facing="s", M=None):
        if facing not in ("s", "n"):
            raise ValueError("sotgg_outdoor: facade facing must be 's' or 'n' (use M for other walls)")
        self.sg = -1.0 if facing == "s" else 1.0
        self.y, self.z, self.M = y, z, M
        self.acc = {}

    def p(self, a, d, h):
        return Vector((a, self.y + self.sg * d, self.z + h))

    def _bm(self, g, material):
        key = (id(g), K._m(material).name)
        if key not in self.acc:
            self.acc[key] = (g, material, bmesh.new())
        return self.acc[key][2]

    def quad(self, g, material, pts, n):
        """Polygon through `pts` [(a, d, h)], facing direction `n` (a, d, h)."""
        bm = self._bm(g, material)
        w = [self.p(*q) for q in pts]
        nw = Vector((n[0], self.sg * n[1], n[2]))
        if (w[1] - w[0]).cross(w[2] - w[0]).dot(nw) < 0:
            w.reverse()
        bm.faces.new([bm.verts.new(c) for c in w])

    def box(self, g, material, a0, a1, d0, d1, h0, h1, faces="flrtu"):
        """Box a0..a1, d0..d1 (d1 = front), h0..h1 with only the faces named: f front, b back,
        l (a0 side), r (a1 side), t top, u underside."""
        if "f" in faces:
            self.quad(g, material, [(a0, d1, h0), (a1, d1, h0), (a1, d1, h1), (a0, d1, h1)], (0, 1, 0))
        if "b" in faces:
            self.quad(g, material, [(a0, d0, h0), (a1, d0, h0), (a1, d0, h1), (a0, d0, h1)], (0, -1, 0))
        if "l" in faces:
            self.quad(g, material, [(a0, d0, h0), (a0, d1, h0), (a0, d1, h1), (a0, d0, h1)], (-1, 0, 0))
        if "r" in faces:
            self.quad(g, material, [(a1, d0, h0), (a1, d1, h0), (a1, d1, h1), (a1, d0, h1)], (1, 0, 0))
        if "t" in faces:
            self.quad(g, material, [(a0, d0, h1), (a1, d0, h1), (a1, d1, h1), (a0, d1, h1)], (0, 0, 1))
        if "u" in faces:
            self.quad(g, material, [(a0, d0, h0), (a1, d0, h0), (a1, d1, h0), (a0, d1, h0)], (0, 0, -1))

    def pane(self, g, material, a0, a1, d, h0, h1, bays=1, key=None, lit=None):
        """A lit `window:*` quad facing the street at depth d, with the UVs the window shader
        needs (one U unit per bay, V 0..1 up the pane, its own cells: see lit_pane)."""
        lo, hi = self.p(a0, d, h0), self.p(a1, d, h1)
        cu, cv = _pane_cells(bays, key if key is not None else (round(lo.x, 2), round(lo.y, 2), round(lo.z, 2), round(hi.x, 2)), lit)
        bm = bmesh.new()
        w = [self.p(a0, d, h0), self.p(a1, d, h0), self.p(a1, d, h1), self.p(a0, d, h1)]
        if (w[1] - w[0]).cross(w[2] - w[0]).dot(Vector((0.0, self.sg, 0.0))) < 0:
            w.reverse()
        bm.faces.new([bm.verts.new(c) for c in w])
        zlo, dz, width = self.z + h0, max(h1 - h0, 1e-6), max(a1 - a0, 1e-6)

        def uv(co, _nrm):
            return (cu + (co.x - a0) / width * bays, 1.0 - (co.z - zlo) / dz - cv)

        g.add(bm, material, self.M, recalc=False, uv=uv)

    def rod(self, g, material, p0, p1, radius, segments=4):
        """Thin bar between two (a, d, h) points (awning arms, sign brackets)."""
        a, b = self.p(*p0), self.p(*p1)
        L = (b - a).length
        if L < 1e-4:
            return
        rot = (b - a).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
        g.lathe([(radius, 0.0), (radius, L)], (0, 0, 0), material, segments=segments, M=(self.M or Matrix.Identity(4)) @ tr(*a) @ rot)

    def flush(self):
        for g, material, bm in self.acc.values():
            g.add(bm, material, self.M, recalc=False)
        self.acc = {}


def _pane_cells(n, key, lit):
    """UV cell offset (cu, cv) for a pane of `n` bays: picked from `key`, then walked up the rows
    until every bay is on the wanted side of the shader's lit threshold (see lit_pane)."""
    sd = seed_of(key)
    cu, cv = sd % 37, (sd // 37) % 41
    if lit is not None:
        best, best_bad = cv, n + 1
        for row in range(cv, cv + 600):
            seeds = [window_cell_seed(cu + i, row) for i in range(n)]
            bad = sum(1 for s in seeds if (s < 0.38 if lit else s > 0.22))
            if bad < best_bad:
                best, best_bad = row, bad
            if bad == 0:
                break
        cv = best
    return cu, cv


def _display_props(F, gl, a0, a1, hf, d0, d1, seed, count, material):
    """`count` (2 to 4) dark silhouette props standing on a display floor (a0..a1, depth d0 front to
    d1 back, floor at hf): goods the lit back wall is seen past. Laptop only, 8 to 26 triangles each."""
    r = rnd_seq(seed)
    W, D = a1 - a0, d0 - d1
    order = sorted(range(6), key=lambda i: _hash(i, seed & 0xFFFF, 3, 11))[:max(0, min(4, count))]
    for j, kind in enumerate(order):
        cx = a0 + W * (j + 0.5 + 0.3 * (r() - 0.5)) / len(order)
        cd = d1 + D * (0.3 + 0.45 * r())
        if kind == 0:                                   # stepped plinth with a box on it
            w = min(0.52, W * 0.3)
            F.box(gl, material, cx - w / 2, cx + w / 2, cd - 0.18, cd + 0.18, hf, hf + 0.32, "flrt")
            F.box(gl, material, cx - w * 0.3, cx + w * 0.3, cd - 0.12, cd + 0.1, hf + 0.32, hf + 0.6, "flrt")
        elif kind == 1:                                 # three bottles
            for b in range(3):
                bx = cx + (b - 1) * 0.16
                hb = 0.26 + 0.1 * r()
                F.box(gl, material, bx - 0.045, bx + 0.045, cd - 0.045, cd + 0.045, hf, hf + hb, "flr")
                F.box(gl, material, bx - 0.016, bx + 0.016, cd - 0.016, cd + 0.016, hf + hb, hf + hb + 0.12, "f")
        elif kind == 2:                                 # hanging lamp or sign: rod and shade
            top = hf + 1.9
            F.box(gl, material, cx - 0.008, cx + 0.008, cd - 0.008, cd + 0.008, top - 0.45, top + 0.6, "f")
            F.box(gl, material, cx - 0.17, cx + 0.17, cd - 0.17, cd + 0.17, top - 0.62, top - 0.45, "flru")
        elif kind == 3:                                 # dress form on a stand
            F.box(gl, material, cx - 0.012, cx + 0.012, cd - 0.012, cd + 0.012, hf, hf + 0.85, "f")
            F.quad(gl, material, [(cx - 0.13, cd + 0.09, hf + 0.85), (cx + 0.13, cd + 0.09, hf + 0.85), (cx + 0.2, cd + 0.09, hf + 1.4),
                                  (cx - 0.2, cd + 0.09, hf + 1.4)], (0, 1, 0))
            F.box(gl, material, cx - 0.2, cx + 0.2, cd - 0.09, cd + 0.09, hf + 0.85, hf + 1.4, "lrt")
            F.box(gl, material, cx - 0.05, cx + 0.05, cd - 0.05, cd + 0.05, hf + 1.4, hf + 1.5, "flr")
        elif kind == 4:                                 # tall urn
            F.box(gl, material, cx - 0.09, cx + 0.09, cd - 0.09, cd + 0.09, hf, hf + 0.1, "flr")
            F.box(gl, material, cx - 0.16, cx + 0.16, cd - 0.16, cd + 0.16, hf + 0.1, hf + 0.5, "flrt")
            F.box(gl, material, cx - 0.07, cx + 0.07, cd - 0.07, cd + 0.07, hf + 0.5, hf + 0.72, "flr")
        else:                                           # crate stack
            F.box(gl, material, cx - 0.26, cx + 0.26, cd - 0.2, cd + 0.2, hf, hf + 0.36, "flrt")
            F.box(gl, material, cx - 0.17, cx + 0.2, cd - 0.16, cd + 0.14, hf + 0.36, hf + 0.64, "flrt")


def _room(F, T, a0, a1, h0, h1, d_front, depth, style, glow, bays, key, lit, interior, props=0, ceiling_line=True):
    """Room box behind an opening (see room_box)."""
    g, gl = T["mobile"], T["laptop"]
    db = d_front - depth
    F.quad(g, interior, [(a0, d_front, h0), (a1, d_front, h0), (a1, db, h0), (a0, db, h0)], (0, 0, 1))        # floor
    F.quad(g, interior, [(a0, d_front, h1), (a1, d_front, h1), (a1, db, h1), (a0, db, h1)], (0, 0, -1))       # ceiling
    F.quad(g, interior, [(a0, d_front, h0), (a0, db, h0), (a0, db, h1), (a0, d_front, h1)], (1, 0, 0))        # side walls
    F.quad(g, interior, [(a1, d_front, h0), (a1, db, h0), (a1, db, h1), (a1, d_front, h1)], (-1, 0, 0))
    F.pane(g, (style, glow), a0, a1, db, h0, h1, bays=bays, key=key, lit=lit)                                # back wall
    if ceiling_line:
        F.quad(gl, interior, [(a0, db + 0.015, h1 - 0.16), (a1, db + 0.015, h1 - 0.16), (a1, db + 0.015, h1 - 0.09),
                              (a0, db + 0.015, h1 - 0.09)], (0, 1, 0))
    if props:
        bw = (a1 - a0) / bays
        for b in range(bays):
            _display_props(F, gl, a0 + b * bw + 0.08, a0 + (b + 1) * bw - 0.08, h0, d_front - 0.12, db + 0.1,
                           seed_of((key, b, "props")), props, interior)


def room_box(T, a0, a1, h0, h1, y, z=0.0, facing="s", M=None, front=SHOP_REVEAL, depth=SHOP_ROOM, style="window:shop",
             glow="ffd9a0", bays=1, props=3, key=None, lit=None, interior=INTERIOR):
    """Shallow room behind an opening in the wall plane `y`: five inward faces (floor, ceiling, two
    side walls in the dark `interior` material, and the lit `window:*` material on the back wall, so
    the shader's fake room continues the real depth), a ceiling line across the back wall, and
    `props` (2 to 4) silhouette props per bay standing on the floor (Laptop and Ultra).
    T              a K.Tiered (or anything with ["mobile"] and ["laptop"] Geos)
    a0, a1         the opening along the wall (world X; local X when M is given)
    h0, h1         floor and ceiling of the box, metres above z
    front, depth   where the box starts behind the wall plane (the reveal) and how deep it is:
                   0.9 m for shop displays, 0.5 m for upper rooms
    Every tier gets the box and the pane (10 triangles); the line and props are Laptop."""
    F = _Face(y, z, facing, M)
    _room(F, T, a0, a1, h0, h1, -front, depth, style, glow, bays, key if key is not None else (a0, a1, h0, y), lit, interior, props)
    F.flush()


def _window(F, T, a0, a1, h0, h1, body, trim, glow, style, reveal, room, lites, key, lit, far, interior, glass, curtains=True):
    g, gl = T["mobile"], T["laptop"]
    rv = reveal
    F.quad(g, body, [(a0, 0, h0), (a0, -rv, h0), (a0, -rv, h1), (a0, 0, h1)], (1, 0, 0))                      # jambs
    F.quad(g, body, [(a1, 0, h0), (a1, -rv, h0), (a1, -rv, h1), (a1, 0, h1)], (-1, 0, 0))
    F.quad(g, body, [(a0, 0, h1), (a1, 0, h1), (a1, -rv, h1), (a0, -rv, h1)], (0, 0, -1))                     # head
    # sloped sill, 0.06 proud, with a drip face
    s0, s1 = a0 - 0.04, a1 + 0.04
    F.quad(g, trim, [(s0, 0.06, h0 - 0.005), (s1, 0.06, h0 - 0.005), (a1, -rv, h0 + 0.035), (a0, -rv, h0 + 0.035)], (0, 0.3, 1))
    F.quad(g, trim, [(s0, 0.06, h0 - 0.065), (s1, 0.06, h0 - 0.065), (s1, 0.06, h0 - 0.005), (s0, 0.06, h0 - 0.005)], (0, 1, 0))
    if far or not room:
        F.pane(g, (style, glow), a0, a1, -rv, h0 + 0.035, h1, bays=1, key=key, lit=lit)
        return
    _room(F, T, a0, a1, h0 + 0.035, h1, -rv, room, style, glow, 1, key, lit, interior, 0)
    # Laptop: glass, sash frame and bars, head trim, sill underside and ends, curtains
    zb = h0 + 0.035
    F.quad(gl, glass, [(a0, -rv, zb), (a1, -rv, zb), (a1, -rv, h1), (a0, -rv, h1)], (0, 1, 0))
    df = -rv + 0.02
    F.quad(gl, trim, [(a0, df, zb), (a0 + 0.05, df, zb), (a0 + 0.05, df, h1), (a0, df, h1)], (0, 1, 0))
    F.quad(gl, trim, [(a1 - 0.05, df, zb), (a1, df, zb), (a1, df, h1), (a1 - 0.05, df, h1)], (0, 1, 0))
    F.quad(gl, trim, [(a0 + 0.05, df, h1 - 0.05), (a1 - 0.05, df, h1 - 0.05), (a1 - 0.05, df, h1), (a0 + 0.05, df, h1)], (0, 1, 0))
    F.quad(gl, trim, [(a0 + 0.05, df, zb), (a1 - 0.05, df, zb), (a1 - 0.05, df, zb + 0.07), (a0 + 0.05, df, zb + 0.07)], (0, 1, 0))
    cols, rows = lites
    for i in range(1, cols):
        x = a0 + (a1 - a0) * i / cols
        F.quad(gl, trim, [(x - 0.015, df + 0.005, zb + 0.07), (x + 0.015, df + 0.005, zb + 0.07), (x + 0.015, df + 0.005, h1 - 0.05),
                          (x - 0.015, df + 0.005, h1 - 0.05)], (0, 1, 0))
    for j in range(1, rows):
        hh = zb + (h1 - zb) * j / rows
        F.quad(gl, trim, [(a0 + 0.05, df + 0.005, hh - 0.02), (a1 - 0.05, df + 0.005, hh - 0.02), (a1 - 0.05, df + 0.005, hh + 0.02),
                          (a0 + 0.05, df + 0.005, hh + 0.02)], (0, 1, 0))
    F.box(gl, trim, a0 - 0.07, a1 + 0.07, 0.012, 0.05, h1 + 0.012, h1 + 0.13, "ftu")
    F.quad(gl, trim, [(s0, 0.0, h0 - 0.065), (s1, 0.0, h0 - 0.065), (s1, 0.06, h0 - 0.065), (s0, 0.06, h0 - 0.065)], (0, 0, -1))
    if curtains:
        cw = (a1 - a0) * (0.18 + 0.1 * _hash(seed_of(key), 1, 2, 3))
        dc = -rv - 0.07
        F.quad(gl, interior, [(a0, dc, zb), (a0 + cw, dc, zb), (a0 + cw * 0.7, dc, h1), (a0, dc, h1)], (0, 1, 0))
        F.quad(gl, interior, [(a1 - cw, dc, zb), (a1, dc, zb), (a1, dc, h1), (a1 - cw * 0.7, dc, h1)], (0, 1, 0))


def window_module(T, a0, a1, h0, h1, y, z=0.0, facing="s", M=None, body=("paintedTimber", "8a9a8a"),
                  trim=("paintedTimber", "e8dcc4"), glow="ffd9a0", style="window:room", reveal=WINDOW_REVEAL, room=UPPER_ROOM,
                  lites=(2, 2), key=None, lit=None, far=False, interior=INTERIOR, glass="glass", curtains=True):
    """One window set into the wall plane `y`: the opening a0..a1 (along the wall), h0..h1 (above z)
    must be a real hole in the wall the caller builds (facade() does both).
    Every tier: jamb and head reveals `reveal` deep (0.15 to 0.20 m) in the `body` material, a
    sloped sill 0.06 m proud, and a room box `room` deep (0.5 m) with the lit `style` material on
    its back wall. 22 triangles.
    Laptop and Ultra add: glass on the inner plane, sash frame and bars as geometry (`lites` =
    columns, rows), head trim, the sill's underside, curtains and a ceiling line. About 50 in all.
    far=True (buildings beyond 40 m) or room=None: reveal, sill and the lit pane on the inner
    plane only, the same on every tier. 12 triangles.
    lit   None: the shader decides (about three rooms in ten are dark); True / False forces it.
    key   any hashable naming this window, so windows built in one local frame and placed by M
          still get different rooms."""
    F = _Face(y, z, facing, M)
    _window(F, T, a0, a1, h0, h1, body, trim, glow, style, reveal, room, lites,
            key if key is not None else (round(a0, 2), round(h0, 2), round(y, 2)), lit, far, interior, glass, curtains)
    F.flush()


def _shop_depths(avail):
    """Reveal, display room depth and door recess that fit in `avail` metres behind the shop's front
    plane: the full 0.18 / 0.9 / 0.6 m from 1.15 m up, shallower in step below that."""
    rv = SHOP_REVEAL if avail >= 0.6 else 0.12
    room = max(0.1, min(SHOP_ROOM, avail - rv - 0.05))
    rec = max(0.15, min(DOOR_RECESS, avail - 0.05))
    return rv, room, rec


def _shop(F, T, x0, x1, height, body, trim, base, glow, door, sign, awning, bays, door_at, style, key, far=False,
          interior=INTERIOR, glass="glass", iron=INTERIOR, avail=FACADE_BACK):
    """Shop ground floor in the wall frame of F. Returns (door span or None, list of display spans)."""
    g, gl = T["mobile"], T["laptop"]
    W = x1 - x0
    riser, head = 0.55, min(2.75, height - 0.6)
    rv, room_d, rec = _shop_depths(avail)
    pil, post = 0.22, 0.09
    door_w = 1.05 if door_at is not None else 0.0
    n = bays if bays is not None else max(1, int(round((W - door_w) / 2.2)))
    fascia = sign or body

    # frame: pilasters at both ends, transom band, fascia sign band, cornice 0.25 proud
    F.box(g, trim, x0, x0 + pil, 0.0, 0.1, -0.03, head + 0.28, "flr")
    F.box(g, trim, x1 - pil, x1, 0.0, 0.1, -0.03, head + 0.28, "flr")
    F.box(g, trim, x0 + pil, x1 - pil, 0.0, 0.085, head, head + 0.28, "f")
    F.box(g, fascia, x0, x1, 0.0, 0.07, head + 0.28, height - 0.16, "flr")
    F.box(g, trim, x0 - 0.05, x1 + 0.05, 0.0, 0.25, height - 0.16, height, "flrtu")
    if not far:
        F.box(gl, trim, x0, x1, 0.0, 0.12, height - 0.24, height - 0.16, "fu")                # bed mould under the cornice

    spans, dspan = [], None
    if door_at is not None:
        dc = x0 + pil + (W - 2 * pil - door_w) * door_at + door_w / 2
        d0, d1 = dc - door_w / 2, dc + door_w / 2
        dspan = (d0, d1)
        spans = [(x0 + pil, d0 - post), (d1 + post, x1 - pil)]
        for pa, pb in ((d0 - post, d0), (d1, d1 + post)):
            F.box(g, trim, pa, pb, 0.0, 0.09, -0.03, head, "flr")
        # recess (0.6 m deep at full depth): floor, side walls, soffit, leaf and transom light at the back
        F.quad(g, base, [(d0, 0.1, 0.02), (d1, 0.1, 0.02), (d1, -rec, 0.02), (d0, -rec, 0.02)], (0, 0, 1))
        F.quad(g, base, [(d0, 0.1, -0.03), (d1, 0.1, -0.03), (d1, 0.1, 0.02), (d0, 0.1, 0.02)], (0, 1, 0))
        F.quad(g, trim, [(d0, 0, 0.02), (d0, -rec, 0.02), (d0, -rec, head), (d0, 0, head)], (1, 0, 0))
        F.quad(g, trim, [(d1, 0, 0.02), (d1, -rec, 0.02), (d1, -rec, head), (d1, 0, head)], (-1, 0, 0))
        F.quad(g, trim, [(d0, 0, head), (d1, 0, head), (d1, -rec, head), (d0, -rec, head)], (0, 0, -1))
        F.quad(g, door, [(d0, -rec, 0.02), (d1, -rec, 0.02), (d1, -rec, 2.1), (d0, -rec, 2.1)], (0, 1, 0))
        F.box(g, trim, d0, d1, -rec, -rec + 0.03, 2.1, 2.14, "fu")
        F.pane(g, ("window:frost", glow), d0, d1, -rec, 2.14, head, bays=1, key=(key, "transom"))
        F.pane(g, ("window:frost", glow), d0 + 0.14, d1 - 0.14, -rec + 0.014, 1.15, 1.95, bays=1, key=(key, "doorlight"))
        if not far:
            F.box(gl, interior, d1 - 0.17, d1 - 0.13, -rec, -rec + 0.05, 1.0, 1.1, "flrtu")    # handle (dark, no new material)
    else:
        spans = [(x0 + pil, x1 - pil)]
    spans = [s for s in spans if s[1] - s[0] > 0.5]
    total = sum(b - a for a, b in spans) or 1.0

    # stall riser 0.06 proud; its top is the sloped display sill
    for a, b in spans:
        F.box(g, base, a, b, 0.0, 0.06, -0.03, riser, "f")
        F.quad(g, base, [(a, 0.06, riser), (b, 0.06, riser), (b, -rv, riser + 0.03), (a, -rv, riser + 0.03)], (0, 0.2, 1))
    hf = riser + 0.03
    for si, (a, b) in enumerate(spans):
        k = max(1, int(round(n * (b - a) / total)))
        bw = (b - a) / k
        skey = (key, si)
        # reveal: jambs and soffit back to the glass line
        F.quad(g, trim, [(a, 0, riser), (a, -rv, hf), (a, -rv, head), (a, 0, head)], (1, 0, 0))
        F.quad(g, trim, [(b, 0, riser), (b, -rv, hf), (b, -rv, head), (b, 0, head)], (-1, 0, 0))
        F.quad(g, trim, [(a, 0, head), (b, 0, head), (b, -rv, head), (a, -rv, head)], (0, 0, -1))
        if far:
            F.pane(g, (style, glow), a, b, -rv, hf, head, bays=k, key=skey)
        else:
            _room(F, T, a, b, hf, head, -rv, room_d, style, glow, k, skey, None, interior, props=3 if room_d >= 0.5 else 0)
            F.quad(gl, glass, [(a, -rv, hf), (b, -rv, hf), (b, -rv, head), (a, -rv, head)], (0, 1, 0))
            F.box(gl, trim, a, b, -rv + 0.012, -rv + 0.05, head - 0.5, head - 0.44, "ftu")                    # transom bar
        for i in range(1, k):                                                                                  # mullions
            xm = a + i * bw
            F.box(g, trim, xm - 0.035, xm + 0.035, -rv - 0.012, 0.03, riser + 0.01, head, "flr")
    if awning is not None:
        zt, drop, out = head + 0.22, 0.55, 1.35
        F.quad(g, awning, [(x0 + 0.1, 0.1, zt), (x1 - 0.1, 0.1, zt), (x1 - 0.1, out, zt - drop), (x0 + 0.1, out, zt - drop)], (0, 0.3, 1))
        F.quad(g, awning, [(x0 + 0.1, 0.1, zt - 0.03), (x1 - 0.1, 0.1, zt - 0.03), (x1 - 0.1, out, zt - drop - 0.03),
                           (x0 + 0.1, out, zt - drop - 0.03)], (0, -0.3, -1))
        # valance: a hanging front strip and side cheeks (seen from both sides) and, on Laptop, iron arms
        for face in (1, -1):
            F.quad(g, awning, [(x0 + 0.1, out + 0.012 * face, zt - drop - 0.26), (x1 - 0.1, out + 0.012 * face, zt - drop - 0.26),
                               (x1 - 0.1, out + 0.012 * face, zt - drop), (x0 + 0.1, out + 0.012 * face, zt - drop)], (0, face, 0))
        for xa, face in ((x0 + 0.1, -1), (x1 - 0.1, 1)):
            for fc in (1, -1):
                F.quad(g, awning, [(xa + 0.012 * face * fc, 0.1, zt), (xa + 0.012 * face * fc, out, zt - drop),
                                    (xa + 0.012 * face * fc, out, zt - drop - 0.26)], (face * fc, 0, 0))
        arms = 0 if far else max(2, int(round(W / 2.6)) + 1)
        for i in range(arms):
            xa = x0 + 0.18 + (W - 0.36) * i / (arms - 1)
            F.rod(gl, iron, (xa, 0.1, zt - 0.75), (xa, out - 0.05, zt - drop - 0.02), 0.012)
    return dspan, spans


def shopfront(name, x0, x1, y, z, facing="s", height=3.4, depth=0.35, body=("paintedTimber", "6a4a3a"),
              trim=("paintedTimber", "e8dcc4"), base=("paving", "8d887e"), glow="ffd9a0", door=("varnishedWood", "4a3626"),
              sign=None, awning=None, bays=None, door_at=0.5, style="window:shop", collide=True, M=None, inset=0.0,
              far=False, closed=True):
    """A shop ground floor between x0 and x1 against the wall plane `y`, front facing 's' (-Y) or
    'n' (+Y), with real depth (spec A4): stone stall riser whose top is the sloped display sill,
    plate glass in a reveal, a display room behind each run of windows (floor, dark walls, the lit
    `style` material on its back wall, silhouette props), mullions, a transom bar, a door recess
    with the leaf and its transom light at the back, pilasters, a fascia sign band, a cornice 0.25 m
    proud, and an optional awning with a valance and iron arms.

    Where the depth comes from
    depth   how far the shop's front plane stands in FRONT of the wall plane `y` (default 0.35 m)
    inset   how far the shop may reach BEHIND the wall plane (default 0)
    The old call (depth 0.35, no inset) still works against a building whose body face lies on the
    wall plane: the shop becomes a timber front 0.35 m proud with a 0.12 m reveal, a display 0.18 m
    deep and a door recess 0.3 m deep. That is the compatible look, not the target.
    The target look is `depth=0.0, inset=O.FACADE_BACK` (1.15 m): reveal 0.18 m, display rooms
    0.9 m deep with two to four props a bay, door recess 0.6 m. The building body behind must then
    start 1.15 m behind `y` across the shop (no body face on the wall plane).
    `closed` adds end returns and a lid from the front plane back to the end of the depth.

    Geometry is authored against a wall running along X. For a street that runs along Y, pass `M`
    (a 4x4 that carries this local frame into place); the collision is then yours to add.
    bays      number of display windows (default one per about 2.2 m)
    door_at   0..1 position of the door along the front, or None for no door
    sign      material of the fascia board (default: `body`); awning = cloth material or None
    far       True for a shop more than 40 m from any walkable support: reveals and lit panes only
    Tiers: Mobile gets everything but glass, props, bars and awning arms (about 45 triangles a bay);
    Laptop and Ultra about 135 a bay at full depth.
    Collision (no M): COL_<name> and COL_<name>_b, slabs from 0.12 m in front of the shop's front
    plane to the back of its depth, either side of the door, and COL_<name>_recess across the back
    of the recess, so the recess can be walked into and no further. Without a door: one COL_<name>
    slab. With collide=False the caller owns the wall's solid; the shop still emits these solids
    for the part that stands in FRONT of the wall plane (depth > 0.15), and nothing when depth is 0."""
    sg = -1.0 if facing == "s" else 1.0
    avail = max(0.25, depth + inset)
    T = K.Tiered(name)
    F = _Face(y + sg * depth, z, facing, M)
    dspan, _ = _shop(F, T, x0, x1, height, body, trim, base, glow, door, sign, awning, bays, door_at, style, name, far,
                     avail=avail)
    if closed:
        g = T["mobile"]
        F.quad(g, body, [(x0, 0, -0.03), (x0, -avail, -0.03), (x0, -avail, height), (x0, 0, height)], (-1, 0, 0))
        F.quad(g, body, [(x1, 0, -0.03), (x1, -avail, -0.03), (x1, -avail, height), (x1, 0, height)], (1, 0, 0))
        F.quad(g, body, [(x0, 0, height), (x1, 0, height), (x1, -avail, height), (x0, -avail, height)], (0, 0, 1))
    F.flush()
    if M is None:
        if collide:
            _facade_col(name, F, x0, x1, 0.0, height, dspan, back=avail, recess=_shop_depths(avail)[2])
        elif depth > 0.15:
            # the caller owns the wall's solid, which stops at the wall plane and cannot know that the
            # shop now stands in front of it: without these the eye could pass through the glass
            _facade_col(name, F, x0, x1, 0.0, height, dspan, back=depth, recess=min(_shop_depths(avail)[2], depth - 0.02))
    return T.finish(collide=False)


def _shopfront(T, x0, x1, y, z, facing, height, depth, body, trim, base, glow, door, sign, awning, bays, door_at, style, M,
               key=None, inset=0.0):
    """Old internal entry, kept for level parts that build several shops into one Tiered (same
    depth and inset rule as shopfront; no collision, no end returns)."""
    F = _Face(y + (-1.0 if facing == "s" else 1.0) * depth, z, facing, M)
    _shop(F, T, x0, x1, height, body, trim, base, glow, door, sign, awning, bays, door_at, style, key,
          avail=max(0.25, depth + inset))
    F.flush()


def _facade_col(name, F, x0, x1, h0, h1, dspan, back=FACADE_BACK, recess=DOOR_RECESS):
    """Solids for a facade: slabs from 0.12 m in front of the front plane to `back` behind it,
    split round a door recess, plus a blocker `<name>_recess` across the back of the recess."""
    def slab(nm, a0, a1, d0, d1):
        ya, yb = sorted((F.y + F.sg * d0, F.y + F.sg * d1))
        K.col_box(nm, a0, ya, F.z + h0, a1, yb, F.z + h1)

    if dspan is None:
        slab(name, x0, x1, -back, 0.12)
        return
    slab(name, x0, dspan[0], -back, 0.12)
    slab(f"{name}_b", dspan[1], x1, -back, 0.12)
    slab(f"{name}_recess", dspan[0], dspan[1], -max(back, recess + 0.1), -recess)


def facade(name, x0, x1, y, z, storeys=2, style="brick", M=None, facing="s", ground="shop", ground_h=3.4, storey_h=3.2,
           bays=None, window=(1.1, 1.75), sill_h=0.8, body=None, trim=None, base=None, glow="ffd9a0", lit=None,
           cornice=0.35, parapet=0.7, pilaster=(0.32, 0.12), pilaster_every=None, awning=None, door_at=0.5, sign=None,
           door=("varnishedWood", "4a3626"), shop_style="window:shop", shop_bays=None, far=False, collide=True):
    """A building front with real depth on the wall plane `y`, from x0 to x1, foot at z, facing
    's' (-Y) or 'n' (+Y); pass `M` for a wall that does not run along X (collision is then yours).

    storeys     floors including the ground floor
    style       "brick" | "stucco" | "stone" | "siding": default body, trim and base materials (see
                facade_style). "siding" is the lapped-timber look: a 0.25 m skirt board and 0.14 m
                corner boards instead of the base course and pilasters, and the `siding` material
                kind as soon as the kit has it (paintedTimber until then).
    ground      "shop" (a shopfront, see shopfront()), "windows" (a base course 0.6 m high and
                0.08 m proud, then windows like the floors above) or "blank" (base course and wall)
    ground_h, storey_h   height of the ground floor and of each upper floor
    bays        windows per upper floor (default one per about 2.4 m); `window` = (width, height),
                `sill_h` = sill above the floor line
    pilaster    (width, projection) of the pilasters at both ends and after every `pilaster_every`
                bays (None: ends only); projection 0.10 to 0.15 m
    cornice     projection of the top cornice, 0.25 to 0.45 m; `parapet` = wall height above it
    lit         None: the window shader decides per room; True / False forces every upper room
    far         True beyond 40 m from any walkable support: reveals and lit panes only, no room
                boxes, no Laptop detail (the same triangles on every tier)
    awning, door_at, sign, door, shop_style, shop_bays   passed to the shopfront when ground == "shop"

    What is built: the wall with true openings (wall faces round every window, nothing across it),
    reveals, sloped sills, room boxes (window_module / room_box), string courses, pilasters, the
    cornice with a bed mould, the parapet with a coping, and end returns and a lid reaching
    FACADE_BACK = 1.15 m behind the wall plane. The building body behind must start there: no body
    face may lie on the wall plane.
    Collision (collide and no M): COL_<name> (and _b, _recess round a shop door) over the full height.
    Returns the objects built."""
    mats = facade_style(style)
    body, trim, base = body or mats["body"], trim or mats["trim"], base or mats["base"]
    if ground not in ("shop", "windows", "blank"):
        raise ValueError(f"sotgg_outdoor: unknown facade ground {ground!r}")
    T = K.Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    F = _Face(y, z, facing, M)
    W = x1 - x0
    top = ground_h + (storeys - 1) * storey_h
    siding = style == "siding"
    pw, pd = pilaster
    if siding:
        pw, pd = 0.14, 0.03
    n = bays if bays is not None else max(1, int(round(W / 2.4)))
    ww, wh = window
    inner0, inner1 = x0 + pw, x1 - pw
    cell = (inner1 - inner0) / n

    def wall_row(h0, h1, holes):
        """Wall faces between h0 and h1 with `holes` [(a0, a1, hs, hh)] left open."""
        if not holes:
            F.quad(g, body, [(x0, 0, h0), (x1, 0, h0), (x1, 0, h1), (x0, 0, h1)], (0, 1, 0))
            return
        hs, hh = holes[0][2], holes[0][3]
        if hs > h0:
            F.quad(g, body, [(x0, 0, h0), (x1, 0, h0), (x1, 0, hs), (x0, 0, hs)], (0, 1, 0))
        if hh < h1:
            F.quad(g, body, [(x0, 0, hh), (x1, 0, hh), (x1, 0, h1), (x0, 0, h1)], (0, 1, 0))
        edges = [x0] + [v for hole in holes for v in (hole[0], hole[1])] + [x1]
        for i in range(0, len(edges), 2):
            if edges[i + 1] - edges[i] > 1e-4:
                F.quad(g, body, [(edges[i], 0, hs), (edges[i + 1], 0, hs), (edges[i + 1], 0, hh), (edges[i], 0, hh)], (0, 1, 0))

    def windows(floor_h, floor_i):
        holes = []
        for b in range(n):
            cx = inner0 + cell * (b + 0.5)
            holes.append((cx - ww / 2, cx + ww / 2, floor_h + sill_h, floor_h + sill_h + wh))
        for b, (a0, a1, hs, hh) in enumerate(holes):
            _window(F, T, a0, a1, hs, hh, body, trim, glow, "window:room", WINDOW_REVEAL, UPPER_ROOM, (2, 2),
                    (name, floor_i, b), lit, far, INTERIOR, "glass")
        return holes

    # ground floor
    dspan = None
    if ground == "shop":
        dspan, _ = _shop(F, T, x0, x1, ground_h, body, trim, base, glow, door, sign, awning, shop_bays, door_at, shop_style, name, far)
    else:
        holes = windows(0.0, 0) if ground == "windows" else []
        wall_row(-0.03, ground_h, holes)
        if siding:
            F.box(g, base, x0, x1, 0.0, 0.03, -0.03, 0.25, "ft")
        else:
            F.box(g, base, x0 - 0.02, x1 + 0.02, 0.0, 0.08, -0.03, 0.6, "flrt")
    # upper floors
    for i in range(1, storeys):
        fh = ground_h + (i - 1) * storey_h
        wall_row(fh, fh + storey_h, windows(fh, i))
        if not far and not (i == 1 and ground == "shop"):
            F.box(gl, trim, x0, x1, 0.0, 0.05, fh - 0.06, fh + 0.06, "ftu")                    # string course
    # pilasters or corner boards over the upper floors (and the ground floor when it is not a shop)
    p_h0 = ground_h if ground == "shop" else (0.25 if siding else 0.6)
    stops = [x0, x1 - pw]
    if pilaster_every and not siding:
        stops += [inner0 + cell * b - pw / 2 for b in range(pilaster_every, n, pilaster_every)]
    if top > p_h0 + 0.1:
        for a in stops:
            F.box(g, trim, a, a + pw, 0.0, pd, p_h0, top - 0.02, "flr")
    # cornice, bed mould, parapet and coping
    F.box(g, trim, x0 - cornice * 0.4, x1 + cornice * 0.4, 0.0, cornice, top, top + 0.26, "flrtu")
    if not far:
        F.box(gl, trim, x0 - 0.04, x1 + 0.04, 0.0, cornice * 0.5, top - 0.16, top, "flru")
        for a in stops:                                                                        # brackets over the pilasters
            F.box(gl, trim, a + 0.04, a + pw - 0.04, 0.0, cornice * 0.8, top - 0.34, top - 0.16, "flru")
    ptop = top + 0.26 + parapet
    if parapet > 0.0:
        F.quad(g, body, [(x0, 0, top + 0.26), (x1, 0, top + 0.26), (x1, 0, ptop), (x0, 0, ptop)], (0, 1, 0))
        F.box(g, trim, x0 - 0.03, x1 + 0.03, -0.2, 0.05, ptop, ptop + 0.08, "flrtu")
    # end returns and lid, back to the line the building body starts on
    lid = ptop if parapet > 0.0 else top + 0.26
    F.quad(g, body, [(x0, 0, -0.03), (x0, -FACADE_BACK, -0.03), (x0, -FACADE_BACK, lid), (x0, 0, lid)], (-1, 0, 0))
    F.quad(g, body, [(x1, 0, -0.03), (x1, -FACADE_BACK, -0.03), (x1, -FACADE_BACK, lid), (x1, 0, lid)], (1, 0, 0))
    F.quad(g, body, [(x0, -0.2, lid), (x1, -0.2, lid), (x1, -FACADE_BACK, lid), (x0, -FACADE_BACK, lid)], (0, 0, 1))
    F.flush()
    if collide and M is None:
        _facade_col(name, F, x0, x1, 0.0, lid, dspan)
    return T.finish(collide=False)


COST_PIECES = [
    ("shopfront 3 bays 8.4 m, door, awning, full depth",
     lambda: shopfront("s", 0, 8.4, 0, 0, awning=("velvet", "6a3040"), bays=3, depth=0.0, inset=FACADE_BACK)),
    ("shopfront 3 bays, old call (0.35 m proud, shallow)", lambda: shopfront("s", 0, 8.4, 0, 0, awning=("velvet", "6a3040"), bays=3)),
    ("shopfront 3 bays, far", lambda: shopfront("s", 0, 8.4, 0, 0, bays=3, far=True)),
    ("window_module (upper window)", lambda: _cost_window(False)),
    ("window_module, far", lambda: _cost_window(True)),
    ("facade 12 m, shop + 2 upper floors of 5 windows", lambda: facade("f", 0, 12, 0, 0, storeys=3, awning=("velvet", "6a3040"))),
    ("facade 12 m, same, far", lambda: facade("f", 0, 12, 0, 0, storeys=3, far=True)),
    ("facade 12 m siding, windows ground + 1 upper", lambda: facade("f", 0, 12, 0, 0, storeys=2, style="siding", ground="windows")),
]


def _cost_window(far):
    T = K.Tiered("w")
    window_module(T, 0, 1.1, 1.0, 2.75, 0, far=far)
    T.finish(collide=False)
