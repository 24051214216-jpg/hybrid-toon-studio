# NASKAH: Judul Film Kamu
fps: 30
resolusi: 1080x1920
penulis: Nama Penulis
tagline: Kutipan singkat untuk kartu akhir
subjudul: Lokasi · angka kecil  ·  (opsional)
gauge: ENERGI
// gaya: komedi        ← opsional: komedi|lucu|hangat|aksi|horor|misteri|drama (default komedi)
// preset: jamu        ← hanya untuk film JAMU LEVEL 5; hapus/komentar untuk film umum

## S01 | 3.6 | Pembuka
- pemain | NARATOR | SUASANA | #5b6b8c | #e8eefc
- prompt | tulis=0.35-1.25 | kirim=1.3 | teks=panggung.buka("Lokasi") | hasil=Lokasi siap
- dialog | NARATOR | 1.55-3.05 | Malam ini ceritanya dimulai.

## S02 | 4.0 | Adegan Utama
- pemain | BIBO | BIBO | #c98a0e | #fff3cc
- pemain | MBOK | MBOK SARI | #a83457 | #ffe3ee
- prompt | tulis=3.75-4.55 | kirim=4.6 | hilang=5.5 | teks=aksi.lakukan(level=5) | hasil=efek 99%
- dialog | MBOK | 4.70-6.20 | Ini dialog tokoh pertama.
- dialog | BIBO | 6.30-7.40 | Dan ini balasan tokoh kedua!
- stempel | t=5.20 | teks=BOOM! | pos=540,520 | rot=0.06 | size=160 | warna=#fffbe6,#ff7a1a | burst=#ffb347 | life=1.0 | big=1
- kilat | t=5.20 | amp=0.5 | dur=0.35 | warna=1.0,0.8,0.5

## S03 | 3.0 | Penutup
- dialog | BIBO | 7.75-8.90 | Pelajaran hari ini: jangan serakah.
- stempel | t=8.05 | teks=TAMAT? | pos=540,760 | rot=-0.08 | size=120 | warna=#ecffb8,#8fd63a | burst=#b6ff6a | life=0.9

// ============================================================
// VERSI PALING MUDAH — tanpa angka waktu sama sekali!
// Tulis urutan event di dalam shot; waktu & kamera dihitung otomatis.
// Contoh lengkap: examples/naskah-mini-contoh.md
// ============================================================
// ## S01 | 3.8 | Pembuka
// - pemain | BIBO | BIBO | #c98a0e | #fff3cc
// - prompt | teks=pasar.buka("Gang Kelinci") | hasil=6 lapak
// - dialog | BIBO | Sate lima tusuk, Mbok!
// - stempel | teks=BARA! | big=1
// - kilat   | amp=0.5
// ## S02 | 4.2 | Penutup
// - kamera  | dekat            (opsional; boleh dihapus)
// - suasana | hangat           (opsional; boleh dihapus)
// - dialog  | MBOK | Ini resep rahasia, Le.
