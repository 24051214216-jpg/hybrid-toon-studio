"""Gerak hidup per anggota tubuh: napas, ayunan, gestur bicara, reaksi emosi, dan berjalan.
Hasilnya offset tambahan per tulang, jadi keyframe di scene JSON tetap berlaku."""
import math

TAU = 2 * math.pi
# emosi -> (lengan terbuka, siku menekuk, kepala turun, badan condong, pantulan)
EMOTION = {
    "happy": (8, 10, -3, 0, .6), "senyum": (3, 5, -2, 0, .2), "laughing": (14, 25, -4, 0, 1.0),
    "surprised": (38, 35, -8, 0, 0), "shock": (48, 30, -10, 0, 0), "kaget": (38, 35, -8, 0, 0),
    "angry": (18, 45, 6, 3, 0), "teriak": (30, 50, -4, 4, .3), "sad": (-4, 0, 16, -2, 0),
    "kecewa": (-3, 0, 13, -2, 0), "crying": (10, 70, 14, 0, .4), "cemas": (6, 60, 5, -2, 0),
    "awkward": (4, 30, 4, 2, 0), "takut": (10, 65, 8, -4, 0), "malu": (-2, 30, 12, -3, 0),
    "smug": (12, 50, -5, -3, 0), "curiga": (6, 40, 3, 4, 0), "ngantuk": (-3, 0, 14, 3, 0),
    "terpesona": (10, 55, -6, 0, .2),
}

def spring(age):
    """0 -> 1 dengan sedikit lewat lalu kembali (follow-through)."""
    return 0 if age <= 0 else 1 - math.exp(-6.5 * age) * math.cos(11 * age)

def smooth(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)

def offsets(t, emotion="neutral", age=99, talk=None, seed=0, walking=0):
    """talk = (mulai, selesai) bila sedang bicara. walking = 0..1. age = umur ekspresi (detik)."""
    out = {}
    def add(bone, **values):
        slot = out.setdefault(bone, {})
        for key, value in values.items():
            slot[key] = slot.get(key, 0) + value
    p = t + seed * 1.7                                   # tiap karakter tidak serempak
    sway = math.sin(p * TAU * .23)
    add("torso", rot=1.3 * sway, y=1.5 * math.sin(p * TAU * .7))
    add("head", rot=2.0 * math.sin(p * TAU * .23 - .9) + 1.0 * math.sin(p * TAU * .41),
        y=3.0 * math.sin(p * TAU * .7 - .8))
    for side, sign in (("L", 1), ("R", -1)):
        lag = .6 if side == "R" else 0
        add(f"arm_{side}", rot=sign * (2.5 + 2.5 * math.sin(p * TAU * .7 - 1.2 - lag)))
        add(f"forearm_{side}", rot=sign * 4.0 * math.sin(p * TAU * .7 - 2.0 - lag))

    opened, bent, drop, lean, bounce = EMOTION.get(emotion, (0, 0, 0, 0, 0))
    k = spring(age)
    add("head", y=drop * k, rot=lean * .6 * k)
    add("torso", rot=lean * k, y=drop * .25 * k)
    for side, sign in (("L", 1), ("R", -1)):
        add(f"arm_{side}", rot=sign * opened * k)
        add(f"forearm_{side}", rot=sign * bent * spring(age - .07))
    if bounce:
        hop = abs(math.sin(t * TAU * 2.6))
        add("torso", y=-7 * bounce * hop)
        add("head", y=-4 * bounce * abs(math.sin(t * TAU * 2.6 - .7)))
    if emotion in ("crying", "takut", "teriak"):
        add("torso", x=2.2 * math.sin(t * 47))
        add("head", x=2.8 * math.sin(t * 47 - 1))

    if talk:
        start, end = talk
        env = smooth((t - start) / .25) * smooth((end - t) / .25)
        add("head", y=env * 7 * abs(math.sin(t * 8.5)), rot=env * 3.2 * math.sin(t * 4.3 + seed))
        add("torso", rot=env * 1.4 * math.sin(t * 2.9))
        beat = (t - start) / 1.3                          # tangan bergantian memberi penekanan
        side, sign = (("R", -1), ("L", 1))[(int(beat) + seed) % 2]
        g = env * math.sin(math.pi * (beat % 1)) ** .7
        add(f"arm_{side}", rot=sign * 26 * g)
        add(f"forearm_{side}", rot=sign * (48 * g + 12 * g * math.sin(t * 9)))

    if walking:
        step = t * TAU * 1.9
        for side, sign, phase in (("L", 1, 0), ("R", -1, math.pi)):
            up = max(0, math.sin(step + phase))
            add(f"leg_{side}", y=-20 * up * walking, rot=sign * 7 * up * walking)
            add(f"shin_{side}", rot=-sign * 12 * up * walking, y=-8 * up * walking)
            add(f"arm_{side}", rot=sign * 14 * math.sin(step + phase + math.pi) * walking)
            add(f"forearm_{side}", rot=sign * 10 * walking)
        add("torso", rot=3 * math.sin(step) * walking, y=-7 * abs(math.cos(step)) * walking)
        add("head", rot=-2 * math.sin(step - .6) * walking)
    return out

def apply(pose, extra, bones):
    for bone, values in extra.items():
        if bone not in bones:
            continue
        slot = pose.setdefault(bone, {})
        for key, value in values.items():
            slot[key] = slot.get(key, 0) + value
    return pose
