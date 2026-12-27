import unittest
from engine.character_rigging.skeleton import Bone, Skeleton, Transform
from engine.character_rigging.timeline import Keyframe, Track, Timeline

class RigRuntimeTests(unittest.TestCase):
    def test_parent_world_transform(self):
        rig=Skeleton([Bone("root",None,local=Transform(10,20,90)),
                      Bone("head","root",local=Transform(0,5,10))])
        x,y,r,sx,sy=rig.world("head")
        self.assertAlmostEqual(x,5)
        self.assertAlmostEqual(y,20)
        self.assertAlmostEqual(r,100)

    def test_rotation_limit(self):
        bone=Bone("arm",rotation_limit=(-45,45))
        rig=Skeleton([bone]); rig.set_local("arm",Transform(rotation=90))
        self.assertEqual(rig.bones["arm"].local.rotation,45)

    def test_linear_keyframe(self):
        track=Track("head","rotation",[Keyframe(0,0),Keyframe(2,90)])
        self.assertEqual(track.sample(1),45)

    def test_smooth_keyframe(self):
        track=Track("head","rotation",[Keyframe(0,0,"smooth"),Keyframe(2,100)])
        self.assertEqual(track.sample(1),50)

if __name__=="__main__": unittest.main()
