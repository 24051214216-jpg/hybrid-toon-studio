# ANALISIS 3 — “JAMU LEVEL 5” (Edisi Sinematik 3D, 11 Fitur Render)

Dokumen ini menjelaskan produksi **final** dari studio: film orisinal 9:16 berdurasi **46,4 detik**,
1080×1920, 30 fps (1.392 frame), 12 shot, dengan **11 fitur render grafis yang benar-benar
diimplementasikan** di WebGL2, memakai **seluruh 11 tokoh asli** dari arsip `D:\hybrid-toon-studio (1).zip`.

| Berkas | Isi |
|---|---|
| [`out/jamu-level-5-9x16.mp4`](out/jamu-level-5-9x16.mp4) | **Film final** — H.264 + AAC, 46,4 dtk, 1080×1920, 30 fps |
| [`out/audio-finale.wav`](out/audio-finale.wav) | Soundtrack sintesis murni JS (44,1 kHz stereo 16-bit, 46,4 dtk) |
| [`out/bukti-11-fitur.jpg`](out/bukti-11-fitur.jpg) | **Lembar bukti 12 panel** (4×3): beauty tanpa UI + 11 mode debug fitur render |
| [`out/jamu-sheet.jpg`](out/jamu-sheet.jpg) | Contact sheet 12 shot (frame diambil dari MP4 final) |
| [`out/finale-stills/`](out/finale-stills) | 16 waktu tetap resolusi penuh 1080×1920 (32 berkas: `sNN.jpg` + `t_X.XX.jpg`): 3,4 / 5,6 / 8,8 / 11,7 / 12,35 / 15,8 / 18,1 / 21,6 / 23,2 / 26,6 / 29,95 / 32,4 / 33,6 / 36,2 / 39,4 / 44,2 dtk |
| [`out/finale-debug/`](out/finale-debug) | 11 gambar mode debug (mode00…mode10) pada t=26,6 dtk; `mode04` (SSS) di sini hanya memperlihatkan kanopi karena sudut kamera rendah — lihat panel `03` untuk tampilan lebih jelas |
| [`finale.html`](finale.html) | Player interaktif (putar/jeda, slider, lompat shot, `Space`, `←`/`→`) |
| `src/finale/*`, `scripts/render-finale.mjs`, `tools/make-finale-audio.mjs` | Sumber renderer, sutradara, UI, pipeline render, sintesis audio |

Versi sebelumnya tetap utuh: `out/level-5-9x16.mp4` (klasik, `ANALISIS.md`),
`out/level-5-cinematic-9x16.mp4` (sinematik 2D, `ANALISIS-2.md`).

---

## 1. Konsep & Cerita

**Logline:** Di Gang Kelinci malam hujan, **Mbok Sari** meracik “Jamu Level 5” — sekali teguk
**Bibo** langsung kepedasan, melayang, refleksinya bangkit “beda level”, lalu bersin magma.
Punchline-nya: **Jarot si kambing** datang santai dan **menyedot habis semuanya** — Level 6, “makan semua”.

Cerita disampaikan **tanpa suara manusia**: narasi lewat **prompt bar bergaya IDE** (perintah diketik,
`ENTER` ditekan, muncul baris hasil `↳ …`), **caption karaoke** per kata dengan chip pembicara, dan
**stempel komik** (`SRRRP!`, `PEDAS!`, `BLASSS!`, `BEDA LEVEL!`, `HATSYI!`, `MAGMA!`, `SERUUP!`, `BURP!`).
Audio sepenuhnya sintesis prosedural (hujan, gamelan/petik pelog, ketikan, ledakan, isapan, burp).

### Pemeran (11 tokoh asli — rig berlapis dari aset zip)

| Tokoh | Peran di film |
|---|---|
| **Mbok Sari** | Penjual jamu; meracik Level 5, menyebut Jarot “Level enam”. |
| **Bibo** | Tokoh utama; minum satu teguk → kepedasan → melayang → refleksi → bersin magma → mendarat. |
| **Mochi** | Sahabat Bibo yang skeptis (“Baunya mencurigakan.”, “Itu bukan refleksi. Itu peringatan.”). |
| **Tika, Dul, Kiki** | Kerumunan kanan; Tika komentator (“Refleksinya beda level!”), Dul “cuma numpang lewat”, Kiki merekam `LIVE!` dengan ponsel. |
| **Bayu, Tari, Galih, Pak Roti** | Kerumunan kiri/kanan pengisi pasar malam. |
| **Jarot** | Kambing legenda; cameo mengintip di S01 (celah antara Mbok dan Bibo), lalu masuk sebagai punchline di S10–S11 dan menelan seluruh kekacauan. |

Rig tiap tokoh dimuat dari `assets/cast/<id>/rig.json` + layer PNG, digambar oleh `CastBank`
(`src/finale/rig.js`) ke kanvas offscreen 1024² lalu dipetakan ke quad billboard di dunia 3D
(`src/finale/world.js: _uploadActors/_drawActors`). Animasi tubuh (anggota gerak, kepala, ekspresi,
lip-sync sederhana) adalah fungsi murni waktu `t`; efek tambahan (keringat, uap telinga, aura merah)
dilukis di kanvas rig. Ponsel **Kiki** (`extraProps`) dan **gelas jamu** (`drawGlass`, diproyeksikan
dari koordinat dunia mulut Bibo) adalah properti overlay.

---

## 2. Arsitektur Renderer — `WorldRenderer` (WebGL2)

Berkas: `src/finale/world.js` (orkestrasi), `gl.js` (program/FBO), `meshes.js` (geometri),
`scene.js` (dunia Gang Kelinci: 248 objek, 45 caster bayangan, 199 reflektif), `shaders.js`
(langit + dunia PBR-ish), `shaders2.js` (aktor, partikel, SSAO, bloom, komposit ACES).

Urutan satu frame (semua di GPU, ANGLE D3D11):

1. **Rig → tekstur** — 11+ aktor digambar ke kanvas 1024² lalu diunggah (`_uploadActors`).
2. **Shadow map** — kamera ortografis (±9,5 m) dari arah cahaya, depth `1536²` (`_drawShadow`).
3. **Planar reflection** — kamera dicerminkan terhadap bidang genangan `y=0` (termasuk basis
   `right/up/fwd` yang dicerminkan agar langit ikut benar), FBO HDR `540×960`, tanpa bidang tanah.
4. **Pass utama (MRT HDR, `1080×1920`, `RGBA16F`)** — tiga attachment:
   - `color0`: warna HDR (PBR sederhana: diffuse + GGX specular + rim + emissive + pantulan + kabut),
   - `color1`: normal view-space (rgb) + kedalaman view-space (a) → dipakai SSAO & debug kedalaman,
   - `color2` (`aux`): `r = roughness`, `g = mask SSS`, `b = faktor bayangan`, `a = emissive/8` → bukti debug.
   Langit hanya menulis `color0`; aktor & partikel digambar setelahnya (alpha blend, urut belakang→depan).
5. **SSAO** — setengah resolusi `540×960`, kernel spiral 16 sampel (hemisphere, radius 0,42), lalu blur
   separable H+V (`uAOStrength 0.85` di komposit).
6. **Bloom** — ekstraksi ambang HDR (`threshold ≈ 1,05`, `knee 0,5`) ke `270×480`, blur H/V 2 iterasi,
   downsample ke `135×240`, blur H/V 2 iterasi; dikombinasikan `0,60·A + 0,95·B` × `0,68`.
7. **Komposit final** (`FINAL_FS`) — `hdr × AO`, `+ bloom`, `× exposure`, **ACES**, sRGB, grade
   (saturasi 1,10; kontras 1,045; shadow teal), vignette, grain halus 0,026.
8. **Overlay 2D** (`ui.js`) — prompt bar, gauge, caption karaoke, stempel komik, kilatan, hujan,
   kartu judul/akhir, gelas jamu, lalu digabung ke kanvas output untuk capture JPEG.

### “Dunia pedas” (realm)

`filmAt` di `film.js` menaikkan `realm` bertahap saat jamu bekerja (`+0,24` → `+0,30` → `+0,46`,
maksimum ~1,0) lalu menjatuhkannya saat Jarot menyedot (`×(1−0,94)` pada 35,55–37,15 dtk). `realm`
mengubah palet langit, arah & warna cahaya utama (bulan biru → matahari oranye rendah), kabut, lampu
warung, kekuatan jamu, serta `exposure = 1,04 − 0,115·realm − …` agar adegan tetap terbaca. Kekuatan
“pedas” (`heat`) juga menggerakkan gauge HUD 0–5.

---

## 3. Sebelas Fitur Render — Implementasi & Bukti

Semua bukti ada di `out/bukti-11-fitur.jpg` (panel bernomor `00`–`11`; `modeXX.jpg` = daftar lengkap
di `out/finale-debug/`). Mode debug di `FINAL_FS` (`uDebug`).

| # | Fitur | Implementasi (kode) | Terlihat di film | Panel bukti |
|---|---|---|---|---|
| 1 | **Procedural noise** | `NOISE` GLSL (`hash21`, `valueNoise`, `fbm`) di `shaders.js`; dipakai langit (awan/bintang), batu & riak genangan, serat kayu, kain, dinding, api partikel | Tekstur batu basah, kayu gerobak, awan badai, riak air | `01` (normal), `02` (kekasaran), `00` |
| 2 | **Bump mapping** | Tinggi permukaan dari noise → gradien → perturbasi normal (`bumpAmt` per material; tanah batu 1,85 → genangan 0,14), normal disimpan di `color1` | Relief batu & kayu menangkap cahaya; genangan nyaris rata | `01 NORMAL / BUMP` |
| 3 | **Roughness map** | `rough` per material (batu 0,34–0,66, genangan 0,045, kayu ~0,7, logam ~0,35) → lebar lobe specular + lebar blur pantulan; disimpan di `aux.r` | Kilau basah vs kayu kusam; pantulan tajam di genangan, kabur di batu | `02 ROUGHNESS MAP` |
| 4 | **Ambient occlusion** | SSAO 16 sampel spiral setengah resolusi + blur H/V dari `color1` (normal+kedalaman) | Sudut gerobak, bawah meja, sela atap & karakter lebih “duduk” | `05 AMBIENT OCCLUSION` |
| 5 | **Directional shadow** | `shadowPCF` 9 tap (3×3) pada depth map ortografis `1536²`, bias 0,0016; arah cahaya berubah dengan `realm`; disimpan di `aux.b` | Bayangan warung, tenda, gerobak & aktor di halaman dan di depan lampu | `04 DIRECTIONAL SHADOW` |
| 6 | **Subsurface scattering** | Wrap diffuse + tambahan tembus cahaya pada material kain tenda, daun, jamu (`sss` disimpan di `aux.g`); aktor memakai *back-scatter* tepi siluet (estimasi gradient alpha 8 tetangga) + `uSSSColor` hangat | Tenda & daun menyala hangat dari belakang; tepi tokoh glow lembut | `03 SUBSURFACE SCATTERING` |
| 7 | **Planar reflection** | FBO HDR `540×960`; kamera dicerminkan `y=0` (view `view·scale(1,−1,1)`, basis dicerminkan); tanah tidak digambar di pass cermin; sampler tanah: distorsi riak + 5 tap blur sesuai roughness + Fresnel (`reflAmt` naik saat sudut grazing) | Genangan memantulkan lampu, gapura, gerobak, dan **seluruh tokoh** (termasuk Jarot di S01) | `07 PLANAR REFLECTION` (tekstur mentah, t=3,4 dtk) |
| 8 | **Fresnel rim** | (a) Fresnel pada pantulan tanah; (b) rim aktor: `pow(max(dot(gn,−L),0), 0.85)` dari gradient alpha siluet + `uRimStrength`; (c) rim tipis seluruh siluet + ember hangat bawah; (d) rim Fresnel BRDF di objek | Garis cahaya hangat di tepi Mbok/Bibo/Jarot; kilau genangan di sudut rendah | `00`, `11` (terlihat di tepi karakter & genangan) |
| 9 | **Distance fog** | Kabut eksponensial `1 − exp(−density·jarak·fade)` di objek, aktor (×0,85) & partikel; kabut horizon di langit; warna/kerapatan kabut berubah dengan `realm` | Latar gang memudar biru (malam) atau oranye (pedas); kedalaman ruang | `08 DEPTH / DISTANCE FOG` |
| 10 | **Emissive bloom** | Emissive HDR (lampu, lampion, jamu, magma, partikel aditif) → ekstraksi ambang `1,05` → blur piramida 1/4 & 1/8 → ditambahkan sebelum tone mapping | Halo lampu & lampion, kilau jamu, ledakan uap & magma, SERUUP | `06 EMISSIVE BLOOM` |
| 11 | **ACES Tone Mapping** | `aces(x) = (x(2.51x+0.03))/(x(2.43x+0.59)+0.14)` pada HDR × exposure, lalu sRGB + grade | Highlight terang (flash, magma) tetap berwarna; kontras sinematik | `09 ACES` vs `10 REINHARD` (pembanding) |

### Peta mode debug (`uDebug` di `FINAL_FS`)

| Mode | Isi | Panel `bukti-11-fitur.jpg` |
|---|---|---|
| 0 | Beauty tanpa UI (semua fitur) | `00 BEAUTY` dan `11 FINAL + UI` (mode 0 + overlay) |
| 1 | Normal view-space (rgb = n·0,5+0,5) | `01 NORMAL / BUMP` |
| 2 | `heat(1 − SSAO)` | `05 AMBIENT OCCLUSION` |
| 3 | `heat(roughness)` (aux.r) | `02 ROUGHNESS MAP` |
| 4 | `heat(mask SSS)` (aux.g) | `03 SUBSURFACE SCATTERING` |
| 5 | Grayscale `aux.b` (faktor bayangan) | `04 DIRECTIONAL SHADOW` |
| 6 | Bloom terisolasi | `06 EMISSIVE BLOOM` |
| 7 | Kedalaman view-space → biru (dekat terang) | `08 DEPTH / DISTANCE FOG` |
| 8 | ACES pada HDR pra-bloom/AO | `09 ACES (HDR pra-bloom)` |
| 9 | Reinhard `c/(1+c)` sebagai pembanding | `10 REINHARD (tanpa ACES)` |
| 10 | `uRefl` mentah (tekstur planar reflection) | `07 PLANAR REFLECTION` |

Catatan kejujuran teknis:
- Panel `07` (planar reflection) dan `03` (SSS) diambil pada **t = 3,4 dtk** (kamera lebar S01):
  pada t = 26,6 dtk kamera S08 hanya ~0,3 m di atas genangan sehingga area pantulan di luar frustum
  bawah, dan kanopi tenda hanya menempati pita tipis di atas layar. Panel lain diambil pada
  t = 26,6 dtk (adegan “BEDA LEVEL!”) agar satu lembar mewakili satu frame yang sama. Panel `07`
  menampilkan **tekstur mentah** pass cermin (langit + dunia terbalik), bukan hasil komposit akhir.
- `aux` (roughness/SSS/shadow) hanya diisi oleh **objek dunia** (batu, kayu, kain, logam, jamu, daun,
  dst.). Aktor (billboard 2D) dan partikel tidak menulis G-buffer; fitur SSS & rim untuk aktor
  dihitung di `ACTOR_FS`. Karena itu panel `03` menampilkan warna hangat hanya pada kain tenda, daun,
  dan permukaan ber-SSS lain (latar biru = tanpa SSS).
- Bump mapping bersifat prosedural (derivatif noise), bukan dari tekstur tinggi eksternal.

---

## 4. Daftar Shot (12 shot, 46,4 dtk)

| Shot | Waktu | Kamera / Aksi | Prompt bar | Stempel / FX | Dialog kunci |
|---|---|---|---|---|---|
| **S01** | 0,0–4,2 | Wide Gang Kelinci malam hujan; gapura, tenda, gerobak, seluruh pemeran utama; **Jarot kecil mengintip** di antara Mbok & Bibo; kartu judul 0,3–2,4 dtk | `warung.malam("Gang Kelinci")` → `Gang Kelinci · 21.47` | Judul **JAMU LEVEL 5**, gong & kilau | “Malam di Gang Kelinci. Warung jamu Mbok Sari buka.” |
| **S02** | 4,2–8,0 | Mbok Sari di kiri-tengah (seluruh badan), gerobak + kuali jamu menyala di kanan, gapura & lampion | `mbok.racik(level=5)` → `resep level 5 · 21 bahan` | Denting logam, uap kuali | “Jamu Level Lima. Racikan malam ini.” / “Satu teguk aja, Le. Jangan serakah.” |
| **S03** | 8,0–11,2 | Dua-shot Bibo (kiri) & Mochi (kanan, keranjang gorengan) di depan warung | — | — | “Baunya mencurigakan.” / “Sedikit saja. Demi riset.” |
| **S04** | 11,2–14,0 | Medium close-up Bibo; ia mengangkat gelas jamu (proyeksi dunia) ke mulut → menyeruput → waswas | `bibo.minum(1)` → `1 teguk · 40 ml` | **SRRRP!** (12,10) + kilat + getar | “Satu teguk…” / “Nah. Mulai deh.” |
| **S05** | 14,0–17,2 | Push-in reaksi Bibo: keringat, mata merah, angin panas, uap | `pedas.maks(999)` → `skalar panas ×999` | **PEDAS!** (15,05), desis, jantung | “Pedas... bukan main-main!” |
| **S06** | 17,2–20,8 | Wide; ledakan uap dari kepala Bibo menerpa kerumunan; langit mulai berubah oranye | — | **BLASSS!** (17,55) + kilat besar + guncangan | “Wih! Dia kuat!” / “Aku cuma numpang lewat!” |
| **S07** | 20,8–24,4 | Bibo terangkat melayang di atas gerobak; kamera menengadah; cincin uap | `bibo.terbang()` → `gravitasi: 0` | Whoosh naik, lonceng pelog | “Kalau mau melayang, bayar dulu.” / “Aku bukan melayang… aku mendidih!” |
| **S08** | 24,4–28,0 | Kamera rendah dekat genangan: **pantulan planar** Bibo; “refleksi” raksasa (aktor hantu merah) bangkit dari genangan | `refleksi.bangkit()` → `cermin: tidak stabil` | **BEDA LEVEL!** (25,84), dentum + drone | “Refleksinya beda level!” / “Itu bukan refleksi. Itu peringatan.” |
| **S09** | 28,0–31,6 | Wide; Bibo menarik napas (bara tersedot) → **HATSYI! MAGMA!** ledakan ganda, hujan bara | `bersin.magma()` → `eksotermik!` | **HATSYI!** + **MAGMA!** (29,78/29,88), kilat, guncangan | “Hatsyi…” / “LIVE! Ini bakal viral!” |
| **S10** | 31,6–34,2 | Jarot (kambing) berjalan masuk dari kiri ke depan gerobak; Mbok & Bibo melayang menatap | `jarot.makan(semua)` → `level 5 → 0` | Langkah kambing, musik lucu, pil **JAROT · LEVEL 6 · MAKAN SEMUA** | “Level lima cuma pemanasan.” / “Yang ini… Level enam.” |
| **S11** | 34,2–38,0 | Jarot menyedot seluruh uap, bara, dan “level” (vakum raksasa); Bibo tersedot turun dan mendarat; dunia kembali dingin | — | **SERUUP!** (35,55), kilat hijau, `realm` turun | “Dia menyerap semuanya!” / “Itu tidak ilmiah.” |
| **S12** | 38,0–46,4 | Wide suasana pulih: hujan rintik, semua tokoh santai, Jarot di tengah; BURP kecil; kartu akhir 43,1 dtk lalu fade hitam 45,45–46,05 | — | **BURP!** (41,58), jingle gamelan penutup | “Level tujuh, Mbok?” / “Tanya kambingnya.” / “Buka. Namanya juga bisnis.” |

Durasi 46,4 dtk (1.392 frame) dipilih agar kartu akhir punya ruang napas setelah caption terakhir
(~43,12 dtk) dan tidak bertabrakan dengan dialog.

---

## 5. HUD & Overlay 2D (`src/finale/ui.js`)

- **Prompt bar** (`drawPromptBar`): panel kaca gelap, glyph `›`, sintaks warna (`tokenizePrompt`:
  nama fungsi putih, argumen string kuning, angka oranye, dst.), kursor berkedip, badge `ENTER ⏎`,
  tombol kirim berubah centang hijau + cincin saat `send`, baris hasil `↳ …` dengan pil sendiri.
  Jadwal 8 prompt ada di `PROMPTS` (`script.js`).
- **Gauge “PEDAS 0–5”** (`drawGauge`, y=254): 5 sel menyala sesuai `state.heat`, angka level, dan pil
  hijau **JAROT · LEVEL 6 · MAKAN SEMUA** muncul 33,1–42,5 dtk. Posisi y dipindah dari 214 → 254
  pada putaran polish agar tidak menimpa baris hasil prompt.
- **Caption karaoke** (`drawCaptions`): kata per kata muncul sesuai `ts`, chip pembicara berwarna
  (`SPEAKERS`), maksimal 2 baris, blok kata aktif disorot kuning.
- **Stempel komik** (`drawStamp`): ledakan garis, skala pop, gradien, outline ganda, goyang halus;
  8 stempel di `STAMPS`.
- **Kilatan layar** (`FLASHES`), **hujan** & **bara** prosedural, **scrim** bawah untuk keterbacaan
  caption, **kartu judul** dan **kartu akhir** (`TAMAT / JAMU LEVEL 5 / Gang Kelinci · 21.47 /
  Hybrid Toon Studio · Edisi Sinematik 3D / 11 fitur render WebGL2 · 9:16 · 30 fps · 46 detik` + daftar
  pemeran + kutipan + “TANPA SUARA MANUSIA · CERITA LEWAT PROMPT & CAPTION”).
- **Gelas jamu** (`drawGlass`, `extraProps`): digambar di kanvas overlay dan diposisikan lewat proyeksi
  kamera dari koordinat mulut Bibo (sprite: mulut di kanvas (512, 526) → `0,4043·scale` di dunia);
  tinggi 19 cm; naik 11,35–11,86 dtk, miring saat menyeruput 11,92–12,30 dtk, isi menyusut, lalu hilang.

---

## 6. Soundtrack (`tools/make-finale-audio.mjs`)

Sintesis murni JavaScript tanpa sampel: 44,1 kHz, stereo, 16-bit, **46,4 dtk**, 8,2 MB
(`out/audio-finale.wav`; RMS ≈ −16,1 dB rata-rata, puncak −0,4 dB). Elemen disinkronkan dengan
timestamp film:

| Waktu | Elemen |
|---|---|
| 0–17,3 & 38–46 | Hujan malam (band-pass noise), tetesan atap acak |
| 0–11,2 | Pad hangat + motif petik pelog (D–F–G–A–C), gong judul & kilau | 
| 0,55–2,0; 4,45–5,6; 11,3–12,0; 14,35–15,1; 20,95–21,8; 24,65–25,7; 28,7–29,45; 34,3–35,4 | Ketikan prompt (tick) + blip kirim + lonceng hasil | 
| 12,06–12,55 | **SRRRP!**: riser hisap + noise am 31 Hz + dentum stempel + tegukan |
| 14,2–17,5 | Jantung berdebar makin cepat, rumble, desis, riser menuju ledakan |
| 17,55 | **BLASSS!**: dentum dalam 165→30 Hz, ledakan low-pass, uap mendidih, slide lucu |
| 21,6–24,2 | Whoosh terbang naik, pad melayang, lonceng pelog menanjak |
| 24,5–28,0 | Drone cermin, riak genangan, **BEDA LEVEL!** (dentum 110→28 Hz + tritone D–G♯) |
| 28,3–31,6 | Tarikan napas naik → **HATSYI!** (29,78) + gelombang kedua (30,22) + hujan bara |
| 31,6–34,2 | Langkah kambing (8 ketukan) + melodi lucu G–A♯–C–D |
| 35,55–37,5 | **SERUUP!**: vakum naik 220→3400 Hz, nada naik, bunyi benda tersedot, kunyahan, mendarat 37,15 |
| 38,3–46,4 | Pad hangat kembali, **BURP!** (41,58; saw 150→66 Hz + noise), gong & petik penutup di kartu akhir 43,1+, fade 45,85–46,4 |

Tidak ada TTS/voice-over; “dialog” tetap berupa caption, sedangkan audio hanya musik & efek.

---

## 7. Verifikasi

- **Probe halaman**: 93/93 titik waktu (0–46 dtk, langkah 0,5 dtk) dirender tanpa error halaman;
  0 `console.error`; 13 peringatan 404 yang tidak berbahaya (layer opsional rig/favicon).
- **GPU**: `ANGLE (AMD, AMD Radeon 740M Graphics (0x00001901) Direct3D11 vs_5_0 ps_5_0, D3D11)`.
- **Statistik dunia**: `{objects:248, casters:45, reflective:199, cast:11}`.
- **Bukti 11 fitur**: `out/bukti-11-fitur.jpg` (12 panel, 2160×2880), `out/finale-debug/mode00–10.jpg`.
- **MP4 final** (`out/jamu-level-5-9x16.mp4`): durasi 46,400 dtk, 1.392 frame, 127,73 MB (rincian di tabel).

| Properti | Nilai |
|---|---|
| Durasi | 46,400 dtk |
| Resolusi / fps | 1080×1920 (9:16), 30 fps konstan, 1.392 frame |
| Video | H.264 High, yuv420p, CRF 18, GOP 60 |
| Audio | AAC-LC 44,1 kHz stereo 192 kbps |
| Ukuran / bitrate | 127,73 MB (127.734.407 byte) / video ±21,8 Mbps, total ±22,0 Mbps — CRF 18; grain halus menaikkan bitrate |
| Sumber frame | 1.392 frame JPEG 1080×1920 dari Chrome headless GPU (ANGLE D3D11) → x264; audio disinkronkan `-ss 0` |
| Konsistensi | `ffprobe`: durasi video/audio 46,400 dtk; `n=1392`; audio AAC-LC 44,1 kHz stereo ±202 kbps |

---

## 8. Batasan & Catatan Jujur

- **Tanpa suara manusia / TTS.** Sesuai arahan, cerita dibawa oleh prompt bar, caption karaoke, dan
  dialog tertulis; audio hanya musik & SFX sintesis. “Burp” adalah efek sintesis, bukan rekaman.
- **Tokoh tetap rig 2D asli** (layer PNG) yang dipasang sebagai billboard di dunia 3D — bukan model
  3D poligonal. Karena itu bayangan arah dan pantulan planar memakai quad/spritenya; refleksi tokoh
  adalah sprite dicerminkan (benar secara optik untuk bidang datar), dan Bibo di S08 memakai aktor
  “hantu” terpisah untuk efek refleksi bangkit.
- **Gelas jamu** adalah properti overlay 2D yang diproyeksikan ke koordinat dunia; ia tidak muncul di
  peta bayangan/pantulan planar.
- **Panel debug** `aux` (roughness, SSS, shadow) hanya untuk objek dunia; aktor/partikel tidak menulis
  MRT tersebut (fitur SSS/rim aktor ada di shader aktor).
- **Bloom & SSAO** memakai setengah/seperempat resolusi (efisiensi GPU terintegrasi); SSAO bisa
  terlihat sedikit lebih kasar di tepi tipis.
- **Audio** disintesis otomatis dan dinormalisasi; belum di-master secara profesional (tanpa
  kompresor multiband/limiter).
- **Render** memerlukan Chrome + Playwright-core + ffmpeg-static di path yang dikonfigurasi di
  `scripts/render-finale.mjs`; halaman memakai WebGL2 sehingga butuh GPU/ANGLE (di mesin ini
  D3D11). Semua keluaran & cache ditempatkan di drive `D:`.
- Peringatan 404 di konsol hanyalah layer rig opsional yang tidak dimiliki sebagian tokoh + favicon.

---

## 9. Cara Mengulang / Memodifikasi

```powershell
$N = "D:\Animasi 2D\node.exe"; $APP = "D:\toon-studio\app"

# player interaktif (butuh server statis; lihat README)
& $N "$APP\scripts\render-finale.mjs" stills --times 3.4,5.6,8.8,11.7,12.35,15.8,18.1,21.6,23.2,26.6,29.95,32.4,33.6,36.2,39.4,44.2 --out out/finale-stills
& $N "$APP\scripts\render-finale.mjs" probe --step 0.5
& $N "$APP\scripts\render-finale.mjs" debug --t 26.6 --out out/finale-debug
& $N "$APP\scripts\render-finale.mjs" proofsheet --t 26.6 --out out/bukti-11-fitur.jpg
& $N "$APP\tools\make-finale-audio.mjs"
& $N "$APP\scripts\render-finale.mjs" render --out out/jamu-level-5-9x16.mp4 --audio out/audio-finale.wav --kf 18
& $N "$APP\scripts\render-finale.mjs" sheet --dir out/sheet-jamu --cols 4 --rows 3 --out out/jamu-sheet.jpg
```

Naskah (waktu shot, prompt, dialog, stempel, flash) terpusat di `src/finale/script.js`; kamera &
akting di `film.js`; tampilan HUD di `ui.js`; fitur render di `shaders.js`/`shaders2.js`/`world.js`.

---

## 10. Pembaruan: Mode Naskah Universal

Film JAMU LEVEL 5 kini menjadi **preset `jamu`** di dalam alur naskah universal:

- `tools/naskah-ke-timeline.mjs`: naskah terstruktur (.md) → `src/finale/script.js`
  (`DURATION`, `META`, `SHOTS`, `PROMPTS`, `SPEAKERS`, `DIALOGUE`, `STAMPS`, `FLASHES`, `activeShot`).
  Contoh `examples/naskah-jamu-level-5.md` round-trip identik dengan `script.js` JAMU (ditambah `META`).
- `film.js`: `IS_JAMU` memilih sutradara JAMU asli; untuk naskah umum `filmAtGeneric(t)` memilih 6 pola
  kamera, menempatkan pemain aktif dari `SPEAKERS` ke slot panggung (pemetaan tag → 11 rig asli),
  ekspresi/pose generik, partikel uap+bara+percikan, flash & guncangan kamera — semua fungsi murni `t`.
- `ui.js`: `IS_JAMU` mempertahankan kartu judul/akhir JAMU, gelas jamu, gauge PEDAS, pill Jarot;
  mode generik memakai `drawTitleCardGeneric`/`drawEndCardGeneric` dari `META` (judul, subjudul,
  tagline, daftar pemain, detik) dan gauge label `META.gauge` (default `ENERGI`).
- `tools/make-timeline-audio.mjs`: soundtrack prosedural generik dari timeline (pad, petikan, ketikan
  prompt, blip dialog, whoosh cut, stempel/kilat, gong penutup), PRNG ber-seed, durasi = `DURATION`.
- `scripts/build-finale.mjs` (satu perintah), `scripts/check-finale.mjs` (verifikasi deliverable),
  `scripts/toon-env.mjs` (deteksi ffmpeg/ffprobe/Chrome/Playwright/temp portabel).
- Bukti uji mode generik: `examples/naskah-contoh-singkat.md` ("SATE LEVEL 5", 4 shot, 15 dtk,
  450 frame) dirender ke `out/contoh-sate-level-5-9x16.mp4` (43,10 MB, h264 High 1080×1920 30/1,
  AAC 44,1 kHz stereo, loudness mean −19,9 dB / peak 0,0 dB, `check-finale` SEMUA CEK LULUS) +
  `out/contoh-sate-level-5-9x16-stills/` (4 shot), `out/contoh-sate-level-5-9x16-proofsheet.jpg`,
  `out/contoh-sate-level-5-9x16-debug/`, `out/contoh-sate-level-5-9x16-sheet.jpg`.
- Regresi JAMU setelah perubahan: `probe` 0 page error; still `t=3.4` & `t=12.35` identik hash dengan
  `out/finale-stills` sebelumnya, `t=26.6` & `t=44.2` PSNR 84,7 dB & 49,3 dB (visual sama);
  `examples/naskah-jamu-level-5.md` round-trip identik dengan `script.js` JAMU + `META`.
- Panduan skill universal: `SKILL.md` global (`~/.config/opencode/skills/toon-studio-3d/`) dan paket
  repo `hybrid-toon-studio/toon-studio-3d/`.

---

## 11. Pembaruan: Naskah Tanpa Waktu + Sutradara Otomatis

Menjawab kebutuhan "pengguna tidak perlu membuat dari nol agar hasilnya mendekati kualitas JAMU":

- **Mode tanpa waktu** di `tools/naskah-ke-timeline.mjs`: `prompt` tanpa `tulis/kirim`, `dialog` tanpa
  rentang, `stempel` tanpa `t`, `kilat` tanpa `t` → `resolveAutoTiming()` mengisi waktu otomatis
  berurutan di tiap shot (prompt → dialog → stempel → kilat; kilat menempel ke stempel; shot terakhir
  menyisakan ruang kartu akhir). Event ber-waktu tetap didukung dan boleh dicampur dalam satu film.
  Contoh: `examples/naskah-mini-contoh.md` ("ES CAMPUR LEVEL 5", 4 shot, 16,6 dtk, nol angka waktu).
- **META `gaya`** (`komedi|lucu|hangat|aksi|horor|misteri|drama`) → `STYLE_TABLE`: exposure, ambience,
  sun, kabut, bloom, realm dasar, kekuatan guncangan, offset FOV, dan bias pilihan kamera.
- **`- kamera | <jenis>`** per shot (`lebar/sedang/dekat/rendah/tinggi/aksi/detail/penutup` + alias
  Inggris) → `genericCamPreset()` relatif terhadap posisi **pembicara pertama shot** (atau pemain
  aktif pertama), bukan koordinat tetap. Tanpa petunjuk, `genericAutoCam()` memilih: shot pertama
  `lebar`; shot terakhir `penutup` bila tanpa dialog / `dekat|aksi|sedang` bila ada dialog; shot
  berstempel `big=1` atau kilat `amp ≥ 0,45` → `aksi`; satu dialog ≤ 4 kata → `dekat`; sisanya pola
  gaya + `rendah` (tegang), `dekat` (sedih), `tinggi` tiap shot ke-4.
- **`- suasana | <mood>`** per shot (`tenang/hangat/tegang/heboh/sedih/lucu/netral`) → `MOOD_TABLE`
  (realm, kabut, exposure, ambience, sun, guncangan) dengan blend halus 0,45 dtk antar-shot. Bila
  kosong, `genericShotMoodKey()` menyimpulkannya dari stempel besar/kilat kuat (`heboh`), nada dialog
  (`tegang/sedih/hangat/lucu`), atau `netral`.
- **Akting otomatis**: `genericToneOf()` membaca kata kunci & tanda baca dialog → `genericExprForTone()`
  (ekspresi pembicara), `genericReactExpr()` (reaksi pendengar), gestur khas (marah/sedih/seru/heran/
  senang) di `buildGenericActors()`. Stempel/kilat tetap memicu kaget sesaat.
- **Uji**: `examples/naskah-mini-contoh.md` → probe 0 page error, 498 frame; stills diperiksa pada
  S02 `dekat` (MBOK), S03 `heboh` (BIBO + stempel PEDAS!), S04 `dekat` (MBOK) + kartu akhir adaptif.
  Naskah uji horor 5 shot tanpa petunjuk kamera/mood (`gaya: horor`) → probe 0 page error, kamera
  otomatis `lebar → rendah → rendah → aksi → sedang` dengan mood sedih/tegang otomatis.
- **Kartu akhir generik** (`genericEndCardStart`) kini mulai 0,12 dtk setelah event terakhir dan
  minimal 2 dtk, sehingga dialog shot terakhir tidak tertutup kartu.
- **Contoh ber-waktu diperbarui**: `examples/naskah-contoh-singkat.md` (SATE LEVEL 5) memakai
  `gauge: PEDAS`, `gaya: komedi`, dan S04 5,2 dtk → total 15,0 dtk / 450 frame; dialog & stempel
  `SEGAR!` tidak lagi tertutup kartu akhir. Render ulang diverifikasi: probe 0 page error,
  `check-finale` SEMUA CEK LULUS (h264 High 1080x1920 30/1 + AAC 44,1 kHz stereo, 43,10 MB,
  loudness mean -19,9 dB / peak 0,0 dB), stills S01–S04 & kartu akhir diperiksa.
- **Regresi JAMU setelah perubahan**: `probe` 0 page error; still `t=3.4` & `t=12.35` identik hash
  dengan `out/finale-stills`; `check-finale` film JAMU lama tetap SEMUA CEK LULUS.
