// src/finale/script.js — naskah "JAMU LEVEL 5": shot list, prompt bar, dialog karaoke, FX komik.
// Semua waktu dalam detik (durasi total 46.4 s, 12 shot).

export const DURATION = 46.4;

export const META = {
  judul: 'JAMU LEVEL 5', fps: 30, resolusi: '1080x1920', durasi: 46.4,
  penulis: 'Hybrid Toon Studio',
  tagline: '"Besok buka lagi?" — "Buka. Namanya juga bisnis."',
  subjudul: 'Gang Kelinci  •  21.47',
  preset: 'jamu',
};

export const SHOTS = [
  { id: 'S01', t0: 0.0, t1: 4.2, title: 'Gang Kelinci' },
  { id: 'S02', t0: 4.2, t1: 8.0, title: 'Mbok Sari' },
  { id: 'S03', t0: 8.0, t1: 11.2, title: 'Bibo Penasaran' },
  { id: 'S04', t0: 11.2, t1: 14.0, title: 'Satu Teguk' },
  { id: 'S05', t0: 14.0, t1: 17.2, title: 'Reaksi' },
  { id: 'S06', t0: 17.2, t1: 20.8, title: 'Ledakan Uap' },
  { id: 'S07', t0: 20.8, t1: 24.4, title: 'Bibo Melayang' },
  { id: 'S08', t0: 24.4, t1: 28.0, title: 'Refleksi Beda Level' },
  { id: 'S09', t0: 28.0, t1: 31.6, title: 'Bersin Magma' },
  { id: 'S10', t0: 31.6, t1: 34.2, title: 'Jarot' },
  { id: 'S11', t0: 34.2, t1: 38.0, title: 'Jarot Makan Semua' },
  { id: 'S12', t0: 38.0, t1: 46.4, title: 'Penutup' },
];

// Prompt bar: t0 mulai mengetik, t1 selesai mengetik, send = Enter ditekan, fade = hilang
export const PROMPTS = [
  { t0: 0.55, t1: 1.95, send: 2.00, fade: 2.90, txt: 'warung.malam("Gang Kelinci")', out: 'Gang Kelinci · 21.47' },
  { t0: 4.45, t1: 5.55, send: 5.60, fade: 6.45, txt: 'mbok.racik(level=5)', out: 'resep level 5 · 21 bahan' },
  { t0: 11.30, t1: 11.95, send: 12.00, fade: 12.85, txt: 'bibo.minum(1)', out: '1 teguk · 40 ml' },
  { t0: 14.35, t1: 15.05, send: 15.10, fade: 15.95, txt: 'pedas.maks(999)', out: 'skalar panas ×999' },
  { t0: 20.95, t1: 21.75, send: 21.80, fade: 22.65, txt: 'bibo.terbang()', out: 'gravitasi: 0' },
  { t0: 24.65, t1: 25.65, send: 25.70, fade: 26.70, txt: 'refleksi.bangkit()', out: 'cermin: tidak stabil' },
  { t0: 28.70, t1: 29.40, send: 29.45, fade: 30.35, txt: 'bersin.magma()', out: 'eksotermik!' },
  { t0: 34.30, t1: 35.35, send: 35.40, fade: 36.45, txt: 'jarot.makan(semua)', out: 'level 5 → 0' },
];

// Dialog karaoke per kata. tag dipakai untuk lip-sync & warna chip pembicara.
export const SPEAKERS = {
  NARATOR: { name: 'GANG KELINCI', col: '#5b6b8c', txt: '#e8eefc' },
  BIBO: { name: 'BIBO', col: '#c98a0e', txt: '#fff3cc' },
  MOCHI: { name: 'MOCHI', col: '#1c8f83', txt: '#dcfff9' },
  MBOK: { name: 'MBOK SARI', col: '#a83457', txt: '#ffe3ee' },
  TIKA: { name: 'TIKA', col: '#b8452e', txt: '#ffe4da' },
  DUL: { name: 'DUL', col: '#3d66b0', txt: '#e0ebff' },
  KIKI: { name: 'KIKI', col: '#b03078', txt: '#ffe0f2' },
};

export const DIALOGUE = [
  { tag: 'NARATOR', ws: ['Malam', 'di', 'Gang', 'Kelinci.', 'Warung', 'jamu', 'Mbok', 'Sari', 'buka.'], ts: [2.25, 2.42, 2.58, 2.76, 3.00, 3.18, 3.34, 3.52, 3.70], end: 4.12 },
  { tag: 'MBOK', ws: ['Jamu', 'Level', 'Lima.', 'Racikan', 'malam', 'ini.'], ts: [4.45, 4.66, 4.88, 5.14, 5.34, 5.54], end: 6.02 },
  { tag: 'MBOK', ws: ['Satu', 'teguk', 'aja,', 'Le.', 'Jangan', 'serakah.'], ts: [6.12, 6.32, 6.52, 6.74, 6.96, 7.18], end: 7.75 },
  { tag: 'MOCHI', ws: ['Baunya', 'mencurigakan.'], ts: [8.22, 8.46], end: 8.95 },
  { tag: 'BIBO', ws: ['Sedikit', 'saja.', 'Demi', 'riset.'], ts: [9.22, 9.42, 9.66, 9.86], end: 10.35 },
  { tag: 'BIBO', ws: ['Satu', 'teguk...'], ts: [11.30, 11.52], end: 11.95 },
  { tag: 'MBOK', ws: ['Nah.', 'Mulai', 'deh.'], ts: [12.78, 12.98, 13.18], end: 13.62 },
  { tag: 'BIBO', ws: ['Pedas...', 'bukan', 'main-main!'], ts: [14.50, 14.95, 15.25], end: 16.05 },
  { tag: 'TIKA', ws: ['Wih!', 'Dia', 'kuat!'], ts: [18.18, 18.40, 18.62], end: 19.05 },
  { tag: 'DUL', ws: ['Aku', 'cuma', 'numpang', 'lewat!'], ts: [19.30, 19.50, 19.70, 19.92], end: 20.50 },
  { tag: 'MBOK', ws: ['Kalau', 'mau', 'melayang,', 'bayar', 'dulu.'], ts: [21.18, 21.38, 21.58, 21.82, 22.02], end: 22.50 },
  { tag: 'BIBO', ws: ['Aku', 'bukan', 'melayang…', 'aku', 'mendidih!'], ts: [22.74, 22.94, 23.14, 23.42, 23.62], end: 24.20 },
  { tag: 'TIKA', ws: ['Refleksinya', 'beda', 'level!'], ts: [25.92, 26.14, 26.36], end: 26.85 },
  { tag: 'MOCHI', ws: ['Itu', 'bukan', 'refleksi.', 'Itu', 'peringatan.'], ts: [27.02, 27.20, 27.38, 27.62, 27.80], end: 28.28 },
  { tag: 'BIBO', ws: ['Hatsyi…'], ts: [29.10], end: 29.55 },
  { tag: 'KIKI', ws: ['LIVE!', 'Ini', 'bakal', 'viral!'], ts: [30.42, 30.62, 30.82, 31.02], end: 31.50 },
  { tag: 'MBOK', ws: ['Level', 'lima', 'cuma', 'pemanasan.'], ts: [31.84, 32.04, 32.24, 32.44], end: 32.95 },
  { tag: 'MBOK', ws: ['Yang', 'ini…', 'Level', 'enam.'], ts: [33.08, 33.28, 33.52, 33.74], end: 34.18 },
  { tag: 'BIBO', ws: ['Dia', 'menyerap', 'semuanya!'], ts: [36.18, 36.38, 36.58], end: 37.08 },
  { tag: 'MOCHI', ws: ['Itu', 'tidak', 'ilmiah.'], ts: [37.28, 37.48, 37.68], end: 38.20 },
  { tag: 'TIKA', ws: ['Level', 'tujuh,', 'Mbok?'], ts: [38.46, 38.66, 38.86], end: 39.32 },
  { tag: 'MBOK', ws: ['Tanya', 'kambingnya.'], ts: [39.46, 39.66], end: 40.12 },
  { tag: 'BIBO', ws: ['Besok', 'buka', 'lagi?'], ts: [40.30, 40.50, 40.70], end: 41.20 },
  { tag: 'MBOK', ws: ['Buka.', 'Namanya', 'juga', 'bisnis.'], ts: [41.86, 42.06, 42.24, 42.42], end: 42.98 },
];

// Stempel komik (drawn di overlay 2D)
export const STAMPS = [
  { t: 12.10, text: 'SRRRP!', x: 690, y: 900, rot: -0.14, size: 112, cols: ['#fff6c8', '#ffb020'], burst: '#ffe08a', life: 0.85 },
  { t: 15.05, text: 'PEDAS!', x: 530, y: 610, rot: -0.07, size: 214, cols: ['#ffe45c', '#ff3d14'], burst: '#ff8a2a', life: 1.18 },
  { t: 17.55, text: 'BLASSS!', x: 540, y: 520, rot: 0.05, size: 205, cols: ['#f2fcff', '#6fd2ff'], burst: '#bfefff', life: 1.05 },
  { t: 25.84, text: 'BEDA LEVEL!', x: 540, y: 430, rot: -0.045, size: 126, cols: ['#ffe2a6', '#ff3d1a'], burst: '#ff7a3a', life: 1.5 },
  { t: 29.78, text: 'HATSYI!', x: 505, y: 500, rot: -0.08, size: 198, cols: ['#fffbe6', '#ffd24a'], burst: '#fff0b0', life: 1.35, big: true },
  { t: 29.88, text: 'MAGMA!', x: 560, y: 735, rot: -0.05, size: 242, cols: ['#fff0b0', '#ff3a0c'], burst: '#ff8a2a', life: 1.45, big: true },
  { t: 35.55, text: 'SERUUP!', x: 520, y: 560, rot: 0.04, size: 178, cols: ['#e2fff7', '#2fd4be'], burst: '#8affe6', life: 1.12 },
  { t: 41.58, text: 'BURP!', x: 352, y: 1085, rot: -0.10, size: 100, cols: ['#ecffb8', '#8fd63a'], burst: '#b6ff6a', life: 0.88 },
];

// Kilatan layar penuh (UI) + guncangan kamera (film.js)
export const FLASHES = [
  { t: 12.10, amp: 0.34, dur: 0.32, col: [1.0, 0.84, 0.58] },
  { t: 15.30, amp: 0.16, dur: 0.26, col: [1.0, 0.55, 0.30] },
  { t: 17.55, amp: 0.44, dur: 0.46, col: [0.82, 0.93, 1.0] },
  { t: 25.84, amp: 0.22, dur: 0.50, col: [1.0, 0.45, 0.28] },
  { t: 29.78, amp: 0.95, dur: 0.72, col: [1.0, 0.88, 0.66] },
  { t: 30.22, amp: 0.26, dur: 0.50, col: [1.0, 0.58, 0.28] },
  { t: 35.55, amp: 0.22, dur: 0.50, col: [0.62, 1.0, 0.92] },
  { t: 41.58, amp: 0.13, dur: 0.30, col: [0.82, 1.0, 0.62] },
];

export function activeShot(t) {
  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return s;
  return SHOTS[SHOTS.length - 1];
}
