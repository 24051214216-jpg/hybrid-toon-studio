# Layer Naming Convention

Gunakan lowercase snake_case, nama komponen + sisi + varian. Sisi: `l` dan `r`; varian: `front`, `back`, `alt01`.

Contoh:
- `head_base.png`
- `eye_l_neutral.png`, `eye_r_neutral.png`
- `eyebrow_l_angry.png`
- `mouth_happy_open.png`, `mouth_talk_aa.png`
- `hair_back.png`, `hair_front.png`
- `upper_arm_l.png`, `forearm_l.png`, `hand_l_open.png`
- `body_torso.png`
- `leg_r_front.png`
- `accessory_hat_front.png`

Format disarankan: PNG RGBA untuk render, PSD/Krita/AI/SVG sebagai source editable bila pipeline mendukung. Nama file harus stabil; varian dicatat pada manifest, bukan disimpulkan dari urutan file.
