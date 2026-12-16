"""Headless stills of the Wayfarer alone on a neutral ground (docs/13 acceptance V1, V2).

Run from the repo root:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python docs/qa/wayfarer/render_wayfarer.py -- [--out docs/qa/wayfarer] [--tag v1] [--res 960x600]

Builds the car with tools/blender/sotgg_vehicles.wayfarer() exactly as a level does, then renders side,
front three-quarter, rear three-quarter and top views for the Mobile tier (Mobile nodes only) and the
Laptop tier (Mobile plus Laptop nodes), with EEVEE. The kit's placeholder materials are wired to the
vertex colour layer the way the engine multiplies COLOR_0 into the albedo, so dark glass and wheel discs
read as they do in game. Writes <out>/<tag>-<tier>-<view>.jpg and <out>/<tag>-tris.json (triangles per tier, materials, roof profile).
"""

import json
import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "tools", "blender"))
import sotgg_kit as K  # noqa: E402
import sotgg_vehicles as V  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


OUT = os.path.join(ROOT, arg("--out", "docs/qa/wayfarer"))
TAG = arg("--tag", "car")
RES = tuple(int(v) for v in arg("--res", "960x600").split("x"))
os.makedirs(OUT, exist_ok=True)

K.reset_scene()
T = K.Tiered("wayfarer")
V.wayfarer(T, (0.0, 0.0, 0.0), 0.0)
objs = T.finish(collide=False)


def tris(o):
    me = o.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


count = {"mobile": 0, "laptop": 0, "ultra": 0}
for o in objs:
    t = o.get("sotgg_tier", "mobile")
    n = tris(o)
    count["mobile" if t == "mobile" else t] += n
count["laptop_total"] = count["mobile"] + count["laptop"]
count["ultra_total"] = count["laptop_total"] + count["ultra"]
mats = sorted({m.name for o in objs for m in o.data.materials})
count["materials"] = mats
# V1 roofline: longest run of the roof centre line (built stations, as lofted) with |slope| under 2 percent
gx = V._glass_stations()
gz = [V.roof_z(x) for x in gx]
run, best = 0.0, 0.0
for (x0, z0), (x1, z1) in zip(zip(gx, gz), zip(gx[1:], gz[1:])):
    slope = abs(z1 - z0) / abs(x1 - x0)
    run = run + abs(x1 - x0) if slope < 0.02 else 0.0
    best = max(best, run)
count["roof_longest_flat_run_m"] = round(best, 3)
count["roof_profile"] = [[round(x, 3), round(z, 3)] for x, z in zip(gx, gz)]
count["rear_glass_slope_deg"] = round(math.degrees(math.atan2(V.REAR_GLASS[0][1] - V.REAR_GLASS[1][1],
                                                              V.REAR_GLASS[0][0] - V.REAR_GLASS[1][0])), 1)
with open(os.path.join(OUT, f"{TAG}-tris.json"), "w") as fh:
    json.dump(count, fh, indent=2)
print("WAYFARER TRIS", json.dumps(count))

# --- materials: multiply the colour attribute into base colour (engine: COLOR_0 x albedo)
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        continue
    attr = nt.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = K.COLOR_ATTR
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    mul.inputs[6].default_value = bsdf.inputs["Base Color"].default_value
    nt.links.new(attr.outputs["Color"], mul.inputs[7])
    nt.links.new(mul.outputs[2], bsdf.inputs["Base Color"])
    if m.name.startswith("emissive:"):
        bsdf.inputs["Emission Strength"].default_value = 3.0
for o in objs:
    if K.COLOR_ATTR not in o.data.color_attributes:
        o.data.color_attributes.new(K.COLOR_ATTR, "BYTE_COLOR", "CORNER")
        for d in o.data.color_attributes[K.COLOR_ATTR].data:
            d.color = (1, 1, 1, 1)

# --- neutral ground, sky and sun
scene = bpy.context.scene
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
ground = bpy.context.active_object
gm = bpy.data.materials.new("ground")
gm.use_nodes = True
gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.32, 0.32, 0.31, 1)
gm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.85
ground.data.materials.append(gm)
world = bpy.data.worlds.new("w")
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
sky = world.node_tree.nodes.new("ShaderNodeTexSky")
try:
    sky.sky_type = "HOSEK_WILKIE"
except TypeError:
    pass
world.node_tree.links.new(sky.outputs["Color"], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.6
scene.world = world
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 3.2
sun.data.angle = math.radians(6)
sun.rotation_euler = (math.radians(42), math.radians(8), math.radians(-35))
scene.collection.objects.link(sun)

scene.render.engine = "BLENDER_EEVEE"
try:
    scene.eevee.taa_render_samples = 24
except AttributeError:
    pass
scene.render.resolution_x, scene.render.resolution_y = RES
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 88
scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam

VIEWS = {
    # name: (location, target, ortho_scale or None, lens)
    "side": ((0.0, 14.0, 0.95), (0.0, 0.0, 0.95), 5.6, None),
    "front34": ((7.2, 5.2, 2.0), (0.2, 0.0, 0.75), None, 45),
    "rear34": ((-7.0, 5.4, 2.2), (-0.2, 0.0, 0.8), None, 45),
    "top": ((0.0, 0.0, 14.0), (0.0, 0.0, 0.0), 5.6, None),
}


def aim(location, target):
    cam.location = Vector(location)
    d = Vector(target) - Vector(location)
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


laptop_objs = [o for o in objs if o.get("sotgg_tier") in ("laptop", "ultra")]
for tier in ("mobile", "laptop"):
    for o in laptop_objs:
        o.hide_render = tier == "mobile"
    for view, (loc, tgt, ortho, lens) in VIEWS.items():
        if ortho:
            cam.data.type = "ORTHO"
            cam.data.ortho_scale = ortho
        else:
            cam.data.type = "PERSP"
            cam.data.lens = lens
        aim(loc, tgt)
        if view == "top":
            cam.rotation_euler = (0.0, 0.0, 0.0)
        scene.render.filepath = os.path.join(OUT, f"{TAG}-{tier}-{view}.jpg")
        bpy.ops.render.render(write_still=True)
print("WAYFARER RENDER DONE", OUT, TAG)
