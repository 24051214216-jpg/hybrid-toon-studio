# Character Design Rules — Universal

1. **Character-independent:** rig tidak mengasumsikan nama, profesi, gender, pakaian, spesies, atau bentuk tertentu.
2. **Design-driven:** artwork dan manifest karakter menentukan tampilan; animasi tidak memaksakan desain generik.
3. **Modular:** pisahkan head, eyes, eyebrows, mouth, hair, arms, hands, body, legs, dan accessories. Layer tambahan (nose, ears, neck, tail, wings, props) diperbolehkan.
4. **Reusable rig:** gunakan slot/bone/anchor standar dengan mapping khusus karakter; karakter boleh menambah, menghapus, atau menonaktifkan bone.
5. **Expression system:** neutral, happy, sad, angry, surprised, laughing, crying, serta custom. Ekspresi dapat berupa layer swap, pose shape, atau kombinasi.
6. **Flexible proportions:** dukung kepala besar/tubuh kecil, kurus/gemuk, limb pendek/panjang, manusia, hewan, dan fantasi melalui transform, anchor, serta custom bone map.
7. **Layer continuity:** semua layer memakai canvas bersama atau metadata transform yang eksplisit. Hindari crop yang membuat pivot sulit diprediksi.
8. **Occlusion:** tetapkan urutan depan/belakang (mis. lengan belakang, badan, kepala, rambut depan, tangan, aksesori) di manifest.
9. **Rig-friendly artwork:** buat overlap di sendi, bagian tersembunyi di balik badan, dan variasi pose bila diperlukan; jangan mengandalkan rotasi ekstrem pada satu gambar statis.
10. **Asset provenance:** cantumkan pembuat, lisensi, dan sumber setiap artwork. Referensi visual hanya sebagai art direction; jangan tracing/copy karakter terlindungi.

## Pipeline karakter
Design → layered artwork → manifest + anchor map → rig mapping → expression/pose library → test deformation → animation export.
