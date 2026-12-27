# Hybrid Animation Engine (2D)

Starter project for original, custom-asset 2D animation videos.

## Target
- 1440 x 2560 (vertical 9:16)
- 30 FPS
- MP4 / H.264 output through FFmpeg
- Layer-based character, background, camera, effects and editing

## 1. Install
Python 3.10+ recommended.

```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

Install FFmpeg and ensure `ffmpeg` is available in PATH if you want audio muxing.
Check with `ffmpeg -version`.

## 2. Run the sample
```bash
python main.py --scene config/scene.json --output output/demo.mp4 --preview
```

`--preview` renders at 720 x 1280 for faster testing. Remove it for the configured 1440 x 2560 output.

## 3. Replace the sample assets
- `assets/backgrounds/sample_bg.png`: full-frame background.
- `assets/characters/hero_neutral.png`: transparent character PNG.
- `assets/characters/hero_happy.png`: alternate facial expression PNG.
- `assets/characters/hero_surprised.png`: alternate facial expression PNG.

Keep the character PNGs the same canvas size and align the body consistently. Use transparent backgrounds.
For more complex characters, separate body parts into layers (body, eyes, mouth, arms) and extend the character compositor.

## 4. Scene configuration
Edit `config/scene.json`. Time values are seconds. Keyframes are interpolated with easing.
Character expression changes are specified as timed expression events.
Camera keyframes use normalized scale and pixel offsets.

## 5. Architecture
- `animation/keyframes.py`: interpolation and easing
- `animation/character.py`: character pose/expression selection and transforms
- `camera/camera.py`: zoom, pan and shake
- `effects/effects.py`: blur, glow, particles, tint
- `editing/transitions.py`: fade-in and fade-out
- `editing/audio.py`: optional FFmpeg audio mux
- `engine/renderer.py`: frame composition and video rendering

## Important
This is a procedural 2D compositing engine, not an automatic character animator.
It animates supplied artwork using transforms, expression swaps, keyframes and effects.
For detailed frame-by-frame acting, provide additional poses or separated character layers.
Use only artwork, audio and other assets you own or are licensed to use.


## 6. Video Analysis Engine (Stage 1)

Analyze an existing video to generate scene-change detections, sampled keyframes,
per-keyframe color palettes, and a timeline report:

```bash
python main.py --analyze "input/video.mp4" --analysis-dir "output/analysis"
```

Optional tuning:
```bash
python main.py --analyze "input/video.mp4" --analysis-dir "output/analysis" --scene-threshold 0.38 --keyframe-interval 1.5
```

Outputs:
- `analysis.json`: video metadata, scene-change scores, timeline, keyframes, palettes.
- `timeline.csv`: timeline suitable for spreadsheet review.
- `report.md`: human-readable report with embedded keyframe previews.
- `keyframe_*.jpg`: extracted keyframe images.

The scene detector compares HSV histograms between adjacent frames. Lower thresholds
detect more changes and may create false cuts; higher thresholds detect fewer cuts.
This is a classical CV baseline, not semantic AI shot detection. Test and tune it
with your footage before using the report as ground truth.

## 7. Universal Character Rigging System (Preparation)

This update adds a character-independent, design-driven structure for modular character art and reusable rigging:
- `references/art_style/`: all supplied visual references.
- `art_direction/`: visual style, design rules, and layer naming guidance.
- `character_system/`: template, layer slots, character manifest, expression and pose libraries, rig specification.
- `engine/character_rigging/`: planned engine integration/API structure.

Characters may use custom proportions, species, silhouette, clothing, and component topology. Canonical rig slots are mapping targets, not required anatomy. The rigging engine structure is currently a preparation/specification scaffold; automatic IK, mesh deformation, and full authoring tools are not yet implemented. See `character_system/rigging/rig_spec.md`.

## Stage 4: renderer 2.5D tanpa Blender
Butuh Python 3.10+, `pip install -r requirements.txt`, dan FFmpeg di PATH.

```bash
python render_stage4.py --preview   # 720x1280, untuk uji cepat
python render_stage4.py             # 1440x2560, 30 FPS, H.264
```

Semua adegan diatur di `config/scene_stage4.json`:
- `shots`: daftar adegan, disambung dengan hard cut
- `camera`, `shake`: zoom/pan dan guncangan
- `background[].depth`: parallax (>1 = di depan karakter), `blur`: depth of field
- `characters[].expressions`, `bones` (rot/x/y/sx/sy), `move` (posisi, squash, lift), `hold` (2 = on twos)
- `talk`: rentang waktu (detik, lokal per shot) saat mulut bergerak
- `project.audio`: path WAV 16-bit; mulut mengikuti volume audio di dalam rentang `talk`

Karakter baru: tiru `assets/characters/bibo/` (PNG per layer di canvas yang sama + `rig.json`).
`tools/make_demo_character.py` menimpa karakter demo jika dijalankan ulang.

## Latar 3D (tanpa Blender)
`python render_stage4.py --scene config/scene_3d.json --output output/3d.mp4 --preview`

Di sebuah shot, isi `"world"`: classroom, bedroom, cafe, street, park, atau space.
- `camera`: keyframe `x`, `y`, `z` (meter), `yaw` (derajat), `lens`
- karakter: `pos: [x, z]` di lantai dan `height` (meter); skala, bayangan, dan tertutup objek dihitung otomatis
- `blur`: blur latar di belakang karakter; `lift` 600 = lompat 1 meter
- World baru: tambahkan fungsi di `engine/world3d.py` dan daftarkan di `WORLDS`

Model 3D low-poly tanpa tekstur; semua dibuat dari kode, bukan aset unduhan.
Shot tanpa `"world"` tetap memakai latar berlapis 2D.

## Toon Studio
Episode contoh: `python render_stage4.py --preview`. Alur lengkap ada di `../SKILL.md`.
