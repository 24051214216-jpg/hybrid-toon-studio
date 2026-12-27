import os
import copy
import cv2
import numpy as np
from PIL import Image
from animation.character import render_character
from camera.camera import camera_state, apply_camera
from effects.effects import add_glow, apply_blur, apply_tint, apply_vignette, draw_particles
from editing.transitions import transition_alpha

class AnimationRenderer:
    def __init__(self, scene, preview=False):
        self.scene = scene
        p = scene["project"]
        self.width = int(p["width"] * (0.5 if preview else 1))
        self.height = int(p["height"] * (0.5 if preview else 1))
        self.fps = int(p["fps"])
        self.duration = float(p["duration"])
        self.background_path = p["background"]
        self.preview = preview

    def render_frame(self, time_s):
        bg = Image.open(self.background_path).convert("RGBA").resize(
            (self.width, self.height), Image.Resampling.LANCZOS
        )
        for char in self.scene.get("characters", []):
            char_spec = char
            if self.preview:
                char_spec = copy.deepcopy(char)
                for kf in char_spec.get("keyframes", []):
                    for key in ("x", "y"):
                        if key in kf:
                            kf[key] *= 0.5
                    if "scale" in kf:
                        kf["scale"] *= 0.5
            sprite, (x, y) = render_character(char_spec, time_s, (self.width, self.height))
            bg.alpha_composite(sprite, (x, y))

        fx = self.scene.get("effects", {})
        bg = draw_particles(bg, time_s, fx.get("particles", {}))
        bg = apply_tint(bg, fx.get("tint"))
        bg = apply_vignette(bg, float(fx.get("vignette", 0)))

        cam = self.scene.get("camera", {})
        state = camera_state(cam, time_s)
        if self.preview:
            state["x"] *= 0.5
            state["y"] *= 0.5
        bg = apply_camera(bg, state)

        edit = self.scene.get("editing", {})
        alpha = transition_alpha(
            time_s, self.duration, self.duration,
            edit.get("transition_in"), edit.get("transition_out")
        )
        if alpha < 1:
            overlay = Image.new("RGBA", bg.size, (0, 0, 0, int(255 * (1-alpha))))
            bg = Image.alpha_composite(bg, overlay)
        return bg.convert("RGB")

    def render(self, output_path):
        os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(output_path, fourcc, self.fps, (self.width, self.height))
        if not writer.isOpened():
            raise RuntimeError("OpenCV gagal membuka VideoWriter. Periksa codec dan path output.")
        total_frames = int(self.duration * self.fps)
        try:
            for frame_index in range(total_frames):
                t = frame_index / self.fps
                frame = np.asarray(self.render_frame(t))
                writer.write(cv2.cvtColor(frame, cv2.COLOR_RGB2BGR))
                if frame_index % self.fps == 0:
                    print(f"Rendering: {frame_index}/{total_frames} frames ({t:.1f}s)")
        finally:
            writer.release()
        return output_path
