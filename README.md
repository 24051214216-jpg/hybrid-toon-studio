# hybrid-toon-studio

Kumpulan engine animasi Hybrid Toon Studio.

## Engine Python (utama)
Skill `hybrid-animation-engine` ada di [`SKILL.md`](SKILL.md), dengan engine Python di `code/`,
karakter di `cast/`, contoh naskah di `examples/`, dan referensi di `references/`.

## Toon Studio 3D — film 9:16 dari naskah (WebGL2 + Chrome headless + FFmpeg)
Paket mandiri di [`toon-studio-3d/`](toon-studio-3d/):
- skill universal `toon-studio-3d/SKILL.md` (naskah apa pun → timeline → film, bukan hanya JAMU LEVEL 5),
- mesin WebGL2 11 fitur render + 11 rig tokoh asli (`toon-studio-3d/src`, `assets`, `finale.html`),
- alat: `naskah-ke-timeline.mjs`, `make-timeline-audio.mjs`, `make-finale-audio.mjs`,
  `render-finale.mjs`, `build-finale.mjs`, `check-finale.mjs`, `toon-env.mjs`,
- contoh naskah generik (`examples/naskah-contoh-singkat.md`), **mode tanpa waktu**
  (`examples/naskah-mini-contoh.md` — tanpa satu pun angka waktu/kamera), dan JAMU
  (`examples/naskah-jamu-level-5.md`),
- sutradara otomatis untuk naskah generik: 8 pola kamera yang membidik pembicara tiap shot, `gaya`
  (`komedi/lucu/hangat/aksi/horor/misteri/drama`), `suasana` per shot, ekspresi/gestur dari nada dialog,
- bukti ringan di `toon-studio-3d/out/` (proofsheet 11 fitur, contact sheet, contoh film SATE;
  video JAMU final 121,8 MB tidak di-commit karena batas 100 MB GitHub — render ulang lewat `build-finale.mjs`).

Mulai cepat:
```powershell
cd toon-studio-3d
# versi paling mudah: tanpa angka waktu, kamera & suasana otomatis
node scripts/build-finale.mjs --naskah examples/naskah-mini-contoh.md --out out/film-anda-9x16.mp4
# atau naskah ber-waktu
node scripts/build-finale.mjs --naskah examples/naskah-contoh-singkat.md --out out/film-anda-9x16.mp4
```
