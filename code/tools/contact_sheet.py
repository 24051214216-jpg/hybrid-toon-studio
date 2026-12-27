"""Lembar frame untuk diperiksa mata (2 frame per detik).
Pakai: python tools/contact_sheet.py config/scene_3d.json output/sheet.png"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from PIL import Image, ImageDraw
from engine.stage4 import Renderer

r = Renderer(sys.argv[1], 0.25)
frames = list(r.timeline())
picks = range(0, len(frames), r.fps // 2)
w, h = r.size
cols = 6
sheet = Image.new("RGB", (w * cols, h * ((len(picks) + cols - 1) // cols)))
for n, i in enumerate(picks):
    shot, t = frames[i]
    img = Image.fromarray(r.frame(shot, t, i))
    ImageDraw.Draw(img).text((8, 8), f"{i / r.fps:.1f}s", fill="white", stroke_width=2, stroke_fill="black")
    sheet.paste(img, (w * (n % cols), h * (n // cols)))
Path(sys.argv[2]).parent.mkdir(parents=True, exist_ok=True)
sheet.save(sys.argv[2])
print("Tersimpan:", sys.argv[2])
