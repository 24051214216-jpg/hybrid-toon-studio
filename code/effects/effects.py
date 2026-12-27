import math
import random
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

def add_glow(image, radius=18, strength=0.0):
    if strength <= 0:
        return image
    rgba = image.convert("RGBA")
    alpha = rgba.getchannel("A")
    glow = Image.new("RGBA", rgba.size, (255, 245, 190, 0))
    glow.putalpha(alpha.filter(ImageFilter.GaussianBlur(radius)).point(lambda p: int(p * min(1, strength))))
    return Image.alpha_composite(glow, rgba)

def apply_blur(image, radius=0):
    return image.filter(ImageFilter.GaussianBlur(max(0, radius))) if radius > 0 else image

def apply_tint(image, tint):
    if not tint or tint[3] <= 0:
        return image
    overlay = Image.new("RGBA", image.size, tuple(tint))
    return Image.alpha_composite(image.convert("RGBA"), overlay)

def apply_vignette(image, amount=0.0):
    if amount <= 0:
        return image
    arr = np.asarray(image.convert("RGB")).astype(np.float32)
    h, w = arr.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    nx = (xx - w/2) / (w/2)
    ny = (yy - h/2) / (h/2)
    mask = np.clip(1 - amount * (nx*nx + ny*ny), 0.35, 1.0)
    out = np.clip(arr * mask[..., None], 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGB").convert("RGBA")

def draw_particles(image, time_s, settings):
    if not settings.get("enabled", False):
        return image
    rng = random.Random(settings.get("seed", 1))
    w, h = image.size
    count = int(settings.get("count", 20))
    speed = float(settings.get("speed", 20))
    size = int(settings.get("size", 3))
    layer = Image.new("RGBA", (w, h), (0,0,0,0))
    draw = ImageDraw.Draw(layer)
    for _ in range(count):
        x0 = rng.random() * w
        y0 = rng.random() * h
        x = (x0 + math.sin(time_s * 0.8 + x0) * 12) % w
        y = (y0 - time_s * speed) % h
        alpha = int(65 + 55 * (0.5 + 0.5 * math.sin(time_s * 2 + x0)))
        draw.ellipse((x, y, x+size, y+size), fill=(255,255,255,alpha))
    return Image.alpha_composite(image.convert("RGBA"), layer)
