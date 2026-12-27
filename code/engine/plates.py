"""Latar 3D siap pakai: gambar Blender + peta kedalaman, diproyeksikan ulang tiap frame.
Tidak butuh Blender saat render video. Kamera boleh bergerak (parallax asli) dan
benda yang lebih dekat dari karakter otomatis menutupinya."""
import json
import math
from functools import lru_cache
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "assets/locations"
PLATE = {"w": 1080, "h": 1680, "lens": 1.15, "y": 1.4, "horizon": .5}
ALIAS = {"classroom": "kelas", "bedroom": "kamar", "cafe": "warung", "street": "jalan", "park": "taman"}
NAMES = ["kelas", "lorong", "kamar", "ruang_tamu", "dapur", "kamar_mandi", "jalan", "taman", "warung"]
# (pengali warna karakter, warna rim light) supaya karakter menyatu dengan ruangan
MOOD = {"siang": ((1.0, .97, .93), (255, 226, 170)), "malam": ((.60, .66, .82), (130, 190, 255))}

def times(name):
    """Waktu yang sudah dirender untuk sebuah latar."""
    return [w for w in MOOD if (FOLDER / f"{name}_{w}.jpg").exists()]

def names():
    """Semua latar: 9 ruangan bawaan + dunia dari worlds/*.json yang sudah dirender."""
    built = {p.stem.rsplit("_", 1)[0] for p in FOLDER.glob("*.jpg")}
    return NAMES + sorted(built - set(NAMES))

def resolve(name):
    name = ALIAS.get(name, name)
    return name if name in names() else None

@lru_cache(maxsize=12)
def load(name, when):
    img = cv2.imread(str(FOLDER / f"{name}_{when}.jpg"))
    if img is None:
        raise FileNotFoundError(f"Latar {name}_{when} belum ada. Jalankan: python tools/build_locations.py {name}:{when}")
    data = np.load(FOLDER / f"{name}_{when}.npz")
    depth = data["depth_mm"].astype(np.float32) / 800
    meta = json.loads(str(data["meta"])) if "meta" in data else {}
    depth = cv2.resize(depth, (PLATE["w"], PLATE["h"]), interpolation=cv2.INTER_NEAREST)
    img = cv2.resize(img, (PLATE["w"], PLATE["h"]), interpolation=cv2.INTER_CUBIC)
    return cv2.cvtColor(img, cv2.COLOR_BGR2RGB), depth, meta

def info(name, when):
    """Setelan adegan bawaan latar: warna tokoh, rim light, pantulan lantai, cuaca."""
    meta = load(name, when)[2]
    tint, rim = MOOD[when]
    return {"tint": tuple(meta.get("tint", tint)), "rim": tuple(meta.get("rim", rim)),
            "reflect": meta.get("reflect", 0), "weather": meta.get("weather"), "dof": meta.get("dof", 1.0),
            "fog": meta.get("fog"), "shadow": meta.get("shadow", .55)}

def view(name, when, size, state, dof=1.0):
    """state = kamera engine (x,y,z,yaw,lens). Hasil: gambar RGB, kedalaman, tinggi dunia."""
    img, depth, meta = load(name, when)
    w, h = size
    qw, qh = w // 3, h // 3
    f = qw * state["lens"]
    u, v = np.meshgrid(np.arange(qw, dtype=np.float32) + .5, np.arange(qh, dtype=np.float32) + .5)
    rx, ry = (u - qw / 2) / f, -(v - qh * .47) / f
    a = math.radians(state["yaw"])
    dx = math.cos(a) * rx + math.sin(a)          # arah sinar di dunia
    dz = -math.sin(a) * rx + math.cos(a)
    fp = PLATE["w"] * meta.get("lens", PLATE["lens"])

    def project(t):
        x, y, z = state["x"] + t * dx, state["y"] + t * ry, state["z"] + t * dz
        z = np.maximum(z, .2)
        return (PLATE["w"] / 2 + fp * x / z - .5).astype(np.float32), \
               (PLATE["h"] * PLATE["horizon"] - fp * (y - PLATE["y"]) / z - .5).astype(np.float32)

    t = np.full(u.shape, 6, np.float32)
    for _ in range(5):
        mx, my = project(t)
        seen = cv2.remap(depth, mx, my, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)
        t = .25 * t + .75 * np.clip((seen - state["z"]) / dz, .2, 90).astype(np.float32)
    mx, my = project(t)
    mx = cv2.resize(mx, (w, h), interpolation=cv2.INTER_LINEAR)
    my = cv2.resize(my, (w, h), interpolation=cv2.INTER_LINEAR)
    out = cv2.remap(img, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    z = cv2.resize(t, (w, h), interpolation=cv2.INTER_LINEAR)
    height = state["y"] + z * cv2.resize(ry, (w, h))
    if dof:                                      # depth of field: fokus di karakter (z ~ 3.9)
        soft = cv2.GaussianBlur(out, (0, 0), max(.5, w * .0042 * dof))
        k = np.clip((z - 4.4) / 2.5, 0, 1)[..., None]
        out = (out * (1 - k) + soft * k).astype(np.uint8)
    return out.copy(), z, height
