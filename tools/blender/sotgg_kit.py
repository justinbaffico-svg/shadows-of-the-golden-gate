"""sotgg_kit: Blender 5.2 authoring kit for Shadows of the Golden Gate levels.

Contract: docs/specs/phase2-level-pipeline.md (sections 2, 3, 4, 6, 8).

Authoring is Blender Z-up, metres. Every builder writes geometry straight into world
space through bmesh (no operators, no add-ons, no randomness), so a level script is
deterministic and idempotent: `reset_scene()` then build, then `export_level()`.

Conventions used by every builder
- Facing: 'n' = +Y, 's' = -Y, 'e' = +X, 'w' = -X (Blender axes). A wall-mounted builder's
  `at` is the point on the wall face at floor height; its front faces `facing`.
- Materials: pass a kind string ("varnishedWood"), a (kind, "rrggbb") tuple, "glass",
  "emissive:rrggbb", ("lamp", "rrggbb") for lamp glass that is dim by day, ("window:shop" |
  "window:room" | "window:frost", "rrggbb") for lit panes (build those with sotgg_outdoor.lit_pane),
  or a bpy Material.
- Tiers: geometry tagged "laptop" or "ultra" is hidden below that tier by the engine.
"""

import contextlib
import json
import math
import os
import re
import subprocess

import bmesh
import bpy
from mathutils import Matrix, Vector

KIT_VERSION = 5   # 5: lamp bake (_LAMP attribute, face splitting, bake= on lights, bake_source) (docs/11 A1)
                  # 4: vertex colour (COLOR_0), uv_cylinder, quantized glb attributes (docs/11 A1/A2)
REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
PREVIEW_DIR = os.path.join(REPO_ROOT, "tools", "blender", "_previews")

MARKER_PREFIXES = ("NAV_", "COL_", "ZONE_", "ORIGIN_", "SPAWN_", "HOT_", "CAM_", "LIGHT_", "BAKE_")
TIERS = ("mobile", "laptop", "ultra")
SMOOTH_ANGLE = math.radians(40.0)
STEP_MAX = 0.30
STEP_MIN_EDGE = 0.30
EPS = 1e-4

# Placeholder base colours mirror src/scenes/shared/texture-gen.ts so previews read right.
PBR_KINDS = {
    "varnishedWood": ("5a2a16", 0.38, 0.0),
    "woodFloor": ("6a3a1e", 0.48, 0.0),
    "wallpaper": ("7a4a3a", 0.70, 0.0),
    "plaster": ("cdbfae", 0.88, 0.0),
    "redBrick": ("8a3b2a", 0.86, 0.0),
    "brass": ("c9a043", 0.30, 1.0),
    "wroughtIron": ("3a3634", 0.60, 0.8),
    "pierPlanks": ("8a7660", 0.86, 0.0),
    "concrete": ("8c8a85", 0.90, 0.0),
    "paintedTimber": ("e8dcc4", 0.58, 0.0),
    "rug": ("7a2e2e", 0.95, 0.0),
    "rock": ("7e7a72", 0.92, 0.0),
    "foliage": ("4e6a3a", 0.9, 0.0),
    "copper": ("a8653a", 0.4, 1.0),
    # kinds added for the prop library (sotgg_props); names fixed by the material contract
    "bookSpines": ("6a3a2a", 0.8, 0.0),         # explicit UVs: U metres along the shelf, V 0..1 = one row
    "paintingLandscape": ("7a7a52", 0.7, 0.0),  # explicit UVs 0..1 across the canvas
    "paintingPortrait": ("4a3a30", 0.7, 0.0),
    "paintingSeascape": ("5a6a7a", 0.7, 0.0),
    "leather": ("5a3020", 0.55, 0.0),
    "velvet": ("6a2a3a", 0.85, 0.0),
    "linen": ("e2dccc", 0.9, 0.0),
    "porcelain": ("eeeae0", 0.25, 0.0),
    "castIron": ("2a2826", 0.7, 0.6),
    "tile": ("d8d2c4", 0.35, 0.0),
    "sootBrick": ("4a3a32", 0.9, 0.0),
    "grass": ("5a7040", 0.95, 0.0),
    "sand": ("c2b088", 0.95, 0.0),
    "asphalt": ("3a3a3c", 0.9, 0.0),
    "stucco": ("cfc4ae", 0.9, 0.0),
    "rustedSteel": ("7a4a2e", 0.8, 0.5),
    # Phase 4c outdoor kinds
    "bark": ("5a4a3c", 0.94, 0.0),
    "paving": ("8d887e", 0.88, 0.0),
    "foliageCard": ("4e6a3a", 0.82, 0.0),       # explicit UVs 0..1 across one leaf-spray quad (alpha cutout in the engine)
    "siding": ("8a9a8a", 0.62, 0.0),            # horizontal lap siding, 0.15 m laps (texture-gen.ts, docs/11 A4)
    "carPaint": ("ece9e2", 0.30, 0.0),          # glossy vehicle paint, no grain (texture-gen.ts, docs/13 Wayfarer)
}
# kinds whose texture is laid out by explicit UVs (not the world cube projection)
EXPLICIT_UV_KINDS = ("bookSpines", "paintingLandscape", "paintingPortrait", "paintingSeascape")
COLOR_LAYER = "Col"   # corner byte colour attribute -> glTF COLOR_0 (8 bit normalised RGBA)
COLOR_ATTR = COLOR_LAYER   # the name sotgg_outdoor.paint() writes to (it reads K.COLOR_ATTR)
_WHITE = (1.0, 1.0, 1.0, 1.0)
WINDOW_STYLES = ("shop", "room", "frost")

FACING_YAW = {"n": 0.0, "w": math.pi / 2, "s": math.pi, "e": -math.pi / 2}

# visibility chunks (spec v1.1 section 4 `chunks`, section 5 rule 6a)
_CHUNK_STACK = []
_CHUNKS = {}  # chunk_id -> list of zone ids, in declaration order


@contextlib.contextmanager
def chunk(chunk_id, visible_from_zones):
    """Everything built inside belongs to visibility chunk `chunk_id`, rendered on Mobile and
    Laptop only while the player is in one of `visible_from_zones` (Ultra renders every chunk).
    export_level joins static meshes by (chunk, material, tier). Re-entering a chunk id extends it;
    its zone list must then be identical (or omitted as None)."""
    if not re.fullmatch(r"[a-z0-9_]+", chunk_id):
        raise ValueError(f"sotgg_kit: chunk id {chunk_id!r} must be lowercase snake_case")
    zones = None if visible_from_zones is None else list(dict.fromkeys(visible_from_zones))
    if chunk_id in _CHUNKS:
        if zones is not None and zones != _CHUNKS[chunk_id]:
            raise ValueError(f"sotgg_kit: chunk {chunk_id!r} re-declared with different zones")
    else:
        if not zones:
            raise ValueError(f"sotgg_kit: chunk {chunk_id!r} needs at least one zone")
        _CHUNKS[chunk_id] = zones
    _CHUNK_STACK.append(chunk_id)
    try:
        yield chunk_id
    finally:
        _CHUNK_STACK.pop()


def current_chunk():
    return _CHUNK_STACK[-1] if _CHUNK_STACK else None


# ----------------------------------------------------------------------------- scene


def reset_scene():
    """Empty scene, metric units, kit collections. Safe to call repeatedly."""
    for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.lights,
                 bpy.data.cameras, bpy.data.curves, bpy.data.images, bpy.data.worlds):
        for item in list(coll):
            coll.remove(item)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"
    _CHUNK_STACK.clear()
    _CHUNKS.clear()
    _coll("RENDER")
    _coll("MARKERS")


def _coll(name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


def _link(obj, coll_name):
    _coll(coll_name).objects.link(obj)
    return obj


def _unique(name):
    if bpy.data.objects.get(name) is not None:
        raise ValueError(f"sotgg_kit: object name already used: {name!r}")
    if re.search(r"[\s\[\]\.:/]", name):
        raise ValueError(f"sotgg_kit: {name!r} contains characters three.js strips from node names")
    return name


def _is_marker(name):
    return name.startswith(MARKER_PREFIXES)


# ----------------------------------------------------------------------------- materials


def _srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def _linear_to_srgb(c):
    c = min(1.0, max(0.0, c))
    return c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1.0 / 2.4) - 0.055


def _col_enc(rgb):
    """Linear (r, g, b) -> the value stored in the byte colour layer (sRGB encoded, alpha 1). The glTF
    exporter decodes it again, so COLOR_0 holds the linear value."""
    return (_linear_to_srgb(rgb[0]), _linear_to_srgb(rgb[1]), _linear_to_srgb(rgb[2]), 1.0)


def _col_dec(stored):
    return (_srgb_to_linear(stored[0]), _srgb_to_linear(stored[1]), _srgb_to_linear(stored[2]))


def _hex_rgb(h):
    h = h.lower().lstrip("#")
    if not re.fullmatch(r"[0-9a-f]{6}", h):
        raise ValueError(f"sotgg_kit: bad hex colour {h!r}")
    return h, tuple(_srgb_to_linear(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4))


def mat(kind, tint=None):
    """Placeholder material `pbr:<kind>[:<rrggbb>]`, `glass`, `emissive:<rrggbb>`, `lamp:<rrggbb>`
    or `window:<style>:<rrggbb>`."""
    if kind == "glass":
        name, base, rough, metal = "glass", "dfe8e4", 0.05, 0.0
    elif kind == "emissive" or kind.startswith("emissive:"):
        hx = tint or (kind.split(":", 1)[1] if ":" in kind else "ffd9a0")
        hx, _ = _hex_rgb(hx)
        name, base, rough, metal = f"emissive:{hx}", hx, 0.5, 0.0
    elif kind == "lamp" or kind.startswith("lamp:"):
        hx = tint or (kind.split(":", 1)[1] if ":" in kind else "ffc98a")
        hx, _ = _hex_rgb(hx)
        name, base, rough, metal = f"lamp:{hx}", hx, 0.35, 0.0
    elif kind.startswith("window:"):
        parts = kind.split(":")
        if parts[1] not in WINDOW_STYLES:
            raise ValueError(f"sotgg_kit: unknown window style {parts[1]!r} (valid: {WINDOW_STYLES})")
        hx = tint or (parts[2] if len(parts) > 2 else "ffd9a0")
        hx, _ = _hex_rgb(hx)
        name, base, rough, metal = f"window:{parts[1]}:{hx}", hx, 0.1, 0.0
    else:
        if kind not in PBR_KINDS:
            raise ValueError(f"sotgg_kit: unknown material kind {kind!r}")
        base, rough, metal = PBR_KINDS[kind]
        name = f"pbr:{kind}"
        if tint:
            tint, _ = _hex_rgb(tint)
            name += f":{tint}"
            base = tint
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    m = bpy.data.materials.new(name)
    _, rgb = _hex_rgb(base)
    m.diffuse_color = (*rgb, 1.0)
    m.roughness = rough
    m.metallic = metal
    nodes = m.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if name == "glass":
        bsdf.inputs["Transmission Weight"].default_value = 1.0
        bsdf.inputs["Alpha"].default_value = 0.35
        m.diffuse_color = (*rgb, 0.35)
        m.surface_render_method = "BLENDED"
    if name.startswith(("emissive:", "lamp:", "window:")):
        bsdf.inputs["Emission Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 6.0 if not name.startswith("window:") else 2.5
    if kind in EXPLICIT_UV_KINDS:
        _preview_uv_texture(m, kind, bsdf)
    return m


def _preview_uv_texture(m, kind, bsdf):
    """Blender-preview stand-in for the UV-laid-out kinds (the engine supplies the real textures):
    spines = coloured stripes along U with a pale top band; paintings = sky-over-ground bands."""
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    el = ramp.color_ramp.elements
    if kind == "bookSpines":
        ramp.color_ramp.interpolation = "CONSTANT"
        cols = ("5a1f1b", "1f3a2e", "6b4a1e", "2b2f4a", "7a6a4a", "3a1f2a", "4a5a3a", "8a5a2a")
        el[0].position, el[0].color = 0.0, (*_hex_rgb(cols[0])[1], 1)
        el[1].position, el[1].color = 0.99, (*_hex_rgb(cols[-1])[1], 1)
        for i, c in enumerate(cols[1:-1]):
            e = el.new((i + 1) / len(cols))
            e.color = (*_hex_rgb(c)[1], 1)
        wave = nt.nodes.new("ShaderNodeMath")
        wave.operation = "FRACT"
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = 2.7          # ~22 spines per metre after the ramp's 8 colours
        nt.links.new(sep.outputs["X"], mul.inputs[0])
        nt.links.new(mul.outputs[0], wave.inputs[0])
        nt.links.new(wave.outputs[0], ramp.inputs["Fac"])
    else:
        sky, ground = {"paintingLandscape": ("b8c4c8", "5a6a3a"), "paintingSeascape": ("a8b8c8", "2a4a5a"),
                       "paintingPortrait": ("3a2a22", "6a4a3a")}[kind]
        # Blender V runs top-down here (the kit writes V flipped for the glb), so sky sits at low V
        el[0].position, el[0].color = 0.45, (*_hex_rgb(sky)[1], 1)
        el[1].position, el[1].color = 0.55, (*_hex_rgb(ground)[1], 1)
        nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])


def _m(spec):
    if isinstance(spec, bpy.types.Material):
        return spec
    if isinstance(spec, (tuple, list)):
        return mat(spec[0], spec[1] if len(spec) > 1 else None)
    if isinstance(spec, str) and spec.startswith("pbr:"):
        parts = spec.split(":")
        return mat(parts[1], parts[2] if len(parts) > 2 else None)
    return mat(spec)


# ----------------------------------------------------------------------------- frames


def frame(at, facing="n"):
    """Object frame: origin `at`, local +Y = front (facing), local +Z = up."""
    yaw = FACING_YAW[facing] if isinstance(facing, str) else math.radians(facing)
    return Matrix.Translation(Vector(at)) @ Matrix.Rotation(yaw, 4, "Z")


def _axes_frame(origin, xaxis, yaxis):
    o, x, y = Vector(origin), Vector(xaxis), Vector(yaxis)
    return Matrix(((x.x, y.x, 0.0, o.x), (x.y, y.y, 0.0, o.y), (x.z, y.z, 1.0, o.z), (0.0, 0.0, 0.0, 1.0)))


def _aabb(M, x0, y0, z0, x1, y1, z1):
    pts = [M @ Vector((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


# ----------------------------------------------------------------------------- pieces (temp bmesh)


def _p_box(x0, y0, z0, x1, y1, z1, bevel=0.0, segments=1, edges=None):
    """Box piece. `edges` limits the bevel: a set of face tags like {'+y'} (edges of that face)
    or {'v+y'} (vertical edges on that face)."""
    lo = Vector((min(x0, x1), min(y0, y1), min(z0, z1)))
    hi = Vector((max(x0, x1), max(y0, y1), max(z0, z1)))
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((lo.x if v.co.x < 0 else hi.x, lo.y if v.co.y < 0 else hi.y, lo.z if v.co.z < 0 else hi.z))
    if bevel > 0:
        dims = hi - lo
        off = min(bevel, 0.45 * min(dims))
        sel = []
        for e in bm.edges:
            a, b = e.verts[0].co, e.verts[1].co
            if edges is None:
                sel.append(e)
                continue
            for tag in edges:
                vertical_only = tag.startswith("v")
                t = tag[1:] if vertical_only else tag
                axis = "xyz".index(t[1])
                val = hi[axis] if t[0] == "+" else lo[axis]
                on_face = abs(a[axis] - val) < 1e-9 and abs(b[axis] - val) < 1e-9
                if on_face and (not vertical_only or abs(a.z - b.z) > 1e-9):
                    sel.append(e)
                    break
        if sel and off > 1e-5:
            bmesh.ops.bevel(bm, geom=sel, offset=off, offset_type="OFFSET", segments=segments,
                            profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


def _p_prism(poly, origin, A, B, E):
    """Polygon `poly` [(a, b)] in the plane origin + a*A + b*B, extruded by vector E."""
    pts = []
    for p in poly:
        if not pts or (abs(p[0] - pts[-1][0]) > 1e-7 or abs(p[1] - pts[-1][1]) > 1e-7):
            pts.append(p)
    if len(pts) > 2 and abs(pts[0][0] - pts[-1][0]) < 1e-7 and abs(pts[0][1] - pts[-1][1]) < 1e-7:
        pts.pop()
    o, A, B, E = Vector(origin), Vector(A), Vector(B), Vector(E)
    bm = bmesh.new()
    bot = [bm.verts.new(o + a * A + b * B) for a, b in pts]
    top = [bm.verts.new(v.co + E) for v in bot]
    bm.faces.new(bot)
    bm.faces.new(top)
    n = len(bot)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    return bm


def _p_lathe(profile, segments=12, phase=None):
    """Surface of revolution about local Z. profile = [(r, z)] bottom to top."""
    ph = math.pi / segments if phase is None else phase
    bm = bmesh.new()
    rings = []
    prev = None
    for r, z in profile:
        if prev is not None and abs(prev[0] - r) < 1e-7 and abs(prev[1] - z) < 1e-7:
            continue
        prev = (r, z)
        if r <= 1e-6:
            rings.append([bm.verts.new((0.0, 0.0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(ph + 2 * math.pi * i / segments),
                                        r * math.sin(ph + 2 * math.pi * i / segments), z))
                          for i in range(segments)])
    for ra, rb in zip(rings, rings[1:]):
        if len(ra) == 1 and len(rb) == 1:
            continue
        if len(ra) == 1:
            for i in range(segments):
                bm.faces.new((ra[0], rb[i], rb[(i + 1) % segments]))
        elif len(rb) == 1:
            for i in range(segments):
                bm.faces.new((ra[i], ra[(i + 1) % segments], rb[0]))
        else:
            for i in range(segments):
                j = (i + 1) % segments
                bm.faces.new((ra[i], ra[j], rb[j], rb[i]))
    if len(rings[0]) > 1:
        bm.faces.new(list(reversed(rings[0])))
    if len(rings[-1]) > 1:
        bm.faces.new(rings[-1])
    return bm


def _p_sweep(profile, path, z=0.0, closed=False):
    """Sweep a closed 2D profile [(d, h)] along a horizontal polyline with mitred joints.
    d is measured along the LEFT normal of the path direction, h upward from z."""
    pts = [Vector((p[0], p[1])) for p in path]
    n = len(pts)
    bm = bmesh.new()

    def seg_dir(i):
        return (pts[(i + 1) % n] - pts[i]).normalized()

    rings = []
    for i in range(n):
        if closed:
            dp, dn = seg_dir((i - 1) % n), seg_dir(i)
        else:
            dp = seg_dir(i - 1) if i > 0 else seg_dir(i)
            dn = seg_dir(i) if i < n - 1 else seg_dir(i - 1)
        n1, n2 = Vector((-dp.y, dp.x)), Vector((-dn.y, dn.x))
        m = (n1 + n2) / (1.0 + n1.dot(n2))
        rings.append([bm.verts.new((pts[i].x + d * m.x, pts[i].y + d * m.y, z + h)) for d, h in profile])
    k = len(profile)
    for i in (range(n) if closed else range(n - 1)):
        a, b = rings[i], rings[(i + 1) % n]
        for j in range(k):
            j2 = (j + 1) % k
            bm.faces.new((a[j], a[j2], b[j2], b[j]))
    if not closed:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    return bm


def _p_raised_panel(a0, a1, z0, z1, t_edge, t_field, slope, double=False):
    """Fielded (raised) panel in local x/z, depth along +y from y=0 (or centred if double)."""
    bm = bmesh.new()

    def rect(y, inset):
        return [bm.verts.new((x, y, z)) for x, z in
                ((a0 + inset, z0 + inset), (a1 - inset, z0 + inset), (a1 - inset, z1 - inset), (a0 + inset, z1 - inset))]

    s = min(slope, 0.45 * (a1 - a0), 0.45 * (z1 - z0))
    if double:
        Fb, Eb, Ef, Ff = rect(-t_field, s), rect(-t_edge, 0), rect(t_edge, 0), rect(t_field, s)
        layers = [Fb, Eb, Ef, Ff]
    else:
        B, E, F = rect(0.0, 0), rect(t_edge, 0), rect(t_field, s)
        layers = [B, E, F]
    bm.faces.new(list(reversed(layers[0])))
    bm.faces.new(layers[-1])
    for la, lb in zip(layers, layers[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((la[i], la[j], lb[j], lb[i]))
    return bm


# ----------------------------------------------------------------------------- Geo accumulator


class Geo:
    """Accumulates pieces (with materials) into one mesh object."""

    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []
        self._uv = self.bm.loops.layers.uv.verify()
        self._lock = self.bm.faces.layers.int.new("sotgg_uvlock")
        self._soft = self.bm.faces.layers.int.new("sotgg_soft")
        # vertex colour (glTF COLOR_0, a linear multiplier on the albedo); dropped at build() when unused.
        # A byte colour layer, the same one sotgg_outdoor.paint() writes: it stores sRGB-encoded values.
        self._col = self.bm.loops.layers.color.new(COLOR_LAYER)
        self._colored = False

    def empty(self):
        return len(self.bm.faces) == 0

    def _mi(self, material):
        m = _m(material)
        for i, x in enumerate(self.mats):
            if x.name == m.name:
                return i
        self.mats.append(m)
        return len(self.mats) - 1

    def add(self, piece, material, M=None, recalc=True, uv=None, soft=False, color=None):
        """Append a temp bmesh piece. `uv` = f(local_co, local_normal) -> (u, v) writes explicit UVs
        (in the piece's own frame, before M) that build() keeps instead of the world projection
        (`uv_cylinder()` makes one for trunks, columns and vaults).
        `soft` shades the whole piece smooth whatever its edge angles (organic low-poly masses such
        as foliage cores: a 20-triangle blob then reads as a rounded mass, not a faceted gem).
        `color` writes vertex colour, exported as glTF COLOR_0 and multiplied into the albedo by the
        engine: an (r, g, b) tuple or "rrggbb" hex for the whole piece, or f(co, normal) -> (r, g, b)
        per face corner, called with the corner position and face normal AFTER `M` (the Geo's own
        space, which is world space for static builders), so strata planes, wet bands above a water
        line and moss on up-facing faces are written in level coordinates. Values are linear
            multipliers, 1.0 = unchanged (`tint_rgb("rrggbb")` converts an sRGB hex); values above 1 are
        clipped. Pieces added without `color` stay white. Code that writes the `K.COLOR_ATTR` layer
        directly must store sRGB-encoded values (`K.color_encode((r, g, b))`): Blender decodes a
        byte colour layer on export, so a raw 0.5 arrives in the glb as 0.21."""
        if uv is not None:
            piece.normal_update()
            pl = piece.loops.layers.uv.verify()
            for f in piece.faces:
                nrm = f.normal.copy()
                for lp in f.loops:
                    lp[pl].uv = uv(lp.vert.co.copy(), nrm)
        if M is not None:
            piece.transform(M)
        if recalc:
            # recalc_face_normals trusts the cached face normals: after a transform they are stale and a
            # mirrored or half-turned piece came out inside-out (its far faces then showed through and
            # z-fought with whatever sat behind them: the wall/siding and cabinet/floor flicker).
            piece.normal_update()
            bmesh.ops.recalc_face_normals(piece, faces=piece.faces[:])
        mi = self._mi(material)
        piece.verts.index_update()
        nv = [self.bm.verts.new(v.co) for v in piece.verts]
        pl = piece.loops.layers.uv.active if uv is not None else None
        col = self._col
        flat = None
        if color is not None:
            self._colored = True
            if not callable(color):
                flat = _col_enc(tint_rgb(color) if isinstance(color, str) else tuple(color)[:3])
            else:
                piece.normal_update()
        for f in piece.faces:
            try:
                nf = self.bm.faces.new([nv[v.index] for v in f.verts])
            except ValueError:
                continue
            nf.material_index = mi
            if soft:
                nf[self._soft] = 1
            if color is None:
                for lb in nf.loops:
                    lb[col] = _WHITE
            elif flat is not None:
                for lb in nf.loops:
                    lb[col] = flat
            else:
                nrm = f.normal.copy()
                for lb in nf.loops:
                    lb[col] = _col_enc(tuple(color(lb.vert.co.copy(), nrm))[:3])
            if pl is not None:
                for la, lb in zip(f.loops, nf.loops):
                    lb[self._uv].uv = la[pl].uv
                nf[self._lock] = 1
        piece.free()
        return self

    # convenience wrappers ------------------------------------------------------
    def box(self, lo, hi, material, M=None, bevel=0.0, segments=1, edges=None, uv=None, color=None):
        return self.add(_p_box(*lo, *hi, bevel=bevel, segments=segments, edges=edges), material, M, uv=uv, color=color)

    def prism(self, poly, origin, A, B, E, material, M=None, color=None):
        return self.add(_p_prism(poly, origin, A, B, E), material, M, color=color)

    def lathe(self, profile, center, material, segments=12, M=None, phase=None, uv=None, color=None):
        p = _p_lathe(profile, segments, phase)
        if uv is None:
            p.transform(Matrix.Translation(Vector(center)))
            return self.add(p, material, M, color=color)
        # explicit UVs are written in the lathe's own frame (axis through the origin): uv_cylinder(r)
        T = Matrix.Translation(Vector(center))
        return self.add(p, material, T if M is None else M @ T, uv=uv, color=color)

    def sweep(self, profile, path, z, material, closed=False, M=None, color=None):
        return self.add(_p_sweep(profile, path, z, closed), material, M, color=color)

    def raised_panel(self, a0, a1, z0, z1, material, M=None, t_edge=0.008, t_field=0.014, slope=0.035, double=False):
        return self.add(_p_raised_panel(a0, a1, z0, z1, t_edge, t_field, slope, double), material, M)

    def paint(self, color, material=None):
        """Multiply vertex colour into everything added so far (or only the faces of `material`):
        `color` as in add(). Use it for tints that span several pieces, such as two-tone lawns, a wet
        band along a shore, or weather streaks under a row of sills."""
        self.bm.normal_update()
        only = None if material is None else self._mi(material)
        col = self._col
        flat = None
        if not callable(color):
            flat = tint_rgb(color) if isinstance(color, str) else tuple(color)[:3]
        self._colored = True
        for f in self.bm.faces:
            if only is not None and f.material_index != only:
                continue
            nrm = f.normal.copy()
            for lp in f.loops:
                c = flat if flat is not None else tuple(color(lp.vert.co.copy(), nrm))[:3]
                old = _col_dec(lp[col])
                lp[col] = _col_enc((old[0] * c[0], old[1] * c[1], old[2] * c[2]))
        return self

    def build(self, name, tier=None, matrix_world=None, highlight=False, coll="RENDER"):
        """Finalize: auto-smooth by angle, world-scale cube UVs, create the object."""
        if self.empty():
            self.bm.free()
            return None
        bm = self.bm
        bm.normal_update()
        for f in bm.faces:
            f.smooth = True
        soft = self._soft
        for e in bm.edges:
            if len(e.link_faces) != 2:
                e.smooth = False
            elif e.link_faces[0][soft] and e.link_faces[1][soft]:
                e.smooth = True
            else:
                e.smooth = e.calc_face_angle(math.pi) <= SMOOTH_ANGLE
        _world_uv_bm(bm, matrix_world)
        if not self._colored:
            bm.loops.layers.color.remove(self._col)
        me = bpy.data.meshes.new(_unique(name))
        bm.to_mesh(me)
        bm.free()
        for m in self.mats:
            me.materials.append(m)
        obj = bpy.data.objects.new(name, me)
        if matrix_world is not None:
            obj.matrix_world = matrix_world
        _link(obj, coll)
        if current_chunk() is not None:
            obj["sotgg_chunk"] = current_chunk()
        if tier:
            globals()["tier"](obj, tier)
        if highlight:
            obj["sotgg_highlight"] = True
        return obj


class Tiered:
    """One Geo per tier; finish() builds `<name>`, `<name>_laptop`, `<name>_ultra`."""

    def __init__(self, name):
        self.name = name
        self.geos = {t: Geo() for t in TIERS}
        self.cols = []

    def __getitem__(self, t):
        return self.geos[t]

    def finish(self, collide=True):
        objs = []
        for t in TIERS:
            nm = self.name if t == "mobile" else f"{self.name}_{t}"
            o = self.geos[t].build(nm, tier=None if t == "mobile" else t)
            if o is not None:
                objs.append(o)
        if collide:
            for i, (lo, hi) in enumerate(self.cols):
                col_box(f"{self.name}_{i}" if len(self.cols) > 1 else self.name, *lo, *hi)
        return objs


def _world_uv_bm(bm, matrix_world=None):
    """Cube projection, 1 UV unit = 1 m, in three.js axes (x, y=up, z=-blender y). Faces flagged in the
    `sotgg_uvlock` layer keep the explicit UVs a builder wrote (book spines, painting canvases)."""
    uvl = bm.loops.layers.uv.verify()
    lock = bm.faces.layers.int.get("sotgg_uvlock")
    mw = matrix_world or Matrix.Identity(4)
    R = mw.to_3x3()
    for f in bm.faces:
        if lock is not None and f[lock]:
            continue
        n = R @ f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for loop in f.loops:
            w = mw @ loop.vert.co
            if ax == 0:
                uv = (-w.y, w.z)
            elif ax == 1:
                uv = (w.x, w.z)
            else:
                uv = (w.x, -w.y)
            loop[uvl].uv = uv


def uv_cylinder(radius, axis="z", center=(0.0, 0.0), u0=0.0, v0=0.0):
    """Explicit-UV function for Geo.add(uv=...): wraps a round piece at world scale (1 UV = 1 m),
    U = arc length round `axis` at `radius`, V = distance along the axis. The cube projection
    stretches a texture by up to 1.4x where a curved surface turns through 45 degrees and breaks
    courses at the axis switch; use this for trunks, column shafts, kegs, towers and barrel vaults
    (for a vault pass the intrados radius and the vault's long axis). `center` is the axis position
    in the piece's own frame (the two coordinates other than `axis`)."""
    i, j, k = {"z": (0, 1, 2), "y": (2, 0, 1), "x": (1, 2, 0)}[axis]

    def f(co, _nrm):
        a = math.atan2(co[j] - center[1], co[i] - center[0])
        return (u0 + a * radius, v0 + co[k])

    return f


def color_encode(rgb):
    """Linear (r, g, b) multiplier -> the (r, g, b, 1) to store in the `COLOR_ATTR` byte colour layer."""
    return _col_enc(rgb)


def tint_rgb(hex_color):
    """Linear (r, g, b) of an sRGB "rrggbb" hex, for vertex colour (Geo.add(color=...), Geo.paint)."""
    return _hex_rgb(hex_color)[1]


def paint(obj, color):
    """Multiply vertex colour into an existing mesh object (see Geo.add `color`; positions and
    normals are passed in world space)."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.normal_update()
    col = bm.loops.layers.color.get(COLOR_LAYER)
    if col is None:
        col = bm.loops.layers.color.new(COLOR_LAYER)
        for f in bm.faces:
            for lp in f.loops:
                lp[col] = _WHITE
    mw = obj.matrix_world
    R = mw.to_3x3()
    flat = None
    if not callable(color):
        flat = tint_rgb(color) if isinstance(color, str) else tuple(color)[:3]
    for f in bm.faces:
        nrm = (R @ f.normal).normalized()
        for lp in f.loops:
            c = flat if flat is not None else tuple(color(mw @ lp.vert.co, nrm))[:3]
            old = _col_dec(lp[col])
            lp[col] = _col_enc((old[0] * c[0], old[1] * c[1], old[2] * c[2]))
    bm.to_mesh(me)
    bm.free()
    return obj


def world_uv(obj):
    """Re-apply world-scale cube UVs to an existing mesh object (builders do this already)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    _world_uv_bm(bm, obj.matrix_world)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def tier(obj, level):
    """Tag an object as tier-only detail: 'laptop' or 'ultra'."""
    if level not in ("laptop", "ultra"):
        raise ValueError("tier must be 'laptop' or 'ultra'")
    obj["sotgg_tier"] = level
    return obj


# ----------------------------------------------------------------------------- markers


def _marker_box(name, x0, y0, z0, x1, y1, z1):
    me = bpy.data.meshes.new(_unique(name))
    bm = _p_box(x0, y0, z0, x1, y1, z1)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.display_type = "WIRE"
    o.hide_render = True
    return _link(o, "MARKERS")


def nav_box(nav_id, x0, y0, x1, y1, z):
    """NAV_<id>: walkable support; its top face (z) is the walking surface."""
    return _marker_box(f"NAV_{nav_id}", min(x0, x1), min(y0, y1), z - 0.02, max(x0, x1), max(y0, y1), z)


def col_box(col_id, x0, y0, z0, x1, y1, z1):
    """COL_<id>: axis-aligned collision solid."""
    return _marker_box(f"COL_{col_id}", min(x0, x1), min(y0, y1), min(z0, z1), max(x0, x1), max(y0, y1), max(z0, z1))


def _empty(name, location, props=None):
    o = bpy.data.objects.new(_unique(name), None)
    o.empty_display_type = "ARROWS"
    o.empty_display_size = 0.3
    o.location = location
    for k, v in (props or {}).items():
        o[k] = v
    return _link(o, "MARKERS")


def marker_zone(zone_id, x0, y0, z0, x1, y1, z1):
    """ZONE_<zoneId>_<n>: zone membership volume (auto-numbered)."""
    n = 1
    while bpy.data.objects.get(f"ZONE_{zone_id}_{n}") is not None:
        n += 1
    o = _marker_box(f"ZONE_{zone_id}_{n}", x0, y0, z0, x1, y1, z1)
    o["sotgg_zone"] = zone_id
    return o


def marker_origin(zone_id, location, yaw_quarter_turns=0):
    return _empty(f"ORIGIN_{zone_id}", location, {"sotgg_zone": zone_id, "sotgg_yaw_q": int(yaw_quarter_turns) % 4})


def marker_spawn(zone_id, location, yaw_rad=0.0):
    """Feet position (must stand on a NAV_ top). yaw 0 = facing Blender +Y (three.js -Z)."""
    o = _empty(f"SPAWN_{zone_id}", location, {"sotgg_zone": zone_id, "sotgg_yaw": float(yaw_rad)})
    o.rotation_euler = (0.0, 0.0, yaw_rad)
    return o


def marker_hotspot(hotspot_id, zone_id, location, radius=None, highlight=None):
    props = {"sotgg_zone": zone_id}
    if radius is not None:
        props["sotgg_radius"] = float(radius)
    if highlight:
        props["sotgg_highlight_nodes"] = json.dumps(list(highlight))
    return _empty(f"HOT_{hotspot_id}", location, props)


def _look_rot(location, look_at):
    d = Vector(look_at) - Vector(location)
    return d.to_track_quat("-Z", "Y").to_euler()


def marker_camera(zone_id, node_id, location, look_at, lens=24.0):
    cam = bpy.data.cameras.new(f"CAM_{zone_id}__{node_id}")
    cam.lens = lens
    o = bpy.data.objects.new(_unique(f"CAM_{zone_id}__{node_id}"), cam)
    o.location = location
    o.rotation_euler = _look_rot(location, look_at)
    o["sotgg_zone"] = zone_id
    o["sotgg_node"] = node_id
    return _link(o, "MARKERS")


def marker_light(light_id, kind, location, color="ffd9a0", intensity=6.0, distance=8.0, zone_ids=(),
                 min_tier="mobile", target=None, angle_rad=None, cast_shadow=False, pool=None, night_only=None, bake=None):
    """LIGHT_<id>: point or spot light exported to markers `lights[]` (never into the glb).

    pool (point lights, Phase 4c): paint this lamp's light on the ground so paving reads between
    lamp posts at night, whether or not the engine's light pool can afford to light the lamp.
      True            ground = the highest NAV_ top under the lamp, radius from the lamp height
      3.5             the same with an explicit radius in metres
      (z, radius)     explicit ground height (lamps over lawn, kerbs, water: no NAV_ under them);
                      radius None = from the lamp height
    Use it for outdoor lamps (street lamps, bracket lanterns, yard lights). A pooled lamp is
    night-only by default (off in daylight); pass night_only=False to keep it lit by day.

    bake (docs/11 A1): every light is a source of the lamp bake that export_level() writes into
    the `_LAMP` vertex attribute, so walls, ceilings and props round it are lit at night whether or
    not the engine's 2 / 4 / 6 light pool reaches the lamp.
      None            default: radius 9 m for a pooled (outdoor) lamp, else `distance` held to 6 .. 10 m
      False           not a bake source (a light that only models a character, a flicker effect)
      7.5             explicit radius in metres
      (7.5, 1.4)      radius and strength (strength 1 = a lamp of intensity 6)
    Two lights of the same colour within 0.3 m of each other bake as one."""
    if kind not in ("point", "spot"):
        raise ValueError("light kind must be point or spot")
    if kind == "point" and cast_shadow:
        raise ValueError("point lights never cast shadows (docs/06)")
    if pool is not None and pool is not False and kind != "point":
        raise ValueError("only point lights can have a ground pool")
    hx, rgb = _hex_rgb(color)
    ld = bpy.data.lights.new(f"LIGHT_{light_id}", "POINT" if kind == "point" else "SPOT")
    ld.color = rgb
    ld.energy = intensity * 40.0  # preview only (engine uses `intensity` from the markers)
    ld.use_custom_distance = True
    ld.cutoff_distance = distance
    if kind == "spot":
        ld.spot_size = angle_rad if angle_rad is not None else math.pi / 4
        ld.spot_blend = 0.4
    o = bpy.data.objects.new(_unique(f"LIGHT_{light_id}"), ld)
    o.location = location
    if kind == "spot":
        o.rotation_euler = _look_rot(location, target)
    o["sotgg_kind"] = kind
    o["sotgg_color"] = "#" + hx
    o["sotgg_intensity"] = float(intensity)
    o["sotgg_distance"] = float(distance)
    o["sotgg_min_tier"] = min_tier
    o["sotgg_zone_ids"] = json.dumps(list(zone_ids))
    o["sotgg_cast_shadow"] = bool(cast_shadow)
    if target is not None:
        o["sotgg_target"] = list(map(float, target))
    if angle_rad is not None:
        o["sotgg_angle"] = float(angle_rad)
    if pool is not None and pool is not False:
        o["sotgg_pool"] = True
        if isinstance(pool, (tuple, list)):
            o["sotgg_pool_z"] = float(pool[0])
            if len(pool) > 1 and pool[1] is not None:
                o["sotgg_pool_radius"] = float(pool[1])
        elif pool is not True:
            o["sotgg_pool_radius"] = float(pool)
        if night_only is None:
            night_only = True
    if night_only:
        o["sotgg_night_only"] = True
    if bake is False:
        o["sotgg_bake"] = False
    elif bake is not None and bake is not True:
        if isinstance(bake, (tuple, list)):
            o["sotgg_bake_radius"] = float(bake[0])
            if len(bake) > 1 and bake[1] is not None:
                o["sotgg_bake_strength"] = float(bake[1])
        else:
            o["sotgg_bake_radius"] = float(bake)
    return _link(o, "MARKERS")


light = marker_light   # docs/11 calls it K.light()


def bake_source(source_id, location, color="ffd9a0", radius=4.0, strength=1.0, normal=None, zone_ids=()):
    """BAKE_<id>: a source for the lamp bake only (no runtime light, nothing in the markers). Use
    it for what glows without being a lamp marker: a lit screen, a projection table, an uplight at
    a pier foot, storm light through a window. `normal` makes it a one-sided panel that lights only
    the half space it faces (a screen, a window); without it the source is a point. `zone_ids`
    limits the soft bounce term to those zones (empty = every zone)."""
    hx, _ = _hex_rgb(color)
    o = _empty(f"BAKE_{source_id}", location, {"sotgg_color": "#" + hx, "sotgg_bake_radius": float(radius),
                                               "sotgg_bake_strength": float(strength),
                                               "sotgg_zone_ids": json.dumps(list(zone_ids))})
    if normal is not None:
        o["sotgg_bake_normal"] = list(map(float, Vector(normal).normalized()))
    return o


def _pool_ground_z(light, supports_bl):
    """Ground height under a pooled lamp: explicit, else the highest NAV_ top below it."""
    if "sotgg_pool_z" in light:
        return float(light["sotgg_pool_z"])
    x, y, z = light.location
    best = None
    for (lo, hi) in supports_bl:
        if lo[0] - 0.6 <= x <= hi[0] + 0.6 and lo[1] - 0.6 <= y <= hi[1] + 0.6 and hi[2] <= z - 0.3:
            if best is None or hi[2] > best:
                best = hi[2]
    if best is None or z - best > 12.0:
        raise ValueError(f"sotgg_kit: light {light.name} has pool=True but no NAV_ support under it within 12 m; "
                         f"pass pool=(ground_z, radius)")
    return best


# ----------------------------------------------------------------------------- profiles

SKIRT_PROFILE = [(0.0, 0.0), (0.02, 0.0), (0.02, 0.012), (0.017, 0.016), (0.017, 0.165), (0.021, 0.172),
                 (0.021, 0.18), (0.014, 0.192), (0.012, 0.205), (0.006, 0.214), (0.0, 0.22)]


def _crown_profile(size=0.15):
    s = size / 0.15
    pts = [(0.0, -0.16 * s), (0.012 * s, -0.16 * s), (0.012 * s, -0.146 * s), (0.022 * s, -0.138 * s), (0.022 * s, -0.128 * s)]
    cx, cz, r = 0.13 * s, -0.128 * s, 0.108 * s
    for i in range(1, 8):
        a = math.pi - (math.pi / 2) * i / 8
        pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    pts += [(0.13 * s, -0.02 * s), (0.142 * s, -0.02 * s), (0.142 * s, -0.008 * s), (0.155 * s, -0.008 * s), (0.155 * s, 0.0), (0.0, 0.0)]
    return pts


CAP_RAIL_PROFILE = [(0.0, 0.0), (0.026, 0.0), (0.026, 0.008), (0.034, 0.014), (0.036, 0.024), (0.034, 0.034),
                    (0.026, 0.04), (0.012, 0.044), (0.0, 0.045)]

HANDRAIL_PROFILE = [(-0.032, 0.0), (0.032, 0.0), (0.032, 0.018), (0.029, 0.032), (0.022, 0.046), (0.012, 0.055),
                    (0.0, 0.058), (-0.012, 0.055), (-0.022, 0.046), (-0.029, 0.032), (-0.032, 0.018)]


def _casing_profile(cw=0.1, t=0.022):
    h = [(0.0, 0.0), (0.0, t * 0.62), (0.013, t), (0.026, t * 0.76)]
    return h + [(cw - a, b) for a, b in reversed(h)]


LEG_PROFILE = [(0.0, 0.66), (0.025, 0.78), (0.06, 0.78), (0.08, 0.6), (0.14, 0.56), (0.38, 0.78), (0.54, 0.98),
               (0.6, 1.0), (0.67, 0.9), (0.76, 0.64), (0.82, 0.68), (0.85, 0.86), (0.89, 0.86), (0.92, 0.72), (1.0, 0.72)]
BALUSTER_PROFILE = [(0.0, 0.72), (0.04, 0.95), (0.08, 0.95), (0.11, 0.62), (0.22, 0.66), (0.42, 0.98), (0.5, 1.0),
                    (0.58, 0.88), (0.74, 0.55), (0.86, 0.56), (0.9, 0.82), (0.95, 0.82), (1.0, 0.62)]


def _scaled(profile, length, radius, z0=0.0):
    return [(r * radius, z0 + t * length) for t, r in profile]


# ----------------------------------------------------------------------------- openings and rooms


class Opening:
    """Cut-out descriptor. `offset` is measured along the wall from the room's low-coordinate
    interior corner (x0 for 's'/'n' walls, y0 for 'w'/'e' walls) to the near edge of the
    rough opening. `sill` is relative to the room floor."""

    JAMB = 0.022
    CASING = 0.1
    REVEAL = 0.006

    def __init__(self, wall, offset, width, height, sill=0.0, kind="door", sash=True, lites=(2, 2), nav=True):
        if wall not in ("n", "s", "e", "w"):
            raise ValueError("wall must be n/s/e/w")
        if kind not in ("door", "window", "arch"):
            raise ValueError("kind must be door/window/arch")
        self.wall, self.offset, self.width, self.height = wall, float(offset), float(width), float(height)
        self.sill, self.kind, self.sash, self.lites = float(sill), kind, sash, lites
        self.nav = nav  # False for a doorway that is permanently shut (static_door): no threshold support
        self.M = None  # wall frame (a along wall, d inward, z up from room floor)
        self.t = None
        self.room = None

    @property
    def passable(self):
        return self.kind in ("door", "arch")

    @property
    def head(self):
        return self.sill + self.height

    @property
    def spring(self):
        return self.head - self.width / 2 if self.kind == "arch" else self.head

    def world(self, a, d, z):
        return self.M @ Vector((a, d, z))


def opening(wall, offset, width, height, sill=0.0, kind="door", sash=True, lites=(2, 2), nav=True):
    """Cut-out descriptor with frame and casing geometry (resolved by room()). nav=False: no
    threshold support (a doorway closed for good by a static_door)."""
    return Opening(wall, offset, width, height, sill, kind, sash, lites, nav)


def _wall_defs(x0, y0, x1, y1, z0, t):
    return {
        "s": dict(base=(x0, y0, z0), A=(1, 0, 0), N=(0, 1, 0), L=x1 - x0, ext=(t, t)),
        "e": dict(base=(x1, y0, z0), A=(0, 1, 0), N=(-1, 0, 0), L=y1 - y0, ext=(0.0, 0.0)),
        "n": dict(base=(x0, y1, z0), A=(1, 0, 0), N=(0, -1, 0), L=x1 - x0, ext=(t, t)),
        "w": dict(base=(x0, y0, z0), A=(0, 1, 0), N=(1, 0, 0), L=y1 - y0, ext=(0.0, 0.0)),
    }


THRESHOLD = 0.025
COL_UNDER_DOOR_GAP = 0.05


def _split_wall(a0, a1, H, ops, passable_only):
    """Rectangles (a0, a1, z0, z1) of solid wall around openings."""
    rects, cur = [], a0
    for op in sorted(ops, key=lambda o: o.offset):
        if passable_only and not op.passable:
            continue
        if op.offset > cur + 1e-6:
            rects.append((cur, op.offset, 0.0, H))
        lo = op.sill
        if op.passable and lo > 0 and not passable_only:
            lo -= THRESHOLD
        if not op.passable and lo > 0 and not passable_only:
            lo -= Opening.JAMB      # wall under a window stops beneath the sill lining (their tops were coplanar)
        if op.passable and passable_only:
            # collision under a raised doorway stops well below the threshold walking surface:
            # no COL_ solid may reach the door's floor level (threshold strips are visual only)
            lo -= COL_UNDER_DOOR_GAP
        if lo > 1e-6:
            rects.append((op.offset, op.offset + op.width, 0.0, lo))
        top = op.spring if passable_only else op.head
        if top < H - 1e-6:
            rects.append((op.offset, op.offset + op.width, top, H))
        cur = op.offset + op.width
    if cur < a1 - 1e-6:
        rects.append((cur, a1, 0.0, H))
    return rects


def _arc(cx, cz, r, a_from, a_to, n):
    return [(cx + r * math.cos(a_from + (a_to - a_from) * i / n), cz + r * math.sin(a_from + (a_to - a_from) * i / n))
            for i in range(n + 1)]


WAINSCOT_H = 0.92


def _opening_trim(T, op, trim_mat, wall_mat, apron=True):
    """Jamb linings, casings, plinths, corner blocks, threshold/stool for one opening."""
    M, t = op.M, op.t
    jt, cw, rv = Opening.JAMB, Opening.CASING, Opening.REVEAL
    o, w, zs, zh = op.offset, op.width, op.sill, op.head
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    Az = (Vector((1, 0, 0)), Vector((0, 0, 1)))
    if op.kind == "arch":
        r, cx, spring = w / 2, o + w / 2, op.spring
        # spandrels above the arch
        for sgn in (-1, 1):
            arc = _arc(cx, spring, r, math.pi / 2, math.pi if sgn < 0 else 0.0, 10)
            poly = [(cx + sgn * r, zh)] + arc
            g.prism(poly, (0, -t, 0), Az[0], Az[1], (0, t, 0), wall_mat, M)
        # jamb legs and soffit ring
        for a in (o, o + w - jt):
            g.box((a, -t, zs), (a + jt, 0.005, spring), trim_mat, M)
        outer = _arc(cx, spring, r, math.pi, 0.0, 16)
        inner = _arc(cx, spring, r - jt, 0.0, math.pi, 16)
        g.prism(outer + inner, (0, -t, 0), Az[0], Az[1], (0, t + 0.005, 0), trim_mat, M)
        # casing ring and legs
        ro, ri = r + cw - jt + rv, r - jt + rv
        g.prism(_arc(cx, spring, ro, math.pi, 0.0, 16) + _arc(cx, spring, ri, 0.0, math.pi, 16),
                (0, 0, 0), Az[0], Az[1], (0, 0.022, 0), trim_mat, M)
        prof = _casing_profile(cw)
        for a in (o + jt - rv - cw, o + w - jt + rv):
            g.prism(prof, (a, 0, zs + (0.24 if zs == 0 else 0)), (1, 0, 0), (0, 1, 0), (0, 0, spring - zs - (0.24 if zs == 0 else 0)), trim_mat, M)
            if zs == 0:
                g.box((a - 0.008, 0, 0), (a + cw + 0.008, 0.03, 0.24), trim_mat, M, bevel=0.004)
        return
    # rectangular door / window: jambs + head lining
    zlo = zs
    for a in (o, o + w - jt):
        g.box((a, -t, zlo), (a + jt, 0.005, zh), trim_mat, M)
    g.box((o + jt, -t, zh - jt), (o + w - jt, 0.005, zh), trim_mat, M)
    if op.kind == "door" and zs > 0:
        # raised doorway: the visual threshold strip stands 10 mm proud of the floor it meets
        g.box((o, -t, zs - THRESHOLD), (o + w, 0.004, zs + 0.01), trim_mat, M)
    if op.kind == "window":
        g.box((o, -t, zs - jt), (o + w, -t * 0.55, zs), trim_mat, M)
        # stool and apron
        g.box((o - cw - 0.01, -t * 0.55, zs - 0.03), (o + w + cw + 0.01, 0.04, zs), trim_mat, M)
        if apron:
            g.box((o + jt - rv - cw, 0.0, zs - 0.03 - 0.11), (o + w - jt + rv + cw, 0.02, zs - 0.03), trim_mat, M)
    # casing legs (moulded profile)
    prof = _casing_profile(cw)
    plinth = 0.24 if (op.kind == "door" and zs == 0) else 0.0
    leg_lo = zs + plinth if op.kind == "door" else zs
    head_line = zh - jt + rv
    for a in (o + jt - rv - cw, o + w - jt + rv):
        g.prism(prof, (a, 0, leg_lo), (1, 0, 0), (0, 1, 0), (0, 0, head_line - leg_lo), trim_mat, M)
        if plinth:
            g.box((a - 0.008, 0, 0), (a + cw + 0.008, 0.03, plinth), trim_mat, M)
        # corner blocks
        g.box((a - 0.004, 0, head_line), (a + cw + 0.004, 0.028, head_line + cw + 0.008), trim_mat, M)
        rcx, rcz = a + cw / 2, head_line + (cw + 0.008) / 2
        rosette = Matrix.Translation(Vector((rcx, 0.028, rcz))) @ Matrix.Rotation(-math.pi / 2, 4, "X")
        gu.lathe([(0.0, 0.0), (0.035, 0.0), (0.036, 0.004), (0.026, 0.008), (0.018, 0.012), (0.0, 0.014)],
                 (0, 0, 0), trim_mat, segments=12, M=M @ rosette)
    # head casing between blocks, cap and frieze
    a_l, a_r = o + jt - rv, o + w - jt + rv
    hprof = [(z, d) for z, d in _casing_profile(cw)]
    g.prism(hprof, (a_l, 0, head_line), (0, 0, 1), (0, 1, 0), (a_r - a_l, 0, 0), trim_mat, M)
    cap_z = head_line + cw + 0.008
    g.box((a_l - cw - 0.02, 0, cap_z), (a_r + cw + 0.02, 0.04, cap_z + 0.03), trim_mat, M)
    gl.box((a_l - cw - 0.005, 0, cap_z + 0.03), (a_r + cw + 0.005, 0.03, cap_z + 0.045), trim_mat, M, bevel=0.004, edges={"+y"})


def _perimeter_paths(x0, y0, x1, y1, exclusions):
    """Interior perimeter (CCW from above, interior on the left) minus excluded intervals.
    exclusions: list of (wall, a0, a1) in wall-local offsets, or (wall, None, None) for a whole wall."""
    Lx, Ly = x1 - x0, y1 - y0
    corners = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    start = {"s": 0.0, "e": Lx, "n": Lx + Ly, "w": 2 * Lx + Ly}
    lengths = {"s": Lx, "e": Ly, "n": Lx, "w": Ly}
    total = 2 * (Lx + Ly)
    ex = []
    for wall, a0, a1 in exclusions:
        L = lengths[wall]
        if a0 is None:
            p, q = 0.0, L
        elif wall in ("s", "e"):
            p, q = a0, a1
        else:
            p, q = L - a1, L - a0
        ex.append((max(0.0, start[wall] + p), min(start[wall] + L, start[wall] + q)))
    ex.sort()
    merged = []
    for p, q in ex:
        if merged and p <= merged[-1][1] + 1e-6:
            merged[-1] = (merged[-1][0], max(merged[-1][1], q))
        else:
            merged.append((p, q))
    corner_s = [0.0, Lx, Lx + Ly, 2 * Lx + Ly]

    def pos(s):
        s = s % total
        for i in range(4):
            seg_len = Lx if i % 2 == 0 else Ly
            if s <= corner_s[i] + seg_len + 1e-9:
                f = (s - corner_s[i]) / seg_len
                ax, ay = corners[i]
                bx, by = corners[(i + 1) % 4]
                return (ax + (bx - ax) * f, ay + (by - ay) * f)
        return corners[0]

    if not merged:
        return [(list(corners), True)]
    paths = []
    # walk the complement, starting after the last exclusion (wrapping)
    for i, (p, q) in enumerate(merged):
        nxt = merged[(i + 1) % len(merged)][0]
        s0 = q
        s1 = nxt if nxt > q else nxt + total
        if s1 - s0 < 0.02:
            continue
        pts = [pos(s0)]
        for k in range(-1, 9):
            cs = corner_s[k % 4] + total * (k // 4)
            if s0 + 1e-6 < cs < s1 - 1e-6:
                pts.append(corners[k % 4])
        pts.append(pos(s1))
        paths.append((pts, False))
    return paths


def room(name, x0, y0, x1, y1, z0, height, floor_mat="woodFloor", wall_mat="wallpaper", ceil_mat="plaster",
         openings=(), wall_t=0.12, floor_t=0.2, ceil_t=0.15, walls=("s", "e", "n", "w"), skirting=True,
         crown=True, wainscot=None, trim_mat="varnishedWood", crown_mat="plaster", floor=True, ceiling=True):
    """Walls with real thickness (built outward from the interior rectangle), cut openings with
    jamb linings, moulded casings, plinth and corner blocks; floor and ceiling slabs; mitred
    skirting and crown; optional panelled wainscot (True = every built wall, or a tuple of walls).
    Emits NAV_<name>_floor, NAV_<name>_door_<wall><i> thresholds and COL_<name>_<wall><i> walls."""
    t = wall_t
    T = Tiered(name)
    g = T["mobile"]
    defs = _wall_defs(x0, y0, x1, y1, z0, t)
    ops_by_wall = {k: [] for k in defs}
    for op in openings:
        d = defs[op.wall]
        op.M = _axes_frame(d["base"], d["A"], d["N"])
        op.t = t
        op.room = name
        ops_by_wall[op.wall].append(op)
    # slabs
    if floor:
        g.box((x0 - t, y0 - t, z0 - floor_t), (x1 + t, y1 + t, z0), floor_mat)
        nav_box(f"{name}_floor", x0, y0, x1, y1, z0)
    if ceiling:
        g.box((x0 - t, y0 - t, z0 + height), (x1 + t, y1 + t, z0 + height + ceil_t), ceil_mat)
    # walls
    for side in ("s", "e", "n", "w"):
        if side not in walls:
            continue
        d = defs[side]
        M = _axes_frame(d["base"], d["A"], d["N"])
        a0, a1 = -d["ext"][0], d["L"] + d["ext"][1]
        ops = ops_by_wall[side]
        for (ra0, ra1, rz0, rz1) in _split_wall(a0, a1, height, ops, passable_only=False):
            g.box((ra0, -t, rz0), (ra1, 0.0, rz1), wall_mat, M)
        for i, (ra0, ra1, rz0, rz1) in enumerate(_split_wall(a0, a1, height, ops, passable_only=True)):
            lo, hi = _aabb(M, ra0, -t, rz0, ra1, 0.0, rz1)
            col_box(f"{name}_{side}{i}", *lo, *hi)
        for i, op in enumerate(sorted(ops, key=lambda o: o.offset)):
            on_dado = bool(wainscot) and (wainscot is True or side in wainscot) and op.sill >= WAINSCOT_H + 0.02
            _opening_trim(T, op, trim_mat, wall_mat, apron=not on_dado)
            if op.passable and op.nav:
                lo, hi = _aabb(M, op.offset, -t, 0, op.offset + op.width, 0.0, 0)
                nav_box(f"{name}_door_{side}{i}", lo.x, lo.y, hi.x, hi.y, z0 + op.sill)
            if op.kind == "window" and op.sash:
                window_sash(f"{name}_sash_{side}{i}", op)
    # skirting
    cw = Opening.CASING
    floor_ex = [(w, None, None) for w in ("s", "e", "n", "w") if w not in walls]
    for op in openings:
        if op.passable and op.sill < 0.25:
            floor_ex.append((op.wall, op.offset + Opening.JAMB - Opening.REVEAL - cw - 0.008,
                             op.offset + op.width - Opening.JAMB + Opening.REVEAL + cw + 0.008))
    if skirting:
        for pts, closed in _perimeter_paths(x0, y0, x1, y1, floor_ex):
            g.sweep(SKIRT_PROFILE, pts, z0, trim_mat, closed=closed)
    if crown and ceiling:
        top_ex = [(w, None, None) for w in ("s", "e", "n", "w") if w not in walls]
        for pts, closed in _perimeter_paths(x0, y0, x1, y1, top_ex):
            g.sweep(_crown_profile(), pts, z0 + height, crown_mat, closed=closed)
    if wainscot:
        wsides = walls if wainscot is True else wainscot
        w_ex = [(w, None, None) for w in ("s", "e", "n", "w") if w not in wsides]
        for op in openings:
            if op.passable and op.sill < 0.25 or (op.kind == "window" and op.sill < WAINSCOT_H + 0.02):
                w_ex.append((op.wall, op.offset + Opening.JAMB - Opening.REVEAL - cw - 0.008,
                             op.offset + op.width - Opening.JAMB + Opening.REVEAL + cw + 0.008))
        for i, (pts, closed) in enumerate(_perimeter_paths(x0, y0, x1, y1, w_ex)):
            _wainscot_run(T, pts, closed, z0, trim_mat)
    return T.finish(collide=False)


# ----------------------------------------------------------------------------- wainscot


def _wainscot_run(T, pts, closed, z0, material, height=WAINSCOT_H, panel_w=0.6):
    """Dado: a flat Mobile board 12 mm proud of the wall, with Laptop stiles, rails and fielded panels
    standing on the board's face (never within 8 mm of a parallel face they overlap)."""
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    B = 0.012            # board face: clear of the wall face
    th = 0.016           # stile/rail projection in front of the board
    g.sweep([(0.0, 0.3), (B, 0.3), (B, 0.76), (0.0, 0.76)], pts, z0, material, closed=closed)
    rail = [(0.0, 0.0), (B + th, 0.0), (B + th, 0.1), (0.0, 0.1)]
    gl.sweep([(d, h + 0.2) for d, h in rail], pts, z0, material, closed=closed)
    gl.sweep([(d, h + 0.76) for d, h in rail], pts, z0, material, closed=closed)
    g.sweep([(d, h + height - 0.045) for d, h in CAP_RAIL_PROFILE], pts, z0, material, closed=closed)
    n = len(pts)
    segs = range(n) if closed else range(n - 1)
    for i in segs:
        p, q = Vector(pts[i]), Vector(pts[(i + 1) % n])
        L = (q - p).length
        u = (q - p).normalized()
        nrm = Vector((-u.y, u.x))
        s0 = B + th if (closed or i > 0) else 0.0
        s1 = L - (B + th if (closed or i < n - 2) else 0.0)
        if s1 - s0 < 0.2:
            continue
        M = _axes_frame((p.x, p.y, z0), (u.x, u.y, 0), (nrm.x, nrm.y, 0))
        Mb = M @ Matrix.Translation(Vector((0.0, B, 0.0)))
        stile = 0.07
        bays = max(1, int(round((s1 - s0 - stile) / (panel_w + stile))))
        bw = (s1 - s0 - stile * (bays + 1)) / bays
        for b in range(bays + 1):
            a = s0 + b * (bw + stile)
            gl.box((a, 0, 0.3), (a + stile, th, 0.76), material, Mb)
        for b in range(bays):
            a = s0 + stile + b * (bw + stile)
            gl.raised_panel(a, a + bw, 0.3, 0.76, material, Mb, t_edge=0.010, t_field=0.018, slope=0.04)
            # panel moulding (ultra): bead around the field, standing 12 mm proud of the panel edge
            for (ba0, bz0, ba1, bz1) in ((a, 0.3, a + bw, 0.312), (a, 0.748, a + bw, 0.76),
                                         (a, 0.312, a + 0.012, 0.748), (a + bw - 0.012, 0.312, a + bw, 0.748)):
                gu.box((ba0, 0.010, bz0), (ba1, th + 0.012, bz1), material, Mb)


def panel_wainscot(name, path, z0, closed=False, material="varnishedWood", height=0.92, panel_w=0.6):
    """Panelled dado along a horizontal polyline; the wall is on the RIGHT of the path direction."""
    T = Tiered(name)
    _wainscot_run(T, [tuple(p) for p in path], closed, z0, material, height, panel_w)
    return T.finish(collide=False)


# ----------------------------------------------------------------------------- windows and doors


def window_sash(name, op, material=("paintedTimber", "e8dcc4"), glass="glass"):
    """Double-hung sash window filling a window opening: two sashes, muntins, glass, stops."""
    if op.M is None:
        raise ValueError("window_sash needs an opening already resolved by room()")
    T = Tiered(name)
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    M, t, jt = op.M, op.t, Opening.JAMB
    a0, a1 = op.offset + jt, op.offset + op.width - jt
    z0, z1 = op.sill, op.head - jt
    mid = (z0 + z1) / 2
    st, tr, mr, br, mu = 0.05, 0.05, 0.035, 0.075, 0.02
    cols, rows = op.lites
    dl, du = -0.02, -0.062
    sashes = [(z0, mid + mr / 2, dl, "lower"), (mid - mr / 2, z1, du, "upper")]
    for (sz0, sz1, dfront, which) in sashes:
        d0, d1 = dfront - 0.038, dfront
        g.box((a0, d0, sz0), (a0 + st, d1, sz1), material, M)
        g.box((a1 - st, d0, sz0), (a1, d1, sz1), material, M)
        bot = br if which == "lower" else mr
        top = mr if which == "lower" else tr
        g.box((a0 + st, d0, sz0), (a1 - st, d1, sz0 + bot), material, M)
        g.box((a0 + st, d0, sz1 - top), (a1 - st, d1, sz1), material, M)
        ga0, ga1, gz0, gz1 = a0 + st, a1 - st, sz0 + bot, sz1 - top
        gl.box((ga0, (d0 + d1) / 2 - 0.003, gz0), (ga1, (d0 + d1) / 2 + 0.003, gz1), glass, M)
        for c in range(1, cols):
            a = ga0 + (ga1 - ga0) * c / cols
            g.box((a - mu / 2, d0 + 0.006, gz0), (a + mu / 2, d1 - 0.004, gz1), material, M)
        for r in range(1, rows // 2 if rows > 2 else 1):
            z = gz0 + (gz1 - gz0) * r / (rows // 2)
            g.box((ga0, d0 + 0.006, z - mu / 2), (ga1, d1 - 0.004, z + mu / 2), material, M)
    # stops and parting bead
    for a, b in ((a0, a0 + 0.018), (a1 - 0.018, a1)):
        gl.box((a, dl + 0.001, z0), (b, dl + 0.016, z1), material, M, bevel=0.003, edges={"+y"})
        gl.box((a, du + 0.001, z0), (b, dl - 0.039, z1), material, M)
    # sash lock and lifts
    gu.box((0.5 * (a0 + a1) - 0.035, dl - 0.03, mid + mr / 2), (0.5 * (a0 + a1) + 0.035, dl - 0.01, mid + mr / 2 + 0.012),
           "brass", M, bevel=0.003)
    for a in (a0 + 0.15, a1 - 0.15):
        gu.box((a - 0.02, dl, z0 + 0.03), (a + 0.02, dl + 0.018, z0 + 0.045), "brass", M, bevel=0.004)
    return T.finish(collide=False)


def _door_leaf(op, kind, hinge, leaf_mat, hardware_mat, panels=4, glazed=False):
    """Shared leaf geometry. Returns (Geo in leaf space, world matrix at the hinge pin, open_yaw, u, leaf width)."""
    M, t, jt = op.M, op.t, Opening.JAMB
    gap, T_leaf = 0.003, 0.044
    ca0, ca1 = op.offset + jt + gap, op.offset + op.width - jt - gap
    lw = ca1 - ca0
    lh = op.head - jt - gap - op.sill - 0.008
    A = (M.to_3x3() @ Vector((1, 0, 0))).normalized()
    N = (M.to_3x3() @ Vector((0, 1, 0))).normalized()
    u = A if hinge == "low" else -A
    a_h = ca0 if hinge == "low" else ca1
    d_face = -0.008 if kind == "hinged" else -t / 2 + T_leaf / 2
    pivot = op.world(a_h, d_face, op.sill + 0.008)
    left = Vector((-u.y, u.x, 0.0))
    into_room = left.dot(N) > 0
    ya, yb = (-T_leaf, 0.0) if into_room else (0.0, T_leaf)
    open_yaw = (math.pi / 2 if into_room else -math.pi / 2)
    yaw = math.atan2(u.y, u.x)
    mw = Matrix.Translation(pivot) @ Matrix.Rotation(yaw, 4, "Z")

    g = Geo()
    st, top_r, lock_r, bot_r, mull = 0.115, 0.115, 0.2, 0.24, 0.1
    lock_z = 0.86
    g.box((0, ya, 0), (st, yb, lh), leaf_mat)
    g.box((lw - st, ya, 0), (lw, yb, lh), leaf_mat)
    g.box((st, ya, lh - top_r), (lw - st, yb, lh), leaf_mat)
    g.box((st, ya, 0), (lw - st, yb, bot_r), leaf_mat)
    g.box((st, ya, lock_z), (lw - st, yb, lock_z + lock_r), leaf_mat)
    cx = lw / 2
    yc = (ya + yb) / 2
    pan = Matrix.Translation(Vector((0, yc, 0)))
    if panels == 2 or glazed:
        g.raised_panel(st, lw - st, bot_r, lock_z, leaf_mat, M=pan, t_edge=0.008, t_field=0.015, slope=0.045, double=True)
        if glazed:
            g.box((st, yc - 0.003, lock_z + lock_r), (lw - st, yc + 0.003, lh - top_r), "glass")
            for i in range(1, 3):
                z = lock_z + lock_r + (lh - top_r - lock_z - lock_r) * i / 3
                g.box((st, yc - 0.012, z - 0.01), (lw - st, yc + 0.012, z + 0.01), leaf_mat)
        else:
            g.raised_panel(st, lw - st, lock_z + lock_r, lh - top_r, leaf_mat, M=pan, t_edge=0.008, t_field=0.015, slope=0.045,
                           double=True)
    else:
        g.box((cx - mull / 2, ya, bot_r), (cx + mull / 2, yb, lock_z), leaf_mat)
        g.box((cx - mull / 2, ya, lock_z + lock_r), (cx + mull / 2, yb, lh - top_r), leaf_mat)
        for (pa0, pa1) in ((st, cx - mull / 2), (cx + mull / 2, lw - st)):
            for (pz0, pz1) in ((bot_r, lock_z), (lock_z + lock_r, lh - top_r)):
                g.raised_panel(pa0, pa1, pz0, pz1, leaf_mat, M=pan, t_edge=0.008, t_field=0.015, slope=0.045, double=True)
    # hardware: knob roses, knobs and escutcheons both faces, hinges
    kx = lw - 0.065
    for side in (ya, yb):
        sgn = 1 if side == yb else -1
        rot = Matrix.Rotation(-sgn * math.pi / 2, 4, "X")
        base = Matrix.Translation(Vector((kx, side, lock_z + 0.1)))
        g.lathe([(0.0, 0.0), (0.03, 0.0), (0.012, 0.01), (0.009, 0.045), (0.028, 0.062), (0.0, 0.082)], (0, 0, 0), hardware_mat,
                segments=6, M=base @ rot)
    if kind == "hinged":
        for hz in (0.22, lh - 0.25):
            g.box((-0.004, ya - 0.010 if into_room else yb - 0.003, hz), (0.03, ya + 0.003 if into_room else yb + 0.010, hz + 0.1),
                  hardware_mat)
    return g, mw, open_yaw, u, lw


def door(door_id, op, kind="hinged", from_zone=None, to_zone=None, transition_hotspot=None, hinge="low",
         leaf_mat="varnishedWood", hardware_mat="brass", starts_open=False, panels=4, glazed=False):
    """Panelled door leaf as node DOOR_<doorId> (origin at the hinge pin) plus COL_door_<doorId>.
    A hinged leaf swings into the room that owns `op`; openYawRad is added to the node's closed
    yaw. `hinge` = 'low' or 'high': which end of the opening (along the wall axis) carries the hinges.
    kind="slide" makes a pocket door that slides into the wall towards the hinge end.
    Pass hardware_mat=leaf_mat to keep the leaf to one draw call."""
    if op.M is None:
        raise ValueError("door needs an opening already resolved by room()")
    if kind not in ("hinged", "slide"):
        raise ValueError("door kind must be hinged or slide")
    g, mw, open_yaw, u, lw = _door_leaf(op, kind, hinge, leaf_mat, hardware_mat, panels, glazed)
    name = f"DOOR_{door_id}"
    obj = g.build(name, matrix_world=mw)
    obj["sotgg_door_id"] = door_id
    obj["sotgg_from_zone"] = from_zone or ""
    obj["sotgg_to_zone"] = to_zone or from_zone or ""
    obj["sotgg_motion"] = kind
    if kind == "hinged":
        obj["sotgg_open_yaw"] = open_yaw
    else:
        off = u * (lw + 0.02)
        obj["sotgg_slide_offset"] = [off.x, off.y, off.z]
    if transition_hotspot:
        obj["sotgg_transition_hotspot"] = transition_hotspot
    obj["sotgg_starts_open"] = bool(starts_open)
    obj["sotgg_solid_id"] = f"door_{door_id}"
    lo, hi = _aabb(op.M, op.offset, -op.t, op.sill, op.offset + op.width, 0.0, op.head)
    col_box(f"door_{door_id}", *lo, *hi)
    return obj


def static_door(name, op, hinge="low", open_deg=0.0, leaf_mat="varnishedWood", hardware_mat=None, panels=4, glazed=False,
                collide=True, tier_level=None):
    """A non-interactive door leaf merged into the static mesh (a locked closet, a tradesman's door,
    a door left ajar). open_deg swings it into the owning room. Closed leaves get a COL_ solid."""
    if op.M is None:
        raise ValueError("static_door needs an opening already resolved by room()")
    g, mw, open_yaw, u, lw = _door_leaf(op, "hinged", hinge, leaf_mat, hardware_mat or leaf_mat, panels, glazed)
    if open_deg:
        mw = mw @ Matrix.Rotation(math.copysign(math.radians(open_deg), open_yaw), 4, "Z")
    obj = g.build(name, matrix_world=mw, tier=tier_level)
    if collide and not open_deg:
        lo, hi = _aabb(op.M, op.offset, -op.t, op.sill, op.offset + op.width, 0.0, op.head)
        col_box(name, *lo, *hi)
    return obj


# ----------------------------------------------------------------------------- furniture and millwork


def bevel_box(name, lo, hi, material, bevel=0.01, segments=2, collide=False, tier_level=None, highlight=False):
    """A single bevelled block in world coordinates."""
    g = Geo()
    g.box(lo, hi, material, bevel=bevel, segments=segments)
    o = g.build(name, tier=tier_level, highlight=highlight)
    if collide:
        col_box(name, *lo, *hi)
    return o


def box_prop(name, at, size, material, facing="n", plinth=0.08, top_overhang=0.02, collide=True, tier_level=None):
    """Cabinet/chest block: recessed plinth, bevelled carcass with a fielded front panel, moulded top."""
    w, d, h = size
    M = frame(at, facing)
    T = Tiered(name)
    g = T["mobile"]
    g.box((-w / 2 + 0.02, -d / 2 + 0.02, 0), (w / 2 - 0.02, d / 2 - 0.03, plinth), material, M, bevel=0.004)
    g.box((-w / 2, -d / 2, plinth), (w / 2, d / 2, h - 0.03), material, M, bevel=0.008, segments=2)
    g.box((-w / 2 - top_overhang, -d / 2 - top_overhang * 0.5, h - 0.03), (w / 2 + top_overhang, d / 2 + top_overhang, h),
          material, M, bevel=0.01, segments=2, edges={"+z", "+y", "+x", "-x"})
    g.raised_panel(-w / 2 + 0.06, w / 2 - 0.06, plinth + 0.06, h - 0.1, material,
                   M=M @ Matrix.Translation(Vector((0, d / 2, 0))), t_edge=0.004, t_field=0.01, slope=0.04)
    T.cols.append(_aabb(M, -w / 2 - top_overhang, -d / 2, 0, w / 2 + top_overhang, d / 2 + top_overhang, h))
    if tier_level:
        for o in T.finish(collide):
            tier(o, tier_level)
        return
    return T.finish(collide)


def _add_turned_leg(g, M, base, height, radius, material, square_top=0.12, segments=10):
    x, y, z = base
    turned = height - square_top
    g.lathe(_scaled(LEG_PROFILE, turned, radius), (x, y, z), material, segments=segments, M=M)
    if square_top > 0:
        s = radius * 0.95
        g.box((x - s, y - s, z + turned), (x + s, y + s, z + height), material, M, bevel=0.004)


def turned_leg(name, base, height=0.72, radius=0.034, material="varnishedWood", square_top=0.12, tier_level=None):
    """A lathe-turned leg (bulb, collars, foot) with a square pommel for apron joints."""
    g = Geo()
    _add_turned_leg(g, None, base, height, radius, material, square_top)
    return g.build(name, tier=tier_level)


def lathe_prop(name, profile, at, material, segments=16, tier_level=None, highlight=False):
    """Any surface of revolution: profile = [(radius, z)] bottom to top, placed at `at`."""
    g = Geo()
    g.lathe(profile, at, material, segments=segments)
    return g.build(name, tier=tier_level, highlight=highlight)


def table(name, at, size=(1.2, 0.8), height=0.76, material="varnishedWood", facing="n", collide=True):
    """Table: rounded-edge top, aprons, four turned legs."""
    w, d = size
    M = frame(at, facing)
    T = Tiered(name)
    g = T["mobile"]
    top_t = 0.032
    g.box((-w / 2, -d / 2, height - top_t), (w / 2, d / 2, height), material, M, bevel=0.012, segments=2,
          edges={"+z", "v+x", "v-x", "v+y", "v-y"})
    inset, lr = 0.07, 0.034
    ah = 0.1
    for sx in (-1, 1):
        for sy in (-1, 1):
            lx, ly = sx * (w / 2 - inset), sy * (d / 2 - inset)
            # Mobile: plain square leg kept inside the turned profile; Laptop: the turned leg
            _post(g, M, lx, ly, 0.0, height - top_t, 0.0135, material)
            g.box((lx - lr * 0.95, ly - lr * 0.95, height - top_t - 0.13), (lx + lr * 0.95, ly + lr * 0.95, height - top_t), material, M)
            T["laptop"].lathe(_scaled(LEG_PROFILE, height - top_t - 0.13, lr), (lx, ly, 0), material, segments=6, M=M)
    ao = 0.026
    za0, za1 = height - top_t - ah, height - top_t
    g.box((-w / 2 + inset, -d / 2 + inset - lr + ao - 0.022, za0), (w / 2 - inset, -d / 2 + inset - lr + ao, za1), material, M, bevel=0.004, edges={"-y", "+y"})
    g.box((-w / 2 + inset, d / 2 - inset + lr - ao, za0), (w / 2 - inset, d / 2 - inset + lr - ao + 0.022, za1), material, M, bevel=0.004, edges={"-y", "+y"})
    g.box((-w / 2 + inset - lr + ao - 0.022, -d / 2 + inset, za0), (-w / 2 + inset - lr + ao, d / 2 - inset, za1), material, M, bevel=0.004, edges={"-x", "+x"})
    g.box((w / 2 - inset + lr - ao, -d / 2 + inset, za0), (w / 2 - inset + lr - ao + 0.022, d / 2 - inset, za1), material, M, bevel=0.004, edges={"-x", "+x"})
    # apron bead (laptop)
    T["laptop"].box((-w / 2 + inset, -d / 2 + inset - lr + ao - 0.028, za0), (w / 2 - inset, -d / 2 + inset - lr + ao - 0.02, za0 + 0.014),
                    material, M, bevel=0.004)
    T["laptop"].box((-w / 2 + inset, d / 2 - inset + lr - ao + 0.02, za0), (w / 2 - inset, d / 2 - inset + lr - ao + 0.028, za0 + 0.014),
                    material, M, bevel=0.004)
    T.cols.append(_aabb(M, -w / 2, -d / 2, 0, w / 2, d / 2, height))
    return T.finish(collide)


def _lcg(seed):
    state = [seed & 0x7FFFFFFF or 1]

    def rnd():
        state[0] = (1103515245 * state[0] + 12345) & 0x7FFFFFFF
        return state[0] / 0x7FFFFFFF

    return rnd


def _seed(s):
    h = 2166136261
    for ch in s.encode():
        h = ((h ^ ch) * 16777619) & 0xFFFFFFFF
    return h


BOOK_TINTS = ("5a1f1b", "1f3a2e", "2b2f4a", "6b4a1e")


def bookshelf(name, at, facing="n", width=1.2, height=2.1, depth=0.36, material="varnishedWood", shelves=5,
              book_tints=None, collide=True, fill=0.86, band=None):
    """Open bookcase (kept for old level scripts): delegates to sotgg_props.bookcase (bookSpines rows)."""
    return bookcase(name, at, facing, width=width, height=height, depth=depth, shelves=shelves, wood=material, fill=fill,
                    collide=collide)


def fireplace(name, at, facing="n", breast_top=3.0, breast_width=2.0, breast_depth=0.38, opening_w=0.76, opening_h=0.84,
              wall_mat="wallpaper", surround_mat="varnishedWood", hearth_mat=("concrete", "3b3633"), brick_mat="redBrick",
              iron_mat="wroughtIron", skirting_mat="varnishedWood", crown_mat="plaster", collide=True):
    """Chimney breast to `breast_top` (relative to at.z) with a brick firebox, cast-iron arched insert,
    pilastered mantel surround with frieze, moulded shelf, hearth slab, fender and grate."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    BW, BD, CW, OH = breast_width, breast_depth, opening_w, opening_h
    # chimney breast around the firebox cavity
    g.box((-BW / 2, 0, 0), (-CW / 2, BD, breast_top), wall_mat, M)
    g.box((CW / 2, 0, 0), (BW / 2, BD, breast_top), wall_mat, M)
    g.box((-CW / 2, 0, OH), (CW / 2, BD, breast_top), wall_mat, M)
    # firebox
    g.box((-CW / 2, 0, 0), (CW / 2, 0.06, OH), brick_mat, M)
    for sgn in (-1, 1):
        g.prism([(sgn * CW / 2, 0.06), (sgn * (CW / 2 - 0.14), 0.06), (sgn * CW / 2, BD - 0.02)], (0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, OH), brick_mat, M)
    g.box((-CW / 2, 0.06, 0), (CW / 2, BD, 0.02), brick_mat, M)
    g.box((-CW / 2, 0.06, OH - 0.025), (CW / 2, BD, OH), iron_mat, M)
    # cast iron arched insert (two mirrored halves)
    IW, IH = CW + 0.16, OH + 0.1
    HW = CW - 0.06
    spring = OH - HW / 2
    for sgn in (-1, 1):
        arc = _arc(0.0, spring, HW / 2, math.pi / 2, math.pi if sgn < 0 else 0.0, 10)
        poly = [(0.0, IH), (sgn * IW / 2, IH), (sgn * IW / 2, 0.0), (sgn * HW / 2, 0.0)] + list(reversed(arc))
        g.prism(poly, (0, BD, 0), (1, 0, 0), (0, 0, 1), (0, 0.018, 0), iron_mat, M)
    gl.prism([(a, b) for a, b in _arc(0.0, spring, HW / 2 + 0.03, math.pi, 0.0, 14)] +
             [(a, b) for a, b in _arc(0.0, spring, HW / 2 + 0.005, 0.0, math.pi, 14)],
             (0, BD + 0.018, 0), (1, 0, 0), (0, 0, 1), (0, 0.012, 0), "brass", M)
    # surround: pilasters, frieze, shelf
    PW, SD = 0.19, 0.05
    y0, y1 = BD, BD + SD
    for sgn in (-1, 1):
        xa, xb = sorted((sgn * IW / 2, sgn * (IW / 2 + PW)))
        g.box((xa - 0.012, y0, 0.03), (xb + 0.012, y1 + 0.02, 0.25), surround_mat, M, bevel=0.006, segments=2, edges={"+y", "+z"})
        g.box((xa, y0, 0.25), (xb, y1, IH - 0.12), surround_mat, M, bevel=0.004)
        g.raised_panel(xa + 0.035, xb - 0.035, 0.32, IH - 0.19, surround_mat, M=M @ Matrix.Translation(Vector((0, y1, 0))),
                       t_edge=0.004, t_field=0.01, slope=0.025)
        g.box((xa - 0.012, y0, IH - 0.12), (xb + 0.012, y1 + 0.02, IH), surround_mat, M, bevel=0.006, segments=2, edges={"+y", "-z"})
    FW = IW + 2 * PW
    g.box((-FW / 2, y0, IH), (FW / 2, y1, IH + 0.2), surround_mat, M, bevel=0.004)
    g.raised_panel(-IW / 2 + 0.02, IW / 2 - 0.02, IH + 0.035, IH + 0.165, surround_mat, M=M @ Matrix.Translation(Vector((0, y1, 0))),
                   t_edge=0.004, t_field=0.009, slope=0.03)
    bed = [(0.0, 0.0), (0.006, 0.0), (0.006, 0.006), (0.02, 0.016), (0.034, 0.03), (0.04, 0.04), (0.0, 0.04)]
    g.sweep(bed, [(-FW / 2, y0), (-FW / 2, y1), (FW / 2, y1), (FW / 2, y0)], IH + 0.16, surround_mat, M=M)
    SW = FW + 0.14
    shelf_z = IH + 0.2
    g.box((-SW / 2, y0 - 0.0, shelf_z), (SW / 2, BD + 0.24, shelf_z + 0.045), surround_mat, M, bevel=0.014, segments=3,
          edges={"+y", "+x", "-x"})
    # hearth, fender, grate
    g.box((-SW / 2, BD, 0), (SW / 2, BD + 0.5, 0.03), hearth_mat, M, bevel=0.006, edges={"+z"})
    g.box((-CW / 2, BD - 0.02, 0), (CW / 2, BD, 0.03), hearth_mat, M)
    fender = [(-0.008, 0.03), (0.0, 0.03), (0.0, 0.09), (0.008, 0.098), (0.004, 0.11), (-0.008, 0.11)]
    gl.sweep(fender, [(SW / 2 - 0.04, BD + 0.06), (SW / 2 - 0.04, BD + 0.45), (-SW / 2 + 0.04, BD + 0.45), (-SW / 2 + 0.04, BD + 0.06)],
             0.0, "brass", M=M)
    for i in range(5):
        x = -0.2 + 0.1 * i
        gl.box((x - 0.008, 0.14, 0.04), (x + 0.008, BD - 0.03, 0.06), iron_mat, M, bevel=0.003)
    for z in (0.12, 0.2):
        gl.box((-0.24, BD - 0.05, z - 0.008), (0.24, BD - 0.035, z + 0.008), iron_mat, M, bevel=0.003)
    for x in (-0.22, 0.22):
        gl.box((x - 0.01, BD - 0.05, 0.02), (x + 0.01, BD - 0.03, 0.24), iron_mat, M, bevel=0.003)
        gu.lathe([(0.0, 0.0), (0.016, 0.0), (0.02, 0.02), (0.01, 0.035), (0.0, 0.04)], (x, BD - 0.04, 0.24), "brass", segments=10, M=M)
    wrap = [(-BW / 2, 0.0), (-BW / 2, BD), (BW / 2, BD), (BW / 2, 0.0)]
    skirt_path = [(-BW / 2, 0.0), (-BW / 2, BD), (-SW / 2 - 0.01, BD)]
    g.sweep(SKIRT_PROFILE, skirt_path, 0.0, skirting_mat, M=M)
    g.sweep(SKIRT_PROFILE, [(SW / 2 + 0.01, BD), (BW / 2, BD), (BW / 2, 0.0)], 0.0, skirting_mat, M=M)
    if crown_mat is not None:
        g.sweep(_crown_profile(), wrap, breast_top, crown_mat, M=M)
    T.cols.append(_aabb(M, -BW / 2, 0, 0, BW / 2, BD + SD + 0.02, breast_top))
    T.cols.append(_aabb(M, -SW / 2, BD, shelf_z, SW / 2, BD + 0.24, shelf_z + 0.045))
    return T.finish(collide)


def clock_dial_details(g, face, radius, material, hour, minute, minute_ticks=False,
                       *, hour_length=0.51, minute_length=0.74):
    """Add a calibrated dial and two hands. Local XY is the face, +Z points at the viewer."""
    count = 60 if minute_ticks else 12
    relief = min(0.010, 0.04 * radius)
    for tick in range(count):
        major = not minute_ticks or tick % 5 == 0
        angle = -math.tau * tick / count
        width = radius * (0.038 if major else 0.019)
        transform = face @ Matrix.Rotation(angle, 4, "Z")
        g.box((-width / 2, radius * (0.80 if major else 0.88), 0),
              (width / 2, radius * 0.96, relief), material, transform)

    for turns, length, width, depth in ((hour / 12 + minute / 720, hour_length, 0.084, relief),
                                        (minute / 60, minute_length, 0.054, relief * 2)):
        tip = radius * length
        half_width = radius * width / 2
        outline = [(-half_width, -radius * 0.13), (half_width, -radius * 0.13),
                   (half_width, tip * 0.78), (0, tip), (-half_width, tip * 0.78)]
        transform = face @ Matrix.Rotation(-math.tau * turns, 4, "Z")
        g.prism(outline, (0, 0, depth), (1, 0, 0), (0, 1, 0),
                (0, 0, relief), material, transform)
    hub = radius * 0.075
    g.lathe([(0, 0), (hub, 0), (hub, relief * 3.5), (0, relief * 3.5)],
            (0, 0, 0), material, segments=10, M=face)


def mantel_clock(name, at, facing="n", material="varnishedWood", highlight=True, *, dial_time=None):
    """Small arched mantel clock (one object, kept as its own node when highlighted)."""
    M = frame(at, facing)
    g = Geo()
    g.box((-0.15, -0.06, 0), (0.15, 0.06, 0.03), material, M, bevel=0.008, segments=2, edges={"+z"})
    g.box((-0.12, -0.05, 0.03), (0.12, 0.05, 0.2), material, M, bevel=0.006, segments=2)
    arc = _arc(0.0, 0.2, 0.12, 0.0, math.pi, 12)
    g.prism(arc, (0, -0.05, 0), (1, 0, 0), (0, 0, 1), (0, 0.1, 0), material, M)
    face = Matrix.Translation(Vector((0, 0.05, 0.17))) @ Matrix.Rotation(-math.pi / 2, 4, "X")
    if dial_time is None:
        g.lathe([(0, 0), (0.075, 0), (0.075, 0.008), (0.065, 0.012), (0, 0.012)],
                (0, 0, 0), "brass", segments=12, M=M @ face)
        g.lathe([(0, 0.012), (0.06, 0.012), (0, 0.0135)],
                (0, 0, 0), ("paintedTimber", "e8dcc4"), segments=12, M=M @ face)
    else:
        # The enamel sits inside the brass recess instead of over a solid brass disk.
        g.lathe([(0, 0), (0.075, 0), (0.075, 0.012), (0.066, 0.029),
                 (0.061, 0.029), (0.061, 0.012), (0, 0.012)],
                (0, 0, 0), "brass", segments=24, M=M @ face)
        g.lathe([(0, 0.012), (0.06, 0.012), (0.06, 0.024), (0, 0.024)],
                (0, 0, 0), ("paintedTimber", "e8dcc4"), segments=24, M=M @ face)
        upright_dial = face @ Matrix.Translation((0, 0, 0.024)) @ Matrix.Rotation(math.pi, 4, "Z")
        clock_dial_details(g, M @ upright_dial, 0.06,
                           ("varnishedWood", "36241a"), *dial_time)
    for sx in (-0.13, 0.13):
        g.lathe([(0.0, -0.0), (0.012, 0.0), (0.016, 0.01), (0.0, 0.016)], (sx, 0.0, -0.015), "brass", segments=8, M=M)
    return g.build(name, highlight=highlight)


def _pendant_globe_round(globe, scale=1.03):
    """One Chaikin pass over a lathe profile (end points kept), then `scale` about the profile's middle: a smooth
    outline that encloses the polyline it was made from."""
    pts = list(globe)
    for _ in range(1):
        out = [pts[0]]
        for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
            out.append((0.75 * r0 + 0.25 * r1, 0.75 * z0 + 0.25 * z1))
            out.append((0.25 * r0 + 0.75 * r1, 0.25 * z0 + 0.75 * z1))
        out.append(pts[-1])
        pts = out
    zmid = 0.5 * (globe[0][1] + globe[-1][1])
    return [(0.0 if r == 0.0 else r * scale, zmid + (z - zmid) * scale) for r, z in pts]


def pendant_lamp(name, ceiling_at, drop=0.9, glass_hex="ffc98a", metal="brass", rose="plaster", round_glass=False):
    """Ceiling rose, rod, brass gallery and emissive glass globe, 8-sided. `round_glass=True` adds a round 16-sided
    shell on Laptop and Ultra (about 300 triangles a lamp and, in a chunk with no other Laptop emissive of that
    colour, one more draw call: off by default because several zones sit at their draw caps). Returns the bulb location."""
    x, y, zc = ceiling_at
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.2, 0.0), (0.16, -0.03), (0.06, -0.05), (0.0, -0.052)], (x, y, zc), rose, segments=10)
    g.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, -drop + 0.12), (0.0, -drop + 0.12)], (x, y, zc - 0.05), metal, segments=5)
    zb = zc - 0.05 - drop
    g.lathe([(0.0, 0.17), (0.03, 0.17), (0.05, 0.13), (0.075, 0.1), (0.0, 0.1)], (x, y, zb), metal, segments=10)
    globe = [(0.0, -0.11), (0.06, -0.095), (0.095, -0.04), (0.1, 0.03), (0.07, 0.09), (0.0, 0.1)]
    g.lathe(globe, (x, y, zb), ("emissive", glass_hex), segments=8)
    # Laptop and Ultra: a round 16-sided glass shell 3 % outside the 8-sided Mobile globe, so the lit silhouette is
    # round (the shell encloses the Mobile globe; both are the same emissive colour, so nothing shows through)
    if round_glass:
        gl.lathe(_pendant_globe_round(globe), (x, y, zb), ("emissive", glass_hex), segments=16)
    gl.lathe([(0.0, -0.105), (0.02, -0.105), (0.025, -0.12), (0.008, -0.14), (0.0, -0.145)], (x, y, zb), metal, segments=6)
    T.finish(collide=False)
    return Vector((x, y, zb))


def table_lamp(name, at, glass_hex="ffc98a", metal="brass"):
    """Brass column lamp with an emissive glass shade. Returns bulb location."""
    x, y, z = at
    g = Geo()
    g.lathe([(0.0, 0.0), (0.08, 0.0), (0.06, 0.03), (0.015, 0.1), (0.02, 0.2), (0.012, 0.3), (0.0, 0.32)], (x, y, z), metal, segments=10)
    shade = [(0.0, 0.31), (0.08, 0.31), (0.128, 0.355), (0.14, 0.4), (0.11, 0.455), (0.05, 0.48), (0.0, 0.484)]
    g.lathe(shade, (x, y, z), ("emissive", glass_hex), segments=12)
    g.build(name)
    return Vector((x, y, z + 0.38))


RUG_T = 0.012   # rug top sits 12 mm above the floor: clear of the depth-fight band (check_level COPLANAR_GAP 8 mm)


def rug(name, x0, y0, x1, y1, z, tint="7a2e2e", border="3b2a4a"):
    """Flat rug, 12 mm thick: the field (Mobile) and a contrasting border ring around it (Laptop)."""
    T = Tiered(name)
    th, b = RUG_T, 0.12
    T["mobile"].box((x0 + b, y0 + b, z), (x1 - b, y1 - b, z + th), ("rug", tint))
    # border ring around (never under) the field: no two faces share the rug's top plane over the same area
    gl = T["laptop"]
    gl.box((x0, y0, z), (x1, y0 + b, z + th), ("rug", border))
    gl.box((x0, y1 - b, z), (x1, y1, z + th), ("rug", border))
    gl.box((x0, y0 + b, z), (x0 + b, y1 - b, z + th), ("rug", border))
    gl.box((x1 - b, y0 + b, z), (x1, y1 - b, z + th), ("rug", border))
    return T.finish(collide=False)


# ----------------------------------------------------------------------------- balustrades and stairs


def _newel(g, M, x, y, z, height=1.15, material="varnishedWood"):
    g.box((x - 0.085, y - 0.085, z), (x + 0.085, y + 0.085, z + 0.24), material, M, bevel=0.01, segments=2, edges={"+z", "v+x", "v-x", "v+y", "v-y"})
    g.box((x - 0.065, y - 0.065, z + 0.24), (x + 0.065, y + 0.065, z + height - 0.12), material, M, bevel=0.012)
    g.raised_panel(-0.04, 0.04, z + 0.32, z + height - 0.2, material,
                   M=(M or Matrix.Identity(4)) @ Matrix.Translation(Vector((x, y + 0.065, 0))), t_edge=0.002, t_field=0.006, slope=0.012)
    g.box((x - 0.085, y - 0.085, z + height - 0.12), (x + 0.085, y + 0.085, z + height - 0.07), material, M, bevel=0.012, segments=2)
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.03, 0.02), (0.045, 0.045), (0.055, 0.07), (0.045, 0.095), (0.02, 0.11), (0.0, 0.115)],
            (x, y, z + height - 0.07), material, segments=10, M=M)


def _baluster(T, M, x, y, zb, zt, material, segments=5):
    """Mobile: a plain square stick that stays hidden inside the turned shape. Laptop: square
    blocks top and bottom plus the lathe-turned shaft (baluster turnings are tier detail)."""
    blk = 0.06
    s = 0.019
    k = 0.0072
    T["mobile"].box((x - k, y - k, zb - 0.03), (x + k, y + k, zt + 0.01), material, M)
    gl = T["laptop"]
    gl.box((x - s, y - s, zb - 0.03), (x + s, y + s, zb + blk), material, M)
    gl.box((x - s, y - s, zt - blk), (x + s, y + s, zt + 0.01), material, M)
    gl.lathe(_scaled(BALUSTER_PROFILE, zt - zb - 2 * blk, 0.019, zb + blk), (x, y, 0), material, segments=segments, M=M)


def balustrade(name, p0, p1, z, height=0.92, material="varnishedWood", newel_start=True, newel_end=True, spacing=0.14,
               collide=True):
    """Level balustrade from p0 to p1 (x, y) on a floor at z: shoe rail, turned balusters,
    moulded handrail, optional panelled newels. Emits a COL_ railing solid."""
    P0, P1 = Vector((*p0, 0)), Vector((*p1, 0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    M = _axes_frame((P0.x, P0.y, z), (u.x, u.y, 0), (-u.y, u.x, 0))
    T = Tiered(name)
    g = T["mobile"]
    s0 = 0.065 if newel_start else 0.0
    s1 = L - (0.065 if newel_end else 0.0)
    g.box((s0, -0.03, 0), (s1, 0.03, 0.06), material, M, bevel=0.008, segments=2, edges={"+z"})
    rail_z = height - 0.058
    g.prism(HANDRAIL_PROFILE, (s0, 0, rail_z), (0, 1, 0), (0, 0, 1), (s1 - s0, 0, 0), material, M)
    n = max(1, int((s1 - s0) / spacing))
    for i in range(n):
        x = s0 + (s1 - s0) * (i + 0.5) / n
        _baluster(T, M, x, 0.0, 0.06, rail_z, material)
    if newel_start:
        _newel(g, M, 0.0, 0.0, 0.0, height + 0.18, material)
    if newel_end:
        _newel(g, M, L, 0.0, 0.0, height + 0.18, material)
    T.cols.append(_aabb(M, -0.09 if newel_start else 0.0, -0.05, 0, L + (0.09 if newel_end else 0.0), 0.05, height + 0.2))
    return T.finish(collide)


def landing(name, x0, y0, x1, y1, z, base_z=0.0, floor_mat="woodFloor", fascia_mat="varnishedWood",
            enclose_mat=None, enclose=("s", "w")):
    """Raised landing platform with nosed edges, fascia and a panelled enclosure below.
    Emits NAV_<name> at z and COL_<name>_under (top 0.4 m below z, so stair treads stay clear)."""
    T = Tiered(name)
    g = T["mobile"]
    enclose_mat = enclose_mat or fascia_mat
    g.box((x0, y0, z - 0.2), (x1, y1, z), floor_mat)
    sides = {"s": ((x0, y0), (x1, y0)), "e": ((x1, y0), (x1, y1)), "n": ((x1, y1), (x0, y1)), "w": ((x0, y1), (x0, y0))}
    for sd in enclose:
        (ax, ay), (bx, by) = sides[sd]
        L = math.hypot(bx - ax, by - ay)
        u = Vector(((bx - ax) / L, (by - ay) / L, 0))
        out = Vector((u.y, -u.x, 0))  # right of path = outside for CCW perimeter
        M = _axes_frame((ax, ay, 0), u, out)
        g.box((-0.0, 0.0, base_z), (L, 0.02, z - 0.2), enclose_mat, M)
        g.box((-0.02, 0.0, z - 0.24), (L + 0.02, 0.035, z - 0.02), fascia_mat, M, bevel=0.006, edges={"+y"})
        g.prism([(0.0, z - 0.03), (0.025, z - 0.03), (0.037, z - 0.018), (0.037, z - 0.008), (0.03, z), (0.0, z)],
                (0, 0, 0), (0, 1, 0), (0, 0, 1), (L, 0, 0), fascia_mat, M)
        g.sweep(SKIRT_PROFILE, [(0, 0.02), (L, 0.02)], base_z, fascia_mat, M=M)
        bays = max(1, int(round(L / 0.7)))
        bw = (L - 0.08 * (bays + 1)) / bays
        for b in range(bays):
            a = 0.08 + b * (bw + 0.08)
            g.raised_panel(a, a + bw, base_z + 0.3, z - 0.34, fascia_mat, M=M @ Matrix.Translation(Vector((0, 0.02, 0))),
                           t_edge=0.006, t_field=0.014, slope=0.045)
    nav_box(name, x0, y0, x1, y1, z)
    col_box(f"{name}_under", x0, y0, base_z, x1, y1, z - 0.4)
    T.finish(collide=False)


def stairs(name, start, direction, rise, run, width, steps, mat="varnishedWood", riser_mat=("paintedTimber", "e8dcc4"),
           open_side="right", balusters_per_tread=2, newel_bottom=True, newel_top=True, rail_height=0.9):
    """Straight flight. `start` = floor point at the face of the first riser on the stair centreline;
    `direction` = 'n'/'s'/'e'/'w' (uphill). Tread k (1..steps) has its top at start.z + k*rise.
    Builds nosed treads, risers, a wall string, a closed open-side string with turned balusters,
    moulded handrail, panelled newels and an enclosed spandrel. Emits NAV_<name>_tread_<kk>,
    COL_<name>_rail and stepped COL_<name>_under_<kk> solids under the flight.
    open_side: 'left' | 'right' | None (walls both sides) | 'both'. Returns key points."""
    if rise > STEP_MAX + 1e-9:
        raise ValueError(f"stair rise {rise} exceeds {STEP_MAX}")
    # local frame: X = uphill, Y = left of uphill
    fwd = {"n": (0, 1), "s": (0, -1), "e": (1, 0), "w": (-1, 0)}[direction]
    U = Vector((fwd[0], fwd[1], 0.0))
    Lft = Vector((-U.y, U.x, 0.0))
    M = _axes_frame(start, U, Lft)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    Wh = width / 2
    nose, tt, rt = 0.03, 0.032, 0.02
    slope = rise / run
    sides_open = {"left": [1], "right": [-1], "both": [1, -1], None: []}[open_side]
    sides_wall = [s for s in (1, -1) if s not in sides_open]
    string_open_t, string_wall_t = 0.045, 0.03
    v_lo = -Wh + (string_open_t if -1 in sides_open else string_wall_t)
    v_hi = Wh - (string_open_t if 1 in sides_open else string_wall_t)
    L = steps * run
    H = steps * rise
    for k in range(1, steps + 1):
        uf = (k - 1) * run - nose
        zb, zt = k * rise - tt, k * rise
        r = tt / 2
        poly = [(k * run, zb), (uf + r, zb)] + _arc(uf + r, zb + r, r, -math.pi / 2, -3 * math.pi / 2, 3)[1:] + [(k * run, zt)]
        g.prism(poly, (0, v_lo, 0), (1, 0, 0), (0, 0, 1), (0, v_hi - v_lo, 0), mat, M)
        g.box(((k - 1) * run, v_lo, (k - 1) * rise), ((k - 1) * run + rt, v_hi, zb), riser_mat, M)
        # scotia under the nosing (laptop)
        gl.prism([(0.0, 0.0), (0.014, 0.0), (0.0, -0.014)], ((k - 1) * run, v_lo, zb), (-1, 0, 0), (0, 0, 1), (0, v_hi - v_lo, 0), mat, M)
        u0, u1 = (k - 1) * run, k * run
        lo, hi = _aabb(M, u0, v_lo, 0, u1, v_hi, 0)
        nav_box(f"{name}_tread_{k:02d}", lo.x, lo.y, hi.x, hi.y, start[2] + zt)
        if k >= 3:
            lo, hi = _aabb(M, u0, -Wh, 0, u1, Wh, (k - 2) * rise - 0.02)
            col_box(f"{name}_under_{k:02d}", *lo, *hi)

    def z_pitch(u):
        return slope * u + rise

    us = -nose - 0.02
    # strings
    for s in (1, -1):
        is_open = s in sides_open
        top_off = 0.06 if is_open else 0.11
        bot_off = 0.3
        thick = string_open_t if is_open else string_wall_t
        u0 = (bot_off - rise) / slope
        cap = H + (0.12 if not is_open else 0.06)
        uc = (cap - rise - top_off) / slope
        poly = [(us, 0.0), (u0, 0.0), (L, z_pitch(L) - bot_off)]
        if uc < L:
            poly += [(L, cap), (uc, cap)]
        else:
            poly += [(L, z_pitch(L) + top_off)]
        poly += [(us, z_pitch(us) + top_off)]
        v0 = (Wh - thick) if s > 0 else -Wh
        g.prism(poly, (0, v0, 0), (1, 0, 0), (0, 0, 1), (0, thick, 0), mat, M)
        if is_open:
            # spandrel infill and stiles below the string
            vin = (Wh - 0.03) if s > 0 else (-Wh + 0.012)
            g.prism([(u0, 0.0), (L, 0.0), (L, z_pitch(L) - bot_off)], (0, vin, 0), (1, 0, 0), (0, 0, 1), (0, 0.018, 0), mat, M)
            # face plane of the framing (outside the infill), stiles, sloped top rail, raised panels
            vs, vdir = ((Wh - 0.012), 1) if s > 0 else (-Wh, -1)
            st_w, rail_w = 0.07, 0.07
            zb_end = z_pitch(L) - bot_off
            g.prism([(u0, 0.0), (L, zb_end), (L, zb_end - rail_w), (u0 + rail_w / slope, 0.0)],
                    (0, vs, 0), (1, 0, 0), (0, 0, 1), (0, 0.012, 0), mat, M)
            g.box((u0 - 0.02, vs, 0.0), (L, vs + 0.012, 0.16), mat, M, bevel=0.004, edges={"+z"})
            g.box((L - st_w, vs, 0.16), (L, vs + 0.012, zb_end - rail_w), mat, M)
            n_bay = max(1, int(round((L - u0) / 0.7)))
            edges_u = [u0 + (L - st_w - u0) * i / n_bay for i in range(n_bay + 1)]
            for i in range(1, n_bay):
                ua = edges_u[i]
                ztop = z_pitch(ua + st_w) - bot_off - rail_w + 0.01
                g.box((ua, vs, 0.16), (ua + st_w, vs + 0.012, ztop), mat, M)
            pan_y = vs + 0.012 if s < 0 else vs
            pan_M = M @ Matrix.Translation(Vector((0, pan_y, 0))) @ Matrix.Scale(-1 if s < 0 else 1, 4, Vector((0, 1, 0)))
            for i in range(n_bay):
                pa = edges_u[i] + (st_w if i > 0 else st_w * 0.5)
                pb = edges_u[i + 1]
                ztop = z_pitch(pa) - bot_off - rail_w - 0.04
                if ztop - 0.2 > 0.25 and pb - pa > 0.2:
                    g.raised_panel(pa + 0.03, pb - 0.03, 0.22, ztop, mat, M=pan_M, t_edge=0.004, t_field=0.01, slope=0.04)
    # balustrade on open sides
    out = {"top_z": start[2] + H, "length": L}
    for s in sides_open:
        vb = s * (Wh - string_open_t / 2)
        u_bot = -0.1
        u_top = L + 0.055
        rail_lo = rail_height - 0.058
        if newel_bottom:
            _newel(g, M, u_bot, vb, 0.0, rail_height + 0.25, mat)
        if newel_top:
            _newel(g, M, u_top, vb, H, rail_height + 0.25, mat)
        ra, rb = u_bot + 0.065, u_top - 0.065
        za, zb_ = z_pitch(ra) + rail_lo, z_pitch(rb) + rail_lo
        za = max(za, rail_lo + 0.25)
        g.prism(HANDRAIL_PROFILE, (ra, vb, za), (0, 1, 0), (0, 0, 1), (rb - ra, 0, zb_ - za), mat, M)
        n_per = balusters_per_tread
        for k in range(1, steps + 1):
            for j in range(n_per):
                ub = (k - 1) * run + run * (j + 0.5) / n_per
                if ub > rb - 0.03:
                    continue
                zb0 = z_pitch(ub) + 0.06
                zt0 = za + (zb_ - za) * (ub - ra) / (rb - ra)
                _baluster(T, M, ub, vb, zb0, zt0, mat)
        lo, hi = _aabb(M, u_bot - 0.09, vb - 0.05, 0.0, u_top + 0.09, vb + 0.05, H + rail_height + 0.25)
        col_box(f"{name}_rail" if len(sides_open) == 1 else f"{name}_rail_{'l' if s > 0 else 'r'}", *lo, *hi)
        p = M @ Vector((u_top, vb, H))
        out[f"top_newel_{'left' if s > 0 else 'right'}"] = (p.x, p.y, p.z)
    T.finish(collide=False)
    end = M @ Vector((L, 0, H))
    out["top_center"] = (end.x, end.y, end.z)
    return out


# ----------------------------------------------------------------------------- kit v2: generic slabs


def _p_slab(points, thickness, normal_hint=None):
    """Planar convex polygon (3D points) thickened by `thickness` against its normal (the normal
    is flipped to agree with normal_hint when given)."""
    pts = [Vector(p) for p in points]
    n = Vector((0.0, 0.0, 0.0))
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        n += Vector(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
    n.normalize()
    if normal_hint is not None and n.dot(Vector(normal_hint)) < 0:
        n = -n
    bm = bmesh.new()
    top = [bm.verts.new(p) for p in pts]
    bot = [bm.verts.new(p - n * thickness) for p in pts]
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    k = len(pts)
    for i in range(k):
        j = (i + 1) % k
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    return bm


def _geo_slab(self, points, thickness, material, normal_hint=None, M=None):
    return self.add(_p_slab(points, thickness, normal_hint), material, M)


Geo.slab = _geo_slab


def _post(g, M, x, y, z0, z1, half, material, taper=1.0):
    """Square (optionally tapered) post as a 4-sided lathe: cheap and rotation-free."""
    r0 = half * math.sqrt(2.0)
    g.lathe([(0.0, z0), (r0, z0), (r0 * taper, z1), (0.0, z1)], (x, y, 0.0), material, segments=4, M=M, phase=math.pi / 4)


# ----------------------------------------------------------------------------- kit v2: seating and tables


def chair(name, at, facing="n", wood="varnishedWood", fabric=("velvet", "6a3040"), seat_h=0.46, width=0.46, depth=0.47,
          back_h=0.97, arms=False, collide=True):
    """Eastlake side chair: tapered square legs, seat rails, upholstered pad, raked back posts with
    a crest rail and splat; laptop adds stretchers and a lower back rail. Origin = floor centre,
    front faces `facing`. Seat height 0.46 m."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    hw, hd = width / 2, depth / 2
    rail = 0.06
    for sx in (-1, 1):
        x = sx * (hw - 0.032)
        _post(g, M, x, hd - 0.032, 0.0, seat_h - 0.02, 0.019, wood, taper=0.7)
        _post(g, M, x, -hd + 0.032, 0.0, seat_h - 0.02, 0.019, wood, taper=0.8)
        g.box((x - 0.017, -hd + 0.008, seat_h - 0.02), (x + 0.017, -hd + 0.044, back_h - 0.05), wood, M)
        gl.box((x - 0.012, -hd + 0.03, 0.15), (x + 0.012, hd - 0.03, 0.18), wood, M)
        if arms:
            g.box((x - 0.025, -hd + 0.02, seat_h + 0.2), (x + 0.025, hd - 0.0, seat_h + 0.24), wood, M, bevel=0.008)
            _post(g, M, x, hd - 0.04, seat_h - 0.02, seat_h + 0.2, 0.014, wood)
    g.box((-hw, -hd, seat_h - rail), (hw, hd, seat_h - 0.012), wood, M)
    g.box((-hw + 0.012, -hd + 0.03, seat_h - 0.014), (hw - 0.012, hd - 0.006, seat_h + 0.04), fabric, M, bevel=0.02, segments=1,
          edges={"+z"})
    g.box((-hw - 0.012, -hd + 0.004, back_h - 0.085), (hw + 0.012, -hd + 0.05, back_h), wood, M, bevel=0.012, segments=1, edges={"+z"})
    g.box((-0.075, -hd + 0.016, seat_h + 0.04), (0.075, -hd + 0.038, back_h - 0.085), wood, M)
    gl.box((-hw + 0.03, -hd + 0.012, seat_h + 0.16), (hw - 0.03, -hd + 0.042, seat_h + 0.2), wood, M, bevel=0.004)
    gl.box((-hw + 0.03, hd - 0.04, 0.15), (hw - 0.03, hd - 0.02, 0.18), wood, M)
    T.cols.append(_aabb(M, -hw - 0.02, -hd, 0, hw + 0.02, hd, back_h))
    return T.finish(collide)


def side_table(name, at, size=(0.5, 0.5), height=0.68, wood="varnishedWood", round_top=True, collide=True):
    """Small lamp table: round (or square) moulded top, turned pedestal and three splayed feet."""
    x, y, z = at
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    r = size[0] / 2
    if round_top:
        g.lathe([(0.0, height - 0.03), (r, height - 0.03), (r + 0.01, height - 0.015), (r, height), (0.0, height)], (x, y, z), wood,
                segments=16)
    else:
        g.box((x - size[0] / 2, y - size[1] / 2, z + height - 0.03), (x + size[0] / 2, y + size[1] / 2, z + height), wood, bevel=0.01,
              segments=2)
    g.lathe([(0.0, 0.12), (0.05, 0.12), (0.035, 0.2), (0.022, 0.32), (0.04, 0.45), (0.025, height - 0.08), (0.04, height - 0.03),
             (0.0, height - 0.03)], (x, y, z), wood, segments=8)
    for i in range(3):
        a = math.pi / 2 + 2 * math.pi * i / 3
        Mf = Matrix.Translation(Vector((x, y, z))) @ Matrix.Rotation(a, 4, "Z")
        g.prism([(0.0, 0.12), (0.03, 0.15), (0.2, 0.04), (0.22, 0.0), (0.19, 0.0), (0.02, 0.08)], (0, -0.015, 0), (1, 0, 0), (0, 0, 1),
                (0, 0.03, 0), wood, Mf)
    T.cols.append(((x - r, y - r, z), (x + r, y + r, z + height)))
    return T.finish(collide)


# ----------------------------------------------------------------------------- kit v2: case furniture


def cabinet(name, at, facing="n", size=(1.6, 0.5, 0.95), wood="varnishedWood", doors=2, drawers=1, top_mat=None,
            upper=None, collide=True):
    """Sideboard / dresser / wardrobe family: plinth, carcass, moulded top, fielded doors with a
    drawer rail; `upper` = (height, depth, shelves) adds a glazed or open hutch (shelves) above.
    Origin = floor centre against the wall, front faces `facing`."""
    w, d, h = size
    M = frame(at, facing)
    T = Tiered(name)
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    top_mat = top_mat or wood
    pl = 0.09
    g.box((-w / 2 + 0.02, 0.0, 0.0), (w / 2 - 0.02, d - 0.03, pl), wood, M, bevel=0.004)
    g.box((-w / 2, 0.0, pl), (w / 2, d, h - 0.03), wood, M, bevel=0.006)
    g.box((-w / 2 - 0.025, 0.0, h - 0.035), (w / 2 + 0.025, d + 0.03, h), top_mat, M, bevel=0.012, segments=2, edges={"+z", "+y", "+x", "-x"})
    front = M @ Matrix.Translation(Vector((0, d, 0)))
    dz = 0.16 if drawers else 0.0
    if doors == 0 and drawers:
        # chest of drawers: graduated full-width drawer fronts
        n = 3
        for k in range(n):
            z0 = pl + 0.04 + k * (h - 0.12 - pl) / n
            z1 = z0 + (h - 0.12 - pl) / n - 0.025
            g.box((-w / 2 + 0.04, d, z0), (w / 2 - 0.04, d + 0.016, z1), wood, M, bevel=0.005)
            for sx in (-1, 1):
                gl.box((sx * w / 4 - 0.04, d + 0.016, (z0 + z1) / 2 - 0.008), (sx * w / 4 + 0.04, d + 0.03, (z0 + z1) / 2 + 0.008),
                       "brass", M, bevel=0.003)
        drawers = 0
    bay = (w - 0.08) / max(1, doors)
    for i in range(doors):
        a0 = -w / 2 + 0.04 + i * bay
        g.raised_panel(a0 + 0.02, a0 + bay - 0.02, pl + 0.05, h - 0.08 - dz, wood, M=front, t_edge=0.006, t_field=0.014, slope=0.04)
        gu.box((a0 + bay / 2 + (0.03 if i % 2 == 0 else -0.05), d + 0.01, h - 0.3 - dz), (a0 + bay / 2 + (0.05 if i % 2 == 0 else -0.03),
               d + 0.03, h - 0.22 - dz), "brass", M, bevel=0.004)
    if drawers:
        for i in range(drawers):
            a0 = -w / 2 + 0.04 + i * (w - 0.08) / drawers
            a1 = a0 + (w - 0.08) / drawers
            g.box((a0 + 0.015, d, h - 0.08 - dz + 0.02), (a1 - 0.015, d + 0.016, h - 0.06), wood, M, bevel=0.005)
            gl.box(((a0 + a1) / 2 - 0.05, d + 0.016, h - 0.15), ((a0 + a1) / 2 + 0.05, d + 0.03, h - 0.13), "brass", M, bevel=0.004)
    if upper:
        uh, ud, shelves = upper
        z0 = h
        g.box((-w / 2 + 0.03, 0.0, z0), (-w / 2 + 0.06, ud, z0 + uh), wood, M, bevel=0.004)
        g.box((w / 2 - 0.06, 0.0, z0), (w / 2 - 0.03, ud, z0 + uh), wood, M, bevel=0.004)
        g.box((-w / 2 + 0.06, 0.0, z0), (w / 2 - 0.06, 0.012, z0 + uh), wood, M)
        for k in range(1, shelves + 1):
            z = z0 + uh * k / (shelves + 1)
            g.box((-w / 2 + 0.06, 0.012, z - 0.01), (w / 2 - 0.06, ud - 0.01, z + 0.01), wood, M, bevel=0.003, edges={"+y"})
        g.box((-w / 2 + 0.01, 0.0, z0 + uh), (w / 2 - 0.01, ud + 0.04, z0 + uh + 0.05), wood, M, bevel=0.008, segments=2)
        g.sweep([(0.0, 0.0), (0.012, 0.0), (0.03, 0.02), (0.04, 0.045), (0.0, 0.045)],
                [(-w / 2 + 0.01, 0.0), (-w / 2 + 0.01, ud + 0.04), (w / 2 - 0.01, ud + 0.04), (w / 2 - 0.01, 0.0)], z0 + uh + 0.05,
                wood, M=M)
    T.cols.append(_aabb(M, -w / 2 - 0.03, 0.0, 0.0, w / 2 + 0.03, d + 0.03, h + (upper[0] + 0.1 if upper else 0.0)))
    return T.finish(collide)


def four_poster_bed(name, at, facing="n", width=1.9, length=2.15, post_h=2.1, wood="varnishedWood",
                    linen=("linen", "e8e2d4"), cover=("velvet", "6a3040"), collide=True):
    """Four-poster bed (kept for old level scripts): delegates to sotgg_props.bed."""
    return bed(name, at, facing, width=width, length=length, post_h=post_h, wood=wood, linen=linen, cover=cover, collide=collide)


def kitchen_range(name, at, facing="n", width=1.15, depth=0.68, flue_top=3.4, iron="wroughtIron", trim="brass", collide=True):
    """Cast-iron cook stove: cabriole legs, firebox and twin oven doors, cooktop with lids, high
    back with warming shelf, stove pipe to `flue_top` (relative). Origin = floor centre at the wall."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d = width, depth
    for sx in (-1, 1):
        for y in (0.08, d - 0.06):
            g.lathe([(0.0, 0.0), (0.04, 0.0), (0.025, 0.06), (0.03, 0.16), (0.0, 0.16)], (sx * (w / 2 - 0.06), y, 0), iron, segments=6, M=M)
    g.box((-w / 2, 0.02, 0.16), (w / 2, d, 0.78), iron, M, bevel=0.012, segments=2)
    g.box((-w / 2 - 0.03, 0.0, 0.78), (w / 2 + 0.06, d + 0.04, 0.81), iron, M, bevel=0.01, segments=2)
    for (a0, a1) in ((-w / 2 + 0.05, -0.03), (0.03, w / 2 - 0.05)):
        g.box((a0, d, 0.24), (a1, d + 0.025, 0.7), iron, M, bevel=0.012, segments=2)
        gl.box((a0 + 0.04, d + 0.025, 0.28), (a1 - 0.04, d + 0.035, 0.66), iron, M, bevel=0.01)
        gl.box(((a0 + a1) / 2 - 0.08, d + 0.035, 0.6), ((a0 + a1) / 2 + 0.08, d + 0.055, 0.62), trim, M, bevel=0.005)
    for i, x in enumerate((-0.3, -0.05, 0.2, 0.42)):
        gl.lathe([(0.0, 0.0), (0.1, 0.0), (0.105, 0.008), (0.09, 0.014), (0.0, 0.016)], (x, d * 0.55, 0.81), iron, segments=12, M=M)
    g.box((-w / 2, 0.0, 0.81), (w / 2, 0.06, 1.35), iron, M, bevel=0.008)
    g.box((-w / 2 - 0.02, 0.0, 1.32), (w / 2 + 0.02, 0.28, 1.36), iron, M, bevel=0.008, segments=2)
    g.lathe([(0.0, 0.0), (0.075, 0.0), (0.075, flue_top - 1.36), (0.0, flue_top - 1.36)], (w / 2 - 0.22, 0.12, 1.36), iron, segments=10, M=M)
    gl.lathe([(0.0, 0.0), (0.09, 0.0), (0.09, 0.05), (0.0, 0.05)], (w / 2 - 0.22, 0.12, 1.36 + 0.5), iron, segments=10, M=M)
    T.cols.append(_aabb(M, -w / 2 - 0.03, 0.0, 0.0, w / 2 + 0.06, d + 0.06, 1.36))
    return T.finish(collide)


def counter(name, at, facing="n", length=2.0, depth=0.62, height=0.9, body=("paintedTimber", "b8bca2"), top="varnishedWood",
            sink=None, collide=True):
    """Fitted base cabinets with toe kick, panelled doors, a thick bevelled worktop and an optional
    apron-front sink (`sink` = offset of its centre along the run). Origin = floor centre at the wall."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    L, d, h = length, depth, height
    g.box((-L / 2, 0.0, 0.0), (L / 2, d - 0.07, 0.1), body, M)
    g.box((-L / 2, 0.0, 0.1), (L / 2, d - 0.02, h - 0.04), body, M, bevel=0.004)
    g.box((-L / 2 - 0.02, 0.0, h - 0.04), (L / 2 + 0.02, d + 0.02, h), top, M, bevel=0.012, segments=2, edges={"+z", "+y"})
    n = max(1, int(round(L / 0.5)))
    bw = L / n
    front = M @ Matrix.Translation(Vector((0, d - 0.02, 0)))
    for i in range(n):
        a0 = -L / 2 + i * bw
        if sink is not None and abs((a0 + bw / 2) - sink) < 0.4:
            continue
        g.raised_panel(a0 + 0.03, a0 + bw - 0.03, 0.15, h - 0.22, body, M=front, t_edge=0.005, t_field=0.012, slope=0.035)
        g.box((a0 + 0.03, d - 0.02, h - 0.2), (a0 + bw - 0.03, d - 0.004, h - 0.08), body, M, bevel=0.004)
        gl.box((a0 + bw / 2 - 0.04, d - 0.004, h - 0.15), (a0 + bw / 2 + 0.04, d + 0.01, h - 0.135), "brass", M, bevel=0.003)
    if sink is not None:
        s0, s1 = sink - 0.4, sink + 0.4
        g.box((s0, 0.06, h - 0.3), (s1, d + 0.03, h + 0.02), "plaster", M, bevel=0.02, segments=2)
        gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.012, 0.03), (0.012, 0.28), (0.0, 0.28)], (sink, 0.07, h), "brass", segments=8, M=M)
        gl.box((sink - 0.012, 0.06, h + 0.25), (sink + 0.012, 0.22, h + 0.28), "brass", M, bevel=0.004)
    T.cols.append(_aabb(M, -L / 2 - 0.02, 0.0, 0.0, L / 2 + 0.02, d + 0.03, h))
    return T.finish(collide)


def shelving(name, at, facing="n", width=1.2, height=2.0, depth=0.4, shelves=4, wood="varnishedWood", goods=None, collide=True):
    """Open utility / pantry shelving: uprights, plank shelves and deterministic rows of crocks,
    jars and boxes (`goods` = list of materials; laptop tier). Origin = floor centre at the wall."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, h, d = width, height, depth
    for sx in (-1, 1):
        g.box((sx * w / 2 - (0.045 if sx > 0 else 0.0), 0.0, 0.0), (sx * w / 2 + (0.0 if sx > 0 else 0.045), d, h), wood, M, bevel=0.004)
    rnd = _lcg(_seed(name))
    goods = goods or ["porcelain", "brass"]
    for k in range(shelves + 1):
        z = 0.08 + (h - 0.12) * k / shelves
        g.box((-w / 2 + 0.045, 0.0, z - 0.012), (w / 2 - 0.045, d, z + 0.012), wood, M, bevel=0.004, edges={"+y"})
        if k == shelves:
            continue
        x = -w / 2 + 0.07
        clear = (h - 0.12) / shelves - 0.05
        while x < w / 2 - 0.12:
            kind = rnd()
            mtl = goods[int(rnd() * len(goods)) % len(goods)]
            if kind < 0.5:
                r = 0.05 + 0.04 * rnd()
                hh = min(clear, 0.12 + 0.18 * rnd())
                gl.lathe([(0.0, 0.0), (r, 0.0), (r, hh * 0.8), (r * 0.6, hh), (0.0, hh)], (x + r, d * 0.5, z + 0.012), mtl, segments=8, M=M)
                x += 2 * r + 0.03
            else:
                bw_ = 0.12 + 0.15 * rnd()
                hh = min(clear, 0.08 + 0.2 * rnd())
                gl.box((x, 0.05, z + 0.012), (x + bw_, d - 0.04, z + 0.012 + hh), mtl, M, bevel=0.006)
                x += bw_ + 0.03
    T.cols.append(_aabb(M, -w / 2, 0.0, 0.0, w / 2, d, h))
    return T.finish(collide)


def crate(name, at, size=(0.6, 0.45, 0.4), facing="n", wood=("varnishedWood", "8a6a48"), collide=True):
    """Slatted packing crate (corner battens on laptop)."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d, h = size
    g.box((-w / 2, -d / 2, 0.0), (w / 2, d / 2, h), wood, M, bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            xa, xb = (-w / 2 - 0.006, -w / 2 + 0.03) if sx < 0 else (w / 2 - 0.03, w / 2 + 0.006)
            ya, yb = (-d / 2 - 0.006, -d / 2 + 0.03) if sy < 0 else (d / 2 - 0.03, d / 2 + 0.006)
            gl.box((xa, ya, 0.0), (xb, yb, h), wood, M, bevel=0.004)
    for z in (0.08, h - 0.08):
        gl.box((-w / 2 - 0.008, -d / 2 - 0.008, z - 0.03), (w / 2 + 0.008, d / 2 + 0.008, z + 0.03), wood, M, bevel=0.004)
    T.cols.append(_aabb(M, -w / 2, -d / 2, 0, w / 2, d / 2, h))
    return T.finish(collide)


def picture_frame(name, at, facing="n", width=0.6, height=0.8, frame_mat="varnishedWood", canvas="paintingLandscape",
                  moulding=0.06, tier_level=None):
    """Moulded frame on a wall; `at` = centre on the wall face. A `painting*` canvas delegates to
    sotgg_props.painting (canvas UVs 0..1); any other material makes a plain panel (a mirror, a board)."""
    if isinstance(canvas, str) and canvas.startswith("painting"):
        return painting(name, at, facing, width=width, height=height, subject=canvas, frame_mat=frame_mat, moulding=moulding,
                        tier_level=tier_level)
    x, y, z = at
    M = frame((x, y, 0.0), facing)
    T = Tiered(name)
    g = T["mobile"]
    w, h, m = width, height, moulding
    z0, z1 = z - h / 2, z + h / 2
    g.box((-w / 2 + m - 0.01, 0.01, z0 + m - 0.01), (w / 2 - m + 0.01, 0.022, z1 - m + 0.01), canvas, M)
    for (a0, b0, a1, b1) in ((-w / 2, z0, w / 2, z0 + m), (-w / 2, z1 - m, w / 2, z1), (-w / 2, z0 + m, -w / 2 + m, z1 - m),
                             (w / 2 - m, z0 + m, w / 2, z1 - m)):
        g.box((a0, 0.0, b0), (a1, 0.035, b1), frame_mat, M, bevel=0.01, segments=1, edges={"+y"})
    objs = T.finish(collide=False)
    if tier_level:
        for o in objs:
            tier(o, tier_level)
    return objs


def radiator(name, at, facing="n", sections=10, height=0.8, iron=("wroughtIron", "8a8478"), collide=True):
    """Cast-iron column radiator on feet; fins on laptop. Origin = floor centre at the wall face."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w = sections * 0.065
    g.box((-w / 2, 0.06, 0.08), (w / 2, 0.24, height), iron, M, bevel=0.02, segments=2)
    for i in range(sections):
        x = -w / 2 + 0.0325 + i * 0.065
        gl.box((x - 0.022, 0.05, 0.1), (x + 0.022, 0.25, height - 0.02), iron, M, bevel=0.012)
    for sx in (-1, 1):
        g.box((sx * (w / 2 - 0.05) - 0.03, 0.08, 0.0), (sx * (w / 2 - 0.05) + 0.03, 0.22, 0.08), iron, M)
    T.cols.append(_aabb(M, -w / 2, 0.0, 0.0, w / 2, 0.26, height))
    return T.finish(collide)


def window_seat(name, x0, y0, x1, y1, z, height=0.45, wood="varnishedWood", cushion=("velvet", "6a3040"), front="s", collide=True):
    """Built-in panelled window seat with a cushion; `front` is the side the panels face."""
    T = Tiered(name)
    g = T["mobile"]
    g.box((x0, y0, z), (x1, y1, z + height - 0.06), wood, bevel=0.006)
    g.box((x0 - 0.02, y0 - 0.02, z + height - 0.06), (x1 + 0.02, y1 + 0.02, z + height - 0.03), wood, bevel=0.01, segments=2)
    g.box((x0 + 0.03, y0 + 0.03, z + height - 0.03), (x1 - 0.03, y1 - 0.03, z + height + 0.06), cushion, bevel=0.03, segments=2)
    if front in ("s", "n"):
        yy = y0 if front == "s" else y1
        Mf = _axes_frame((x0, yy, z), (1, 0, 0), (0, -1 if front == "s" else 1, 0))
        n = max(1, int(round((x1 - x0) / 0.6)))
        for i in range(n):
            a0 = 0.06 + i * (x1 - x0 - 0.06) / n
            a1 = a0 + (x1 - x0 - 0.06) / n - 0.06
            T["laptop"].raised_panel(a0, a1, 0.08, height - 0.12, wood, M=Mf, t_edge=0.005, t_field=0.012, slope=0.03)
    T.cols.append(((x0 - 0.02, y0 - 0.02, z), (x1 + 0.02, y1 + 0.02, z + height)))
    return T.finish(collide)


def coat_stand(name, at, wood="varnishedWood", collide=True):
    """Hall tree: turned pole on a four-foot base with a crown of hooks."""
    x, y, z = at
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.04, 0.0), (0.03, 0.12), (0.02, 0.4), (0.025, 1.2), (0.018, 1.7), (0.035, 1.78), (0.0, 1.86)], (x, y, z), wood,
            segments=8)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        Mf = Matrix.Translation(Vector((x, y, z))) @ Matrix.Rotation(a, 4, "Z")
        g.prism([(0.0, 0.0), (0.26, 0.0), (0.26, 0.03), (0.04, 0.16), (0.0, 0.16)], (0, -0.016, 0), (1, 0, 0), (0, 0, 1), (0, 0.032, 0), wood, Mf)
        g.prism([(0.0, 1.6), (0.12, 1.66), (0.15, 1.72), (0.13, 1.72), (0.1, 1.68), (0.0, 1.64)], (0, -0.01, 0), (1, 0, 0), (0, 0, 1),
                (0, 0.02, 0), wood, Mf)
        gl.lathe([(0.0, 0.0), (0.016, 0.0), (0.016, 0.01), (0.0, 0.02)], (0.15 * math.cos(a) + x, 0.15 * math.sin(a) + y, z + 1.72), "brass",
                 segments=6)
    T.cols.append(((x - 0.25, y - 0.25, z), (x + 0.25, y + 0.25, z + 1.86)))
    return T.finish(collide)


def potted_plant(name, at, scale=1.0, pot="porcelain", leaf=("foliage", "5a6e44"), stand=None, collide=True):
    """Fern/palm in a pot, optionally on a turned plant stand (`stand` = stand height)."""
    x, y, z = at
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    s = scale
    z0 = z
    if stand:
        g.lathe([(0.0, 0.0), (0.12, 0.0), (0.04, 0.06), (0.025, stand * 0.5), (0.04, stand - 0.04), (0.13, stand - 0.02), (0.13, stand),
                 (0.0, stand)], (x, y, z), "varnishedWood", segments=8)
        z0 = z + stand
    g.lathe([(0.0, 0.0), (0.1 * s, 0.0), (0.15 * s, 0.22 * s), (0.16 * s, 0.25 * s), (0.0, 0.25 * s)], (x, y, z0), pot, segments=10)
    for i in range(7):
        a = i * 2 * math.pi / 7 + 0.3
        tilt = 0.55 + 0.25 * ((i * 3) % 4) / 3
        Mf = Matrix.Translation(Vector((x, y, z0 + 0.22 * s))) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y")
        frond = [(0.0, 0.0), (0.06 * s, 0.12 * s), (0.05 * s, 0.35 * s), (0.0, 0.5 * s), (-0.05 * s, 0.35 * s), (-0.06 * s, 0.12 * s)]
        (g if i % 2 == 0 else gl).prism(frond, (0, -0.004, 0), (1, 0, 0), (0, 0, 1), (0, 0.008, 0), leaf, Mf)
    T.cols.append(((x - 0.2 * s, y - 0.2 * s, z), (x + 0.2 * s, y + 0.2 * s, z0 + 0.5 * s)))
    return T.finish(collide)


# ----------------------------------------------------------------------------- kit v2: light fixtures


def gasolier(name, ceiling_at, arms=4, drop=1.0, span=0.42, metal="brass", glass_hex="ffc98a"):
    """Victorian gasolier: ceiling rose, stem, turned hub, S-scroll arms with upturned tulip shades.
    Returns the list of bulb locations (one per arm)."""
    x, y, zc = ceiling_at
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.22, 0.0), (0.12, -0.04), (0.0, -0.05)], (x, y, zc), "plaster", segments=10)
    zh = zc - drop
    g.lathe([(0.0, 0.0), (0.014, 0.0), (0.014, drop - 0.05), (0.0, drop - 0.05)], (x, y, zh), metal, segments=6)
    g.lathe([(0.0, -0.16), (0.04, -0.12), (0.07, 0.0), (0.03, 0.08), (0.0, 0.1)], (x, y, zh), metal, segments=8)
    gl.lathe([(0.0, -0.28), (0.02, -0.26), (0.015, -0.2), (0.025, -0.16), (0.0, -0.15)], (x, y, zh), metal, segments=8)
    bulbs = []
    for i in range(arms):
        a = 2 * math.pi * i / arms + math.pi / arms
        Mf = Matrix.Translation(Vector((x, y, zh))) @ Matrix.Rotation(a, 4, "Z")
        pts = [(0.05, 0.01), (0.15, -0.05), (0.28, -0.06), (span - 0.04, 0.0), (span, 0.08)]
        band = [(px, pz + 0.012) for px, pz in pts] + [(px, pz - 0.012) for px, pz in reversed(pts)]
        g.prism(band, (0, -0.008, 0), (1, 0, 0), (0, 0, 1), (0, 0.016, 0), metal, Mf)
        bx, by = x + span * math.cos(a), y + span * math.sin(a)
        bz = zh + 0.08
        gl.lathe([(0.0, 0.0), (0.035, 0.0), (0.04, 0.025), (0.0, 0.025)], (bx, by, bz), metal, segments=8)
        g.lathe([(0.0, 0.02), (0.03, 0.025), (0.065, 0.08), (0.072, 0.15), (0.0, 0.15)], (bx, by, bz), ("emissive", glass_hex), segments=8)
        bulbs.append(Vector((bx, by, bz + 0.09)))
    T.finish(collide=False)
    return bulbs


def wall_sconce(name, at, facing="n", metal="brass", glass_hex="ffc98a", reach=0.18):
    """Single-arm gas sconce: oval backplate, scrolled arm, cup and upturned tulip shade. `at` = the
    backplate centre on the wall face. Returns the bulb location."""
    x, y, z = at
    M = frame((x, y, z), facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((-0.045, 0.0, -0.09), (0.045, 0.018, 0.09), metal, M, bevel=0.012, segments=1, edges={"+y"})
    pts = [(0.0, 0.0), (0.06, -0.02), (0.13, -0.01), (reach, 0.05)]
    band = [(py, pz + 0.01) for py, pz in pts] + [(py, pz - 0.01) for py, pz in reversed(pts)]
    g.prism(band, (-0.008, 0.015, 0), (0, 1, 0), (0, 0, 1), (0.016, 0, 0), metal, M)
    gl.lathe([(0.0, 0.0), (0.03, 0.0), (0.035, 0.02), (0.0, 0.02)], (0, reach, 0.05), metal, segments=8, M=M)
    g.lathe([(0.0, 0.02), (0.025, 0.025), (0.055, 0.07), (0.062, 0.13), (0.0, 0.13)], (0, reach, 0.05), ("emissive", glass_hex),
            segments=8, M=M)
    T.finish(collide=False)
    return M @ Vector((0, reach, 0.14))


def street_lamp(name, at, height=3.7, iron="wroughtIron", glass_hex="ffc98a", collide=True):
    """Cast-iron street lamp: fluted base, tapered post, ladder bar, four-pane lantern with a cap.
    The lantern glass is `lamp:` material (dim by day). Returns the bulb location; give its light
    a ground pool: marker_light(id, "point", bulb, ..., pool=(at[2], None))."""
    x, y, z = at
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.lathe([(0.0, 0.0), (0.16, 0.0), (0.16, 0.08), (0.12, 0.14), (0.1, 0.5), (0.13, 0.56), (0.07, 0.66), (0.06, height - 0.6),
             (0.08, height - 0.55), (0.06, height - 0.5), (0.0, height - 0.5)], (x, y, z), iron, segments=8)
    gl.box((x - 0.3, y - 0.012, z + height - 0.9), (x + 0.3, y + 0.012, z + height - 0.86), iron, bevel=0.004)
    zl = z + height - 0.5
    g.lathe([(0.0, 0.0), (0.1, 0.0), (0.16, 0.06), (0.0, 0.06)], (x, y, zl), iron, segments=4, phase=math.pi / 4)
    g.lathe([(0.0, 0.06), (0.15, 0.06), (0.19, 0.42), (0.0, 0.42)], (x, y, zl), ("lamp", glass_hex), segments=4, phase=math.pi / 4)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        px, py = x + 0.17 * math.cos(a) * 1.0, y + 0.17 * math.sin(a)
        gl.box((px - 0.012, py - 0.012, zl + 0.06), (px + 0.012, py + 0.012, zl + 0.43), iron)
    g.lathe([(0.0, 0.0), (0.26, 0.0), (0.24, 0.04), (0.06, 0.22), (0.03, 0.3), (0.0, 0.34)], (x, y, zl + 0.42), iron, segments=4,
            phase=math.pi / 4)
    T.cols.append(((x - 0.17, y - 0.17, z), (x + 0.17, y + 0.17, z + height)))
    T.finish(collide)
    return Vector((x, y, zl + 0.26))


# ----------------------------------------------------------------------------- kit v2: exterior


def iron_fence(name, p0, p1, z, height=1.1, spacing=0.13, post_every=3.2, iron="wroughtIron", plinth=("rock", "8a8478"),
               collide=True):
    """Wrought-iron railing on a low stone plinth: posts with ball caps, rails, pickets (every other
    picket and the spear finials are laptop detail)."""
    P0, P1 = Vector((*p0, 0)), Vector((*p1, 0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    M = _axes_frame((P0.x, P0.y, z), (u.x, u.y, 0), (-u.y, u.x, 0))
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((0.0, -0.12, 0.0), (L, 0.12, 0.3), plinth, M)
    for zz in (0.42, height - 0.08):
        g.box((0.0, -0.012, zz), (L, 0.012, zz + 0.03), iron, M)
    n = max(1, int(L / spacing))
    for i in range(n):
        a = (i + 0.5) * L / n
        k = 0.008
        (g if i % 4 == 0 else gl).box((a - k, -k, 0.3), (a + k, k, height), iron, M)
        gl.prism([(a - 0.018, height), (a, height + 0.07), (a + 0.018, height), (a, height - 0.015)], (0, -0.004, 0), (1, 0, 0), (0, 0, 1),
                 (0, 0.008, 0), iron, M)
    m = max(1, int(round(L / post_every)))
    for i in range(m + 1):
        a = min(L - 0.05, max(0.05, L * i / m))
        g.box((a - 0.05, -0.05, 0.3), (a + 0.05, 0.05, height + 0.1), iron, M)
        g.lathe([(0.0, 0.0), (0.03, 0.0), (0.06, 0.05), (0.0, 0.12)], (a, 0.0, height + 0.1), iron, segments=6, M=M)
    T.cols.append(_aabb(M, 0.0, -0.12, 0.0, L, 0.12, height + 0.2))
    return T.finish(collide)


def hedge(name, lo, hi, leaf=("foliage", "5a6e44"), collide=True):
    """Clipped box hedge (rounded block)."""
    g = Geo()
    g.box(lo, hi, leaf, bevel=0.12, segments=2)
    o = g.build(name)
    if collide:
        col_box(name, *lo, *hi)
    return o


def clad_wall(name, face, coord, a0, a1, z0, z1, openings=(), body=("paintedTimber", "8a9a8a"), trim=("paintedTimber", "e8dcc4"),
              t=0.04, lap=0.17, corner=True, hoods=True, base=None):
    """Exterior cladding on the plane x=coord (face 'e'/'w') or y=coord ('n'/'s'), outward along `face`,
    spanning a0..a1 along the wall and z0..z1. `openings` = [(lo, hi, zlo, zhi, kind)] with kind
    'window' or 'door' in absolute along-wall coordinates. Builds the siding slab around the openings,
    reveal linings, flat casings, projecting sills and moulded hoods (pediment brackets on ultra),
    corner boards, and lap-siding courses on laptop. `base` = (z_top, material) adds a water table."""
    if face == "n":
        M = _axes_frame((a0, coord, 0), (1, 0, 0), (0, 1, 0))
    elif face == "s":
        M = _axes_frame((a1, coord, 0), (-1, 0, 0), (0, -1, 0))
    elif face == "e":
        M = _axes_frame((coord, a1, 0), (0, -1, 0), (1, 0, 0))
    else:
        M = _axes_frame((coord, a0, 0), (0, 1, 0), (-1, 0, 0))
    L = a1 - a0

    def loc(a):  # along-wall absolute -> local x
        return (a - a0) if face in ("n", "w") else (a1 - a)

    ops = []
    for (lo, hi, zl, zh, kind) in openings:
        x0, x1 = sorted((loc(lo), loc(hi)))
        ops.append((x0, x1, zl, zh, kind))
    ops.sort()
    T = Tiered(name)
    g, gl, gu = T["mobile"], T["laptop"], T["ultra"]
    # slab: split into columns at every opening edge, then into rows around the openings in each column
    # (openings stacked one above the other, a door under a window, share columns); siding under a
    # window stops at the underside of its projecting sill so no top face is shared with it
    xs = sorted({0.0, L, *[max(0.0, min(L, v)) for o in ops for v in (o[0], o[1])]})
    for ca, cb in zip(xs, xs[1:]):
        if cb - ca < 1e-6:
            continue
        holes = sorted((zl - 0.05 if kind == "window" else zl, zh) for (x0, x1, zl, zh, kind) in ops
                       if x0 < cb - 1e-6 and x1 > ca + 1e-6)
        zc = z0
        for hl, hh in holes:
            if hl > zc + 1e-6:
                g.box((ca, 0.0, zc), (cb, t, min(hl, z1)), body, M)
            zc = max(zc, hh)
        if zc < z1 - 1e-6:
            g.box((ca, 0.0, zc), (cb, t, z1), body, M)
    cw, ct = 0.11, 0.025
    for (x0, x1, zl, zh, kind) in ops:
        if kind == "void":
            continue
        # reveal linings cover the siding thickness only: the room's own jamb linings line the wall
        # behind (two linings in one reveal were coplanar)
        g.box((x0, 0.0, zh - 0.02), (x1, t, zh), trim, M)
        for xa in (x0, x1 - 0.02):
            g.box((xa, 0.0, zl), (xa + 0.02, t, zh - 0.02), trim, M)
        g.box((x0 - cw, t, zl), (x0, t + ct, zh), trim, M)
        g.box((x1, t, zl), (x1 + cw, t + ct, zh), trim, M)
        if kind == "window":
            g.box((x0 - cw - 0.03, 0.0, zl - 0.05), (x1 + cw + 0.03, t + 0.07, zl - 0.012), trim, M, bevel=0.01, edges={"+y", "+z"})
            gl.box((x0 - cw, t, zl - 0.2), (x1 + cw, t + ct, zl - 0.05), trim, M)
            gl.box((x0 + 0.03, t + ct, zl - 0.18), (x1 - 0.03, t + ct + 0.012, zl - 0.07), trim, M, bevel=0.004)
        if hoods:
            g.box((x0 - cw, t, zh), (x1 + cw, t + ct, zh + 0.16), trim, M)
            g.box((x0 - cw - 0.05, t, zh + 0.16), (x1 + cw + 0.05, t + 0.09, zh + 0.22), trim, M, bevel=0.012, segments=2,
                  edges={"+y", "+z"})
            gl.prism([(x0 - cw - 0.05, zh + 0.22), ((x0 + x1) / 2, zh + 0.22 + 0.18 * min(1.0, (x1 - x0) / 1.2)), (x1 + cw + 0.05, zh + 0.22)],
                     (0, t, 0), (1, 0, 0), (0, 0, 1), (0, 0.05, 0), trim, M)
            for xb in (x0 - cw + 0.01, x1 + cw - 0.05):
                gu.box((xb, t + ct, zh + 0.0), (xb + 0.04, t + 0.085, zh + 0.16), trim, M, bevel=0.006)
    if corner:
        zc0 = base[0] + 0.06 if base else z0     # corner boards stand on the water table, never over it
        for xa in (0.012, L - 0.152):            # 12 mm in from the ends: never level with a meeting wall
            g.box((xa, t, zc0), (xa + 0.14, t + 0.025, z1 - 0.36), trim, M)   # stop under the cornice
    if base:
        zb, bm = base
        # water table sunk 2 cm below grade and cut around openings that reach below it (their trim
        # would otherwise sit a few mm behind the stone)
        spans = [(0.0, L)]
        for (x0, x1, zl, zh, kind) in ops:
            if kind == "void" or zl >= zb:
                continue
            c0, c1 = x0 - cw - 0.03, x1 + cw + 0.03
            nxt = []
            for (s0, s1) in spans:
                if c1 <= s0 or c0 >= s1:
                    nxt.append((s0, s1))
                    continue
                if c0 > s0:
                    nxt.append((s0, c0))
                if c1 < s1:
                    nxt.append((c1, s1))
            spans = nxt
        for (s0, s1) in spans:
            if s1 - s0 > 0.01:
                g.box((s0, t, z0 - 0.02), (s1, t + 0.03, zb), bm, M)
        g.box((0.0, t, zb), (L, t + 0.06, zb + 0.06), trim, M, bevel=0.01, edges={"+y", "+z"})
    if lap:
        zz = (base[0] + 0.06) if base else z0
        zz += lap
        while zz < z1 - 0.4:                     # courses stop under the cornice zone
            spans = [(0.14 if corner else 0.0, L - (0.14 if corner else 0.0))]
            for (x0, x1, zl, zh, kind) in ops:
                if zl - (0.2 if kind == "window" else 0.0) <= zz <= zh + (0.0 if kind == "void" else 0.22):
                    nxt = []
                    for (s0, s1) in spans:
                        c0, c1 = (x0, x1) if kind == "void" else (x0 - cw, x1 + cw)
                        if c1 <= s0 or c0 >= s1:
                            nxt.append((s0, s1))
                        else:
                            if c0 > s0:
                                nxt.append((s0, c0))
                            if c1 < s1:
                                nxt.append((c1, s1))
                    spans = nxt
            for (s0, s1) in spans:
                if s1 - s0 > 0.05:
                    gl.box((s0, t, zz - 0.014), (s1, t + 0.012, zz), body, M)
            zz += lap
    return T.finish(collide=False)


def cornice(name, path, z, depth=0.45, height=0.32, body=("paintedTimber", "e8dcc4"), brackets=0.6, closed=False):
    """Bracketed eave cornice along a horizontal polyline (outside on the LEFT of the path):
    frieze board, soffit, crown fascia; scroll brackets on laptop every `brackets` metres."""
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    # the frieze's back stands 12 mm off the path (the wall's outer plane) so it never shares a plane
    # with the back of the siding it laps over
    b = 0.012
    prof = [(b, -height), (b + 0.048, -height), (b + 0.048, -0.08), (depth - 0.05, -0.08), (depth - 0.05, -0.05), (depth, -0.03), (depth, 0.03),
            (depth - 0.03, 0.06), (b, 0.06)]
    g.sweep(prof, path, z, body, closed=closed)
    pts = [Vector(p) for p in path]
    segs = range(len(pts)) if closed else range(len(pts) - 1)
    for i in segs:
        p, q = pts[i], pts[(i + 1) % len(pts)]
        L = (q - p).length
        u = (q - p).normalized()
        nrm = Vector((-u.y, u.x))
        Mf = _axes_frame((p.x, p.y, z), (u.x, u.y, 0), (nrm.x, nrm.y, 0))
        n = max(1, int(L / brackets))
        for k in range(n):
            a = (k + 0.5) * L / n
            gl.prism([(0.03, -0.08), (depth - 0.08, -0.08), (depth - 0.1, -0.13), (0.2, -0.16), (0.1, -0.24), (0.03, -0.26)], (a - 0.025, 0, 0),
                     (0, 1, 0), (0, 0, 1), (0.05, 0, 0), body, Mf)
    return T.finish(collide=False)


def hip_roof(name, x0, y0, x1, y1, z, pitch_deg=32.0, overhang=0.4, roof=("concrete", "5c5a57"), thickness=0.12, ridge_mat=None):
    """Hipped roof over the rectangle (eave line at z, overhang beyond), ridge along the long axis.
    Planes are thick slabs; ridge and hip caps on laptop. Returns the ridge height."""
    X0, Y0, X1, Y1 = x0 - overhang, y0 - overhang, x1 + overhang, y1 + overhang
    tp = math.tan(math.radians(pitch_deg))
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    along_y = (Y1 - Y0) >= (X1 - X0)
    if along_y:
        run = (X1 - X0) / 2
        zr = z + run * tp
        xc = (X0 + X1) / 2
        ra, rb = Y0 + run, Y1 - run
        planes = [[(X0, Y0, z), (X0, Y1, z), (xc, rb, zr), (xc, ra, zr)], [(X1, Y1, z), (X1, Y0, z), (xc, ra, zr), (xc, rb, zr)],
                  [(X0, Y1, z), (X1, Y1, z), (xc, rb, zr)], [(X1, Y0, z), (X0, Y0, z), (xc, ra, zr)]]
        ridge = [(xc, ra, zr), (xc, rb, zr)]
        hips = [((X0, Y0, z), (xc, ra, zr)), ((X1, Y0, z), (xc, ra, zr)), ((X0, Y1, z), (xc, rb, zr)), ((X1, Y1, z), (xc, rb, zr))]
    else:
        run = (Y1 - Y0) / 2
        zr = z + run * tp
        yc = (Y0 + Y1) / 2
        ra, rb = X0 + run, X1 - run
        planes = [[(X1, Y0, z), (X0, Y0, z), (ra, yc, zr), (rb, yc, zr)], [(X0, Y1, z), (X1, Y1, z), (rb, yc, zr), (ra, yc, zr)],
                  [(X0, Y0, z), (X0, Y1, z), (ra, yc, zr)], [(X1, Y1, z), (X1, Y0, z), (rb, yc, zr)]]
        ridge = [(ra, yc, zr), (rb, yc, zr)]
        hips = [((X0, Y0, z), (ra, yc, zr)), ((X0, Y1, z), (ra, yc, zr)), ((X1, Y0, z), (rb, yc, zr)), ((X1, Y1, z), (rb, yc, zr))]
    for pl in planes:
        g.slab(pl, thickness, roof, normal_hint=(0, 0, 1))
    rm = ridge_mat or roof
    for a, b in [tuple(ridge)] + hips:
        A, B = Vector(a), Vector(b)
        L = (B - A).length
        if L < 1e-3:
            continue
        d = (B - A).normalized()
        side = d.cross(Vector((0, 0, 1)))
        if side.length < 1e-6:
            side = Vector((1, 0, 0))
        side.normalize()
        up = side.cross(d).normalized()
        if up.z < 0:
            up = -up
        Mf = Matrix(((d.x, side.x, up.x, A.x), (d.y, side.y, up.y, A.y), (d.z, side.z, up.z, A.z), (0, 0, 0, 1)))
        gl.box((0.0, -0.06, 0.0), (L, 0.06, 0.06), rm, Mf, bevel=0.02)
    T.finish(collide=False)
    return zr


def gable_roof(name, x0, y0, x1, y1, z, pitch_deg=45.0, overhang=0.3, roof=("concrete", "5c5a57"), gable=("paintedTimber", "e8dcc4"),
               shingle=None, ends=("n",), thickness=0.12, along="y"):
    """Gable roof over the rectangle with the ridge along `along`; gable-end walls (with fish-scale
    shingle courses on laptop when `shingle` is a material) at the listed ends ('n','s' for along y;
    'e','w' for along x), barge boards on every end. Returns the ridge height."""
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    tp = math.tan(math.radians(pitch_deg))
    if along == "y":
        xc = (x0 + x1) / 2
        run = (x1 - x0) / 2 + overhang
        zr = z + (x1 - x0) / 2 * tp
        ze = zr - run * tp
        Y0, Y1 = y0 - overhang, y1 + overhang
        g.slab([(x0 - overhang, Y0, ze), (x0 - overhang, Y1, ze), (xc, Y1, zr), (xc, Y0, zr)], thickness, roof, normal_hint=(0, 0, 1))
        g.slab([(x1 + overhang, Y1, ze), (x1 + overhang, Y0, ze), (xc, Y0, zr), (xc, Y1, zr)], thickness, roof, normal_hint=(0, 0, 1))
        for end in ends:
            yy = y1 if end == "n" else y0
            sg = 1 if end == "n" else -1
            g.prism([(x0, z), (x1, z), (xc, zr - 0.05)], (0, yy - sg * 0.12, 0), (1, 0, 0), (0, 0, 1), (0, sg * 0.12, 0), gable)
            if shingle is not None:
                k = 0
                zz = z + 0.25
                while zz < zr - 0.3:
                    half = (zr - zz) / tp
                    n = int(2 * half / 0.16)
                    for i in range(n):
                        cx = xc - half + (i + 0.5 + 0.5 * (k % 2)) * 2 * half / (n + 1)
                        if abs(cx - xc) > half - 0.08:
                            continue
                        Mt = Matrix.Translation(Vector((cx, yy, zz))) @ Matrix.Rotation(-sg * math.pi / 2, 4, "X")
                        T["ultra"].lathe([(0.0, 0.0), (0.08, 0.0), (0.08, 0.012), (0.0, 0.012)], (0, 0, 0), shingle, segments=6, M=Mt)
                    zz += 0.18
                    k += 1
            for sx in (-1, 1):
                ex = x0 - overhang if sx < 0 else x1 + overhang
                g.slab([(ex, yy + sg * (overhang - 0.02), ze - 0.06), (xc, yy + sg * (overhang - 0.02), zr - 0.06),
                        (xc, yy + sg * (overhang - 0.02), zr + 0.16), (ex, yy + sg * (overhang - 0.02), ze + 0.16)], 0.04, gable,
                       normal_hint=(0, sg, 0))
    else:
        yc = (y0 + y1) / 2
        run = (y1 - y0) / 2 + overhang
        zr = z + (y1 - y0) / 2 * tp
        ze = zr - run * tp
        X0, X1 = x0 - overhang, x1 + overhang
        g.slab([(X0, y0 - overhang, ze), (X1, y0 - overhang, ze), (X1, yc, zr), (X0, yc, zr)], thickness, roof, normal_hint=(0, 0, 1))
        g.slab([(X1, y1 + overhang, ze), (X0, y1 + overhang, ze), (X0, yc, zr), (X1, yc, zr)], thickness, roof, normal_hint=(0, 0, 1))
        for end in ends:
            xx = x1 if end == "e" else x0
            sg = 1 if end == "e" else -1
            g.prism([(y0, z), (y1, z), (yc, zr - 0.05)], (xx - sg * 0.12, 0, 0), (0, 1, 0), (0, 0, 1), (sg * 0.12, 0, 0), gable)
    gl.box(((x0 + x1) / 2 - 0.06 if along == "y" else x0 - overhang, y0 - overhang if along == "y" else (y0 + y1) / 2 - 0.06, zr - 0.02),
           ((x0 + x1) / 2 + 0.06 if along == "y" else x1 + overhang, y1 + overhang if along == "y" else (y0 + y1) / 2 + 0.06, zr + 0.06),
           roof, bevel=0.02)
    T.finish(collide=False)
    return zr


def canted_bay(name, cx, wall_y, back_half, front_half, depth, z0, height, sill, head, room_wall_t=0.12, wall_t=0.14,
               facing="n", body=("paintedTimber", "8a9a8a"), trim=("paintedTimber", "e8dcc4"), lining="wallpaper",
               trim_in="varnishedWood", ceil="plaster", floor_mat="woodFloor", lites=(1, 2), ceiling_z=None, exterior=True,
               apron_mat=None):
    """Three-sided canted bay projecting `depth` from a wall whose OUTER face is at wall_y (facing
    'n' = +y). back_half/front_half are the outer half-widths at the wall and at the front face.
    Builds mitred bay walls (exterior paint, interior lining), a double-hung sash in each face with
    interior casings, exterior corner boards, sill course and panelled aprons, plus the bay floor
    and ceiling. Returns the inner footprint polygon (world xy) for a window seat."""
    M0 = frame((cx, wall_y, z0), facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    t = wall_t
    xb = back_half + (back_half - front_half) * room_wall_t / depth
    outer = [Vector((-xb, -room_wall_t)), Vector((-front_half, depth)), Vector((front_half, depth)), Vector((xb, -room_wall_t))]
    def offset_line(p, q, d):
        u = (q - p).normalized()
        n = Vector((u.y, -u.x))  # right of p->q is the interior for this winding
        return p + n * d, q + n * d

    def intersect(p1, p2, p3, p4):
        d1, d2 = p2 - p1, p4 - p3
        den = d1.x * d2.y - d1.y * d2.x
        s = ((p3.x - p1.x) * d2.y - (p3.y - p1.y) * d2.x) / den
        return p1 + d1 * s

    L1 = offset_line(outer[0], outer[1], t)
    L2 = offset_line(outer[1], outer[2], t)
    L3 = offset_line(outer[2], outer[3], t)
    yb = -room_wall_t
    back = (Vector((-10, yb)), Vector((10, yb)))
    inner = [intersect(*back, *L1), intersect(*L1, *L2), intersect(*L2, *L3), intersect(*L3, *back)]
    faces = [(inner[0], inner[1], outer[0], outer[1]), (inner[1], inner[2], outer[1], outer[2]), (inner[2], inner[3], outer[2], outer[3])]
    post = 0.11
    H = height
    head_z = min(head, H - 0.15)
    for k, (P, Q, Po, Qo) in enumerate(faces):
        L = (Q - P).length
        A = (Q - P).normalized()
        N = Vector((A.y, -A.x))
        for (za, zb) in ((0.0, sill - Opening.JAMB), (head_z, H)):   # under the sill lining, never level with it
            g.prism([(P.x, P.y), (Q.x, Q.y), (Qo.x, Qo.y), (Po.x, Po.y)], (0, 0, za), (1, 0, 0), (0, 1, 0), (0, 0, zb - za), body, M0)
        Pa, Qa = P + A * post, Q - A * post
        g.prism([(P.x, P.y), (Pa.x, Pa.y), ((Pa - N * t).x, (Pa - N * t).y), (Po.x, Po.y)], (0, 0, sill), (1, 0, 0), (0, 1, 0),
                (0, 0, head_z - sill), body, M0)
        g.prism([(Qa.x, Qa.y), (Q.x, Q.y), (Qo.x, Qo.y), ((Qa - N * t).x, (Qa - N * t).y)], (0, 0, sill), (1, 0, 0), (0, 1, 0),
                (0, 0, head_z - sill), body, M0)
        Mf = M0 @ _axes_frame((P.x, P.y, 0.0), (A.x, A.y, 0), (N.x, N.y, 0))
        # interior finish 12 mm proud of the painted bay wall, above the window's cap moulding and
        # up to the bay ceiling (the posts are covered by the casings; mouldings never sit on it)
        cz_l = min(H, ceiling_z if ceiling_z is not None else H)
        cap_top = head_z - Opening.JAMB + Opening.REVEAL + Opening.CASING + 0.008 + 0.03
        if cz_l - cap_top > 0.02:
            g.box((0.0, 0.0, cap_top), (L, 0.012, cz_l), lining, Mf)
        op = Opening("n", offset=post, width=L - 2 * post, height=head_z - sill, sill=sill, kind="window", lites=lites)
        op.M = Mf
        op.t = t
        window_sash(f"{name}_sash{k}", op)
        _opening_trim(T, op, trim_in, lining, apron=True)
        if exterior:
            Ao = (Qo - Po).normalized()
            No = Vector((-Ao.y, Ao.x))
            Lo = (Qo - Po).length
            s0 = abs(Po.y / (Qo.y - Po.y)) * Lo if Po.y < 0 else 0.0
            s1 = Lo - abs(Qo.y / (Po.y - Qo.y)) * Lo if Qo.y < 0 else Lo
            Mo = M0 @ _axes_frame((Po.x, Po.y, 0.0), (Ao.x, Ao.y, 0), (No.x, No.y, 0))
            g.box((s0, 0.0, sill - 0.06), (s1, 0.07, sill), trim, Mo, bevel=0.01, edges={"+y", "+z"})
            g.box((s0, 0.0, head_z), (s1, 0.03, head_z + 0.2), trim, Mo)
            g.box((s0, 0.0, H - 0.12), (s1, 0.05, H), trim, Mo)
            gl.raised_panel(s0 + 0.15, s1 - 0.15, 0.25, sill - 0.12, trim, M=Mo, t_edge=0.006, t_field=0.014, slope=0.04)
            boards = {0: [(s1 - 0.12, s1)], 1: [(s0, s0 + 0.12), (s1 - 0.12, s1)], 2: [(s0, s0 + 0.12)]}[k]
            for sa in boards:
                g.box((sa[0], 0.0, 0.0), (sa[1], 0.03, H), trim, Mo)
    cz = ceiling_z if ceiling_z is not None else H
    poly = [(p.x, p.y) for p in inner]
    g.prism(poly, (0, 0, -0.2), (1, 0, 0), (0, 1, 0), (0, 0, 0.2), floor_mat, M0)
    g.prism(poly, (0, 0, cz), (1, 0, 0), (0, 1, 0), (0, 0, 0.15), ceil, M0)
    T.finish(collide=False)
    world = [M0 @ Vector((p.x, p.y, 0.0)) for p in inner]
    return [(w.x, w.y) for w in world]


def turret_top(name, cx, cy, radius, z0, drum_h, cone_h, body=("paintedTimber", "8a9a8a"), trim=("paintedTimber", "e8dcc4"),
               roof=("concrete", "5c5a57"), window=("emissive", "8a7a5a"), finial="wroughtIron"):
    """Octagonal turret drum above an eave with small windows, a frieze band and a steep eight-sided
    witch's-hat cone with a finial."""
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    R = radius
    g.lathe([(0.0, 0.0), (R / math.cos(math.pi / 8), 0.0), (R / math.cos(math.pi / 8), drum_h), (0.0, drum_h)], (cx, cy, z0), body,
            segments=8, phase=math.pi / 8)
    ro = R / math.cos(math.pi / 8)
    g.lathe([(0.0, 0.0), (ro + 0.06, 0.0), (ro + 0.06, 0.12), (0.0, 0.12)], (cx, cy, z0 + drum_h - 0.12), trim, segments=8, phase=math.pi / 8)
    g.lathe([(0.0, 0.0), (ro + 0.08, 0.0), (ro + 0.08, 0.092), (0.0, 0.092)], (cx, cy, z0 - 0.012), trim, segments=8, phase=math.pi / 8)
    for i in range(8):
        if i % 2:
            continue
        a = i * math.pi / 4
        Mf = Matrix.Translation(Vector((cx, cy, z0))) @ Matrix.Rotation(a, 4, "Z")
        w = 2 * R * math.tan(math.pi / 8) * 0.55
        g.box((R - 0.01, -w / 2, 0.3), (R + 0.02, w / 2, drum_h - 0.3), window, Mf)
        gl.box((R, -w / 2 - 0.06, 0.24), (R + 0.04, w / 2 + 0.06, 0.3), trim, Mf)
        gl.box((R, -w / 2 - 0.06, drum_h - 0.3), (R + 0.04, w / 2 + 0.06, drum_h - 0.24), trim, Mf)
    zc = z0 + drum_h
    g.lathe([(0.0, 0.0), (ro + 0.3, 0.0), (ro + 0.3, 0.06), (0.0, cone_h)], (cx, cy, zc), roof, segments=8, phase=math.pi / 8)
    g.lathe([(0.0, 0.0), (0.05, 0.0), (0.03, 0.2), (0.07, 0.3), (0.02, 0.45), (0.01, 0.8), (0.0, 0.85)], (cx, cy, zc + cone_h - 0.05), finial,
            segments=8)
    T.finish(collide=False)


# ----------------------------------------------------------------------------- kit v2: work furniture and service fittings


def workbench(name, at, facing="n", size=(1.8, 0.75), height=0.92, wood=("varnishedWood", "8a6a48"), shelf=True, vise=True,
              collide=True):
    """Joiner's / sorting bench: thick plank top, square legs with stretchers, low shelf, laptop vise
    and bench dogs. `at` = floor centre; size = (length along local x, depth)."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d = size
    g.box((-w / 2, -d / 2, height - 0.06), (w / 2, d / 2, height), wood, M, bevel=0.006)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.box((sx * (w / 2 - 0.1) - 0.035, sy * (d / 2 - 0.06) - 0.035, 0.0), (sx * (w / 2 - 0.1) + 0.035, sy * (d / 2 - 0.06) + 0.035,
                  height - 0.06), wood, M)
        g.box((sx * (w / 2 - 0.1) - 0.03, -d / 2 + 0.06, 0.12), (sx * (w / 2 - 0.1) + 0.03, d / 2 - 0.06, 0.2), wood, M)
    if shelf:
        g.box((-w / 2 + 0.065, -d / 2 + 0.03, 0.2), (w / 2 - 0.065, d / 2 - 0.03, 0.23), wood, M)
    g.box((-w / 2 + 0.06, d / 2 - 0.09, height - 0.18), (w / 2 - 0.06, d / 2 - 0.05, height - 0.06), wood, M)
    if vise:
        gl.box((w / 2 - 0.35, d / 2, height - 0.2), (w / 2 - 0.05, d / 2 + 0.06, height), wood, M, bevel=0.006)
        gl.lathe([(0.0, 0.0), (0.012, 0.0), (0.012, 0.3), (0.0, 0.3)], (0, 0, 0), "wroughtIron", segments=6,
                 M=M @ Matrix.Translation(Vector((w / 2 - 0.2, d / 2 + 0.06, height - 0.1))) @ Matrix.Rotation(math.pi / 2, 4, "Y") @
                 Matrix.Translation(Vector((0, 0, -0.15))))
    T.cols.append(_aabb(M, -w / 2, -d / 2, 0.0, w / 2, d / 2 + (0.07 if vise else 0.0), height))
    return T.finish(collide)


def dumbwaiter(name, at, facing="n", size=(0.85, 0.82), height=2.5, wood=("paintedTimber", "6e5a44"), hatch_z=0.75, pulley=True,
               collide=True):
    """Timber-cased dumbwaiter shaft: corner posts, boarded sides, a hatch frame with a closed
    two-panel hatch on the front, a pulley wheel and rope on top (laptop). `at` = floor centre."""
    M = frame(at, facing)
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    w, d = size
    g.box((-w / 2 + 0.03, -d / 2 + 0.03, 0.0), (w / 2 - 0.03, d / 2 - 0.03, height), wood, M)
    for sx in (-1, 1):
        for sy in (-1, 1):
            g.box((sx * w / 2 - (0.07 if sx > 0 else 0.0), sy * d / 2 - (0.07 if sy > 0 else 0.0), 0.0),
                  (sx * w / 2 + (0.0 if sx > 0 else 0.07), sy * d / 2 + (0.0 if sy > 0 else 0.07), height), wood, M)
    front = M @ Matrix.Translation(Vector((0, d / 2 - 0.03, 0)))
    g.box((-w / 2 + 0.07, d / 2 - 0.03, hatch_z - 0.06), (w / 2 - 0.07, d / 2 + 0.01, hatch_z), wood, M)
    g.box((-w / 2 + 0.07, d / 2 - 0.03, hatch_z + 0.7), (w / 2 - 0.07, d / 2 + 0.01, hatch_z + 0.76), wood, M)
    g.raised_panel(-w / 2 + 0.1, -0.01, hatch_z + 0.02, hatch_z + 0.68, wood, M=front, t_edge=0.012, t_field=0.02, slope=0.03)
    g.raised_panel(0.01, w / 2 - 0.1, hatch_z + 0.02, hatch_z + 0.68, wood, M=front, t_edge=0.012, t_field=0.02, slope=0.03)
    for z in range(1, int(height / 0.14)):
        gl.box((-w / 2 + 0.07, d / 2 - 0.03, z * 0.14 - 0.004), (w / 2 - 0.07, d / 2 - 0.022, z * 0.14), wood, M) if not (
            hatch_z - 0.08 < z * 0.14 < hatch_z + 0.8) else None
    if pulley:
        Mw = M @ Matrix.Translation(Vector((0, 0, height + 0.18))) @ Matrix.Rotation(math.pi / 2, 4, "Y")
        g.lathe([(0.0, -0.03), (0.18, -0.03), (0.15, 0.0), (0.18, 0.03), (0.0, 0.03)], (0, 0, 0), "wroughtIron", segments=12, M=Mw)
        g.box((-0.06, -0.04, height), (-0.04, 0.04, height + 0.2), "wroughtIron", M)
        g.box((0.04, -0.04, height), (0.06, 0.04, height + 0.2), "wroughtIron", M)
        gl.box((-0.008, 0.17, 0.4), (0.008, 0.186, height + 0.18), ("linen", "a08a60"), M)
    T.cols.append(_aabb(M, -w / 2, -d / 2, 0.0, w / 2, d / 2 + 0.02, height))
    return T.finish(collide)


def spindle_frieze(name, p0, p1, z0, z1, wood="varnishedWood", spacing=0.15):
    """Eastlake spindle frieze (fretwork valance) between two points: top and bottom rails with
    drop beads on Mobile, turned spindles between them on Laptop."""
    P0, P1 = Vector((*p0, 0)), Vector((*p1, 0))
    L = (P1 - P0).length
    u = (P1 - P0).normalized()
    M = _axes_frame((P0.x, P0.y, 0), (u.x, u.y, 0), (-u.y, u.x, 0))
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((0.0, -0.03, z1 - 0.06), (L, 0.03, z1), wood, M)
    g.box((0.0, -0.025, z0), (L, 0.025, z0 + 0.04), wood, M)
    n = max(1, int(L / spacing))
    for i in range(n):
        a = (i + 0.5) * L / n
        if i % 4 == 0:
            g.box((a - 0.012, -0.012, z0 - 0.08), (a + 0.012, 0.012, z0), wood, M)
        gl.lathe(_scaled(BALUSTER_PROFILE, z1 - z0 - 0.1, 0.014, z0 + 0.04), (a, 0.0, 0.0), wood, segments=5, M=M)
    return T.finish(collide=False)


def porch_post(name, at, height, wood=("paintedTimber", "e8dcc4"), collide=True):
    """Turned porch column on a square plinth with a square capital block (turnings on laptop)."""
    x, y, z = at
    T = Tiered(name)
    g, gl = T["mobile"], T["laptop"]
    g.box((x - 0.09, y - 0.09, z), (x + 0.09, y + 0.09, z + 0.5), wood)
    g.box((x - 0.09, y - 0.09, z + height - 0.28), (x + 0.09, y + 0.09, z + height), wood)
    g.box((x - 0.045, y - 0.045, z + 0.5), (x + 0.045, y + 0.045, z + height - 0.28), wood)
    gl.lathe(_scaled(BALUSTER_PROFILE, height - 0.78, 0.075, 0.5), (x, y, z), wood, segments=6)
    T.cols.append(((x - 0.1, y - 0.1, z), (x + 0.1, y + 0.1, z + height)))
    return T.finish(collide)


def rowhouse_facade(name, x0, x1, y, z_ground, z_floor, eave, depth=10.0, body=("paintedTimber", "8a9aa8"),
                    trim=("paintedTimber", "e8dcc4"), roof=("concrete", "5c5a57"), window=("emissive", "6a5a48"),
                    accent=None, bay_left=True, side=None):
    """Massing of a neighbouring Painted Lady seen from the street: clad front with a two-storey
    canted bay, entry door and stoop, upper windows, bracketed cornice and a street-facing gable
    with fish-scale shingles (laptop). `side` = 'e' or 'w' also clads that side wall."""
    w = x1 - x0
    bay_cx = x0 + w * (0.3 if bay_left else 0.7)
    door_cx = x0 + w * (0.78 if bay_left else 0.22)
    bh = min(1.25, w * 0.17)
    storey = (eave - z_floor) / 2
    ops = [(bay_cx - bh - 0.15, bay_cx + bh + 0.15, z_ground, eave, "void"),
           (door_cx - 0.5, door_cx + 0.5, z_floor, z_floor + 2.4, "door"),
           (door_cx - 0.5, door_cx + 0.5, z_floor + storey + 0.75, z_floor + storey + 2.45, "window")]
    clad_wall(f"{name}_front", "n", y, x0, x1, z_ground, eave, ops, body=body, trim=trim, base=(z_floor - 0.05, ("rock", "8a8478")))
    g = Geo()
    g.box((door_cx - 0.5, y - 0.2, z_floor), (door_cx + 0.5, y - 0.05, z_floor + 2.4), ("varnishedWood", "6a4a30"))
    g.box((door_cx - 0.5, y - 0.3, z_floor + storey + 0.75), (door_cx + 0.5, y - 0.1, z_floor + storey + 2.45), window)
    steps = int(round((z_floor - z_ground) / 0.18))
    for k in range(steps):
        zt = z_ground + (k + 1) * (z_floor - z_ground) / steps
        g.box((door_cx - 0.75, y, z_ground), (door_cx + 0.75, y + (steps - k) * 0.3, zt), ("rock", "8a8478"))
    g.build(f"{name}_door")
    # exterior-only canted bay massing: walls, one window per face per storey, sill and frieze bands
    T = Tiered(f"{name}_bay")
    gb, gbl = T["mobile"], T["laptop"]
    fh, dd = bh * 0.6, 0.75
    pts = [Vector((bay_cx - bh, y)), Vector((bay_cx - fh, y + dd)), Vector((bay_cx + fh, y + dd)), Vector((bay_cx + bh, y))]
    gb.prism([(p.x, p.y) for p in pts], (0, 0, z_floor), (1, 0, 0), (0, 1, 0), (0, 0, eave - z_floor), body)
    for k in range(3):
        P, Q = pts[k], pts[k + 1]
        A = (Q - P).normalized()
        No = Vector((-A.y, A.x))
        L = (Q - P).length
        Mo = _axes_frame((P.x, P.y, 0.0), (A.x, A.y, 0), (No.x, No.y, 0))
        for zf in (z_floor, z_floor + storey):
            gb.box((0.12, 0.0, zf + 0.75), (L - 0.12, 0.02, zf + storey - 0.5), window, Mo)
            gb.box((0.06, 0.0, zf + 0.68), (L - 0.06, 0.06, zf + 0.75), trim, Mo)
            gb.box((0.06, 0.0, zf + storey - 0.5), (L - 0.06, 0.03, zf + storey - 0.3), trim, Mo)
            gbl.box((L / 2 - 0.02, 0.0, zf + 0.75), (L / 2 + 0.02, 0.035, zf + storey - 0.5), trim, Mo)
        gb.box((0.0, 0.0, eave - 0.25), (L, 0.05, eave), trim, Mo)
    T.finish(collide=False)
    g = Geo()
    g.box((bay_cx - bh - 0.1, y - 0.04, z_ground), (bay_cx + bh + 0.1, y + 0.75 + 0.05, z_floor), ("rock", "8a8478"))
    g.prism([(-bh, 0.0), (-bh * 0.6, 0.75), (bh * 0.6, 0.75), (bh, 0.0)], (bay_cx, y, eave), (1, 0, 0), (0, 1, 0), (0, 0, 0.12), trim)
    g.box((x0 + 0.2, y - 0.6, z_floor + 0.2), (x1 - 0.2, y - 0.3, eave - 0.2), window)
    g.build(f"{name}_mass")
    cornice(f"{name}_cornice", [(x0, y), (x1, y)], eave, depth=0.4, body=trim)
    gable_roof(f"{name}_roof", x0, y - depth, x1, y, eave, pitch_deg=42.0, overhang=0.3, roof=roof, gable=body, shingle=accent or trim,
               ends=("n",))
    if side:
        sx = x1 if side == "e" else x0
        clad_wall(f"{name}_side", side, sx, y - depth, y, z_ground, eave, (), body=body, trim=trim, hoods=False, lap=0.0)


# ----------------------------------------------------------------------------- export


def _three(v):
    return (v[0], v[2], -v[1])


def _three_box(lo, hi):
    return [lo[0], lo[2], -hi[1]], [hi[0], hi[2], -lo[1]]


def _num(x):
    x = round(float(x), 4)
    if x == 0:
        return 0
    if x == int(x):
        return int(x)
    return x


def _fmt(v, ind=0):
    pad = "  " * ind
    if isinstance(v, dict):
        if not v:
            return "{}"
        items = [f'{pad}  {json.dumps(k)}: {_fmt(val, ind + 1)}' for k, val in v.items()]
        return "{\n" + ",\n".join(items) + "\n" + pad + "}"
    if isinstance(v, (list, tuple)):
        if not v:
            return "[]"
        if all(not isinstance(x, (dict, list, tuple)) for x in v):
            return "[" + ", ".join(_fmt(x) for x in v) + "]"
        return "[\n" + ",\n".join(pad + "  " + _fmt(x, ind + 1) for x in v) + "\n" + pad + "]"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return json.dumps(_num(v))
    return json.dumps(v)


def _world_bounds(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    return lo, hi


def _rect_link(a, b):
    dz = abs(a["y"] - b["y"])
    if dz <= 1e-6 or dz > STEP_MAX + 1e-6:
        return False
    ox = min(a["maxXZ"][0], b["maxXZ"][0]) - max(a["minXZ"][0], b["minXZ"][0])
    oz = min(a["maxXZ"][1], b["maxXZ"][1]) - max(a["minXZ"][1], b["minXZ"][1])
    if ox > EPS and oz > EPS:
        return True
    if abs(ox) <= EPS and oz >= STEP_MIN_EDGE - EPS:
        return True
    if abs(oz) <= EPS and ox >= STEP_MIN_EDGE - EPS:
        return True
    return False


def _sanitize(s):
    return re.sub(r"[^A-Za-z0-9_]", "_", s)


def _tri_count(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


def collect_markers(level_id, stats):
    objs = sorted(bpy.data.objects, key=lambda o: o.name)
    # zones
    zone_ids = sorted({o["sotgg_zone"] for o in objs if o.name.startswith(("ORIGIN_", "SPAWN_", "ZONE_")) and "sotgg_zone" in o})
    zones = []
    for zid in zone_ids:
        org = bpy.data.objects.get(f"ORIGIN_{zid}")
        spn = bpy.data.objects.get(f"SPAWN_{zid}")
        if org is None or spn is None:
            raise ValueError(f"zone {zid} needs ORIGIN_ and SPAWN_ markers")
        vols = []
        n = 1
        while bpy.data.objects.get(f"ZONE_{zid}_{n}") is not None:
            lo, hi = _world_bounds(bpy.data.objects[f"ZONE_{zid}_{n}"])
            tlo, thi = _three_box(lo, hi)
            vols.append({"min": [_num(x) for x in tlo], "max": [_num(x) for x in thi]})
            n += 1
        if not vols:
            raise ValueError(f"zone {zid} has no ZONE_ volume")
        zones.append({
            "zoneId": zid,
            "origin": {"position": [_num(x) for x in _three(org.location)], "yawQuarterTurns": int(org["sotgg_yaw_q"])},
            "volumes": vols,
            "spawn": {"position": [_num(x) for x in _three(spn.location)], "yawRad": _num(spn["sotgg_yaw"])},
        })
    supports = []
    for o in objs:
        if o.name.startswith("NAV_"):
            lo, hi = _world_bounds(o)
            tlo, thi = _three_box(lo, hi)
            supports.append({"id": o.name[4:], "y": _num(hi[2]), "minXZ": [_num(tlo[0]), _num(tlo[2])], "maxXZ": [_num(thi[0]), _num(thi[2])]})
    links = []
    for i in range(len(supports)):
        for j in range(i + 1, len(supports)):
            if _rect_link(supports[i], supports[j]):
                links.append([supports[i]["id"], supports[j]["id"]])
    solids = []
    for o in objs:
        if o.name.startswith("COL_"):
            lo, hi = _world_bounds(o)
            tlo, thi = _three_box(lo, hi)
            solids.append({"id": o.name[4:], "min": [_num(x) for x in tlo], "max": [_num(x) for x in thi]})
    doors = []
    for o in objs:
        if o.name.startswith("DOOR_"):
            if o.get("sotgg_motion") == "slide":
                off = _three(o["sotgg_slide_offset"])
                motion = {"kind": "slide", "offset": [_num(x) for x in off]}
            else:
                motion = {"kind": "hinge", "openYawRad": _num(o["sotgg_open_yaw"])}
            d = {"doorId": o["sotgg_door_id"], "nodeName": o.name, "solidId": o["sotgg_solid_id"], "motion": motion,
                 "fromZoneId": o["sotgg_from_zone"], "toZoneId": o["sotgg_to_zone"]}
            if o.get("sotgg_transition_hotspot"):
                d["transitionHotspotId"] = o["sotgg_transition_hotspot"]
            if o.get("sotgg_starts_open"):
                d["startsOpen"] = True
            doors.append(d)
    hotspots = []
    for o in objs:
        if o.name.startswith("HOT_"):
            h = {"hotspotId": o.name[4:], "zoneId": o["sotgg_zone"], "position": [_num(x) for x in _three(o.location)]}
            if "sotgg_radius" in o:
                h["interactionRadiusMeters"] = _num(o["sotgg_radius"])
            if "sotgg_highlight_nodes" in o:
                h["highlightNodes"] = json.loads(o["sotgg_highlight_nodes"])
            hotspots.append(h)
    cams = []
    R = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
    for o in objs:
        if o.name.startswith("CAM_"):
            q = (R @ o.matrix_world.to_3x3().normalized()).to_quaternion()
            if q.w < 0:
                q = -q
            cams.append({"zoneId": o["sotgg_zone"], "nodeId": o["sotgg_node"], "position": [_num(x) for x in _three(o.location)],
                         "quaternion": [_num(q.x), _num(q.y), _num(q.z), _num(q.w)]})
    lights = []
    supports_bl = [_world_bounds(o) for o in objs if o.name.startswith("NAV_")]
    for o in objs:
        if o.name.startswith("LIGHT_"):
            li = {"id": o.name[6:], "kind": o["sotgg_kind"], "position": [_num(x) for x in _three(o.location)]}
            if "sotgg_target" in o:
                li["target"] = [_num(x) for x in _three(o["sotgg_target"])]
            li.update({"color": o["sotgg_color"], "intensity": _num(o["sotgg_intensity"]), "distance": _num(o["sotgg_distance"])})
            if "sotgg_angle" in o:
                li["angleRad"] = _num(o["sotgg_angle"])
            li.update({"castShadow": bool(o["sotgg_cast_shadow"]), "minTier": o["sotgg_min_tier"],
                       "zoneIds": json.loads(o["sotgg_zone_ids"])})
            if o.get("sotgg_pool"):
                gz = _pool_ground_z(o, supports_bl)
                h = max(0.5, o.location.z - gz)
                radius = float(o["sotgg_pool_radius"]) if "sotgg_pool_radius" in o else min(9.0, max(3.0, 2.4 * h))
                li["pool"] = {"y": _num(gz), "radius": _num(radius)}
            if o.get("sotgg_night_only"):
                li["nightOnly"] = True
            lights.append(li)
    return {
        "version": 1,
        "levelId": level_id,
        "glb": f"assets/levels/{level_id}.glb",
        "zones": zones,
        "nav": {"supports": supports, "stepLinks": links, "solids": solids},
        "doors": doors,
        "hotspots": hotspots,
        "cameraNodes": cams,
        "lights": lights,
        "tierNodes": stats["tierNodes"],
        "chunks": stats["chunks"],
        "stats": stats["stats"],
    }


# ----------------------------------------------------------------------------- lamp bake (docs/11 A1)
#
# export_level() lights every vertex of the level from every lamp marker and writes the result as
# the glTF attribute `_LAMP` (RGB, 8 bit). The engine adds albedo x _LAMP x lamp glow x gain to the
# shaded colour (src/levels/materials.ts), so the bake fades in at dusk with the lamp glass.
#
# Encoding: stored = sqrt(E / LAMP_RANGE), E clipped to LAMP_RANGE. The square root keeps 8 bits
# smooth in the dim tail, where most of a wall sits. LAMP_RANGE must match LAMP_BAKE_RANGE in
# src/levels/materials.ts.

LAMP_ATTRIBUTE = "_LAMP"
LAMP_RANGE = 2.0

BAKE = {
    "enabled": True,
    "max_edge": 1.5,        # faces inside a lamp radius are split until no edge is longer (metres)
    "thin_edge": 3.0,       # the same for strips narrower than `thin` (skirtings, rails, cornices)
    "thin": 0.2,
    "radius_outdoor": 9.0,  # pooled lamps
    "radius_indoor": (6.0, 10.0),   # other lights: their `distance`, held to this range
    "grade": 0.45,          # ... or longer than this share of the distance to the nearest lamp
    "core": 1.6,            # metres: falloff is 1 / (1 + (d / core)^2), windowed to zero at the radius
    "wrap": 0.3,            # Lambert wrap: faces turned up to ~17 degrees away still catch light
    "bounce": 0.14,         # share of the unshadowed light that reaches a vertex whatever its
                            # facing or shadow (stand-in for light bounced round the room)
    "near": 0.35,           # metres round a lamp where occluders are ignored (its own fitting)
    "pool_band": 0.25,      # up-facing faces within this height of a lamp's pool are left to the pool
}


def bake_settings(**kwargs):
    """Change lamp bake settings for this level (call before export_level). Levels near a zone
    triangle budget raise `max_edge` to 2.5; `enabled=False` exports no `_LAMP` at all."""
    for k, v in kwargs.items():
        if k not in BAKE:
            raise ValueError(f"sotgg_kit: unknown bake setting {k!r} (valid: {sorted(BAKE)})")
        BAKE[k] = v


def _bake_sources():
    """Every lamp of the level as a dict, sorted by name, duplicates merged."""
    zone_boxes = {}
    for o in bpy.data.objects:
        if o.name.startswith("ZONE_") and "sotgg_zone" in o:
            zone_boxes.setdefault(o["sotgg_zone"], []).append(_world_bounds(o))
    supports_bl = [_world_bounds(o) for o in bpy.data.objects if o.name.startswith("NAV_")]
    out = []
    for o in sorted(bpy.data.objects, key=lambda o: o.name):
        if o.name.startswith("LIGHT_"):
            if "sotgg_bake" in o and not o["sotgg_bake"]:
                continue
            pooled = bool(o.get("sotgg_pool"))
            lo_r, hi_r = BAKE["radius_indoor"]
            radius = BAKE["radius_outdoor"] if pooled else min(hi_r, max(lo_r, float(o["sotgg_distance"])))
            radius = float(o.get("sotgg_bake_radius", radius))
            strength = float(o.get("sotgg_bake_strength", min(2.0, float(o["sotgg_intensity"]) / 6.0)))
            src = {"name": o.name, "pos": Vector(o.location), "color": Vector(_hex_rgb(o["sotgg_color"])[1]),
                   "radius": radius, "strength": strength, "zones": json.loads(o["sotgg_zone_ids"]), "normal": None,
                   "cone": None, "pool": None}
            if o["sotgg_kind"] == "spot" and "sotgg_target" in o:
                axis = (Vector(o["sotgg_target"]) - Vector(o.location)).normalized()
                src["cone"] = (axis, math.cos(0.5 * float(o.get("sotgg_angle", math.pi / 4))))
            if pooled:
                gz = _pool_ground_z(o, supports_bl)
                h = max(0.5, o.location.z - gz)
                pr = float(o["sotgg_pool_radius"]) if "sotgg_pool_radius" in o else min(9.0, max(3.0, 2.4 * h))
                src["pool"] = (gz, pr)
            out.append(src)
        elif o.name.startswith("BAKE_"):
            n = o.get("sotgg_bake_normal")
            out.append({"name": o.name, "pos": Vector(o.location), "color": Vector(_hex_rgb(o["sotgg_color"])[1]),
                        "radius": float(o["sotgg_bake_radius"]), "strength": float(o["sotgg_bake_strength"]),
                        "zones": json.loads(o["sotgg_zone_ids"]), "normal": Vector(n) if n is not None else None,
                        "cone": None, "pool": None})
    merged = []
    for src in out:
        twin = next((m for m in merged if (m["pos"] - src["pos"]).length <= 0.3 and (m["color"] - src["color"]).length < 0.02
                     and m["normal"] is None and src["normal"] is None and m["cone"] is None and src["cone"] is None), None)
        if twin is None:
            merged.append(src)
            continue
        twin["radius"] = max(twin["radius"], src["radius"])
        twin["strength"] = max(twin["strength"], src["strength"])
        twin["zones"] = sorted(set(twin["zones"]) | set(src["zones"])) if twin["zones"] and src["zones"] else []
        twin["pool"] = twin["pool"] or src["pool"]
    for src in merged:
        boxes = [b for z in src["zones"] for b in zone_boxes.get(z, [])]
        src["boxes"] = [(Vector(lo) - Vector((0.3, 0.3, 0.3)), Vector(hi) + Vector((0.3, 0.3, 0.3))) for lo, hi in boxes]
    return merged


def _bake_pool_covers(src, p, nz):
    """True where this lamp's ground pool (LampPools.tsx) already paints the surface."""
    pool = src["pool"]
    if pool is None or nz < 0.7 or abs(p.z - pool[0]) > BAKE["pool_band"]:
        return False
    dx, dy = p.x - src["pos"].x, p.y - src["pos"].y
    return dx * dx + dy * dy <= pool[1] * pool[1]


def _bake_split(bm, mw, sources, scale=1.0):
    """Split faces that a lamp can light until their edges are short enough to carry the bake.
    The edge limit grows with the distance to the nearest lamp (light changes slowly far from it)
    and with `scale` (the budget fit in bake_lamp_light). Up-facing faces at the height of a lamp's
    own ground pool are not split for that lamp. Returns the number of passes that changed the mesh."""
    max_edge, thin_edge, thin, grade = BAKE["max_edge"], BAKE["thin_edge"], BAKE["thin"], BAKE["grade"]
    R = mw.to_3x3()
    changed = 0
    for _pass in range(7):
        bm.normal_update()
        cut = set()
        ngons = []
        for f in bm.faces:
            lens = [e.calc_length() for e in f.edges]
            longest = max(lens)
            if longest <= max_edge * scale:
                continue
            pts = [mw @ v.co for v in f.verts]
            lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
            hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
            c = mw @ f.calc_center_median()
            n = (R @ f.normal).normalized()
            nearest = None
            for src in sources:
                sp = src["pos"]
                q = Vector((min(max(sp.x, lo.x), hi.x), min(max(sp.y, lo.y), hi.y), min(max(sp.z, lo.z), hi.z)))
                dist = (q - sp).length
                if dist > src["radius"] or (nearest is not None and dist >= nearest):
                    continue
                if (sp - c).dot(n) < 0.02:
                    continue
                if src["pool"] is not None and n.z >= 0.7 and abs(c.z - src["pool"][0]) <= BAKE["pool_band"]:
                    continue
                nearest = dist
            if nearest is None:
                continue
            limit = scale * max(thin_edge if min(lens) < thin else max_edge, grade * nearest)
            if longest <= limit:
                continue
            if len(f.verts) > 4:
                ngons.append(f)
                continue
            for e, ln in zip(f.edges, lens):
                if ln > limit:
                    cut.add(e)
        if ngons:
            bmesh.ops.triangulate(bm, faces=ngons)
            changed += 1
            if not cut:
                continue
        if not cut:
            break
        cut = [e for e in cut if e.is_valid]
        bmesh.ops.subdivide_edges(bm, edges=cut, cuts=1, use_grid_fill=True)
        changed += 1
    return changed


# coarsening steps of the split when a zone has no triangle headroom (the last one splits nothing)
_BAKE_LADDER = (1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 4.0, 5.0, 6.5, 8.0, 12.0, 1e9)
# Floor of the headroom kept in every zone for runtime props and helper meshes (mirrors check_level.py
# PROPS_RESERVE). A zone that spends more on its reactive props and standees reserves what it spends: the
# per-zone figures come from src/data/zone-props-reserve.json (npm run export:props-reserve), the same sum
# `npm run verify:levels` adds to the level geometry.
_BAKE_PROPS_RESERVE = {"mobile": 3000, "laptop": 8000, "ultra": 10000}
_PROPS_RESERVE_CACHE = {}


def _zone_props_reserve():
    if "zones" not in _PROPS_RESERVE_CACHE:
        path = os.path.join(REPO_ROOT, "src", "data", "zone-props-reserve.json")
        try:
            with open(path, encoding="utf-8") as fh:
                _PROPS_RESERVE_CACHE["zones"] = json.load(fh)["zones"]
        except (OSError, ValueError, KeyError):
            _PROPS_RESERVE_CACHE["zones"] = {}
    return _PROPS_RESERVE_CACHE["zones"]


def _bake_props_reserve(zone_id, tier):
    """Triangles to keep free for the props of `zone_id` at `tier`."""
    return max(_BAKE_PROPS_RESERVE[tier], _zone_props_reserve().get(zone_id, {}).get(tier, {}).get("triangles", 0))


def _bake_zone_limits():
    """Triangle ceiling per zone and tier, as check_level.py computes it; None without a manifest."""
    path = os.path.join(REPO_ROOT, "src", "data", "zone-graphics-budgets.json")
    try:
        with open(path, encoding="utf-8") as fh:
            zones = json.load(fh)["zones"]
    except (OSError, ValueError, KeyError):
        return None
    out = {z["zoneId"]: {t: z["tiers"][t]["maxVisibleTriangles"] for t in TIERS} for z in zones}
    strict = {t: min(v[t] for v in out.values()) for t in TIERS}
    shadow = {z["zoneId"]: {t: z["tiers"][t].get("maxShadowPassTrianglesPerLight", 0) for t in TIERS} for z in zones}
    return out, strict, shadow


def _bake_fit_budget(targets, sources):
    """Split scale per (chunk, tier) so that no zone exceeds its visible-triangle budget: start at
    the full-quality split everywhere, then coarsen the group that added the most triangles in a
    zone that is over, until every zone fits. A zone that is over budget before any split simply
    ends with no split in its chunks (check_level.py reports the overrun as before)."""
    groups = {}
    for ob in targets:
        groups.setdefault((ob["sotgg_chunk"], ob.get("sotgg_tier", "mobile")), []).append(ob)
    base = {key: sum(_tri_count(ob.data) for ob in obs) for key, obs in groups.items()}
    cache = {}

    def added(key, step):
        if (key, step) not in cache:
            if _BAKE_LADDER[step] >= 1e8:
                cache[(key, step)] = 0
            else:
                total = 0
                for ob in groups[key]:
                    bm = bmesh.new()
                    bm.from_mesh(ob.data)
                    _bake_split(bm, ob.matrix_world, sources, _BAKE_LADDER[step])
                    total += sum(len(f.verts) - 2 for f in bm.faces)
                    bm.free()
                cache[(key, step)] = total - base[key]
        return cache[(key, step)]

    step = {key: 0 for key in groups}
    limits = _bake_zone_limits()
    if limits is None:
        return {key: _BAKE_LADDER[0] for key in groups}
    per_zone, strict, shadow = limits
    zone_ids = sorted({o["sotgg_zone"] for o in bpy.data.objects if o.name.startswith("ORIGIN_") and "sotgg_zone" in o})
    # triangles of everything exported, per (chunk, tier), before the split (includes non-pbr nodes)
    for _guard in range(len(groups) * len(_BAKE_LADDER) + 1):
        worst = None
        for zid in zone_ids:
            for ti, t in enumerate(TIERS):
                ceiling = per_zone.get(zid, strict)[t] - _bake_props_reserve(zid, t)
                seen = [key for key in _BAKE_ALL if (t == "ultra" or zid in _CHUNKS[key[0]]) and TIERS.index(key[1]) <= ti]
                tri = sum(_BAKE_ALL[key] for key in seen) + sum(added(key, step[key]) for key in seen if key in groups)
                if tri > ceiling:
                    movable = [key for key in seen if key in groups and added(key, step[key]) > 0]
                    if movable:
                        pick = max(movable, key=lambda key: (added(key, step[key]), key))
                        if worst is None or tri - ceiling > worst[0]:
                            worst = (tri - ceiling, pick)
                # Shadow pass (verify:levels): the chunk a zone's shadow light falls on is drawn a
                # second time, and that pass has its own ceiling. Which chunks cast is set in
                # src/levels/registry.ts, so every chunk visible from the zone is held under it,
                # unless it was over before the split (then it is not a caster there).
                cap = shadow.get(zid, {}).get(t, 0)
                if cap <= 0:
                    continue
                for chunk_id in {key[0] for key in seen}:
                    if t != "ultra" and zid not in _CHUNKS[chunk_id]:
                        continue
                    keys = [key for key in seen if key[0] == chunk_id]
                    before = sum(_BAKE_ALL[key] for key in keys)
                    if before > cap - _BAKE_SHADOW_MARGIN:
                        continue
                    now = before + sum(added(key, step[key]) for key in keys if key in groups)
                    if now <= cap - _BAKE_SHADOW_MARGIN:
                        continue
                    movable = [key for key in keys if key in groups and added(key, step[key]) > 0]
                    if movable:
                        pick = max(movable, key=lambda key: (added(key, step[key]), key))
                        if worst is None or now - cap > worst[0]:
                            worst = (now - cap + _BAKE_SHADOW_MARGIN, pick)
        if worst is None:
            break
        step[worst[1]] += 1
    return {key: _BAKE_LADDER[step[key]] for key in groups}


_BAKE_ALL = {}
_BAKE_SHADOW_MARGIN = 500   # triangles kept free under a shadow-pass ceiling


def _bake_object(ob, sources, bvh):
    """Write the `_LAMP` corner attribute of one export node. Returns (corners, lit corners)."""
    me = ob.data
    mw = ob.matrix_world
    R = mw.to_3x3()
    core2 = BAKE["core"] ** 2
    wrap, bounce, near = BAKE["wrap"], BAKE["bounce"], BAKE["near"]
    normals = me.corner_normals
    verts = me.vertices
    loops = me.loops
    attr = me.attributes.get(LAMP_ATTRIBUTE) or me.attributes.new(LAMP_ATTRIBUTE, "FLOAT_VECTOR", "CORNER")
    cache = {}
    lit = 0
    lo, hi = _world_bounds(ob)
    lo, hi = Vector(lo), Vector(hi)
    near_sources = []
    for src in sources:
        q = Vector((min(max(src["pos"].x, lo.x), hi.x), min(max(src["pos"].y, lo.y), hi.y), min(max(src["pos"].z, lo.z), hi.z)))
        if (q - src["pos"]).length <= src["radius"]:
            near_sources.append(src)
    values = [0.0] * (len(loops) * 3)
    if near_sources:
        for li, lp in enumerate(loops):
            n = (R @ normals[li].vector).normalized()
            key = (lp.vertex_index, round(n.x, 2), round(n.y, 2), round(n.z, 2))
            got = cache.get(key)
            if got is None:
                p = mw @ verts[lp.vertex_index].co
                acc = Vector((0.0, 0.0, 0.0))
                start = p + n * 0.03
                for src in near_sources:
                    d = src["pos"] - p
                    dist = d.length
                    radius = src["radius"]
                    if dist >= radius:
                        continue
                    if _bake_pool_covers(src, p, n.z):
                        continue
                    l = d / dist if dist > 1e-6 else n
                    emit = 1.0
                    if src["normal"] is not None:
                        emit = max(0.0, -l.dot(src["normal"]))
                    elif src["cone"] is not None:
                        axis, cos_half = src["cone"]
                        ca = -l.dot(axis)
                        emit = min(1.0, max(0.0, (ca - cos_half) / max(1e-3, 0.25 * (1.0 - cos_half))))
                    if emit <= 0.0:
                        continue
                    t = dist / radius
                    window = (1.0 - t * t) ** 2
                    att = src["strength"] * emit * window / (1.0 + dist * dist / core2)
                    lam = max(0.0, (n.dot(l) + wrap) / (1.0 + wrap))
                    direct = 0.0
                    if lam > 0.0:
                        if dist <= near:
                            direct = lam
                        else:
                            hit = bvh.ray_cast(start, (src["pos"] - start).normalized(), max(0.0, (src["pos"] - start).length - near))
                            if hit[0] is None:
                                direct = lam
                    soft = bounce
                    if direct == 0.0 and src["boxes"]:
                        # behind something: bounce only inside the zones the lamp belongs to
                        if not any(b0.x <= p.x <= b1.x and b0.y <= p.y <= b1.y and b0.z <= p.z <= b1.z for b0, b1 in src["boxes"]):
                            soft = 0.0
                    acc += src["color"] * (att * (direct + soft))
                got = tuple(math.sqrt(min(1.0, max(0.0, c) / LAMP_RANGE)) for c in acc)
                cache[key] = got
            if got[0] > 0.004 or got[1] > 0.004 or got[2] > 0.004:
                lit += 1
            values[li * 3:li * 3 + 3] = got
    attr.data.foreach_set("vector", values)
    return len(loops), lit


def bake_lamp_light(nodes):
    """Split and light the export nodes (see the section comment). Only `pbr:` meshes take the
    bake: glass, lamp glass, emissive panes and windows make their own light."""
    from mathutils.bvhtree import BVHTree
    sources = _bake_sources()
    if not BAKE["enabled"] or not sources:
        return {"sources": len(sources), "nodes": 0, "added": 0}
    targets = [ob for ob in nodes if ob.data.materials and ob.data.materials[0] is not None
               and ob.data.materials[0].name.startswith("pbr:")]
    # Occluders: every opaque static surface. Doors move, leaf cards flicker a vertex bake, and
    # lamp glass or emissive panes must not shadow their own light.
    overts, opolys = [], []
    for ob in targets:
        name = ob.data.materials[0].name
        if ob.name.startswith("DOOR_") or name.startswith("pbr:foliageCard"):
            continue
        mw = ob.matrix_world
        base = len(overts)
        overts.extend(mw @ v.co for v in ob.data.vertices)
        opolys.extend([base + i for i in p.vertices] for p in ob.data.polygons)
    bvh = BVHTree.FromPolygons(overts, opolys, all_triangles=False, epsilon=0.0)
    _BAKE_ALL.clear()
    for ob in nodes:
        key = (ob["sotgg_chunk"], ob.get("sotgg_tier", "mobile"))
        _BAKE_ALL[key] = _BAKE_ALL.get(key, 0) + _tri_count(ob.data)
    scales = _bake_fit_budget(targets, sources)
    added = corners = lit = 0
    per_group = {}
    for ob in targets:
        me = ob.data
        key = (ob["sotgg_chunk"], ob.get("sotgg_tier", "mobile"))
        before = _tri_count(me)
        if scales[key] < 1e8:
            bm = bmesh.new()
            bm.from_mesh(me)
            if _bake_split(bm, ob.matrix_world, sources, scales[key]):
                bm.to_mesh(me)
            bm.free()
        per_group[key] = per_group.get(key, 0) + _tri_count(me) - before
        added += _tri_count(me) - before
        c, l = _bake_object(ob, sources, bvh)
        corners += c
        lit += l
    print(f"[sotgg_kit] lamp bake: {len(sources)} sources, {len(targets)} meshes, +{added} triangles from splitting, "
          f"{lit} of {corners} corners lit")
    for key in sorted(scales):
        sc = scales[key]
        note = "no split (zone budget full)" if sc >= 1e8 else f"edge limit x{sc:g}" + ("" if sc == 1.0 else " (coarsened to fit the zone budget)")
        print(f"[sotgg_kit]   bake split {key[0]:<14} {key[1]:<7} +{per_group.get(key, 0):>6} triangles, {note}")
    return {"sources": len(sources), "nodes": len(targets), "added": added}


# glTF attributes the kit rewrites as 8 bit normalised after the Blender exporter has written them
# (it writes COLOR_0 as 16 bit RGBA and custom attributes as float): name -> component count.
QUANTIZED_ATTRIBUTES = {"COLOR_0": 4, "_LAMP": 3}


def _quantize_glb(path):
    """Rewrite COLOR_0 (RGBA) and _LAMP (RGB) accessors as normalised unsigned bytes: 4 and 3 bytes
    per vertex. Values are clipped to 0..1. Returns the bytes saved. three.js reads normalised
    byte attributes natively; nothing else in the file changes."""
    import struct
    with open(path, "rb") as fh:
        data = fh.read()
    magic, version, _length = struct.unpack_from("<III", data, 0)
    if magic != 0x46546C67 or version != 2:
        raise ValueError(f"sotgg_kit: {path} is not a glTF 2 binary")
    jlen, jtype = struct.unpack_from("<II", data, 12)
    gltf = json.loads(data[20:20 + jlen].decode("utf-8"))
    off = 20 + jlen
    blen, btype = struct.unpack_from("<II", data, off)
    if jtype != 0x4E4F534A or btype != 0x004E4942:
        raise ValueError(f"sotgg_kit: unexpected chunk layout in {path}")
    blob = data[off + 8:off + 8 + blen]
    accessors, views = gltf.get("accessors", []), gltf.get("bufferViews", [])
    targets = {}
    for mesh in gltf.get("meshes", []):
        for prim in mesh["primitives"]:
            for name, ai in prim["attributes"].items():
                if name in QUANTIZED_ATTRIBUTES:
                    targets[ai] = QUANTIZED_ATTRIBUTES[name]
    view_users = {}
    for ai, acc in enumerate(accessors):
        view_users.setdefault(acc.get("bufferView"), []).append(ai)
    fmt = {5126: ("f", 4, 1.0), 5123: ("H", 2, 65535.0), 5121: ("B", 1, 255.0)}
    ncomp = {"VEC3": 3, "VEC4": 4}
    replaced = {}
    for ai, want in sorted(targets.items()):
        acc = accessors[ai]
        vi = acc.get("bufferView")
        if vi is None or view_users[vi] != [ai] or acc["componentType"] not in fmt or acc["type"] not in ncomp:
            continue
        view = views[vi]
        if view.get("byteStride") or (acc["componentType"] == 5121 and ncomp[acc["type"]] == want):
            continue
        code, _size, scale = fmt[acc["componentType"]]
        have = ncomp[acc["type"]]
        count = acc["count"]
        start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        vals = struct.unpack_from(f"<{count * have}{code}", blob, start)
        out = bytearray(count * want)
        for i in range(count):
            for c in range(want):
                v = vals[i * have + c] / scale if c < have else 1.0
                out[i * want + c] = max(0, min(255, int(round(v * 255.0))))
        replaced[vi] = bytes(out)
        acc["componentType"] = 5121
        acc["normalized"] = True
        acc["type"] = "VEC3" if want == 3 else "VEC4"
        acc.pop("byteOffset", None)
        acc.pop("min", None)
        acc.pop("max", None)
    if not replaced:
        return 0
    new_blob = bytearray()
    for vi, view in enumerate(views):
        chunk = replaced.get(vi)
        if chunk is None:
            o = view.get("byteOffset", 0)
            chunk = blob[o:o + view["byteLength"]]
        while len(new_blob) % 4:
            new_blob.append(0)
        view["byteOffset"] = len(new_blob)
        view["byteLength"] = len(chunk)
        new_blob += chunk
    while len(new_blob) % 4:
        new_blob.append(0)
    gltf["buffers"][0]["byteLength"] = len(new_blob)
    jbytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    jbytes += b" " * (-len(jbytes) % 4)
    total = 12 + 8 + len(jbytes) + 8 + len(new_blob)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<III", 0x46546C67, 2, total))
        fh.write(struct.pack("<II", len(jbytes), 0x4E4F534A))
        fh.write(jbytes)
        fh.write(struct.pack("<II", len(new_blob), 0x004E4942))
        fh.write(new_blob)
    return len(data) - total


# KHR_mesh_quantization (docs/11 section C4): NORMAL is written as 8 bit normalised integers (3 bytes a vertex instead
# of 12). Positions stay float32 on purpose: a 1 mm integer lattice moved surfaces a few millimetres apart on tilted
# faces under check_level's 8 mm z-fight gap, and UVs run to tens of metres (world-scale), which 16 bit integers
# cannot hold without a texture transform the level materials do not have. three.js GLTFLoader reads the extension
# natively: no decoder, no new dependency. Axis-aligned normals (the bulk of the architecture) are exact.


def _quantize_geometry_glb(path, skip_nodes=()):
    """Rewrite every float32 NORMAL accessor of the glb as normalised signed bytes (3 per vertex, tightly packed,
    like _LAMP). Returns (bytes saved, accessors rewritten, 0)."""
    import struct
    import numpy as np
    with open(path, "rb") as fh:
        data = fh.read()
    jlen, jtype = struct.unpack_from("<II", data, 12)
    gltf = json.loads(data[20:20 + jlen].decode("utf-8"))
    off = 20 + jlen
    blen, btype = struct.unpack_from("<II", data, off)
    if jtype != 0x4E4F534A or btype != 0x004E4942:
        raise ValueError(f"sotgg_kit: unexpected chunk layout in {path}")
    blob = data[off + 8:off + 8 + blen]
    accessors, views = gltf.get("accessors", []), gltf.get("bufferViews", [])
    view_users = {}
    for ai, acc in enumerate(accessors):
        view_users.setdefault(acc.get("bufferView"), []).append(ai)
    replaced = {}
    for mesh in gltf.get("meshes", []):
        for prim in mesh["primitives"]:
            ai = prim["attributes"].get("NORMAL")
            if ai is None:
                continue
            acc = accessors[ai]
            view = views[acc["bufferView"]]
            if acc["componentType"] != 5126 or acc["type"] != "VEC3" or view.get("byteStride") or view_users[acc["bufferView"]] != [ai]:
                continue
            start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
            nrm = np.frombuffer(blob, dtype="<f4", count=acc["count"] * 3, offset=start).reshape(-1, 3)
            replaced[acc["bufferView"]] = np.clip(np.rint(nrm.astype(np.float64) * 127.0), -127, 127).astype(np.int8).tobytes()
            acc["componentType"] = 5120
            acc["normalized"] = True
            acc.pop("byteOffset", None)
            acc.pop("min", None)
            acc.pop("max", None)
    if not replaced:
        return 0, 0, 0
    new_blob = bytearray()
    for vi, view in enumerate(views):
        chunk = replaced.get(vi)
        if chunk is None:
            o = view.get("byteOffset", 0)
            chunk = blob[o:o + view["byteLength"]]
        while len(new_blob) % 4:
            new_blob.append(0)
        view["byteOffset"] = len(new_blob)
        view["byteLength"] = len(chunk)
        new_blob += chunk
    while len(new_blob) % 4:
        new_blob.append(0)
    gltf["buffers"][0]["byteLength"] = len(new_blob)
    for key in ("extensionsUsed", "extensionsRequired"):
        names = gltf.setdefault(key, [])
        if "KHR_mesh_quantization" not in names:
            names.append("KHR_mesh_quantization")
    jbytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    jbytes += b" " * (-len(jbytes) % 4)
    total = 12 + 8 + len(jbytes) + 8 + len(new_blob)
    with open(path, "wb") as fh:
        fh.write(struct.pack("<III", 0x46546C67, 2, total))
        fh.write(struct.pack("<II", len(jbytes), 0x4E4F534A))
        fh.write(jbytes)
        fh.write(struct.pack("<II", len(new_blob), 0x004E4942))
        fh.write(new_blob)
    return len(data) - total, len(replaced), 0


def _resolve_chunks(render):
    """Chunk id per render object. With no chunk() blocks at all, everything lands in chunk
    'level' visible from every zone; once chunks are used, every render object must have one."""
    tagged = [o for o in render if o.get("sotgg_chunk")]
    if not tagged:
        zones = sorted({o["sotgg_zone"] for o in bpy.data.objects if o.name.startswith("ORIGIN_") and "sotgg_zone" in o})
        _CHUNKS.setdefault("level", zones)
        return {o.name: "level" for o in render}, ["level"]
    missing = [o.name for o in render if not o.get("sotgg_chunk")]
    if missing:
        raise ValueError(f"sotgg_kit: render objects built outside any chunk(): {missing[:12]}")
    order = list(_CHUNKS)
    return {o.name: o["sotgg_chunk"] for o in render}, order


def pack_glb(path):
    """Pack a Blender export with the repository's pinned, lossless meshopt encoder."""
    subprocess.run(["node", "--import", "tsx", "scripts/pack-glb.ts", os.path.abspath(path)],
                   cwd=REPO_ROOT, check=True)


def export_level(level_id, out_root=None, *, shared_material_chunks=None):
    """Join static meshes by (chunk, tier, material), keep DOOR_ and highlight nodes separate (they
    still belong to their chunk), write public/assets/levels/<id>.glb and
    src/levels/data/<id>.markers.json (with `chunks[]` and whole-level `stats`), print stats."""
    root = out_root or REPO_ROOT
    glb_path = os.path.join(root, "public", "assets", "levels", f"{level_id}.glb")
    json_path = os.path.join(root, "src", "levels", "data", f"{level_id}.markers.json")
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    os.makedirs(os.path.dirname(json_path), exist_ok=True)

    render = sorted([o for o in bpy.data.objects if o.type == "MESH" and not _is_marker(o.name)
                     and not o.name.startswith("PREVIEW_")], key=lambda o: o.name)
    chunk_of, chunk_order = _resolve_chunks(render)
    keep = [o for o in render if o.name.startswith(("DOOR_", "PZLSTAND_")) or o.get("sotgg_highlight")]
    merge = [o for o in render if o not in keep]
    groups = {}
    # A merged mesh carries COLOR_0 only if one of its sources was painted; the others join it white.
    colored = set()
    # A sightline can cross several rooms. Batch their common surfaces once in
    # the chunk visible from both sides, keeping the rest of each room local.
    shared_material_chunks = shared_material_chunks or {}

    def batch_key(obj, material):
        owner = chunk_of[obj.name]
        chunk = shared_material_chunks.get((owner, material.name), owner)
        return (chunk_order.index(chunk), TIERS.index(obj.get("sotgg_tier", "mobile")), material.name)

    for o in merge:
        ca = o.data.color_attributes.get(COLOR_LAYER)
        if ca is None:
            continue
        used = set()   # material slots with at least one corner that is not white
        for poly in o.data.polygons:
            if poly.material_index in used:
                continue
            for li in poly.loop_indices:
                c = ca.data[li].color
                if c[0] < 0.998 or c[1] < 0.998 or c[2] < 0.998:
                    used.add(poly.material_index)
                    break
        for mi, m in enumerate(o.data.materials):
            if mi in used:
                colored.add(batch_key(o, m))
    for o in merge:
        src = bmesh.new()
        src.from_mesh(o.data)
        src.transform(o.matrix_world)
        src_col = src.loops.layers.color.get(COLOR_LAYER)
        for mi, m in enumerate(o.data.materials):
            sub = src.copy()
            dead = [f for f in sub.faces if f.material_index != mi]
            if len(dead) == len(sub.faces):
                sub.free()
                continue
            bmesh.ops.delete(sub, geom=dead, context="FACES")
            for f in sub.faces:
                f.material_index = 0
            key = batch_key(o, m)
            sub_col = sub.loops.layers.color.get(COLOR_LAYER)
            if key in colored and sub_col is None:
                sub_col = sub.loops.layers.color.new(COLOR_LAYER)
                for f in sub.faces:
                    for lp in f.loops:
                        lp[sub_col] = _WHITE
            elif key not in colored and sub_col is not None:
                sub.loops.layers.color.remove(sub_col)
            tmp = bpy.data.meshes.new("__tmp")
            sub.to_mesh(tmp)
            sub.free()
            if key not in groups:
                groups[key] = (bmesh.new(), m)
            groups[key][0].from_mesh(tmp)
            bpy.data.meshes.remove(tmp)
        src.free()
    exp = _coll("EXPORT")
    made = []
    for (ci, ti, mname) in sorted(groups):
        bm, m = groups[(ci, ti, mname)]
        nm = f"STATIC_{chunk_order[ci]}_{TIERS[ti]}_{_sanitize(mname)}"
        me = bpy.data.meshes.new(nm)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(m)
        ob = bpy.data.objects.new(nm, me)
        if ti > 0:
            ob["sotgg_tier"] = TIERS[ti]
        ob["sotgg_chunk"] = chunk_order[ci]
        exp.objects.link(ob)
        made.append(ob)
    nodes = made + keep
    for ob in nodes:
        ca = ob.data.color_attributes.get(COLOR_LAYER)
        if ca is not None:
            ob.data.color_attributes.active_color = ca
            ob.data.color_attributes.render_color_index = list(ob.data.color_attributes).index(ca)
    for ob in keep:
        if not ob.get("sotgg_chunk"):
            ob["sotgg_chunk"] = chunk_of[ob.name]
    bake_lamp_light(nodes)
    # stats: whole level and per chunk
    zero = lambda: {t: {"triangles": 0, "meshes": 0} for t in TIERS}  # noqa: E731
    total = zero()
    per_chunk = {c: zero() for c in chunk_order}
    chunk_nodes = {c: [] for c in chunk_order}
    tier_nodes = {"laptopOnly": [], "ultraOnly": []}
    for ob in nodes:
        t = ob.get("sotgg_tier", "mobile")
        c = ob.get("sotgg_chunk") or chunk_of[ob.name]
        n_tri = _tri_count(ob.data)
        n_prim = len({p.material_index for p in ob.data.polygons})
        for tt in TIERS[TIERS.index(t):]:
            for acc in (total, per_chunk[c]):
                acc[tt]["triangles"] += n_tri
                acc[tt]["meshes"] += n_prim
        chunk_nodes[c].append(ob.name)
        if t == "laptop":
            tier_nodes["laptopOnly"].append(ob.name)
        elif t == "ultra":
            tier_nodes["ultraOnly"].append(ob.name)
    tier_nodes = {k: sorted(v) for k, v in tier_nodes.items()}
    chunks = [{"chunkId": c, "nodes": sorted(chunk_nodes[c]), "visibleFromZones": list(_CHUNKS[c]), "stats": per_chunk[c]}
              for c in chunk_order if chunk_nodes[c]]

    # view_layer.objects can hold stale None entries after reset_scene(); walk bpy.data instead
    for o in bpy.data.objects:
        if o.name in bpy.context.view_layer.objects:
            o.select_set(False)
    for o in nodes:
        o.select_set(True)
    for o in bpy.data.objects:
        if o.type == "EMPTY" and o.name.startswith(("PZLWATER_", "PZL_")):
            o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=glb_path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
        export_materials="EXPORT", export_texcoords=True, export_normals=True, export_cameras=False,
        export_lights=False, export_extras=False, export_animations=False, export_tangents=False,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_attributes=True, export_image_format="NONE",
    )
    saved = _quantize_glb(glb_path)
    if saved:
        print(f"[sotgg_kit] quantized vertex attributes: -{saved / 1024:.1f} KiB")
    saved, n_quant, n_float = _quantize_geometry_glb(glb_path, {o.name for o in keep})
    if saved:
        print(f"[sotgg_kit] KHR_mesh_quantization: -{saved / 1024:.1f} KiB ({n_quant} normal accessors as int8)")
    pack_glb(glb_path)
    markers = collect_markers(level_id, {"tierNodes": tier_nodes, "chunks": chunks, "stats": total})
    with open(json_path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(_fmt(markers) + "\n")
    for ob in made:
        me = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
    bpy.data.collections.remove(exp)

    size = os.path.getsize(glb_path)
    print(f"[sotgg_kit] {level_id}: glb {size / 1024:.1f} KiB -> {os.path.relpath(glb_path, root)}")
    print(f"[sotgg_kit] markers -> {os.path.relpath(json_path, root)}")
    for t in TIERS:
        print(f"[sotgg_kit]   {t:<7} triangles {total[t]['triangles']:>7}  meshes {total[t]['meshes']:>4}")
    for ch in chunks:
        st = ch["stats"]
        print(f"[sotgg_kit]   chunk {ch['chunkId']:<14} " + "  ".join(
            f"{t} {st[t]['triangles']:>6}/{st[t]['meshes']:<3}" for t in TIERS))
    print(f"[sotgg_kit]   nodes: {len(nodes)} ({len(keep)} kept separate), chunks {len(chunks)}, supports "
          f"{len(markers['nav']['supports'])}, links {len(markers['nav']['stepLinks'])}, solids {len(markers['nav']['solids'])}")
    return markers


# ----------------------------------------------------------------------------- preview


def render_preview(path, camera_location, look_at, lens=20.0, resolution=(1280, 720), samples=24, exposure=0.3, fill=120.0):
    """Headless still for self-review (EEVEE, falling back to Workbench). Relative paths land in
    tools/blender/_previews/. Marker helpers are hidden from render."""
    scene = bpy.context.scene
    if not os.path.isabs(path):
        path = os.path.join(PREVIEW_DIR, path)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    cam = bpy.data.objects.get("PREVIEW_cam")
    if cam is None:
        cam = bpy.data.objects.new("PREVIEW_cam", bpy.data.cameras.new("PREVIEW_cam"))
        scene.collection.objects.link(cam)
    cam.data.lens = lens
    cam.data.clip_start = 0.02
    cam.location = camera_location
    cam.rotation_euler = _look_rot(camera_location, look_at)
    scene.camera = cam
    # soft fill light riding just above the camera so relief (panels, mouldings) reads
    fl = bpy.data.objects.get("PREVIEW_fill")
    if fl is None:
        fl = bpy.data.objects.new("PREVIEW_fill", bpy.data.lights.new("PREVIEW_fill", "POINT"))
        scene.collection.objects.link(fl)
    fl.data.energy = fill
    fl.data.shadow_soft_size = 0.6
    fl.data.color = (1.0, 0.95, 0.88)
    fl.location = Vector(camera_location) + Vector((0.0, 0.0, 0.35))
    world = bpy.data.worlds.get("PREVIEW_world") or bpy.data.worlds.new("PREVIEW_world")
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs["Color"].default_value = (0.32, 0.36, 0.42, 1.0)
        bg.inputs["Strength"].default_value = 0.6
    scene.world = world
    scene.render.resolution_x, scene.render.resolution_y = resolution
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = path
    scene.view_settings.exposure = exposure
    for o in bpy.data.objects:
        if o.type == "MESH" and _is_marker(o.name):
            o.hide_render = True
    try:
        scene.render.engine = "BLENDER_EEVEE"
        scene.eevee.taa_render_samples = samples
        bpy.ops.render.render(write_still=True)
    except Exception as exc:  # pragma: no cover - fallback path
        print(f"[sotgg_kit] EEVEE failed ({exc}); using Workbench")
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.display.shading.color_type = "MATERIAL"
        scene.display.shading.light = "STUDIO"
        bpy.ops.render.render(write_still=True)
    print(f"[sotgg_kit] preview -> {path}")
    return path


# ----------------------------------------------------------------------------- prop library (sotgg_props)
# Imported last: sotgg_props uses the kit's primitives at call time. Its builders (bookcase, side_chair,
# armchair, settee, bed, base_cabinets, kitchen_stove, dress_shelf, open_shelves, china_cabinet,
# sideboard, painting, rolltop_desk, rowhouse, board_fence, picket_fence, street_tree, garden_shed,
# laundry_line, rain_barrel, flower_bed) are available as sotgg_kit.<name>.
from sotgg_props import *  # noqa: E402,F401,F403
