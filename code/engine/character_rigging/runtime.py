"""Character definition loader, expression/layer state, pose application and PNG composition."""
import json
from pathlib import Path
from dataclasses import dataclass, field
from PIL import Image, ImageChops
from .skeleton import Bone, Skeleton, Transform
from .timeline import Timeline

@dataclass
class CharacterDefinition:
    folder: Path
    manifest: dict
    expressions: dict = field(default_factory=dict)
    poses: dict = field(default_factory=dict)

class CharacterRig:
    def __init__(self, definition, skeleton):
        self.definition=definition; self.skeleton=skeleton
        self.expression="neutral"; self.pose="idle"
        self.layer_visibility={x["name"]:bool(x.get("visible",True)) for x in definition.manifest.get("layers",[])}
        self.layer_overrides={}; self.expression_overrides={}
        self.canvas=definition.manifest.get("canvas",{"width":1024,"height":1024})
        self.timeline=Timeline()

    def set_expression(self, expression_id):
        available=self.definition.expressions.get("expressions",{})
        if expression_id not in available and expression_id not in self.definition.manifest.get("expression_sets",[]):
            raise KeyError(f"Expression not defined: {expression_id}")
        self.expression=expression_id
        data=available.get(expression_id,{})
        variants={layer:data[key] for layer,key in (("mouth","mouth_variant"),("eyes","eye_variant"),("eyebrows","eyebrow_variant")) if key in data}
        variants.update(data.get("layer_variants",{}))
        self.expression_overrides=variants
        return self

    def set_pose(self, pose_id):
        poses=self.definition.poses.get("poses",{})
        if pose_id not in poses and pose_id not in self.definition.manifest.get("pose_sets",[]):
            raise KeyError(f"Pose not defined: {pose_id}")
        self.pose=pose_id
        data=poses.get(pose_id,{})
        for bone,values in (data.get("bone_transforms") or data.get("bones",{})).items():
            current=self.skeleton.bones[bone].local
            self.skeleton.set_local(bone,Transform(
                values.get("x",current.x),values.get("y",current.y),
                values.get("rotation",current.rotation),
                values.get("scale_x",current.scale_x),values.get("scale_y",current.scale_y)))
        return self

    def apply_timeline(self, time):
        for (target,prop),value in self.timeline.evaluate(time).items():
            if target in self.skeleton.bones and hasattr(self.skeleton.bones[target].local,prop):
                setattr(self.skeleton.bones[target].local,prop,value)
        return self

    def validate_assets(self):
        issues=[]
        for layer in self.definition.manifest.get("layers",[]):
            folder=self.definition.folder/layer.get("path","")
            if not folder.exists(): issues.append(f"Missing layer folder: {folder}")
            elif not list(folder.glob("*.png")): issues.append(f"No PNG artwork in layer folder: {folder}")
        return issues

    def render(self, output_path=None, layer_images=None):
        """Composite named RGBA PNG layers. Artwork is unwarped in v1; transforms are rig data."""
        w=int(self.canvas.get("width",1024)); h=int(self.canvas.get("height",1024))
        result=Image.new("RGBA",(w,h),(0,0,0,0))
        layer_images=layer_images or {}
        order=self.definition.manifest.get("layer_order",[])
        def depth(layer):
            name=layer["name"]
            return (order.index(name) if name in order else len(order), layer.get("z_index",0))
        layers=sorted(self.definition.manifest.get("layers",[]),key=depth)
        for layer in layers:
            name=layer["name"]
            if not self.layer_visibility.get(name,True): continue
            variant=self.expression_overrides.get(name)
            path=layer_images.get(name)
            if not path:
                candidates=[]
                if variant: candidates += [self.definition.folder/layer.get("path","")/f"{variant}.png"]
                candidates += sorted((self.definition.folder/layer.get("path","")).glob("*.png"))
                path=next((p for p in candidates if p.exists()),None)
            if path and Path(path).exists():
                image=Image.open(path).convert("RGBA")
                if image.size!=(w,h): image=image.resize((w,h),Image.Resampling.LANCZOS)
                result=Image.alpha_composite(result,image)
        if output_path: result.save(output_path)
        return result

def load_character(folder):
    folder=Path(folder)
    manifest=json.loads((folder/"character_manifest.json").read_text(encoding="utf-8"))
    expr_path=folder/"expressions"/"expression_library.json"
    pose_path=folder/"poses"/"pose_library.json"
    expressions=json.loads(expr_path.read_text()) if expr_path.exists() else {}
    poses=json.loads(pose_path.read_text()) if pose_path.exists() else {}
    # Library JSON menyimpan list; runtime butuh dict berindeks id.
    for data,key in ((expressions,"expressions"),(poses,"poses")):
        if isinstance(data.get(key),list):
            data[key]={item["id"]:item for item in data[key]}
    return CharacterDefinition(folder,manifest,expressions,poses)

def build_rig(character, rig_profile=None):
    profile=rig_profile or character.manifest.get("rig",{})
    names=profile.get("bones",["root"])
    # Standard parent map is overridable; unknown bones are safely parented to root.
    parents={"root":None,"torso":"root","neck":"torso","head":"neck",
      "upper_arm_L":"torso","forearm_L":"upper_arm_L","hand_L":"forearm_L",
      "upper_arm_R":"torso","forearm_R":"upper_arm_R","hand_R":"forearm_R",
      "thigh_L":"root","shin_L":"thigh_L","foot_L":"shin_L",
      "thigh_R":"root","shin_R":"thigh_R","foot_R":"shin_R"}
    custom=profile.get("hierarchy",{})
    bones=[]
    for name in names:
        parent=custom.get(name,parents.get(name))
        if parent not in names: parent=None
        limits=profile.get("rotation_limits",{}).get(name)
        bones.append(Bone(name,parent,profile.get("bone_lengths",{}).get(name,0),
                          Transform(),tuple(limits) if limits else None))
    return CharacterRig(character,Skeleton(bones))
