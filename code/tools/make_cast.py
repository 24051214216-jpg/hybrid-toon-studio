"""Membuat rig karakter dari cast/cast.json. Pakai: python tools/make_cast.py"""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CODE = Path(__file__).resolve().parents[1]
CAST = CODE.parent / "cast/cast.json"
S, SS = 1024, 2
INK, WHITE, DARK, PINK = (52, 34, 48, 255), (255, 255, 255, 255), (60, 20, 40, 255), (238, 96, 112, 255)

def k(v): return [a * SS for a in v]
def canvas(): return Image.new("RGBA", (S * SS, S * SS))
def shade(img):
    """Cahaya dari kiri atas, bayangan lembut kanan bawah, di dalam siluet."""
    box = img.getbbox()
    a = np.asarray(img, np.float32).copy()
    x0, y0, x1, y1 = box
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    g = ((xx - x0) / (x1 - x0) * .4 + (yy - y0) / (y1 - y0) * .6)
    a[y0:y1, x0:x1, :3] *= (1.14 - .34 * g)[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")

def line(d, pts, w, fill=INK):
    d.line(k(pts), fill=fill, width=w * SS, joint="curve")
    for x, y in (pts[:2], pts[-2:]):
        d.ellipse(k([x - w/2, y - w/2, x + w/2, y + w/2]), fill=fill)
def ell(d, box, fill, w=0, edge=INK):
    d.ellipse(k(box), fill=fill, outline=edge if w else None, width=w * SS)

def make(key, c):
    out = CODE / "assets/characters" / key
    out.mkdir(parents=True, exist_ok=True)
    skin, shirt = tuple(c["skin"]) + (255,), tuple(c["shirt"]) + (255,)
    edge = tuple(int(v * .45) for v in c["skin"]) + (255,)

    def save(name, fn, soft=False):
        img = canvas(); fn(ImageDraw.Draw(img))
        img = img.resize((S, S), Image.Resampling.LANCZOS)
        (shade(img) if soft else img).save(out / f"{name}.png")

    def limb(d, pts, colour):
        line(d, pts, 56, edge); line(d, pts, 44, colour)
    for side, x, fx in (("L", 462, 448), ("R", 562, 576)):
        save(f"leg_{side}", lambda d: (limb(d, [x, 780, fx, 915], skin), ell(d, [fx-52, 892, fx+40, 946], DARK)), True)
    for side, x, hx in (("L", 420, 330), ("R", 604, 694)):
        save(f"arm_{side}", lambda d: (limb(d, [x, 645, hx, 768], skin), ell(d, [hx-38, 732, hx+38, 808], skin, 6, edge)), True)
    save("body", lambda d: d.rounded_rectangle(k([398, 580, 626, 815]), 85 * SS, shirt, edge, 7 * SS), True)

    def head(d):
        top, shape = c["top"], c["head"]
        if top == "leaf":
            line(d, [512, 190, 505, 118], 14, edge); ell(d, [503, 80, 610, 140], (116, 194, 82, 255), 7, edge)
        if top == "curl":
            line(d, [512, 200, 500, 120, 560, 100, 575, 135], 26, skin)
        if shape == "tufts":
            for pts in ([300, 300, 300, 115, 450, 200], [724, 300, 724, 115, 574, 200]):
                d.polygon(k(pts), fill=skin, outline=edge, width=7 * SS)
        if shape == "toast":
            d.rounded_rectangle(k([290, 190, 734, 625]), 90 * SS, skin, edge, 26 * SS)
        elif shape == "drop":
            ell(d, [282, 205, 742, 630], skin, 7, edge)
            d.polygon(k([380, 250, 512, 130, 644, 250]), fill=skin)
        else:
            ell(d, [282, 170, 742, 625], skin, 7, edge)
        for bx in (312, 642):
            ell(d, [bx, 455, bx+70, 495], (255, 118, 104, 130))
    save("head", head, True)

    r = c["eye"]
    def eyes(kind):
        def f(d):
            for i, cx in enumerate((512 - r - 6, 512 + r + 6)):
                cy = 385
                if kind == "closed": line(d, [cx-45, cy, cx, cy+14, cx+45, cy], 13); continue
                if kind == "happy": line(d, [cx-45, cy+15, cx, cy-25, cx+45, cy+15], 15); continue
                if kind == "squeeze":
                    s = 1 if i == 0 else -1
                    line(d, [cx-40*s, cy-30, cx+30*s, cy, cx-40*s, cy+30], 15); continue
                rr = r + 16 if kind in ("wide", "shock") else r
                ell(d, [cx-rr, cy-rr, cx+rr, cy+rr], WHITE, 7)
                p = {"wide": 15, "shock": 7, "teary": 36}.get(kind, 26)
                px = cx + (24 if kind == "side" else 0)
                ell(d, [px-p, cy-p+5, px+p, cy+p+5], DARK)
                if p > 12: ell(d, [px-p*.55, cy-p*.45, px-p*.05, cy+p*.05], WHITE)
                if kind == "teary":
                    ell(d, [px+2, cy+14, px+18, cy+30], WHITE)
                    ell(d, [cx-18, cy+rr-6, cx+18, cy+rr+80], (110, 200, 255, 220))
                if kind == "half":
                    d.pieslice(k([cx-rr, cy-rr, cx+rr, cy+rr]), 180, 360, fill=skin)
                    line(d, [cx-rr, cy, cx+rr, cy], 11)
        return f
    for kind in ("open", "closed", "happy", "squeeze", "wide", "shock", "teary", "side", "half"):
        save(f"eyes_{kind}", eyes(kind))

    top_y = 385 - r - 38
    for name, (o, i) in {"neutral": (0, 0), "happy": (-14, -18), "sad": (20, -20), "angry": (-18, 34),
                         "surprised": (-40, -40), "smug": (6, -32)}.items():
        save(f"brows_{name}", lambda d: (line(d, [390, top_y+o, 478, top_y+i], 16),
                                         line(d, [634, top_y+(o if name != "smug" else i), 546, top_y+(i if name != "smug" else o)], 16)))

    mouths = {
        "neutral": lambda d: line(d, [470, 525, 554, 525], 12),
        "happy": lambda d: line(d, [440, 505, 478, 548, 512, 556, 546, 548, 584, 505], 14),
        "sad": lambda d: line(d, [460, 550, 512, 515, 564, 550], 13),
        "angry": lambda d: (d.rounded_rectangle(k([450, 505, 574, 560]), 18*SS, WHITE, INK, 9*SS), line(d, [455, 532, 569, 532], 6)),
        "surprised": lambda d: ell(d, [480, 495, 544, 580], DARK),
        "laugh": lambda d: (d.pieslice(k([422, 445, 602, 600]), 0, 180, fill=DARK), ell(d, [470, 560, 554, 598], PINK)),
        "wavy": lambda d: line(d, [440, 535, 475, 515, 512, 538, 548, 515, 584, 535], 12),
        "smirk": lambda d: line(d, [465, 535, 530, 540, 582, 505], 13),
        "scream": lambda d: (ell(d, [452, 480, 572, 612], DARK), ell(d, [480, 565, 544, 608], PINK)),
        "talk": lambda d: (ell(d, [462, 500, 562, 568], DARK), ell(d, [488, 540, 536, 566], PINK)),
        "talk_o": lambda d: ell(d, [486, 505, 538, 565], DARK),
        "talk_e": lambda d: (d.rounded_rectangle(k([458, 510, 566, 548]), 18*SS, DARK), d.rectangle(k([472, 511, 552, 521]), fill=WHITE)),
    }
    for name, fn in mouths.items():
        save(f"mouth_{name}", fn)

    e = lambda eyes, brows, mouth: {"eyes": eyes, "brows": brows, "mouth": mouth}
    rig = {"canvas": S, "feet": [512, 940],
      "bones": {"root": {"parent": None, "pivot": [512, 940]},
                "leg_L": {"parent": "root", "pivot": [462, 780]}, "leg_R": {"parent": "root", "pivot": [562, 780]},
                "torso": {"parent": "root", "pivot": [512, 800]},
                "arm_L": {"parent": "torso", "pivot": [420, 645]}, "arm_R": {"parent": "torso", "pivot": [604, 645]},
                "head": {"parent": "torso", "pivot": [512, 600]}},
      "layers": [["leg_L","leg_L"],["leg_R","leg_R"],["arm_L","arm_L"],["arm_R","arm_R"],["body","torso"],
                 ["head","head"],["eyes_{eyes}","head"],["brows_{brows}","head"],["mouth_{mouth}","head"]],
      "expressions": {
        "neutral": e("open","neutral","neutral"), "happy": e("happy","happy","happy"),
        "sad": e("open","sad","sad"), "angry": e("open","angry","angry"),
        "surprised": e("wide","surprised","surprised"), "laughing": e("squeeze","happy","laugh"),
        "crying": e("teary","sad","scream"), "awkward": e("side","sad","wavy"),
        "smug": e("half","smug","smirk"), "shock": e("shock","surprised","scream")}}
    (out / "rig.json").write_text(json.dumps(rig, indent=1))
    print("OK", key)

if __name__ == "__main__":
    for key, c in json.loads(CAST.read_text(encoding="utf-8")).items():
        if c.get("rig") != "vektor":      # rig vektor dibuat oleh export_characters.py
            make(key, c)
