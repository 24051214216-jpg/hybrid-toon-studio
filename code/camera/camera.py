import math
from animation.keyframes import sample_keyframes

def camera_state(spec, time_s):
    state = sample_keyframes(
        spec.get("keyframes", []), time_s,
        {"zoom": 1.0, "x": 0.0, "y": 0.0}
    )
    shake = spec.get("shake", {})
    if shake and shake.get("start", 0) <= time_s <= shake.get("end", -1):
        amp = shake.get("amplitude", 0)
        freq = shake.get("frequency", 20)
        phase = time_s * freq * 2 * math.pi
        state["x"] += math.sin(phase) * amp
        state["y"] += math.cos(phase * 1.13) * amp
    return state

def apply_camera(image, state):
    from PIL import Image
    w, h = image.size
    zoom = max(0.01, float(state["zoom"]))
    crop_w, crop_h = w / zoom, h / zoom
    cx = w / 2 + state["x"]
    cy = h / 2 + state["y"]
    left = max(0, min(w - crop_w, cx - crop_w / 2))
    top = max(0, min(h - crop_h, cy - crop_h / 2))
    crop = image.crop((int(left), int(top), int(left + crop_w), int(top + crop_h)))
    return crop.resize((w, h), Image.Resampling.LANCZOS)
