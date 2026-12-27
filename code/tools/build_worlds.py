"""Pabrik dunia 3D: satu resep JSON (worlds/<nama>.json) menjadi latar sinematik.
Pakai: python tools/build_worlds.py <nama ...> [--preview]        (butuh: pip install bpy)
Foto tekstur milik sendiri (opsional): assets/textures/<pasir|tanah|bata|kayu|batu|aspal|logam>.jpg"""
import json, math, sys
from pathlib import Path
import bpy, cv2
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tools"))
import build_locations as B
from engine.plates import PLATE, FOLDER

P, R, box, cyl, rod, ball, mesh, material, paint = B.P, B.R, B.box, B.cyl, B.rod, B.ball, B.mesh, B.material, B.paint
LENS = 1.35
BULBS = [(255, 196, 90), (255, 110, 130), (120, 220, 255), (170, 255, 140), (255, 240, 200), (210, 140, 255)]

# langit: (atas, cakrawala, kuat) | matahari: (arah, kuat, warna) | kabut: (warna, mulai, jarak, maks)
SKIES = {
    "siang":      dict(sky=((60, 140, 236), (196, 232, 250), .9), sun=((-.5, .65, -.5), 3.8, (255, 228, 186)), fog=((200, 230, 248), 14, 60, .5)),
    "senja":      dict(sky=((52, 56, 140), (255, 150, 96), .9), sun=((-.8, .28, -.2), 3.2, (255, 150, 80)), fog=((236, 140, 118), 10, 45, .55)),
    "malam":      dict(sky=((6, 10, 44), (52, 54, 120), .9), sun=((-.4, .7, -.45), .55, (140, 170, 255)), fog=((48, 52, 112), 9, 40, .5)),
    "malam_neon": dict(sky=((24, 12, 80), (150, 60, 150), .9), sun=((-.4, .7, -.45), .5, (170, 150, 255)), fog=((110, 56, 140), 9, 40, .5)),
    "hutan":      dict(sky=((190, 226, 196), (228, 242, 204), 1.0), sun=((.45, .75, -.35), 4.0, (255, 240, 190)), fog=((206, 232, 190), 7, 24, .85)),
    "angkasa":    dict(sky=((3, 3, 14), (28, 18, 66), 1.0), sun=((-.55, .6, -.55), 3.4, (232, 236, 255)), fog=((20, 14, 50), 30, 60, .2)),
}

def photo_or(name, fallback):
    """Pakai foto assets/textures/<name>.jpg bila ada; jika tidak, tekstur prosedural."""
    file = ROOT / "assets/textures" / f"{name}.jpg"
    if not file.is_file():
        return fallback()
    m = material("photo_" + name, (128, 128, 128), rough=.75)
    nt = m.node_tree
    tex, geo, mp = (nt.nodes.new(k) for k in ("ShaderNodeTexImage", "ShaderNodeNewGeometry", "ShaderNodeMapping"))
    tex.image = bpy.data.images.load(str(file))
    tex.projection, tex.projection_blend = "BOX", .25
    mp.inputs["Scale"].default_value = (.6, .6, .6)
    nt.links.new(geo.outputs["Position"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m

def mat(kind):
    make = {
        "pasir": lambda: material("sand", (222, 176, 108), "ground", (170, 122, 70), rough=.95, scale=1.3, bump=1),
        "istana": lambda: material("castle", (226, 178, 104), "ground", (166, 116, 62), rough=.95, scale=2.5, bump=1),
        "tanah": lambda: material("soil", (112, 84, 58), "ground", (62, 46, 34), rough=.9, scale=1.5, bump=1),
        "batu": lambda: material("rock", (130, 134, 130), "ground", (74, 80, 76), rough=.75, scale=2.5, bump=1),
        "bulan": lambda: material("moon", (168, 168, 176), "ground", (92, 92, 104), rough=.98, scale=1.2, bump=1),
        "kayu": lambda: material("timber", (150, 98, 60), "wood", rough=.5),
        "kayu_gelap": lambda: material("timber2", (86, 56, 38), "wood", rough=.45),
        "bata": lambda: material("brick", (168, 84, 60), "bricks_wall", (138, 66, 50), rough=.85, scale=.8, bump=.7),
        "batako": lambda: material("cobble", (138, 108, 88), "bricks", (100, 80, 70), rough=.35, scale=.6, bump=1),
        "logam": lambda: material("iron", (92, 96, 104), "ground", (112, 70, 48), rough=.38, metal=.85, scale=3),
        "daun": lambda: material("leafcore", (58, 100, 46), "ground", (30, 66, 34), rough=.9, scale=2, bump=1),
        "kulit": lambda: material("bark", (112, 84, 52), "ground", (58, 46, 30), rough=1, scale=4, bump=1),
    }[kind]
    return photo_or(kind, make)

def puddles(colour, amount=.5):
    """Tanah basah: genangan licin yang memantulkan lampu, diselingi bagian kasar."""
    m = material("wet%d%d%d%d" % (*colour, int(amount * 100)), colour, "ground",
                 tuple(int(v * .55) for v in colour), rough=.5, scale=1.4, bump=.35)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    geo, noise, ramp = N("ShaderNodeNewGeometry"), N("ShaderNodeTexNoise"), N("ShaderNodeValToRGB")
    noise.inputs["Scale"].default_value = .75
    noise.inputs["Detail"].default_value = 5
    L(geo.outputs["Position"], noise.inputs["Vector"])
    e = ramp.color_ramp.elements
    centre = .36 + .28 * amount
    e[0].position, e[1].position = centre - .025, centre + .025
    e[0].color, e[1].color = (.015, .015, .015, 1), (.55, .55, .55, 1)
    L(noise.outputs["Fac"], ramp.inputs["Fac"])
    L(ramp.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Roughness"])
    bsdf = nt.nodes["Principled BSDF"]
    bump = bsdf.inputs["Normal"].links[0].from_node
    scale = N("ShaderNodeMath")
    scale.operation = "MULTIPLY"
    scale.inputs[1].default_value = .7
    L(ramp.outputs["Color"], scale.inputs[0])
    L(scale.outputs[0], bump.inputs["Strength"])
    return m

def glow(colour, strength):
    return paint(colour, 1, emit=strength)

def lamp(pos, colour, watts, size=.4):
    B.area(pos, (pos[0], 0, pos[2] - .3), watts, colour, size)

def text(string, x, y, z, height, colour=(255, 244, 214), emit=1.2, max_width=None):
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.size, cu.align_x, cu.align_y = string, height, "CENTER", "CENTER"
    cu.offset, cu.extrude = height * .022, .006
    o = bpy.data.objects.new("t", cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(glow(colour, emit))
    o.location = P(x, y, z)
    o.rotation_euler.x = math.pi / 2
    bpy.context.view_layer.update()
    if max_width and o.dimensions.x > max_width:
        o.scale.x = max_width / o.dimensions.x
    return o

def sign(string, x, y, z, w=1.5, h=.5, board=(190, 40, 36), ink=(255, 244, 214), posts=True, bulbs=False):
    box(x, y, z, w, h, .07, paint(board, .45), .03)
    text(string, x, y + h / 2, z - .05, h * .62, ink, 1.1, w * .86)
    if posts:
        for dx in (-w * .4, w * .4):
            rod((x + dx, 0, z + .03), (x + dx, y, z + .03), .03, mat("kayu_gelap"))
    if bulbs:
        for i in range(int(w / .14) + 1):
            for yy in (y - .03, y + h + .03):
                ball(x - w / 2 + i * .14, yy, z - .04, .028, glow((255, 196, 96), 4), sub=1)

def scatter(n, material_, size, x=(-4, 4), z=(2.2, 16), y=0.0, squash=.65, rough=.3, avoid=0.0):
    """Ribuan benda kecil memakai beberapa mesh bersama (hemat memori)."""
    protos = []
    for _ in range(4):
        o = ball(0, -5, 8, 1.0, material_, squash, rough, 1)
        protos.append(o.data)
        bpy.data.objects.remove(o)
    for _ in range(n):
        px, pz = R.uniform(*x), z[0] + (z[1] - z[0]) * R.random() ** 1.6
        if abs(px) < avoid:
            continue
        o = bpy.data.objects.new("k", R.choice(protos))
        bpy.context.collection.objects.link(o)
        r = R.uniform(*size)
        o.location = P(px, y + r * squash * .5, pz)
        o.scale = (r, r, r)
        o.rotation_euler = (R.uniform(-.3, .3), R.uniform(-.3, .3), R.uniform(0, 6.3))

def blades(n, x, z, height=(.12, .4), colour=(92, 140, 56)):
    mats = [material("blade%d%d" % (colour[1], i), tuple(min(255, int(v * k)) for v in colour), rough=.7)
            for i, k in enumerate((.7, 1.0, 1.3))]
    sets = [([], []) for _ in mats]
    for _ in range(n):
        bx, bz = R.uniform(*x), R.uniform(*z)
        verts, faces = sets[R.randrange(3)]
        for _ in range(7):
            h, a = R.uniform(*height), R.uniform(0, 6.3)
            px, pz = bx + R.uniform(-.07, .07), bz + R.uniform(-.07, .07)
            k = len(verts)
            verts += [P(px - .012, 0, pz), P(px + .012, 0, pz),
                      P(px + math.cos(a) * h * .35, h, pz + math.sin(a) * h * .2)]
            faces.append((k, k + 1, k + 2))
    for (verts, faces), m in zip(sets, mats):
        mesh(verts, faces, m)

def leaf_cloud(cx, cy, cz, r, n, size=.09, mats_=None):
    mats_ = mats_ or [material("lc%d" % i, c, rough=.55) for i, c in enumerate([(96, 152, 60), (64, 118, 48), (146, 184, 72)])]
    sets = [([], []) for _ in mats_]
    for _ in range(n):
        d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized()
        c = Vector(P(cx, cy, cz)) + d * r * R.uniform(.55, 1.12)
        u = d.orthogonal().normalized() * size
        v = d.cross(u).normalized() * size * .55
        verts, faces = sets[R.randrange(len(mats_))]
        k = len(verts)
        verts += [c + u, c + v, c - u, c - v]
        faces.append((k, k + 1, k + 2, k + 3))
    for (verts, faces), m in zip(sets, mats_):
        mesh(verts, faces, m)

# ------------------------------------------------------------------ set piece
def sky_detail(colour, scale, low, high, strength, stretch=(1, 1, 2.5)):
    """Campurkan awan atau nebula berbasis noise ke warna langit."""
    nt = bpy.context.scene.world.node_tree
    N, L = nt.nodes.new, nt.links.new
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    socket = bg.inputs["Color"]
    base = socket.links[0].from_socket if socket.links else None
    co, mp, noise, ramp, mix = (N(k) for k in ("ShaderNodeTexCoord", "ShaderNodeMapping", "ShaderNodeTexNoise",
                                               "ShaderNodeValToRGB", "ShaderNodeMix"))
    mp.inputs["Scale"].default_value = stretch
    noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = scale, 9
    noise.inputs["Roughness"].default_value = .62
    L(co.outputs["Generated"], mp.inputs["Vector"])
    L(mp.outputs["Vector"], noise.inputs["Vector"])
    L(noise.outputs["Fac"], ramp.inputs["Fac"])
    e = ramp.color_ramp.elements
    e[0].position, e[1].position = low, high
    e[1].color = (strength,) * 3 + (1,)
    mix.data_type = "RGBA"
    L(ramp.outputs["Color"], mix.inputs["Factor"])
    if base:
        L(base, mix.inputs[6])
    else:
        mix.inputs[6].default_value = socket.default_value
    mix.inputs[7].default_value = B.lin(colour)
    L(mix.outputs[2], socket)

CLOUDS = {"siang": [((255, 255, 255), 2.2, .5, .7, .95)],
          "senja": [((255, 186, 140), 2.0, .48, .7, .9)],
          "malam": [((96, 108, 178), 2.0, .48, .76, .8)],
          "malam_neon": [((232, 120, 190), 1.9, .46, .74, .75), ((70, 90, 210), 3.6, .52, .75, .6)],
          "angkasa": [((92, 56, 170), 1.6, .46, .8, .9), ((40, 130, 190), 3.0, .55, .8, .6)],
          "hutan": []}

def kejauhan(tipe="kota", z=30, n=40, **_):
    """Siluet di kejauhan supaya cakrawala tidak kosong: kota, bukit, atau pohon."""
    for i in range(n):
        x = -22 + 44 * i / n + R.uniform(-.5, .5)
        zz = z + R.uniform(-3, 5)
        if tipe == "kota":
            w, h = R.uniform(.9, 2.0), R.uniform(1.0, 4.2)
            box(x, 0, zz, w, h, .8, paint(R.choice([(40, 38, 70), (58, 46, 80), (34, 44, 66)]), .9), .02)
            cyl(x, h, zz, w * .72, w * .35, paint((90, 46, 54), .9), .02, 4)
            for _ in range(int(h * 2)):
                box(x + R.uniform(-w * .4, w * .4), R.uniform(.3, h - .25), zz - .42, .13, .17, .02,
                    glow(R.choice([(255, 196, 110), (255, 232, 170), (150, 200, 255)]), 3), 0)
        elif tipe == "bukit":
            ball(x, -.4, zz + 6, R.uniform(2.0, 4.5), mat("daun"), R.uniform(.35, .6), .18, 3)
        else:
            rod((x, 0, zz), (x, 1.6, zz), .12, mat("kulit"))
            leaf_cloud(x, R.uniform(2.0, 3.2), zz, R.uniform(.9, 1.6), 240, .24)

def tenda(z=(10, 13, 17), x=3.6, **_):
    for i, zz in enumerate(z):
        for s in (-1, 1):
            colour = [(196, 56, 52), (44, 110, 176), (214, 150, 40)][(i + (s > 0)) % 3]
            cx = s * (x + .5 * i)
            box(cx, 0, zz, 1.7, 1.25, 1.2, paint((70, 46, 44), .8), .05)
            cyl(cx, 1.25, zz, 1.25, .9, paint(colour, .6), .03, 8)
            for k in range(12):
                ball(cx - .85 + k * .155, 1.22, zz - .64, .04, glow(R.choice(BULBS), 4), sub=1)
            lamp((cx, 1.1, zz - 1.0), (255, 180, 110), 30, .3)

def kanopi(n=46, **_):
    """Daun rapat di atas kepala dan pakis di tepi sungai."""
    for i in range(n):
        x, z = R.uniform(-6, 6), R.uniform(5, 19)
        leaf_cloud(x, R.uniform(4.3, 6.4) + abs(x) * -.05, z, R.uniform(.6, 1.3), 300, .12)
    for s in (-1, 1):
        for _ in range(26):
            cx, cz = s * R.uniform(2.0, 4.2), R.uniform(3.6, 18)
            for k in range(8):
                a, h = k * .8 + cx, R.uniform(.25, .6)
                tip = P(cx + math.cos(a) * h, h * .45, cz + math.sin(a) * h * .6)
                mid = Vector(P(cx + math.cos(a) * h * .5, h * .8, cz + math.sin(a) * h * .3))
                side = Vector((-math.sin(a), math.cos(a), 0)) * .07
                mesh([P(cx, 0, cz), mid + side, tip, mid - side], [(0, 1, 2, 3)],
                     material("fern%d" % (k % 2), [(84, 146, 54), (122, 170, 60)][k % 2], rough=.5))

def lampu_gantung(z=(4.6, 7, 10), y=3.3, sag=.5, width=4.0, **_):
    wire = paint((24, 22, 30), .6)
    for row, zz in enumerate(z):
        pts = [(-width + 2 * width * i / 30, y + row * .25 - sag * math.sin(math.pi * i / 30), zz) for i in range(31)]
        for a, b in zip(pts, pts[1:]):
            rod(a, b, .006, wire)
        for px, py, pz in pts[::2]:
            ball(px, py - .07, pz, .05, glow(R.choice(BULBS), 3.2), sub=2)

def bianglala(pos=(0, 15), radius=3.6, **_):
    x, z = pos
    cy = radius + .8
    steel = paint((210, 90, 80), .35, .6)
    for dz in (-.3, .3):
        pts = [(x + radius * math.cos(a), cy + radius * math.sin(a), z + dz) for a in np.linspace(0, 2 * math.pi, 49)]
        for a, b in zip(pts, pts[1:]):
            rod(a, b, .05, steel)
        for s in (-1, 1):
            rod((x + s * radius * .6, 0, z + dz * 3), (x, cy, z + dz), .09, steel)
    for i in range(12):
        a = i * math.pi / 6
        colour = BULBS[i % len(BULBS)]
        ex, ey = x + radius * math.cos(a), cy + radius * math.sin(a)
        rod((x, cy, z), (ex, ey, z), .025, steel)
        for k in np.linspace(.12, 1, 14):
            ball(x + (ex - x) * k, cy + (ey - cy) * k, z - .36, .05, glow(colour, 3.5), sub=1)
        box(ex, ey - .62, z, .55, .42, .5, paint(colour, .35), .12)
        rod((ex, ey, z), (ex, ey - .2, z), .02, steel)
    for a in np.linspace(0, 2 * math.pi, 90, False):
        ball(x + radius * math.cos(a), cy + radius * math.sin(a), z - .36, .055, glow((255, 206, 120), 4), sub=1)
    ball(x, cy, z - .4, .28, glow((255, 210, 120), 6))
    lamp((x, 2.5, z - 2.5), (255, 150, 200), 260, 2)

def kios(pos=(2.0, 6.5), teks="LOKET", warna=(188, 44, 40), isi=True, **_):
    x, z = pos
    wood = mat("kayu")
    for dx in (-.85, .85):
        for dz in (-.45, .45):
            box(x + dx, 0, z + dz, .09, 2.2, .09, mat("kayu_gelap"))
    box(x, 0, z - .35, 1.8, .95, .12, mat("kayu_gelap"), .02)
    for i in range(12):
        box(x - .83 + i * .151, .04, z - .42, .13, .88, .03, wood, .008)
    box(x, .95, z - .38, 1.95, .07, .34, wood, .015)
    box(x, 0, z + .5, 1.8, 2.2, .06, mat("kayu_gelap"), 0)
    cloth = [paint(warna, .7), paint((240, 232, 210), .7)]
    for i in range(12):
        xx = x - .99 + i * .18
        o = box(xx, 2.12, z - .2, .18, .05, 1.0, cloth[i % 2], .015)
        o.rotation_euler.x = math.radians(16)
        cyl(xx, 1.9, z - .68, .09, .07, cloth[i % 2])
    if isi:
        for y in (1.25, 1.68):
            box(x, y, z + .38, 1.7, .04, .2, wood)
            for i in range(11):
                c = R.choice([(214, 76, 60), (60, 134, 170), (240, 184, 60), (90, 150, 84), (236, 228, 210)])
                cyl(x - .75 + i * .15, y + .04, z + .36, .05, R.uniform(.16, .32), paint(c, .15, .2))
        for i in range(5):
            cyl(x - .6 + i * .3, 1.02, z - .35, .07, .17, paint((200, 224, 228), .04, .4))
    sign(teks, x, 2.38, z - .45, 1.7, .48, warna, posts=False, bulbs=True)
    ball(x, 1.95, z - .15, .07, glow((255, 204, 120), 14))
    lamp((x, 1.9, z - .25), (255, 196, 110), 26, .3)

def papan(teks="SELAMAT DATANG", pos=(-1.8, 6.0), y=1.5, lebar=1.5, warna=(236, 228, 206), tinta=(178, 36, 30), lampu=False, **_):
    words = teks.split("|")
    for i, w in enumerate(words):
        sign(w, pos[0], y + (len(words) - 1 - i) * .52, pos[1], lebar, .46, warna if i % 2 == 0 else (190, 40, 36),
             tinta if i % 2 == 0 else (255, 244, 214), posts=i == len(words) - 1, bulbs=lampu)

def istana(pos=(0, 13), s=1.0, **_):
    x, z = pos
    stone = mat("istana")
    door, dark = glow((255, 170, 70), 2.2), paint((70, 40, 22), .9)
    def tower(tx, tz, r, h):
        cyl(tx, 0, tz, r, h, stone, r * .93, 40)
        cyl(tx, h, tz, r * 1.14, .18 * s, stone, r * 1.14, 40)
        for i in range(12):
            a = i * math.pi / 6
            box(tx + r * 1.04 * math.cos(a), h + .18 * s, tz + r * 1.04 * math.sin(a), .16 * s, .2 * s, .16 * s, stone, .02)
        cyl(tx, h + .18 * s, tz, r * .98, r * 2.0, stone, .02, 40)
        for k in range(3):
            wy = h * (.3 + .24 * k)
            box(tx, wy, tz - r * .97, r * .28, r * .55, .08, dark, .06)
        rod((tx, h + r * 2.1, tz), (tx, h + r * 2.1 + .5 * s, tz), .015, dark)
        fy = h + r * 2.1 + .5 * s
        mesh([P(tx, fy, tz), P(tx + .42 * s, fy - .1 * s, tz), P(tx, fy - .2 * s, tz)], [(0, 1, 2)], paint(R.choice(BULBS), .6))
    for dx, h, r, dz in ((-3.3, 3.0, .62, 0), (3.3, 3.0, .62, 0), (-1.65, 3.9, .55, .7), (1.65, 3.9, .55, .7), (0, 5.2, .7, 1.6)):
        tower(x + dx * s, z + dz * s, r * s, h * s)
    for dx in (-1.95, 1.95):
        box(x + dx * s, 0, z + .2, 2.2 * s, 2.1 * s, .7 * s, stone, .05)
    box(x, 1.95 * s, z + .2, 1.9 * s, .9 * s, .7 * s, stone, .05)
    box(x, 0, z + .5, 1.8 * s, 2.0 * s, .1, door, 0)
    for i in range(9):
        a = math.pi * i / 8
        box(x - .9 * s * math.cos(a), 1.45 * s + .62 * s * math.sin(a), z - .18, .34 * s, .24 * s, .2, stone, .03)
    for i in range(26):
        box(x - 3.0 * s + i * .24 * s, (2.85 if abs(i - 12.5) < 4 else 2.1) * s, z - .1, .14 * s, .2 * s, .3, stone, .02)
    for _ in range(900):                                      # butiran dan bata menonjol
        box(x + R.uniform(-2.9, 2.9) * s, R.uniform(.05, 1.9) * s, z - .17, R.uniform(.05, .14), R.uniform(.03, .07), .04, stone, 0)
    lamp((x, 1.4 * s, z - .8), (255, 176, 90), 80, 1)

def laut(z=20, **_):
    water = material("sea", (30, 150, 180), "ground", (20, 108, 156), rough=.08, scale=.6, bump=1)
    box(0, -.12, z + 30, 90, .1, 60, water, 0)
    foam = glow((244, 252, 255), .5)
    for _ in range(420):
        ball(R.uniform(-14, 14), -.01, z + R.uniform(0, 14) ** 1.0, R.uniform(.05, .2), foam, .12, .3, 1)

def palem(pos=(-4, 9), s=1.0, **_):
    x, z = pos
    lean = .6 if x < 0 else -.6
    pts = [(x + lean * (t ** 2), 3.6 * s * t, z) for t in np.linspace(0, 1, 9)]
    for a, b in zip(pts, pts[1:]):
        rod(a, b, .12 * s, mat("kulit"))
    tx, ty, tz = pts[-1]
    greens = [material("palm%d" % i, c, rough=.5) for i, c in enumerate([(70, 134, 56), (108, 164, 62)])]
    for k in range(9):
        a = k * 2 * math.pi / 9
        for j in range(1, 16):
            t = j / 15
            px, pz = tx + math.cos(a) * 1.7 * s * t, tz + math.sin(a) * 1.2 * s * t
            py = ty + .7 * s * math.sin(t * math.pi * .75) - .5 * s * t * t
            w = .34 * s * (1 - t * .6)
            side = Vector((-math.sin(a), math.cos(a), 0)) * w
            base = Vector(P(px, py, pz))
            tip = base + Vector((math.cos(a), math.sin(a), -.2)) * .24 * s
            for sgn in (-1, 1):
                mesh([base, base + side * sgn - Vector((0, 0, .08)), tip], [(0, 1, 2)], greens[k % 2])
    for k in range(3):
        ball(tx + R.uniform(-.15, .15), ty - .18, tz + R.uniform(-.15, .15), .12 * s, mat("kayu_gelap"))

def ember(pos=(-1.3, 4.8), **_):
    x, z = pos
    red = paint((210, 46, 40), .25)
    cyl(x, 0, z, .14, .28, red, .2)
    rod((x - .19, .27, z), (x, .48, z), .012, paint((230, 230, 232), .2, 1))
    rod((x, .48, z), (x + .19, .27, z), .012, paint((230, 230, 232), .2, 1))
    rod((x + .34, .02, z + .1), (x + .5, .6, z + .1), .022, paint((240, 196, 40), .3))

def rel(x=.9, **_):
    iron, sleeper = paint((150, 150, 158), .18, 1), mat("kayu_gelap")
    for dx in (-.55, .55):
        box(x + dx, .09, 22, .07, .1, 44, iron, .01)
    for i in range(90):
        box(x, .0, 1.6 + i * .42, 1.65, .09, .2, sleeper, .015)
    scatter(2600, mat("batu"), (.025, .075), (x - 1.0, x + 1.0), (1.8, 20), .0, .7, .35)

def peron(x=-2.4, teks="PERON 1", jadwal="KERETA MALAM", **_):
    box(x - .6, 0, 20, 2.6, .34, 44, mat("batako"), .02)
    box(x + .72, .3, 20, .14, .06, 44, paint((228, 184, 40), .5), .01)
    iron = paint((40, 70, 62), .35, .8)
    for i, z in enumerate(np.arange(4.4, 30, 3.0)):
        cyl(x + .15, .34, z, .09, 2.75, iron, .07)
        for dz in (-.3, .3):
            rod((x + .15, 2.5, z), (x + .15, 3.05, z + dz), .03, iron)
        if i < 6:
            ball(x + .45, 2.6, z, .13, glow((255, 200, 110), 9), .7)
            lamp((x + .45, 2.45, z), (255, 188, 100), 45, .25)
    for i in range(70):                                        # atap seng bergelombang
        box(x - .55, 3.12 + (i % 2) * .035, 3.0 + i * .4, 2.4, .04, .42, mat("logam"), .008)
    box(x - 1.85, .34, 20, .25, 2.8, 44, mat("bata"), 0)
    box(x + .15, 1.95, 7.3, 1.5, .62, .12, paint((24, 24, 30), .4), .02)
    text(jadwal, x + .15, 2.37, 7.22, .17, (255, 204, 60), 4, 1.34)
    text(teks, x + .15, 2.1, 7.22, .15, (240, 240, 232), 3, 1.34)
    for z in (5.8, 11.8):
        box(x - 1.0, .72, z, .5, .07, 1.5, mat("kayu"), .02)
        box(x - 1.22, .8, z, .07, .5, 1.5, mat("kayu"), .02)
        for dz in (-.6, .6):
            box(x - 1.0, .34, z + dz, .4, .4, .07, iron)
    for k, z in enumerate((5.0, 6.6, 9.2)):
        box(x - 1.68, 1.35, z, .03, .75, .55, paint([(236, 200, 60), (232, 228, 214), (200, 60, 50)][k], .8), 0)

def lokomotif(pos=(.9, 17), **_):
    x, z = pos
    body, trim = paint((34, 48, 44), .25, .8), paint((200, 160, 70), .25, 1)
    o = cyl(x, -.05, z, .7, 2.6, body, .7, 40)          # titik pusat silinder ada di tengah
    o.rotation_euler.x = -math.pi / 2
    box(x, .35, z + 1.2, 1.5, .4, 3.0, paint((150, 34, 30), .4), .04)
    box(x, .75, z + 2.9, 1.7, 1.9, 1.2, body, .08)
    cyl(x, 1.65, z + .4, .16, .75, body, .26)
    cyl(x, 1.7, z + 1.4, .28, .3, trim, .2)
    for dx in (-.72, .72):
        for dz in (.3, 1.3, 2.3):
            o = cyl(x + dx, .42, z + dz, .4, .12, paint((24, 24, 26), .4, .7))
            o.rotation_euler.y = math.pi / 2
    ball(x, 1.85, z - .05, .15, glow((255, 240, 190), 40))
    lamp((x, 1.5, z - 1.2), (255, 226, 170), 90, .4)

def bintang(n=900, **_):
    for _ in range(n):
        x, y = R.uniform(-45, 45), R.uniform(1.5, 40)
        ball(x, y, 70 + R.uniform(-4, 4), R.uniform(.02, .085) ** 1.0,
             glow(R.choice([(255, 255, 255), (190, 210, 255), (255, 226, 190)]), R.uniform(2, 9)), sub=1)

def bumi(pos=(-5.2, 30), y=13.5, radius=3.0, **_):
    m = material("earth", (36, 96, 188), "plain")
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    co = N("ShaderNodeTexCoord")
    bsdf = nt.nodes["Principled BSDF"]
    def layer(scale, lo, hi, a, b):
        n, r = N("ShaderNodeTexNoise"), N("ShaderNodeValToRGB")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = 9
        L(co.outputs["Object"], n.inputs["Vector"])
        e = r.color_ramp.elements
        e[0].position, e[1].position, e[0].color, e[1].color = lo, hi, a, b
        L(n.outputs["Fac"], r.inputs["Fac"])
        return r.outputs["Color"]
    land = layer(.55, .5, .53, B.lin((30, 90, 180)), B.lin((88, 140, 70)))
    cloud = layer(.9, .5, .72, (0, 0, 0, 1), (.9, .9, .9, 1))
    mix = N("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "ADD"
    mix.inputs["Factor"].default_value = 1
    L(land, mix.inputs[6]); L(cloud, mix.inputs[7])
    L(mix.outputs[2], bsdf.inputs["Base Color"])
    L(mix.outputs[2], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = .18
    ball(pos[0], y, pos[1], radius, m, sub=5)

def batuan(n=40, **_):
    for _ in range(n):
        s = R.choice([-1, 1])
        x, z = s * R.uniform(1.8, 7), R.uniform(3.8, 22)
        ball(x, .05, z, R.uniform(.12, .55), mat("batu"), .7, .28, 2)
    for _ in range(26):                                        # kawah
        x, z, r = R.uniform(-7, 7), R.uniform(3, 22), R.uniform(.3, 1.1)
        for a in np.linspace(0, 2 * math.pi, 22, False):
            ball(x + r * math.cos(a), 0, z + r * math.sin(a), r * R.uniform(.14, .22), mat("bulan"), .4, .25, 1)

def ufo(pos=(-3.6, 11), **_):
    x, z = pos
    ball(x, 1.25, z, 1.2, paint((180, 190, 204), .18, .95), .24, 0, 4)
    ball(x, 1.45, z, .55, glow((90, 255, 180), 1.6), .75)
    for a in np.linspace(0, 2 * math.pi, 14, False):
        ball(x + 1.14 * math.cos(a), 1.23, z + 1.14 * math.sin(a), .07, glow(R.choice(BULBS), 12), sub=1)
    for a in (0, 2.1, 4.2):
        rod((x + .6 * math.cos(a), 1.1, z + .6 * math.sin(a)), (x + math.cos(a), 0, z + math.sin(a)), .045, mat("logam"))
    lamp((x, .9, z), (110, 255, 190), 60, .8)

def pepohonan(n=26, **_):
    trunk = mat("kulit")
    for i in range(n):
        s = -1 if i % 2 else 1
        z = 5.0 + (i // 2) * 1.7 + R.uniform(-.6, .6)
        x = s * R.uniform(1.9, 5.5)
        r = R.uniform(.16, .36)
        lean = R.uniform(-.25, .25)
        cyl(x, 0, z, r * 1.25, .5, trunk, r, 20)
        rod((x, .4, z), (x + lean, 6.5, z), r, trunk)
        for k in range(5):                                     # akar
            a = k * 1.26 + i
            rod((x, .25, z), (x + math.cos(a) * r * 3, 0, z + math.sin(a) * r * 3), r * .3, trunk)
        leaf_cloud(x + lean * .6, R.uniform(3.8, 5.6), z - .2, R.uniform(.8, 1.5), 420, .11)
        for _ in range(3):                                     # sulur menggantung
            vx, vz, top = x + R.uniform(-1, 1), z + R.uniform(-.5, .2), R.uniform(3.6, 5)
            rod((vx, top, vz), (vx + R.uniform(-.15, .15), top - R.uniform(1, 2.2), vz), .012, mat("daun"))
            for j in range(8):
                leaf_cloud(vx, top - j * .22, vz, .09, 7, .06)
    for x in np.arange(-11, 12, 1.5):
        z = R.uniform(21, 27)
        rod((x, 0, z), (x + R.uniform(-.3, .3), 8, z), R.uniform(.15, .3), trunk)
        leaf_cloud(x, R.uniform(3.5, 6), z, 1.7, 260, .26)

def semak(x=1.6, z=(3.4, 18), **_):
    for s in (-1, 1):
        lo, hi = sorted((s * x, s * (x + 3.0)))
        blades(420, (lo, hi), z, (.14, .5))
        for _ in range(34):
            leaf_cloud(s * R.uniform(x + .1, x + 2.6), R.uniform(.05, .3), R.uniform(*z), R.uniform(.18, .42), 90, .06)

def daun_jatuh(n=260, **_):
    for c in ((222, 180, 50), (168, 110, 40), (120, 160, 50)):
        m = material("fall%d%d" % c[:2], c, rough=.5)
        for _ in range(n // 3):
            x, z, a, s = R.uniform(-3, 3), R.uniform(2.4, 14), R.uniform(0, 6.3), R.uniform(.03, .08)
            mesh([P(x + math.cos(a + k) * s * (1 if k in (0, 3.14) else .5), .012, z + math.sin(a + k) * s) for k in (0, 1.57, 3.14, 4.71)],
                 [(0, 1, 2, 3)], m)

def rumah(n=5, **_):
    cols = [((222, 196, 130), (150, 78, 66)), ((150, 178, 190), (78, 88, 110)), ((206, 128, 104), (110, 66, 62)), ((176, 190, 140), (100, 84, 70))]
    for i, z in enumerate((9, 13.6, 18.4, 23.5, 29)[:n]):
        for k, x in enumerate((-5.4, 5.4)):
            B.house(x, z + k * 1.4, *cols[(i + k * 2) % 4])
            box(x + (1.33 if x < 0 else -1.33), 1.0, z + k * 1.4 - .1, .04, .66, .56, glow((255, 196, 100), 3.5), 0)

def tiang(x=2.5, z=(5.5, 11, 18), **_):
    iron = paint((50, 56, 66), .35, .8)
    for zz in z:
        rod((x, 0, zz), (x, 3.1, zz), .05, iron)
        ball(x, 3.2, zz, .15, glow((255, 214, 140), 12))
        lamp((x - .2, 2.9, zz), (255, 196, 110), 90, .3)

PIECES = {f.__name__: f for f in (lampu_gantung, bianglala, kios, papan, istana, laut, palem, ember, rel, peron,
                                  lokomotif, kejauhan, tenda, kanopi, bintang, bumi, batuan, ufo, pepohonan, semak, daun_jatuh, rumah, tiang)}

# ------------------------------------------------------------------ tanah
def ground(kind):
    if kind == "pasir":
        box(0, -.2, 8, 80, .2, 24, mat("pasir"), 0)          # berhenti di z=20 agar laut terlihat
        scatter(2400, mat("pasir"), (.012, .045), (-7, 7), (2.0, 17))
        scatter(130, mat("batu"), (.03, .09), (-6, 6), (2.6, 16), avoid=.5)
        scatter(160, paint((246, 232, 220), .5), (.025, .065), (-5, 5), (2.4, 14))
        scatter(70, paint((236, 160, 170), .5), (.025, .055), (-5, 5), (2.4, 14))
    elif kind == "bulan":
        box(0, -.2, 20, 80, .2, 60, mat("bulan"), 0)
        scatter(3200, mat("bulan"), (.012, .06), (-8, 8), (2.0, 20), squash=.6)
    elif kind == "sungai":
        water = material("river", (24, 66, 48), "plain", rough=.035)
        if not water.node_tree.nodes.get("ripple"):
            nt = water.node_tree
            n, b, g = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeBump"), nt.nodes.new("ShaderNodeNewGeometry")
            n.name = "ripple"
            n.inputs["Scale"].default_value = 2.2
            b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = .25, .12
            nt.links.new(g.outputs["Position"], n.inputs["Vector"])
            nt.links.new(n.outputs["Fac"], b.inputs["Height"])
            nt.links.new(b.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
        box(0, -.2, 20, 80, .2, 60, water, 0)
        for s in (-1, 1):
            box(s * 9, -.15, 20, 13, .2, 60, mat("tanah"), .05)
            for _ in range(90):
                ball(s * R.uniform(1.7, 2.9), R.uniform(0, .05), R.uniform(2.4, 20), R.uniform(.07, .3), mat("batu"), .6, .25, 2)
    else:
        colours = {"basah_tanah": (104, 78, 56), "basah_aspal": (66, 66, 78), "basah_bata": (120, 92, 80), "tanah": (128, 100, 70)}
        floor = mat("tanah") if kind == "tanah" else puddles(colours.get(kind, (90, 74, 62)), .52)
        box(0, -.2, 20, 80, .2, 60, floor, 0)
        scatter(1500, mat("batu"), (.01, .05), (-6, 6), (2.0, 18))
        scatter(90, paint((200, 150, 60), .4, .5), (.015, .03), (-4, 4), (2.4, 12))

# ------------------------------------------------------------------ render
def post(raw, depth, look, height_px):
    """Kabut berdasarkan jarak, pendar lampu, dan sedikit kontras warna."""
    img = raw.astype(np.float32) / 255
    colour, start, span, most = look["fog"]
    d = cv2.resize(depth, (img.shape[1], img.shape[0]), interpolation=cv2.INTER_LINEAR)
    amount = (np.clip((d - start) / span, 0, 1) * most * (d < 55))[..., None]
    fog = np.array(colour[::-1], np.float32) / 255
    img = img * (1 - amount) + fog * amount
    bright = img * np.clip((img.max(2, keepdims=True) - .72) / .28, 0, 1)
    w = img.shape[1]
    halo = sum(cv2.GaussianBlur(bright, (0, 0), w * k) * s for k, s in ((.006, .55), (.022, .45), (.07, .3)))
    img = 1 - (1 - img) * (1 - np.clip(halo, 0, .92))
    img = np.clip((img - .5) * 1.06 + .5, 0, 1)
    return (img * 255).astype(np.uint8)

def build(name, preview=False):
    spec = json.loads((ROOT / "worlds" / f"{name}.json").read_text(encoding="utf-8"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    B.MATS.clear()
    R.seed(spec.get("seed", 7))
    look = dict(SKIES[spec.get("langit", "siang")])
    ground(spec.get("tanah", "tanah"))
    for item in spec.get("benda", []):
        PIECES[item["jenis"]](**{k: v for k, v in item.items() if k != "jenis"})
    top, horizon, strength = look["sky"]
    B.world(top, horizon, strength)
    for cloud in CLOUDS[spec.get("langit", "siang")]:
        sky_detail(*cloud)
    direction, power, colour = look["sun"]
    B.sun(direction, power, colour, 3)
    B.area((1.5, 2.6, .2), (0, .8, 6), spec.get("isi_cahaya", 35), (214, 226, 255), 2.5)

    scene = bpy.context.scene
    PLATE["lens"] = LENS
    B.camera(PLATE["w"])
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 8 if preview else 20
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.cycles.sample_clamp_indirect = 6
    scene.render.resolution_x, scene.render.resolution_y = PLATE["w"], PLATE["h"]
    scene.render.resolution_percentage = 40 if preview else 85
    scene.view_settings.view_transform = "ACES 2.0"            # ACES tone mapping
    scene.view_settings.exposure = spec.get("terang", .3) + .65
    scene.render.image_settings.file_format = "PNG"
    raw_path = str(Path("/tmp") / f"world_{name}.png")
    scene.render.filepath = raw_path
    bpy.ops.render.render(write_still=True)

    depth = B.depth_map(3)
    FOLDER.mkdir(parents=True, exist_ok=True)
    stem = f"{name}_{spec.get('waktu', 'siang')}"
    final = post(cv2.imread(raw_path), depth, look, PLATE["h"])
    cv2.imwrite(str(FOLDER / f"{stem}.jpg"), final, [cv2.IMWRITE_JPEG_QUALITY, 92])
    meta = {"lens": LENS, "reflect": spec.get("pantulan", 0), "weather": spec.get("cuaca"), "dof": spec.get("dof", .45),
            "fog": [look["fog"][0], look["fog"][1], look["fog"][2], look["fog"][3]],
            "tint": spec.get("warna_tokoh", [1, 1, 1]), "rim": spec.get("warna_tepi", [255, 226, 170])}
    np.savez_compressed(FOLDER / f"{stem}.npz", depth_mm=np.clip(depth * 800, 0, 65535).astype(np.uint16),
                        meta=np.array(json.dumps(meta)))
    print("OK", stem, flush=True)

if __name__ == "__main__":
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    for n in names or sorted(p.stem for p in (ROOT / "worlds").glob("*.json")):
        build(n, "--preview" in sys.argv)
