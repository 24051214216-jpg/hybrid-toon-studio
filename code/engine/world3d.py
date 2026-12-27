"""Lingkungan 3D low-poly murni Python (NumPy + OpenCV). Satuan meter, Y ke atas, Z ke depan."""
import math, random
import numpy as np
import cv2
from PIL import Image

LIGHT = np.array([-.45, .8, -.4]); LIGHT /= np.linalg.norm(LIGHT)

def quad(pts, colour, flat=False): return {"p": np.array(pts, float), "c": colour, "flat": flat}
def floor(x0, x1, z0, z1, c, y=0.0): return quad([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]], c, True)
def wall_z(x0, x1, y0, y1, z, c): return quad([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]], c, True)
def wall_x(x, y0, y1, z0, z1, c): return quad([[x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0]], c, True)

def box(cx, cz, w, h, d, c, y=0.0):
    x0,x1,z0,z1,y1 = cx-w/2, cx+w/2, cz-d/2, cz+d/2, y+h
    faces = [((0,0,-1), wall_z(x0,x1,y,y1,z0,c)), ((0,0,1), wall_z(x0,x1,y,y1,z1,c)),
             ((-1,0,0), wall_x(x0,y,y1,z0,z1,c)), ((1,0,0), wall_x(x1,y,y1,z0,z1,c)),
             ((0,1,0), floor(x0,x1,z0,z1,c,y1))]
    for n, f in faces:
        f["n"] = np.array(n, float); f["flat"] = False
    return [f for _, f in faces]

def disc(x, y, z, r, c): return {"disc": np.array([x,y,z], float), "r": r, "c": c}
def flatten(parts):
    for p in parts:
        yield from (flatten(p) if isinstance(p, list) else [p])

def obj(z, *parts): return {"z": z, "faces": list(flatten(parts))}

def desk(x, z, top=(176,126,80)):
    legs = [box(x+dx, z+dz, .07, .68, .07, (80,70,70)) for dx in (-.45,.45) for dz in (-.22,.22)]
    return obj(z, *legs, box(x, z, 1.05, .08, .6, top, .68))

def tree(x, z):
    g = (78,145,88)
    return obj(z, box(x, z, .25, 1.6, .25, (112,78,58)), disc(x,2.2,z,.95,g),
               disc(x-.5,1.9,z,.6,g), disc(x+.45,2.5,z,.65,(95,165,95)))

def room(wall, ground, w=4.0, depth=9.0, h=3.6):
    shell = [floor(-w,w,-3,depth,ground), wall_z(-w,w,0,h,depth,wall),
             wall_x(-w,0,h,-3,depth,wall), wall_x(w,0,h,-3,depth,wall)]
    shell += [wall_z(-w,w,0,.18,depth-.01,(90,70,70))]
    return shell

def window(x, y, z, w=1.4, h=1.2):
    return [wall_z(x-w/2-.08,x+w/2+.08,y-.08,y+h+.08,z,(245,240,230)),
            wall_z(x-w/2,x+w/2,y,y+h,z-.01,(150,205,240)),
            wall_z(x-.04,x+.04,y,y+h,z-.02,(245,240,230))]

def posters(z, y=2.0):
    out = []
    for x, c in ((-3.0,(230,90,90)), (3.1,(90,160,220)), (1.55,(240,190,60))):
        out += [wall_z(x-.35,x+.35,y,y+.85,z,(250,245,235)), wall_z(x-.28,x+.28,y+.08,y+.77,z-.005,c)]
    return out

def classroom():
    shell = room((235,214,165), (170,130,95))
    shell += [wall_z(-2.3,1.1,1.1,2.7,8.98,(120,85,60)), wall_z(-2.2,1.0,1.2,2.6,8.97,(50,105,80))]
    shell += window(2.6,1.4,8.98)
    shell += posters(8.975, 2.9) + [wall_z(-4,4,0,1.0,8.985,(150,190,170))]
    objs = [desk(x,z) for x in (-1.55,1.55) for z in (4.4,6.2)] + [desk(-.5,7.6,(140,95,65))]
    return shell, objs, {"sky": (235,230,215)}

def bedroom():
    shell = room((150,185,215), (150,108,82), 3.4, 8.0)
    shell += window(-1.2,1.3,7.98,1.6,1.4) + [floor(-1.6,1.6,2.4,5.6,(205,95,100),.005)]
    bed = obj(6.0, box(1.65,6.0,1.8,.45,2.6,(125,85,65)), box(1.65,5.9,1.7,.25,2.3,(90,120,190),.45),
              box(1.65,7.0,1.2,.2,.5,(245,245,250),.7))
    shelf = obj(6.8, box(-1.9,6.8,.9,2.2,.5,(140,95,65)),
                [box(-2.2+i*.15,6.5,.11,.4,.1,c,1.3) for i,c in enumerate([(210,80,70),(80,150,110),(230,180,60),(90,110,190)])])
    return shell, [bed, shelf], {"sky": (210,220,235)}

def cafe():
    shell = room((225,120,95), (225,215,200), 4.2, 9.0)
    shell += [floor(x, x+1, z, z+1, (185,70,70), .003) for x in range(-4,4) for z in range(-2,8) if (x+z) % 2]
    shell += window(-2.3,1.5,8.98,2.0,1.3) + window(2.3,1.5,8.98,2.0,1.3)
    counter = obj(7.6, box(0,7.6,2.8,1.05,.6,(120,80,70)), box(0,7.55,3.0,.1,.75,(240,230,210),1.05))
    tables = [obj(z, box(x,z,.14,.72,.14,(80,80,90)), box(x,z,1.0,.08,1.0,(245,240,230),.72),
                  box(x+(.8 if x<0 else -.8),z,.45,.45,.45,(200,60,60))) for x in (-1.75,1.75) for z in (4.6,6.4)]
    return shell, tables + [counter], {"sky": (240,220,200)}

def street():
    r = random.Random(4)
    shell = [floor(-30,30,-4,60,(160,150,140)), floor(-2.6,2.6,-4,60,(85,85,98),.003)]
    shell += [floor(-.07,.07,z,z+1.2,(245,225,120),.006) for z in range(-2,50,3)]
    objs = []
    for z in range(4,40,5):
        for side in (-1,1):
            h = r.uniform(3,7); c = r.choice([(205,120,100),(120,150,185),(215,185,120),(145,125,170)])
            x = side*6
            wins = [wall_x(x-side*1.51, y, y+.7, z+dz, z+dz+.8, (255,232,160))
                    for y in np.arange(.9,h-.9,1.3) for dz in (-1.5,.4)]
            objs.append(obj(z, box(x,z,3,h,4,c), wins))
        objs.append(obj(z+2.5, box(-3.2,z+2.5,.12,2.8,.12,(70,70,80)), disc(-3.2,2.9,z+2.5,.22,(255,240,170))))
    return shell, objs, {"sky": (115,180,230), "horizon": (250,215,175), "fog": (225,200,185)}

def park():
    r = random.Random(7)
    shell = [floor(-40,40,-4,60,(125,175,90)), floor(-1.6,1.6,-4,60,(215,190,145),.003)]
    objs = [tree(s*r.uniform(3,6), z+r.uniform(-1,1)) for z in range(4,36,4) for s in (-1,1)]
    bench = obj(6, box(2.4,6,1.6,.1,.5,(160,100,60),.45), box(2.4,6.25,1.6,.5,.08,(160,100,60),.6),
                box(1.75,6,.1,.45,.4,(60,60,70)), box(3.05,6,.1,.45,.4,(60,60,70)))
    return shell, objs + [bench], {"sky": (100,175,235), "horizon": (215,235,245), "fog": (190,215,215)}

def space():
    r = random.Random(9)
    shell = [floor(x-.02,x+.02,-3,40,(90,90,230)) for x in range(-10,11,2)]
    shell += [floor(-10,10,z,z+.05,(235,90,200)) for z in range(-2,40,2)]
    stars = [obj(z, disc(r.uniform(-14,14), r.uniform(.5,12), z, r.uniform(.02,.08), (255,255,255)))
             for z in (r.uniform(12,40) for _ in range(160))]
    planet = obj(30, disc(-5,7,30,2.4,(240,150,100)), disc(-5.6,7.5,29.9,1.3,(250,180,125)))
    return shell, stars + [planet], {"sky": (12,8,35), "horizon": (60,25,85), "fog": (50,25,80)}

WORLDS = {"classroom": classroom, "bedroom": bedroom, "cafe": cafe,
          "street": street, "park": park, "space": space}

class Camera:
    def __init__(self, size, state):
        self.w, self.h = size
        self.pos = np.array([state["x"], state["y"], state["z"]], float)
        a = math.radians(state["yaw"])
        self.rot = np.array([[math.cos(a),0,-math.sin(a)],[0,1,0],[math.sin(a),0,math.cos(a)]])
        self.f = self.w * state["lens"]
        self.horizon = self.h * .47

    def view(self, pts): return (pts - self.pos) @ self.rot.T

    def screen(self, v):
        return np.stack([self.w/2 + self.f*v[...,0]/v[...,2], self.horizon - self.f*v[...,1]/v[...,2]], -1)

def clip_near(v, near=.15):
    out = []
    for a, b in zip(v, np.roll(v, -1, 0)):
        if a[2] >= near: out.append(a)
        if (a[2] >= near) != (b[2] >= near):
            out.append(a + (b-a) * (near-a[2]) / (b[2]-a[2]))
    return np.array(out)

def split_floor(f, step=3.0):
    p = f["p"]
    z0, z1 = p[0,2], p[2,2]
    if z1 - z0 <= step:
        return [f]
    cuts = list(np.arange(z0, z1, step)) + [z1]
    return [floor(p[0,0], p[1,0], a, b, f["c"], p[0,1]) for a, b in zip(cuts, cuts[1:])]

class World:
    def __init__(self, name):
        if name not in WORLDS:
            raise KeyError(f"World '{name}' tidak ada. Pilihan: {', '.join(WORLDS)}")
        self.shell, self.objects, self.env = WORLDS[name]()
        if "fog" in self.env:                # potong lantai panjang agar kabut dihitung per jarak
            self.shell = [part for f in self.shell for part in split_floor(f)]

    def shade(self, colour, depth, normal=None):
        c = np.array(colour, float)
        if normal is not None:
            c = c * (.68 + .4 * max(0, float(normal @ LIGHT)))
        if "fog" in self.env:
            k = min(.8, max(0, (depth - 8) / 35))
            c = c*(1-k) + np.array(self.env["fog"]) * k
        return tuple(int(min(255, v)) for v in c)

    def face(self, img, cam, f):
        if "disc" in f:
            v = cam.view(f["disc"])
            if v[2] > .3:
                p = cam.screen(v)
                cv2.circle(img, (int(p[0]), int(p[1])), max(1, int(cam.f*f["r"]/v[2])),
                           self.shade(f["c"], v[2]), -1, cv2.LINE_AA)
            return
        n = f.get("n")
        if n is not None and n @ (cam.pos - f["p"].mean(0)) <= 0:
            return                                    # sisi belakang box
        v = clip_near(cam.view(f["p"]))
        if len(v) < 3:
            return
        pts = np.clip(cam.screen(v), -30000, 30000)
        colour = self.shade(f["c"], v[:,2].mean(), None if f["flat"] else n)
        cv2.fillConvexPoly(img, np.round(pts).astype(np.int32), colour, cv2.LINE_AA)

    def depth_of(self, cam, o):
        first = o["faces"][0]
        x = first["disc"][0] if "disc" in first else first["p"][:,0].mean()
        return cam.view(np.array([x, 0, o["z"]], float))[2]

    def backdrop(self, cam):
        sky = np.array(self.env["sky"], float)
        low = np.array(self.env.get("horizon", self.env["sky"]), float)
        t = np.clip(np.arange(cam.h) / cam.horizon, 0, 1)[:, None]
        img = np.repeat((sky*(1-t) + low*t)[:, None, :], cam.w, 1).astype(np.uint8)
        for f in self.shell:
            self.face(img, cam, f)
        small = np.random.default_rng(5).normal(0, 1, (cam.h // 24 + 1, cam.w // 24 + 1)).astype(np.float32)
        tex = cv2.resize(small, (cam.w, cam.h), interpolation=cv2.INTER_CUBIC)
        light = 1.09 - .2 * np.linspace(0, 1, cam.w)[None, :] + .009 * tex
        return np.clip(img * light[..., None], 0, 255).astype(np.uint8)

    def ground_shadow(self, img, cam, o):
        pts = [f["p"] for f in o["faces"] if "p" in f and not f["flat"]]
        if not pts:
            return
        p = np.concatenate(pts)
        x0, z0, x1, z1 = p[:,0].min(), p[:,2].min(), p[:,0].max(), p[:,2].max()
        v = clip_near(cam.view(np.array([[x0,0,z0],[x1+.25,0,z0],[x1+.25,0,z1+.2],[x0,0,z1+.2]])))
        if len(v) < 3:
            return
        q = np.round(np.clip(cam.screen(v), -3000, 6000)).astype(np.int32)
        bx, by, bw, bh = cv2.boundingRect(q)
        r = max(3, int(cam.w * .02)) | 1
        x0, y0 = max(0, bx - r), max(0, by - r)
        x1, y1 = min(cam.w, bx + bw + r), min(cam.h, by + bh + r)
        if x1 <= x0 or y1 <= y0:
            return
        mask = np.zeros((y1 - y0, x1 - x0), np.float32)
        cv2.fillConvexPoly(mask, q - (x0, y0), .32, cv2.LINE_AA)
        mask = cv2.GaussianBlur(mask, (r, r), 0)
        roi = img[y0:y1, x0:x1]
        roi[:] = (roi * (1 - mask[..., None])).astype(np.uint8)

    def draw_objects(self, img, cam, near, far):
        """Gambar objek dengan kedalaman near <= d < far, dari yang paling jauh."""
        items = sorted(((self.depth_of(cam, o), i) for i, o in enumerate(self.objects)), reverse=True)
        for d, i in items:
            if near <= d < far:
                self.ground_shadow(img, cam, self.objects[i])
                faces = self.objects[i]["faces"]
                key = lambda f: -np.linalg.norm((f["disc"] if "disc" in f else f["p"].mean(0)) - cam.pos)
                # jendela/detail (flat) digambar setelah sisi box
                solid = sorted([f for f in faces if not f.get("flat")], key=key)
                for f in solid + [f for f in faces if f.get("flat")]:
                    self.face(img, cam, f)
