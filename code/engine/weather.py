"""Partikel cuaca di atas adegan: hujan, salju, debu cahaya, kunang-kunang. Deterministik per waktu."""
import cv2
import numpy as np

KINDS = {"hujan": (520, (190, 210, 255)), "salju": (330, (255, 255, 255)),
         "debu": (90, (255, 214, 150)), "kunang": (60, (214, 255, 120))}

def draw(img, kind, t):
    if kind not in KINDS:
        return img
    count, colour = KINDS[kind]
    h, w = img.shape[:2]
    k = w / 1440
    r = np.random.default_rng(5)
    x0, y0, depth = r.random(count), r.random(count), r.random(count) * .8 + .2
    layer = np.zeros((h, w), np.uint8)
    for x, y, d in zip(x0, y0, depth):
        if kind == "hujan":
            px, py = (x - .06 * t) % 1 * w, (y + t * (1.1 + d)) % 1 * h
            cv2.line(layer, (int(px), int(py)), (int(px - 6 * d * k), int(py + 70 * d * k)),
                     int(60 + 130 * d), max(1, int(3 * d * k)), cv2.LINE_AA)
            continue
        if kind == "salju":
            px = (x + .015 * np.sin(t * 1.7 + y * 20)) % 1 * w
            py = (y + t * (.07 + .1 * d)) % 1 * h
            radius, alpha = 2 + 7 * d * d, 120 + 130 * d
        else:
            px = (x + .02 * np.sin(t * (.4 + d) + y * 30)) % 1 * w
            py = (y - t * .012 * d + .012 * np.cos(t * d * 2 + x * 17)) % 1 * h
            radius = 2 + (5 if kind == "kunang" else 8) * d * d
            alpha = (90 + 150 * d) * (.55 + .45 * np.sin(t * (2 + 3 * d) + x * 40))
        cv2.circle(layer, (int(px), int(py)), max(1, int(radius * k)), int(max(0, alpha)), -1, cv2.LINE_AA)
    a = layer.astype(np.float32)
    if kind in ("debu", "kunang"):
        a = np.minimum(255, a + 1.6 * cv2.GaussianBlur(a, (0, 0), max(1, 9 * k)))
    elif kind == "salju":
        a = cv2.GaussianBlur(a, (0, 0), max(.5, 1.5 * k))
    a = (a / 255)[..., None] * (.75 if kind == "hujan" else 1)
    return (img * (1 - a) + np.array(colour, np.float32) * a).astype(np.uint8)
