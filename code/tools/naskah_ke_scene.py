"""Ubah naskah menjadi scene JSON; latar, waktu, ekspresi, dan kamera dipilih otomatis.
Pakai: python tools/naskah_ke_scene.py naskah.txt -o config/scene_naskah.json

Format naskah (bebas dicampur):
  [kamar, malam]                  <- judul adegan (boleh juga: INT. DAPUR - PAGI)
  Galih duduk di ranjang.         <- aksi/narasi
  GALIH (kaget, melompat): Hah, sudah jam dua belas?!
Latar diambil dari judul adegan, lalu dari narasi. Dialog tidak memindahkan latar."""
import argparse, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engine import plates

PLACES = {
    "kamar_mandi": r"kamar mandi|toilet|wc|bak mandi|shower|mandi",
    "ruang_tamu": r"ruang tamu|ruang keluarga|sofa|nonton tv",
    "kelas": r"kelas|papan tulis|bangku sekolah|ulangan|pelajaran",
    "lorong": r"lorong|koridor|loker",
    "kamar": r"kamar|kasur|ranjang|tidur",
    "dapur": r"dapur|kulkas|kompor|memasak|masak",
    "jalan": r"jalan|jalanan|trotoar|gang|perempatan",
    "taman": r"taman|kebun|lapangan|bangku taman|pohon",
    "warung": r"warung|warkop|kantin|kafe|cafe|kedai",
}
NIGHT = r"malam|tengah malam|petang|gelap|bulan|bintang|night"
DAY = r"pagi|siang|sore|matahari|day"

MOODS = {
    "netral": "neutral", "senang": "happy", "gembira": "happy", "sedih": "sad", "marah": "angry",
    "kesal": "angry", "kaget": "surprised", "terkejut": "surprised", "tertawa": "laughing",
    "ngakak": "laughing", "menangis": "crying", "nangis": "crying", "canggung": "awkward",
    "sombong": "smug", "syok": "shock", "panik": "shock",
}
EXTRA = {  # ekspresi khusus karakter baru -> cadangan untuk karakter lama
    "senyum": "happy", "teriak": "angry", "takut": "shock", "cemas": "awkward", "malu": "awkward",
    "kecewa": "sad", "lega": "happy", "ngambek": "angry", "berpikir": "neutral", "curiga": "smug",
    "terpesona": "happy", "jatuh_cinta": "happy", "ngantuk": "neutral", "pusing": "awkward", "ko": "crying",
}
FX = {"angry": "anger", "teriak": "anger", "awkward": "sweat", "cemas": "sweat", "jatuh_cinta": "heart"}
HEIGHT = {"jarot": 1.2}
DIALOG = re.compile(r"^\s*([A-Za-z][A-Za-z .]{0,24}?)\s*(?:\(([^)]*)\))?\s*:\s*(.+)$")
HEADER = re.compile(r"^\s*(?:\[(.+)\]|((?:INT|EXT)\b.*)|(?:#+|ADEGAN\b)\s*(.*))\s*$", re.I)

def find(pattern, text):
    return re.search(rf"\b(?:{pattern})\b", text, re.I)

WEATHER = {"hujan": r"hujan|gerimis", "salju": r"salju", "kunang": r"kunang"}

def custom_worlds():
    """Dunia dari worlds/*.json ikut dikenali lewat 'kata_kunci' masing-masing."""
    out = {}
    for f in sorted((ROOT / "worlds").glob("*.json")):
        spec = json.loads(f.read_text(encoding="utf-8"))
        out[f.stem] = "|".join(filter(None, [f.stem.replace("_", " "), spec.get("kata_kunci")]))
    return out

def place_in(text):
    """Lokasi yang paling dulu disebut; nama yang lebih spesifik menang."""
    text = re.sub(r"^\s*latar\s*:", "", text, flags=re.I)
    direct = plates.resolve(text.split(",")[0].strip().lower().replace(" ", "_"))
    if direct:
        return direct
    hits = []
    for rank, (name, pattern) in enumerate(list(custom_worlds().items()) + list(PLACES.items())):
        m = find(pattern, text)
        if m:
            hits.append((m.start(), rank, name))
    if not hits:
        return None
    # posisi sama: frasa terpanjang menang ("pasar malam" mengalahkan "malam")
    return min(hits)[2]

def time_in(text):
    return "malam" if find(NIGHT, text) else "siang" if find(DAY, text) else None

def cast_names():
    names = {}
    for folder in (ROOT / "assets/characters").iterdir():
        if (folder / "rig.json").is_file():
            names[folder.name.replace("_", "")] = folder.name
    cast_file = ROOT.parent / "cast/cast.json"
    if cast_file.is_file():
        data = json.loads(cast_file.read_text(encoding="utf-8"))
        entries = data.get("characters", data) if isinstance(data, dict) else data
        items = entries.items() if isinstance(entries, dict) else ((e.get("id"), e) for e in entries)
        for cid, e in items:
            if isinstance(e, dict) and cid and (ROOT / "assets/characters" / cid / "rig.json").is_file():
                names[re.sub(r"[^a-z]", "", e.get("nama", cid).lower())] = cid
    return names

def parse(text):
    """-> daftar adegan: {world, time, lines: [(rig_id, [tag], ucapan)]}"""
    names, unknown = cast_names(), []
    scenes = [{"world": None, "time": None, "lines": []}]
    narration = []

    def open_scene(world, when):
        last = scenes[-1]
        if last["lines"]:
            moved = world and world != last["world"]          # pindah tempat: waktu tidak ikut terbawa
            scenes.append({"world": world or last["world"], "time": when or (None if moved else last["time"]), "lines": []})
        else:
            last["world"], last["time"] = world or last["world"], when or last["time"]

    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        header = HEADER.match(line)
        dialog = DIALOG.match(line)
        if header:
            body = next((g for g in header.groups() if g), "")
            world = place_in(body)
            if not world:
                print(f"PERINGATAN: latar '{body}' belum ada. Buat resep worlds/<nama>.json lalu jalankan "
                      "tools/build_worlds.py <nama>.")
            open_scene(world, time_in(body))
        elif dialog and dialog.group(1).lower().strip() != "latar":
            who = re.sub(r"[^a-z]", "", dialog.group(1).lower())
            if who not in names:
                unknown.append(dialog.group(1).strip())
                continue
            tags = [t.strip().lower().replace(" ", "_") for t in (dialog.group(2) or "").split(",") if t.strip()]
            scenes[-1]["lines"].append((names[who], tags, dialog.group(3).strip()))
        else:
            narration.append(line)
            scenes[-1].setdefault("notes", []).append(line)
            world, when = place_in(line), time_in(line)
            if world or when:
                current = scenes[-1]
                if (world and current["world"] and world != current["world"]) or \
                        (when and current["time"] and when != current["time"]):
                    open_scene(world, when)
                    scenes[-1].setdefault("notes", []).append(line)
                else:
                    current["world"] = world or current["world"]
                    current["time"] = when or current["time"]
    if unknown:
        raise SystemExit(f"Karakter tidak dikenal: {', '.join(sorted(set(unknown)))}. "
                         f"Yang tersedia: {', '.join(sorted(set(names.values())))}")
    scenes = [s for s in scenes if s["lines"]]
    if not scenes:
        raise SystemExit("Tidak ada dialog. Tulis seperti:  DUL (senang): Halo!")
    fallback = place_in(" ".join(narration)) or "kelas"
    for s in scenes:
        s["world"] = s["world"] or fallback
        have = plates.times(s["world"])
        if s["time"] not in have and have:
            if s["time"]:
                print(f"PERINGATAN: {s['world']} belum dirender untuk {s['time']}, dipakai {have[0]}.")
            s["time"] = have[0]
        s["weather"] = next((k for k, p in WEATHER.items() if find(p, " ".join(s.get("notes", [])))), None)
    return scenes

def expression(rig, tags, said):
    have = json.loads((ROOT / "assets/characters" / rig / "rig.json").read_text(encoding="utf-8"))["expressions"]
    for tag in tags:
        for name in (tag, MOODS.get(tag), EXTRA.get(tag)):
            if name in have:
                return name
    if "?!" in said or "!?" in said:
        return "surprised"
    if find(r"haha\w*|wkwk\w*", said):
        return "laughing"
    return "neutral"

def chunks(said, size=4):
    words = said.split()
    return [" ".join(words[i:i + size]) for i in range(0, len(words), size)]

PROPS = {"kipas_angin": r"kipas angin\w*|kipas\w*", "motor": r"motor\w*|sepeda motor"}

def props_in(notes):
    """Objek yang disebut di narasi -> {nama: (aksi, menyala)}. Dialog tidak memunculkan objek."""
    out = {}
    for line in notes:
        for name, pattern in PROPS.items():
            if not (ROOT / "assets/props" / name / "prop.json").is_file() or not find(pattern, line):
                continue
            action = "lewat" if find(r"lewat|melintas|melaju|ngebut|pergi", line) else \
                     "datang" if find(r"datang|masuk|tiba|berhenti", line) else "diam"
            out[name] = (action, not find(r"mati|dimatikan", line))
    return out

def place_props(found, z, n, duration):
    items = []
    for name, (action, on) in found.items():
        if name == "kipas_angin":
            items.append({"prop": "assets/props/kipas_angin", "pos": [-1.05, z + .5], "height": 1.55, "on": on})
            continue
        item = {"prop": f"assets/props/{name}", "pos": [.68, z + 2.2], "height": 1.35, "on": on}
        if action == "lewat":
            if n:                                   # sudah lewat di shot pertama
                continue
            item["path"] = [{"t": 0, "x": 3.2}, {"t": min(duration, 2.2), "x": -3.2}]
        elif action == "datang" and not n:
            item["path"] = [{"t": 0, "x": 3.2}, {"t": min(duration, 1.8), "x": .68, "ease": "ease_out"}]
        items.append(item)
    return items

def build(scenes):
    shots = []
    for scene in scenes:
        cast = list(dict.fromkeys(rig for rig, _, _ in scene["lines"]))
        if len(cast) > 4:
            raise SystemExit(f"Maksimal 4 karakter per adegan ({scene['world']}: {', '.join(cast)}).")
        xs, z = {1: ([0], 3.9), 2: ([-.46, .46], 4.2), 3: ([-.74, 0, .74], 5.0),
                 4: ([-1.05, -.36, .36, 1.05], 5.8)}[len(cast)]
        mood = {rig: "neutral" for rig in cast}
        found = props_in(scene.get("notes", []))
        if len(cast) < 3 and found:                  # geser karakter menjauhi objek
            shift = (.28 if "kipas_angin" in found else 0) - (.3 if "motor" in found else 0)
            xs = [round(x + shift, 2) for x in xs]
        for n, (speaker, tags, said) in enumerate(scene["lines"]):
            mood[speaker] = expression(speaker, tags, said)
            duration = round(max(1.8, len(said.split()) * .34 + .9), 2)
            focus = xs[cast.index(speaker)]
            start, end = (1.85, 1.95) if n % 2 == 0 else (2.05, 2.1)
            if len(cast) == 2:                      # dua karakter: jangan sampai terpotong
                focus, start, end = focus * .3, 1.8, 1.9
            if len(cast) > 2:
                start, end = 1.85, 1.9
            if found:                               # beri ruang untuk objek
                start, end = start - .2, end - .2
            characters = []
            for rig, x in zip(cast, xs):
                c = {"rig": f"assets/characters/{rig}", "pos": [x, z], "height": HEIGHT.get(rig, 1.75),
                     "expressions": [{"t": 0, "name": mood[rig]}]}
                if rig == speaker:
                    c["talk"] = [[.2, round(duration - .4, 2)]]
                    if mood[rig] in FX:
                        c["fx"] = [{"t": .2, "dur": duration - .3, "name": FX[mood[rig]]}]
                    if any(t.startswith(("lambai", "melambai")) for t in tags):
                        c["bones"] = {"arm_R": [{"t": 0, "rot": 0}, {"t": .35, "rot": -115, "ease": "back_out"},
                                                {"t": .65, "rot": -92}, {"t": .95, "rot": -118},
                                                {"t": 1.3, "rot": -100}]}
                    if any(t.startswith(("lompat", "melompat", "loncat")) for t in tags):
                        c["move"] = [{"t": 0, "squash": 1, "lift": 0}, {"t": .15, "squash": .85, "lift": 0},
                                     {"t": .4, "squash": 1.1, "lift": 180, "ease": "ease_out"},
                                     {"t": .65, "squash": .9, "lift": 0, "ease": "ease_in"},
                                     {"t": .85, "squash": 1, "lift": 0}]
                if rig == speaker and any(t.startswith(("berjalan", "jalan_masuk", "masuk", "datang")) for t in tags):
                    side = 1.3 if x > 0 else -1.3
                    c["path"] = [{"t": 0, "x": round(x + side, 2)}, {"t": 1.2, "x": x, "ease": "ease_out"}]
                    c.pop("move", None)
                characters.append(c)
            parts = chunks(said)
            step = (duration - .3) / len(parts)
            shot = {"world": scene["world"], "time": scene["time"], "duration": duration,
                    "camera": [{"t": 0, "x": round(focus * .25, 3), "y": 1.4, "z": 0, "lens": start},
                               {"t": duration, "x": round(focus * .4, 3), "y": 1.4, "z": .1, "lens": end,
                                "ease": "ease_in_out"}],
                    "characters": characters,
                    "captions": [{"t0": round(.15 + i * step, 2), "t1": round(.15 + (i + 1) * step, 2), "text": p}
                                 for i, p in enumerate(parts)]}
            items = place_props(found, z, n, duration)
            if items:
                shot["props"] = items
            if scene["weather"]:
                shot["weather"] = scene["weather"]
            if "jarot" in cast:                     # karakter pendek: caption diturunkan
                shot["caption_y"] = .86
            if mood[speaker] in ("shock", "teriak"):
                shot["shake"] = [{"t": .2, "dur": .35, "amp": 18}]
            if n == 0 and shots:
                shot["transition"] = "fade"
            shots.append(shot)
    return {"project": {"width": 1440, "height": 2560, "fps": 30, "audio": None, "vignette": .16, "grain": 2},
            "shots": shots}

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("naskah")
    ap.add_argument("-o", "--output", default="config/scene_naskah.json")
    args = ap.parse_args()
    scenes = parse(Path(args.naskah).read_text(encoding="utf-8"))
    scene = build(scenes)
    Path(args.output).write_text(json.dumps(scene, indent=1, ensure_ascii=False), encoding="utf-8")
    for s in scenes:
        print(f"adegan: {s['world']} ({s['time']}), {len(s['lines'])} dialog")
    print("->", args.output)
