"""Gerbang komposisi: karakter terpotong, terlalu kecil, atau tertutup caption.
Pakai: python tools/check_frames.py config/episode_contoh.json"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from engine.stage4 import Renderer

r = Renderer(sys.argv[1], 0.25)
w, h = r.size
problems = {}
for n, (shot, t) in enumerate(r.timeline()):
    if n % 6:
        continue
    r.frame(shot, t, n)
    number = r.scene["shots"].index(shot) + 1
    for x0, y0, x1, y1 in r.boxes:
        if x0 < -w * .03 or x1 > w * 1.03 or y0 < 0 or y1 > h:
            problems.setdefault((number, "karakter terpotong"), t)
        if y1 - y0 < h * .16:
            problems.setdefault((number, "karakter terlalu kecil"), t)
        if any(c["t0"] <= t < c["t1"] for c in shot.get("captions", [])) and y0 + (y1 - y0) * .55 > h * (shot.get("caption_y", .74) - .03):
            problems.setdefault((number, "caption bisa menutupi wajah"), t)
for (number, text), t in problems.items():
    print(f"shot {number} @ {t:.1f}s: {text}")
print("FRAME OK" if not problems else f"{len(problems)} masalah")
sys.exit(1 if problems else 0)
