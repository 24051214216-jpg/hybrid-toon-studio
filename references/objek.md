# Objek bergerak (motor, kipas angin, dan lainnya)

Sudah tersedia: `kipas_angin`, `motor`. Ditulis di narasi naskah, misalnya "Kipas angin menyala" atau
"Motor datang / lewat". Dialog tidak memunculkan objek.

## Kalau naskah meminta objek yang belum ada
1. **Cari gambar referensi dulu** (pencarian gambar, atau minta pengguna mengirim foto). Kalau gambarnya tidak bisa
   dilihat, katakan terus terang dan jangan mengaku sudah menirunya.
2. Catat bentuk utama, proporsi, dan warna. Gambar sendiri; jangan menyalin foto, logo, atau merek.
3. **Pisahkan** jadi bagian diam relatif (badan, kaki, rangka) dan bagian bergerak (roda, baling, pintu, lengan).
   Tentukan pivot tiap bagian bergerak.
4. Tulis fungsi di `code/tools/build_props.py` (tiap bagian = satu gambar SVG 1024x1024), panggil `save(...)`,
   lalu `python tools/build_props.py`.
5. Daftarkan kata kuncinya di `PROPS` pada `code/tools/naskah_ke_scene.py`, atur posisinya di `place_props`.
6. Render beberapa frame dan periksa: pivot benar, tidak menutupi wajah, tidak terpotong.

## Jenis gerak (`gerak` di prop.json)
| jenis | arti | parameter |
|---|---|---|
| putar | berputar terus (baling) | kecepatan (derajat/detik) |
| roda | berputar sesuai jarak tempuh | radius (piksel) |
| geleng | menoleh kiri-kanan | amp (derajat), frekuensi, geser |
| ayun | berayun (pintu, bandul) | amp, frekuensi |
| getar | getaran mesin | amp (piksel), frekuensi |

Di scene JSON: `"props": [{"prop": "assets/props/motor", "pos": [0.7, 6], "height": 1.35, "on": true,
"flip": false, "path": [{"t": 0, "x": 3.2}, {"t": 2, "x": 0.7}]}]`
