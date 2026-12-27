"""Gambar objek bergerak: tiap bagian jadi PNG sendiri + prop.json (butuh cairosvg).
Pakai: python tools/build_props.py"""
import io, json, math
from pathlib import Path
import cairosvg
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "assets/props"
INK = "#1b1420"

def png(body):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" '
           f'stroke="{INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">{body}</svg>')
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert("RGBA")

def circle(x, y, r, fill, extra=""):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" {extra}/>'

def line(x1, y1, x2, y2, w, colour):
    """Batang bergaris tepi."""
    d = f'x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}"'
    return f'<line {d} stroke="{INK}" stroke-width="{w + 16}"/><line {d} stroke="{colour}" stroke-width="{w}"/>'

def save(name, bones, parts, motion, height_px, feet, extra=None):
    folder = OUT / name
    folder.mkdir(parents=True, exist_ok=True)
    layers = []
    for part, bone, image in parts:
        image.save(folder / f"{part}.png", optimize=True)
        layers.append([part, bone])
    rig = {"bones": bones, "layers": layers, "gerak": motion, "feet": feet, "tinggi_px": height_px, **(extra or {})}
    (folder / "prop.json").write_text(json.dumps(rig, indent=1), encoding="utf-8")
    (folder / "rig.json").write_text(json.dumps(rig, indent=1), encoding="utf-8")
    print("OK", name)

def fan():
    """Bagian diam: kaki, tiang. Bergerak: kepala (menoleh) dan baling-baling (berputar)."""
    cx, cy = 512, 330
    base = (f'<ellipse cx="512" cy="905" rx="190" ry="48" fill="#3f6fb0"/><ellipse cx="512" cy="885" rx="150" ry="34" fill="#5b90d0"/>'
            + "".join(circle(x, 886, 13, c) for x, c in ((452, "#eee"), (492, "#f2c14e"), (532, "#f2c14e"), (572, "#e2574c"))))
    pole = line(512, 870, 512, 620, 40, "#cfd6e0") + line(512, 630, 512, 470, 24, "#e8edf4") + \
        '<rect x="480" y="600" width="64" height="44" rx="10" fill="#5b90d0"/>'
    back = circle(cx, cy, 228, "#22304a", 'fill-opacity=".18"') + '<rect x="456" y="380" width="112" height="120" rx="30" fill="#3f6fb0"/>'
    blade = "M512,330 C455,285 420,170 500,128 C590,100 628,215 545,315 Z"
    blades = "".join(f'<path d="{blade}" fill="#7fc4ee" fill-opacity=".92" transform="rotate({a} {cx} {cy})"/>' for a in (0, 120, 240))
    sharp = png(blades)
    blur = np.zeros((1024, 1024, 4), np.float32)          # kabur putaran: rata-rata banyak sudut
    for a in range(0, 120, 6):
        blur += np.asarray(sharp.rotate(a, Image.Resampling.BILINEAR, center=(cx, cy)), np.float32)
    blur /= 20
    blur[..., 3] = np.clip(blur[..., 3] * 1.15, 0, 255)
    ghost = np.asarray(sharp, np.float32).copy()
    ghost[..., 3] *= .38
    cage = "".join(f'<line x1="{cx}" y1="{cy}" x2="{cx + 228 * math.cos(a):.1f}" y2="{cy + 228 * math.sin(a):.1f}" '
                   f'stroke="#eef2f8" stroke-width="5"/>' for a in np.linspace(0, 2 * math.pi, 28, False))
    cage += "".join(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{c}" stroke-width="{w}"/>'
                    for r, c, w in ((236, INK, 26), (236, "#dfe6f0", 12), (170, "#eef2f8", 5), (108, "#eef2f8", 5)))
    cage += circle(cx, cy, 58, "#3f6fb0") + circle(cx, cy, 24, "#f2c14e")
    bones = {"root": {"parent": None, "pivot": [512, 905]}, "kepala": {"parent": "root", "pivot": [cx, cy]},
             "baling": {"parent": "kepala", "pivot": [cx, cy]}}
    parts = [("kaki", "root", png(base)), ("tiang", "root", png(pole)), ("belakang", "kepala", png(back)),
             ("kabur", "kepala", Image.fromarray(blur.astype(np.uint8))),
             ("baling", "baling", Image.fromarray(ghost.astype(np.uint8))), ("jaring", "kepala", png(cage))]
    save("kipas_angin", bones, parts, {"baling": {"jenis": "putar", "kecepatan": 1130},
                                       "kepala": {"jenis": "geleng", "amp": 42, "frekuensi": .22, "geser": 46}},
         860, [512, 950], {"mati": {"kabur": None, "baling": "diam"}})   # saat mati: tanpa kabur, baling utuh
    sharp.save(OUT / "kipas_angin" / "diam.png")

def motorbike():
    """Motor bebek tampak samping (menghadap kiri). Diam relatif: badan. Bergerak: dua roda, getaran mesin, asap."""
    def wheel(x, y):
        s = circle(x, y, 132, "#2a2730") + circle(x, y, 92, "#c9d0da") + circle(x, y, 76, "#565b68")
        for a in range(0, 360, 45):
            s += line(x, y, x + 84 * math.cos(math.radians(a)), y + 84 * math.sin(math.radians(a)), 9, "#e6ebf2")
        return s + circle(x, y, 30, "#8b919e") + circle(x + 62, y, 9, "#f2c14e")
    fork = line(245, 770, 330, 500, 30, "#aeb6c2") + '<path d="M150,745 Q245,590 350,690" fill="none" stroke="#1b1420" stroke-width="52"/>' \
        '<path d="M150,745 Q245,590 350,690" fill="none" stroke="#d8362f" stroke-width="32"/>'
    swing = line(775, 770, 560, 720, 30, "#6b707c") + line(720, 640, 775, 765, 22, "#d8362f")
    exhaust = line(560, 790, 860, 735, 46, "#b9c0cb") + line(790, 748, 880, 731, 60, "#7b808c")
    engine = ('<rect x="440" y="660" width="170" height="130" rx="44" fill="#7b808c"/>' + circle(520, 728, 40, "#aeb6c2")
              + "".join(line(455, y, 590, y, 6, "#c9d0da") for y in (672, 694)))
    body = ('<path d="M300,470 C330,455 372,470 380,520 L420,640 C440,665 490,668 560,650 L600,540 L880,520 '
            'C900,560 870,640 800,650 C720,590 660,620 640,700 L450,706 C390,690 350,640 335,585 Z" fill="#d8362f"/>'
            '<path d="M322,500 C280,560 285,640 340,665 L380,600 Z" fill="#f4efe6"/>'
            '<path d="M560,540 C580,490 640,488 700,500 L872,492 C900,500 896,528 870,532 L600,548 Z" fill="#2a2730"/>'
            '<path d="M620,575 L850,555" stroke="#f4efe6" stroke-width="20" fill="none"/>'
            '<path d="M868,520 L930,505 L925,545 L878,548 Z" fill="#ff7a4a"/>')
    head = ('<path d="M262,420 C280,370 350,360 385,400 L392,470 L300,485 C270,475 255,450 262,420 Z" fill="#d8362f"/>'
            '<ellipse cx="270" cy="432" rx="30" ry="36" fill="#ffe9a8"/>' + line(345, 385, 410, 330, 20, "#2a2730")
            + line(395, 336, 455, 342, 30, "#2a2730") + line(330, 372, 316, 312, 8, "#aeb6c2")
            + '<ellipse cx="314" cy="300" rx="34" ry="20" fill="#c9e2f2"/>')
    bones = {"root": {"parent": None, "pivot": [512, 902]}, "badan": {"parent": "root", "pivot": [512, 700]},
             "roda_depan": {"parent": "root", "pivot": [245, 770]}, "roda_belakang": {"parent": "root", "pivot": [775, 770]}}
    parts = [("knalpot", "badan", png(exhaust)), ("roda_depan", "roda_depan", png(wheel(245, 770))),
             ("roda_belakang", "roda_belakang", png(wheel(775, 770))), ("lengan", "badan", png(swing)),
             ("mesin", "badan", png(engine)), ("garpu", "badan", png(fork)), ("bodi", "badan", png(body)),
             ("stang", "badan", png(head))]
    save("motor", bones, parts, {"badan": {"jenis": "getar", "amp": 3.5, "frekuensi": 13},
                                 "roda_depan": {"jenis": "roda", "radius": 132},
                                 "roda_belakang": {"jenis": "roda", "radius": 132}},
         610, [512, 902], {"asap": [890, 730], "lampu": [262, 432]})

if __name__ == "__main__":
    fan()
    motorbike()
