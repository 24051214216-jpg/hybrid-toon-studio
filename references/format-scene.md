# Format scene (JSON)

```json
{"project": {"width":1440,"height":2560,"fps":30,"audio":null,"vignette":0.15,"grain":2},
 "shots": [{"world":"classroom","duration":3,
   "camera":[{"t":0,"x":-0.6,"y":1.5,"z":0,"yaw":5},{"t":3,"x":0.6,"z":0.4,"yaw":-5,"ease":"ease_in_out"}],
   "shake":[{"t":1.0,"dur":0.3,"amp":20}],
   "characters":[{"rig":"assets/characters/bibo","pos":[0,4.2],"height":1.7,
     "expressions":[{"t":0,"name":"neutral"},{"t":1,"name":"surprised"}],
     "talk":[[1.2,2.4]],
     "bones":{"arm_R":[{"t":0,"rot":0},{"t":0.6,"rot":-110,"ease":"back_out"}]},
     "move":[{"t":0,"squash":1,"lift":0}],
     "hold":2}]}]}
```

- `world`: kelas, lorong, kamar, ruang_tamu, dapur, kamar_mandi, jalan, taman, warung, space. `time`: siang (bawaan) atau malam. `dof` 0-2 mengatur buram latar (bawaan 1).
- Waktu `t` dan `talk` dihitung dari awal shot, dalam detik.
- `ease`: linear, ease_in, ease_out, ease_in_out, back_out.
- Ekspresi: neutral, happy, sad, angry, surprised.
- Tulang: root, torso, head, arm_L, arm_R, leg_L, leg_R. Properti: x, y, rot, sx, sy.
- `lift` 600 = 1 meter. `hold` 2 = karakter on twos; 1 = gerak penuh 30 FPS.
- `blur` di shot 3D mengaburkan latar di belakang karakter. `grade` [r,g,b] mengubah nada warna.
- Latar berlapis (tanpa `world`): `background:[{"image":..., "depth":0.3, "blur":5}]`; kamera memakai `zoom`, `x`, `y`; karakter memakai `move` dengan `x`, `y`, `scale`.

## Tambahan
- Shot: `"transition": "cut|fade|zoom|whip|iris"`, `"transition_dur": 0.3`, `"motion_blur": 3`.
- `"captions": [{"t0":0.3,"t1":1.5,"text":"..."}]`: 1 sampai 4 kata per caption.
- Karakter: `"fx": [{"t":1.0,"dur":1.2,"name":"sweat"}]`, `"pop": false` untuk mematikan sentakan saat ganti ekspresi.
- Ekspresi: neutral, happy, sad, angry, surprised, laughing, crying, awkward, smug, shock.
- `project.font`: path font .ttf untuk caption (opsional).
- `hold` default 1 (halus); 2 untuk kesan patah-patah.

## Naskah (untuk tools/naskah_ke_scene.py)
```
[kelas, pagi]
DUL (senang, melambai): Pagi, Tari!
TARI (curiga): Kamu belum ngerjain, kan?
INT. KAMAR - MALAM
Dul duduk di ranjang.
DUL (syok): Itu buku Bu Guru?!
```
Latar diambil dari judul adegan (`[...]`, `INT.`/`EXT.`, `ADEGAN`), lalu dari baris narasi. Ucapan dialog tidak memindahkan latar. Tanda dalam kurung: ekspresi Indonesia atau Inggris, `melambai`, `melompat`. Maksimal 4 karakter per adegan.
