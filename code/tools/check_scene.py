"""Periksa file scene sebelum render. Pakai: python tools/check_scene.py config/scene_3d.json"""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engine.world3d import WORLDS
from engine import plates

def check(path):
    scene = json.loads(Path(path).read_text(encoding="utf-8"))
    errors = []
    audio = scene["project"].get("audio")
    if audio and not (ROOT / audio).exists():
        errors.append(f"audio tidak ada: {audio}")
    for n, shot in enumerate(scene["shots"], 1):
        def bad(msg): errors.append(f"shot {n}: {msg}")
        if shot.get("duration", 0) <= 0: bad("duration harus > 0")
        if "world" in shot:
            name, when = plates.resolve(shot["world"]), shot.get("time", "siang")
            if not name and shot["world"] not in WORLDS:
                bad(f"world '{shot['world']}' tidak ada ({', '.join(plates.names())}, space)")
            if when not in plates.MOOD: bad(f"time harus siang atau malam, bukan '{when}'")
            elif name and not (plates.FOLDER / f"{name}_{when}.jpg").exists():
                bad(f"latar {name}_{when} belum dirender (tools/build_locations.py {name}:{when})")
        elif not shot.get("background"):
            bad("isi 'world' atau 'background'")
        for bg in shot.get("background", []):
            if not (ROOT / bg["image"]).exists(): bad(f"gambar tidak ada: {bg['image']}")
        for p in shot.get("props", []):
            if not (ROOT / p.get("prop", "") / "prop.json").is_file():
                bad(f"objek tidak ada: {p.get('prop')}")
        for c in shot.get("characters", []):
            rig_file = ROOT / c.get("rig", "") / "rig.json"
            if not rig_file.is_file():
                bad(f"rig tidak ada: {c.get('rig')}"); continue
            rig = json.loads(rig_file.read_text(encoding="utf-8"))
            for e in c.get("expressions", []):
                if e["name"] not in rig["expressions"]: bad(f"ekspresi '{e['name']}' tidak ada")
            for bone in c.get("bones", {}):
                if bone not in rig["bones"]: bad(f"tulang '{bone}' tidak ada")
            keys = [c.get("move", []), *c.get("bones", {}).values()]
            if any(k["t"] > shot["duration"] for track in keys for k in track):
                bad("ada keyframe melewati durasi shot")
    return errors

if __name__ == "__main__":
    errors = check(sys.argv[1])
    print("\n".join(errors) or "SCENE OK")
    sys.exit(1 if errors else 0)
