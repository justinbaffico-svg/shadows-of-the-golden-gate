"""Face-on hardware for the four industrial devices. Dimensions use the safe builder's design units."""
import math
import os
import bpy
from mathutils import Matrix
from puzzle_21 import K, Part, at, ROT_FACE, SCALE, COL, rivet

IRON = "424e51"
BLACK = "272c2c"
BRASS = "d5ad68"
COPPER = "bd784c"
CREAM = "e1d7af"
RED = "9c4534"
JADE = "538e80"


def material(name, metallic, roughness):
    """Vertex-coloured metal for the industrial panels and their pilot lamps."""
    mat = bpy.data.materials.new(name)
    mat.use_backface_culling = True
    nodes = mat.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = COL
    mat.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat


def block(p, x, h, z, w, height, depth, color, bevel=0):
    p.box((x-w/2, -z-depth/2, h-height/2), (x+w/2, -z+depth/2, h+height/2), color, bevel=bevel)


def spindle(p, x, h, z, profile, color, segments=20):
    p.lathe(profile, color, at((x, -z, h)) @ ROT_FACE, segments=segments)


def disc(p, x, h, z, radius, depth, color, segments=20):
    spindle(p, x, h, z, [(radius*.9, 0), (radius, .005), (radius, depth-.004),
                           (radius*.95, depth), (0, depth)], color, segments)


def bar(p, x, h, z, length, width, thick, angle, color):
    piece = K._p_box(-width/2, -thick/2, 0, width/2, thick/2, length)
    p.add(piece, color, at((x, -z, h)) @ Matrix.Rotation(angle, 4, "Y"))


class Device:
    def __init__(self, number, color, width=1.45, height=1.08):
        K.reset_scene()
        self.number = number
        self.metal = material("worn_machined_metal", .37, .42)
        self.body = Part()
        self.width = width
        self.height = height
        block(self.body, 0, 0, 0, width, height, .09, BLACK, .022)
        block(self.body, 0, 0, .05, width-.034, height-.034, .055, color, .014)
        for side in (-1, 1):
            block(self.body, 0, side*(height/2-.044), .08, width-.075, .011, .008, BRASS)
            for x in (-width/2+.05, 0, width/2-.05):
                rivet(self.body, x, -.087, side*(height/2-.05), BRASS, .014)

    def part(self, name, p, x, h, z=0):
        return p.finish("PART_"+name, self.metal, (x, -z, h))

    def hit(self, name, x, h, width=.245, height=.22):
        p = Part()
        block(p, x, h, .238, width, height, .027, CREAM)
        p.finish("HIT_"+name, self.metal, (x, -.238, h))

    def wheel(self, name, x, h, color=RED, radius=.095, control=True):
        disc(self.body, x, h, .079, radius*.56, .06, IRON)
        p = Part()
        r = radius
        spindle(p, x, h, .155, [(r*.78, 0), (r*.96, 0), (r, .011), (r*.96, .024),
                                (r*.79, .024), (r*.76, .012), (r*.78, 0)], color)
        for i in range(5):
            bar(p, x, h, .167, r*.84, .011, .014, i*math.tau/5, color)
        disc(p, x, h, .146, r*.24, .043, BRASS, 8)
        disc(p, x+r*.87, h, .178, .012, .035, BRASS, 8)
        self.part(name, p, x, h, .167)
        if control:
            self.hit(name, x, h)

    def switch(self, name, x, h):
        block(self.body, x, h, .095, .14, .192, .033, CREAM, .009)
        for y in (-.059, .063):
            block(self.body, x, h+y, .128, .092, .031, .042, COPPER)
        p = Part()
        for dx in (-.026, .026):
            block(p, x+dx, h, .155, .014, .142, .021, BRASS)
        block(p, x, h+.063, .172, .114, .038, .046, BLACK, .008)
        self.part(name, p, x, h-.063, .15)
        self.hit(name, x, h)

    def gauge(self, name, x, h, radius=.105, target=None, full=False):
        r = radius
        disc(self.body, x, h, .078, r, .045, BRASS, 28)
        disc(self.body, x, h, .123, r*.89, .009, CREAM, 28)
        for i in range(17 if not full else 24):
            a = (-2.1+i*4.2/16) if not full else i*math.tau/24
            major = i%4 == 0
            bar(self.body, x+math.sin(a)*r*.81, h+math.cos(a)*r*.81, .134,
                r*(.18 if major else .10), .006 if major else .003, .002, a+math.pi, BLACK)
        if target is not None:
            a = target
            bar(self.body, x+math.sin(a)*r*.91, h+math.cos(a)*r*.91, .138, r*.25, .014, .003, a+math.pi, RED)
        p = Part()
        bar(p, x, h, .144, r*.73, .009, .006, 0, RED)
        disc(p, x, h, .144, r*.103, .014, BLACK, 10)
        self.part(name, p, x, h, .144)

    def pilot(self, name, x, h, color):
        disc(self.body, x, h, .081, .028, .024, BLACK, 12)
        p = Part()
        disc(p, x, h, .106, .021, .012, color, 12)
        lamp = material("pilot_" + name, .1, .3)
        bsdf = lamp.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Emission Color"].default_value = (*K._hex_rgb(color)[1][:3], 1)
        bsdf.inputs["Emission Strength"].default_value = 1.1
        p.finish("PART_"+name, lamp, (x, -.106, h))

    def export(self):
        self.body.finish("casting", self.metal, (0, 0, 0))
        path = os.path.join(K.REPO_ROOT, "public", "assets", "puzzles", f"puzzle_{self.number}.glb")
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_lights=False,
                                  export_cameras=False, export_animations=False, export_vertex_color="ACTIVE")
        K.pack_glb(path)
