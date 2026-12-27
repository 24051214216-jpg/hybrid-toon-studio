import argparse
from engine.stage4 import Renderer

ap = argparse.ArgumentParser(description="Render scene (tanpa Blender)")
ap.add_argument("--scene", default="config/episode_contoh.json")
ap.add_argument("--output", default="output/video.mp4")
ap.add_argument("--preview", action="store_true", help="render 720x1280")
ap.add_argument("--shot", type=int, help="render satu shot saja (mulai dari 0)")
a = ap.parse_args()
Renderer(a.scene, 0.5 if a.preview else 1.0).render(a.output, a.shot)
print("Selesai:", a.output)
