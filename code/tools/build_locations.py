"""Bangun dan render pustaka latar 3D dengan Blender (Cycles). Butuh: pip install bpy
Pakai: python tools/build_locations.py [nama_lokasi ...] [--preview]
Hasil: assets/locations/<lokasi>_<waktu>.jpg + .npz (kedalaman)."""
import math, random, sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engine.plates import PLATE

OUT = ROOT / "assets/locations"
R = random.Random(11)
MATS = {}

def lin(c):
    return tuple(((v / 255) / 12.92 if v / 255 <= .04045 else (((v / 255) + .055) / 1.055) ** 2.4) for v in c) + (1,)

def P(x, y, z):                      # koordinat engine (y ke atas) -> Blender (z ke atas)
    return (x, z, y)

# ---------------- material bertekstur ----------------
def material(name, colour, kind="plain", colour2=None, rough=.7, scale=1.0, bump=.15, metal=0, emit=0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Base Color"].default_value = lin(colour)
    if emit:
        bsdf.inputs["Emission Color"].default_value = lin(colour)
        bsdf.inputs["Emission Strength"].default_value = emit
    c2 = colour2 or tuple(int(v * .82) for v in colour)
    if kind != "plain":
        co = N("ShaderNodeTexCoord")
        geo = N("ShaderNodeNewGeometry")
        mapping = N("ShaderNodeMapping")
        L(geo.outputs["Position"], mapping.inputs["Vector"])
        vec = mapping.outputs["Vector"]

        def noise(sc, detail=4, stretch=(1, 1, 1)):
            mp = N("ShaderNodeMapping")
            mp.inputs["Scale"].default_value = stretch
            L(vec, mp.inputs["Vector"])
            n = N("ShaderNodeTexNoise")
            n.inputs["Scale"].default_value = sc
            n.inputs["Detail"].default_value = detail
            n.inputs["Roughness"].default_value = .65
            L(mp.outputs["Vector"], n.inputs["Vector"])
            return n.outputs["Fac"]

        def ramp(fac, a, b, lo=.35, hi=.65):
            r = N("ShaderNodeValToRGB")
            e = r.color_ramp.elements
            e[0].position, e[1].position = lo, hi
            e[0].color, e[1].color = lin(a), lin(b)
            L(fac, r.inputs["Fac"])
            return r.outputs["Color"]

        def brick(sx, sz, a, b, mortar, msize, offset=.5, wall=False):
            mp = N("ShaderNodeMapping")
            if wall:                               # pola tegak: pakai x dan tinggi
                mp.inputs["Rotation"].default_value = (math.pi / 2, 0, 0)
            L(vec, mp.inputs["Vector"])
            t = N("ShaderNodeTexBrick")
            t.offset = offset
            t.inputs["Color1"].default_value = lin(a)
            t.inputs["Color2"].default_value = lin(b)
            t.inputs["Mortar"].default_value = lin(mortar)
            t.inputs["Scale"].default_value = 1
            t.inputs["Mortar Size"].default_value = msize
            t.inputs["Brick Width"].default_value = sx
            t.inputs["Row Height"].default_value = sz
            L(mp.outputs["Vector"], t.inputs["Vector"])
            return t.outputs["Color"], t.outputs["Fac"]

        def mix(a, b, fac, mode="MULTIPLY"):
            x = N("ShaderNodeMix")
            x.data_type, x.blend_type = "RGBA", mode
            x.inputs["Factor"].default_value = fac
            L(a, x.inputs[6]); L(b, x.inputs[7])
            return x.outputs[2]

        height = None
        if kind == "planks":
            base, height = brick(1.4, .19, colour, c2, tuple(int(v * .62) for v in colour), .004)
            grain = ramp(noise(3 * scale, 6, (1.2, 14, 1)), (170, 160, 150), (255, 255, 255))
            col = mix(base, grain, .85)
        elif kind == "wood":
            col = ramp(noise(2.2 * scale, 6, (1, 9, 9)), c2, colour)
            height = noise(30, 2, (1, 9, 9))
        elif kind in ("tiles", "tiles_wall", "bricks", "bricks_wall"):
            wall = kind.endswith("wall")
            tile = kind.startswith("tiles")
            sx, sz = (.28 * scale, .28 * scale) if tile else (.5 * scale, .16 * scale)
            col, height = brick(sx, sz, colour, c2, (205, 200, 190) if tile else (175, 165, 150), .008, 0 if tile else .5, wall)
            col = mix(col, ramp(noise(5, 5), (215, 210, 205), (255, 255, 255)), .7)
        elif kind == "plaster":
            col = ramp(noise(1.3 * scale, 8), c2, colour, .3, .6)
            height = noise(45, 3)
        elif kind == "fabric":
            col = ramp(noise(90 * scale, 2), c2, colour, .4, .6)
            height = noise(160 * scale, 1)
        elif kind == "ground":
            col = ramp(noise(9 * scale, 9), c2, colour, .38, .62)
            height = noise(60 * scale, 4)
        L(col, bsdf.inputs["Base Color"])
        if height is not None and bump:
            b = N("ShaderNodeBump")
            b.inputs["Strength"].default_value = bump
            b.inputs["Distance"].default_value = .02
            if kind.startswith(("tiles", "bricks", "planks")):
                b.invert = True
            L(height, b.inputs["Height"])
            L(b.outputs["Normal"], bsdf.inputs["Normal"])
    if not emit:
        surface_detail(nt, bsdf, name, rough, metal, kind)
    MATS[name] = m
    return m

LEAVES = ("leafcard", "lc", "blade", "fern", "palm", "fall")   # daun tipis: tembus cahaya
SOFT = ("foliage", "leafcore")                                 # benda lunak: subsurface scattering

def surface_detail(nt, bsdf, name, rough, metal, kind):
    """Peta roughness dari noise, bump halus, ambient occlusion, dan SSS/translusensi."""
    N, L = nt.nodes.new, nt.links.new
    geo = N("ShaderNodeNewGeometry")
    def noise(scale, detail):
        n = N("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        L(geo.outputs["Position"], n.inputs["Vector"])
        return n.outputs["Fac"]
    if rough >= .1:                                            # air dan kaca tetap licin
        r = N("ShaderNodeMapRange")
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = .35, .65
        r.inputs["To Min"].default_value = max(.04, rough - .2)
        r.inputs["To Max"].default_value = min(1, rough + .18)
        L(noise(3.5, 6), r.inputs["Value"])
        L(r.outputs["Result"], bsdf.inputs["Roughness"])
        if kind == "plain" and not metal:
            b = N("ShaderNodeBump")
            b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = .12, .01
            L(noise(55, 3), b.inputs["Height"])
            L(b.outputs["Normal"], bsdf.inputs["Normal"])
    base = bsdf.inputs["Base Color"]
    colour = tuple(base.default_value)
    ao, mix = N("ShaderNodeAmbientOcclusion"), N("ShaderNodeMix")
    ao.samples = 2
    ao.inputs["Distance"].default_value = .45
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.inputs["Factor"].default_value = .75
    if base.links:
        L(base.links[0].from_socket, mix.inputs[6])
    else:
        mix.inputs[6].default_value = base.default_value
    L(ao.outputs["Color"], mix.inputs[7])
    L(mix.outputs[2], base)
    if name.startswith(SOFT):
        bsdf.inputs["Subsurface Weight"].default_value = .5
        bsdf.inputs["Subsurface Scale"].default_value = .08
    if name.startswith(LEAVES):
        tr, sh = N("ShaderNodeBsdfTranslucent"), N("ShaderNodeMixShader")
        tr.inputs["Color"].default_value = colour
        out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
        sh.inputs["Fac"].default_value = .42
        L(bsdf.outputs["BSDF"], sh.inputs[1])
        L(tr.outputs["BSDF"], sh.inputs[2])
        L(sh.outputs["Shader"], out.inputs["Surface"])

def paint(c, rough=.6, metal=0, emit=0):
    return material("p%d_%d_%d_%s_%s_%s" % (*c, rough, metal, emit), c, rough=rough, metal=metal, emit=emit)

# ---------------- bentuk ----------------
def add(obj, mat):
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj

def mesh(verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new("m")
    me.from_pydata(verts, [], faces)
    if smooth:
        me.shade_smooth()
    return add(bpy.data.objects.new("o", me), mat)

def box(x, y, z, w, h, d, mat, bevel=.012, rot=0):
    """x,z = pusat; y = dasar."""
    hx, hy, hz = w / 2, d / 2, h / 2
    v = [(sx * hx, sy * hy, sz * hz) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (1, 3, 7, 5), (3, 2, 6, 7), (2, 0, 4, 6)]
    o = mesh(v, f, mat)
    o.location = P(x, y + h / 2, z)
    o.rotation_euler.z = math.radians(rot)
    if bevel:
        mod = o.modifiers.new("b", "BEVEL")
        mod.width, mod.segments = min(bevel, min(w, h, d) * .45), 4
        o.data.shade_smooth()
    return o

def cyl(x, y, z, r, h, mat, r2=None, seg=28):
    r2 = r if r2 is None else r2
    v = [(r * math.cos(a), r * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, seg, False)]
    v += [(r2 * math.cos(a), r2 * math.sin(a), h) for a in np.linspace(0, 2 * math.pi, seg, False)]
    f = [(i, (i + 1) % seg, (i + 1) % seg + seg, i + seg) for i in range(seg)]
    o = mesh(v, f, mat, True)
    mesh(v, [tuple(range(seg))[::-1], tuple(range(seg, 2 * seg))], mat).location = P(x, y, z)
    o.location = P(x, y, z)
    return o

def rod(a, b, r, mat):
    a, b = Vector(P(*a)), Vector(P(*b))
    o = cyl(0, 0, 0, r, 1, mat, seg=10)
    o.location = a
    o.scale.z = (b - a).length
    o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    return o

def ball(x, y, z, r, mat, squash=1.0, rough=0.0, sub=3):
    import bmesh
    me = bpy.data.meshes.new("s")
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        if rough:
            v.co *= 1 + R.uniform(-rough, rough)
        v.co.z *= squash
    bm.to_mesh(me)
    bm.free()
    if not rough:
        me.shade_smooth()
    o = add(bpy.data.objects.new("s", me), mat)
    o.location = P(x, y, z)
    return o

def sun(direction, strength, colour, angle=6):
    l = bpy.data.lights.new("sun", "SUN")
    l.energy, l.color, l.angle = strength, lin(colour)[:3], math.radians(angle)
    o = bpy.data.objects.new("sun", l)
    bpy.context.collection.objects.link(o)
    o.rotation_euler = (-Vector(P(*direction))).to_track_quat("-Z", "Y").to_euler()
    return o

def area(pos, target, watts, colour, size=1.0):
    l = bpy.data.lights.new("a", "AREA")
    l.energy, l.color, l.size = watts, lin(colour)[:3], size
    o = bpy.data.objects.new("a", l)
    bpy.context.collection.objects.link(o)
    o.location = P(*pos)
    o.rotation_euler = (Vector(P(*target)) - Vector(P(*pos))).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    return o

def world(top, bottom, strength=1.0):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    N, L = nt.nodes.new, nt.links.new
    co = N("ShaderNodeTexCoord")
    sep = N("ShaderNodeSeparateXYZ")
    L(co.outputs["Generated"], sep.inputs[0])
    ramp = N("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[1].position = 0, .45
    e[0].color, e[1].color = lin(bottom), lin(top)
    L(sep.outputs["Z"], ramp.inputs[0])
    bg = nt.nodes["Background"]
    L(ramp.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength

# ---------------- perabot ----------------
def room(wall, floor_mat, night, half=3.2, back=7.4, height=3.6, trim=(236, 228, 214), wainscot=None):
    box(0, -.1, back / 2 - 1.5, half * 2 + .4, .1, back + 3.4, floor_mat, 0)
    box(0, 0, back + .1, half * 2 + .4, height, .2, wall, 0)
    for s in (-1, 1):
        box(s * (half + .1), 0, back / 2 - 1.5, .2, height, back + 3, wall, 0)
    t = paint(trim)
    box(0, 0, back - .02, half * 2, .14, .04, t)
    if wainscot:
        box(0, 0, back - .012, half * 2, 1.0, .024, wainscot, 0)
        box(0, 1.0, back - .03, half * 2, .07, .06, t)
    box(0, height, back / 2 - 1.5, half * 2 + .4, .1, back + 3.4, paint((235, 230, 220)), 0)

def window(x, y, z, w, h, night, curtain=None):
    frame = paint((242, 236, 224), .5)
    sky = paint((26, 34, 70) if night else (176, 214, 245), 1, emit=.7 if night else 2.6)
    box(x, y, z, w, h, .02, sky, 0)
    if not night:
        for i in range(5):
            ball(x - w / 2 + w * (i + .5) / 5, y + h * .12, z - .0, w / 9, paint((96, 140, 82), 1, emit=.5), .7, .12, 2).scale.y = .08
    for dx in (-w / 2, 0, w / 2):
        box(x + dx, y - .04, z - .03, .08, h + .08, .08, frame)
    for dy in (0, h * .55, h):
        box(x, y + dy - .04, z - .035, w + .12, .08, .09, frame)
    box(x, y - .1, z - .09, w + .3, .07, .2, frame)
    if curtain:
        m = material("curtain%d%d%d" % curtain, curtain, "fabric", rough=.95)
        for s in (-1, 1):
            for i in range(5):
                cyl(x + s * (w / 2 + .08 + i * .09), y - .6, z - .14 - (i % 2) * .04, .065, h + .85, m, .05, 12)
        rod((x - w / 2 - .6, y + h + .27, z - .15), (x + w / 2 + .6, y + h + .27, z - .15), .022, paint((120, 92, 60), .3, 1))

def frame_art(x, y, z, w, h, base, accent, border=(96, 66, 46)):
    box(x, y, z, w + .1, h + .1, .04, paint(border, .5))
    box(x, y + .05, z - .025, w, h, .012, paint(base, .8), 0)
    ball(x - w * .18, y + .05 + h * .65, z - .03, min(w, h) * .14, paint(accent)).scale.y = .08
    for i in range(3):
        box(x + R.uniform(-.1, .1) * w, y + .05 + h * (.1 + .12 * i), z - .033, w * R.uniform(.4, .75), h * .05, .006, paint(accent), 0)

def books(x0, y, z, n, width=.8, depth=.22):
    x = x0
    while x < x0 + width:
        t, h = R.uniform(.035, .075), R.uniform(.22, .32)
        c = R.choice([(178, 70, 62), (62, 110, 150), (214, 164, 62), (84, 128, 96), (128, 94, 140), (222, 214, 196)])
        box(x + t / 2, y, z, t, h, depth, paint(c, .7), .006)
        x += t + .004

def shelf(x, z, w=1.1, h=2.1):
    wood = material("shelfwood", (152, 104, 66), "wood", rough=.5)
    for s in (-1, 1):
        box(x + s * w / 2, 0, z, .06, h, .34, wood)
    box(x, 0, z + .17, w, h, .03, wood, 0)
    for i in range(5):
        y = .08 + i * (h - .12) / 4
        box(x, y - .04, z, w, .045, .34, wood)
        if i < 4:
            books(x - w / 2 + .09, y, z, 9, w * R.uniform(.5, .8))

def plant(x, y, z, s=1.0):
    cyl(x, y, z, .12 * s, .26 * s, material("pot", (190, 104, 72), "plaster", rough=.9), .17 * s)
    leaf = material("leaf", (84, 142, 74), "ground", (48, 96, 52), rough=.55, scale=2)
    for i in range(14):
        a, r = R.uniform(0, 6.28), R.uniform(.03, .18) * s
        o = ball(x + math.cos(a) * r, y + (.3 + R.uniform(0, .42)) * s, z + math.sin(a) * r, .12 * s, leaf, .35)
        o.rotation_euler = (R.uniform(-.8, .8), R.uniform(-.8, .8), a)

def desk(x, z, chair=True):
    top = material("desktop", (196, 148, 96), "wood", rough=.35)
    steel = paint((214, 208, 196), .32, 1)
    box(x, .7, z, .82, .05, .55, top, .018)
    box(x, .55, z + .02, .72, .1, .45, paint((150, 110, 76)), .01)
    for dx in (-.34, .34):
        for dz in (-.21, .21):
            rod((x + dx, 0, z + dz), (x + dx, .7, z + dz), .018, steel)
        rod((x + dx, .12, z - .21), (x + dx, .12, z + .21), .012, steel)
    if chair:
        seat = material("chairwood", (170, 112, 68), "wood", rough=.4)
        cz = z - .45
        box(x, .42, cz, .46, .04, .42, seat, .02)
        box(x, .66, cz - .2, .46, .24, .035, seat, .02)
        for dx in (-.2, .2):
            rod((x + dx, 0, cz + .18), (x + dx, .42, cz + .18), .016, steel)
            rod((x + dx, 0, cz - .2), (x + dx, .9, cz - .2), .016, steel)

def ceiling_lamp(x, z, on, y=3.45):
    box(x, y, z, 1.2, .08, .28, paint((255, 244, 214), 1, emit=3.5 if on else .05), .02)

# ---------------- lokasi ----------------
def kelas(night):
    wall = material("w", (226, 204, 160), "plaster", rough=.9)
    room(wall, material("f", (176, 124, 78), "planks", (150, 102, 62), rough=.28, bump=.3), night,
         wainscot=material("ws", (112, 58, 52), "plaster", rough=.6))
    box(-.35, 1.22, 7.37, 3.0, 1.32, .05, material("frameb", (150, 108, 70), "wood"))
    box(-.35, 1.28, 7.33, 2.88, 1.2, .02, material("board", (44, 84, 70), "plaster", (34, 66, 56), rough=.55), 0)
    chalk = paint((214, 222, 210), 1)
    for i in range(5):
        box(-1.1 + R.uniform(-.2, .2), 2.25 - i * .17, 7.315, R.uniform(.4, 1.0), .022, .004, chalk, 0)
    frame_art(2.05, 1.55, 7.36, .66, .82, (232, 236, 214), (92, 140, 90))
    frame_art(2.85, 1.55, 7.36, .56, .82, (240, 222, 180), (206, 106, 70))
    frame_art(-2.55, 1.6, 7.36, .8, .7, (214, 228, 236), (84, 120, 180))
    box(0, 2.93, 7.36, 6.4, .1, .06, paint((126, 40, 96)))
    for x in (-1.7, -.55, .6, 1.75):
        desk(x, 6.1)
    for x in (-1.85, 1.85):
        desk(x, 4.55)
    bag = material("bag", (186, 54, 52), "fabric", rough=.9)
    box(1.45, 0, 4.2, .34, .46, .22, bag, .11)
    box(1.45, .06, 4.07, .26, .2, .07, bag, .035)
    for z in (2.5, 5.5):
        ceiling_lamp(0, z, night)

def lorong(night):
    wall = material("w", (214, 198, 164), "plaster", rough=.9)
    room(wall, material("f", (170, 160, 140), "tiles", (150, 140, 122), rough=.16, scale=1.6), night, 2.3, 9.5)
    colours = [(58, 118, 148), (66, 130, 158)]
    for s in (-1, 1):
        for i, z in enumerate(np.arange(3.2, 9.3, .5)):
            m = paint(colours[i % 2], .35, .5)
            box(s * 2.05, .06, z, .42, 1.95, .47, m, .015)
            for k in range(3):
                box(s * 1.835, 1.7 + k * .07, z, .008, .022, .24, paint((24, 40, 52)), 0)
            box(s * 1.83, 1.05, z - .15, .03, .11, .03, paint((200, 200, 205), .2, 1))
        frame_art(s * 1.0, 2.25, 9.46, .6, .5, (236, 230, 210), (200, 90, 70) if s < 0 else (80, 130, 100))
    door = material("door", (140, 82, 50), "wood", rough=.4)
    box(0, 0, 9.45, 1.3, 2.5, .08, door)
    box(0, 1.4, 9.39, .5, .7, .02, paint((190, 220, 235), .1, emit=.2 if night else 1.4), 0)
    ball(.48, 1.1, 9.37, .05, paint((210, 180, 90), .2, 1))
    box(0, 2.62, 9.42, .9, .22, .05, paint((180, 56, 48), emit=.4))
    for z in (2.8, 5.4, 8.0):
        ceiling_lamp(0, z, not night or z == 5.4)      # malam: hanya satu lampu yang menyala

def kamar(night):
    wall = material("w", (132, 164, 176), "plaster", rough=.92)
    room(wall, material("f", (140, 96, 66), "planks", (116, 78, 54), rough=.4, bump=.3), night, 3.0, 6.8)
    window(-.55, 1.35, 6.77, 1.35, 1.25, night, (214, 120, 92))
    box(0, .005, 4.4, 2.5, .016, 1.9, material("rug", (192, 98, 90), "fabric", (150, 70, 70), rough=1, scale=.5), .008)
    wood = material("bedwood", (128, 84, 54), "wood", rough=.45)
    box(1.95, 0, 5.3, 1.35, .34, 2.4, wood, .04)
    box(1.95, 0, 6.55, 1.45, 1.1, .1, wood, .05)
    box(1.95, .34, 5.3, 1.26, .2, 2.3, material("sheet", (232, 226, 214), "fabric", rough=1), .09)
    box(1.95, .5, 4.85, 1.34, .12, 1.5, material("blanket", (74, 104, 160), "fabric", (58, 84, 136), rough=1), .06)
    box(1.95, .53, 6.15, .9, .2, .42, material("pillow", (240, 236, 228), "fabric", rough=1), .1)
    shelf(-2.35, 6.45, 1.0, 1.9)
    desk_m = material("deskm", (178, 130, 84), "wood", rough=.35)
    box(-2.4, .74, 4.9, .75, .05, 1.2, desk_m)
    for dz in (-.55, .55):
        box(-2.4, 0, 4.9 + dz, .68, .74, .05, desk_m)
    dark = paint((34, 36, 42), .35)
    box(-2.62, .79, 4.9, .07, .06, .3, dark)
    box(-2.62, .9, 4.9, .05, .5, .8, dark, rot=0)
    box(-2.585, .93, 4.9, .008, .44, .74, paint((110, 200, 230), .2, emit=6 if night else 1.2), 0)
    if night:
        area((-2.5, 1.15, 4.9), (0, .8, 4.0), 38, (110, 210, 235), .5)
    frame_art(.95, 1.9, 6.76, .5, .66, (238, 214, 150), (190, 78, 60))
    frame_art(2.05, 2.05, 6.76, .7, .5, (180, 208, 214), (70, 96, 130))
    frame_art(-1.75, 2.25, 6.76, .46, .56, (228, 222, 208), (96, 130, 80))
    cyl(2.75, 0, 4.0, .16, .04, dark)
    rod((2.75, 0, 4.0), (2.75, 1.45, 4.0), .018, dark)
    cyl(2.75, 1.4, 4.0, .24, .3, paint((246, 214, 150), .9, emit=2.2 if night else .1), .15)
    plant(-.55, 0, 6.35, 1.0)

def ruang_tamu(night):
    wall = material("w", (206, 164, 122), "plaster", rough=.92)
    room(wall, material("f", (132, 88, 62), "planks", (108, 70, 50), rough=.35, bump=.3), night, 3.2, 6.8,
         wainscot=material("ws", (110, 66, 54), "wood", rough=.5))
    fab = material("sofa", (150, 74, 62), "fabric", (108, 50, 46), rough=1, scale=.4)
    box(0, .1, 6.1, 2.6, .36, .92, fab, .1)
    box(0, .42, 6.48, 2.6, .74, .24, fab, .11)
    for x in (-1.4, 1.4):
        box(x, .1, 6.1, .34, .72, .95, fab, .14)
    for x in (-.6, .6):
        box(x, .46, 6.0, 1.16, .2, .76, fab, .09)
    box(-.85, .66, 6.25, .42, .42, .18, material("cush", (224, 176, 82), "fabric", rough=1), .09, rot=12)
    box(0, .004, 4.9, 2.9, .016, 1.7, material("rug", (86, 112, 110), "fabric", (64, 86, 88), rough=1, scale=.4), .006)
    window(0, 1.55, 6.77, 1.5, 1.05, night, (232, 208, 160))
    frame_art(-1.85, 1.75, 6.76, .66, .5, (232, 224, 200), (112, 140, 110))
    frame_art(1.9, 1.7, 6.76, .5, .66, (222, 232, 232), (184, 100, 76))
    wood = material("side", (120, 78, 50), "wood", rough=.35)
    box(-2.3, 0, 6.0, .6, .62, .55, wood, .02)
    ball(-2.3, .78, 6.0, .15, paint((70, 110, 120), .2))
    cyl(-2.3, .95, 6.0, .27, .32, paint((250, 220, 160), .9, emit=3.0 if night else .1), .17)
    if night:
        area((-2.2, 1.1, 5.7), (0, .7, 4.5), 30, (255, 188, 110), .4)
    plant(2.35, 0, 5.8, 1.7)
    shelf(2.55, 4.6, .8, 1.7)

def dapur(night):
    wall = material("w", (230, 220, 196), "plaster", rough=.9)
    room(wall, material("f", (196, 120, 88), "tiles", (222, 208, 180), rough=.22, scale=1.3), night, 3.1, 6.6)
    cab = material("cab", (92, 140, 128), "wood", (78, 124, 114), rough=.4)
    top = material("counter", (222, 214, 200), "ground", (170, 160, 150), rough=.18, scale=3)
    box(0, .9, 6.55, 4.4, .62, .04, material("splash", (232, 236, 232), "tiles_wall", (200, 218, 214), rough=.12, scale=.6), 0)
    brass = paint((200, 164, 90), .25, 1)
    for x in np.arange(-1.9, 2.0, .63):
        box(x, .06, 6.25, .6, .8, .6, cab, .02)
        box(x, .7, 5.93, .2, .025, .025, brass)
    box(0, .86, 6.22, 4.4, .06, .7, top, .012)
    for x in (-1.9, -1.27, 1.27, 1.9):
        box(x, 1.75, 6.42, .6, .75, .32, cab, .02)
        box(x, 1.85, 6.245, .025, .18, .02, brass)
    window(0, 1.62, 6.57, 1.25, .95, night, (206, 96, 84))
    steel = paint((206, 210, 214), .22, 1)
    cyl(-.8, .92, 6.1, .17, .2, steel)
    cyl(-.8, 1.12, 6.1, .18, .03, paint((40, 40, 44), .4))
    for i, c in enumerate([(214, 90, 70), (232, 180, 70), (90, 140, 96)]):
        cyl(.75 + i * .22, .92, 6.2, .075, .24 - i * .03, paint(c, .15))
    fridge = paint((232, 228, 218), .2, .3)
    box(-2.62, 0, 5.3, .8, 2.0, .7, fridge, .07)
    box(-2.3, .9, 4.93, .04, .5, .04, steel)
    wood = material("table", (178, 124, 78), "wood", rough=.3)
    box(2.25, .72, 4.7, 1.0, .06, 1.0, wood, .02)
    rod((2.25, 0, 4.7), (2.25, .72, 4.7), .06, wood)
    ball(2.25, .9, 4.7, .14, paint((220, 120, 60), .35))
    ceiling_lamp(0, 4.0, night, 3.4)

def kamar_mandi(night):
    wall = material("w", (232, 222, 190), "plaster", rough=.8)
    room(wall, material("f", (86, 62, 50), "planks", (66, 48, 40), rough=.22, bump=.3), night, 2.8, 6.2,
         wainscot=material("ws", (150, 172, 140), "tiles_wall", (136, 160, 130), rough=.12, scale=.8))
    white = paint((244, 242, 236), .08)
    box(-.55, 0, 5.75, 2.3, .62, .85, white, .12)
    box(-.55, .6, 5.75, 2.34, .07, .9, white, .03)
    chrome = paint((214, 218, 224), .12, 1)
    rod((-1.45, .6, 6.1), (-1.45, 2.3, 6.1), .025, chrome)
    cyl(-1.33, 2.25, 6.05, .11, .06, chrome)
    rail = 2.55
    rod((-1.7, rail, 5.35), (.75, rail, 5.35), .02, chrome)
    cur = material("shower", (226, 190, 120), "fabric", rough=.8)
    for i in range(7):
        cyl(.15 + i * .1, .65, 5.35 + (i % 2) * .06, .062, rail - .65, cur, .05, 12)
    cyl(1.75, 0, 5.3, .2, .4, white, .27)
    cyl(1.75, .4, 5.3, .29, .08, white)
    cyl(1.75, .48, 5.3, .27, .035, material("seat", (92, 58, 40), "wood", rough=.3))
    box(1.75, .45, 5.75, .62, .62, .25, white, .06)
    cyl(-2.25, .0, 4.6, .09, .75, white)
    cyl(-2.25, .72, 4.6, .2, .17, white, .34)
    rod((-2.52, .9, 4.6), (-2.3, 1.02, 4.6), .022, chrome)
    box(-2.77, 1.25, 4.6, .03, .85, .65, paint((190, 210, 220), .03, 1), .01)
    box(0.0, .004, 4.45, 1.2, .025, .6, material("mat", (206, 190, 150), "fabric", rough=1), .012)
    window(1.45, 1.85, 6.17, .8, .65, night)
    ceiling_lamp(0, 4.2, night, 3.3)

def house(x, z, wall, roof):
    w = material("h%d%d%d" % wall, wall, "bricks_wall" if R.random() < .4 else "plaster",
                 tuple(int(v * .86) for v in wall), rough=.85, scale=.7)
    h = R.uniform(2.6, 3.6)
    box(x, 0, z, 2.6, h, 2.6, w, .03)
    r = material("r%d%d%d" % roof, roof, "bricks", tuple(int(v * .8) for v in roof), rough=.7, scale=.6, bump=.6)
    v = [P(x + dx, y, z + dz) for dx, y, dz in ((-1.55, h, -1.5), (1.55, h, -1.5), (0, h + 1.25, -1.5),
                                                (-1.55, h, 1.5), (1.55, h, 1.5), (0, h + 1.25, 1.5))]
    mesh(v, [(0, 2, 1), (3, 4, 5), (0, 3, 5, 2), (1, 2, 5, 4), (0, 1, 4, 3)], r)
    side = -1 if x > 0 else 1
    frame = paint((244, 238, 226), .5)
    glass = paint((120, 168, 200), .05, .3)
    for dz in (-.7, .55):
        for y in (.95, 2.0):
            box(x + side * 1.31, y, z + dz, .05, .72, .62, frame)
            box(x + side * 1.34, y + .06, z + dz, .02, .6, .5, glass, 0)
    for dx in (-.65, .65):
        box(x + dx, 1.5, z - 1.31, .62, .7, .05, frame)
        box(x + dx, 1.56, z - 1.34, .5, .58, .02, glass, 0)
    box(x, 0, z - 1.32, .55, 1.25, .06, material("hdoor", (132, 76, 52), "wood", rough=.4))

def tree(x, z, s=1.0):
    cyl(x, 0, z, .13 * s, 1.6 * s, material("trunk", (112, 80, 58), "ground", (74, 52, 40), rough=1, scale=3), .08 * s, 10)
    core = material("foliage", (86, 134, 62), "ground", (50, 94, 48), rough=.85, scale=1.5, bump=1)
    leaves = [material("leafcard%d" % i, c, rough=.6) for i, c in enumerate([(108, 160, 70), (84, 138, 62), (136, 176, 78)])]
    cards = [([], []) for _ in leaves]
    for _ in range(9):
        cx, cy, cz = x + R.uniform(-.6, .6) * s, (1.95 + R.uniform(-.3, .7)) * s, z + R.uniform(-.5, .5) * s
        r = R.uniform(.32, .52) * s
        ball(cx, cy, cz, r * .86, core, .9, .08, 3).data.shade_smooth()
        for _ in range(110):                                   # daun-daun kecil di permukaan tajuk
            d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized()
            c = Vector(P(cx, cy, cz)) + d * r * R.uniform(.88, 1.12)
            u = d.orthogonal().normalized() * .085 * s
            v = d.cross(u).normalized() * .048 * s
            verts, faces = cards[R.randrange(3)]
            n = len(verts)
            verts += [c + u, c + v + d * .02, c - u, c - v + d * .02]
            faces.append((n, n + 1, n + 2, n + 3))
    for (verts, faces), m in zip(cards, leaves):
        mesh(verts, faces, m)

def clouds(night):
    if night:
        for _ in range(130):
            ball(R.uniform(-28, 28), R.uniform(3, 24), 55, R.uniform(.03, .09), paint((255, 250, 225), 1, emit=6), sub=1)
        ball(8, 13, 55, 1.4, paint((240, 238, 210), 1, emit=3))
        return
    m = paint((250, 250, 252), 1, emit=.55)
    for cx, cy in ((-12, 12), (6, 15), (15, 9), (-3, 19)):
        for _ in range(9):
            ball(cx + R.uniform(-3, 3), cy + R.uniform(-.6, .9), 55, R.uniform(.9, 1.9), m, .55, sub=2)

def jalan(night):
    box(0, -.2, 20, 60, .2, 52, material("grass", (112, 156, 72), "ground", (78, 122, 54), rough=1, bump=.6), 0)
    box(0, -.19, 20, 3.4, .2, 52, material("path", (196, 188, 172), "ground", (164, 156, 142), rough=.9, scale=2), 0)
    box(3.4, -.185, 20, 3.0, .2, 52, material("road", (92, 92, 96), "ground", (66, 66, 72), rough=.85, scale=4), 0)
    box(1.8, 0, 20, .2, .1, 52, material("kerb", (176, 172, 162), "plaster"), .02)
    for z in np.arange(3, 30, 2.4):
        box(3.4, .012, z, .12, .004, 1.1, paint((236, 204, 90), .8), 0)
    white = paint((240, 236, 226), .6)
    for z in np.arange(4.2, 20, .22):
        box(-2.35, 0, z, .06, .72, .1, white)
    for y in (.2, .55):
        box(-2.3, y, 12, .04, .07, 16, white)
    cols = [((222, 196, 130), (150, 78, 66)), ((150, 178, 190), (78, 88, 110)), ((206, 128, 104), (110, 66, 62)), ((176, 190, 140), (100, 84, 70))]
    for i, z in enumerate((9, 13.6, 18.4, 23.5, 29)):
        house(-5.1, z, *cols[i % 4])
        house(7.4, z + 1.5, *cols[(i + 2) % 4])
    for z in (7.2, 16, 26):
        tree(-2.9, z, .95)
        tree(5.6, z + 4, 1.1)
    tree(0, 34, 1.8); tree(-4, 36, 2.0); tree(4.5, 37, 2.0)
    pole = paint((66, 70, 78), .4, .8)
    for z in (6.5, 14, 22):
        rod((1.95, 0, z), (1.95, 3.2, z), .045, pole)
        ball(1.95, 3.3, z, .16, paint((255, 224, 150), 1, emit=12 if night else .2))
        if night:
            area((1.8, 3.0, z), (0, 0, z - 1), 90, (255, 200, 120), .3)
    clouds(night)

def taman(night):
    box(0, -.2, 22, 70, .2, 56, material("grass", (116, 162, 70), "ground", (76, 122, 50), rough=1, bump=.8), 0)
    box(0, -.188, 22, 2.6, .2, 56, material("dirt", (204, 172, 126), "ground", (172, 140, 102), rough=1, scale=2), 0)
    for z in (6.5, 10.5, 15, 20, 26):
        for s in (-1, 1):
            tree(s * R.uniform(2.9, 4.4), z + R.uniform(-.8, .8), R.uniform(.95, 1.35))
    for x in np.arange(-12, 13, 2.4):
        tree(x, 33 + R.uniform(-2, 2), 2.0)
    wood = material("bench", (168, 108, 64), "wood", rough=.45)
    iron = paint((46, 50, 58), .4, .8)
    for i in range(3):
        box(2.0, .45, 5.55 + i * .15, 1.5, .045, .12, wood)
        box(2.0, .68 + i * .14, 5.98, 1.5, .1, .04, wood)
    for x in (1.35, 2.65):
        rod((x, 0, 5.6), (x, .46, 5.6), .03, iron)
        rod((x, 0, 6.02), (x, 1.1, 6.02), .03, iron)
    for _ in range(140):
        x, z = R.choice([-1, 1]) * R.uniform(1.45, 4.5), R.uniform(3.6, 14)
        ball(x, .06, z, .035, paint(R.choice([(240, 220, 90), (236, 120, 130), (244, 240, 236)])), sub=1)
        ball(x + .05, .03, z, .09, material("tuft", (90, 140, 58), "ground", rough=1), .6, .3, 1)
    clouds(night)

def warung(night):
    wall = material("w", (214, 130, 92), "bricks_wall", (192, 108, 76), rough=.9, scale=.8, bump=.6)
    room(wall, material("f", (150, 150, 140), "tiles", (130, 128, 120), rough=.45, scale=1.4), night, 3.2, 6.8)
    wood = material("wd", (168, 112, 66), "wood", rough=.45)
    box(0, 0, 5.75, 3.3, .98, .6, material("front", (96, 130, 108), "wood", (80, 112, 94), rough=.6))
    box(0, .98, 5.72, 3.55, .08, .76, wood, .015)
    for i in range(5):
        x = -1.35 + i * .48
        cyl(x, 1.06, 5.7, .12, .25, paint((206, 224, 224), .05, .2))
        cyl(x, 1.07, 5.7, .09, .13, paint(R.choice([(226, 160, 70), (190, 70, 56), (222, 196, 130)]), .7))
        cyl(x, 1.31, 5.7, .125, .035, paint((190, 60, 50), .3, .5))
    for y in (1.55, 2.1):
        box(0, y, 6.62, 4.6, .05, .34, wood)
        for x in np.arange(-2.15, 2.2, .23):
            c = R.choice([(204, 72, 60), (62, 130, 158), (232, 178, 58), (96, 140, 80), (236, 230, 214)])
            if R.random() < .5:
                cyl(x, y + .05, 6.6, .072, R.uniform(.2, .34), paint(c, .25))
            else:
                box(x, y + .05, 6.6, .16, R.uniform(.2, .36), .16, paint(c, .6))
    awn = [material("aw1", (190, 62, 52), "fabric", rough=.9), material("aw2", (238, 228, 204), "fabric", rough=.9)]
    for i in range(14):
        o = box(-2.6 + i * .4, 2.75, 5.9, .4, .06, 1.0, awn[i % 2], .02)
        o.rotation_euler.x = math.radians(18)
    for x in (-2.35, 2.35):
        cyl(x, 0, 4.5, .2, .46, material("stool", (190, 60, 54), "plaster", rough=.35), .15)
        cyl(x, .46, 4.5, .23, .05, paint((190, 60, 54), .35))
    ball(.0, 2.55, 4.9, .1, paint((255, 218, 140), 1, emit=30 if night else 1))
    rod((0, 2.6, 4.9), (0, 3.6, 4.9), .006, paint((30, 30, 30)))
    if night:
        area((0, 2.4, 4.7), (0, 0, 4.2), 45, (255, 190, 110), .25)

LOCATIONS = {"kelas": kelas, "lorong": lorong, "kamar": kamar, "ruang_tamu": ruang_tamu, "dapur": dapur,
             "kamar_mandi": kamar_mandi, "jalan": jalan, "taman": taman, "warung": warung}
OUTDOOR = {"jalan", "taman"}

def light(name, night):
    if name in OUTDOOR:
        if night:
            world((10, 16, 46), (52, 58, 100), .9)
            sun((-.5, .8, -.4), .5, (150, 176, 255), 2)
        else:
            world((92, 156, 232), (214, 232, 246), .75)
            sun((-.55, .7, -.45), 3.6, (255, 232, 196), 3)
        return
    world((30, 30, 40), (30, 30, 40), .3)
    if night:
        area((.3, 3.3, 1.8), (0, 0, 5), 24, (130, 156, 220), 2)
        area((-1.6, 2.4, 6.0), (1, 0, 3.5), 18, (110, 140, 230), 1)
        if name == "lorong":
            area((0, 3.3, 5.4), (0, 0, 5.4), 34, (255, 226, 180), .8)
        if name in ("kelas", "dapur", "kamar_mandi"):
            for z in (2.6, 5.4):
                area((0, 3.3, z), (0, 0, z), 40, (255, 232, 196), 1.1)
    else:
        # cahaya "jendela" hangat dari samping, isi lembut dari depan, pantulan di dinding belakang
        area((-2.0, 2.8, 3.0), (1.0, .4, 5.6), 85, (255, 232, 204), 1.0)
        area((1.4, 2.6, .2), (0, 1, 5), 40, (210, 226, 255), 2.2)
        area((.8, 3.4, 5.2), (0, 0, 6.6), 45, (255, 240, 214), 1.4)

def camera(width):
    cam = bpy.data.cameras.new("c")
    w, h, lens = PLATE["w"], PLATE["h"], PLATE["lens"]
    cam.sensor_fit, cam.sensor_width, cam.lens = "HORIZONTAL", 36, 36 * lens
    cam.shift_y = -(.5 - PLATE["horizon"]) * h / max(w, h)
    cam.sensor_fit, cam.sensor_width = "HORIZONTAL", 36
    o = bpy.data.objects.new("c", cam)
    bpy.context.collection.objects.link(o)
    o.location = P(0, PLATE["y"], 0)
    o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.camera = o
    return o

def depth_map(step=2):
    """Kedalaman (meter, sepanjang sumbu pandang) lewat satu pohon BVH seluruh adegan."""
    w, h = PLATE["w"], PLATE["h"]
    f, cy = w * PLATE["lens"], h * PLATE["horizon"]
    dg = bpy.context.evaluated_depsgraph_get()
    verts, polys = [], []
    for inst in dg.object_instances:
        o = inst.object
        if o.type != "MESH":
            continue
        me, m, base = o.to_mesh(), inst.matrix_world.copy(), len(verts)
        verts += [m @ v.co for v in me.vertices]
        polys += [[base + i for i in p.vertices] for p in me.polygons]
        o.to_mesh_clear()
    tree_ = BVHTree.FromPolygons(verts, polys)
    origin = Vector(P(0, PLATE["y"], 0))
    out = np.full((h // step, w // step), 80, np.float32)
    for j in range(h // step):
        dy = -((j + .5) * step - cy) / f
        for i in range(w // step):
            d = Vector(P(((i + .5) * step - w / 2) / f, dy, 1))
            loc = tree_.ray_cast(origin, d.normalized())[0]
            if loc is not None:
                out[j, i] = min(80, loc.y)
    return out

def build(name, night, preview=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    R.seed(11)
    LOCATIONS[name](night)
    light(name, night)
    scene = bpy.context.scene
    camera(PLATE["w"])
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 8 if preview else 12
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.render.resolution_x, scene.render.resolution_y = PLATE["w"], PLATE["h"]
    scene.render.resolution_percentage = 40 if preview else 80
    scene.view_settings.view_transform = "ACES 2.0"            # ACES tone mapping
    scene.view_settings.exposure = (1.9 if name == "taman" else .85) if night else .8
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 93
    OUT.mkdir(parents=True, exist_ok=True)
    stem = f"{name}_{'malam' if night else 'siang'}"
    scene.render.filepath = str(OUT / f"{stem}.jpg")
    bpy.ops.render.render(write_still=True)
    if not preview:
        depth = depth_map()
        np.savez_compressed(OUT / f"{stem}.npz", depth_mm=np.clip(depth * 800, 0, 65535).astype(np.uint16))
    print("OK", stem, flush=True)

if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    preview = "--preview" in sys.argv
    for item in args or [f"{n}:{t}" for t in ("siang", "malam") for n in LOCATIONS]:
        name, _, when = item.partition(":")
        for t in ([when] if when else ["siang", "malam"]):
            build(name, t == "malam", preview)
