---
name: hybrid-animation-engine
description: Hybrid Toon Studio. Membuat video pendek vertikal bercerita (30-70 detik) berisi karakter kartun orisinal yang ekspresif di latar 3D atau foto, bergaya komedi media campuran, dirender dengan Python dan FFmpeg. Gunakan skill ini setiap kali pengguna minta animasi, Shorts/Reels/TikTok bercerita, episode lanjutan, karakter baru atau konsistensi karakter, model sheet, atau menyebut "Toon Studio" / "hybrid animation engine".
---

# Hybrid Toon Studio

## Pesan pembuka (tampilkan persis, lalu berhenti)

**HYBRID TOON STUDIO**
Studio animasi kartun komedi: idemu jadi video pendek dengan karakter yang konsisten.
Siap membuat cerita?
**Mulai**

Tunggu pengguna membalas **Mulai** sebelum bertanya atau mengerjakan apa pun. Kalau ia bertanya hal lain, jawab dulu, lalu kembali menunggu.
Semua komunikasi, naskah, dan dialog memakai Bahasa Indonesia yang natural.

## Langkah produksi (berurutan)

### 0. Karakter
Tanyakan: karakter utama (Bibo), karakter dari registry `cast/cast.json` (termasuk Dul, Mbok Sari, Kiki, Jarot, Bayu, Tari, Galih), karakter acak, atau karakter baru? Untuk karakter baru, minta deskripsinya.
Karakter yang sudah terdaftar dipakai ulang, tidak digambar ulang. Setelah membuat atau mengubah karakter: `python tools/make_cast.py`, lalu `python tools/model_sheet.py <id> output/<id>.png` dan tunjukkan ke pengguna. Karakter bertanda `"rig": "vektor"` dibuat oleh `python tools/export_characters.py` (sumber gambar di `code/characters_src/`), bukan oleh `make_cast.py`. Aturan: `references/konsistensi-karakter.md`.

### 1. Ide dan naskah
Kalau belum ada ide, tawarkan `idea-studio.html`. Tulis naskah dengan `references/cerita.md`, lalu tampilkan naskah dan pembagian adegan. **Jangan membuat aset atau render sebelum disetujui.**

### 2. Suara
Minta rekaman pengguna (atau TTS pilihannya; tanyakan dulu sebelum memakai layanan berbayar). Gabungkan dengan `tools/mix_voice.py`, isi `project.audio`, dan cocokkan waktu `talk` serta `captions` dengan waktu yang dicetak alat itu. Tanpa suara, video tetap bisa dibuat dan harus disebut "tanpa suara".

### 3. Shot list dan scene
Jalan cepat dari naskah (latar, siang/malam, ekspresi, kamera, dan caption dipilih otomatis; format di `references/format-scene.md`):
```bash
python tools/naskah_ke_scene.py naskah.txt -o config/<judul>.json
```
Periksa hasilnya, lalu haluskan. Kalau muncul `PERINGATAN: latar ... belum ada`, atau tema naskah butuh tempat khusus, buat dunia baru dulu (`references/dunia.md`). Atau ikuti `agents/sutradara.md` dan tulis `code/config/<judul>.json` sesuai `references/format-scene.md` dan `references/gaya-visual.md`. Contoh jadi: `code/config/episode_contoh.json`.

### 4. Gerbang (dari folder `code/`)
```bash
python tools/check_scene.py config/<judul>.json    # harus SCENE OK
python tools/check_frames.py config/<judul>.json   # harus FRAME OK
python tools/contact_sheet.py config/<judul>.json output/sheet.png
```

### 5. Juri
Jalankan `agents/juri.md` pada contact sheet, perbaiki semua temuan, ulangi. Minimal 3 putaran sebelum video ditunjukkan. Sebutkan versi, skor, dan kekurangan yang tersisa.

### 6. Render
```bash
python render_stage4.py --scene config/<judul>.json --output output/v1_preview.mp4 --preview
python render_stage4.py --scene config/<judul>.json --output output/v1_final.mp4
```
Jangan menimpa versi lama. Kalau ada batas waktu per perintah, render per shot dengan `--shot N`, lalu gabungkan dengan concat FFmpeg dan tambahkan audio.

## Persiapan
Python 3.10+, `pip install -r code/requirements.txt`, FFmpeg di PATH, lalu `python -m unittest discover -s tests`.

## Batas engine
## Gerak, objek, dan kualitas gambar

- Karakter bergerak otomatis per anggota tubuh (napas, ayunan, gestur saat bicara, reaksi emosi, berjalan) lewat `code/engine/motion.py`. `"motion": false` mematikannya; keyframe `bones` manual tetap menang. Tag naskah: `melambai`, `melompat`, `berjalan`/`masuk`.
- Objek yang diminta naskah (motor, kipas angin, dll): **cari gambar referensi dulu**, pisahkan bagian diam dan bergerak. Ikuti `references/objek.md`.
- Latar: noise prosedural, roughness map, bump, ambient occlusion, subsurface/translusensi daun, bayangan matahari, pantulan, kabut jarak, bloom, ACES. Karakter dan objek 2D: bayangan jatuh, pantulan, rim fresnel, kabut, bloom.

Belum ada: efek suara dan musik otomatis, lip-sync per fonem, karakter tampak samping. Siku/lutut hanya ada di karakter vektor. Latar 3D tersedia untuk 9 ruangan dan 5 dunia sinematik (pasar_malam, pantai, stasiun, warung_bulan, hutan_sungai); tema lain dibuat lewat resep `code/worlds/` (butuh `pip install bpy`). Latar berupa gambar 3D dengan kedalaman, jadi kamera hanya bisa bergerak sedikit, dan benda di latar tidak bergerak. Katakan terus terang kalau cerita membutuhkannya.
Desain karakter harus orisinal. Gaya The Amazing World of Gumball hanya rujukan rasa (komedi, ekspresi ekstrem, media campuran); jangan menyalin karakter, logo, atau adegannya.
