# Universal Rig Specification (Preparation)

## Core
Rig memakai skeleton/anchor canonical sebagai titik awal, bukan bentuk karakter baku. Manifest per karakter memetakan slot canonical ke artwork dan bone aktual.

## Canonical slots
`root`, `torso`, `neck`, `head`, `upper_arm_l`, `forearm_l`, `hand_l`, `upper_arm_r`, `forearm_r`, `hand_r`, `thigh_l`, `shin_l`, `foot_l`, `thigh_r`, `shin_r`, `foot_r`.

## Data per bone
- `id`, `parent`, `bind_position`, `bind_rotation`
- `art_layer` atau `art_mesh`
- `pivot`, `limits` (opsional), `enabled`
- constraint/weight data (opsional)

## Karakter khusus
Manifest dapat mendefinisikan `bone_map`, custom bones, alternate topology, atau menggunakan cutout-only transforms. Rig harus menerima proporsi dan struktur berbeda; slot yang tidak digunakan dapat dinonaktifkan.

## Tahapan implementasi engine
1. Load/validate manifest dan aset transparan.
2. Resolve layer paths, z-order, anchors, dan bone map.
3. Build transform hierarchy + parent constraints.
4. Apply pose keyframes/interpolation.
5. Apply expression swaps/blends.
6. Composite layer ke frame renderer.
7. Export preview dan validasi clipping/occlusion.

Status: struktur persiapan dan kontrak data; belum merupakan automatic mesh deformation atau authoring UI.
