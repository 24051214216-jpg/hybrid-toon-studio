"""Simple hierarchical 2D skeleton with local transforms and world-space evaluation."""
from dataclasses import dataclass, field
from math import cos, sin, radians
from typing import Dict, Optional, Tuple

@dataclass
class Transform:
    x: float = 0.0
    y: float = 0.0
    rotation: float = 0.0
    scale_x: float = 1.0
    scale_y: float = 1.0

@dataclass
class Bone:
    name: str
    parent: Optional[str] = None
    length: float = 0.0
    local: Transform = field(default_factory=Transform)
    rotation_limit: Optional[Tuple[float, float]] = None

class Skeleton:
    def __init__(self, bones):
        self.bones: Dict[str, Bone] = {b.name: b for b in bones}
        self._validate()

    def _validate(self):
        for b in self.bones.values():
            if b.parent and b.parent not in self.bones:
                raise ValueError(f"Bone '{b.name}' has missing parent '{b.parent}'")
        for name in self.bones:
            seen=set(); cur=name
            while cur:
                if cur in seen: raise ValueError(f"Skeleton cycle at '{cur}'")
                seen.add(cur); cur=self.bones[cur].parent

    def set_local(self, name, transform):
        if name not in self.bones: raise KeyError(name)
        bone=self.bones[name]
        if bone.rotation_limit:
            lo,hi=bone.rotation_limit
            transform.rotation=max(lo,min(hi,transform.rotation))
        bone.local=transform

    def world(self, name):
        """Return (x,y,rotation,scale_x,scale_y) in world coordinates."""
        b=self.bones[name]; t=b.local
        if not b.parent: return (t.x,t.y,t.rotation,t.scale_x,t.scale_y)
        px,py,pr,psx,psy=self.world(b.parent)
        a=radians(pr); x=t.x*psx; y=t.y*psy
        return (px+x*cos(a)-y*sin(a), py+x*sin(a)+y*cos(a),
                pr+t.rotation, psx*t.scale_x, psy*t.scale_y)

    def snapshot(self):
        return {n: self.world(n) for n in self.bones}
