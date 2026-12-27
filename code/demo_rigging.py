"""Minimal runtime smoke test. Run from project root: python demo_rigging.py"""
from engine.character_rigging import load_character, build_rig
character = load_character("character_system")
rig = build_rig(character)
rig.set_expression("happy")
rig.set_pose("idle")
print("World transforms:")
for name, transform in rig.skeleton.snapshot().items():
    print(f"  {name}: {transform}")
print("Layer validation:", rig.validate_assets())
rig.render("rig_preview.png")
print("Rendered rig_preview.png (transparent if no layer PNGs are authored yet).")
