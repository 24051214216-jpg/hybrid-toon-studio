---
name: Toon Studio 3D (WebGL2 Cinematic)
description: >-
  Skill operasional untuk membuat film animasi 3D vertikal 9:16 di Toon Studio 3D
  (WebGL2 + Chrome headless + ffmpeg) dari naskah teks APA PUN, bukan hanya "JAMU LEVEL 5".
  Gunakan saat pengguna memberikan naskah/cerita/ide lalu minta film animasi 9:16, mengubah
  judul/durasi/shot/dialog/stempel, membuat MP4 + audio, stills/contact sheet, bukti 11 fitur
  render (procedural noise, bump, roughness, SSAO, directional shadow, SSS, planar reflection,
  fresnel rim, distance fog, emissive bloom, ACES), debug mode, atau merender ulang tanpa
  merusak versi lama. Juga saat pengguna menyebut naskah-ke-timeline, build-finale,
  check-finale, render-finale.mjs, finale.html, make-timeline-audio.mjs, atau make-finale-audio.mjs.
---

# Toon Studio 3D — Film Sinematik WebGL2 dari Naskah

Tujuan: mengubah **naskah teks pengguna** menjadi film 9:16 (1080×1920, 30 fps) yang
deterministik — frame = fungsi murni waktu `t` — dengan 11 fitur render WebGL2 yang nyata,
rig 2D asli, overlay prompt bar / caption karaoke / stempel komik, dan audio prosedural.
Tidak butuh MCP maupun Google Colab; semua berjalan lokal (Node + Chrome GPU + ffmpeg).

## 0. Aturan tetap

- **Sumber kebenaran tunggal = naskah terstruktur → `src/finale/script.js`.** Jangan
  menulis angka waktu manual di beberapa file. Alur selalu:
  `naskah.md → tools/naskah-ke-timeline.mjs → src/finale/script.js → film/UI/audio/render`.
- **Dua mode:**
  - **Generik** (default, `META.preset` kosong): sutradara generik (`film.js`), overlay generik
    (`ui.js`), audio `tools/make-timeline-audio.mjs`. Cocok untuk **cerita apa pun** — durasi,
    jumlah shot, judul, dialog, stempel, kilat bebas.
  - **Preset `jamu`**: hanya untuk "JAMU LEVEL 5" (46.4 dtk, 12 shot). Memakai sutradara khusus,
    gelas jamu, gauge PEDAS, kartu judul/akhir JAMU, dan audio `make-finale-audio.mjs`.
    Jangan aktifkan `preset: jamu` untuk naskah lain.
- **11 rig asli** di `assets/cast/` (bayu, bibo, dul, galih, jarot, kiki, mbok_sari, mochi,
  pakroti, tari, tika). Jangan menyalin aset/desain Gumball atau referensi apa pun.
- **Tanpa TTS/voice-over.** Cerita lewat prompt bar, caption karaoke, stempel komik; audio =
  sintesis JS murni ber-seed (PRNG), bukan `Math.random()`/`Date.now()`.
- **Deliverable lama tidak boleh dihapus/ditimpa** kecuali diminta eksplisit. Bila membuat film
  baru, pakai nama output baru (mis. `out/<slug-judul>-9x16.mp4`).
- **Simpan berkas besar di drive `D:`** (temp default `D:\Temp\opencode`; bila tidak ada,
  `os.tmpdir()`). Jangan menulis render besar ke `C:` bila `C:` sempit.
- Bahasa komunikasi & dokumen: **Bahasa Indonesia**.

## 1. Lokasi proyek & toolchain portabel

Root aplikasi (cari berurutan):
1. env `TOON_APP` bila diset;
2. `D:\toon-studio\app` (mesin ini);
3. folder tempat skill dipasang, bila berisi `finale.html` + `src/finale/` (mis. salinan repo
   `toon-studio-3d/skill/`).

Semua script (`scripts/*.mjs`, `tools/*.mjs`) menghitung root dari lokasinya sendiri, jadi bisa
dipanggil dari direktori kerja mana pun. `scripts/toon-env.mjs` mendeteksi toolchain otomatis:
- env override: `FFMPEG_PATH`, `FFPROBE_PATH`, `CHROME_PATH`, `TOON_PLAYWRIGHT_PKG`, `TOON_TMP`;
- fallback umum Windows/macOS/Linux + `PATH` + lokasi mesin ini
  (`D:\Animasi 2D\node.exe`, `D:\Kumpulan Video Animasi\node_modules\...`).

Cek toolchain:
```powershell
node -e "import('./scripts/toon-env.mjs').then(m=>console.log(m.toolchainReport()))"
```
Prasyarat: Node 18+ (di mesin ini `D:\Animasi 2D\node.exe` v26), `playwright-core` (atau
`playwright`), Chrome/Chromium/Edge, ffmpeg + ffprobe. Bila Playwright belum ada:
`npm i playwright-core` di root proyek atau set `TOON_PLAYWRIGHT_PKG` ke package.json yang memilikinya.

## 2. Peta berkas

| Berkas | Peran |
|---|---|
| `examples/naskah-contoh-singkat.md` | Contoh naskah generik ber-waktu (4 shot, 15 dtk). |
| `examples/naskah-mini-contoh.md` | Contoh **mode tanpa waktu** (4 shot, 16.6 dtk, tanpa satu pun angka waktu). |
| `examples/naskah-jamu-level-5.md` | Naskah JAMU LEVEL 5 (round-trip 100% sama dengan script.js). |
| `references/format-naskah.md` | **Spesifikasi lengkap format naskah** (wajib dibaca sebelum menulis). |
| `templates/naskah-template.md` | Kerangka naskah siap isi (ber-waktu + contoh versi tanpa waktu). |
| `tools/naskah-ke-timeline.mjs` | Parser + validator + emitter: naskah → `script.js` (opsi `--check`, `--json`, `-o`). |
| `src/finale/script.js` | Timeline aktif (`DURATION`, `META`, `SHOTS`, `PROMPTS`, `SPEAKERS`, `DIALOGUE`, `STAMPS`, `FLASHES`). |
| `src/finale/film.js` | Sutradara: `IS_JAMU` → jalur JAMU; selain itu `filmAtGeneric(t)` (8 pola kamera + sutradara otomatis `gaya`/`suasana`/nada dialog, aktor, partikel, cahaya). |
| `src/finale/ui.js` | Prompt bar, gauge, caption karaoke, stempel, kilat, kartu judul/akhir (`IS_JAMU` vs generik). |
| `src/finale/world.js` + `shaders*.js` + `gl.js` + `scene.js` + `rig.js` + `meshes.js` | Dunia & pipeline 11 fitur render (dipakai kedua mode). |
| `tools/make-timeline-audio.mjs` | Audio generik dari timeline → `out/audio-timeline.wav` (44.1 kHz stereo 16-bit). |
| `tools/make-finale-audio.mjs` | Audio khusus JAMU → `out/audio-finale.wav`. |
| `scripts/render-finale.mjs` | Mode: `probe`, `stills`, `debug`, `proofsheet`, `render`, `sheet`. |
| `scripts/build-finale.mjs` | **Satu perintah** naskah → timeline → audio → probe → stills/proofsheet/debug → render → sheet → check. |
| `scripts/check-finale.mjs` | Verifikasi deliverable (ffprobe, dekode penuh, loudness, stills, sheet, debug). |
| `scripts/toon-env.mjs` | Deteksi ffmpeg/ffprobe/Chrome/Playwright/temp portabel. |
| `finale.html`, `src/finale/main.js` | Player interaktif + API capture (`window.captureFrame(t)`, `captureDebug(t,mode)`). |
| `out/` | Deliverable. JAMU: `jamu-level-5-9x16.mp4`, `audio-finale.wav`, `bukti-11-fitur.jpg`, `jamu-sheet.jpg`, `finale-stills/`, `finale-debug/`. |

## 3. Alur kerja: naskah pengguna → film

### Langkah 1 — Pahami naskah & petakan pemain
- **Jangan minta pengguna menghitung waktu, kamera, atau preset.** Pengguna cukup memberi cerita
  (prosa bebas) atau mengisi `templates/naskah-template.md`; Tugas agent-lah menuliskannya menjadi
  naskah terstruktur. Untuk hasil tercepat, pakai **mode tanpa waktu**: di tiap shot tulis event
  berurutan tanpa `t=`/`tulis=`/`kirim=`/`ts=` — waktu dihitung otomatis oleh converter.
  Contoh siap pakai: `examples/naskah-mini-contoh.md`.
- Bila pengguna memberi **naskah terstruktur** (sesuai `references/format-naskah.md`), langsung
  validasi. Bila berupa **prosa/ide bebas**, susun dulu versi terstruktur:
  pecah menjadi shot (3–5 dtk/shot; total 10–60 dtk; sisakan ±3 dtk untuk kartu akhir), tentukan
  pemain, prompt, dialog (boleh otomatis dari rentang waktu atau tanpa waktu), stempel, kilat.
  Tunjukkan ringkasan atau file naskah sebelum render bila ada ambiguitas besar.
- **Sutradara otomatis sudah menangani kualitas sinematik dasar tanpa kode tambahan:**
  kamera membidik pembicara tiap shot (8 pola: `lebar/sedang/dekat/rendah/tinggi/aksi/detail/penutup`),
  shot ber-stempel besar/kilat kuat otomatis dapat kamera `aksi`, mood per shot (`tenang/hangat/tegang/heboh/sedih/lucu`)
  mengatur warna-cahaya-kabut-goyangan, ekspresi & gestur tokoh mengikuti nada dialog, dan `gaya`
  (`komedi/hangat/aksi/horor/misteri/drama`) mengatur tampilan keseluruhan. Semua opsional;
  tambahkan `- kamera | dekat`, `- suasana | tegang`, atau `gaya: horor` hanya bila ingin mengarahkan.
- Petakan nama tokoh ke tag rig: `BIBO`, `MOCHI`, `MBOK`/`MBOK_SARI`, `TIKA`, `DUL`, `KIKI`,
  `BAYU`, `TARI`, `GALIH`, `PAKROTI`, `JAROT`/`KAMBING`. Tag lain (mis. `NARATOR`) tetap punya
  caption & suara blip, tetapi tidak butuh rig. Maksimal 5 pemain aktif di panggung depan; rig lain
  muncul sebagai latar/pemain pendukung.
- Simpan naskah di `examples/naskah-<slug>.md` (atau path yang diminta pengguna).

### Langkah 2 — Validasi & jadikan timeline
```powershell
node tools/naskah-ke-timeline.mjs examples/naskah-anda.md --check
node tools/naskah-ke-timeline.mjs examples/naskah-anda.md -o src/finale/script.js
```
Perbaiki semua error (nomor baris disebut). `--check` harus `NASKAH OK` dan tanpa peringatan
yang tidak disengaja. Bila mengganti `script.js` JAMU, backup dulu (atau pakai `build-finale.mjs`
yang otomatis mem-backup ke temp dan bisa `--restore-script`).

### Langkah 3 — Satu perintah build (disarankan)
```powershell
node scripts/build-finale.mjs --naskah examples/naskah-anda.md --out out/film-anda-9x16.mp4
```
Urutan otomatis: audio (generik atau JAMU) → `probe` → `stills` tiap shot → `proofsheet` 11 fitur
→ `debug` mode 00–10 → `render` penuh (h264 CRF18 + AAC) → contact sheet dari MP4 → `check-finale`.
Opsi: `--kf 18`, `--skip-probe`, `--skip-stills`, `--skip-proofsheet`, `--skip-debug`,
`--skip-render`, `--skip-sheet`, `--skip-check`, `--skip-audio`, `--generic-audio`,
`--restore-script`, `--t-proof <dtk>`, `--stills-times 1.2,5.5,...`, `--audio <wav>`,
`--stills <dir>`, `--proofsheet <jpg>`, `--debug <dir>`, `--sheet <jpg>`, `--sheet-dir <dir>`.
Mode generik memakai nama turunan dari `--out`: `<nama>-stills/`, `<nama>-proofsheet.jpg`,
`<nama>-debug/`, `<nama>-sheet/`, `<nama>-sheet.jpg`.

Untuk JAMU LEVEL 5 (mempertahankan nama deliverable yang ada):
```powershell
node scripts/build-finale.mjs --out out/jamu-level-5-9x16.mp4 --audio out/audio-finale.wav `
  --stills out/finale-stills --proofsheet out/bukti-11-fitur.jpg --debug out/finale-debug `
  --sheet out/jamu-sheet.jpg --sheet-dir out/sheet-jamu --kf 18
```

Render penuh bisa lama (±0,52 dtk/frame di GPU mesin ini: 46,4 dtk ≈ 12 menit; 15 dtk ≈ 4 menit).
Jalankan di latar belakang dan tulis log ke `D:\Temp\opencode\*.log`; **jangan** polling berulang,
lanjutkan pekerjaan dokumen/laporan sampai notifikasi selesai. Jangan jalankan Chrome GPU lain
bersamaan.

### Langkah 4 — Periksa visual & verifikasi
- `probe` wajib 0 page error (13 peringatan 404 layer opsional/favicon = normal).
- Buka minimal 1–2 still resolusi penuh (bukan hanya thumbnail contact sheet) untuk memeriksa
  judul, prompt bar, caption, stempel, dan kartu akhir tidak terpotong.
- `check-finale.mjs` harus `SEMUA CEK LULUS`: h264, 1080×1920, 30/1, jumlah frame = `durasi×30`,
  ada audio AAC 44.1 kHz stereo, dekode penuh tanpa error, loudness wajar (peak ≤ 0 dB, mean
  −32…−8 dB), durasi WAV ≈ video, berkas turunan ada.
- Periksa `proofsheet` 11 fitur: tiap panel harus menunjukkan bukti nyata (lihat bagian 5).

### Langkah 5 — Perubahan kecil / iterasi cepat
- Waktu/teks/dialog/stempel → ubah **naskah**, regenerate `script.js`. (Hindari mengedit angka waktu
  di naskah ber-kamera manual; pakai `- kamera`/`- suasana`/`gaya` agar tidak perlu menyentuh kode.)
- Kamera/akting generik → `src/finale/film.js` (`STYLE_TABLE`, `MOOD_TABLE`, `CAM_KIND`,
  `genericCamPreset`, `genericCams`, `genericShotMoodKey`, `genericMoodAt`, `genericToneOf`,
  `buildGenericActors`, `buildGenericParticles`, `filmAtGeneric`). Overlay generik → `ui.js`
  (`drawTitleCardGeneric`, `drawEndCardGeneric`, `genericEndCardStart`, `drawGauge`, prompt/caption/stempel).
- Audio generik → `tools/make-timeline-audio.mjs`. Fitur render → `world.js` + `shaders*.js`.
- Iterasi visual tanpa render penuh:
  `node scripts/render-finale.mjs stills --times 1.8,5.2,8.3 --out D:/Temp/opencode/stX`
  lalu `node scripts/render-finale.mjs sheet --dir D:/Temp/opencode/stX --cols 3 --rows 1 --out D:/Temp/opencode/stX.jpg`.
- Render parsial: `render-finale.mjs render --out ... --from <dtk> --to <dtk> --kf 18`.
  Untuk menyambung segmen: potong dengan `-c copy`, `concat -c copy`, lalu encode ulang CFR
  (`-r 30 -fps_mode cfr`) + mux audio penuh; verifikasi `nb_frames` dan PTS. Bila ragu, render penuh.

## 4. Skema data timeline (`src/finale/script.js`)

- `DURATION` (dtk) dan `META = { judul, fps, resolusi, durasi, penulis?, tagline?, subjudul?, gauge?, gaya?, preset? }`.
- `SHOTS = [{ id, t0, t1, title, cam?, mood? }]` berurutan, `t0` shot pertama = 0; `cam`/`mood` opsional
  (`- kamera | ...`, `- suasana | ...`).
- `PROMPTS = [{ t0, t1, send, fade, txt, out }]` (ketik `t0→t1`, Enter di `send`, hilang di `fade`).
- `SPEAKERS = { TAG: { name, col, txt } }`.
- `DIALOGUE = [{ tag, ws: [kata…], ts: [waktu…], end }]`.
- `STAMPS = [{ t, text, x, y, rot, size, cols:[a,b], burst, life, big? }]`.
- `FLASHES = [{ t, amp, dur, col:[r,g,b] }]`.
- `activeShot(t)` → shot pada waktu `t`.

`META` mengendalikan: judul & pembagian baris kartu judul/akhir, subjudul, tagline, label gauge
(`gauge` default `ENERGI`; JAMU `PEDAS`), durasi akhir, `gaya` sutradara generik (default `komedi`),
dan pemilihan preset (`preset: jamu`).

## 5. 11 fitur render & buktinya

Pipeline: shadow map ortografis 1536² PCF 3×3 → planar reflection 540×960 (kamera & basis
dicerminkan di `y=0`) → pass utama MRT HDR RGBA16F (color0 HDR, color1 normal+kedalaman,
color2 aux `r=rough, g=sss, b=shadow, a=emissive/8`) → SSAO ½-res 16 sampel + blur → bloom ¼ & ⅛
→ ACES + sRGB + grade + vignette + grain → overlay 2D. Fitur yang dibuktikan: procedural noise,
bump/normal, roughness, SSAO, directional shadow, subsurface scattering, planar reflection,
fresnel rim, distance fog, emissive bloom, ACES tone mapping.

Mode debug `FINAL_FS` (`uDebug`): 0 final · 1 normal · 2 heat(1−AO) · 3 heat(rough) · 4 heat(sss) ·
5 gray(shadow) · 6 bloom · 7 depth · 8 ACES pra-bloom · 9 Reinhard · 10 `uRefl` mentah.
`bukti-11-fitur.jpg`: 00 beauty(m0) · 01 normal(m1) · 02 rough(m3) · 03 SSS(m4, `t=3.4` untuk JAMU /
`tProof` generik) · 04 shadow(m5) · 05 SSAO(m2) · 06 bloom(m6) · 07 planar reflection(m10, `tAux`
sama) · 08 depth/fog(m7) · 09 ACES(m8) · 10 Reinhard(m9) · 11 final+UI(m0+overlay).
Kriteria: normal menampilkan relief; rough memisahkan genangan mengkilap vs kayu; SSS menampilkan
kain/daun/tiang; shadow hitam-putih jelas; SSAO menunjukkan sudut gelap; bloom mengisolasi
lampu/magma; reflection mentah menunjukkan dunia terbalik; depth/fog bertingkat; ACES ≠ Reinhard.

## 6. Jebakan yang pernah terjadi (jangan diulang)

- **`gl.makeFBO` wajib mengembalikan `tex2: colors[2]`**; tanpa itu panel rough/SSS/shadow kosong.
- **Kamera refleksi wajib mencerminkan `right/up/fwd` juga** (`[x,-y,z]`), bukan hanya `eye`.
- **`ctx.letterSpacing` adalah state kanvas** — reset ke `'0px'` setelah judul berspasi; selalu
  auto-fit teks panjang (`fitFont`) dan cek still 1080 px penuh (kartu akhir pernah terpotong).
- **Gauge di y=254** agar tidak menimpa baris hasil prompt (y 194–236).
- **JAMU-specific:** gelas jamu hanya 11.28–12.95 dtk (`drawGlass`), pill Jarot 33.1–42.0,
  camera S02 `e≈[-1.25,2.02,6.20]→[-0.98,1.90,5.75]`, Jarot cameo S01 `[-0.30,0,0.46]` scale 2.6,
  `drawGlass` koordinat mulut Bibo `mouthY = 0.4043*scale`. Jangan diubah saat menangani naskah lain
  (kode JAMU dilindungi `IS_JAMU`).
- **Aux hanya ditulis objek dunia**; aktor billboard & partikel tidak menulis MRT (normal).
- **Jangan panggil Chrome GPU lain saat render penuh** (memperebutkan GPU).
- **Konten turunan** (stills/sheet/proofsheet) harus dibuat setelah perubahan terakhir dan dari
  MP4/source terbaru.
- **File `.js` ESM di Node:** bila `package.json` tidak `"type":"module"` dan muncul peringatan,
  cek sintaks dengan menyalin ke `.mjs` lalu `node --check`.
- **`build-finale.mjs --naskah` menulis ulang `src/finale/script.js`** (backup otomatis di temp).
  Pakai `--restore-script` bila ingin mengembalikan timeline sebelumnya setelah build selesai.
- **Jangan commit file > 100 MB ke GitHub** tanpa Git LFS (video JAMU final 121,82 MB melebihi batas;
  sertakan sheet/proofsheet/stills atau rilis terpisah).

## 7. Definition of Done (film dari naskah pengguna)

- [ ] Naskah tersimpan & lolos `naskah-ke-timeline --check`; `script.js` sinkron dengan naskah.
- [ ] `probe` 0 page error (hanya 404 wajar layer opsional/favicon).
- [ ] `check-finale` lulus semua: MP4 h264 1080×1920 30/1, frame sesuai durasi, AAC 44.1 kHz stereo,
      dekode penuh bersih, loudness wajar, WAV durasi ≈ video.
- [ ] Stills tiap shot & kartu akhir diperiksa resolusi penuh; tidak ada teks terpotong/tumpang tindih.
- [ ] Proofsheet 11 fitur & folder debug lengkap.
- [ ] Audio sesuai timeline (ketikan/send/cut/stempel/dialog/penutup) dan tidak clipping.
- [ ] Deliverable lama tidak berubah; tidak ada file besar baru di `C:`.
- [ ] `script.js` proyek: putuskan apakah tetap naskah pengguna atau dipulihkan ke JAMU; laporkan.
- [ ] Laporan akhir ringkas Bahasa Indonesia: judul, durasi/frame, mode (generik/preset jamu),
      path video + audio + bukti, hasil verifikasi, catatan jujur/batasan.

## 8. Batasan jujur

- Sutradara generik kini otomatis: 8 pola kamera mengikuti pembicara tiap shot, 7 `gaya`,
  7 `suasana` ber-blend halus, ekspresi/gestur dari nada dialog, partikel uap+bara+percikan.
  Namun tetap tidak sehalus koreografi JAMU yang ditulis tangan per beat (gerobak, terbang,
  kambing Jarot, gelas jamu, dsb.). Untuk naskah yang butuh koreografi khusus, buat preset baru
  dengan pola `IS_JAMU` serupa atau tambahkan pola di `film.js` (tetap fungsi murni `t`).
- Pengguna tidak perlu "membuat dari nol": cukup cerita/prosa atau isi template; agent yang
  menulis naskah, memilih `gaya`/`kamera`/`suasana` bila perlu, dan menjalankan `build-finale.mjs`.
- Naskah generik memakai satu dunia panggung (Gang Kelinci) untuk semua cerita; tidak ada latar
  baru per naskah. Aset rig 11 tokoh tetap; tag narator hanya caption/audio.
- Tanpa TTS; dialog disampaikan caption karaoke + blip audio prosedural.
- MCP opsional (tidak diperlukan); Google Colab tidak diperlukan dan justru menambah masalah
  WebGL2 headless/path.
