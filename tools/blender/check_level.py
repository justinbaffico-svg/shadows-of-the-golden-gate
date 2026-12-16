#!/usr/bin/env python3
"""Validate a built level without Blender: python3 tools/blender/check_level.py <levelId>

Checks (spec docs/specs/phase2-level-pipeline.md):
  a. markers JSON matches the section 4 schema field by field, in key order;
  b. the glb parses, door/highlight/tier nodes exist, no marker objects leaked, material names
     follow the placeholder convention;
  c. every step link rises <= 0.30 m and supports form one connected walk graph that links
     every spawn (ground floor to upper floor through the stair chain);
  d. spawns stand on supports, zone volumes do not overlap, supports lie in zone volumes,
     point lights never cast shadows;
  e. chunks (spec v1.1): every glb mesh node is in exactly one chunk, chunk stats add up to the
     level stats, every visibleFromZones entry is a zone of this level, and for every zone the sum
     of chunks visible from it (Ultra: the whole level) stays within that zone's tier budget in
     src/data/zone-graphics-budgets.json minus PROPS_RESERVE (headroom for its reactive props);
  g. (S4, docs/11 section D, warnings only) checks D2 to D12: see CHECK_SEVERITY, the one switch per check;
     `--strict` makes every one an error, `--error <name>` one of them; `--warnings-json <file>` saves them.
  f. no z-fighting: no two same-facing faces of different glb nodes and materials lie in parallel
     planes closer than COPLANAR_GAP over a visible overlap of COPLANAR_MIN_AREA or more.
"""

import json
import math
import os
import re
import struct
import subprocess
import sys
from collections import deque

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MARKER_PREFIXES = ("NAV_", "COL_", "ZONE_", "ORIGIN_", "SPAWN_", "HOT_", "CAM_", "LIGHT_")
TIERS = ("mobile", "laptop", "ultra")
ERRORS = []


def err(msg):
    ERRORS.append(msg)


def is_num(x):
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def vec(x, n=3):
    return isinstance(x, list) and len(x) == n and all(is_num(v) for v in x)


def keys(obj, required, optional=(), where=""):
    if not isinstance(obj, dict):
        err(f"{where}: expected object")
        return False
    # `required` is the full schema order; optional keys may be listed in it or appended via `optional`
    allowed = list(required) + [k for k in optional if k not in required]
    required = [k for k in required if k not in optional]
    for k in required:
        if k not in obj:
            err(f"{where}: missing key {k!r}")
    for k in obj:
        if k not in allowed:
            err(f"{where}: unexpected key {k!r}")
    order = [k for k in allowed if k in obj]
    if list(obj.keys()) != order:
        err(f"{where}: key order {list(obj.keys())} != {order}")
    return True


def box_ok(b, where):
    keys(b, ("min", "max"), where=where)
    if not (vec(b.get("min")) and vec(b.get("max"))):
        err(f"{where}: min/max must be Vec3")
        return
    if any(b["min"][i] > b["max"][i] for i in range(3)):
        err(f"{where}: min > max")


def check_schema(m, level_id):
    keys(m, ("version", "levelId", "glb", "zones", "nav", "doors", "hotspots", "cameraNodes", "lights", "tierNodes", "chunks",
             "stats"), where="root")
    if m.get("version") != 1:
        err("version must be 1")
    if m.get("levelId") != level_id:
        err("levelId mismatch")
    if m.get("glb") != f"assets/levels/{level_id}.glb":
        err("glb path mismatch")
    for i, z in enumerate(m.get("zones", [])):
        w = f"zones[{i}]"
        keys(z, ("zoneId", "origin", "volumes", "spawn"), where=w)
        keys(z["origin"], ("position", "yawQuarterTurns"), where=w + ".origin")
        if not vec(z["origin"]["position"]) or z["origin"]["yawQuarterTurns"] not in (0, 1, 2, 3):
            err(w + ".origin invalid")
        if not z["volumes"]:
            err(w + ": no volumes")
        for j, b in enumerate(z["volumes"]):
            box_ok(b, f"{w}.volumes[{j}]")
        keys(z["spawn"], ("position", "yawRad"), where=w + ".spawn")
        if not vec(z["spawn"]["position"]) or not is_num(z["spawn"]["yawRad"]):
            err(w + ".spawn invalid")
    nav = m.get("nav", {})
    keys(nav, ("supports", "stepLinks", "solids"), where="nav")
    ids = set()
    for i, s in enumerate(nav.get("supports", [])):
        w = f"nav.supports[{i}]"
        keys(s, ("id", "y", "minXZ", "maxXZ"), where=w)
        if not (isinstance(s["id"], str) and is_num(s["y"]) and vec(s["minXZ"], 2) and vec(s["maxXZ"], 2)):
            err(w + " invalid")
        if s["id"] in ids:
            err(w + " duplicate id")
        ids.add(s["id"])
    for i, l in enumerate(nav.get("stepLinks", [])):
        if not (isinstance(l, list) and len(l) == 2 and all(x in ids for x in l)):
            err(f"nav.stepLinks[{i}] references unknown support")
    sids = set()
    for i, s in enumerate(nav.get("solids", [])):
        w = f"nav.solids[{i}]"
        keys(s, ("id", "min", "max"), where=w)
        box_ok({"min": s["min"], "max": s["max"]}, w)
        sids.add(s["id"])
    for i, d in enumerate(m.get("doors", [])):
        w = f"doors[{i}]"
        keys(d, ("doorId", "nodeName", "solidId", "motion", "fromZoneId", "toZoneId"), ("transitionHotspotId", "startsOpen"), where=w)
        if d["solidId"] not in sids:
            err(w + ": solidId not in nav.solids")
        mo = d["motion"]
        if mo.get("kind") == "hinge":
            keys(mo, ("kind", "openYawRad"), where=w + ".motion")
        elif mo.get("kind") == "slide":
            keys(mo, ("kind", "offset"), where=w + ".motion")
        else:
            err(w + ".motion.kind invalid")
    for i, h in enumerate(m.get("hotspots", [])):
        keys(h, ("hotspotId", "zoneId", "position"), ("interactionRadiusMeters", "highlightNodes"), where=f"hotspots[{i}]")
    for i, c in enumerate(m.get("cameraNodes", [])):
        keys(c, ("zoneId", "nodeId", "position", "quaternion"), where=f"cameraNodes[{i}]")
        q = c["quaternion"]
        if not vec(q, 4) or abs(sum(v * v for v in q) - 1) > 1e-3:
            err(f"cameraNodes[{i}].quaternion not unit")
    for i, li in enumerate(m.get("lights", [])):
        w = f"lights[{i}]"
        keys(li, ("id", "kind", "position", "target", "color", "intensity", "distance", "angleRad", "castShadow", "minTier",
                  "zoneIds", "pool", "nightOnly"), ("target", "angleRad", "pool", "nightOnly"), where=w)
        if li["kind"] not in ("point", "spot"):
            err(w + ".kind")
        if "pool" in li:
            # Phase 4c lamp ground pool: point lights only, ground below the lamp, sane radius
            pool = li["pool"]
            if keys(pool, ("y", "radius"), where=w + ".pool"):
                if li["kind"] != "point":
                    err(w + ": only a point light can have a ground pool")
                if not (isinstance(pool.get("radius"), (int, float)) and 0.5 <= pool["radius"] <= 12.0):
                    err(w + ".pool.radius must be 0.5 to 12 m")
                if not (isinstance(pool.get("y"), (int, float)) and pool["y"] < li["position"][1]):
                    err(w + ".pool.y must be below the lamp")
        if "nightOnly" in li and li["nightOnly"] is not True:
            err(w + ".nightOnly must be true when present")
        if li["kind"] == "point" and li["castShadow"]:
            err(w + ": point light casts shadow")
        if li["minTier"] not in TIERS:
            err(w + ".minTier")
        if not re.fullmatch(r"#[0-9a-f]{6}", li["color"]):
            err(w + ".color")
    keys(m.get("tierNodes"), ("laptopOnly", "ultraOnly"), where="tierNodes")
    keys(m.get("stats"), TIERS, where="stats")
    for t in TIERS:
        keys(m["stats"][t], ("triangles", "meshes"), where=f"stats.{t}")
    zone_ids = {z["zoneId"] for z in m.get("zones", [])}
    seen = set()
    if not m.get("chunks"):
        err("chunks: at least one chunk required")
    for i, c in enumerate(m.get("chunks", [])):
        w = f"chunks[{i}]"
        keys(c, ("chunkId", "nodes", "visibleFromZones", "stats"), where=w)
        if not re.fullmatch(r"[a-z0-9_]+", str(c.get("chunkId"))):
            err(w + ".chunkId")
        if c.get("chunkId") in seen:
            err(w + ": duplicate chunkId")
        seen.add(c.get("chunkId"))
        if not c.get("nodes"):
            err(w + ": no nodes")
        for z in c.get("visibleFromZones", []):
            if z not in zone_ids:
                err(f"{w}.visibleFromZones: unknown zone {z}")
        keys(c.get("stats"), TIERS, where=w + ".stats")
        for t in TIERS:
            keys(c["stats"][t], ("triangles", "meshes"), where=f"{w}.stats.{t}")


def read_glb(path, with_bin=False):
    with open(path, "rb") as fh:
        data = fh.read()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or version != 2 or length != len(data):
        err("glb header invalid")
        return ({}, b"") if with_bin else {}
    clen, ctype = struct.unpack_from("<I4s", data, 12)
    if ctype != b"JSON":
        err("first glb chunk is not JSON")
        return ({}, b"") if with_bin else {}
    gltf = json.loads(data[20:20 + clen].decode("utf-8"))
    if not with_bin:
        return gltf
    if "EXT_meshopt_compression" in gltf.get("extensionsRequired", ()):
        # Normalize the packed views back to one binary chunk for the geometry checks.
        data = subprocess.check_output(
            ["node", "--import", "tsx", "scripts/pack-glb.ts", "--unpack", os.path.abspath(path)], cwd=ROOT)
        clen = struct.unpack_from("<I", data, 12)[0]
        gltf = json.loads(data[20:20 + clen].decode("utf-8"))
    off = 20 + clen
    blob = b""
    if off + 8 <= len(data):
        blen, btype = struct.unpack_from("<I4s", data, off)
        if btype == b"BIN\x00":
            blob = data[off + 8:off + 8 + blen]
    return gltf, blob


# ----------------------------------------------------------------------------- coplanar overlap (z-fighting)
# Two faces that face the same way, lie in parallel planes closer than COPLANAR_GAP and overlap
# by a meaningful area flicker as the camera moves (the depth buffer cannot order them). The
# runtime library materials are single-sided, so only same-facing pairs matter. Pairs inside one
# glb node share a material (and world UVs), so only faces of different nodes are compared:
# that is every (chunk, tier, material) group against every other, plus doors/highlight nodes.
COPLANAR_GAP = 0.008          # m: parallel planes closer than this fight in the depth buffer
COPLANAR_MIN_AREA = 0.0025    # m^2 per node pair (5 x 5 cm) before it fails the build
COPLANAR_COS = 0.9995         # normals within ~1.8 degrees count as parallel
COPLANAR_SKIP = ("glass",)    # transparent, depthWrite off: cannot z-fight
# Open, alpha-cutout sheets (Phase 4c leaf sprays): never part of a closed solid, so they must not
# take part in the inside/outside parity test; they also cannot z-fight (random orientation, cutout).
OPEN_SHEET_PREFIXES = ("pbr:foliageCard",)
_DEBUG = os.environ.get("COPLANAR_DEBUG", "")   # substring of "nodeA [mat] | nodeB [mat]" to print overlaps for
COPLANAR_PROBE = 0.015        # m: an overlap whose point this far in front lies inside a solid is buried


def _qrot(q, v):
    x, y, z, w = q
    vx, vy, vz = v
    tx, ty, tz = 2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)
    return (vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx))


def _read_strided(blob, start, stride, n, comps, code):
    """`n` elements of `comps` components read with a byte stride, as an array(code)."""
    from array import array
    arr = array(code)
    size = arr.itemsize
    try:
        import numpy as np
    except ImportError:
        for i in range(n):
            arr.frombytes(blob[start + i * stride:start + i * stride + comps * size])
        return arr
    raw = bytes(blob[start:start + n * stride]).ljust(n * stride, b"\0")
    arr.frombytes(np.frombuffer(raw, dtype=np.uint8).reshape(n, stride)[:, :comps * size].tobytes())
    return arr


_COMPONENT_CODES = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}


def read_positions(read, acc, ai):
    """POSITION values as floats (node-local). Handles float32 and KHR_mesh_quantization integer
    accessors (non-normalised integers are returned as they are; the node scale restores metres)."""
    a = acc[ai]
    code = _COMPONENT_CODES[a["componentType"]]
    vals = read(ai, code, 3)
    if code == "f":
        return vals
    if a.get("normalized"):
        denom = {"b": 127.0, "B": 255.0, "h": 32767.0, "H": 65535.0}[code]
        return [v / denom for v in vals]
    return [float(v) for v in vals]


def glb_triangles(gltf, blob):
    """Yield (node name, material name, [(a, b, c), ...]) in level (glb) space."""
    from array import array
    acc, views = gltf.get("accessors", []), gltf.get("bufferViews", [])
    mats = gltf.get("materials", [])

    def read(ai, code, comps):
        a = acc[ai]
        v = views[a["bufferView"]]
        start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        size = array(code).itemsize
        stride = v.get("byteStride", size * comps)
        n = a["count"]
        if stride == size * comps:
            arr = array(code)
            arr.frombytes(blob[start:start + n * comps * size])
            return arr
        return _read_strided(blob, start, stride, n, comps, code)

    for node in gltf.get("nodes", []):
        if "mesh" not in node:
            continue
        q = node.get("rotation", [0, 0, 0, 1])
        t = node.get("translation", [0, 0, 0])
        s = node.get("scale", [1, 1, 1])
        for prim in gltf["meshes"][node["mesh"]]["primitives"]:
            mname = mats[prim["material"]].get("name", "") if "material" in prim else ""
            pos = read_positions(read, acc, prim["attributes"]["POSITION"])
            pts = []
            for i in range(0, len(pos), 3):
                p = _qrot(q, (pos[i] * s[0], pos[i + 1] * s[1], pos[i + 2] * s[2]))
                pts.append((p[0] + t[0], p[1] + t[1], p[2] + t[2]))
            if "indices" in prim:
                ia = acc[prim["indices"]]
                idx = read(prim["indices"], {5121: "B", 5123: "H", 5125: "I"}[ia["componentType"]], 1)
            else:
                idx = range(len(pts))
            tris = [(pts[idx[i]], pts[idx[i + 1]], pts[idx[i + 2]]) for i in range(0, len(idx) - 2, 3)]
            yield node.get("name", ""), mname, tris


def _clip(subject, clipper):
    """Sutherland-Hodgman: convex polygon `subject` clipped by convex CCW polygon `clipper` (2D)."""
    out = subject
    n = len(clipper)
    for i in range(n):
        if not out:
            break
        ax, ay = clipper[i]
        bx, by = clipper[(i + 1) % n]
        inp, out = out, []
        m = len(inp)
        for j in range(m):
            px, py = inp[j]
            qx, qy = inp[(j + 1) % m]
            sp = (bx - ax) * (py - ay) - (by - ay) * (px - ax)
            sq = (bx - ax) * (qy - ay) - (by - ay) * (qx - ax)
            if sp >= 0:
                out.append((px, py))
            if (sp >= 0) != (sq >= 0):
                f = sp / (sp - sq)
                out.append((px + f * (qx - px), py + f * (qy - py)))
    return out


def _area2(poly):
    return sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))


class _Solids:
    """Signed ray-crossing (winding number) test against every glb triangle: a point is inside solid
    geometry when a +X ray leaves more outward-facing surfaces than it enters. Builders emit closed,
    outward-oriented pieces, so overlapping pieces still count as inside (winding > 0)."""
    CELL = 0.5

    def __init__(self, tris):
        self.tris = tris          # [(a, b, c, nx)]
        self.grid = {}
        C = self.CELL
        for i, (a, b, c, nx) in enumerate(tris):
            if abs(nx) < 1e-9:
                continue
            y0, y1 = min(a[1], b[1], c[1]), max(a[1], b[1], c[1])
            z0, z1 = min(a[2], b[2], c[2]), max(a[2], b[2], c[2])
            for cy in range(math.floor(y0 / C), math.floor(y1 / C) + 1):
                for cz in range(math.floor(z0 / C), math.floor(z1 / C) + 1):
                    self.grid.setdefault((cy, cz), []).append(i)

    def inside(self, p):
        px, py, pz = p[0], p[1] + 1.234e-5, p[2] + 2.345e-5     # jitter off shared edges
        w = 0
        for i in self.grid.get((math.floor(py / self.CELL), math.floor(pz / self.CELL)), ()):
            a, b, c, nx = self.tris[i]
            d1 = (b[1] - a[1]) * (pz - a[2]) - (b[2] - a[2]) * (py - a[1])
            d2 = (c[1] - b[1]) * (pz - b[2]) - (c[2] - b[2]) * (py - b[1])
            d3 = (a[1] - c[1]) * (pz - c[2]) - (a[2] - c[2]) * (py - c[1])
            if not ((d1 >= 0 and d2 >= 0 and d3 >= 0) or (d1 <= 0 and d2 <= 0 and d3 <= 0)):
                continue
            # x of the triangle's plane at (py, pz)
            ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
            vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
            n0, n1, n2 = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
            x = a[0] - (n1 * (py - a[1]) + n2 * (pz - a[2])) / n0
            if x > px:
                w += 1 if n0 > 0 else -1
        return w > 0


def find_coplanar(gltf, blob, gap=COPLANAR_GAP, cos_tol=COPLANAR_COS):
    """Pairs of glb nodes with same-facing faces in parallel planes closer than `gap` that overlap
    where the overlap can be seen: the point COPLANAR_PROBE in front of it is not inside any solid
    (faces buried where two pieces abut, or under a slab, cannot flicker).
    Returns [{a, b, area, buried, gapMin, gapMax, lo, hi, normal, n}] sorted by visible area."""
    recs = []          # (node idx, normal, d, 2D tri, axis indices)
    names = []
    mats_of = []
    buckets = {}
    solid_tris = []
    for name, mname, tris in glb_triangles(gltf, blob):
        skip = mname in COPLANAR_SKIP or mname.startswith(OPEN_SHEET_PREFIXES)
        ni = len(names)
        names.append(f"{name} [{mname}]")
        mats_of.append(mname)
        for a, b, c in tris:
            ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
            vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
            nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
            ln = math.sqrt(nx * nx + ny * ny + nz * nz)
            if ln < 2e-6:
                continue
            if not skip:
                solid_tris.append((a, b, c, nx))
            if skip:
                continue
            nx, ny, nz = nx / ln, ny / ln, nz / ln
            d = nx * a[0] + ny * a[1] + nz * a[2]
            ax_ = max(range(3), key=lambda k: abs((nx, ny, nz)[k]))
            i0, i1 = [k for k in range(3) if k != ax_]
            tri2 = [(p[i0], p[i1]) for p in (a, b, c)]
            if _area2(tri2) < 0:
                tri2.reverse()
            nk = (round(nx * 40), round(ny * 40), round(nz * 40))
            r = len(recs)
            recs.append((ni, (nx, ny, nz), d, tri2, (ax_, i0, i1)))
            buckets.setdefault((nk, math.floor(d / gap)), []).append(r)
    cands = []
    CELL = 0.5
    for (nk, db), ids in buckets.items():
        others = buckets.get((nk, db + 1), [])
        group = ids + others
        if len(group) < 2 or len({recs[r][0] for r in group}) < 2:
            continue
        n_own = len(ids)
        grid = {}
        boxes = []
        for gi, r in enumerate(group):
            t2 = recs[r][3]
            x0, x1 = min(p[0] for p in t2), max(p[0] for p in t2)
            y0, y1 = min(p[1] for p in t2), max(p[1] for p in t2)
            boxes.append((x0, y0, x1, y1))
            for cx in range(math.floor(x0 / CELL), math.floor(x1 / CELL) + 1):
                for cy in range(math.floor(y0 / CELL), math.floor(y1 / CELL) + 1):
                    grid.setdefault((cx, cy), []).append(gi)
        for (cx, cy), cell in grid.items():
            for ii in range(len(cell)):
                gi = cell[ii]
                ra = recs[group[gi]]
                for gj in cell[ii + 1:]:
                    if gi >= n_own and gj >= n_own:
                        continue        # both from the neighbour bin: handled by that bin
                    rb = recs[group[gj]]
                    if ra[0] == rb[0] or mats_of[ra[0]] == mats_of[rb[0]]:
                        continue        # same node or same material: identical texture and shading, no visible fight
                    ba, bb = boxes[gi], boxes[gj]
                    ix0, iy0 = max(ba[0], bb[0]), max(ba[1], bb[1])
                    ix1, iy1 = min(ba[2], bb[2]), min(ba[3], bb[3])
                    if ix1 - ix0 < 1e-4 or iy1 - iy0 < 1e-4:
                        continue
                    if (math.floor(ix0 / CELL), math.floor(iy0 / CELL)) != (cx, cy):
                        continue        # count each pair once: in the cell holding the overlap's low corner
                    na, nb = ra[1], rb[1]
                    if na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2] < cos_tol:
                        continue
                    g = abs(ra[2] - rb[2])
                    if g >= gap:
                        continue
                    if ra[4][0] != rb[4][0]:
                        continue
                    poly = _clip(ra[3], rb[3])
                    if len(poly) < 3:
                        continue
                    dom = max(abs(c) for c in na)
                    area = abs(_area2(poly)) / 2 / dom
                    if area < 1e-6:
                        continue
                    cands.append((ra, rb, poly, area, g))
    solids = _Solids(solid_tris) if cands else None
    pairs = {}
    for ra, rb, poly, area, g in cands:
        ax_, i0, i1 = ra[4]
        na = ra[1]
        dd = max(ra[2], rb[2])          # the front-most of the two planes
        cu = sum(p[0] for p in poly) / len(poly)
        cv = sum(p[1] for p in poly) / len(poly)
        # samples: the overlap's centroid and points 2/3 of the way to each corner, lifted onto the
        # front plane and then COPLANAR_PROBE along the normal; the buried share is the share of samples
        # that land inside solid geometry
        samples = [(cu, cv)] + [(cu + (u - cu) * 0.66, cv + (v - cv) * 0.66) for u, v in poly]
        n_in = 0
        pt = None
        for su, sv in samples:
            q = [0.0, 0.0, 0.0]
            q[i0], q[i1] = su, sv
            q[ax_] = (dd - na[i0] * su - na[i1] * sv) / na[ax_]
            if pt is None:
                pt = q
            if solids.inside(tuple(q[k] + na[k] * COPLANAR_PROBE for k in range(3))):
                n_in += 1
        frac = n_in / len(samples)
        buried = frac >= 0.999
        bur_area = area * frac
        area = area - bur_area
        key = (min(ra[0], rb[0]), max(ra[0], rb[0]))
        if _DEBUG and _DEBUG in names[key[0]] + "|" + names[key[1]] and not buried:
            print(f"debug {names[key[0]]} / {names[key[1]]}: {area:.4f} m2 at {tuple(round(v, 3) for v in pt)} "
                  f"normal {tuple(round(v, 2) for v in na)}")
        e = pairs.get(key)
        if e is None:
            pairs[key] = e = {"area": 0.0, "buried": 0.0, "gapMin": g, "gapMax": g, "lo": list(pt), "hi": list(pt), "n": 0,
                              "normal": tuple(round(v, 2) for v in na)}
        e["buried"] += bur_area
        if buried:
            continue
        if e["n"] == 0:
            e["lo"], e["hi"], e["gapMin"], e["gapMax"] = list(pt), list(pt), g, g
        e["area"] += area
        e["n"] += 1
        e["gapMin"], e["gapMax"] = min(e["gapMin"], g), max(e["gapMax"], g)
        for k in range(3):
            e["lo"][k], e["hi"][k] = min(e["lo"][k], pt[k]), max(e["hi"][k], pt[k])
    out = [dict(a=names[i], b=names[j], **e) for (i, j), e in pairs.items()]
    out.sort(key=lambda e: (-e["area"], -e["buried"]))
    return out


def check_coplanar(gltf, blob, verbose=False):
    found = find_coplanar(gltf, blob)
    bad = [e for e in found if e["area"] >= COPLANAR_MIN_AREA]
    for e in found if verbose else bad:
        lo, hi = e["lo"], e["hi"]
        msg = (f"coplanar faces {e['a']} / {e['b']}: {e['area']:.3f} m2 visible overlap ({e['buried']:.3f} m2 buried), "
               f"{e['gapMin'] * 1000:.1f}-{e['gapMax'] * 1000:.1f} mm apart, facing {e['normal']}, {e['n']} tri pairs, near three.js "
               f"x {lo[0]:.2f}..{hi[0]:.2f} y {lo[1]:.2f}..{hi[1]:.2f} z {lo[2]:.2f}..{hi[2]:.2f}")
        if e["area"] >= COPLANAR_MIN_AREA:
            err(msg)
        else:
            print("check: (below threshold or buried) " + msg)
    print(f"check: coplanar overlap scan: {len(found)} node pairs closer than {COPLANAR_GAP * 1000:.0f} mm "
          f"({sum(e['buried'] for e in found):.2f} m2 buried inside solids, ignored), {len(bad)} visible at or above "
          f"{COPLANAR_MIN_AREA} m2")


def check_glb(m, gltf):
    names = [n.get("name", "") for n in gltf.get("nodes", [])]
    nset = set(names)
    for n in names:
        if n.startswith(MARKER_PREFIXES):
            err(f"glb: marker node leaked: {n}")
        if re.search(r"[\s\[\]\.:/]", n):
            err(f"glb: node name three.js would rewrite: {n}")
    for d in m["doors"]:
        if d["nodeName"] not in nset:
            err(f"glb: door node missing: {d['nodeName']}")
    for h in m["hotspots"]:
        for n in h.get("highlightNodes", []):
            if n not in nset:
                err(f"glb: highlight node missing: {n}")
    for k in ("laptopOnly", "ultraOnly"):
        for n in m["tierNodes"][k]:
            if n not in nset:
                err(f"glb: tier node missing: {n}")
    for mat in gltf.get("materials", []):
        nm = mat.get("name", "")
        if not re.fullmatch(r"pbr:[A-Za-z]+(:[0-9a-f]{6})?|glass|emissive:[0-9a-f]{6}|lamp:[0-9a-f]{6}"
                            r"|window:(shop|room|frost):[0-9a-f]{6}", nm):
            err(f"glb: material name off-convention: {nm}")
    if gltf.get("cameras") or gltf.get("extensions", {}).get("KHR_lights_punctual"):
        err("glb: cameras or lights exported")
    # chunks: every mesh node in exactly one chunk; chunk stats sum to level stats
    mesh_nodes = {n.get("name", "") for n in gltf.get("nodes", []) if "mesh" in n}
    owner = {}
    for c in m["chunks"]:
        for n in c["nodes"]:
            if n not in nset:
                err(f"glb: chunk {c['chunkId']} node missing: {n}")
            if n in owner:
                err(f"chunks: node {n} in both {owner[n]} and {c['chunkId']}")
            owner[n] = c["chunkId"]
    for n in sorted(mesh_nodes - set(owner)):
        err(f"chunks: glb mesh node {n} belongs to no chunk")
    for t in TIERS:
        for k in ("triangles", "meshes"):
            tot = sum(c["stats"][t][k] for c in m["chunks"])
            if tot != m["stats"][t][k]:
                err(f"chunks: {t} {k} sum {tot} != stats {m['stats'][t][k]}")
    return names


def rect_rel(a, b):
    ox = min(a["maxXZ"][0], b["maxXZ"][0]) - max(a["minXZ"][0], b["minXZ"][0])
    oz = min(a["maxXZ"][1], b["maxXZ"][1]) - max(a["minXZ"][1], b["minXZ"][1])
    return ox, oz


def touching(a, b, eps=1e-4):
    ox, oz = rect_rel(a, b)
    return (ox > eps and oz > eps) or (abs(ox) <= eps and oz >= 0.3 - eps) or (abs(oz) <= eps and ox >= 0.3 - eps)


def support_at(supports, p):
    best = None
    for s in supports:
        if s["minXZ"][0] - 1e-4 <= p[0] <= s["maxXZ"][0] + 1e-4 and s["minXZ"][1] - 1e-4 <= p[2] <= s["maxXZ"][1] + 1e-4 \
                and abs(s["y"] - p[1]) < 1e-3:
            best = s
    return best


def check_nav(m):
    sup = m["nav"]["supports"]
    by = {s["id"]: s for s in sup}
    adj = {s["id"]: set() for s in sup}
    for a, b in m["nav"]["stepLinks"]:
        dz = abs(by[a]["y"] - by[b]["y"])
        if not (0 < dz <= 0.30 + 1e-6):
            err(f"stepLink {a}-{b} rise {dz:.3f} out of range")
        if not touching(by[a], by[b]):
            err(f"stepLink {a}-{b} rectangles neither overlap nor share a 0.3 m edge")
        adj[a].add(b)
        adj[b].add(a)
    for i, a in enumerate(sup):
        for b in sup[i + 1:]:
            if abs(a["y"] - b["y"]) < 1e-6 and touching(a, b):
                adj[a["id"]].add(b["id"])
                adj[b["id"]].add(a["id"])
    spawn_sup = []
    for z in m["zones"]:
        s = support_at(sup, z["spawn"]["position"])
        if s is None:
            err(f"spawn of {z['zoneId']} is not on a support")
        else:
            spawn_sup.append((z["zoneId"], s["id"]))
    if spawn_sup:
        start = spawn_sup[0][1]
        seen, q = {start}, deque([start])
        while q:
            c = q.popleft()
            for n in adj[c]:
                if n not in seen:
                    seen.add(n)
                    q.append(n)
        for zid, sid in spawn_sup:
            if sid not in seen:
                err(f"spawn support {sid} of {zid} not reachable from {start}")
        unreachable = [s["id"] for s in sup if s["id"] not in seen]
        if unreachable:
            err(f"supports not connected to the walk graph: {unreachable}")
    # stair chains: report tread sequences
    chains = {}
    for s in sup:
        mt = re.match(r"(.+)_tread_(\d+)$", s["id"])
        if mt:
            chains.setdefault(mt.group(1), []).append((int(mt.group(2)), s))
    for name, treads in chains.items():
        treads.sort()
        prev = None
        for k, s in treads:
            if prev is not None:
                if prev["id"] not in adj[s["id"]]:
                    err(f"stair {name}: tread {k} not linked to tread {k - 1}")
                if abs(s["y"] - prev["y"]) > 0.30 + 1e-6:
                    err(f"stair {name}: rise into tread {k} > 0.30")
            prev = s
        first, last = treads[0][1], treads[-1][1]
        low = [n for n in adj[first["id"]] if by[n]["y"] < first["y"]]
        high = [n for n in adj[last["id"]] if abs(by[n]["y"] - last["y"]) < 1e-6 and not n.startswith(name + "_tread_")]
        if not low:
            err(f"stair {name}: first tread not linked to a lower floor")
        if not high:
            err(f"stair {name}: last tread does not meet an upper support")
        print(f"check: stair {name}: {len(treads)} treads, {first['y']} -> {last['y']} m, foot {low}, head {high}")
    return spawn_sup


def check_thresholds(m):
    """No solid (other than a closed door's own solid) may reach the walking surface of a doorway
    threshold support: a wall piece under a raised doorway must stop below it."""
    door_solids = {d["solidId"] for d in m["doors"]}
    for s in m["nav"]["supports"]:
        if "_door_" not in s["id"]:
            continue
        for c in m["nav"]["solids"]:
            if c["id"] in door_solids:
                continue
            ox = min(s["maxXZ"][0], c["max"][0]) - max(s["minXZ"][0], c["min"][0])
            oz = min(s["maxXZ"][1], c["max"][2]) - max(s["minXZ"][1], c["min"][2])
            if ox > 1e-3 and oz > 1e-3 and c["max"][1] > s["y"] - 0.01 and c["min"][1] < s["y"] + 1.8:
                err(f"solid {c['id']} blocks doorway threshold {s['id']}")


def check_zones(m):
    vols = [(z["zoneId"], b) for z in m["zones"] for b in z["volumes"]]
    for i, (za, a) in enumerate(vols):
        for zb, b in vols[i + 1:]:
            if za == zb:
                continue
            if all(min(a["max"][k], b["max"][k]) - max(a["min"][k], b["min"][k]) > 1e-4 for k in range(3)):
                err(f"zone volumes overlap: {za} / {zb}")
    for s in m["nav"]["supports"]:
        c = ((s["minXZ"][0] + s["maxXZ"][0]) / 2, s["y"] + 0.01, (s["minXZ"][1] + s["maxXZ"][1]) / 2)
        if not any(all(b["min"][k] - 1e-4 <= c[k] <= b["max"][k] + 1e-4 for k in range(3)) for _, b in vols):
            err(f"support {s['id']} lies outside every zone volume")


def zone_budgets():
    """Per-zone tier budgets from src/data/zone-graphics-budgets.json (the same manifest `npm run
    verify:levels` enforces), minus PROPS_RESERVE for the zone's reactive React props and standees.
    Zones missing from the manifest (fixtures) get the strictest canonical budget."""
    path = os.path.join(ROOT, "src", "data", "zone-graphics-budgets.json")
    with open(path, encoding="utf-8") as fh:
        zones = json.load(fh)["zones"]
    out = {}
    for z in zones:
        out[z["zoneId"]] = {t: (z["tiers"][t]["maxVisibleTriangles"], z["tiers"][t]["maxDrawCalls"]) for t in TIERS}
    strict = {t: (min(v[t][0] for v in out.values()), min(v[t][1] for v in out.values())) for t in TIERS}
    return out, strict


# headroom kept for each zone's reactive props, standees and helper meshes (verify:levels counts them). This static
# sum ignores the per-zone eye bands verify:levels applies, so it keeps a flat reserve; the lamp bake in sotgg_kit
# fits each zone to its own props cost (src/data/zone-props-reserve.json, npm run export:props-reserve).
PROPS_RESERVE = {"mobile": (3_000, 6), "laptop": (8_000, 10), "ultra": (10_000, 12)}


def check_visible_budgets(m):
    """Mobile/Laptop: the chunks visible from each zone. Ultra renders every chunk, so the whole level
    counts against every zone's Ultra budget."""
    budgets, strict = zone_budgets()
    for z in m["zones"]:
        zid = z["zoneId"]
        vis = [c for c in m["chunks"] if zid in c["visibleFromZones"]]
        parts = []
        for t in TIERS:
            src = m["chunks"] if t == "ultra" else vis
            tri = sum(c["stats"][t]["triangles"] for c in src)
            msh = sum(c["stats"][t]["meshes"] for c in src)
            max_tri, max_msh = budgets.get(zid, strict)[t]
            res_tri, res_msh = PROPS_RESERVE[t]
            max_tri -= res_tri
            max_msh -= res_msh
            if tri > max_tri:
                err(f"budget: {zid} sees {tri} {t} triangles > {max_tri} (manifest minus props reserve)")
            if msh > max_msh:
                err(f"budget: {zid} sees {msh} {t} meshes > {max_msh} (manifest minus props reserve)")
            if t == "mobile" and msh > max_msh + res_msh - D9_MOBILE_DRAW_HEADROOM:
                warn("d9-headroom", zid, zid, f"mobile sees {msh} meshes; the budget is {max_msh + res_msh} and "
                     f"{D9_MOBILE_DRAW_HEADROOM} must stay free")
            parts.append(f"{t} {tri:>6}/{msh:<3} (max {max_tri}/{max_msh})")
        print(f"check: visible from {zid:<26} " + "  ".join(parts) + f"  ({len(vis)} chunks)")


# ----------------------------------------------------------------------------- S4: geometry and look checks (docs/11 section D)
# Checks land as WARNINGS and become errors once every level reports none (C4: d3, d5-flat-floor, d6, d10 are errors). CHECK_SEVERITY is the single switch per
# check: set a name to "error" (or run with `--strict` / `--error <name>`) and its findings fail the build.
CHECK_SEVERITY = {
    "d2-support": "warn",        # floating islands, unsupported long bars, bar fold-backs, door leaf gaps
    "d2-pane": "warn",           # wall-hung panes off the wall plane (tilt, proud)
    "d3-flat-facade": "error",    # window panes coplanar with a big wall and no reveal
    "d4-enclosure": "warn",      # sky leaks and back-face hits in zones with no sky
    "d5-uv-scale": "warn",       # world-scale UV density off 1 UV per metre
    "d5-flat-floor": "error",     # a walkable floor over 40 m2 with a flat-colour material
    "d6-material": "error",       # a primitive without a kit material
    "d7-open-floor": "warn",     # an indoor circle over 3 m radius with no solid
    "d8-collision-parity": "warn",   # tall visible prop with no solid / solid with nothing visible
    "d9-headroom": "warn",       # glb size, Mobile draw calls within 8 of the budget
    "d10-walkable-area": "error",     # walkable area under the per-level target
    "d11-foliage": "warn",       # crown shells on Laptop/Ultra, leaf cards over 0.9 m near supports
    "d12-lamp-parity": "warn",   # lamp material with no light marker and the reverse
}
WARNINGS = []          # (check, level, zone, object, message)
LEVEL_ID = ""
D2_ATTACH_EPS = 0.02          # m: island bbox contact tolerance
D2_BAR_LEN = 2.0              # m: bars longer than this need support
D2_BAR_SPAN = 1.6             # m: longest unsupported run along a bar
D2_DOOR_EPS = 0.03
D2_PANE_DEG = 3.0
D2_PANE_PROUD = 0.05
D3_PLANE_EPS = 0.05
D3_WALL_AREA = 4.0
D4_RAYS = 500
D4_POINTS_PER_ZONE = 6
D4_LEAK_FRACTION = 0.02       # share of rays that may leak or hit a back face before the zone is flagged
D5_UV_LO, D5_UV_HI = 0.9, 1.1
D5_FLAT_FLOOR_AREA = 40.0
D7_MAX_RADIUS = 3.0
D8_MIN_HEIGHT, D8_MIN_WIDTH = 0.5, 0.3
D9_GLB_MAX_BYTES = 10 * 1024 * 1024
D9_MOBILE_DRAW_HEADROOM = 8
D10_WALKABLE_TARGETS = {"level_5a_lands_end": 4000.0}   # m2
D11_CARD_MAX_WIDTH = 0.9
D11_NEAR_HEIGHT = 2.2         # m above the nearest support counted as "near"
D12_LAMP_RADIUS = 0.5
# Interior zones that are not marked `enclosedZone` in the atmosphere files but are indoors (mirrors
# INTERIOR_ZONES in scripts/qa-still-metrics.mjs).
INTERIOR_ZONES = ("1a_parlor", "1b_turret_library", "1c_guest_bedroom", "1d_cellar_workshop", "1e_hidden_staircase",
                  "3c_penny_arcade", "3d_chandlery_office", "4b_powder_magazine", "5b1_1907_ocean_parlor",
                  "5b2_1907_camera_obscura", "7a_alcatraz_powerhouse", "7b_cellhouse_broadway")
NO_COLLIDE_RE = re.compile(r"nocollide|no_collide", re.I)
BOUNDARY_SOLID_RE = re.compile(r"bound|limit|rim|edge|clamp|blocker|invisible|fence_edge|kill", re.I)
PANE_MATS = ("window:", "glass")
TIER_RANK = {"mobile": 0, "laptop": 1, "ultra": 2}


def warn(check, zone, obj, msg):
    """Record a finding for `check`; it becomes a build error when CHECK_SEVERITY[check] == "error"."""
    text = f"{LEVEL_ID} {zone or '-'} {obj or '-'}: {msg}"
    if CHECK_SEVERITY.get(check) == "error":
        err(f"[{check}] {text}")
    else:
        WARNINGS.append((check, LEVEL_ID, zone or "-", obj or "-", msg))
        print(f"warning: [{check}] {text}")


def zone_of(m, p):
    for z in m.get("zones", []):
        for b in z["volumes"]:
            if all(b["min"][k] - 1e-3 <= p[k] <= b["max"][k] + 1e-3 for k in range(3)):
                return z["zoneId"]
    return "-"


def enclosed_zone_ids(level_id):
    """Zone ids with no sky: `zone_x: enclosedZone(` (or a spread of it) in the level's atmosphere file."""
    path = os.path.join(ROOT, "src", "levels", "atmospheres", f"{level_id}.ts")
    found, last = set(), None
    if not os.path.exists(path):
        return found
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            k = re.match(r"\s*(zone_\w+)\s*:", line)
            if k:
                last = k.group(1)
            if "enclosedZone(" in line and last:
                found.add(last)
    return found


def indoor_zone_ids(m):
    enc = enclosed_zone_ids(m["levelId"])
    return enc | {z["zoneId"] for z in m["zones"] if z["zoneId"].replace("zone_", "") in INTERIOR_ZONES}


def _tier_of(node_name):
    for t in TIERS:
        if f"_{t}_" in node_name:
            return t
    return "mobile"


def _sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _norm(v):
    n = math.sqrt(_dot(v, v))
    return (v[0] / n, v[1] / n, v[2] / n) if n > 1e-12 else (0.0, 0.0, 0.0)


def _boxes_touch(alo, ahi, blo, bhi, eps):
    return all(alo[k] - eps <= bhi[k] and blo[k] - eps <= ahi[k] for k in range(3))


class Island:
    __slots__ = ("node", "mat", "tier", "rank", "tris", "lo", "hi", "area", "verts")

    def __init__(self, node, mat, tris):
        self.node, self.mat, self.tier = node, mat, _tier_of(node)
        self.rank = TIER_RANK[self.tier]
        self.tris = tris
        pts = [p for t in tris for p in t]
        self.verts = pts
        self.lo = tuple(min(p[k] for p in pts) for k in range(3))
        self.hi = tuple(max(p[k] for p in pts) for k in range(3))
        self.area = sum(_tri_area(t) for t in tris)

    @property
    def size(self):
        return tuple(self.hi[k] - self.lo[k] for k in range(3))


def _tri_area(t):
    c = _cross(_sub(t[1], t[0]), _sub(t[2], t[0]))
    return 0.5 * math.sqrt(_dot(c, c))


def build_islands(gltf, blob):
    """Connected triangle groups (shared vertices, 1 mm) of every glb node, in level space."""
    out = []
    for node, mat, tris in glb_triangles(gltf, blob):
        parent = {}

        def find(x):
            while parent.setdefault(x, x) != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        def key(p):
            return (round(p[0] * 1000), round(p[1] * 1000), round(p[2] * 1000))

        for t in tris:
            a, b, c = key(t[0]), key(t[1]), key(t[2])
            parent[find(b)] = find(a)
            parent[find(c)] = find(a)
        groups = {}
        for t in tris:
            groups.setdefault(find(key(t[0])), []).append(t)
        for g in groups.values():
            out.append(Island(node, mat, g))
    return out


class IslandIndex:
    CELL = 2.0
    BIG = 48

    def __init__(self, islands):
        self.islands = islands
        self.grid = {}
        self.big = []
        C = self.CELL
        for i, s in enumerate(islands):
            r = [range(math.floor(s.lo[k] / C), math.floor(s.hi[k] / C) + 1) for k in range(3)]
            if len(r[0]) * len(r[1]) * len(r[2]) > self.BIG:
                self.big.append(i)
                continue
            for x in r[0]:
                for y in r[1]:
                    for z in r[2]:
                        self.grid.setdefault((x, y, z), []).append(i)

    def near(self, lo, hi, eps):
        C = self.CELL
        seen = set(self.big)
        for x in range(math.floor((lo[0] - eps) / C), math.floor((hi[0] + eps) / C) + 1):
            for y in range(math.floor((lo[1] - eps) / C), math.floor((hi[1] + eps) / C) + 1):
                for z in range(math.floor((lo[2] - eps) / C), math.floor((hi[2] + eps) / C) + 1):
                    seen.update(self.grid.get((x, y, z), ()))
        return [self.islands[i] for i in seen if _boxes_touch(lo, hi, self.islands[i].lo, self.islands[i].hi, eps)]


def _on_support(m, s):
    for sup in m["nav"]["supports"]:
        if abs(sup["y"] - s.lo[1]) <= D2_ATTACH_EPS and s.lo[0] <= sup["maxXZ"][0] + D2_ATTACH_EPS \
                and s.hi[0] >= sup["minXZ"][0] - D2_ATTACH_EPS and s.lo[2] <= sup["maxXZ"][1] + D2_ATTACH_EPS \
                and s.hi[2] >= sup["minXZ"][1] - D2_ATTACH_EPS:
            return True
    return False


def _is_pane(mat):
    return mat.startswith(PANE_MATS)


def _skip_prop(s):
    return s.mat.startswith(("pbr:foliageCard", "pbr:foliage")) or "foliage" in s.mat or _is_pane(s.mat) \
        or s.area > 400 or max(s.size) < 0.06 or s.node.startswith("DOOR_")


def check_attachment(m, islands, index=None):
    """D2: floating islands, long bars with an unsupported run, bar fold-backs, door leaves off their frame,
    and wall-hung panes that tilt or stand proud of the wall."""
    index = index or IslandIndex(islands)
    for s in islands:
        zone = zone_of(m, [(s.lo[k] + s.hi[k]) / 2 for k in range(3)])
        if _skip_prop(s):
            continue
        nb = [o for o in index.near(s.lo, s.hi, D2_ATTACH_EPS) if o is not s and o.rank <= s.rank]
        if not nb and not _on_support(m, s):
            warn("d2-support", zone, s.node, f"floating island at ({s.lo[0]:.2f}, {s.lo[1]:.2f}, {s.lo[2]:.2f}), "
                 f"{s.size[0]:.2f} x {s.size[1]:.2f} x {s.size[2]:.2f} m touches nothing")
            continue
        sz = s.size
        axis = max(range(3), key=lambda k: sz[k])
        others = [k for k in range(3) if k != axis]
        if sz[axis] > D2_BAR_LEN and all(sz[k] < 0.2 for k in others):
            runs = sorted((max(o.lo[axis], s.lo[axis]), min(o.hi[axis], s.hi[axis])) for o in nb
                          if min(o.hi[axis], s.hi[axis]) >= max(o.lo[axis], s.lo[axis]))
            if _on_support(m, s):
                runs.append((s.lo[axis], s.hi[axis]))
                runs.sort()
            edge, worst = s.lo[axis], 0.0
            for a, b in runs:
                worst = max(worst, a - edge)
                edge = max(edge, b)
            worst = max(worst, s.hi[axis] - edge)
            if worst > D2_BAR_SPAN:
                warn("d2-support", zone, s.node, f"bar {sz[axis]:.1f} m long at ({s.lo[0]:.2f}, {s.lo[1]:.2f}, {s.lo[2]:.2f}) "
                     f"has a {worst:.1f} m run with no support (limit {D2_BAR_SPAN} m)")
    # door leaf within D2_DOOR_EPS of its frame: the closed leaf must touch at least two other islands
    for d in m.get("doors", []):
        leaves = [s for s in islands if s.node == d["nodeName"]]
        for leaf in leaves:
            frame = [o for o in index.near(leaf.lo, leaf.hi, D2_DOOR_EPS) if o.node != leaf.node and o.rank <= 1]
            if len(frame) < 2:
                warn("d2-support", d["fromZoneId"], d["nodeName"], f"door leaf touches {len(frame)} frame piece(s) within {D2_DOOR_EPS} m (needs 2)")
    _check_bar_foldbacks(m, islands)
    _check_panes(m, islands, index)


def _bar_ends(s):
    sz = s.size
    axis = max(range(3), key=lambda k: sz[k])
    lo = min(s.verts, key=lambda p: p[axis])
    hi = max(s.verts, key=lambda p: p[axis])
    return lo, hi


def _check_bar_foldbacks(m, islands):
    """D2: horizontal rail polylines do not reverse (two bars meeting at a joint run the same way out of it)."""
    bars = [s for s in islands if "Iron" in s.mat or "rail" in s.node.lower() or "Steel" in s.mat]
    bars = [s for s in bars if max(s.size) > 0.5 and sorted(s.size)[1] < 0.15 and s.size[1] < 0.15 and max(s.size[0], s.size[2]) > 0.5]
    ends = []
    for s in bars:
        a, b = _bar_ends(s)
        ends.append((s, a, b))
    for i, (s, a, b) in enumerate(ends):
        for t, c, d in ends[i + 1:]:
            if s.rank != t.rank:
                continue
            for p, q in ((a, b), (b, a)):
                for r, u in ((c, d), (d, c)):
                    if math.dist(p, r) < 0.05:
                        d1, d2 = _norm(_sub(q, p)), _norm(_sub(u, r))
                        if _dot(d1, d2) > math.cos(math.radians(25)):
                            warn("d2-support", zone_of(m, p), s.node, f"rail bars fold back on themselves at ({p[0]:.2f}, {p[1]:.2f}, {p[2]:.2f})")


def _tri_normal(t):
    return _norm(_cross(_sub(t[1], t[0]), _sub(t[2], t[0])))


def _wall_planes(islands):
    """Large vertical planar faces: [(normal, d, island, lo, hi, area)], grouped per island and plane."""
    out = []
    for s in islands:
        if s.mat.startswith(("glass", "window:")) or "foliage" in s.mat:
            continue
        buckets = {}
        for t in s.tris:
            n = _tri_normal(t)
            if abs(n[1]) > 0.1 or n == (0.0, 0.0, 0.0):
                continue
            d = _dot(n, t[0])
            key = (round(n[0], 2), round(n[2], 2), round(d / 0.05))
            b = buckets.setdefault(key, [n, d, 0.0, [1e9] * 3, [-1e9] * 3])
            b[2] += _tri_area(t)
            for p in t:
                for k in range(3):
                    b[3][k] = min(b[3][k], p[k])
                    b[4][k] = max(b[4][k], p[k])
        for n, d, area, lo, hi in buckets.values():
            if area >= D3_WALL_AREA:
                out.append((n, d, s, tuple(lo), tuple(hi), area))
    return out


def _pane_islands(islands):
    """`window:*` islands and flat emissive panes (a thin vertical slab of 0.2 to 8 m2 per face)."""
    out = []
    for s in islands:
        if s.mat.startswith("window:") and s.area > 0.05:
            out.append(s)
        elif s.mat.startswith("emissive:") and min(s.size) < 0.06 and 0.2 <= s.area / 2 <= 8 and s.size[1] > 0.2:
            out.append(s)
    return out


def _pane_normal(s):
    return max((_tri_normal(t) for t in s.tris), key=lambda n: sum(1 for t in s.tris if _dot(_tri_normal(t), n) > 0.99))


def _check_panes(m, islands, index):
    walls = _wall_planes(islands)
    for s in _pane_islands(islands):
        if s.rank > 1:
            continue
        n = _pane_normal(s)
        if abs(n[1]) > 0.1:
            continue
        c = tuple((s.lo[k] + s.hi[k]) / 2 for k in range(3))
        zone = zone_of(m, c)
        best = None
        for wn, wd, w, lo, hi, area in walls:
            if not _boxes_touch(lo, hi, (s.lo[0] - .3, s.lo[1] - .3, s.lo[2] - .3), (s.hi[0] + .3, s.hi[1] + .3, s.hi[2] + .3), 0):
                continue
            cosang = _dot(n, wn)
            off = _dot(c, wn) - wd
            if abs(off) < 0.5:
                score = abs(off) + (1 - abs(cosang))
                if best is None or score < best[0]:
                    best = (score, wn, off, cosang)
        if best is None:
            continue
        _, wn, off, cosang = best
        ang = math.degrees(math.acos(max(-1, min(1, abs(cosang)))))
        if ang > D2_PANE_DEG and ang < 30:
            warn("d2-pane", zone, s.node, f"pane at ({c[0]:.2f}, {c[1]:.2f}, {c[2]:.2f}) tilts {ang:.1f} deg off the wall (limit {D2_PANE_DEG})")
        elif ang <= D2_PANE_DEG and cosang > 0 and off > D2_PANE_PROUD:
            warn("d2-pane", zone, s.node, f"pane at ({c[0]:.2f}, {c[1]:.2f}, {c[2]:.2f}) stands {off:.2f} m proud of the wall (limit {D2_PANE_PROUD})")


def check_flat_facade(m, islands):
    """D3: a window pane coplanar (0.05 m) with a wall face over 4 m2 and with no reveal geometry around it."""
    walls = _wall_planes(islands)
    perp = []
    for s in islands:
        if s.mat.startswith("glass") or "foliage" in s.mat:
            continue
        for t in s.tris:
            n = _tri_normal(t)
            if n != (0.0, 0.0, 0.0):
                perp.append((t, n))
    for s in _pane_islands(islands):
        if s.rank > 1:
            continue
        n = _pane_normal(s)
        if abs(n[1]) > 0.1:
            continue
        c = tuple((s.lo[k] + s.hi[k]) / 2 for k in range(3))
        d = _dot(c, n)
        host = None
        for wn, wd, w, lo, hi, area in walls:
            if w is s or _dot(wn, n) < 0.98 or abs(_dot(c, wn) - wd) > D3_PLANE_EPS:
                continue
            if _boxes_touch(lo, hi, s.lo, s.hi, 0.02):
                host = w
                break
        if host is None:
            continue
        reveal = False
        for t, tn in perp:
            if abs(_dot(tn, n)) > 0.3:
                continue
            for p in t:
                if abs(_dot(p, n) - d) < 0.5 and all(s.lo[k] - 0.15 <= p[k] <= s.hi[k] + 0.15 for k in range(3)) and abs(_dot(p, n) - d) > 0.02:
                    reveal = True
                    break
            if reveal:
                break
        if not reveal:
            warn("d3-flat-facade", zone_of(m, c), s.node, f"{s.mat} pane {s.size[0]:.2f} x {s.size[1]:.2f} x {s.size[2]:.2f} m at ({c[0]:.2f}, {c[1]:.2f}, {c[2]:.2f}) is flat on {host.node} (no reveal)")


# ---- D4 enclosure
class RayGrid:
    CELL = 1.5

    def __init__(self, tris):
        self.tris = tris
        self.grid = {}
        C = self.CELL
        lo = [1e9] * 3
        hi = [-1e9] * 3
        for i, t in enumerate(tris):
            for p in t:
                for k in range(3):
                    lo[k] = min(lo[k], p[k])
                    hi[k] = max(hi[k], p[k])
            tl = [min(p[k] for p in t) for k in range(3)]
            th = [max(p[k] for p in t) for k in range(3)]
            for x in range(math.floor(tl[0] / C), math.floor(th[0] / C) + 1):
                for y in range(math.floor(tl[1] / C), math.floor(th[1] / C) + 1):
                    for z in range(math.floor(tl[2] / C), math.floor(th[2] / C) + 1):
                        self.grid.setdefault((x, y, z), []).append(i)
        self.lo, self.hi = lo, hi

    def cast(self, o, d):
        """First hit along ray (o, d): (t, triangle index) or None when it leaves the level bounds."""
        C = self.CELL
        t_best, hit = 1e18, None
        cell = [math.floor(o[k] / C) for k in range(3)]
        step = [1 if d[k] > 0 else -1 for k in range(3)]
        tmax, tdelta = [1e18] * 3, [1e18] * 3
        for k in range(3):
            if abs(d[k]) > 1e-12:
                nxt = (cell[k] + (1 if d[k] > 0 else 0)) * C
                tmax[k] = (nxt - o[k]) / d[k]
                tdelta[k] = C / abs(d[k])
        seen = set()
        while True:
            for i in self.grid.get(tuple(cell), ()):
                if i in seen:
                    continue
                seen.add(i)
                t = _ray_tri(o, d, self.tris[i])
                if t is not None and t < t_best:
                    t_best, hit = t, i
            k = min(range(3), key=lambda a: tmax[a])
            if hit is not None and t_best <= tmax[k]:
                return t_best, hit
            cell[k] += step[k]
            tmax[k] += tdelta[k]
            if cell[k] < math.floor(self.lo[k] / C) - 1 or cell[k] > math.floor(self.hi[k] / C) + 1:
                return (t_best, hit) if hit is not None else None


def _ray_tri(o, d, t):
    a, b, c = t
    e1, e2 = _sub(b, a), _sub(c, a)
    pv = _cross(d, e2)
    det = _dot(e1, pv)
    if abs(det) < 1e-12:
        return None
    inv = 1.0 / det
    tv = _sub(o, a)
    u = _dot(tv, pv) * inv
    if u < 0 or u > 1:
        return None
    qv = _cross(tv, e1)
    v = _dot(d, qv) * inv
    if v < 0 or u + v > 1:
        return None
    s = _dot(e2, qv) * inv
    return s if s > 1e-4 else None


def _fib_dirs(n):
    out = []
    ga = math.pi * (3 - math.sqrt(5))
    for i in range(n):
        y = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(max(0.0, 1 - y * y))
        out.append((math.cos(ga * i) * r, y, math.sin(ga * i) * r))
    return out


def check_enclosure(m, gltf, blob, zones=None, rays=D4_RAYS, points=D4_POINTS_PER_ZONE):
    """D4: from sample points on the supports of every zone with no sky, cast `rays` rays over the sphere. A ray
    that leaves the level bounds is a sky leak; a ray whose first hit is a back face is a missing or reversed face."""
    zones = enclosed_zone_ids(m["levelId"]) if zones is None else set(zones)
    zones = [z for z in m["zones"] if z["zoneId"] in zones]
    if not zones:
        return
    tris, backs = [], []
    for node, mat, ts in glb_triangles(gltf, blob):
        if mat.startswith("glass") or "foliage" in mat:
            continue
        for t in ts:
            tris.append(t)
    grid = RayGrid(tris)
    dirs = _fib_dirs(rays)
    for z in zones:
        vols = z["volumes"]
        sups = [s for s in m["nav"]["supports"]
                if any(b["min"][0] - 1e-3 <= (s["minXZ"][0] + s["maxXZ"][0]) / 2 <= b["max"][0] + 1e-3
                       and b["min"][2] - 1e-3 <= (s["minXZ"][1] + s["maxXZ"][1]) / 2 <= b["max"][2] + 1e-3
                       and b["min"][1] - 1e-3 <= s["y"] + 0.01 <= b["max"][1] + 1e-3 for b in vols)]
        sups.sort(key=lambda s: -(s["maxXZ"][0] - s["minXZ"][0]) * (s["maxXZ"][1] - s["minXZ"][1]))
        sups = sups[:points]
        leaks = back = total = 0
        first_leak = None
        for s in sups:
            o = ((s["minXZ"][0] + s["maxXZ"][0]) / 2, s["y"] + 1.6, (s["minXZ"][1] + s["maxXZ"][1]) / 2)
            for d in dirs:
                total += 1
                r = grid.cast(o, d)
                if r is None:
                    leaks += 1
                    first_leak = first_leak or (o, d)
                else:
                    tri = tris[r[1]]
                    if _dot(_tri_normal(tri), d) > 0.05:
                        back += 1
        if total and (leaks + back) / total > D4_LEAK_FRACTION:
            where = f", first leak from ({first_leak[0][0]:.1f}, {first_leak[0][1]:.1f}, {first_leak[0][2]:.1f}) towards ({first_leak[1][0]:.2f}, {first_leak[1][1]:.2f}, {first_leak[1][2]:.2f})" if first_leak else ""
            warn("d4-enclosure", z["zoneId"], z["zoneId"], f"{leaks} of {total} rays leave the level (sky leak), {back} hit a back face{where}")


# ---- D5 surface scale, D6 materials
def glb_uv_triangles(gltf, blob):
    """Yield (node, material, [(a, b, c)], [(uva, uvb, uvc)]) per primitive: positions in level space, raw UVs."""
    from array import array
    acc, views, mats = gltf.get("accessors", []), gltf.get("bufferViews", []), gltf.get("materials", [])

    def read(ai, code, comps):
        a = acc[ai]
        v = views[a["bufferView"]]
        start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        size = array(code).itemsize
        stride = v.get("byteStride", size * comps)
        return _read_strided(blob, start, stride, a["count"], comps, code)

    for node in gltf.get("nodes", []):
        if "mesh" not in node:
            continue
        q, tr, sc = node.get("rotation", [0, 0, 0, 1]), node.get("translation", [0, 0, 0]), node.get("scale", [1, 1, 1])
        for prim in gltf["meshes"][node["mesh"]]["primitives"]:
            if "TEXCOORD_0" not in prim["attributes"]:
                continue
            mname = mats[prim["material"]].get("name", "") if "material" in prim else ""
            pos = read_positions(read, acc, prim["attributes"]["POSITION"])
            uv = read(prim["attributes"]["TEXCOORD_0"], "f", 2)
            pts = []
            for i in range(0, len(pos), 3):
                p = _qrot(q, (pos[i] * sc[0], pos[i + 1] * sc[1], pos[i + 2] * sc[2]))
                pts.append((p[0] + tr[0], p[1] + tr[1], p[2] + tr[2]))
            uvs = [(uv[i], uv[i + 1]) for i in range(0, len(uv), 2)]
            if "indices" in prim:
                ia = acc[prim["indices"]]
                idx = read(prim["indices"], {5121: "B", 5123: "H", 5125: "I"}[ia["componentType"]], 1)
            else:
                idx = range(len(pts))
            tris = [(pts[idx[i]], pts[idx[i + 1]], pts[idx[i + 2]]) for i in range(0, len(idx) - 2, 3)]
            uvt = [(uvs[idx[i]], uvs[idx[i + 1]], uvs[idx[i + 2]]) for i in range(0, len(idx) - 2, 3)]
            yield node.get("name", ""), mname, tris, uvt


WORLD_SCALE_KINDS = ("concrete", "redBrick", "sootBrick", "stucco", "rock", "asphalt", "paving", "pierPlanks", "woodFloor", "sand", "grass", "rustedSteel", "paintedTimber")


def check_surface_scale(m, gltf, blob, level_nodes_seen=None):
    """D5: for world-scale kinds the UV area per m2 must be 0.9 to 1.1 on every triangle (report the share of
    surface area outside it per node); a walkable floor over 40 m2 may not use a flat-colour material."""
    for node, mat, tris, uvs in glb_uv_triangles(gltf, blob):
        kind = mat.split(":")[1] if mat.startswith("pbr:") and ":" in mat else ""
        if kind not in WORLD_SCALE_KINDS:
            continue
        bad = tot = 0.0
        for t, u in zip(tris, uvs):
            a = _tri_area(t)
            ua = abs((u[1][0] - u[0][0]) * (u[2][1] - u[0][1]) - (u[2][0] - u[0][0]) * (u[1][1] - u[0][1])) / 2
            if a < 1e-6:
                continue
            tot += a
            if not (D5_UV_LO <= ua / a <= D5_UV_HI):
                bad += a
        if tot > 1.0 and bad / tot > 0.05:
            warn("d5-uv-scale", "-", node, f"{bad / tot:.0%} of {tot:.0f} m2 of {mat} has UV density outside {D5_UV_LO} to {D5_UV_HI} per m2")
    # flat-colour walkable floors: up-facing triangles at a support height whose material is not a textured pbr kind
    sups = m["nav"]["supports"]
    area = {}
    for node, mat, ts in glb_triangles(gltf, blob):
        flat = mat.startswith(("emissive:", "lamp:")) or mat == "" or (mat.startswith("pbr:") and mat.count(":") == 1 and False)
        if not flat:
            continue
        for t in ts:
            n = _tri_normal(t)
            if n[1] > 0.95 and any(abs(s["y"] - t[0][1]) < 0.03 and s["minXZ"][0] - .05 <= t[0][0] <= s["maxXZ"][0] + .05 and s["minXZ"][1] - .05 <= t[0][2] <= s["maxXZ"][1] + .05 for s in sups):
                area[(node, mat)] = area.get((node, mat), 0) + _tri_area(t)
    for (node, mat), a in area.items():
        if a > D5_FLAT_FLOOR_AREA:
            warn("d5-flat-floor", "-", node, f"{a:.0f} m2 of walkable floor uses flat-colour material {mat}")


def check_materials(m, gltf, blob):
    """D6: every primitive has a material and the material resolves to a kit name (pbr kind, glass, emissive, lamp, window)."""
    mats = gltf.get("materials", [])
    node_names = {}
    for node in gltf.get("nodes", []):
        if "mesh" in node:
            for prim in gltf["meshes"][node["mesh"]]["primitives"]:
                if "material" not in prim:
                    warn("d6-material", "-", node.get("name", ""), "primitive has no material (renders default white)")
                elif not re.fullmatch(r"pbr:[A-Za-z]+(:[0-9a-f]{6})?|glass|emissive:[0-9a-f]{6}|lamp:[0-9a-f]{6}|window:(shop|room|frost):[0-9a-f]{6}", mats[prim["material"]].get("name", "")):
                    warn("d6-material", "-", node.get("name", ""), f"material {mats[prim['material']].get('name', '')!r} is not a kit material")
    kinds = _kit_pbr_kinds()
    if kinds:
        for mat in mats:
            nm = mat.get("name", "")
            if nm.startswith("pbr:") and nm.split(":")[1] not in kinds:
                warn("d6-material", "-", nm, "pbr kind is not in the runtime material library (src/levels/materials.ts)")


def _kit_pbr_kinds():
    path = os.path.join(ROOT, "src", "levels", "materials.ts")
    try:
        with open(path, encoding="utf-8") as fh:
            text = fh.read()
    except OSError:
        return set()
    mt = re.search(r"PBR_KINDS\s*(?::[^=]+)?=\s*new Set\(\[(.*?)\]", text, re.S) or re.search(r"PBR_KINDS\s*(?::[^=]+)?=\s*\[(.*?)\]", text, re.S)
    return set(re.findall(r"\"(\w+)\"", mt.group(1))) if mt else set()


# ---- D7 open floor
def check_open_floor(m, grid=0.25):
    """D7: the largest circle on an indoor zone's supports that contains no solid must be <= 3 m radius."""
    solids = m["nav"]["solids"]
    for z in m["zones"]:
        if z["zoneId"] not in indoor_zone_ids(m):
            continue
        vols = z["volumes"]
        sups = [s for s in m["nav"]["supports"]
                if any(b["min"][0] - 1e-3 <= (s["minXZ"][0] + s["maxXZ"][0]) / 2 <= b["max"][0] + 1e-3
                       and b["min"][2] - 1e-3 <= (s["minXZ"][1] + s["maxXZ"][1]) / 2 <= b["max"][2] + 1e-3
                       and b["min"][1] - 1e-3 <= s["y"] + 0.01 <= b["max"][1] + 1e-3 for b in vols)]
        if not sups:
            continue
        x0 = min(s["minXZ"][0] for s in sups) - grid
        z0 = min(s["minXZ"][1] for s in sups) - grid
        nx = int((max(s["maxXZ"][0] for s in sups) - x0) / grid) + 2
        nz = int((max(s["maxXZ"][1] for s in sups) - z0) / grid) + 2
        if nx * nz > 400_000:
            continue
        free = [[False] * nz for _ in range(nx)]
        for s in sups:
            for i in range(int((s["minXZ"][0] - x0) / grid), int((s["maxXZ"][0] - x0) / grid) + 1):
                for j in range(int((s["minXZ"][1] - z0) / grid), int((s["maxXZ"][1] - z0) / grid) + 1):
                    if 0 <= i < nx and 0 <= j < nz:
                        px, pz = x0 + (i + .5) * grid, z0 + (j + .5) * grid
                        if s["minXZ"][0] <= px <= s["maxXZ"][0] and s["minXZ"][1] <= pz <= s["maxXZ"][1]:
                            blocked = any(c["min"][0] <= px <= c["max"][0] and c["min"][2] <= pz <= c["max"][2]
                                          and c["max"][1] > s["y"] + 0.05 and c["min"][1] < s["y"] + 1.8 for c in solids)
                            if not blocked:
                                free[i][j] = True
        INF = 1e9
        dist = [[0 if not free[i][j] else INF for j in range(nz)] for i in range(nx)]
        s2 = math.sqrt(2)
        for i in range(nx):
            for j in range(nz):
                if dist[i][j]:
                    for di, dj, w in ((-1, 0, 1), (0, -1, 1), (-1, -1, s2), (-1, 1, s2)):
                        a, b = i + di, j + dj
                        if 0 <= a < nx and 0 <= b < nz:
                            dist[i][j] = min(dist[i][j], dist[a][b] + w)
        best, at = 0.0, None
        for i in range(nx - 1, -1, -1):
            for j in range(nz - 1, -1, -1):
                if dist[i][j]:
                    for di, dj, w in ((1, 0, 1), (0, 1, 1), (1, 1, s2), (1, -1, s2)):
                        a, b = i + di, j + dj
                        if 0 <= a < nx and 0 <= b < nz:
                            dist[i][j] = min(dist[i][j], dist[a][b] + w)
                    r = (dist[i][j] - 0.5) * grid
                    if r > best:
                        best, at = r, (x0 + (i + .5) * grid, z0 + (j + .5) * grid)
        if best > D7_MAX_RADIUS:
            warn("d7-open-floor", z["zoneId"], z["zoneId"], f"open floor circle of radius {best:.1f} m at ({at[0]:.1f}, {at[1]:.1f}) (limit {D7_MAX_RADIUS} m)")


# ---- D8 collision parity
def check_collision_parity(m, islands, gltf=None):
    """D8: a visible prop taller than 0.5 m and wider than 0.3 m standing on a support must overlap a solid
    (unless its glb node is tagged no-collide); a solid must contain visible triangles unless it is a boundary.
    The `behindBars` anchor rule cannot run: no anchor carries that tag in the markers or the glb."""
    solids = m["nav"]["solids"]
    door_solids = {d["solidId"] for d in m.get("doors", [])}
    tagged = set()
    if gltf:
        for n in gltf.get("nodes", []):
            if NO_COLLIDE_RE.search(n.get("name", "")) or (n.get("extras") or {}).get("sotgg_no_collide"):
                tagged.add(n.get("name", ""))
    for s in islands:
        if s.node in tagged or s.rank > 1 or _skip_prop(s) or s.node.startswith("DOOR_"):
            continue
        sz = s.size
        if sz[1] <= D8_MIN_HEIGHT or max(sz[0], sz[2]) <= D8_MIN_WIDTH or sz[1] > 30 or s.area > 150:
            continue
        if not _on_support(m, s):
            continue
        if not any(_boxes_touch(s.lo, s.hi, c["min"], c["max"], 0.05) for c in solids) and not _under_support_wall(m, s):
            warn("d8-collision-parity", zone_of(m, [(s.lo[k] + s.hi[k]) / 2 for k in range(3)]), s.node,
                 f"{sz[0]:.2f} x {sz[1]:.2f} x {sz[2]:.2f} m prop at ({s.lo[0]:.2f}, {s.lo[1]:.2f}, {s.lo[2]:.2f}) has no solid")
    lo_hi = [(s.lo, s.hi) for s in islands if s.rank <= 1]
    for c in solids:
        if c["id"] in door_solids or BOUNDARY_SOLID_RE.search(c["id"]):
            continue
        if not any(_boxes_touch(c["min"], c["max"], lo, hi, 0.1) for lo, hi in lo_hi):
            warn("d8-collision-parity", zone_of(m, [(c["min"][k] + c["max"][k]) / 2 for k in range(3)]), c["id"], "solid with no visible triangles near it")


def _under_support_wall(m, s):
    return False


# ---- D9 headroom, D10 walkable area
def check_headroom(m, gltf_path):
    size = os.path.getsize(gltf_path)
    if size > D9_GLB_MAX_BYTES:
        warn("d9-headroom", "-", os.path.basename(gltf_path), f"glb is {size / 1048576:.1f} MB (limit {D9_GLB_MAX_BYTES // 1048576} MB)")


def check_walkable_area(m, targets=None):
    targets = D10_WALKABLE_TARGETS if targets is None else targets
    if m["levelId"] not in targets:
        return
    sups = m["nav"]["supports"]
    cell = 0.5
    seen = set()
    for s in sups:
        for i in range(int(s["minXZ"][0] / cell), int(s["maxXZ"][0] / cell) + 1):
            for j in range(int(s["minXZ"][1] / cell), int(s["maxXZ"][1] / cell) + 1):
                px, pz = (i + .5) * cell, (j + .5) * cell
                if s["minXZ"][0] <= px <= s["maxXZ"][0] and s["minXZ"][1] <= pz <= s["maxXZ"][1]:
                    seen.add((i, j, round(s["y"] * 10)))
    area = len(seen) * cell * cell
    if area < targets[m["levelId"]]:
        warn("d10-walkable-area", "-", m["levelId"], f"walkable area {area:.0f} m2 under the target {targets[m['levelId']]:.0f} m2")
    return area


# ---- D11 foliage, D12 lamps
def check_foliage(m, islands):
    """D11: no crown shell (solid pbr:foliage) on Laptop or Ultra; leaf cards over 0.9 m wide near supports.
    Per-tree triangle counts are not checked: glb nodes are merged per material, so a tree is not identifiable."""
    shells = {}
    for s in islands:
        if s.mat.startswith("pbr:foliage:") and s.tier in ("laptop", "ultra") and len(s.tris) >= 12 and max(s.size) > 1.0 \
                and s.lo[1] - _ground_y(m, s) > 1.5:
            shells[s.node] = shells.get(s.node, 0) + 1
        if s.mat.startswith("pbr:foliageCard") and len(s.tris) <= 4:
            w = max(s.size[0], s.size[2]) if s.size[1] > 0.05 else max(s.size)
            base = min((sup["y"] for sup in m["nav"]["supports"]), default=0.0)
            if w > D11_CARD_MAX_WIDTH + 1e-6 and any(abs(s.lo[1] - sup["y"]) < D11_NEAR_HEIGHT for sup in m["nav"]["supports"]
                                                    if sup["minXZ"][0] - 3 <= s.lo[0] <= sup["maxXZ"][0] + 3 and sup["minXZ"][1] - 3 <= s.lo[2] <= sup["maxXZ"][1] + 3):
                warn("d11-foliage", zone_of(m, s.lo), s.node, f"leaf card {w:.2f} m wide at ({s.lo[0]:.1f}, {s.lo[1]:.1f}, {s.lo[2]:.1f}) near a support (limit {D11_CARD_MAX_WIDTH} m)")
    for node, n in shells.items():
        warn("d11-foliage", "-", node, f"{n} crown-shell piece(s) on a {_tier_of(node)} node (no crown shells above Mobile)")


def _ground_y(m, s):
    ys = [sup["y"] for sup in m["nav"]["supports"]
          if sup["minXZ"][0] - 3 <= s.lo[0] <= sup["maxXZ"][0] + 3 and sup["minXZ"][1] - 3 <= s.lo[2] <= sup["maxXZ"][1] + 3 and sup["y"] <= s.lo[1] + 0.5]
    return max(ys) if ys else 0.0


def check_lamp_parity(m, islands):
    """D12: every lamp: mesh has a light marker within 0.5 m, and every point light has a lamp: or emissive mesh
    within 0.5 m. (The bake flag is not exported, so every marker light counts as a bake source.)"""
    lamps = [s for s in islands if s.mat.startswith("lamp:") and s.rank <= 1]
    emitters = [s for s in islands if s.mat.startswith(("lamp:", "emissive:")) and s.rank <= 2]
    lights = m["lights"]
    for s in lamps:
        c = tuple((s.lo[k] + s.hi[k]) / 2 for k in range(3))
        if not any(math.dist(c, l["position"]) <= D12_LAMP_RADIUS + max(s.size) / 2 for l in lights):
            warn("d12-lamp-parity", zone_of(m, c), s.node, f"lamp mesh at ({c[0]:.2f}, {c[1]:.2f}, {c[2]:.2f}) has no light marker within {D12_LAMP_RADIUS} m")
    for l in lights:
        if l["kind"] != "point":
            continue
        p = l["position"]
        if not any(_boxes_touch(s.lo, s.hi, (p[0], p[1], p[2]), (p[0], p[1], p[2]), D12_LAMP_RADIUS) for s in emitters):
            warn("d12-lamp-parity", (l["zoneIds"] or ["-"])[0], l["id"], f"light at ({p[0]:.2f}, {p[1]:.2f}, {p[2]:.2f}) has no lamp or emissive mesh within {D12_LAMP_RADIUS} m")


def main():
    global LEVEL_ID
    argv = sys.argv[1:]
    opts = {}
    args = []
    skip = False
    for i, a in enumerate(argv):
        if skip:
            skip = False
        elif a in ("--error", "--warnings-json"):
            opts.setdefault(a, []).append(argv[i + 1])
            skip = True
        elif not a.startswith("--"):
            args.append(a)
    if len(args) != 1:
        print("usage: check_level.py <levelId> [--verbose] [--strict] [--error <check>] [--warnings-json <file>]", file=sys.stderr)
        return 2
    if "--strict" in argv:
        for k in CHECK_SEVERITY:
            CHECK_SEVERITY[k] = "error"
    for k in opts.get("--error", []):
        if k not in CHECK_SEVERITY:
            print(f"unknown check {k}; valid: {sorted(CHECK_SEVERITY)}", file=sys.stderr)
            return 2
        CHECK_SEVERITY[k] = "error"
    level_id = args[0]
    LEVEL_ID = level_id
    mpath = os.path.join(ROOT, "src", "levels", "data", f"{level_id}.markers.json")
    gpath = os.path.join(ROOT, "public", "assets", "levels", f"{level_id}.glb")
    with open(mpath, encoding="utf-8") as fh:
        m = json.load(fh)
    check_schema(m, level_id)
    if not ERRORS:
        gltf, blob = read_glb(gpath, with_bin=True)
        names = check_glb(m, gltf)
        check_coplanar(gltf, blob, verbose="--verbose" in sys.argv)
        check_nav(m)
        check_zones(m)
        check_thresholds(m)
        check_visible_budgets(m)
        run_s4_checks(m, gltf, blob, gpath)
        print(f"check: glb {os.path.getsize(gpath) / 1024:.1f} KiB, {len(names)} nodes, "
              f"{len(gltf.get('meshes', []))} meshes, {len(gltf.get('materials', []))} materials")
        for t in TIERS:
            print(f"check: {t:<7} {m['stats'][t]['triangles']:>7} tris {m['stats'][t]['meshes']:>4} meshes")
    counts = {}
    for w in WARNINGS:
        counts[w[0]] = counts.get(w[0], 0) + 1
    print("check: S4 warnings " + (", ".join(f"{k} {v}" for k, v in sorted(counts.items())) or "none") + f" (total {len(WARNINGS)})")
    for path in opts.get("--warnings-json", []):
        with open(path, "w", encoding="utf-8") as fh:
            json.dump({"levelId": level_id, "counts": counts, "warnings": [dict(zip(("check", "level", "zone", "object", "message"), w)) for w in WARNINGS]}, fh, indent=1)
    if ERRORS:
        for e in ERRORS:
            print("check FAIL:", e, file=sys.stderr)
        return 1
    print(f"check: {level_id} OK")
    return 0


def run_s4_checks(m, gltf, blob, gpath):
    islands = build_islands(gltf, blob)
    index = IslandIndex(islands)
    check_materials(m, gltf, blob)
    check_attachment(m, islands, index)
    check_flat_facade(m, islands)
    check_enclosure(m, gltf, blob)
    check_surface_scale(m, gltf, blob)
    check_open_floor(m)
    check_collision_parity(m, islands, gltf)
    check_headroom(m, gpath)
    check_walkable_area(m)
    check_foliage(m, islands)
    check_lamp_parity(m, islands)


if __name__ == "__main__":
    sys.exit(main())
