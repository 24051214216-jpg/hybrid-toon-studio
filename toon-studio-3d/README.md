# Toon Studio 3D — Film 9:16 dari Naskah (WebGL2 + Chrome Headless + FFmpeg)

Paket mandiri untuk mengubah **naskah teks apa pun** menjadi film animasi 3D vertikal
1080×1920 @30 fps dengan 11 fitur render nyata (procedural noise, bump, roughness, SSAO,
directional shadow, subsurface scattering, planar reflection, fresnel rim, distance fog,
emissive bloom, ACES), 11 rig tokoh asli, prompt bar, caption karaoke, stempel komik,
kartu judul/akhir dari naskah, dan audio prosedural murni JS (tanpa TTS/sampel).

Skill OpenCode ada di [`SKILL.md`](SKILL.md) (salinan siap pasang di `skill/`; salinan global
di mesin pembuat: `~/.config/opencode/skills/toon-studio-3d/`).

## Mulai cepat

Prasyarat: Node 18+, `playwright-core` (atau `playwright`), Chrome/Chromium/Edge, ffmpeg + ffprobe.
Path tool bisa dioverride lewat env `FFMPEG_PATH`, `FFPROBE_PATH`, `CHROME_PATH`,
`TOON_PLAYWRIGHT_PKG`, `TOON_TMP`.

```powershell
# 0. cek toolchain
node -e "import('./scripts/toon-env.mjs').then(m=>console.log(m.toolchainReport()))"

# 1. tulis / siapkan naskah (lihat references/format-naskah.md & templates/naskah-template.md)
#    contoh siap pakai:
node tools/naskah-ke-timeline.mjs examples/naskah-contoh-singkat.md --check

# 2. satu perintah: naskah -> script.js -> audio -> probe -> stills/proofsheet/debug -> MP4 -> sheet -> check
node scripts/build-finale.mjs --naskah examples/naskah-contoh-singkat.md --out out/contoh-sate-level-5-9x16.mp4
```

Hasil uji mode generik ("SATE LEVEL 5", 4 shot, 12,8 dtk, 384 frame) ada di `out/`:
`contoh-sate-level-5-9x16.mp4` (30,95 MB, h264 High 1080×1920 30/1 + AAC 44,1 kHz stereo;
loudness mean −19,7 dB / peak −0,3 dB; dekode penuh bersih; `check-finale` SEMUA CEK LULUS),
`contoh-sate-stills/` (4 still), `contoh-sate-level-5-9x16-proofsheet.jpg` (12 panel 11 fitur),
`contoh-sate-level-5-9x16-sheet.jpg`. Salin naskah contoh lalu ubah judul, shot, dialog, dan stempel
untuk cerita sendiri.

`build-finale.mjs --naskah` menulis ulang `src/finale/script.js` (backup otomatis di folder temp;
tambahkan `--restore-script` untuk memulihkan timeline sebelumnya setelah build selesai).

Untuk **preset JAMU LEVEL 5** (46,4 dtk, 12 shot, sutradara khusus + audio khusus):

```powershell
node scripts/build-finale.mjs --out out/jamu-level-5-9x16.mp4 --audio out/audio-finale.wav `
  --stills out/finale-stills --proofsheet out/bukti-11-fitur.jpg --debug out/finale-debug `
  --sheet out/jamu-sheet.jpg --sheet-dir out/sheet-jamu --kf 18
```

Regenerasi timeline JAMU dari naskahnya:
`node tools/naskah-ke-timeline.mjs examples/naskah-jamu-level-5.md -o src/finale/script.js`
(round-trip identik dengan `script.js` JAMU + `META`).

## Struktur

| Path | Isi |
|---|---|
| `SKILL.md`, `skill/` | Skill OpenCode universal + referensi/template/contoh. |
| `references/format-naskah.md` | Spesifikasi lengkap format naskah. |
| `templates/naskah-template.md` | Kerangka naskah siap isi. |
| `examples/` | `naskah-contoh-singkat.md` (generik), `naskah-jamu-level-5.md` (preset JAMU). |
| `tools/naskah-ke-timeline.mjs` | Parser + validator + emitter naskah → `src/finale/script.js`. |
| `tools/make-timeline-audio.mjs` | Sintesis soundtrack generik dari timeline (44,1 kHz stereo 16-bit). |
| `tools/make-finale-audio.mjs` | Sintesis soundtrack khusus preset JAMU. |
| `scripts/build-finale.mjs` | Pipeline satu perintah + verifikasi. |
| `scripts/render-finale.mjs` | `probe`, `stills`, `debug`, `proofsheet`, `render`, `sheet`. |
| `scripts/check-finale.mjs` | Verifikasi deliverable (ffprobe, dekode penuh, loudness, bukti). |
| `scripts/toon-env.mjs` | Deteksi toolchain portabel. |
| `src/finale/` | Mesin film: `script.js` (timeline), `film.js` (sutradara generik + JAMU), `ui.js`, `world.js`, shader, rig, dunia. |
| `assets/cast/` | 11 rig tokoh asli (770 layer PNG). |
| `finale.html` | Player interaktif + API capture. |
| `out/` | Bukti: film contoh SATE + stills/proofsheet/sheet, `bukti-11-fitur.jpg`, `jamu-sheet.jpg`. |
| `ANALISIS-3.md` | Analisis teknis mendetail film JAMU LEVEL 5 (11 fitur render, shot, batasan). |

## Mode generik vs preset JAMU

- **Generik** (`META.preset` kosong): `film.js` → `filmAtGeneric(t)` (6 pola kamera berbasis shot,
  penempatan pemain di panggung, ekspresi/pose generik, partikel uap/bara/percikan, flash & guncangan);
  `ui.js` → kartu judul/akhir dari `META` (judul, subjudul, tagline, daftar pemain, detik), prompt bar,
  caption karaoke, stempel, gauge label `META.gauge` (default `ENERGI`); audio dari
  `make-timeline-audio.mjs`; overlay `drawTitleCardGeneric` + `drawEndCardGeneric`.
  Semua fungsi murni `t` (deterministik).
- **Preset `jamu`**: jalur kode JAMU asli dipertahankan (`IS_JAMU`): kamera per shot, akting 11 tokoh,
  gelas jamu, gauge `PEDAS`, pill Jarot, kartu judul/akhir JAMU, audio `make-finale-audio.mjs`.

## Catatan

- Video JAMU final (121,8 MB) tidak di-commit karena melebihi batas 100 MB GitHub tanpa Git LFS;
  render ulang dengan perintah di atas. Bukti ringan `bukti-11-fitur.jpg` dan `jamu-sheet.jpg` disertakan.
- Sutradara generik sengaja sederhana (kamera 6 pola, ekspresi generik) dan memakai satu dunia
  panggung untuk semua cerita; preset JAMU tetap yang paling detail koreografinya.
- Tanpa TTS/voice-over: dialog = caption karaoke + blip audio prosedural.
