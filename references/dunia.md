# Membuat dunia baru dari naskah

Kalau naskah meminta tempat yang belum ada, tulis resep `code/worlds/<nama>.json`, lalu render sekali:
```bash
cd code && python tools/build_worlds.py <nama> --preview   # cek komposisi, cepat
python tools/build_worlds.py <nama>                        # final, beberapa menit per dunia di CPU
```
Butuh `pip install -r requirements-latar.txt`. Setelah jadi, render video tidak perlu Blender.

## Isi resep
```json
{"kata_kunci": "pasar malam|bianglala", "waktu": "malam", "langit": "malam_neon", "tanah": "basah_tanah",
 "pantulan": 0.45, "cuaca": "debu", "warna_tokoh": [0.96, 0.92, 0.95], "warna_tepi": [255, 190, 120], "terang": 0.2,
 "benda": [{"jenis": "bianglala", "pos": [0.4, 15]}, {"jenis": "papan", "teks": "PASAR|MALAM", "pos": [-1.5, 6.3]}]}
```
- `kata_kunci`: pola yang membuat naskah otomatis memilih dunia ini. `waktu`: siang atau malam.
- `langit`: siang, senja, malam, malam_neon, hutan, angkasa.
- `tanah`: pasir, bulan, sungai, tanah, basah_tanah, basah_aspal, basah_bata.
- `pantulan`: 0-0.6, cermin karakter di lantai basah/air. `cuaca`: hujan, salju, debu, kunang, atau null.
- `dof`: buram latar (bawaan 0.45). `terang`: exposure.

## Benda (`jenis`) dan parameternya
| jenis | parameter |
|---|---|
| bianglala | pos, radius |
| kios | pos, teks, warna, isi |
| papan | teks (baris dipisah `|`), pos, y, lebar, lampu |
| lampu_gantung | z, y, sag, width |
| tenda | z, x |
| istana, palem, ember, lokomotif, bumi, ufo | pos (istana/palem: s) |
| laut | z |
| rel | x |
| peron | x, teks, jadwal |
| pepohonan, batuan, bintang, daun_jatuh | n |
| kanopi | n |
| semak | x, z (rentang) |
| rumah | n |
| tiang | x, z |
| kejauhan | tipe (kota, bukit, pohon), z, n |

Satuan meter. Kamera di x=0 menghadap +z. Karakter berdiri di z 3.6-6, jadi tengah frame pada jarak itu harus kosong.
Untuk benda yang belum ada, tambahkan fungsi di `tools/build_worlds.py` dan daftarkan di `PIECES`.

## Foto tekstur sendiri (opsional)
Taruh `pasir.jpg`, `tanah.jpg`, `bata.jpg`, `kayu.jpg`, `batu.jpg`, `logam.jpg`, `daun.jpg`, `kulit.jpg`, `batako.jpg`, `bulan.jpg`, atau `istana.jpg`
di `code/assets/textures/`. Pakai foto yang lisensinya mengizinkan. Tanpa foto, tekstur dibuat prosedural.
