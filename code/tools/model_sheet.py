"""Model sheet lengkap dari rig karakter.
Pakai: python tools/model_sheet.py bibo output/bibo.png
       python tools/model_sheet.py all output/model_sheets
"""
import json
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(ROOT))
from PIL import Image, ImageDraw, ImageFont
from engine.stage4 import Character, T, S

CAST = {k: v for k, v in json.loads((ROOT.parent / "cast/cast.json").read_text(encoding="utf-8")).items()
        if v.get("rig") != "vektor"}   # lembar karakter vektor: characters_src/*.py
W, M = 2400, 70
BG, CARD, INK, MUTED, LINE = (242, 237, 228), (255, 252, 246), (45, 32, 44), (125, 110, 118), (205, 192, 182)

def font(size, bold=False):
    for name in (("Poppins-Bold.ttf" if bold else "Poppins-Regular.ttf"),
                 ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"), "arial.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size)

POSES = [
    ("Berdiri", "neutral", {}),
    ("Melambai", "happy", {"arm_R": {"rot": -88}, "head": {"rot": 6}}),
    ("Sorak", "laughing", {"arm_L": {"rot": 82}, "arm_R": {"rot": -82}}),
    ("Menunjuk", "smug", {"arm_R": {"rot": -48}, "head": {"rot": -5}}),
    ("Lesu", "sad", {"head": {"rot": 10, "y": 30}, "torso": {"sy": .93}, "arm_L": {"rot": -12}, "arm_R": {"rot": 12}}),
    ("Marah", "angry", {"arm_L": {"rot": 35}, "arm_R": {"rot": -35}, "head": {"y": 12}}),
    ("Kaget", "shock", {"arm_L": {"rot": 65}, "arm_R": {"rot": -65}, "leg_L": {"rot": 18}, "leg_R": {"rot": -18}}),
    ("Canggung", "awkward", {"head": {"rot": -9}, "arm_L": {"rot": -8}, "arm_R": {"rot": -40}}),
]

def full(char, expr, pose, size, scale, ground):
    face = char.rig["expressions"][expr] if isinstance(expr, str) else expr
    return char.draw(size, T(size[0] / 2, ground) @ S(scale, scale) @ T(-512, -940), pose, face)

def bbox(char):
    return full(char, "neutral", {}, (1024, 1024), 1, 940).getbbox()

def head(char, face, cache={}):
    """Potongan kepala untuk satu wajah, ukuran tetap agar mudah dibandingkan."""
    key = char.folder
    if key not in cache:
        x0, y0, x1, _ = bbox(char)
        x0, x1 = 255, 769
        cache[key] = (x0, y0 - 15, x1, 660)
    return full(char, face, {}, (1024, 1024), 1, 940).crop(cache[key])

def fit(img, w, h):
    k = min(w / img.width, h / img.height)
    return img.resize((int(img.width * k), int(img.height * k)), Image.Resampling.LANCZOS)

class Sheet:
    def __init__(self):
        self.img = Image.new("RGB", (W, 8000), BG)
        self.d = ImageDraw.Draw(self.img)
        self.y = M

    def text(self, xy, s, size=28, bold=False, fill=INK, anchor="la"):
        self.d.text(xy, s, font=font(size, bold), fill=fill, anchor=anchor)

    def title(self, s, accent):
        self.d.rounded_rectangle([M, self.y + 6, M + 14, self.y + 50], 6, fill=accent)
        self.text((M + 32, self.y), s, 38, True)
        self.y += 74

    def card(self, x, y, w, h):
        self.d.rounded_rectangle([x, y, x + w, y + h], 24, fill=CARD, outline=LINE, width=2)

    def paste(self, sprite, cx, cy):
        self.img.paste(sprite, (int(cx - sprite.width / 2), int(cy - sprite.height / 2)), sprite)

    def grid(self, items, cols, cell_h, gap=22):
        """items = [(label, gambar)]"""
        cw = (W - 2 * M - gap * (cols - 1)) // cols
        for n, (label, sprite) in enumerate(items):
            x, y = M + (cw + gap) * (n % cols), self.y + (cell_h + gap) * (n // cols)
            self.card(x, y, cw, cell_h)
            self.paste(fit(sprite, cw - 28, cell_h - 70), x + cw / 2, y + (cell_h - 46) / 2)
            self.text((x + cw / 2, y + cell_h - 24), label, 26, False, INK, "mm")
        self.y += ((len(items) + cols - 1) // cols) * (cell_h + gap) + 34

def sheet(key, output):
    c, info = Character(f"assets/characters/{key}"), CAST[key]
    skin, shirt = tuple(info["skin"]), tuple(info["shirt"])
    s = Sheet()

    s.d.rectangle([0, 0, W, 230], fill=shirt)
    s.d.rectangle([0, 230, W, 246], fill=skin)
    s.text((M, 38), info["nama"].upper(), 108, True, (255, 255, 255))
    s.text((M + 4, 172), info["sifat"].capitalize(), 34, False, (255, 255, 255))
    s.text((W - M, 80), "MODEL SHEET", 46, True, (255, 255, 255), "ra")
    s.text((W - M, 146), f"rig: assets/characters/{key}", 28, False, (255, 255, 255), "ra")
    s.y = 290

    # --- tampilan depan + proporsi, tinggi relatif, warna ---
    s.title("Tampilan depan dan proporsi", shirt)
    top = s.y
    x0, y0, x1, y1 = bbox(c)
    height = y1 - y0
    head_h = 625 - y0          # puncak siluet sampai dagu
    s.card(M, top, 1060, 1120)
    scale = 960 / height
    ground = 1045
    view = full(c, "neutral", {}, (660, 1120), scale, ground)
    for label, cy in (("Puncak", y0), ("Garis mata", 385), ("Mulut", 525), ("Dagu", 625), ("Pinggul", 780), ("Telapak", y1)):
        yy = top + ground + (cy - 940) * scale
        for x in range(M + 30, M + 790, 24):
            s.d.line([x, yy, x + 12, yy], fill=LINE, width=3)
        s.text((M + 820, yy), label, 26, False, MUTED, "lm")
    s.img.paste(view, (M + 80, top), view)
    s.text((M + 30, top + 1085), f"Tinggi {height} px di kanvas 1024  |  {height / head_h:.2f} x tinggi kepala", 26, False, MUTED)

    rx, rw = M + 1090, W - 2 * M - 1090
    s.card(rx, top, rw, 560)
    s.text((rx + 30, top + 20), "Perbandingan tinggi", 30, True)
    others = list(CAST)
    for n, other in enumerate(others):
        o = Character(f"assets/characters/{other}")
        cx = rx + rw * (n + .5) / len(others)
        spr = full(o, "neutral", {}, (290, 440), .46, 420)
        if other == key:
            s.d.rounded_rectangle([cx - 135, top + 75, cx + 135, top + 545], 18, fill=(246, 232, 205))
        s.paste(spr, cx, top + 75 + 220)
        ob = bbox(o)
        s.text((cx, top + 522), f"{CAST[other]['nama']}  {(ob[3] - ob[1]) / height:.0%}", 26, other == key, INK, "mm")

    py = top + 590
    s.card(rx, py, rw, 530)
    s.text((rx + 30, py + 20), "Palet warna", 30, True)
    colours = [("Kulit", skin), ("Garis kulit", tuple(int(v * .45) for v in skin)), ("Baju", shirt),
               ("Sepatu / pupil", (60, 20, 40)), ("Garis wajah", (52, 34, 48)), ("Lidah", (238, 96, 112)),
               ("Rona pipi", (255, 118, 104)), ("Putih mata", (255, 255, 255))]
    if info["top"] == "leaf":
        colours.append(("Daun", (116, 194, 82)))
    for n, (label, col) in enumerate(colours):
        x, y = rx + 30 + (n % 3) * (rw - 40) // 3, py + 90 + (n // 3) * 135
        s.d.rounded_rectangle([x, y, x + 100, y + 100], 18, fill=col, outline=INK, width=3)
        s.text((x + 120, y + 18), label, 25, True)
        s.text((x + 120, y + 58), "#%02X%02X%02X" % col, 25, False, MUTED)
    s.y = top + 1120 + 50

    # --- ekspresi ---
    exprs = c.rig["expressions"]
    s.title(f"Ekspresi ({len(exprs)})", shirt)
    s.grid([(n, head(c, n)) for n in exprs], 5, 420)

    # --- pose ---
    s.title("Contoh pose", shirt)
    poses = []
    for label, expr, pose in POSES:
        img = full(c, expr, pose, (1100, 1100), 1, 1020)
        poses.append((label, img.crop((100, 60, 1000, 1060))))
    s.grid(poses, 4, 560)

    # --- varian wajah ---
    base = exprs["neutral"]
    for part, label, cols in (("eyes", "Mata", 5), ("brows", "Alis", 6), ("mouth", "Mulut", 6)):
        order = [p.stem[len(part) + 1:] for p in sorted(c.folder.glob(f"{part}_*.png"))]
        s.title(f"{label} ({len(order)})", shirt)
        s.grid([(f"{part}_{n}", head(c, {**base, part: n})) for n in order], cols, 330)

    # --- bagian rig ---
    s.title("Bagian rig", shirt)
    parts = [(n, c.art(n)[0]) for n in ("head", "body", "arm_L", "arm_R", "leg_L", "leg_R")]
    s.grid(parts, 6, 330)

    s.text((M, s.y), "Aturan: ubah desain hanya lewat cast/cast.json lalu jalankan make_cast.py, jangan edit PNG. "
           "Rig hanya tampak depan, tanpa siku dan lutut.", 27, False, MUTED)
    s.y += 80
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    s.img.crop((0, 0, W, s.y)).save(output)
    print("OK", output)

if __name__ == "__main__":
    if sys.argv[1] == "all":
        for key in CAST:
            sheet(key, Path(sys.argv[2]) / f"model_sheet_{key}.png")
    else:
        sheet(sys.argv[1], sys.argv[2])
