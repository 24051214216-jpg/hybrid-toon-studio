import argparse
import json
import os
from engine.renderer import AnimationRenderer
from editing.audio import mux_audio

def main():
    parser = argparse.ArgumentParser(description="Hybrid 2D Animation Engine")
    parser.add_argument("--analyze", help="Analyze an input video instead of rendering a scene")
    parser.add_argument("--analysis-dir", default="output/analysis", help="Folder for analysis outputs")
    parser.add_argument("--scene-threshold", type=float, default=0.42, help="Scene cut threshold (0-1)")
    parser.add_argument("--keyframe-interval", type=float, default=2.0, help="Keyframe sampling interval in seconds")
    parser.add_argument("--scene", default="config/scene.json")
    parser.add_argument("--output", default="output/demo.mp4")
    parser.add_argument("--preview", action="store_true", help="Render at half resolution")
    args = parser.parse_args()

    if args.analyze:
        from engine.video_analysis import analyze_video
        report = analyze_video(args.analyze, args.analysis_dir,
                               scene_threshold=args.scene_threshold,
                               keyframe_interval=args.keyframe_interval)
        print(f"Analysis complete: {args.analysis_dir}")
        print(f"Scenes detected: {len(report['scene_changes'])}; keyframes: {len(report['keyframes'])}")
        print("Files: analysis.json, timeline.csv, report.md, keyframe_*.jpg")
        return

    with open(args.scene, "r", encoding="utf-8") as f:
        scene = json.load(f)

    renderer = AnimationRenderer(scene, preview=args.preview)
    temp_video = args.output
    renderer.render(temp_video)

    audio_path = scene["project"].get("audio")
    if audio_path:
        final_path = os.path.splitext(args.output)[0] + "_audio.mp4"
        mux_audio(temp_video, audio_path, final_path)
        print(f"Final video with audio: {final_path}")
    else:
        print(f"Video selesai: {temp_video}")

if __name__ == "__main__":
    main()
