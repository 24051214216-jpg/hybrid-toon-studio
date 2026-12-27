from PIL import Image
from animation.keyframes import sample_keyframes

def active_expression(events, time_s, fallback="neutral"):
    current = fallback
    for event in sorted(events, key=lambda e: e["t"]):
        if event["t"] <= time_s:
            current = event["expression"]
        else:
            break
    return current

def render_character(spec, time_s, canvas_size):
    expr = active_expression(spec.get("expression_events", []), time_s)
    image_path = spec["expressions"].get(expr) or spec["expressions"][next(iter(spec["expressions"]))]
    sprite = Image.open(image_path).convert("RGBA")

    pose = sample_keyframes(
        spec.get("keyframes", []), time_s,
        {"x": canvas_size[0] / 2, "y": canvas_size[1] / 2, "scale": 1.0, "rotation": 0.0}
    )
    target_w = max(1, int(sprite.width * pose["scale"]))
    target_h = max(1, int(sprite.height * pose["scale"]))
    sprite = sprite.resize((target_w, target_h), Image.Resampling.LANCZOS)
    if pose["rotation"]:
        sprite = sprite.rotate(-pose["rotation"], resample=Image.Resampling.BICUBIC, expand=True)

    x = int(pose["x"] - sprite.width / 2)
    y = int(pose["y"] - sprite.height / 2)
    return sprite, (x, y)
