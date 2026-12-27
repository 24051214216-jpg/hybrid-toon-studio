"""Ubah gambar vektor di characters_src/ menjadi rig PNG (dengan siku dan lutut).
Pakai: python tools/export_characters.py      (butuh: pip install cairosvg)"""
import io, json, sys
from pathlib import Path
import numpy as np
import cv2, cairosvg
from PIL import Image

CODE = Path(__file__).resolve().parents[1]
SRC = CODE / "characters_src"
K = .87                                  # satuan gambar -> piksel kanvas 1024
CHARS = {  # id: (file, nama, sifat, kekasaran garis, butiran)
    "dul": ("dul", "Dul", "penasaran, sok tahu, gampang panik", 1.0, 1.0),
    "mbok_sari": ("sari", "Mbok Sari", "penjual jamu yang galak tapi perhatian", 1.0, 1.0),
    "kiki": ("kiki", "Kiki", "ceria, keras kepala, banyak akal", 0, 0),
    "bayu": ("bayu", "Bayu", "pelamun, suka musik, kagetnya lebay", .45, .9),
    "tari": ("tari", "Tari", "cuek, sarkas, jago gambar", .7, .9),
    "galih": ("galih", "Galih", "kalem, teliti, takut kecoa", .45, .4),
}
ENGLISH = {"Netral": "neutral", "Senang": "happy", "Sedih": "sad", "Marah": "angry", "Kaget": "surprised",
           "Ngakak": "laughing", "Nangis": "crying", "Canggung": "awkward", "Sombong": "smug", "Syok": "shock"}

def load(stem):
    path = SRC / f"{stem}.py"
    text = path.read_text(encoding="utf-8")
    cut = "# ---------- susun lembar" if stem == "dul" else "layout=(layout"
    ns = {"__file__": str(path), "__name__": "src"}
    exec(compile(text.split(cut)[0], str(path), "exec"), ns)
    return ns

def render(inner, rough, grain):
    s = 1024 / K
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-512 / K} {-940 / K} {s} {s}" '
           f'width="1024" height="1024">{inner}</svg>')
    a = np.array(Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert("RGBA"))
    rng = np.random.default_rng(7)
    def noise():
        n = cv2.GaussianBlur(rng.standard_normal((1024, 1024)).astype(np.float32), (0, 0), 3.5)
        return n / n.std()
    if rough:
        yy, xx = np.mgrid[0:1024, 0:1024].astype(np.float32)
        a = cv2.remap(a, xx + noise() * rough, yy + noise() * rough, cv2.INTER_LINEAR)
    if grain:
        g = (rng.standard_normal((1024, 1024)) * 6 +
             cv2.GaussianBlur(rng.standard_normal((1024, 1024)).astype(np.float32), (0, 0), 2) * 12) * grain
        a[..., :3] = np.clip(a[..., :3] + g[..., None], 0, 255)
    return Image.fromarray(a)

def xy(x, y):
    return [round(512 + K * x), round(940 + K * y)]

def export(key, stem, rough, grain):
    ns = load(stem)
    out = CODE / "assets/characters" / key
    out.mkdir(parents=True, exist_ok=True)
    save = lambda name, svg: render(svg, rough, grain).save(out / f"{name}.png")
    limb, hand, shoe, P = ns["limb"], ns["hand"], ns["shoe"], ns["P"]
    SKIN, PANTS, SHIRT = ns["SKIN"], ns["PANTS"], ns["SHIRT"]

    def lower(a, b, w, col, ink=14):
        """Segmen bawah: garis tepi tanpa tutup bulat di sendi, supaya siku/lutut menyatu."""
        line = lambda width, colour, cap: (f'<path d="M{a[0]},{a[1]} L{b[0]},{b[1]}" stroke="{colour}" '
                                           f'stroke-width="{width}" stroke-linecap="{cap}" fill="none"/>')
        k = .6 if key in ("tari",) else .7 if key == "bayu" else .45 if key == "galih" else \
            .72 if key == "kiki" else .62 if key == "mbok_sari" else 1
        return line(w + ink * 2 * k, ns["INK"], "butt") + line(w, col, "round")

    for side, s in (("L", -1), ("R", 1)):
        hip, knee, foot = (42 * s, -250), (52 * s, -135), (62 * s, -28)
        sh, elbow, wrist = (68 * s, -435), (112 * s, -358), (108 * s, -268)
        mid = ((sh[0] + elbow[0]) / 2, (sh[1] + elbow[1]) / 2)
        save(f"leg_{side}", limb([hip, knee], 40, PANTS))
        save(f"shin_{side}", lower(knee, foot, 40, PANTS) + shoe(foot, s))
        save(f"arm_{side}", limb([sh, elbow], 28, SKIN) + limb([sh, mid], 48, SHIRT))
        save(f"forearm_{side}", lower(elbow, wrist, 28, SKIN) + hand(wrist))

    keep = {n: ns[n] for n in ("limb", "hand", "shoe")}
    ns.update(limb=lambda *a, **k: "", hand=lambda *a, **k: "", shoe=lambda *a, **k: "")
    save("body", ns["body"]("x", "", shadow=False))
    ns.update(keep)

    head = lambda svg: f'<g transform="translate(0,-465) scale(.82) translate(0,-215)">{svg}</g>'
    face, eye, brow, mouth, E = ns["face"], ns["eye"], ns["brow"], ns["mouth"], ns["E"]
    save("head", head(ns["head_base"]()))
    save("nose", head(ns["nose"]()))
    both = lambda left, right, uid: eye(-82, -1, left, uid + "l") + eye(88, 1, right, uid + "r")
    expressions = {}
    for label, kw in ns["EXPR"]:
        name = ENGLISH.get(label, label.lower().replace(" ", "_"))
        eyes = kw.get("eyes", E())
        brows = kw.get("brows", (0, 0, 8))
        save(f"eyes_{name}", head(both(eyes, kw.get("right", eyes), name)))
        save(f"brows_{name}", head(brow(-82, -1, brows) + brow(88, 1, kw.get("rbrow") or brows)))
        save(f"mouth_{name}", head(mouth(kw.get("m", ("line", 6)), name)))
        # tanda (keringat, urat, rona) diambil dari selisih wajah dengan dan tanpa tanda
        mark = kw.get("mark")
        if mark:
            full = face("m", mark=mark)
            base = face("m")
            save(f"mark_{name}", head(full[len(base):]))   # tanda ditambahkan di akhir wajah
        expressions[name] = {"eyes": name, "brows": name, "mouth": name, "mark": name if mark else "none"}
    save("eyes_closed", head(both(E(style="closed"), E(style="closed"), "cl")))
    save("mark_none", "")
    for name, spec in {"talk": ("A",), "talk_e": ("E",), "talk_o": ("o", 36), "talk_u": ("U",),
                       "talk_fv": ("FV",), "talk_mbp": ("MBP",)}.items():
        save(f"mouth_{name}", head(mouth(spec, name)))

    bones = {"root": {"parent": None, "pivot": [512, 940]}, "torso": {"parent": "root", "pivot": xy(0, -250)},
             "head": {"parent": "torso", "pivot": xy(0, -465)}}
    for side, s in (("L", -1), ("R", 1)):
        bones[f"leg_{side}"] = {"parent": "root", "pivot": xy(42 * s, -250)}
        bones[f"shin_{side}"] = {"parent": f"leg_{side}", "pivot": xy(52 * s, -135)}
        bones[f"arm_{side}"] = {"parent": "torso", "pivot": xy(68 * s, -435)}
        bones[f"forearm_{side}"] = {"parent": f"arm_{side}", "pivot": xy(112 * s, -358)}
    layers = [["leg_L", "leg_L"], ["shin_L", "shin_L"], ["leg_R", "leg_R"], ["shin_R", "shin_R"], ["body", "torso"],
              ["arm_L", "arm_L"], ["arm_R", "arm_R"], ["head", "head"], ["mark_{mark}", "head"],
              ["eyes_{eyes}", "head"], ["brows_{brows}", "head"], ["mouth_{mouth}", "head"], ["nose", "head"],
              ["forearm_L", "forearm_L"], ["forearm_R", "forearm_R"]]
    blink = [ENGLISH.get(l, l.lower().replace(" ", "_")) for l, k in ns["EXPR"]
             if k.get("eyes", E()).get("style", "open") == "open" and k.get("eyes", E()).get("lid", .12) < .4]
    rig = {"canvas": 1024, "feet": [512, 940], "keep_order": True, "blink": blink,
           "bones": bones, "layers": layers, "expressions": expressions}
    (out / "rig.json").write_text(json.dumps(rig, indent=1))
    print("OK", key, flush=True)

def export_goat():
    ns = load("kiki")
    out = CODE / "assets/characters/jarot"
    out.mkdir(parents=True, exist_ok=True)
    moods = {"netral": "netral", "senang": "senang", "malas": "malas", "marah": "marah", "kaget": "kaget",
             "mengunyah": "mengunyah", "tidur": "tidur"}
    def parts(mood):
        svg = ns["goat"](mood, shadow=False)
        i = svg.rfind('<g transform="translate(-105,')
        return svg[:i], svg[i:]
    render(parts("netral")[0], 0, 0).save(out / "body.png")
    for mood in moods:
        render(parts(mood)[1], 0, 0).save(out / f"head_{mood}.png")
    for name, mood in (("talk", "kaget"), ("talk_e", "mengunyah"), ("talk_o", "kaget")):
        render(parts(mood)[1], 0, 0).save(out / f"head_{name}.png")
    alias = {"neutral": "netral", "happy": "senang", "laughing": "senang", "sad": "malas", "crying": "malas",
             "angry": "marah", "surprised": "kaget", "shock": "kaget", "awkward": "netral", "smug": "malas"}
    alias.update({m: m for m in moods})
    rig = {"canvas": 1024, "feet": [512, 940], "keep_order": True, "blink": [],
           "bones": {"root": {"parent": None, "pivot": [512, 940]}, "torso": {"parent": "root", "pivot": [512, 940]},
                     "head": {"parent": "torso", "pivot": xy(-105, -200)}},
           "layers": [["body", "torso"], ["head_{mouth}", "head"]],
           "expressions": {n: {"eyes": "none", "brows": "none", "mouth": m} for n, m in alias.items()}}
    (out / "rig.json").write_text(json.dumps(rig, indent=1))
    render(parts("netral")[1], 0, 0).save(out / "head_neutral.png")     # mulut tertutup saat jeda bicara
    print("OK jarot")

if __name__ == "__main__":
    cast_path = CODE.parent / "cast/cast.json"
    cast = json.loads(cast_path.read_text(encoding="utf-8"))
    for key, (stem, nama, sifat, rough, grain) in CHARS.items():
        export(key, stem, rough, grain)
        cast[key] = {"nama": nama, "sifat": sifat, "rig": "vektor"}
    export_goat()
    cast["jarot"] = {"nama": "Jarot", "sifat": "kambing malas yang suka makan apa saja", "rig": "vektor"}
    cast_path.write_text(json.dumps(cast, ensure_ascii=False, indent=1), encoding="utf-8")
    import shutil, subprocess
    if shutil.which("pngquant"):                        # perkecil ukuran aset (opsional)
        for cid in cast:
            files = list((CODE / "assets/characters" / cid).glob("*.png"))
            if files:
                subprocess.run(["pngquant", "--force", "--ext", ".png", "--quality", "70-95", *map(str, files)])
