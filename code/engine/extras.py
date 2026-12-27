"""Caption, efek emosi, dan transisi antar shot."""
import math
from functools import lru_cache
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

@lru_cache(maxsize=8)
def font(size, path=None):
    for p in (path, "C:/Windows/Fonts/comicbd.ttf", "C:/Windows/Fonts/arialbd.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        if p:
            try: return ImageFont.truetype(p, size)
            except OSError: pass
    return ImageFont.load_default(size)

def caption(img, text, age, k, path=None, y=.74):
    """Teks putih bergaris tepi di 74% tinggi frame, muncul dengan pantulan kecil."""
    size = int(92 * k * (1 + .18 * max(0, 1 - age / .14)))
    d = ImageDraw.Draw(img)
    f = font(size, path)
    lines, cur = [], ""
    for word in text.split():
        trial = (cur + " " + word).strip()
        if cur and d.textlength(trial, font=f) > img.width * .84:
            lines.append(cur); cur = word
        else:
            cur = trial
    lines.append(cur)
    for n, s in enumerate(lines):
        d.text((img.width / 2, img.height * y + n * size * 1.15), s, font=f, anchor="mm",
               fill="white", stroke_width=max(2, int(9 * k)), stroke_fill=(35, 20, 35))

def emotion(img, name, cx, cy, u, age):
    """Efek di sekitar kepala. (cx, cy) = pusat kepala, u = jari-jari kepala dalam px."""
    d = ImageDraw.Draw(img)
    w = max(2, int(u * .07))
    pop = min(1, age / .15)
    if name == "sweat":
        x, y = cx + u * .95, cy - u * .5 + min(age, .8) * u * .5
        d.ellipse([x - u*.14, y, x + u*.14, y + u*.3], fill=(120, 205, 255), outline=(30, 80, 130), width=w//2+1)
        d.polygon([(x - u*.12, y + u*.07), (x, y - u*.2), (x + u*.12, y + u*.07)], fill=(120, 205, 255))
    elif name == "anger":
        x, y, s = cx + u * .75, cy - u * .85, u * .26 * pop * (1 + .12 * math.sin(age * 25))
        for sx, sy in ((-1,-1), (1,-1), (-1,1), (1,1)):
            d.line([(x+sx*s, y+sy*s*.25), (x+sx*s*.25, y+sy*s*.25), (x+sx*s*.25, y+sy*s)], fill=(225, 45, 45), width=w, joint="curve")
    elif name in ("heart", "sparkle"):
        for i, (dx, dy) in enumerate(((-1.15, -.6), (1.1, -.85), (.2, -1.45))):
            s = u * .17 * pop * (1 + .25 * math.sin(age * 9 + i * 2))
            x, y = cx + dx * u, cy + dy * u - age * u * .15
            if name == "heart":
                for sx in (-1, 1): d.ellipse([x+sx*s*.5-s*.6, y-s*.8, x+sx*s*.5+s*.6, y+s*.4], fill=(240, 70, 120))
                d.polygon([(x-s*1.08, y), (x, y+s*1.3), (x+s*1.08, y)], fill=(240, 70, 120))
            else:
                d.polygon([(x, y-s*1.5), (x+s*.35, y-s*.35), (x+s*1.5, y), (x+s*.35, y+s*.35),
                           (x, y+s*1.5), (x-s*.35, y+s*.35), (x-s*1.5, y), (x-s*.35, y-s*.35)], fill=(255, 235, 90))
    elif name in ("question", "exclaim"):
        d.text((cx + u * .8, cy - u * 1.15), "?" if name == "question" else "!", font=font(max(8, int(u * .8 * pop))),
               anchor="mm", fill=(255, 220, 60), stroke_width=w, stroke_fill=(50, 30, 40))
    elif name == "lines":
        for i in range(28):
            a = i / 28 * 2 * math.pi + (int(age * 12) % 2) * .06
            r0, r1 = u * (1.7 + .25 * (i % 3)), u * 5
            d.line([(cx + math.cos(a)*r0, cy + math.sin(a)*r0), (cx + math.cos(a)*r1, cy + math.sin(a)*r1)],
                   fill=(255, 255, 255), width=w)

def transition(kind, prev, new, p):
    """prev, new: array RGB; p dari 0 ke 1."""
    h, w = new.shape[:2]
    e = p * p * (3 - 2 * p)
    if kind == "fade":
        return cv2.addWeighted(new, e, prev, 1 - e, 0)
    if kind == "zoom":
        m = cv2.getRotationMatrix2D((w / 2, h / 2), 0, 1 + .3 * (1 - e))
        return cv2.warpAffine(new, m, (w, h), borderMode=cv2.BORDER_REFLECT)
    if kind == "whip":
        x = int(w * e)
        out = np.concatenate([prev, new], 1)[:, x:x + w]
        return cv2.blur(out, (max(1, int(w * .22 * math.sin(math.pi * p))) | 1, 1))
    if kind == "iris":
        mask = np.zeros((h, w), np.uint8)
        cv2.circle(mask, (w // 2, h // 2), int(e * math.hypot(w, h) / 2) + 1, 255, -1, cv2.LINE_AA)
        a = mask[..., None] / 255.0
        return (new * a + prev * (1 - a)).astype(np.uint8)
    return new
