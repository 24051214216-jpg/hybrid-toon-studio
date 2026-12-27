import math

def ease_value(t, mode="linear"):
    t = max(0.0, min(1.0, float(t)))
    if mode == "ease_in":
        return t * t
    if mode == "ease_out":
        return 1 - (1 - t) ** 2
    if mode == "ease_in_out":
        return 3 * t * t - 2 * t * t * t
    if mode == "back_out":
        c1, c3 = 1.70158, 2.70158
        return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2
    return t

def sample_keyframes(keyframes, time_s, defaults):
    if not keyframes:
        return dict(defaults)
    frames = sorted(keyframes, key=lambda k: k["t"])
    if time_s <= frames[0]["t"]:
        return {**defaults, **frames[0]}
    if time_s >= frames[-1]["t"]:
        return {**defaults, **frames[-1]}
    for a, b in zip(frames, frames[1:]):
        if a["t"] <= time_s <= b["t"]:
            span = max(1e-9, b["t"] - a["t"])
            u = ease_value((time_s - a["t"]) / span, b.get("ease", "linear"))
            out = dict(defaults)
            for key in defaults:
                av = a.get(key, defaults[key])
                bv = b.get(key, av)
                if isinstance(av, (int, float)) and isinstance(bv, (int, float)):
                    out[key] = av + (bv - av) * u
                else:
                    out[key] = av
            out["t"] = time_s
            return out
    return dict(defaults)
