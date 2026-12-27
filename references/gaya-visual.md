# Bible gaya: komedi media campuran

**Karakter:** bentuk dasar sederhana dan berbeda siluetnya (bulat, tetes, bertelinga, kotak); mata besar berdekatan; garis tepi tipis berwarna gelap dari warna kulit; bayangan lembut dari kiri atas.

**Latar:** lebih "nyata" daripada karakter. Dua pilihan:
1. World 3D bertekstur (utama): `kelas`, `lorong`, `kamar`, `ruang_tamu`, `dapur`, `kamar_mandi`, `jalan`, `taman`, `warung`, masing-masing dengan `"time": "siang"` atau `"malam"`. Nama lama (`classroom`, `bedroom`, `cafe`, `street`, `park`) otomatis diarahkan ke sini; `space` masih memakai gaya low-poly lama.
2. Foto milik pengguna atau berlisensi CC0, paling dekat dengan gaya media campuran. Pakai shot tanpa `world`:
   `"background":[{"image":"assets/backgrounds/dapur.jpg","depth":1,"blur":3}]`, karakter diatur dengan `move` berisi `x`, `y` (posisi kaki), `scale`. Foto potret 9:16.

**Akting:** ganti ekspresi secara tiba-tiba untuk punchline; `shock` + zoom `back_out` + `lines`; `awkward` ditahan diam 1 detik sebelum balasan; ancang-ancang sebelum lompat.

**Kamera:** satu karakter `lens` 1.85, `height` 2.0, `pos [0,3.8]`; dua karakter `lens` 1.55, `pos [±0.44,3.9]`. `y` 1.4. `yaw` di bawah 9 (lebih dari itu tepi gambar latar bisa melar).

**Editing:** default hard cut. `whip` untuk pindah pembicara/tempat, `zoom` untuk eskalasi, `iris` pindah babak, `fade` jeda waktu. `motion_blur` 2-3 hanya di shot bergerak cepat.

**Efek (`fx`):** sweat, anger, heart, sparkle, question, exclaim, lines. Maksimal dua sekaligus.
