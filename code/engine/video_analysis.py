"""
Video Analysis Engine: scene-change detection, keyframe extraction, color palette,
and a machine-readable + Markdown timeline report.
Uses OpenCV and Pillow; no external model/API required.
"""
from __future__ import annotations
import csv
import json
import math
from pathlib import Path
from typing import Any
import cv2
import numpy as np
from PIL import Image

def _timecode(seconds: float) -> str:
    ms = max(0, int(round(seconds * 1000)))
    h, rem = divmod(ms, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"

def _histogram(frame: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    hist = cv2.calcHist([hsv], [0, 1], None, [32, 32], [0, 180, 0, 256])
    cv2.normalize(hist, hist)
    return hist

def _palette(frame: np.ndarray, count: int = 6) -> list[dict[str, Any]]:
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    small = cv2.resize(rgb, (max(1, min(160, rgb.shape[1])), max(1, min(160, rgb.shape[0]))))
    pixels = np.float32(small.reshape(-1, 3))
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.8)
    k = min(count, len(pixels))
    _, labels, centers = cv2.kmeans(pixels, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    freq = np.bincount(labels.flatten(), minlength=k)
    order = np.argsort(freq)[::-1]
    return [{"hex": "#{:02X}{:02X}{:02X}".format(*np.uint8(centers[i])),
             "rgb": [int(v) for v in np.uint8(centers[i])],
             "share": round(float(freq[i] / len(pixels)), 4)} for i in order]

def analyze_video(video_path: str | Path, output_dir: str | Path,
                  scene_threshold: float = 0.42, keyframe_interval: float = 2.0,
                  palette_colors: int = 6) -> dict[str, Any]:
    video_path, output_dir = Path(video_path), Path(output_dir)
    if not video_path.is_file():
        raise FileNotFoundError(f"Video tidak ditemukan: {video_path}")
    output_dir.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError("Video gagal dibuka. Pastikan format didukung OpenCV.")
    fps = cap.get(cv2.CAP_PROP_FPS) or 0
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    duration = frame_count / fps if fps > 0 else 0
    scenes, candidates = [], []
    previous_hist = None
    frame_idx = 0
    while True:
        ok, frame = cap.read()
        if not ok: break
        sec = frame_idx / fps if fps > 0 else 0
        hist = _histogram(frame)
        diff = float(cv2.compareHist(previous_hist, hist, cv2.HISTCMP_BHATTACHARYYA)) if previous_hist is not None else 0.0
        candidates.append((sec, frame_idx, diff))
        if previous_hist is not None and diff >= scene_threshold:
            scenes.append({"time_seconds": round(sec, 3), "timecode": _timecode(sec),
                           "frame": frame_idx, "change_score": round(diff, 4)})
        previous_hist = hist
        frame_idx += 1
    cap.release()
    if not candidates:
        raise RuntimeError("Tidak ada frame yang berhasil dibaca.")

    # Include first frame, scene boundaries, and strongest change near each interval.
    selected = {0}
    selected.update(s["frame"] for s in scenes)
    step = max(1, int((fps or 1) * keyframe_interval))
    for start in range(0, frame_idx, step):
        end = min(frame_idx, start + step)
        window = [c for c in candidates[start:end] if c[1] > 0]
        if window:
            selected.add(max(window, key=lambda x: x[2])[1])
        else:
            selected.add(start)
    keyframes = []
    for idx in sorted(selected):
        cap = cv2.VideoCapture(str(video_path))
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ok, frame = cap.read()
        cap.release()
        if not ok: continue
        sec = idx / fps if fps > 0 else 0
        image_name = f"keyframe_{idx:06d}.jpg"
        image_path = output_dir / image_name
        cv2.imwrite(str(image_path), frame, [cv2.IMWRITE_JPEG_QUALITY, 92])
        keyframes.append({"frame": idx, "time_seconds": round(sec, 3),
                          "timecode": _timecode(sec), "file": image_name,
                          "change_score": round(candidates[idx][2], 4),
                          "palette": _palette(frame, palette_colors)})

    # Scene ranges are bounded by detected cuts; scene 1 begins at zero.
    boundaries = [0] + [s["time_seconds"] for s in scenes] + [duration]
    timeline = []
    for n in range(len(boundaries)-1):
        start, end = boundaries[n], boundaries[n+1]
        timeline.append({"scene": n+1, "start_seconds": round(start,3),
                         "end_seconds": round(end,3), "duration_seconds": round(max(0,end-start),3),
                         "start_timecode": _timecode(start), "end_timecode": _timecode(end),
                         "keyframe": next((k["file"] for k in keyframes if abs(k["time_seconds"]-start)<0.05), None)})

    report = {"source": str(video_path.resolve()), "video": {"width": width, "height": height,
              "fps": round(fps,3), "frame_count": frame_idx, "duration_seconds": round(duration,3),
              "duration_timecode": _timecode(duration)}, "settings": {"scene_threshold": scene_threshold,
              "keyframe_interval_seconds": keyframe_interval, "palette_colors": palette_colors},
              "scene_changes": scenes, "timeline": timeline, "keyframes": keyframes}
    (output_dir/"analysis.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    with (output_dir/"timeline.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=list(timeline[0].keys()) if timeline else ["scene"])
        writer.writeheader(); writer.writerows(timeline)
    lines = ["# Video Analysis Report", "", f"- **File:** `{video_path.name}`",
             f"- **Resolution:** {width} × {height}", f"- **FPS:** {fps:.2f}",
             f"- **Frames:** {frame_idx}", f"- **Duration:** {_timecode(duration)}",
             f"- **Detected scene changes:** {len(scenes)}", f"- **Keyframes:** {len(keyframes)}", "",
             "## Timeline", "", "| Scene | Start | End | Duration | Keyframe |", "|---:|---:|---:|---:|---|"]
    for t in timeline:
        lines.append(f"| {t['scene']} | {t['start_timecode']} | {t['end_timecode']} | {t['duration_seconds']:.3f}s | {t['keyframe'] or '-'} |")
    lines += ["", "## Scene changes", "", "| Time | Frame | Change score |", "|---|---:|---:|"]
    lines += [f"| {s['timecode']} | {s['frame']} | {s['change_score']:.4f} |" for s in scenes]
    lines += ["", "## Keyframes and color palettes", ""]
    for k in keyframes:
        lines.append(f"### {k['timecode']} — frame {k['frame']}")
        lines.append(f"![Keyframe]({k['file']})")
        lines.append("Palette: " + " ".join(f"`{c['hex']} ({c['share']:.0%})`" for c in k["palette"]))
        lines.append("")
    (output_dir/"report.md").write_text("\n".join(lines), encoding="utf-8")
    return report
