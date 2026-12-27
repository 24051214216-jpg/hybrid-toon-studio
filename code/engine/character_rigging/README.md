# Functional Universal Character Rigging Engine — Stage 3

Stage 3 adds a working Python runtime on top of the Stage 2 project while retaining its references, art direction, manifest, layer folders, and existing Hybrid Animation Engine modules.

## Implemented
- Character manifest and expression/pose JSON loading
- Universal 2D bone hierarchy with parent transforms and world-space evaluation
- Per-bone local transforms: translation, rotation, scale
- Optional rotation limits and custom bone hierarchy mapping
- Expression state with layer-variant mapping
- Pose application from JSON bone transforms
- Linear and smooth keyframe timeline sampling
- Layer visibility and z-order control
- RGBA PNG layer compositing to a character frame
- Asset-folder validation helper

## Quick start
From this folder:

```bash
python -m pip install -r requirements.txt
python - <<'PY'
from engine.character_rigging import load_character, build_rig
character = load_character("character_system")
rig = build_rig(character)
rig.set_expression("happy")
rig.set_pose("idle")
frame = rig.render("output_character.png")
print("Bones:", rig.skeleton.snapshot())
print("Asset checks:", rig.validate_assets())
PY
```

## Layer artwork contract
Each layer folder accepts transparent PNGs on a shared canvas. Use names like `head/base.png`, `eyes/neutral.png`, `eyes/happy.png`, `mouth/neutral.png`, `mouth/laughing.png`. Manifest paths and expression `layer_variants` can override names. Keep pivots/anchors aligned across expression variants.

## Runtime limits in this stage
This is a functional 2D cutout transform rig and layer compositor. It evaluates skeleton transforms and animation keyframes, but does not yet warp artwork around bones. IK solving, mesh deformation, a visual rig editor, audio-driven lip-sync, and a packaged GUI are future stages. The supplied reference images are preserved as style/reference assets, not automatically segmented into production-ready character layers.
