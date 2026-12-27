import unittest
from engine.character_rigging import load_character, build_rig
from engine.stage4 import Character

class Stage4Tests(unittest.TestCase):
    def test_stage3_expression_library_loads(self):
        rig = build_rig(load_character("character_system"))
        rig.set_expression("happy").set_pose("idle")
        self.assertEqual(rig.expression_overrides["mouth"], "happy")

    def test_child_bone_follows_parent(self):
        c = Character("assets/characters/bibo")
        moved = c.matrices({"torso": {"x": 10}})
        self.assertAlmostEqual(moved["head"][0, 2], 10)
        self.assertAlmostEqual(moved["leg_L"][0, 2], 0)

if __name__ == "__main__":
    unittest.main()

class World3DTests(unittest.TestCase):
    def test_all_worlds_render_and_move_with_camera(self):
        from engine.world3d import WORLDS, World, Camera
        base = {"x": 0, "y": 1.5, "z": 0, "yaw": 0, "lens": 1.25}
        for name in WORLDS:
            w = World(name)
            a = w.backdrop(Camera((180, 320), base))
            b = w.backdrop(Camera((180, 320), {**base, "x": 1, "yaw": 10}))
            self.assertTrue((a != b).any(), name)

    def test_objects_draw_in_every_world(self):
        from engine.world3d import WORLDS, World, Camera
        cam = Camera((180, 320), {"x": 0, "y": 1.5, "z": 0, "yaw": 0, "lens": 1.25})
        for name in WORLDS:
            w = World(name)
            w.draw_objects(w.backdrop(cam), cam, -1e9, 1e9)
