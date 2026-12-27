"""Objek bergerak (kipas, motor, dll): bagian diam dan bagian bergerak seperti rig karakter.
assets/props/<nama>/prop.json berisi bones, layers, dan 'gerak' per tulang."""
import math

def pose(rig, t, on=True, travelled=0.0, meters_per_px=.002):
    """travelled = jarak tempuh (meter, positif = ke kiri) untuk memutar roda."""
    out = {}
    for bone, m in rig.get("gerak", {}).items():
        kind, p = m["jenis"], {}
        if kind == "putar" and on:                        # derajat per detik
            p["rot"] = (t * m["kecepatan"]) % 360
        elif kind == "roda":                              # menggelinding sesuai jarak
            p["rot"] = -math.degrees(travelled / (m["radius"] * meters_per_px)) % 360
        elif kind == "ayun" and on:
            p["rot"] = m["amp"] * math.sin(t * 2 * math.pi * m["frekuensi"])
        elif kind == "geleng" and on:                     # menoleh kiri-kanan (dilihat dari depan)
            a = math.radians(m["amp"]) * math.sin(t * 2 * math.pi * m["frekuensi"])
            p["sx"], p["x"] = math.cos(a), math.sin(a) * m.get("geser", 40)
        elif kind == "getar" and on:
            p["y"] = m["amp"] * math.sin(t * 2 * math.pi * m["frekuensi"])
            p["rot"] = .12 * m["amp"] * math.sin(t * 2 * math.pi * m["frekuensi"] * .73)
        out[bone] = p
    return out
