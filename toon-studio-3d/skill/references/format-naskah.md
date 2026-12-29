# Format Naskah Toon Studio 3D

Naskah terstruktur = satu-satunya sumber waktu film (`src/finale/script.js` dihasilkan oleh
`tools/naskah-ke-timeline.mjs`). Semua angka waktu dalam **detik** dan dihitung dari awal film.

## 1. Kerangka

```markdown
# NASKAH: Judul Film
fps: 30
resolusi: 1080x1920
penulis: Nama Penulis
tagline: Kutipan singkat untuk kartu akhir
subjudul: Baris kecil di bawah judul (opsional)
gauge: ENERGI              (opsional; label gauge kiri, default ENERGI)
gaya: komedi               (opsional: komedi|lucu|hangat|aksi|horor|misteri|drama; default komedi)
preset: jamu               (opsional; hanya untuk film JAMU LEVEL 5)
durasi: 46.4               (opsional; harus sama dengan jumlah durasi shot)

## S01 | 4.2 | Judul shot
- pemain | TAG | NAMA TAMPIL | #warna-chip | #warna-teks
- prompt | tulis=0.55-1.95 | kirim=2.0 | hilang=2.9 | teks=warung.malam("Gang Kelinci") | hasil=Gang Kelinci · 21.47
- dialog | TAG | 2.25-4.12 | Teks dialog...
- stempel | t=4.2 | teks=SRRRP! | pos=690,900 | rot=-0.14 | size=112 | warna=#fff6c8,#ffb020 | burst=#ffe08a | life=0.85 | big=1
- kilat | t=4.2 | amp=0.34 | dur=0.32 | warna=1.0,0.84,0.58
```

Aturan header:
- Baris `# ...` pertama = judul (`# NASKAH: Judul` atau `# Judul`).
- Meta global (`kunci: nilai`) hanya boleh **sebelum shot pertama**. Kunci tak dikenal → peringatan.
- `## ID | durasi | judul shot` — `ID` tanpa spasi, durasi > 0. Shot tersusun berurutan; `t0/t1`
  dihitung otomatis secara kumulatif.
- Bila `durasi:` diisi dan bedanya > 0.021 dtk dari total shot → gagal (sengaja, agar tidak ambigu).
- Komentar: baris yang diawali `//`.

## 2. Direktif di dalam shot

Setiap direktif berformat `- kata | isi`. Kata tidak dikenal → gagal dengan nomor baris.

### `pemain`
`- pemain | TAG | NAMA TAMPIL | #warna-chip | #warna-teks`

Mendaftarkan pembicara & warna chip caption. Boleh ditulis di shot mana pun; definisi berikutnya
memperbarui nama/warna. `TAG` hanya huruf/angka/underscore. Bila `dialog` memakai tag baru tanpa
`pemain`, tag itu otomatis didaftarkan dengan nama = tag dan warna palet.

**Pemetaan tag ke rig (untuk animasi 3D):** `BIBO`→bibo, `MOCHI`→mochi, `MBOK`/`MBOK_SARI`→mbok_sari,
`TIKA`→tika, `DUL`→dul, `KIKI`→kiki, `BAYU`→bayu, `TARI`→tari, `GALIH`→galih, `PAKROTI`/`PAK_ROTI`/`ROTI`→pakroti,
`JAROT`/`KAMBING`→jarot. Tag lain (mis. `NARATOR`) tetap muncul di caption dan memakai teks/suara saja.

### `prompt`
`- prompt | tulis=<awal>-<akhir> | kirim=<t> | hilang=<t> | teks=<isi> | hasil=<teks>`

- `tulis` (opsional): rentang munculnya ketikan; default `kirim-0.7` s/d `kirim-0.05`.
- `kirim` (wajib): waktu Enter ditekan (detik).
- `hilang` (opsional): waktu bar melenyap; default `kirim+0.9`. Harus > `kirim`.
- `teks` (wajib): isi prompt.
- `hasil` (opsional): baris hasil setelah dikirim; kosongkan untuk tidak menampilkan.
- Validasi: `tulis` akhir ≤ `kirim` < `hilang`, semua di dalam durasi film.

### `dialog`
Dua bentuk:

1. Rentang otomatis — kata disebar proporsional panjang kata:
   `- dialog | TAG | <awal>-<akhir> | Teks dialog...`
2. Waktu per kata (karaoke presisi):
   `- dialog | TAG | ts=2.25,2.42,2.60 | end=3.10 | Teks dialog...`
   Jumlah `ts` wajib sama dengan jumlah kata; `end` > `ts` terakhir; `ts` naik.

Kata dipisah spasi. Baris dialog diurutkan otomatis berdasar waktu mulai.

### `stempel`
`- stempel | t=<t> | teks=<TEKS> | pos=<x>,<y> | rot=<rad> | size=<px> | warna=<#a>,#b | burst=<#c> | life=<dtk> | big=1`

- `t` dan `teks` wajib. `pos` default `540,560` (koordinat kanvas 1080×1920) atau `x=`, `y=`.
- `rot` default `0`; `size` default `140`; `warna` 1–2 warna (default `#fff6c8,#ffb020`);
  `burst` default = warna kedua; `life` default `1.0`; `big=1` untuk stempel besar.

### `kilat`
`- kilat | t=<t> | amp=<0..1> | dur=<dtk> | warna=<r>,<g>,<b>`

Kilatan layar penuh + guncangan kamera + percikan partikel. Default `amp=0.3`, `dur=0.35`,
`warna=1.0,0.88,0.66`.

### Mode tanpa waktu (paling mudah — disarankan)

Semua event boleh ditulis **tanpa angka waktu**; tulis saja urutannya di dalam shot dan waktu
dihitung otomatis (berurutan: prompt → dialog → stempel → kilat), dengan sisa waktu untuk kartu akhir.

```markdown
## S02 | 4.2 | Racikan Rahasia
- pemain | MBOK | MBOK SARI | #a83457 | #ffe3ee
- kamera | dekat                 (opsional; boleh dihapus)
- prompt | teks=mbok.racik(level=5) | hasil=rahasia · 5 lapis
- dialog | MBOK | Ini resep rahasia, Le. Jangan serakah.
- stempel | teks=WUSSS! | pos=540,560 | big=1
- kilat | amp=0.55
- dialog | BIBO | Manis sekali! Aku mau lagi!
```

- `prompt` tanpa `tulis/kirim`: muncul di awal shot, dikirim otomatis.
- `dialog` tanpa rentang: mulai setelah prompt; semua baris dibagi rata (dipercepat bila shot sempit).
- `stempel` tanpa `t`: setelah prompt; `kilat` tanpa `t`: otomatis menempel ke stempel pertama.
- Jangan mencampur mode tanpa waktu dengan field waktu (`t=`, `tulis=`, `kirim=`, `ts=`, `end=`)
  pada event yang sama. Shot boleh berisi campuran event ber-waktu dan tanpa waktu.
- Contoh lengkap: `examples/naskah-mini-contoh.md` (4 shot, 16.6 dtk, tanpa satu pun angka waktu).

### Sutradara otomatis: `kamera`, `suasana`, `gaya`

Tanpa panduan kamera, sutradara generik memilih sendiri. Bila ingin mengarahkan, tulis opsional:

- `- kamera | <jenis>` di dalam shot (alias Inggris diterima):
  `lebar`/`wide` (establishing), `sedang`/`medium`, `dekat`/`close`, `rendah`/`low`,
  `tinggi`/`high`, `aksi`/`action`, `detail`/`makro`, `penutup`/`outro`.
  Kamera selalu membidik **pembicara pertama di shot itu** (atau pemain aktif pertama).
- `- suasana | <mood>`: `tenang`, `hangat`, `tegang`, `heboh`, `sedih`, `lucu`, `netral`.
  Mood mengubah realm pedas, kabut, exposure, ambience, cahaya matahari, dan guncangan kamera
  (blend halus 0.45 dtk antar-shot). Bila tidak ditulis, mood disimpulkan dari isi shot:
  `big=1`/kilat ≥ 0.45 → `heboh`; dialog marah → `tegang`; dialog sedih → `sedih`;
  semua dialog senang → `hangat`; dialog seru (`!`) → `lucu`.
- `gaya: <gaya>` di header: `komedi`/`lucu` (default), `hangat`, `aksi`, `horor`, `misteri`,
  `drama`. Gaya mengatur exposure, warna cahaya, kabut, bloom, kekuatan guncangan, FOV, dan
  kecenderungan pilihan kamera (mis. `horor` → rendah/tinggi/detail; `aksi` → aksi/rendah).

Aturan pilih kamera otomatis (bila `- kamera` tidak ditulis):
1. Shot pertama → `lebar`.
2. Shot terakhir → `penutup` bila tanpa dialog; `dekat` (sedih), `aksi` (heboh), atau `sedang` bila ada dialog.
3. Shot dengan stempel `big=1` atau kilat `amp ≥ 0.45` (atau mood `heboh`) → `aksi`.
4. Shot dengan satu baris dialog ≤ 4 kata → `dekat`.
5. Lainnya → campuran pola gaya + suasana (`tegang` → `rendah`, `sedih` → `dekat`, tiap shot ke-4 → `tinggi`).

Ekspresi & gestur otomatis mengikuti **nada dialog** (kata kunci seperti *pedas/terbakar/awas* → marah,
*sedih/maaf* → sedih, `!` → seru, `?` → heran, *enak/mantap/segar* → senang). Pendengar di panggung
ikut bereaksi; stempel/kilat memicu kaget sesaat.

## 3. Mode film

- **Generik** (default; tanpa `preset`): sutradara generik (`filmAtGeneric`) memilih 8 pola kamera
  (lebar, sedang, dekat, rendah, tinggi, aksi, detail, penutup) yang membidik pembicara tiap shot,
  menempatkan pemain aktif di slot panggung, memakai ekspresi/gerak tubuh dari nada dialog,
  mood per shot (eksplisit/otomatis), gaya (`gaya`), partikel uap+bara+percikan, dan overlay kartu
  judul/akhir dari `META` (judul, subjudul, tagline, daftar pemain, jumlah detik).
  Audio memakai `tools/make-timeline-audio.mjs` (musik latar, ketikan prompt, blip dialog, whoosh cut,
  dentum stempel/kilat, gong penutup) — murni JS deterministik.
- **Preset `jamu`**: hanya untuk film "JAMU LEVEL 5" (46.4 dtk, 12 shot) — memakai sutradara khusus
  (`film.js`), overlay khusus (gelas jamu, gauge PEDAS, kartu judul/akhir JAMU), dan soundtrack
  `tools/make-finale-audio.mjs`. Jangan pakai `preset: jamu` untuk cerita lain.

## 4. Tips menulis naskah yang bagus

- Shot pembuka 3–4 dtk untuk kartu judul; shot terakhir sisakan ±3 dtk untuk kartu akhir.
- Gunakan mode tanpa waktu bila tidak butuh presisi; pakai `tulis/kirim/ts` hanya bila perlu sinkron ketat.
- Satu prompt tiap 3–5 dtk; beri `tulis` ±0.6–1.4 dtk dan `kirim` di dalam shot.
- Dialog 4–10 kata per baris; jangan tumpang tindih dua pembicara pada waktu yang sama bila tidak perlu.
- Stempel ditempatkan di area atas/tengah (y 300–800) agar tidak menutup caption (y ±1500–1750).
- Kilat `amp` 0.25–0.6; padukan dengan stempel besar (`big=1`) untuk pukulan komedi.
- Mulai dari `templates/naskah-template.md`, isi cerita, lalu uji:
  `node tools/naskah-ke-timeline.mjs naskah.md --check`.
