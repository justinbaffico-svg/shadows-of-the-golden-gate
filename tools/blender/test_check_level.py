"""Unit tests for the S4 checks in check_level.py: python3 -m unittest tools/blender/test_check_level.py
Each check has one synthetic case it catches and one it passes."""
import os
import struct
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_level as c  # noqa: E402


def box(lo, hi):
    x0, y0, z0 = lo
    x1, y1, z1 = hi
    p = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (3, 7, 6, 2), (0, 4, 7, 3), (1, 2, 6, 5)]  # outward, CCW seen from outside
    tris = []
    for a, b, cc, d in f:
        tris += [(p[a], p[b], p[cc]), (p[a], p[cc], p[d])]
    return tris


def quad(a, b, cc, d):
    return [(a, b, cc), (a, cc, d)]


def make_glb(nodes):
    """nodes: [(name, material, [tri,...])] -> (gltf dict, blob)."""
    blob = b""
    views, accs, meshes, mats, gnodes = [], [], [], [], []
    for name, mat, tris in nodes:
        pos = [p for t in tris for p in t]
        data = b"".join(struct.pack("<3f", *p) for p in pos)
        idx = b"".join(struct.pack("<I", i) for i in range(len(pos)))
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data)})
        blob += data
        accs.append({"bufferView": len(views) - 1, "componentType": 5126, "count": len(pos), "type": "VEC3"})
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(idx)})
        blob += idx
        accs.append({"bufferView": len(views) - 1, "componentType": 5125, "count": len(pos), "type": "SCALAR"})
        if mat not in [m["name"] for m in mats]:
            mats.append({"name": mat})
        meshes.append({"primitives": [{"attributes": {"POSITION": len(accs) - 2}, "indices": len(accs) - 1, "material": [m["name"] for m in mats].index(mat)}]})
        gnodes.append({"name": name, "mesh": len(meshes) - 1})
    return {"nodes": gnodes, "meshes": meshes, "materials": mats, "accessors": accs, "bufferViews": views}, blob


def markers(supports=(), solids=(), lights=(), doors=(), zones=None, level="level_t"):
    return {"levelId": level, "doors": list(doors), "lights": list(lights),
            "nav": {"supports": list(supports), "solids": list(solids), "stepLinks": []},
            "zones": zones if zones is not None else [{"zoneId": "zone_t", "volumes": [{"min": [-50, -5, -50], "max": [50, 20, 50]}]}]}


FLOOR = {"id": "f", "y": 0.0, "minXZ": [-20, -20], "maxXZ": [20, 20]}


class Base(unittest.TestCase):
    def setUp(self):
        c.WARNINGS.clear()
        c.ERRORS.clear()
        c.LEVEL_ID = "level_t"
        for k in c.CHECK_SEVERITY:
            c.CHECK_SEVERITY[k] = "warn"
        self._out = sys.stdout
        sys.stdout = open(os.devnull, "w")

    def tearDown(self):
        sys.stdout.close()
        sys.stdout = self._out

    def checks(self):
        return [w[0] for w in c.WARNINGS]

    def islands(self, nodes):
        g, b = make_glb(nodes)
        return g, b, c.build_islands(g, b)


class SeverityTest(Base):
    def test_switch_makes_error(self):
        c.warn("d2-support", "z", "o", "m")
        self.assertEqual(len(c.WARNINGS), 1)
        c.CHECK_SEVERITY["d2-support"] = "error"
        c.warn("d2-support", "z", "o", "m")
        self.assertEqual(len(c.ERRORS), 1)


class D2Test(Base):
    def test_floating_caught_and_resting_passes(self):
        g, b, isl = self.islands([("STATIC_a_mobile_pbr_brass", "pbr:brass", box((0, 1.0, 0), (0.5, 1.5, 0.5)))])
        c.check_attachment(markers([FLOOR]), isl)
        self.assertIn("d2-support", self.checks())
        c.WARNINGS.clear()
        g, b, isl = self.islands([("STATIC_a_mobile_pbr_brass", "pbr:brass", box((0, 0.0, 0), (0.5, 0.5, 0.5)))])
        c.check_attachment(markers([FLOOR]), isl)
        self.assertEqual(self.checks(), [])

    def test_long_bar_needs_support(self):
        bar = box((0, 1.0, 0), (6, 1.05, 0.05))
        posts = [box((x, 0, 0), (x + 0.05, 0.99, 0.05)) for x in (0, 1.5, 3.0, 4.5, 5.95)]
        g, b, isl = self.islands([("STATIC_a_mobile_pbr_wroughtIron", "pbr:wroughtIron", bar + posts[0])])
        c.check_attachment(markers([FLOOR]), isl)
        self.assertIn("d2-support", self.checks())
        c.WARNINGS.clear()
        g, b, isl = self.islands([("STATIC_a_mobile_pbr_wroughtIron", "pbr:wroughtIron", bar + sum(posts, []))])
        c.check_attachment(markers([FLOOR]), isl)
        self.assertEqual(self.checks(), [])

    def test_tilted_pane_caught_and_flush_pane_passes(self):
        wall = box((0, 0, 0), (0.2, 4, 10)) + []
        # wall face at x = 0.2 faces +x; flush pane on it
        flush = quad((0.2, 1, 1), (0.2, 2, 1), (0.2, 2, 2), (0.2, 1, 2))
        tilted = quad((0.2, 1, 5), (0.2, 2, 5), (0.5, 2, 6), (0.5, 1, 6))
        g, b, isl = self.islands([("STATIC_w_mobile_pbr_paintedTimber", "pbr:paintedTimber", wall), ("STATIC_p_mobile_window_room", "window:room:ffcc88", flush)])
        c._check_panes(markers([FLOOR]), isl, c.IslandIndex(isl))
        self.assertEqual([w for w in self.checks() if w == "d2-pane"], [])
        g, b, isl = self.islands([("STATIC_w_mobile_pbr_paintedTimber", "pbr:paintedTimber", wall), ("STATIC_p_mobile_window_room", "window:room:ffcc88", tilted)])
        c._check_panes(markers([FLOOR]), isl, c.IslandIndex(isl))
        self.assertIn("d2-pane", self.checks())


class D3Test(Base):
    def test_flat_window_caught_and_revealed_passes(self):
        wall = box((0, 0, 0), (0.2, 4, 10))
        pane = quad((0.2, 1, 1), (0.2, 2, 1), (0.2, 2, 2), (0.2, 1, 2))
        g, b, isl = self.islands([("STATIC_w_mobile_pbr_stucco", "pbr:stucco", wall), ("STATIC_p_mobile_window_room", "window:room:ffcc88", pane)])
        c.check_flat_facade(markers([FLOOR]), isl)
        self.assertIn("d3-flat-facade", self.checks())
        c.WARNINGS.clear()
        reveal = quad((0.2, 1, 1), (0.1, 1, 1), (0.1, 1, 2), (0.2, 1, 2)) + quad((0.2, 2, 1), (0.2, 2, 2), (0.1, 2, 2), (0.1, 2, 1))
        g, b, isl = self.islands([("STATIC_w_mobile_pbr_stucco", "pbr:stucco", wall), ("STATIC_p_mobile_window_room", "window:room:ffcc88", pane),
                                  ("STATIC_r_mobile_pbr_stucco", "pbr:stucco", reveal)])
        c.check_flat_facade(markers([FLOOR]), isl)
        self.assertEqual(self.checks(), [])


class D4Test(Base):
    def room(self, with_ceiling):
        faces = box((-5, -0.2, -5), (5, 0, 5)) + box((-5.2, 0, -5), (-5, 4, 5)) + box((5, 0, -5), (5.2, 4, 5)) \
            + box((-5, 0, -5.2), (5, 4, -5)) + box((-5, 0, 5), (5, 4, 5.2))
        if with_ceiling:
            faces += box((-5, 4, -5), (5, 4.2, 5))
        return make_glb([("STATIC_r_mobile_pbr_concrete", "pbr:concrete", faces)])

    def test_open_roof_leaks_and_closed_room_passes(self):
        m = markers([{"id": "f", "y": 0.0, "minXZ": [-4, -4], "maxXZ": [4, 4]}])
        g, b = self.room(False)
        c.check_enclosure(m, g, b, zones=["zone_t"], rays=120)
        self.assertEqual(self.checks(), ["d4-enclosure"])
        c.WARNINGS.clear()
        g, b = self.room(True)
        c.check_enclosure(m, g, b, zones=["zone_t"], rays=120)
        self.assertEqual(self.checks(), [])


class D5D6Test(Base):
    def test_material_missing_caught(self):
        g, b = make_glb([("n", "pbr:brass", box((0, 0, 0), (1, 1, 1)))])
        c.check_materials(markers(), g, b)
        self.assertEqual(self.checks(), [])
        g["meshes"][0]["primitives"][0].pop("material")
        c.check_materials(markers(), g, b)
        self.assertIn("d6-material", self.checks())

    def test_uv_scale(self):
        from array import array
        for scale, expect in ((1.0, False), (0.25, True)):
            tris = quad((0, 0, 0), (4, 0, 0), (4, 0, 4), (0, 0, 4))
            g, b = make_glb([("STATIC_g_mobile_pbr_concrete", "pbr:concrete", tris)])
            uvs = [(x * scale, z * scale) for t in tris for (x, _, z) in t]
            data = b"".join(struct.pack("<2f", *u) for u in uvs)
            g["bufferViews"].append({"buffer": 0, "byteOffset": len(b), "byteLength": len(data)})
            b += data
            g["accessors"].append({"bufferView": len(g["bufferViews"]) - 1, "componentType": 5126, "count": len(uvs), "type": "VEC2"})
            g["meshes"][0]["primitives"][0]["attributes"]["TEXCOORD_0"] = len(g["accessors"]) - 1
            c.WARNINGS.clear()
            c.check_surface_scale(markers([FLOOR]), g, b)
            self.assertEqual("d5-uv-scale" in self.checks(), expect)


class D7Test(Base):
    def test_open_floor(self):
        z = [{"zoneId": "zone_1a_parlor", "volumes": [{"min": [0, -1, 0], "max": [20, 5, 20]}]}]
        sup = [{"id": "f", "y": 0.0, "minXZ": [0, 0], "maxXZ": [20, 20]}]
        c.check_open_floor(markers(sup, zones=z, level="level_x"))
        self.assertIn("d7-open-floor", self.checks())
        c.WARNINGS.clear()
        solids = [{"id": f"s{i}{j}", "min": [i * 4 + 1.5, 0, j * 4 + 1.5], "max": [i * 4 + 2.5, 1, j * 4 + 2.5]} for i in range(5) for j in range(5)]
        c.check_open_floor(markers(sup, solids, zones=z, level="level_x"))
        self.assertEqual(self.checks(), [])


class D8Test(Base):
    def test_collision_parity(self):
        prop = box((1, 0, 1), (1.6, 1.2, 1.6))
        g, b, isl = self.islands([("STATIC_a_mobile_pbr_varnishedWood", "pbr:varnishedWood", prop)])
        c.check_collision_parity(markers([FLOOR]), isl, g)
        self.assertIn("d8-collision-parity", self.checks())
        c.WARNINGS.clear()
        c.check_collision_parity(markers([FLOOR], [{"id": "s", "min": [1, 0, 1], "max": [1.6, 1.2, 1.6]}]), isl, g)
        self.assertEqual(self.checks(), [])
        c.check_collision_parity(markers([FLOOR], [{"id": "ghost", "min": [9, 0, 9], "max": [10, 1, 10]}]), isl, g)
        self.assertIn("d8-collision-parity", self.checks())


class D9D10Test(Base):
    def test_glb_size_and_walkable_area(self):
        import tempfile
        with tempfile.NamedTemporaryFile(suffix=".glb") as fh:
            fh.write(b"0" * 100)
            fh.flush()
            c.check_headroom(markers(), fh.name)
            self.assertEqual(self.checks(), [])
            old = c.D9_GLB_MAX_BYTES
            c.D9_GLB_MAX_BYTES = 50
            c.check_headroom(markers(), fh.name)
            c.D9_GLB_MAX_BYTES = old
            self.assertIn("d9-headroom", self.checks())
        c.WARNINGS.clear()
        m = markers([{"id": "f", "y": 0.0, "minXZ": [0, 0], "maxXZ": [10, 10]}], level="L")
        self.assertAlmostEqual(c.check_walkable_area(m, {"L": 50.0}), 100.0, delta=1)
        self.assertEqual(self.checks(), [])
        c.check_walkable_area(m, {"L": 500.0})
        self.assertIn("d10-walkable-area", self.checks())


class D11D12Test(Base):
    def test_foliage(self):
        small = quad((0, 3, 0), (0.5, 3, 0), (0.5, 4, 0), (0, 4, 0))
        big = quad((5, 1, 0), (7, 1, 0), (7, 2, 0), (5, 2, 0))
        g, b, isl = self.islands([("STATIC_t_laptop_pbr_foliageCard_3c5131", "pbr:foliageCard:3c5131", small)])
        c.check_foliage(markers([FLOOR]), isl)
        self.assertEqual(self.checks(), [])
        g, b, isl = self.islands([("STATIC_t_laptop_pbr_foliageCard_3c5131", "pbr:foliageCard:3c5131", big)])
        c.check_foliage(markers([FLOOR]), isl)
        self.assertIn("d11-foliage", self.checks())

    def test_lamp_parity(self):
        lamp = box((0, 3, 0), (0.2, 3.3, 0.2))
        light = {"id": "l", "kind": "point", "position": [0.1, 3.1, 0.1], "zoneIds": ["zone_t"]}
        g, b, isl = self.islands([("STATIC_l_mobile_lamp_ffd6a0", "lamp:ffd6a0", lamp)])
        c.check_lamp_parity(markers(lights=[light]), isl)
        self.assertEqual(self.checks(), [])
        c.check_lamp_parity(markers(lights=[]), isl)
        self.assertIn("d12-lamp-parity", self.checks())
        c.WARNINGS.clear()
        c.check_lamp_parity(markers(lights=[dict(light, position=[9, 9, 9])]), isl)
        self.assertEqual(self.checks().count("d12-lamp-parity"), 2)


if __name__ == "__main__":
    unittest.main()
