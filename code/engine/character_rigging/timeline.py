"""Deterministic keyframe timeline with linear and smooth interpolation."""
from dataclasses import dataclass
from typing import List

@dataclass
class Keyframe:
    time: float
    value: float
    interpolation: str = "linear"

@dataclass
class Track:
    target: str
    property: str
    keyframes: List[Keyframe]

    def sample(self, time):
        keys=sorted(self.keyframes,key=lambda k:k.time)
        if not keys: return 0.0
        if time<=keys[0].time: return keys[0].value
        if time>=keys[-1].time: return keys[-1].value
        for a,b in zip(keys,keys[1:]):
            if a.time<=time<=b.time:
                p=(time-a.time)/(b.time-a.time)
                if a.interpolation=="smooth": p=p*p*(3-2*p)
                return a.value+(b.value-a.value)*p
        return keys[-1].value

class Timeline:
    def __init__(self, tracks=None): self.tracks=list(tracks or [])
    def evaluate(self,time):
        return {(t.target,t.property):t.sample(time) for t in self.tracks}
    def duration(self):
        return max((k.time for t in self.tracks for k in t.keyframes),default=0.0)
