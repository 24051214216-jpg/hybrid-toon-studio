"""Membuat 3 layer background orisinal (jauh, tengah, depan) untuk parallax."""
import random
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

OUT = Path(__file__).resolve().parents[1] / "assets/backgrounds"
W, H = 1440, 2560

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    t = np.linspace(0, 1, H)[:, None, None]
    sky = np.array([110, 175, 225]) * (1 - t) + np.array([255, 215, 170]) * t
    far = Image.fromarray(np.repeat(sky, W, 1).astype(np.uint8)).convert("RGBA")
    d = ImageDraw.Draw(far); r = random.Random(3)
    for x in range(-50, W, 210):
        top = r.randint(1100, 1500)
        d.rectangle([x, top, x + 180, 1900], fill=(135, 135, 170, 255))
        for wy in range(top + 40, 1750, 90):
            for wx in (x + 30, x + 105):
                d.rectangle([wx, wy, wx + 42, wy + 48], fill=(255, 225, 150, 255))
    far.save(OUT / "far.png")
    mid = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(mid)
    d.rectangle([0, 1850, W, H], fill=(150, 120, 110, 255))
    d.rectangle([0, 1850, W, 1885], fill=(105, 85, 90, 255))
    for x in (130, 1310):
        d.rectangle([x - 25, 1500, x + 25, 1900], fill=(110, 75, 60, 255))
        d.ellipse([x - 210, 1230, x + 210, 1620], fill=(75, 140, 90, 255))
    mid.save(OUT / "mid.png")
    front = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(front)
    for x in range(-60, W, 110):
        if 330 < x < 1000: continue
        d.ellipse([x, 2380 + r.randint(-50, 50), x + 250, 2750], fill=(45, 95, 60, 255))
    front.save(OUT / "front.png")

if __name__ == "__main__":
    main()
