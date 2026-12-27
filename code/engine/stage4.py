"""Renderer 2.5D murni Python (tanpa Blender): rig cutout, parallax, kamera, efek, H.264."""
import bisect, json, math, shutil, subprocess, wave
from functools import lru_cache
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFilter
from animation.keyframes import sample_keyframes
from engine.world3d import World, Camera
from engine import extras, plates, weather, motion, props

ROOT = Path(__file__).resolve().parents[1]

def T(x, y): return np.array([[1, 0, x], [0, 1, y], [0, 0, 1]], float)
def S(x, y): return np.diag([x, y, 1.0])
def R(deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], float)

class Character:
    def __init__(self, folder):
        self.folder = ROOT / folder
        self.rig = json.loads((self.folder / "rig.json").read_text(encoding="utf-8"))

    @lru_cache(maxsize=None)
    def art(self, name):
        img = Image.open(self.folder / f"{name}.png").convert("RGBA")
        box = img.getchannel("A").getbbox() or (0, 0, 1, 1)
        return img.crop(box), box[:2]

    def matrices(self, pose):
        out = {}
        def solve(name):
            if name not in out:
                bone = self.rig["bones"][name]
                px, py = bone["pivot"]
                p = pose.get(name, {})
                local = (T(px + p.get("x", 0), py + p.get("y", 0)) @ R(p.get("rot", 0))
                         @ S(p.get("sx", 1), p.get("sy", 1)) @ T(-px, -py))
                out[name] = solve(bone["parent"]) @ local if bone["parent"] else local
            return out[name]
        for name in self.rig["bones"]:
            solve(name)
        return out

    def draw(self, size, place, pose, face):
        """place: matriks canvas karakter -> frame."""
        frame = Image.new("RGBA", size)
        bones = self.matrices(pose)
        # lengan yang terangkat tinggi digambar di depan badan dan kepala
        raised = lambda layer: not self.rig.get("keep_order") and layer[1].startswith("arm") and abs(pose.get(layer[1], {}).get("rot", 0)) > 60
        for template, bone in sorted(self.rig["layers"], key=raised):
            img, (ox, oy) = self.art(template.format(**face))
            m = place @ bones[bone] @ T(ox, oy)
            corners = m @ np.array([[0, img.width, img.width, 0], [0, 0, img.height, img.height], [1, 1, 1, 1]])
            x0, y0 = (max(0, int(math.floor(v))) for v in corners[:2].min(1))
            x1 = min(size[0], int(math.ceil(corners[0].max())))
            y1 = min(size[1], int(math.ceil(corners[1].max())))
            if x1 <= x0 or y1 <= y0:
                continue
            inv = np.linalg.inv(m) @ T(x0, y0)
            part = img.transform((x1 - x0, y1 - y0), Image.Transform.AFFINE,
                                 inv[:2].ravel().tolist(), Image.Resampling.BICUBIC)
            frame.alpha_composite(part, (x0, y0))
        return frame

def position(spec, t):
    """Posisi lantai pada waktu t -> (x, z, kecepatan m/s, jarak tempuh ke kiri)."""
    x, z = spec.get("pos", [0, 4])
    path = spec.get("path")
    if not path:
        return x, z, 0.0, 0.0
    at = lambda time: sample_keyframes(path, time, {"x": x, "z": z})
    now, before = at(t), at(max(0, t - .05))
    speed = math.hypot(now["x"] - before["x"], now["z"] - before["z"]) / .05 if t >= .05 else 0.0
    return now["x"], now["z"], speed, at(0)["x"] - now["x"]

class Prop(Character):
    """Objek bergerak; sama seperti rig, tetapi gerakannya dari 'gerak' di prop.json."""
    def __init__(self, folder, on=True):
        super().__init__(folder)
        off = self.rig.get("mati")
        if off and not on:
            self.rig["layers"] = [[off.get(part, part), bone] for part, bone in self.rig["layers"]
                                  if off.get(part, part)]

def audio_envelope(path, fps):
    """Volume per frame dari WAV 16-bit, untuk gerak mulut sederhana."""
    with wave.open(str(path)) as w:
        if w.getsampwidth() != 2:
            raise ValueError("Lip-sync butuh WAV 16-bit")
        data = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float)
        data = data[::w.getnchannels()]
        step = w.getframerate() / fps
    env = [np.sqrt(np.mean(data[int(i * step):int((i + 1) * step)] ** 2))
           for i in range(int(len(data) / step))]
    peak = max(env, default=0) or 1
    return [v / peak for v in env]

class Renderer:
    def __init__(self, scene_path, scale=1.0):
        self.scene = json.loads(Path(scene_path).read_text(encoding="utf-8"))
        p = self.scene["project"]
        self.fps = p["fps"]
        self.k = scale
        self.size = (int(p["width"] * scale) // 2 * 2, int(p["height"] * scale) // 2 * 2)
        self.chars = {}
        self.worlds = {}
        self.envelope = audio_envelope(ROOT / p["audio"], self.fps) if p.get("audio") else []
        w, h = self.size
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        d = ((xx / w - .5) ** 2 + (yy / h - .5) ** 2) * 2
        self.vignette = (1 - p.get("vignette", .15) * d)[..., None]
        rng = np.random.default_rng(1)
        self.grain = [rng.normal(0, p.get("grain", 3), (h, w, 1)).astype(np.float32) for _ in range(4)]

    @lru_cache(maxsize=32)
    def background(self, path, blur):
        img = Image.open(ROOT / path).convert("RGBA").resize(self.size, Image.Resampling.LANCZOS)
        return img.filter(ImageFilter.GaussianBlur(blur * self.k)) if blur else img

    def parallax(self, img, cam, depth):
        """depth 0 = diam (jauh), 1 = ikut karakter, >1 = foreground."""
        w, h = self.size
        z = 1 + (cam["zoom"] - 1) * depth
        ax, ay = w / 2, h * .62
        m = T(ax - cam["x"] * self.k * depth, ay - cam["y"] * self.k * depth) @ S(z, z) @ T(-ax, -ay)
        inv = np.linalg.inv(m)
        return img.transform(self.size, Image.Transform.AFFINE, inv[:2].ravel().tolist(),
                             Image.Resampling.BILINEAR), m

    def frame(self, shot, t, index):
        """t = waktu lokal shot (detik)."""
        self.boxes, self.now = [], t
        if "world" in shot:
            return self.frame3d(shot, t, index)
        cam = sample_keyframes(shot.get("camera", []), t, {"zoom": 1.0, "x": 0.0, "y": 0.0})
        for sh in shot.get("shake", []):
            if sh["t"] <= t < sh["t"] + sh["dur"]:
                fade = 1 - (t - sh["t"]) / sh["dur"]
                cam["x"] += math.sin(t * 150) * sh["amp"] * fade
                cam["y"] += math.cos(t * 170) * sh["amp"] * fade
        canvas = Image.new("RGBA", self.size, (0, 0, 0, 255))
        layers = shot["background"]
        for bg in layers:
            if bg["depth"] <= 1:
                canvas.alpha_composite(self.parallax(self.background(bg["image"], bg.get("blur", 0)), cam, bg["depth"])[0])
        camm = self.camera_matrix(cam)

        for spec in shot["characters"]:
            char, ta, pose, face, root = self.act(shot, spec, t)
            fx, fy = char.rig["feet"]
            sq = max(.3, root["squash"])                     # volume dijaga: lebar = 1/tinggi
            s = root["scale"] * self.k
            place = (camm @ T(root["x"] * self.k, (root["y"] - root["lift"]) * self.k)
                     @ S(s / sq, s * sq) @ T(-fx, -fy))
            self.shadow(canvas, camm, root)
            sprite = char.draw(self.size, place, pose, face)
            self.add_rim(canvas, sprite, shot.get("rim", [255, 225, 160]))
            self.decorate(canvas, spec, t, place)

        for bg in layers:
            if bg["depth"] > 1:
                canvas.alpha_composite(self.parallax(self.background(bg["image"], bg.get("blur", 0)), cam, bg["depth"])[0])

        return self.finish(canvas, shot, index)

    def act(self, shot, spec, t):
        """Pose, ekspresi, dan posisi satu karakter pada waktu t."""
        char = self.chars.setdefault(spec["rig"], Character(spec["rig"]))
        hold = spec.get("hold", 1)                       # 2 = "on twos"
        ta = math.floor(t * self.fps / hold) * hold / self.fps
        name, since = "neutral", 0
        for e in spec.get("expressions", []):
            if e["t"] <= ta: name, since = e["name"], e["t"]
        face = dict(char.rig["expressions"][name])
        if face["eyes"] in char.rig.get("blink", ("open", "wide")) and (ta + .9) % 2.7 < .12:
            face["eyes"] = "closed"                      # kedip otomatis
        talking = any(a <= ta < b for a, b in spec.get("talk", []))
        if talking:
            i = min(int((shot["start"] + ta) * self.fps), len(self.envelope) - 1)
            is_open = self.envelope[i] > .2 if i >= 0 else int(ta * 8) % 2 == 0
            shape = ("talk", "talk_e", "talk", "talk_o")[int(ta * 8) % 4]
            face["mouth"] = shape if is_open else "neutral"

        pose = {bone: sample_keyframes(keys, ta, {"x": 0, "y": 0, "rot": 0, "sx": 1, "sy": 1})
                for bone, keys in spec.get("bones", {}).items()}
        breathe = 1 + .012 * math.sin(ta * 2 * math.pi * .7)
        torso = pose.setdefault("torso", {})
        torso["sy"] = torso.get("sy", 1) * breathe
        if spec.get("motion", True):
            speech = next(((a, b) for a, b in spec.get("talk", []) if a <= ta < b), None)
            walking = min(1.0, position(spec, ta)[2] / .5)
            extra = motion.offsets(ta + shot.get("start", 0), name, ta - since if since else ta + .3, None,
                                   sum(map(ord, spec["rig"])) % 7, walking)
            if speech:                                   # gestur memakai waktu lokal shot
                talk = motion.offsets(ta, "neutral", 99, speech, sum(map(ord, spec["rig"])) % 7)
                quiet = motion.offsets(ta, "neutral", 99, None, sum(map(ord, spec["rig"])) % 7)
                for bone, values in talk.items():
                    for key, value in values.items():
                        extra.setdefault(bone, {})
                        extra[bone][key] = extra[bone].get(key, 0) + value - quiet.get(bone, {}).get(key, 0)
            for bone in spec.get("bones", {}):           # keyframe manual menang atas gerak otomatis
                extra.pop(bone, None)
                extra.pop(bone.replace("arm_", "forearm_"), None)
            motion.apply(pose, extra, char.rig["bones"])
        root = sample_keyframes(spec.get("move", []), ta,
                                {"x": 720, "y": 1950, "scale": 1.4, "squash": 1.0, "lift": 0})
        age = t - since
        if since > 0 and 0 <= age < .28 and spec.get("pop", True):    # kejutan wajah
            root["squash"] = root["squash"] * (1 - .1 * math.sin(age / .28 * 2 * math.pi) * (1 - age / .28))
        return char, ta, pose, face, root

    def decorate(self, canvas, spec, t, place):
        cx, cy, _ = place @ [512, 390, 1]
        u = abs(place[0, 0]) * 230
        if not (spec.get("path") and t < spec["path"][-1]["t"]):     # yang masih berjalan masuk tidak dinilai
            self.boxes.append((cx - u, cy - u * 1.4, cx + u, float((place @ [512, 940, 1])[1])))
        for fx in spec.get("fx", []):
            if fx["t"] <= t < fx["t"] + fx.get("dur", 1):
                extras.emotion(canvas, fx["name"], cx, cy, u, t - fx["t"])

    def bloom(self, canvas):
        rgb = np.asarray(canvas.convert("RGB"), np.float32) / 255
        small = cv2.resize(rgb, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA)
        bright = small * np.clip((small.max(2, keepdims=True) - .86) / .14, 0, 1)
        glow = cv2.resize(cv2.GaussianBlur(bright, (0, 0), max(1, 14 * self.k)), self.size)
        rgb = 1 - (1 - rgb) * (1 - np.clip(glow * .35, 0, .8))
        return Image.fromarray((rgb * 255).astype(np.uint8)).convert("RGBA")

    def finish(self, canvas, shot, index):
        if "world" in shot and shot.get("bloom", True):
            canvas = self.bloom(canvas)
        for c in shot.get("captions", []):
            if c["t0"] <= self.now < c["t1"]:
                extras.caption(canvas, c["text"], self.now - c["t0"], self.k, self.scene["project"].get("font"), shot.get("caption_y", .74))
        arr = np.asarray(canvas.convert("RGB"), np.float32)
        arr = arr * np.array(shot.get("grade", [1, 1, 1]), np.float32) * self.vignette + self.grain[index % 4]
        return np.clip(arr, 0, 255).astype(np.uint8)

    def frame3d(self, shot, t, index):
        place_name = plates.resolve(shot["world"])      # None = latar low-poly lama (space)
        world = None if place_name else self.worlds.setdefault(shot["world"], World(shot["world"]))
        state = sample_keyframes(shot.get("camera", []), t,
                                 {"x": 0.0, "y": 1.5, "z": 0.0, "yaw": 0.0, "lens": 1.1})
        for sh in shot.get("shake", []):
            if sh["t"] <= t < sh["t"] + sh["dur"]:
                fade = (1 - (t - sh["t"]) / sh["dur"]) * sh["amp"] * .002
                state["x"] += math.sin(t * 150) * fade
                state["y"] += math.cos(t * 170) * fade
        cam = Camera(self.size, state)
        actors = []
        for spec in shot["characters"] + shot.get("props", []):
            x, z = position(spec, t)[:2]
            actors.append((cam.view(np.array([x, 0, z], float)), x, z, spec))
        actors.sort(key=lambda a: -a[0][2])

        if place_name:
            return self.frame_plate(shot, t, index, place_name, state, cam, actors)

        img = world.backdrop(cam)
        far = float("inf")
        if actors:
            world.draw_objects(img, cam, actors[0][0][2], far)
            far = actors[0][0][2]
        if shot.get("blur", 0):                      # depth of field: blur di belakang karakter
            img = cv2.GaussianBlur(img, (0, 0), shot["blur"] * self.k)
        canvas = Image.fromarray(img).convert("RGBA")

        for n, (v, x, z, spec) in enumerate(actors):
            if v[2] > .3 and "rig" in spec:
                self.actor3d(canvas, shot, spec, t, cam, v, state)
            nxt = actors[n + 1][0][2] if n + 1 < len(actors) else -float("inf")
            img = np.array(canvas.convert("RGB"))
            world.draw_objects(img, cam, nxt, v[2])   # objek di depan karakter menutupinya
            canvas = Image.fromarray(img).convert("RGBA")
        return self.finish(canvas, shot, index)

    def frame_plate(self, shot, t, index, name, state, cam, actors):
        """Latar 3D bertekstur (assets/locations) dengan oklusi dan suasana waktu."""
        when = shot.get("time", "siang")
        look = plates.info(name, when)
        img, depth, height = plates.view(name, when, self.size, state, shot.get("dof", look["dof"]))
        canvas = Image.fromarray(img).convert("RGBA")
        tint, rim = look["tint"], look["rim"]
        ground = (height < .07).astype(np.float32)          # pantulan hanya di lantai
        for v, x, z, spec in actors:
            if v[2] <= .3:
                continue
            # perabot yang lebih dekat dari karakter menutupinya (lantai tidak)
            front = ((depth < v[2] - .06) & (height > .04)).astype(np.float32)
            keep = 1 - cv2.GaussianBlur(front, (0, 0), max(.6, 1.5 * self.k))
            if "prop" in spec:
                self.prop3d(canvas, shot, spec, t, cam, v, state, keep, look, ground)
            else:
                self.actor3d(canvas, shot, spec, t, cam, v, state, keep, tint, rim, look, ground)
        kind = shot.get("weather", look["weather"])
        if kind:
            canvas = Image.fromarray(weather.draw(np.array(canvas.convert("RGB")), kind, self.now)).convert("RGBA")
        return self.finish(canvas, shot, index)

    def actor3d(self, canvas, shot, spec, t, cam, v, state, keep=None, tint=(1, 1, 1), rim=(255, 225, 160),
                look=None, ground=None):
        """Satu karakter berdiri di lantai 3D."""
        char, ta, pose, face, root = self.act(shot, spec, t)
        fx, fy = char.rig["feet"]
        sx, sy = cam.screen(v)
        s = cam.f * spec.get("height", 1.7) / v[2] / 860   # 860 px = tinggi karakter di canvas
        lift = root["lift"] / 600                          # lift 600 = 1 meter
        sq = max(.3, root["squash"])
        place = T(sx, sy - lift * cam.f / v[2]) @ S(s / sq, s * sq) @ T(-fx, -fy)
        sprite = char.draw(self.size, place, pose, face)
        self.place_sprite(canvas, sprite, sx, sy, v[2], state, 220 * s, max(.35, 1 - lift), keep, tint,
                     shot.get("rim", rim), look or {}, ground)
        self.decorate(canvas, spec, t, place)

    def prop3d(self, canvas, shot, spec, t, cam, v, state, keep, look, ground):
        """Objek bergerak di lantai 3D, lengkap dengan asap dan lampunya."""
        on = spec.get("on", True)
        key = (spec["prop"], on)
        prop = self.chars.setdefault(key, Prop(spec["prop"], on))
        rig = prop.rig
        sx, sy = cam.screen(v)
        s = cam.f * spec.get("height", 1.2) / v[2] / rig["tinggi_px"]
        flip = -1 if spec.get("flip") else 1
        fx, fy = rig["feet"]
        place = T(sx, sy) @ S(s * flip, s) @ T(-fx, -fy)
        _, _, speed, travelled = position(spec, t)
        metres_per_px = spec.get("height", 1.2) / rig["tinggi_px"]
        pose = props.pose(rig, t + shot.get("start", 0), on, travelled * flip, metres_per_px)
        sprite = prop.draw(self.size, place, pose, {})
        width = sprite.getbbox()
        radius = (width[2] - width[0]) * .42 if width else 100 * s
        self.place_sprite(canvas, sprite, sx, sy, v[2], state, radius, 1.0, keep, look["tint"], look["rim"], look, ground)
        if on and "lampu" in rig and shot.get("time") == "malam":
            lx, ly, _ = place @ [*rig["lampu"], 1]
            self.halo(canvas, lx, ly, 70 * s, (255, 226, 150))
        if on and "asap" in rig:
            self.smoke(canvas, place, rig["asap"], t, s * flip)

    def place_sprite(self, canvas, sprite, sx, sy, dist, state, radius, near, keep, tint, rim, look, ground):
        """Bayangan kontak + bayangan matahari, pantulan, rim fresnel, dan kabut jarak."""
        w, h = self.size
        shade = np.zeros((h, w), np.uint8)
        rx = radius * near
        ry = rx * .2 * min(1.5, state["y"] / 1.5)
        cv2.ellipse(shade, (int(sx), int(sy)), (max(1, int(rx)), max(1, int(ry))), 0, 0, 360,
                    int(125 * near), -1, cv2.LINE_AA)
        shade = cv2.GaussianBlur(shade, (0, 0), max(1, 12 * self.k))
        cast_x = look.get("shadow", .55)                  # bayangan searah matahari/lampu utama
        if cast_x:
            m = np.float32([[1, -cast_x, cast_x * sy], [0, -.26, 1.26 * sy]])
            cast = cv2.warpAffine(np.asarray(sprite.getchannel("A")), m, (w, h), flags=cv2.INTER_LINEAR)
            cast = (cv2.GaussianBlur(cast, (0, 0), max(1, 7 * self.k)) * (.3 * near)).astype(np.uint8)
            if ground is not None:
                cast = (cast * ground).astype(np.uint8)
            shade = np.maximum(shade, cast)
        layer = Image.new("RGBA", self.size)
        layer.paste((22, 12, 26, 255), (0, 0), Image.fromarray(shade))
        fog = look.get("fog")
        amount = 0 if not fog else float(np.clip((dist - fog[1]) / fog[2], 0, 1)) * fog[3]
        if tint != (1, 1, 1) or amount:
            arr = np.array(sprite, np.float32)
            arr[..., :3] *= tint
            if amount:
                arr[..., :3] += (np.array(fog[0], np.float32) - arr[..., :3]) * amount
            sprite = Image.fromarray(arr.clip(0, 255).astype(np.uint8))
        if look.get("reflect"):
            self.add_reflection(canvas, sprite, sy, look["reflect"], ground)
        self.add_rim(layer, sprite, rim)
        if keep is not None:
            layer.putalpha(Image.fromarray((np.asarray(layer.getchannel("A")) * keep).astype(np.uint8)))
        canvas.alpha_composite(layer)

    def halo(self, canvas, x, y, radius, colour):
        r = max(4, int(radius))
        yy, xx = np.mgrid[-r:r + 1, -r:r + 1].astype(np.float32)
        a = np.clip(1 - np.hypot(xx, yy) / r, 0, 1) ** 2
        img = Image.new("RGBA", (2 * r + 1, 2 * r + 1), colour + (0,))
        img.putalpha(Image.fromarray((a * 220).astype(np.uint8)))
        canvas.alpha_composite(img, (max(0, int(x) - r), max(0, int(y) - r)))

    def smoke(self, canvas, place, origin, t, s):
        ox, oy, _ = place @ [*origin, 1]
        layer = np.zeros((self.size[1], self.size[0]), np.uint8)
        for i in range(9):
            age = (t * 1.4 + i / 9) % 1
            x = ox + s * (30 + 260 * age)
            y = oy - abs(s) * (90 * age ** 2 + 12 * math.sin(i * 2.1 + t * 5))
            cv2.circle(layer, (int(x), int(y)), max(1, int(abs(s) * (14 + 48 * age))), int(110 * (1 - age)), -1, cv2.LINE_AA)
        layer = cv2.GaussianBlur(layer, (0, 0), max(1, 8 * self.k))
        puff = Image.new("RGBA", self.size, (206, 204, 212, 0))
        puff.putalpha(Image.fromarray(layer))
        canvas.alpha_composite(puff)

    def camera_matrix(self, cam):
        w, h = self.size
        ax, ay, z = w / 2, h * .62, cam["zoom"]
        return T(ax - cam["x"] * self.k, ay - cam["y"] * self.k) @ S(z, z) @ T(-ax, -ay)

    def shadow(self, canvas, camm, root):
        """Bayangan kontak: mengecil dan memudar saat karakter melompat."""
        near = max(.35, 1 - root["lift"] / 600)
        cx, cy, _ = camm @ [root["x"] * self.k, root["y"] * self.k, 1]
        z = camm[0, 0] * self.k * root["scale"]
        rx, ry = 190 * z * near, 34 * z * near
        pad = int(30 * self.k) + 2
        layer = Image.new("RGBA", (int(rx * 2) + pad * 2, int(ry * 2) + pad * 2))
        ImageDraw.Draw(layer).ellipse([pad, pad, pad + rx * 2, pad + ry * 2], fill=(30, 15, 25, int(130 * near)))
        layer = layer.filter(ImageFilter.GaussianBlur(10 * self.k))
        canvas.paste(layer, (int(cx - rx - pad), int(cy - ry - pad)), layer)

    def add_reflection(self, canvas, sprite, floor, strength, ground):
        """Bayangan cermin di lantai basah atau air, sedikit bergelombang."""
        w, h = self.size
        flipped = np.asarray(sprite.transpose(Image.Transpose.FLIP_TOP_BOTTOM))
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        below = np.clip(yy - floor, 0, None)
        ripple = np.sin(yy * .09 / self.k + self.now * 3) * np.minimum(below * .03, 9 * self.k)
        mirrored = cv2.remap(flipped, xx + ripple.astype(np.float32), yy + float(h - 2 * floor), cv2.INTER_LINEAR,
                             borderMode=cv2.BORDER_CONSTANT)
        mirrored = cv2.GaussianBlur(mirrored, (0, 0), max(.6, 2.5 * self.k)).astype(np.float32)
        fade = np.clip(1 - below / (h * .26), 0, 1) * (yy > floor) * min(1, strength * 1.5)
        if ground is not None:
            fade *= ground
        mirrored[..., 3] *= fade
        mirrored[..., :3] *= .8
        canvas.alpha_composite(Image.fromarray(mirrored.astype(np.uint8)))

    def add_rim(self, canvas, sprite, colour):
        """Tempel sprite dengan rim light fresnel (terang di tepi yang menghadap cahaya, kiri atas)
        dan sedikit gelap (ambient occlusion) di sisi sebaliknya."""
        box = sprite.getbbox()
        if not box:
            return
        part = sprite.crop(box)
        a = np.asarray(part.getchannel("A"), np.float32) / 255
        width = max(2.0, 30 * self.k)
        solid = np.pad((a > .5).astype(np.uint8), 1)
        dist = cv2.distanceTransform(solid, cv2.DIST_L2, 3)[1:-1, 1:-1]
        fresnel = np.clip(1 - dist / width, 0, 1) ** 2.2
        soft = cv2.GaussianBlur(a, (0, 0), width * .6)
        gx, gy = cv2.Sobel(soft, cv2.CV_32F, 1, 0), cv2.Sobel(soft, cv2.CV_32F, 0, 1)
        length = np.hypot(gx, gy) + 1e-6
        facing = (gx * .75 + gy * .66) / length          # gradien menunjuk ke dalam
        arr = np.array(part, np.float32)
        light = (fresnel * np.clip(facing, 0, 1) * .75)[..., None]
        dark = (fresnel * np.clip(-facing, 0, 1) * .28)[..., None]
        arr[..., :3] += (np.array(colour, np.float32) - arr[..., :3]) * light
        arr[..., :3] *= 1 - dark
        canvas.alpha_composite(Image.fromarray(arr.clip(0, 255).astype(np.uint8)), box[:2])


    def timeline(self):
        start = 0.0
        for shot in self.scene["shots"]:
            shot["start"] = start
            for i in range(round(shot["duration"] * self.fps)):
                yield shot, i / self.fps
            start += shot["duration"]

    def compose(self, shot, t, n, prev):
        samples = shot.get("motion_blur", 1)
        if samples > 1:
            acc = sum(self.frame(shot, t + i / (self.fps * samples * 2), n).astype(np.float32) for i in range(samples))
            img = (acc / samples).astype(np.uint8)
        else:
            img = self.frame(shot, t, n)
        kind, dur = shot.get("transition", "cut"), shot.get("transition_dur", .3)
        if prev is not None and kind != "cut" and t < dur:
            img = extras.transition(kind, prev, img, t / dur)
        return img

    def render(self, output, only=None):
        """only = indeks shot (untuk render bertahap)."""
        if not shutil.which("ffmpeg"):
            raise SystemExit("FFmpeg tidak ditemukan di PATH")
        Path(output).parent.mkdir(parents=True, exist_ok=True)
        frames = list(self.timeline())
        shots = self.scene["shots"]
        picked = [i for i, (s, _) in enumerate(frames) if only is None or s is shots[only]]
        audio = self.scene["project"].get("audio")
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
               "-s", f"{self.size[0]}x{self.size[1]}", "-r", str(self.fps), "-i", "-"]
        if audio and only is None:
            cmd += ["-i", str(ROOT / audio), "-c:a", "aac", "-af", "apad"]
        cmd += ["-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
                "-t", str(len(picked) / self.fps), str(output)]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        prev = last = None
        if picked and picked[0]:
            s, t = frames[picked[0] - 1]
            prev = last = self.frame(s, t, picked[0] - 1)
        for n in picked:
            shot, t = frames[n]
            if t == 0:
                prev = last
            last = self.compose(shot, t, n, prev)
            proc.stdin.write(last.tobytes())
        proc.stdin.close()
        if proc.wait():
            raise RuntimeError("FFmpeg gagal")
