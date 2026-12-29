// src/finale/film.js — sutradara "JAMU LEVEL 5": kamera, aktor (rig asli), partikel dunia, dunia pedas.
import { clamp, lerp, smooth, sstep, hash, fract, mix3, V } from './math.js';
import { SHOTS, DIALOGUE, FLASHES, DURATION, STAMPS, SPEAKERS, META } from './script.js';

export { DURATION, SHOTS };
export const FPS = 30;

const seg = (t, a, b) => clamp((t - a) / (b - a));
const e = (t, a, b) => smooth(seg(t, a, b));
const pulse = (t, t0, d) => { const u = (t - t0) / d; return (u < 0 || u > 1) ? 0 : Math.sin(Math.PI * u); };
const inR = (t, a, b) => t >= a && t < b;

function talkAt(tag, t) {
  for (const d of DIALOGUE) {
    if (d.tag !== tag) continue;
    if (t >= d.ts[0] - 0.02 && t <= d.end - 0.10) return true;
  }
  return false;
}

// ============================== KAMERA ==============================
const CAMS = [
  { t0: 0.0, t1: 4.2, e0: [0.0, 3.30, 13.2], e1: [0.25, 2.45, 9.5], g0: [0.0, 2.05, -2.6], g1: [0.05, 1.62, -1.35], f0: 44, f1: 46 },
  { t0: 4.2, t1: 8.0, e0: [-1.25, 2.02, 6.20], e1: [-0.98, 1.90, 5.75], g0: [-0.43, 1.28, 0.0], g1: [-0.42, 1.25, 0.0], f0: 44, f1: 42 },
  { t0: 8.0, t1: 11.2, e0: [1.42, 1.72, 6.15], e1: [1.30, 1.60, 5.65], g0: [1.22, 1.16, 0.80], g1: [1.18, 1.14, 0.78], f0: 44, f1: 42 },
  { t0: 11.2, t1: 14.0, e0: [0.98, 1.42, 5.00], e1: [0.90, 1.36, 4.62], g0: [0.80, 1.25, 1.05], g1: [0.80, 1.20, 1.05], f0: 37, f1: 35 },
  { t0: 14.0, t1: 17.2, e0: [0.95, 1.42, 4.05], e1: [0.88, 1.40, 3.35], g0: [0.80, 1.22, 1.05], g1: [0.80, 1.24, 1.05], f0: 36, f1: 33 },
  { t0: 17.2, t1: 20.8, e0: [0.10, 0.86, 8.0], e1: [0.05, 1.0, 8.55], g0: [0.25, 1.95, -0.35], g1: [0.22, 1.85, -0.4], f0: 53, f1: 55 },
  { t0: 20.8, t1: 24.4, e0: [0.25, 0.9, 6.9], e1: [0.35, 1.1, 6.2], g0: [0.45, 1.7, 0.0], g1: [0.42, 2.35, 0.05], f0: 49, f1: 47 },
  { t0: 24.4, t1: 28.0, e0: [0.42, 0.30, 3.95], e1: [0.30, 0.26, 3.35], g0: [0.35, 1.48, -0.1], g1: [0.32, 1.62, -0.2], f0: 60, f1: 58 },
  { t0: 28.0, t1: 31.6, e0: [-0.15, 1.42, 8.7], e1: [-0.30, 1.36, 9.25], g0: [0.30, 2.25, -0.2], g1: [0.28, 2.35, -0.15], f0: 52, f1: 54 },
  { t0: 31.6, t1: 34.2, e0: [0.35, 1.52, 6.05], e1: [0.28, 1.44, 5.75], g0: [-0.32, 1.42, 1.2], g1: [-0.36, 1.40, 1.2], f0: 50, f1: 48 },
  { t0: 34.2, t1: 38.0, e0: [0.42, 1.50, 5.95], e1: [0.35, 1.48, 5.65], g0: [-0.18, 1.42, 1.05], g1: [-0.22, 1.40, 1.05], f0: 49, f1: 48 },
  { t0: 38.0, t1: 46.4, e0: [0.10, 2.25, 9.1], e1: [0.0, 2.72, 11.5], g0: [-0.05, 1.55, -0.5], g1: [0.0, 1.5, -0.8], f0: 46, f1: 45 },
];

const SHAKE_IMP = [
  { t: 12.10, amp: 0.020, dec: 0.35, freq: 37 },
  { t: 15.10, amp: 0.022, dec: 0.45, freq: 31 },
  { t: 17.55, amp: 0.085, dec: 0.95, freq: 33 },
  { t: 25.84, amp: 0.035, dec: 0.80, freq: 26 },
  { t: 29.78, amp: 0.170, dec: 1.15, freq: 29 },
  { t: 30.22, amp: 0.035, dec: 0.60, freq: 24 },
  { t: 35.55, amp: 0.030, dec: 0.90, freq: 28 },
  { t: 41.58, amp: 0.035, dec: 0.40, freq: 26 },
];

function shakeAt(t) {
  let amp = 0, freq = 29;
  for (const s of SHAKE_IMP) if (t >= s.t) { const k = Math.exp(-(t - s.t) / s.dec); if (s.amp * k > amp) { amp = s.amp * k; freq = s.freq; } }
  // getaran berkelanjutan
  let cont = 0;
  cont += sstep(14.15, 14.6, t) * (1 - sstep(17.0, 17.4, t)) * (0.006 + 0.020 * e(t, 14.3, 16.6));
  cont += sstep(17.2, 17.45, t) * (1 - sstep(18.0, 18.9, t)) * 0.030;
  cont += sstep(28.3, 28.6, t) * (1 - sstep(29.62, 29.78, t)) * (0.004 + 0.012 * e(t, 28.5, 29.6));
  cont += sstep(30.15, 30.3, t) * (1 - sstep(31.0, 31.6, t)) * 0.014;
  cont += sstep(35.5, 35.7, t) * (1 - sstep(36.8, 37.1, t)) * 0.011;
  cont += sstep(21.8, 22.4, t) * (1 - sstep(24.2, 24.6, t)) * 0.003;
  amp += cont;
  return { amp, freq };
}

function camAt(t, timeMul = 1) {
  let c = CAMS[CAMS.length - 1];
  for (const k of CAMS) if (t >= k.t0 && t < k.t1) { c = k; break; }
  const u = smooth(seg(t, c.t0, c.t1));
  const eye = [lerp(c.e0[0], c.e1[0], u), lerp(c.e0[1], c.e1[1], u), lerp(c.e0[2], c.e1[2], u)];
  const target = [lerp(c.g0[0], c.g1[0], u), lerp(c.g0[1], c.g1[1], u), lerp(c.g0[2], c.g1[2], u)];
  const fov = lerp(c.f0, c.f1, u);
  const { amp, freq } = shakeAt(t);
  if (amp > 1e-5) {
    const sx = Math.sin(t * freq * 1.7 + 0.3), sy = Math.cos(t * freq * 1.27 + 0.9);
    const sz = Math.sin(t * freq * 0.83 + 1.7);
    eye[0] += sx * amp; eye[1] += sy * amp * 0.65; eye[2] += sz * amp * 0.35;
    target[0] -= sx * amp * 0.32; target[1] -= sy * amp * 0.22;
  }
  return { eye, target, fov };
}

// ============================== POSISI KUNCI ==============================
const MBOK = [-1.32, 0, 0.18];
const MOCHI = [1.84, 0, 0.62];

function jarotAt(t) {
  // Jarot (kambing) masuk dari kiri pada S10, lalu berdiri di depan warung.
  const s = 3.8;
  if (t < 31.45) return { pos: [-4.2, 0, 2.3], scale: s, vis: false, walking: 0 };
  const u = e(t, 31.55, 33.25);
  const x = lerp(-3.95, -0.52, u), z = lerp(2.3, 2.0, u);
  const walking = (1 - sstep(0.9, 1.0, u));
  let dx = 0, dy = 0;
  dy = -14 * Math.abs(Math.sin((t - 31.55) * 7.4)) * walking;
  if (t > 38.0) dx = 0;
  return { pos: [x + dx, dy * s / 38, z], scale: s, vis: t > 31.9, walking, baseX: x };
}
function jarotMouth(j) {
  // mulut Jarot di koordinat dunia (rig menghadap kiri → dibalik; kepala di sisi +x)
  return [j.pos[0] + 0.173 * j.scale, j.pos[1] + 0.269 * j.scale, j.pos[2] + 0.05];
}

function biboAt(t) {
  // mengembalikan {x,y,z,scale}
  let x = 0.80, y = 0, z = 1.05, scale = 2.0;
  if (t < 17.2) {
    // tetap di tempat; saat sip sedikit condong ke depan
  } else if (t < 20.8) {
    // S06: terlempar sedikit ke belakang & naik karena ledakan uap
    const push = e(t, 17.5, 18.2);
    y = 0.10 * push + 0.03 * Math.sin(t * 2.2);
    z = lerp(1.05, 0.95, push);
    x = lerp(0.80, 0.72, push);
  } else if (t < 24.4) {
    // S07: melayang naik ke atas gerobak
    const u = e(t, 20.9, 22.35);
    x = lerp(0.72, 0.50, u); z = lerp(0.95, 0.25, u);
    y = lerp(0.10, 2.05, u) + 0.09 * Math.sin((t - 22.35) * 2.3) * sstep(22.0, 22.6, t);
    scale = 2.0;
  } else if (t < 28.0) {
    // S08: mengambang rendah di atas genangan
    x = 0.42; z = 0.30; y = 1.13 + 0.07 * Math.sin((t - 24.4) * 2.1); scale = 2.02;
  } else if (t < 31.6) {
    // S09: puncak, bersin magma
    const tS = 29.78;
    const pre = e(t, 28.2, 29.4);
    let bx = 0.42, by = 2.25 + 0.07 * Math.sin((t - 28.0) * 2.4) + 0.10 * pre;
    if (t > tS) { const k = e(t, tS, tS + 0.5); bx = lerp(0.42, 0.02, k); by -= 0.22 * k; const d = t - tS; by += 0.06 * Math.sin(d * 3.1) * Math.exp(-d * 0.9); }
    x = bx; y = by; z = 0.35; scale = 2.05;
  } else if (t < 38.0) {
    // S10: melayang lebih rendah sambil menatap Jarot; S11: tersedot turun lalu mendarat
    const land = e(t, 35.75, 37.15);
    x = lerp(0.30, 0.82, land); z = lerp(0.35, 1.05, land);
    y = lerp(2.0, 0.0, land) + 0.08 * Math.sin((t - 31.6) * 2.0) * (1 - land) + 0.02 * Math.sin(t * 2.1) * land;
    scale = 1.96;
  } else {
    x = 0.82; z = 1.05; scale = 2.0; y = 0.02 * Math.sin(t * 2.1) * 0.0;
  }
  return { x, y, z, scale };
}

// ============================== AKTOR ==============================
function mkActor(id, pos, scale, o = {}) {
  const a = {
    id, pos, scale, expr: 'neutral', seed: 0.37, flip2d: 1, pose: {}, talk: false,
    rim: {}, overlay: null, sweat: 0, steamEars: 0, main: true, reflect: true,
    ...o,
  };
  return a;
}

const RED_OV = (a, b) => [{ y0: 0, y1: 1024, c0: `rgba(255,52,12,${a})`, c1: `rgba(255,120,30,${b})` }];

function buildActors(t) {
  const list = [];
  const realmB = 1 - 0.7 * e(t, 35.55, 37.1); // intensitas "pedas" yang tersisa
  const headShake = (f, a) => a * Math.sin(t * f);

  // ------------------------- MBOK SARI -------------------------
  {
    let expr = 'senyum';
    if (inR(t, 4.4, 6.0)) expr = 'happy';
    if (inR(t, 6.0, 7.8)) expr = 'senyum';
    if (inR(t, 12.7, 13.6)) expr = 'smug';
    if (inR(t, 13.6, 17.2)) expr = t < 15.6 ? 'curiga' : 'smug';
    if (inR(t, 17.2, 18.6)) expr = 'surprised';
    if (inR(t, 18.6, 21.0)) expr = 'happy';
    if (inR(t, 21.0, 22.6)) expr = 'smug';
    if (inR(t, 22.6, 24.4)) expr = 'happy';
    if (inR(t, 24.4, 26.0)) expr = 'curiga';
    if (inR(t, 26.0, 28.0)) expr = 'takut';
    if (inR(t, 28.0, 29.78)) expr = 'takut';
    if (inR(t, 29.78, 30.6)) expr = 'shock';
    if (inR(t, 30.6, 31.7)) expr = 'surprised';
    if (inR(t, 31.7, 33.0)) expr = 'smug';
    if (inR(t, 33.0, 34.2)) expr = 'senyum';
    if (inR(t, 34.2, 35.6)) expr = 'curiga';
    if (inR(t, 35.6, 36.4)) expr = 'shock';
    if (inR(t, 36.4, 38.0)) expr = 'smug';
    if (inR(t, 38.0, 39.5)) expr = 'senyum';
    if (inR(t, 39.5, 41.7)) expr = 'happy';
    if (inR(t, 41.7, 42.5)) expr = 'smug';
    if (t >= 42.5) expr = 'happy';
    const stir = 1 - 0.35 * e(t, 17.2, 17.8) * (1 - e(t, 19.4, 20.4));
    const pose = {
      dy: 4 * Math.sin(t * 1.9),
      torso: 0.03 * Math.sin(t * 1.5),
      head: 0.025 * Math.sin(t * 1.2 + 0.5) + (t > 12.7 && t < 13.5 ? 0.06 : 0),
      armR: -0.62 * stir + 0.26 * Math.sin(t * 2.55) * stir,
      foreR: 0.42 * stir + 0.24 * Math.sin(t * 2.55 + 0.9) * stir,
      armL: 0.16 + 0.05 * Math.sin(t * 2.0) + (inR(t, 21.0, 22.6) ? 0.35 : 0),
      foreL: 0.25,
    };
    if (inR(t, 24.2, 28.0)) { pose.armL = 0.5; pose.foreL = 1.2; } // tangan di pinggang
    if (inR(t, 31.6, 36.0)) { pose.armL = 0.55; pose.foreL = 1.15; pose.armR = -0.2; pose.foreR = 0.9; }
    list.push(mkActor('mbok_sari', MBOK, 2.2, {
      flip2d: -1, seed: 0.21, expr, pose, talk: talkAt('MBOK', t),
      rim: { strength: 1.2 }, sweat: inR(t, 25.8, 28.0) ? 0.5 : 0,
      main: (t < 4.2) || inR(t, 4.2, 8.0) || inR(t, 17.2, 20.8) || inR(t, 22.2, 24.4) || inR(t, 31.6, 38.0) || t >= 38.0,
      reflect: true,
    }));
  }

  // ------------------------- BIBO -------------------------
  {
    const b = biboAt(t);
    const pos = [b.x, b.y, b.z];
    let expr = 'happy', pose = {}, overlay = null, sweat = 0, steamEars = 0, lightMul = 1.12, rim = { strength: 1.35 };
    let flip2d = 1;
    const heatAmt = e(t, 14.1, 15.3) * (1 - e(t, 35.9, 37.2));
    const floatK = clamp((b.y - 0.3) / 1.5);
    // idle & bicara
    pose.dy = 6 * Math.sin(t * 2.05);
    pose.head = 0.025 * Math.sin(t * 1.7 + 0.4);

    if (t < 11.2) {
      if (t < 4.2) { expr = 'happy'; pose.armL = 0.12 + 0.10 * Math.sin(t * 2.2); pose.armR = -0.12 - 0.10 * Math.sin(t * 2.2 + 0.6); }
      else if (t < 8.0) { expr = t < 6.2 ? 'happy' : 'surprised'; pose.head = 0.10 * e(t, 4.4, 5.2); }
      else { expr = t < 9.1 ? 'neutral' : (t < 9.9 ? 'smug' : 'happy'); pose.head = -0.06 * e(t, 8.1, 8.8) + 0.05 * e(t, 9.2, 10.0); pose.armR = 0.35 * e(t, 9.1, 9.5) * (1 - e(t, 10.2, 10.6)); }
    } else if (t < 14.0) {
      // S04: satu teguk
      const raise = e(t, 11.35, 11.85) * (1 - e(t, 12.42, 12.85));
      const sip = pulse(t, 11.88, 0.62);
      expr = t < 12.02 ? 'happy' : (t < 12.42 ? 'happy' : 'surprised');
      if (t > 12.95 && t < 13.6) expr = 'awkward';
      pose.armR = -2.15 * raise + 0.12;
      pose.armL = 0.22 * raise + 0.06 + 0.10 * e(t, 12.8, 13.1);
      pose.head = -0.16 * sip + 0.04 * raise + 0.05 * e(t, 12.7, 13.2);
      pose.dy += -4 * sip;
      if (t > 12.12) overlay = RED_OV(0.04 + 0.10 * e(t, 12.1, 12.8), 0.02 + 0.06 * e(t, 12.1, 12.8));
    } else if (t < 17.2) {
      // S05: reaksi pedas
      const k = heatAmt;
      if (t < 14.65) expr = 'surprised';
      else if (t < 15.4) expr = 'shock';
      else if (t < 16.15) expr = 'angry';
      else if (t < 16.65) expr = 'crying';
      else expr = 'shock';
      pose.rot = 0.035 * Math.sin(t * 29) * k;
      pose.dx = 6 * Math.sin(t * 37) * k;
      pose.dy += 4 * Math.sin(t * 23) * k;
      pose.head = 0.07 * Math.sin(t * 31) * k - 0.06 * k;
      pose.armL = 0.78 * k + 0.14 * Math.sin(t * 24) * k;
      pose.armR = -0.78 * k - 0.14 * Math.sin(t * 24 + 1) * k;
      pose.legL = 0.0; pose.legR = 0.0;
      overlay = RED_OV(0.06 + 0.30 * k, 0.03 + 0.20 * k);
      sweat = 0.35 + 0.65 * k; steamEars = e(t, 15.9, 16.6);
      lightMul = 1.12 + 0.10 * k;
    } else if (t < 20.8) {
      // S06: ledakan uap
      if (t < 18.5) expr = 'shock'; else if (t < 19.5) expr = 'surprised'; else expr = 'awkward';
      const k = 1 - e(t, 18.2, 20.4) * 0.55;
      pose.rot = 0.05 * Math.sin(t * 21) * k + 0.04 * Math.sin(t * 2.0);
      pose.head = 0.05 * Math.sin(t * 17) * k;
      pose.armL = 0.95 * e(t, 17.25, 17.6); pose.armR = -0.95 * e(t, 17.25, 17.6);
      pose.dy += 6 * Math.sin(t * 2.0);
      overlay = RED_OV(0.20 + 0.10 * k, 0.12 + 0.08 * k);
      sweat = 0.8; steamEars = 1.0; lightMul = 1.16;
    } else if (t < 24.4) {
      // S07: melayang
      if (t < 21.4) expr = 'surprised'; else if (t < 22.5) expr = 'shock'; else if (t < 23.3) expr = 'angry'; else expr = 'shock';
      pose.rot = 0.045 * Math.sin(t * 1.9);
      pose.armL = 0.75 + 0.25 * e(t, 21.0, 22.0) + 0.06 * Math.sin(t * 2.4);
      pose.armR = -0.75 - 0.25 * e(t, 21.0, 22.0) - 0.06 * Math.sin(t * 2.4 + 0.8);
      pose.legL = 0.16 * Math.sin(t * 3.0); pose.legR = -0.16 * Math.sin(t * 3.0);
      pose.head = 0.05 * Math.sin(t * 2.1);
      overlay = RED_OV(0.24, 0.14); sweat = 0.55; steamEars = e(t, 20.8, 21.6) * 0.8; lightMul = 1.12;
    } else if (t < 28.0) {
      // S08: refleksi bangkit (dia mengambang rendah di atas genangan)
      if (t < 25.2) expr = 'surprised'; else if (t < 26.6) expr = 'angry'; else if (t < 27.4) expr = 'shock'; else expr = 'awkward';
      pose.rot = 0.04 * Math.sin(t * 1.8);
      pose.armL = 0.62 + 0.08 * Math.sin(t * 2.2); pose.armR = -0.62 - 0.08 * Math.sin(t * 2.2 + 0.7);
      pose.legL = 0.14 * Math.sin(t * 2.6); pose.legR = -0.14 * Math.sin(t * 2.6);
      overlay = RED_OV(0.22, 0.12); sweat = 0.6; steamEars = 0.6;
      lightMul = 1.06; rim = { strength: 1.6, color: [1.0, 0.42, 0.16] };
    } else if (t < 31.6) {
      // S09: bersin magma
      const tS = 29.78;
      if (t < tS) {
        const pre = e(t, 28.3, 29.55);
        expr = t < 28.9 ? 'surprised' : 'shock';
        pose.head = -0.05 - 0.30 * pre + 0.03 * Math.sin(t * 22) * pre;
        pose.rot = -0.06 * pre;
        pose.armL = 0.6 + 0.75 * pre; pose.armR = -0.6 - 0.75 * pre;
        pose.legL = 0.14 * Math.sin(t * 3); pose.legR = -0.14 * Math.sin(t * 3);
        pose.dy += 3 * Math.sin(t * 34) * pre;
      } else {
        const d = t - tS;
        const snap = Math.exp(-d * 7.0);
        expr = d < 0.9 ? 'shock' : 'awkward';
        pose.rot = 0.15 * snap + 0.05 * Math.sin(d * 3.0) * Math.exp(-d * 0.6);
        pose.head = 0.26 * snap - 0.04;
        pose.armL = lerp(1.35, 0.55, e(t, tS, tS + 0.8)); pose.armR = lerp(-1.35, -0.55, e(t, tS, tS + 0.8));
        pose.legL = 0.18 * Math.sin(t * 3.4); pose.legR = -0.18 * Math.sin(t * 3.4);
        pose.dx = 8 * Math.sin(d * 30) * Math.exp(-d * 2.2);
      }
      overlay = RED_OV(t > tS ? 0.30 : 0.24 + 0.10 * e(t, 28.4, 29.5), 0.16); sweat = 0.5; steamEars = 0.5; lightMul = 1.12;
      rim = { strength: 1.9, color: [1.0, 0.46, 0.18] };
    } else if (t < 38.0) {
      // S10-11: menatap Jarot, lalu tersedot turun
      if (t < 34.2) {
        expr = t < 32.4 ? 'surprised' : (t < 33.5 ? 'shock' : 'awkward');
        pose.armL = 0.62 + 0.06 * Math.sin(t * 2.2); pose.armR = -0.64 - 0.06 * Math.sin(t * 2.2 + 0.7);
        pose.legL = 0.14 * Math.sin(t * 2.6); pose.legR = -0.14 * Math.sin(t * 2.6);
        pose.rot = 0.035 * Math.sin(t * 1.9) - 0.05 * e(t, 32.0, 32.7);
      } else {
        const inh = e(t, 35.45, 35.75) * (1 - e(t, 36.9, 37.3));
        const falling = e(t, 35.7, 36.0) * (1 - e(t, 37.0, 37.3));
        expr = t < 35.5 ? 'shock' : (t < 37.25 ? 'shock' : 'surprised');
        pose.rot = 0.12 * Math.sin(t * 9) * falling + 0.03 * Math.sin(t * 1.8);
        pose.armL = 0.7 + 0.5 * falling + 0.2 * Math.sin(t * 8) * falling;
        pose.armR = -0.7 - 0.5 * falling - 0.2 * Math.sin(t * 8 + 0.4) * falling;
        pose.legL = 0.25 * Math.sin(t * 7) * falling; pose.legR = -0.25 * Math.sin(t * 7) * falling;
        pose.head = 0.08 * Math.sin(t * 6) * falling;
        pose.dx = 5 * Math.sin(t * 15) * inh;
      }
      overlay = RED_OV(0.20 * (1 - 0.8 * e(t, 35.55, 37.0)) + 0.02, 0.10 * (1 - 0.8 * e(t, 35.55, 37.0)) + 0.01);
      sweat = 0.5 * (1 - e(t, 36.9, 37.4)); steamEars = 0.35 * (1 - e(t, 36.2, 37.0)); lightMul = 1.10;
      rim = { strength: 1.5 };
    } else {
      // S12: penutup
      expr = t < 38.7 ? 'surprised' : (t < 39.9 ? 'awkward' : (t < 41.25 ? 'neutral' : 'happy'));
      pose.armL = 0.08 + 0.06 * Math.sin(t * 2.0); pose.armR = -0.08 - 0.06 * Math.sin(t * 2.0 + 0.5);
      pose.head = 0.03 * Math.sin(t * 1.5) + (inR(t, 39.0, 40.1) ? 0.06 : 0);
      overlay = RED_OV(0.025, 0.012);
      lightMul = 1.12;
    }
    if (talkAt('BIBO', t)) pose.talkBob = 1;
    list.push(mkActor('bibo', pos, b.scale, {
      expr, pose, talk: talkAt('BIBO', t), overlay, sweat, steamEars, lightMul, rim, flip2d,
      seed: 0.37, main: true, reflect: true, propGlass: inR(t, 11.2, 14.0),
    }));
  }

  // ------------------------- MOCHI -------------------------
  {
    let expr = 'neutral', pose = { dy: 4 * Math.sin(t * 2.0 + 0.7), head: 0.03 * Math.sin(t * 1.3) };
    if (inR(t, 8.0, 8.15)) expr = 'neutral';
    if (inR(t, 8.15, 9.15)) expr = 'curiga';
    if (inR(t, 9.15, 10.35)) expr = 'berpikir';
    if (inR(t, 10.35, 11.2)) expr = 'awkward';
    if (inR(t, 11.2, 12.1)) expr = 'curiga';
    if (inR(t, 12.1, 13.2)) expr = 'surprised';
    if (inR(t, 13.2, 14.6)) expr = 'curiga';
    if (inR(t, 14.6, 15.5)) expr = 'takut';
    if (inR(t, 15.5, 17.2)) expr = 'curiga';
    if (inR(t, 17.2, 17.6)) expr = 'curiga';
    if (inR(t, 17.6, 18.8)) expr = 'shock';
    if (inR(t, 18.8, 20.8)) expr = 'takut';
    if (inR(t, 20.8, 21.9)) expr = 'curiga';
    if (inR(t, 21.9, 22.7)) expr = 'surprised';
    if (inR(t, 22.7, 24.4)) expr = 'curiga';
    if (inR(t, 24.4, 25.84)) expr = 'curiga';
    if (inR(t, 25.84, 26.9)) expr = 'takut';
    if (inR(t, 26.9, 28.3)) expr = 'curiga';
    if (inR(t, 28.3, 29.78)) expr = 'curiga';
    if (inR(t, 29.78, 30.8)) expr = 'shock';
    if (inR(t, 30.8, 31.6)) expr = 'takut';
    if (inR(t, 31.6, 32.5)) expr = 'curiga';
    if (inR(t, 32.5, 33.4)) expr = 'surprised';
    if (inR(t, 33.4, 35.6)) expr = 'curiga';
    if (inR(t, 35.6, 36.2)) expr = 'shock';
    if (inR(t, 36.2, 38.3)) expr = 'curiga';
    if (t >= 38.3) expr = t < 41.6 ? 'neutral' : 'curiga';
    pose.head += (inR(t, 8.2, 9.1) ? 0.06 : 0) + (inR(t, 27.0, 28.2) ? 0.07 : 0) + (inR(t, 39.0, 40.4) ? -0.05 : 0);
    pose.armL = 0.10 + 0.06 * Math.sin(t * 1.9);
    pose.armR = -0.10 - 0.06 * Math.sin(t * 1.9 + 0.6);
    if (inR(t, 17.55, 19.0) || inR(t, 29.78, 31.0)) { pose.armL = 0.55; pose.armR = -0.55; }
    if (inR(t, 24.6, 28.26)) { pose.armL = 0.32; pose.armR = -0.32; pose.dy += 3 * Math.sin(t * 3.1); }
    list.push(mkActor('mochi', [MOCHI[0] + 0.05 * e(t, 25.8, 26.4) * (1 - e(t, 27.4, 28.2)), 0, MOCHI[2]], 1.86, {
      expr, pose, talk: talkAt('MOCHI', t), seed: 0.62, flip2d: -1,
      rim: { strength: 0.9 }, sweat: inR(t, 25.84, 27.2) ? 0.4 : 0,
      main: (t < 4.2) || inR(t, 4.2, 8.0) || inR(t, 8.0, 11.2) || inR(t, 17.2, 20.8) || inR(t, 34.2, 38.0) || t >= 38.0,
    }));
  }

  // ------------------------- JAROT (kambing) -------------------------
  {
    if (t < 4.2) {
      // cameo S01: Jarot kecil mengintip di celah antara Mbok Sari dan Bibo (foreshadow punchline)
      list.push(mkActor('jarot', [-0.30, 0, 0.46], 2.6, {
        expr: 'mengunyah', pose: { dy: 3 * Math.sin(t * 2.2), head: 0.03 * Math.sin(t * 1.3) }, seed: 0.5, flip2d: 1,
        rim: { strength: 0.8 }, lightMul: 1.05, main: true, reflect: true, isJarot: true,
      }));
    }
    const j = jarotAt(t);
    if (j.vis) {
      let expr = 'netral', pose = {}, overlay = null;
      const s = j.scale;
      if (t < 32.9) expr = 'malas';
      else if (t < 35.5) expr = 'senang';
      else if (t < 36.15) expr = 'kaget';
      else if (t < 38.0) expr = 'mengunyah';
      else if (t < 41.5) expr = 'senang';
      else if (t < 41.95) expr = 'kaget';
      else expr = 'senang';
      pose.dy = 4 * Math.sin(t * 2.3) + (t < 33.3 ? 0 : 0);
      if (t > 38.0) { pose.dy += 3 * Math.sin(t * 2.3); pose.rot = 0.025 * Math.sin(t * 1.7); }
      if (inR(t, 35.55, 36.2)) { pose.rot = 0.08 * e(t, 35.5, 35.9); pose.dy += 3 * Math.sin(t * 30); }
      else if (inR(t, 36.2, 38.0)) { pose.head = 0.05 * Math.sin(t * 11.0) * (0.55 + 0.45 * Math.sin(t * 5.5)); pose.rot = 0.04 * e(t, 36.2, 37.0) * (1 - e(t, 37.4, 38.0)); }
      if (inR(t, 41.58, 42.0)) { pose.dy += 10 * pulse(t, 41.58, 0.3); pose.head = -0.12 * pulse(t, 41.58, 0.34); }
      if (t >= 42.2) pose.dy += 2 * Math.sin(t * 4.0);
      const inh = e(t, 35.55, 36.0) * (1 - e(t, 37.0, 37.8));
      overlay = RED_OV(0.03 + 0.16 * inh, 0.01 + 0.10 * inh);
      list.push(mkActor('jarot', [j.pos[0], j.pos[1], j.pos[2]], s, {
        expr, pose, seed: 0.5, flip2d: -1, overlay, lightMul: 1.14 + 0.08 * inh,
        rim: { strength: 1.1 + 0.8 * inh, color: [1.0, 0.55, 0.26] },
        sweat: 0, main: true, reflect: true, isJarot: true,
      }));
    }
  }

  // ------------------------- KERUMUNAN (7 cast lain) -------------------------
  {
    const wide = (t < 4.2) || inR(t, 17.2, 20.8) || inR(t, 28.0, 31.6) || t >= 38.0;
    const blast = inR(t, 17.5, 18.9) ? 1 : 0;
    const sneeze = t >= 29.78 ? Math.exp(-(t - 29.78) * 1.1) : 0;
    const inh = e(t, 35.55, 36.2) * (1 - e(t, 37.0, 37.8));
    const crowd = [
      { id: 'pakroti', pos: [-2.30, 0, 0.35], s: 1.9, flip: -1, seed: 0.11, ex: () => (blast || sneeze > 0.4) ? 'shock' : (t >= 38 ? 'senyum' : 'neutral') },
      { id: 'bayu', pos: [-2.55, 0, -1.0], s: 1.85, flip: -1, seed: 0.23, ex: () => (blast || sneeze > 0.5) ? 'surprised' : (inh > 0.3 ? 'curiga' : (t >= 38 ? 'senyum' : 'neutral')) },
      { id: 'tari', pos: [-2.65, 0, -2.3], s: 1.8, flip: -1, seed: 0.31, ex: () => (sneeze > 0.5) ? 'curiga' : (t >= 38 ? 'senyum' : 'smug') },
      { id: 'tika', pos: [2.12, 0, 0.92], s: 1.84, flip: 1, seed: 0.41, ex: () => (t >= 38.35 && t < 39.4) ? 'happy' : (sneeze > 0.3 ? 'teriak' : (blast ? 'teriak' : (inR(t, 24.4, 28.0) || inh > 0.3 ? 'curiga' : 'happy'))) },
      { id: 'kiki', pos: [2.42, 0, -0.25], s: 1.84, flip: 1, seed: 0.53, phone: inR(t, 17.2, 20.8) || inR(t, 28.2, 31.6) || inR(t, 38.3, 40.6), ex: () => (inR(t, 30.35, 31.55)) ? 'happy' : (sneeze > 0.3 || blast ? 'shock' : (t >= 38 ? 'senyum' : 'happy')) },
      { id: 'dul', pos: [2.30, 0, -1.42], s: 1.9, flip: 1, seed: 0.71, ex: () => (t >= 38 ? 'senyum' : (blast ? 'shock' : (sneeze > 0.5 ? 'surprised' : 'neutral'))) },
      { id: 'galih', pos: [2.62, 0, -2.6], s: 1.82, flip: 1, seed: 0.83, ex: () => (sneeze > 0.4 || blast ? 'shock' : (t >= 38 ? 'senyum' : 'neutral')) },
    ];
    for (const c of crowd) {
      const pose = {
        dy: 4 * Math.sin(t * 2.0 + c.seed * 9),
        head: 0.03 * Math.sin(t * 1.4 + c.seed * 5),
        armL: 0.08 + 0.05 * Math.sin(t * 1.8 + c.seed * 7),
        armR: -0.08 - 0.05 * Math.sin(t * 1.8 + c.seed * 7 + 0.5),
      };
      if (blast || sneeze > 0.25) { const k = blast ? 1 : sneeze; pose.armL = 0.8 * k; pose.armR = -0.8 * k; pose.rot = 0.03 * Math.sin(t * 20) * k; pose.head = -0.05 * k; }
      if (inh > 0.2) { pose.rot = -0.04 * inh; pose.head = 0.08 * inh; }
      if (c.id === 'kiki' && c.phone) { pose.armR = -2.15 + 0.05 * Math.sin(t * 3); pose.armL = 0.15; pose.head = 0.04 * Math.sin(t * 4.2); pose.dy += 8 * Math.abs(Math.sin(t * 3.1)); }
      if (c.id === 'dul' && talkAt('DUL', t)) { pose.armL = 0.75 + 0.15 * Math.sin(t * 9); pose.armR = -0.65; pose.armL += 0; }
      if (c.id === 'tika' && (talkAt('TIKA', t))) { pose.armL = 0.6 + 0.2 * Math.sin(t * 10); pose.head = 0.06 * Math.sin(t * 8); }
      let expr = c.ex();
      const talk = talkAt(c.id === 'pakroti' ? 'PAKROTI' : c.id === 'bayu' ? 'BAYU' : c.id === 'tari' ? 'TARI' : c.id === 'tika' ? 'TIKA' : c.id === 'kiki' ? 'KIKI' : c.id === 'dul' ? 'DUL' : 'GALIH', t);
      list.push(mkActor(c.id, c.pos, c.s, {
        expr, pose, seed: c.seed, flip2d: c.flip, talk, propPhone: c.phone && c.id === 'kiki', lightMul: 1.05,
        rim: { strength: 0.8 }, main: wide, reflect: wide,
      }));
    }
  }

  // ------------------------- RAKSASA REFLEKSI (hanya pass planar reflection, S08) -------------------------
  {
    const a = e(t, 25.02, 25.86);
    if (a > 0.002 && t < 28.4) {
      const grow = e(t, 25.02, 26.1);
      const pos = [0.34, 0.80 + 0.06 * Math.sin(t * 2.6), 0.62];
      const ghost = mkActor('bibo', pos, lerp(2.4, 4.15, grow), {
        expr: a > 0.6 ? 'angry' : 'shock', flip2d: 1, seed: 0.37,
        pose: { armL: 1.02 + 0.10 * Math.sin(t * 2.7), armR: -1.02 - 0.10 * Math.sin(t * 2.7 + 0.6), rot: 0.05 * Math.sin(t * 2.2), head: 0.05 * Math.sin(t * 3.1) },
        tint: [1.42, 0.60, 0.40], lightMul: 1.05, overlay: RED_OV(0.22, 0.10),
        rim: { strength: 2.9, color: [1.8, 0.56, 0.18], sss: [1.7, 0.46, 0.12], ember: [0.9, 0.28, 0.06] },
        demon: true, opacity: clamp(a * 1.25), main: false, reflect: true, isGhost: true,
      });
      list.push(ghost);
    }
  }
  return { list, realmB, headShake };
}

// ============================== PARTIKEL ==============================
function buildParticles(t, focus) {
  const P = [];
  const push = (kind, pos, sx, sy, color, param) => { if (P.length < 405) P.push({ kind, pos, size: [sx, sy], color, param: param || [0, 0, 0, 0] }); };

  // ---------- A. uap periuk (selalu ada) ----------
  {
    const steamBase = [0.62, 0.70, 0.88];
    const warm = mix3(steamBase, [1.0, 0.44, 0.16], clamp(0.25 + 0.75 * focus.realm, 0, 1));
    const calm = inR(t, 35.55, 37.0) ? 1 - e(t, 35.55, 36.4) : 1;
    for (let i = 0; i < 7; i++) {
      const ph = fract(t * (0.26 + 0.05 * hash(i)) + i * 0.143);
      const x = 0.68 + Math.sin(i * 2.1 + t * 0.8 + ph * 2.0) * 0.26 * ph;
      const y = 1.72 + ph * 1.95;
      const z = -0.92 + Math.cos(i * 1.7 + t * 0.6) * 0.18 * ph;
      const a = 0.32 * (1 - ph) * (0.62 + 0.38 * Math.sin(ph * 3.0 + t)) * clamp(ph * 7) * calm;
      push(0, [x, y, z], 0.40 + 0.55 * ph, 0.44 + 0.62 * ph, [warm[0], warm[1], warm[2], Math.max(0, a)], [i * 0.37, 0, 0, 0]);
    }
  }

  // ---------- B. bara beterbangan mengikuti realm ----------
  {
    const amt = clamp(focus.realm * (1 - 0.9 * e(t, 35.55, 36.8)) + 0.10 * (1 - focus.realm));
    const n = Math.round(8 + 26 * amt);
    for (let i = 0; i < n; i++) {
      const ph = fract(t * (0.20 + 0.16 * hash(i * 1.3 + 2.0)) + hash(i * 2.7 + 1.0));
      const x = -2.4 + 4.9 * hash(i * 3.1 + 5.0) + 0.26 * Math.sin(t * 1.3 + i * 1.7);
      const y = 0.25 + ph * 4.8;
      const z = -2.6 + 3.6 * hash(i * 4.3 + 9.0);
      const a = (1 - ph) * clamp(ph * 6) * (0.35 + 0.65 * amt);
      if (a < 0.03) continue;
      push(1, [x, y, z], 0.045 + 0.06 * hash(i * 5.7), 0.045 + 0.06 * hash(i * 5.7), [2.8, 1.05 + 0.3 * hash(i), 0.22, a], [i * 0.13, 0, 0, 0]);
    }
  }

  // ---------- C. S05: uap & bara dari kepala Bibo ----------
  {
    const hh = sstep(14.15, 15.3, t) * (1 - sstep(17.05, 17.3, t));
    if (hh > 0.01) {
      const b = focus.bibo;
      for (let i = 0; i < 5; i++) {
        const ph = fract(t * 1.05 + i * 0.21);
        push(0, [b.x + (i - 2) * 0.19 + 0.05 * Math.sin(i + t * 5), b.y + b.scale * 0.74 + ph * 0.75, b.z + 0.02], 0.26 + ph * 0.30, 0.28 + ph * 0.34, [1.0, 0.72, 0.55, 0.26 * (1 - ph) * hh * clamp(ph * 6)], [i * 0.29 + 0.4, 0, 0, 0]);
      }
      for (let i = 0; i < 11; i++) {
        const ph = fract(t * 0.85 + i * 0.317);
        const ang = i * 2.4 + t * 0.9;
        const r = 0.30 + 0.24 * ph;
        push(1, [b.x + Math.cos(ang) * r * 1.25, 0.25 + ph * 1.75, b.z + 0.15 + Math.sin(ang) * r * 0.4], 0.05 + 0.03 * hash(i), 0.05 + 0.03 * hash(i), [2.9, 1.1, 0.22, (1 - ph) * hh], [i * 0.21, 0, 0, 0]);
      }
    }
  }

  // ---------- D. S06: ledakan uap ----------
  {
    const dt = t - 17.52;
    if (dt > 0 && dt < 2.75) {
      const ox = 0.74, oy = 1.25, oz = 1.0;
      for (let i = 0; i < 30; i++) {
        const ang = i * 2.399 + hash(i) * 0.5, el = -0.25 + 1.1 * hash(i * 3.3 + 1.0);
        const r = 0.30 + (2.6 * (1 - Math.exp(-dt * 1.55)) + 0.25 * dt) * (0.45 + 0.6 * hash(i * 5.1));
        const px = ox + Math.cos(ang) * Math.cos(el) * r * 1.05;
        const py = oy + Math.sin(el) * r * 0.9 + 0.22 * dt;
        const pz = oz + Math.sin(ang) * Math.cos(el) * r * 0.7;
        const a = clamp(dt / 0.1) * 0.52 * Math.pow(clamp(1 - dt / 2.6), 1.25) * (0.5 + 0.5 * hash(i * 7.7));
        if (a < 0.012) continue;
        push(0, [px, py, pz], 0.48 + 0.5 * hash(i * 2.9) + 0.72 * Math.min(dt, 1.7), 0.5 + 0.5 * hash(i * 2.9) + 0.78 * Math.min(dt, 1.7), [0.86, 0.90, 1.0, a], [i * 0.41 + dt * 0.22, 0, 0, 0]);
      }
      for (let i = 0; i < 44; i++) {
        const ang = i * 2.17 + hash(i * 1.1) * 0.7, el = -0.2 + 1.15 * hash(i * 3.7 + 2.0);
        const sp = 2.0 + 3.2 * hash(i * 4.9);
        const d = sp * (1 - Math.exp(-dt * 1.4)) / 1.0;
        const px = ox + Math.cos(ang) * Math.cos(el) * d * 1.0;
        const py = oy + Math.sin(el) * d * 0.85 + 0.42 * dt - 0.30 * dt * dt;
        const pz = oz + Math.sin(ang) * Math.cos(el) * d * 0.65;
        const a = clamp(1 - dt / 1.85) * clamp(dt * 14) * 0.95;
        if (a < 0.02) continue;
        const s = 0.05 + 0.055 * hash(i * 6.1);
        push(1, [px, Math.max(0.12, py), pz], s, s, [3.0, 1.2, 0.3, a], [i * 0.17, 0, 0, 0]);
      }
    }
  }

  // ---------- E. S07: cincin uap & bara di bawah Bibo melayang ----------
  if (t > 20.95 && t < 24.45) {
    const b = focus.bibo;
    const k = sstep(20.95, 21.9, t) * (1 - sstep(24.2, 24.45, t));
    for (let i = 0; i < 9; i++) {
      const ang = i / 9 * Math.PI * 2 + t * 1.5;
      const r = 0.52 + 0.06 * Math.sin(t * 3 + i);
      push(0, [b.x + Math.cos(ang) * r, b.y - 0.62 + 0.06 * Math.sin(t * 2.3 + i), b.z + Math.sin(ang) * r * 0.55], 0.27 + 0.06 * Math.sin(i * 2.0), 0.27 + 0.06 * Math.cos(i * 1.3), [0.82, 0.86, 1.0, 0.22 * k], [i * 0.33 + 1.1, 0, 0, 0]);
    }
    for (let i = 0; i < 12; i++) {
      const ph = fract(t * 0.7 + i * 0.191);
      const ang = i * 1.9 + t * 1.1;
      const r = 0.22 + 0.35 * ph;
      push(1, [b.x + Math.cos(ang) * r, b.y - 0.7 + ph * 1.2, b.z + Math.sin(ang) * r * 0.5], 0.05, 0.05, [2.7, 1.05, 0.25, (1 - ph) * 0.9 * k], [i * 0.19, 0, 0, 0]);
    }
  }

  // ---------- F. S08: cincin api di sekitar Bibo mengambang ----------
  if (t > 24.5 && t < 28.05) {
    const b = focus.bibo;
    const k = sstep(24.5, 25.4, t) * (1 - sstep(27.85, 28.05, t));
    for (let i = 0; i < 8; i++) {
      const ang = i / 8 * Math.PI * 2 + t * 0.9;
      const r = 0.40 + 0.05 * Math.sin(t * 2.7 + i);
      const s = 0.20 + 0.07 * hash(i * 3.3);
      push(2, [b.x + Math.cos(ang) * r, b.y + 0.22 + 0.16 * Math.sin(t * 3.1 + i * 1.7), b.z + 0.10 + Math.sin(ang) * r * 0.5], s, s * 1.35, [2.3, 0.8, 0.22, 0.52 * k], [i * 0.31 + t * 0.2, 0, 0, 0]);
    }
    for (let i = 0; i < 14; i++) {
      const ph = fract(t * 0.75 + i * 0.173);
      const ang = i * 2.3 + t * 1.3;
      const r = 0.30 + 0.45 * ph;
      push(1, [b.x + Math.cos(ang) * r, b.y - 0.9 + ph * 2.2, b.z + 0.12 + Math.sin(ang) * r * 0.4], 0.048, 0.048, [2.8, 1.0, 0.24, (1 - ph) * 0.9 * k], [i * 0.23, 0, 0, 0]);
    }
  }

  // ---------- G. S09: hisapan pra-bersin + ledakan magma ----------
  {
    const tS = 29.78;
    const b = focus.bibo;
    // pra-bersin: bara berputar masuk ke arah Bibo
    const pre = sstep(28.3, 28.9, t) * (1 - sstep(29.68, tS, t));
    if (pre > 0.01) {
      const ox = b.x, oy = b.y + b.scale * 0.48, oz = b.z + 0.05;
      for (let i = 0; i < 20; i++) {
        const ph = fract(t * 1.35 + i * 0.291);
        const r = 1.15 * (1 - ph * 0.78);
        const ang = i * 1.93 + t * 5.2 + ph * 2.0;
        push(1, [ox + Math.cos(ang) * r, oy - 0.15 + Math.sin(ang * 1.3) * r * 0.45 + ph * 0.55, oz + Math.sin(ang) * r * 0.38], 0.055 + 0.03 * hash(i), 0.055 + 0.03 * hash(i), [3.0, 1.25, 0.32, 0.92 * pre * clamp(ph * 5) * clamp((1 - ph) * 6 + 0.25)], [i * 0.11, 0, 0, 0]);
      }
    }
    // ledakan magma
    const dt = t - tS;
    if (dt > 0 && dt < 3.4) {
      const ox = 0.34, oy = 2.25 + 0.98 + 0.10, oz = 0.42; // mulut Bibo saat bersin
      for (let i = 0; i < 16; i++) {
        const az = (i - 7.5) * 0.21 + (hash(i * 2.1) - 0.5) * 0.12;
        const up = 0.50 + 0.55 * hash(i * 3.3 + 1.0);
        const fw = 0.42 + 0.30 * hash(i * 5.7);
        const dl = Math.hypot(Math.sin(az), up, fw);
        const dx = Math.sin(az) / dl, dy = up / dl, dz = fw / dl;
        const sp = 2.7 + 2.6 * hash(i * 7.1);
        const d = sp * dt * Math.exp(-0.33 * dt);
        const px = ox + dx * d, py = oy + dy * d - 0.26 * dt * dt * 0.5, pz = oz + dz * d;
        const a = clamp(dt / 0.06) * Math.pow(clamp(1 - dt / 3.0), 1.25) * 0.95;
        if (a < 0.015) continue;
        const s = (0.28 + 0.26 * hash(i * 4.3 + 2.0)) * (1 + 0.85 * Math.min(dt, 1.6));
        push(2, [px, Math.max(0.35, py), pz], s, s * 1.15, [2.5, 0.74, 0.2, a], [i * 0.43 + dt * 0.32, 0, 0, 0]);
      }
      for (let i = 0; i < 60; i++) {
        const az = (hash(i * 1.7 + 3.0) - 0.5) * 2.6;
        const up = 0.25 + 1.15 * hash(i * 3.3 + 5.0);
        const fw = 0.35 + 0.45 * hash(i * 5.7 + 7.0);
        const dl = Math.hypot(Math.sin(az), up, fw);
        const sp = 3.4 + 4.2 * hash(i * 7.1 + 1.0);
        const d = sp * (1 - Math.exp(-dt * 1.25));
        const px = ox + Math.sin(az) / dl * d, py = oy + up / dl * d - 0.42 * dt * dt, pz = oz + fw / dl * d;
        const a = clamp(1 - dt / 3.1) * clamp(dt * 16) * 0.95;
        if (a < 0.02) continue;
        const s = 0.055 + 0.065 * hash(i * 9.1 + 2.0);
        push(1, [px, Math.max(0.1, py), pz], s, s, [3.3, 1.25, 0.28, a], [i * 0.19, 0, 0, 0]);
      }
      for (let i = 0; i < 12; i++) {
        const ang = i * 2.3 + 0.4, el = (hash(i * 3.1) - 0.2) * 0.8;
        const r = 0.4 + 2.3 * (1 - Math.exp(-dt * 1.5)) * (0.5 + 0.5 * hash(i * 4.7));
        const a = clamp(dt / 0.12) * 0.30 * Math.pow(clamp(1 - dt / 2.9), 1.4);
        if (a < 0.012) continue;
        push(0, [ox + Math.cos(ang) * Math.cos(el) * r, oy + Math.sin(el) * r + 0.3 * dt, oz + Math.sin(ang) * Math.cos(el) * r * 0.7], 0.55 + 0.5 * hash(i * 2.1) + 0.6 * Math.min(dt, 1.6), 0.6 + 0.5 * hash(i * 2.1) + 0.65 * Math.min(dt, 1.6), [1.0, 0.62, 0.42, a], [i * 0.47 + dt * 0.25, 0, 0, 0]);
      }
    }
  }

  // ---------- H. S11: Jarot menyedot semua panas ----------
  {
    const dt = t - 35.55;
    if (dt > 0 && dt < 1.85) {
      const j = focus.jarot, M = j.mouth;
      const amp = clamp((1.85 - dt) / 0.3) * clamp(dt / 0.12);
      const src = (i) => {
        const m = i % 3;
        if (m === 0) return [0.68 + 0.25 * Math.sin(i * 2.1), 1.8 + 0.5 * hash(i * 3.7), -0.9 + 0.1 * Math.cos(i)];
        if (m === 1) { const b = focus.bibo; return [b.x + (hash(i * 2.3) - 0.5) * 0.9, b.y + 0.3 + hash(i * 4.1) * 1.3, b.z + 0.1]; }
        return [(hash(i * 5.3) - 0.5) * 3.2, 0.35 + hash(i * 6.7) * 2.2, -1.4 + hash(i * 7.9) * 3.0];
      };
      for (let i = 0; i < 12; i++) {
        const ph = fract(dt * (0.95 + 0.3 * hash(i * 1.7)) + i * 0.137);
        const s0 = src(i), s1 = src(i + 17);
        const ease = Math.pow(ph, 1.5);
        const cx = (s0[0] + M[0]) * 0.5 + 0.5 * Math.sin(i * 1.3 + ph * 5), cy = (s0[1] + M[1]) * 0.5 + 0.55, cz = (s0[2] + M[2]) * 0.5;
        const u = 1 - ease;
        const px = u * u * s0[0] + 2 * u * ease * cx + ease * ease * (M[0] + 0.10 * Math.sin(i * 2.3));
        const py = u * u * s0[1] + 2 * u * ease * cy + ease * ease * M[1];
        const pz = u * u * s0[2] + 2 * u * ease * cz + ease * ease * M[2];
        const s = (0.30 + 0.22 * hash(i * 4.3)) * (1 - 0.68 * ph);
        push(2, [px, py, pz], s, s * 1.1, [2.6, 0.78, 0.22, 0.88 * amp * clamp(ph * 8) * clamp((1 - ph) * 5 + 0.12)], [i * 0.53 + t * 0.5, 0, 0, 0]);
      }
      for (let i = 0; i < 30; i++) {
        const ph = fract(dt * (0.9 + 0.45 * hash(i * 1.9 + 2)) + i * 0.173);
        const s0 = src(i + 3);
        const ease = Math.pow(ph, 1.7);
        const swirl = (1 - ease) * (0.5 + 0.5 * hash(i * 3.1));
        const ang = i * 1.7 + ph * 7.0;
        const px = lerp(s0[0], M[0], ease) + Math.sin(ang) * swirl * 0.9;
        const py = lerp(s0[1], M[1], ease) + 0.35 * Math.sin(Math.PI * ease) + Math.cos(ang) * swirl * 0.3;
        const pz = lerp(s0[2], M[2], ease) + Math.cos(ang) * swirl * 0.5;
        const s = 0.05 + 0.05 * hash(i * 4.7);
        push(1, [px, py, pz], s, s, [3.0, 1.15, 0.28, 0.92 * amp * Math.sin(Math.PI * Math.min(1, ph * 1.08))], [i * 0.21, 0, 0, 0]);
      }
      for (let i = 0; i < 10; i++) {
        const ph = fract(dt * (0.8 + 0.25 * hash(i * 2.3)) + i * 0.213);
        const s0 = i < 5 ? src(i * 3) : [M[0] + (hash(i) - 0.5) * 1.5, 0.3 + hash(i * 2.2) * 0.4, M[2] + 0.2];
        const ease = Math.pow(ph, 1.6);
        const px = lerp(s0[0], M[0], ease) + 0.2 * Math.sin(i + ph * 5) * (1 - ease);
        const py = lerp(s0[1], M[1], ease) + 0.28 * Math.sin(Math.PI * ease);
        const pz = lerp(s0[2], M[2], ease);
        push(0, [px, py, pz], 0.42 * (1 - 0.55 * ease), 0.44 * (1 - 0.55 * ease), [0.96, 0.84, 0.78, 0.30 * amp * Math.sin(Math.PI * ph)], [i * 0.37 + 2.0, 0, 0, 0]);
      }
    }
  }

  // ---------- I. S12: BURP! ----------
  {
    const dt = t - 41.58;
    if (dt > 0 && dt < 1.0) {
      const M = focus.jarot.mouth;
      for (let i = 0; i < 6; i++) {
        const h1 = hash(i * 3.7), h2 = hash(i * 5.1 + 2);
        const px = M[0] + 0.16 + dt * (0.45 + 0.35 * h1) + 0.06 * Math.sin(dt * 9 + i);
        const py = M[1] + 0.06 + dt * (0.42 + 0.30 * h2);
        const pz = M[2] + 0.06 + dt * 0.22 * h1;
        const a = clamp(dt / 0.05) * clamp(1 - dt / 0.95) * 0.62;
        const s = 0.14 + 0.26 * dt + 0.06 * h1;
        push(2, [px, py, pz], s, s * 1.1, [1.8, 0.72, 0.26, a], [i * 0.41 + dt * 0.4, 0, 0, 0]);
      }
      for (let i = 0; i < 6; i++) {
        const ph = fract(dt * 1.1 + i * 0.19);
        const px = M[0] + 0.14 + dt * (0.32 + 0.2 * hash(i * 2.1)) + 0.08 * Math.sin(i + t * 4);
        const py = M[1] + 0.05 + dt * (0.34 + 0.28 * hash(i * 3.3));
        push(0, [px, py, M[2] + 0.08], 0.24 + 0.26 * ph, 0.26 + 0.28 * ph, [0.78, 0.78, 0.72, 0.26 * (1 - ph) * clamp(dt / 0.08)], [i * 0.31 + 3.0, 0, 0, 0]);
      }
    }
  }

  // ---------- J. bayangan kontak (di lantai) ----------
  {
    const b = focus.bibo, j = focus.jarot;
    if (b.y > 0.12) push(3, [b.x, 0.022, b.z], 0.44 + 0.08 * b.scale / 2, 0.30, [0, 0, 0, 0.34 * clamp(b.y / 1.6)], [0, 0, 0, 0]);
    if (j.vis) push(3, [j.pos[0] + 0.10, 0.022, j.pos[2]], 0.66, 0.36, [0, 0, 0, 0.40], [0, 0, 0, 0]);
    if (inR(t, 4.0, 8.1)) push(3, [MBOK[0] + 0.05, 0.022, MBOK[2]], 0.42, 0.28, [0, 0, 0, 0.32], [0, 0, 0, 0]);
    if (inR(t, 8.0, 11.3)) push(3, [MOCHI[0], 0.022, MOCHI[2]], 0.40, 0.26, [0, 0, 0, 0.30], [0, 0, 0, 0]);
  }
  return P;
}

// ============================== SUTRADARA GENERIK (naskah apa pun) ==============================
// Aktif bila META.preset bukan 'jamu'. Semua gerak & kamera = fungsi murni t; tanpa angka waktu JAMU.
export const IS_JAMU = (META.preset === 'jamu') || (!META.preset && META.judul === 'JAMU LEVEL 5');

const CAST_IDS = ['bibo', 'mochi', 'tika', 'pakroti', 'dul', 'mbok_sari', 'kiki', 'bayu', 'tari', 'galih', 'jarot'];
const TAG2RIG = {
  BIBO: 'bibo', MOCHI: 'mochi', MBOK: 'mbok_sari', MBOK_SARI: 'mbok_sari', MBOKSARI: 'mbok_sari',
  TIKA: 'tika', DUL: 'dul', KIKI: 'kiki', BAYU: 'bayu', TARI: 'tari', GALIH: 'galih',
  PAKROTI: 'pakroti', PAK_ROTI: 'pakroti', ROTI: 'pakroti', JAROT: 'jarot', KAMBING: 'jarot',
};
const FRONT_SLOTS = [
  { pos: [0.80, 0, 1.05], scale: 2.00, flip: 1 },
  { pos: [-1.32, 0, 0.18], scale: 2.20, flip: -1 },
  { pos: [1.84, 0, 0.62], scale: 1.86, flip: 1 },
  { pos: [-2.30, 0, 0.35], scale: 1.90, flip: -1 },
  { pos: [2.42, 0, -0.25], scale: 1.84, flip: 1 },
];
const BACK_SLOTS = [
  { pos: [-2.55, 0, -1.0], scale: 1.85, flip: -1 },
  { pos: [2.30, 0, -1.42], scale: 1.90, flip: 1 },
  { pos: [-2.65, 0, -2.3], scale: 1.80, flip: -1 },
  { pos: [2.62, 0, -2.6], scale: 1.82, flip: 1 },
  { pos: [-0.95, 0, -2.45], scale: 1.80, flip: 1 },
  { pos: [1.05, 0, -2.75], scale: 1.80, flip: -1 },
];
// Profil gaya (META.gaya) — mengatur mood warna/cahaya, energi, dan ritme kamera tanpa kode.
const STYLE_TABLE = {
  komedi:  { exposure: 1.05, amb: 1.05, sun: 1.02, fog: 0.95, bloom: 0.72, realmBase: 0.10, realmGain: 0.85, shake: 0.95, fov: 0 },
  lucu:    { exposure: 1.05, amb: 1.05, sun: 1.02, fog: 0.95, bloom: 0.72, realmBase: 0.10, realmGain: 0.85, shake: 0.95, fov: 0 },
  hangat:  { exposure: 1.04, amb: 1.06, sun: 1.04, fog: 0.92, bloom: 0.74, realmBase: 0.10, realmGain: 0.75, shake: 0.8, fov: -1 },
  aksi:    { exposure: 1.01, amb: 0.94, sun: 1.07, fog: 1.12, bloom: 0.66, realmBase: 0.16, realmGain: 1.20, shake: 1.35, fov: -3 },
  horor:   { exposure: 0.94, amb: 0.82, sun: 0.88, fog: 1.38, bloom: 0.56, realmBase: 0.05, realmGain: 0.75, shake: 1.1, fov: 2 },
  misteri: { exposure: 0.97, amb: 0.88, sun: 0.92, fog: 1.26, bloom: 0.62, realmBase: 0.07, realmGain: 0.9, shake: 0.95, fov: 1 },
  drama:   { exposure: 1.03, amb: 1.0, sun: 0.98, fog: 1.08, bloom: 0.7, realmBase: 0.08, realmGain: 0.65, shake: 0.6, fov: -1 },
};
const STYLE_KEY = String(META.gaya || 'komedi').toLowerCase();
const STYLE = STYLE_TABLE[STYLE_KEY] || STYLE_TABLE.komedi;
const STYLE_NAME = STYLE_TABLE[STYLE_KEY] ? STYLE_KEY : 'komedi';
const MOOD_TABLE = {
  netral:  { realm: 1.0, fog: 1.0, expo: 0, shake: 1.0, amb: 1.0, sun: 1.0 },
  tenang:  { realm: 0.62, fog: 0.86, expo: 0.025, shake: 0.7, amb: 1.03, sun: 1.0 },
  hangat:  { realm: 0.8, fog: 0.96, expo: 0.02, shake: 0.8, amb: 1.04, sun: 1.03 },
  tegang:  { realm: 1.18, fog: 1.14, expo: -0.025, shake: 1.1, amb: 0.96, sun: 0.98 },
  heboh:   { realm: 1.42, fog: 1.04, expo: -0.01, shake: 1.35, amb: 0.98, sun: 1.02 },
  sedih:   { realm: 0.55, fog: 1.2, expo: -0.04, shake: 0.5, amb: 0.92, sun: 0.94 },
  lucu:    { realm: 1.0, fog: 0.95, expo: 0.02, shake: 1.05, amb: 1.04, sun: 1.02 },
};
const MOOD_ALIAS = { sepi: 'tenang', damai: 'tenang', takut: 'tegang', seru: 'heboh', ramai: 'heboh', sedih: 'sedih', murung: 'sedih', komedi: 'lucu', kocak: 'lucu', aksi: 'heboh' };
function genericShotAt(t) {
  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return s;
  return SHOTS[SHOTS.length - 1] || {};
}
// Analisis baris dialog → nada emosi (untuk ekspresi & gestur otomatis).
function genericToneOf(text) {
  const s = String(text || ''), l = s.toLowerCase();
  if (/takut|sedih|menangis|nangis|hiks|maaf|kasihan|lemas|sakit/.test(l)) return 'sad';
  if (/pedas|panas|terbakar|meledak|bom|hajar|serang|awas|jangan|berhenti|marah|brengsek|kotor|serakah/.test(l)) return 'angry';
  if (/[!]/.test(s)) return 'excited';
  if (/[?]/.test(s)) return 'question';
  if (/mantap|enak|manis|seru|hebat|bagus|senang|suka|asik|segar|makasih/.test(l)) return 'happy';
  return 'neutral';
}
const TALK_LINES = DIALOGUE.map(d => ({
  tag: d.tag, start: d.ts[0], end: d.end, ws: d.ws, text: d.ws.join(' '),
  tone: genericToneOf(d.ws.join(' ')), exclaim: /[!]/.test(d.ws.join(' ')), ask: /[?]/.test(d.ws.join(' ')),
  words: d.ws.length,
})).sort((a, b) => a.start - b.start);
function genericActiveLine(t) {
  let best = null;
  for (const l of TALK_LINES) {
    if (t >= l.start - 0.03 && t <= l.end + 0.42) { if (!best || l.start >= best.start) best = l; }
  }
  return best;
}

// Suasana tiap shot: dari field `suasana` bila ada; kalau kosong, disimpulkan dari isi shot.
function genericShotLines(sh) {
  return TALK_LINES.filter(l => l.start >= sh.t0 - 0.03 && l.start < sh.t1 + 0.03);
}
function genericShotMoodKey(sh) {
  if (sh.mood) return MOOD_ALIAS[sh.mood] || sh.mood;
  const lines = genericShotLines(sh);
  const flashes = FLASHES.filter(f => f.t >= sh.t0 - 0.02 && f.t < sh.t1 + 0.02);
  const maxAmp = flashes.reduce((m, f) => Math.max(m, f.amp || 0), 0);
  const bigStamp = STAMPS.some(s => s.big && s.t >= sh.t0 - 0.02 && s.t < sh.t1 + 0.02);
  if (maxAmp >= 0.45 || bigStamp) return 'heboh';
  if (lines.some(l => l.tone === 'angry')) return 'tegang';
  if (lines.some(l => l.tone === 'sad')) return 'sedih';
  if (lines.length && lines.every(l => l.tone === 'happy')) return 'hangat';
  if (lines.some(l => l.tone === 'excited')) return 'lucu';
  return 'netral';
}
// Suasana ber-blend halus antar-shot (0.45 dtk) supaya cahaya tidak "patah".
function genericMoodAt(t) {
  const sh = genericShotAt(t);
  const idx = Math.max(0, SHOTS.indexOf(sh));
  const cur = MOOD_TABLE[genericShotMoodKey(sh)] || MOOD_TABLE.netral;
  const prev = idx > 0 ? (MOOD_TABLE[genericShotMoodKey(SHOTS[idx - 1])] || MOOD_TABLE.netral) : cur;
  const k = idx > 0 && cur !== prev ? smooth(clamp((t - sh.t0) / 0.45)) : 1;
  return {
    realm: lerp(prev.realm, cur.realm, k), fog: lerp(prev.fog, cur.fog, k), expo: lerp(prev.expo, cur.expo, k),
    shake: lerp(prev.shake, cur.shake, k), amb: lerp(prev.amb, cur.amb, k), sun: lerp(prev.sun, cur.sun, k),
  };
}

const GENERIC_ROLES = (() => {
  const active = [];
  for (const tag of Object.keys(SPEAKERS)) {
    const rig = TAG2RIG[String(tag).toUpperCase()];
    if (rig && !active.some(o => o.rig === rig)) active.push({ rig, tag });
  }
  const slots = [], used = new Set();
  const key = s => s.pos.join(',');
  active.forEach((o, i) => {
    const pool = i < 5 ? FRONT_SLOTS : BACK_SLOTS;
    const s = pool[Math.min(pool.length - 1, i < 5 ? i : i - 5)] || FRONT_SLOTS[0];
    used.add(key(s)); slots.push({ ...o, ...s, active: true, index: i });
  });
  let k = 0;
  for (const id of CAST_IDS) {
    if (active.some(o => o.rig === id)) continue;
    let s = null;
    while (k < BACK_SLOTS.length + FRONT_SLOTS.length) {
      const cand = k < BACK_SLOTS.length ? BACK_SLOTS[k] : FRONT_SLOTS[k - BACK_SLOTS.length]; k++;
      if (!used.has(key(cand))) { s = cand; used.add(key(cand)); break; }
    }
    if (!s) s = BACK_SLOTS[0];
    slots.push({ rig: id, tag: null, ...s, active: false, index: active.length + slots.length - active.length });
  }
  return { active, slots };
})();

// 8 pola kamera siap pakai; titik bidik mengikuti aktor utama (pembicara) di tiap shot.
const CAM_KIND = {
  lebar: 'lebar', wide: 'lebar', jauh: 'lebar', establishing: 'lebar', buka: 'lebar',
  sedang: 'sedang', medium: 'sedang', normal: 'sedang',
  dekat: 'dekat', close: 'dekat', closeup: 'dekat', potret: 'dekat', fokus: 'dekat',
  rendah: 'rendah', low: 'rendah', heroik: 'rendah', bawah: 'rendah',
  tinggi: 'tinggi', high: 'tinggi', atas: 'tinggi', drone: 'tinggi',
  aksi: 'aksi', action: 'aksi', heboh: 'aksi', seru: 'aksi', kejar: 'aksi',
  detail: 'detail', makro: 'detail', ekstrem: 'detail', extreme: 'detail',
  penutup: 'penutup', outro: 'penutup', akhir: 'penutup', pullback: 'penutup', tutup: 'penutup',
};
const CAM_PATTERN = ['sedang', 'rendah', 'dekat', 'tinggi', 'sedang', 'aksi', 'dekat', 'rendah'];
const STYLE_CAM_BIAS = {
  komedi: ['sedang', 'dekat', 'rendah', 'tinggi', 'aksi'],
  lucu: ['sedang', 'dekat', 'rendah', 'tinggi', 'aksi'],
  hangat: ['sedang', 'dekat', 'tinggi', 'sedang', 'dekat'],
  drama: ['sedang', 'dekat', 'tinggi', 'dekat', 'sedang'],
  aksi: ['aksi', 'rendah', 'aksi', 'sedang', 'dekat'],
  horor: ['rendah', 'tinggi', 'dekat', 'detail', 'sedang'],
  misteri: ['tinggi', 'detail', 'rendah', 'sedang', 'dekat'],
};
function genericSlotForTag(tag) {
  const rig = TAG2RIG[String(tag || '').toUpperCase()];
  if (!rig) return null;
  return GENERIC_ROLES.slots.find(s => s.rig === rig) || null;
}
function genericShotLead(sh) {
  const lines = genericShotLines(sh);
  for (const l of lines) { const s = genericSlotForTag(l.tag); if (s && s.active) return s; }
  return GENERIC_ROLES.slots.find(s => s.active) || { pos: [0.60, 0, 0.85], flip: 1 };
}
function genericCamPreset(kind, lead) {
  const x = lead.pos[0], z = lead.pos[2];
  switch (kind) {
    case 'lebar': return { e0: [0.0, 3.30, 13.2], e1: [0.25, 2.45, 9.5], g0: [0.0, 2.05, -2.6], g1: [0.05, 1.62, -1.35], f0: 44, f1: 46 };
    case 'dekat': return { e0: [x + 0.42, 1.66, z + 4.0], e1: [x + 0.28, 1.56, z + 3.6], g0: [x * 0.98, 1.31, z], g1: [x * 0.98, 1.29, z], f0: 40, f1: 38 };
    case 'rendah': return { e0: [x + 0.50, 0.62, z + 5.0], e1: [x + 0.35, 0.52, z + 4.5], g0: [x * 0.97, 1.55, z], g1: [x * 0.97, 1.70, z], f0: 50, f1: 53 };
    case 'tinggi': return { e0: [x - 0.30, 3.85, z + 4.8], e1: [x - 0.10, 3.45, z + 4.3], g0: [x * 0.97, 1.15, z], g1: [x * 0.97, 1.12, z], f0: 48, f1: 50 };
    case 'aksi': return { e0: [x + 0.70, 1.66, z + 4.2], e1: [x + 0.35, 1.18, z + 3.25], g0: [x * 0.95, 1.40, z], g1: [x * 0.95, 1.24, z], f0: 46, f1: 39 };
    case 'detail': return { e0: [x + 0.22, 1.36, z + 2.55], e1: [x + 0.14, 1.30, z + 2.3], g0: [x * 0.99, 1.28, z], g1: [x * 0.99, 1.26, z], f0: 36, f1: 34 };
    case 'penutup': return { e0: [0.42, 2.30, 10.6], e1: [0.15, 2.85, 13.0], g0: [0.10, 1.45, 0.0], g1: [0.20, 1.5, 0.2], f0: 46, f1: 45 };
    case 'sedang':
    default: return { e0: [x + 0.55, 1.95, z + 5.3], e1: [x + 0.35, 1.85, z + 4.85], g0: [x * 0.95, 1.34, z], g1: [x * 0.95, 1.30, z], f0: 44, f1: 42 };
  }
}
function genericResolveCam(hint) {
  if (!hint) return '';
  return CAM_KIND[String(hint).trim().toLowerCase()] || '';
}
function genericAutoCam(sh, i, n) {
  if (i === 0) return 'lebar';
  const md = genericShotMoodKey(sh);
  const lines = genericShotLines(sh);
  // Shot terakhir: tanpa dialog → tarik kamera jauh (penutup); dengan dialog → tetap fokus ke pembicara.
  if (i === n - 1) {
    if (!lines.length) return 'penutup';
    if (md === 'sedih') return 'dekat';
    if (md === 'heboh') return 'aksi';
    return 'sedang';
  }
  if (md === 'heboh') return 'aksi';
  const hasBig = STAMPS.some(s => s.big && s.t >= sh.t0 - 0.02 && s.t < sh.t1 + 0.02);
  const maxAmp = FLASHES.filter(f => f.t >= sh.t0 - 0.02 && f.t < sh.t1 + 0.02).reduce((m, f) => Math.max(m, f.amp || 0), 0);
  if (hasBig || maxAmp >= 0.45) return 'aksi';
  if (lines.length === 1 && lines[0].words <= 4) return 'dekat';
  if (lines.length > 0 && lines.every(l => l.words <= 3) && sh.t1 - sh.t0 < 4.5) return 'dekat';
  const bias = STYLE_CAM_BIAS[STYLE_NAME] || STYLE_CAM_BIAS.komedi;
  const order = [bias[(i - 1) % bias.length], CAM_PATTERN[(i - 1) % CAM_PATTERN.length], bias[i % bias.length], CAM_PATTERN[i % CAM_PATTERN.length]];
  if (md === 'tegang') order.unshift('rendah');
  if (md === 'sedih') order.unshift('dekat');
  if (md === 'hangat' || md === 'lucu') order.unshift('sedang');
  if (i % 4 === 2) order.unshift('tinggi');
  return order[0];
}

let _genCams = null;
function genericCams() {
  if (_genCams) return _genCams;
  const n = SHOTS.length;
  _genCams = SHOTS.map((sh, i) => {
    const lead = genericShotLead(sh);
    const kind = genericResolveCam(sh.cam) || genericAutoCam(sh, i, n);
    const p = genericCamPreset(kind, lead);
    const fov = STYLE.fov || 0;
    return { t0: sh.t0, t1: sh.t1, kind, ...p, f0: p.f0 + fov, f1: p.f1 + fov };
  });
  return _genCams;
}

function genericShakeAt(t) {
  const mult = STYLE.shake * genericMoodAt(t).shake;
  let amp = 0.004 * Math.max(0, mult - 0.7), freq = 29;
  for (const f of FLASHES) {
    if (t >= f.t) { const k = Math.exp(-(t - f.t) / 0.55) * (0.02 + 0.085 * f.amp) * mult; if (k > amp) { amp = k; freq = 26 + Math.round(f.amp * 12); } }
  }
  return { amp, freq };
}

function genericCamAt(t) {
  const cams = genericCams();
  let c = cams[cams.length - 1];
  for (const k of cams) if (t >= k.t0 && t < k.t1) { c = k; break; }
  const u = smooth(seg(t, c.t0, c.t1));
  const eye = [lerp(c.e0[0], c.e1[0], u), lerp(c.e0[1], c.e1[1], u), lerp(c.e0[2], c.e1[2], u)];
  const target = [lerp(c.g0[0], c.g1[0], u), lerp(c.g0[1], c.g1[1], u), lerp(c.g0[2], c.g1[2], u)];
  const fov = lerp(c.f0, c.f1, u);
  const { amp, freq } = genericShakeAt(t);
  if (amp > 1e-5) {
    const sx = Math.sin(t * freq * 1.7 + 0.3), sy = Math.cos(t * freq * 1.27 + 0.9), sz = Math.sin(t * freq * 0.83 + 1.7);
    eye[0] += sx * amp; eye[1] += sy * amp * 0.65; eye[2] += sz * amp * 0.35;
    target[0] -= sx * amp * 0.32; target[1] -= sy * amp * 0.22;
  }
  return { eye, target, fov };
}

function genericEvent(t, win = 0.9) {
  let best = null;
  for (const s of STAMPS) if (t >= s.t && t - s.t <= win && (!best || s.t > best.t)) best = { t: s.t, kind: 'stamp', big: !!s.big };
  for (const f of FLASHES) if (t >= f.t && t - f.t <= win && (!best || f.t > best.t)) best = { t: f.t, kind: 'flash' };
  return best;
}

// Ekspresi & gestur otomatis dari nada dialog (kata kunci + tanda baca).
function genericExprForTone(tone, t, seed) {
  const wob = Math.floor(t * 1.7 + seed * 5);
  if (tone === 'angry') return 'angry';
  if (tone === 'sad') return 'sad';
  if (tone === 'excited') return (wob % 2 === 0) ? 'happy' : 'laughing';
  if (tone === 'question') return (wob % 2 === 0) ? 'surprised' : 'smug';
  if (tone === 'happy') return 'happy';
  return (wob % 2 === 0) ? 'neutral' : 'smug';
}
function genericReactExpr(tone, t, seed) {
  const wob = Math.floor(t * 1.3 + seed * 7);
  if (tone === 'angry') return (wob % 3 === 0) ? 'surprised' : 'awkward';
  if (tone === 'sad') return 'sad';
  if (tone === 'excited') return (wob % 2 === 0) ? 'surprised' : 'happy';
  if (tone === 'question') return 'surprised';
  if (tone === 'happy') return (wob % 2 === 0) ? 'happy' : 'laughing';
  return (wob % 3 === 0) ? 'happy' : 'neutral';
}

function buildGenericActors(t) {
  const list = [];
  const ev = genericEvent(t, 0.9);
  const line = genericActiveLine(t);
  const lineTag = line ? String(line.tag).toUpperCase() : '';
  const reactK = line ? clamp(1 - Math.max(0, t - line.end) / 0.35) : 0;
  for (const r of GENERIC_ROLES.slots) {
    const tag = r.tag || String(r.rig).toUpperCase();
    const tagU = String(tag).toUpperCase();
    const seed = 0.13 + r.index * 0.171 + (r.rig.charCodeAt(0) % 7) * 0.037;
    const talking = r.active && talkAt(tag, t);
    const isSpeaker = r.active && !!line && lineTag === tagU;
    const evK = ev ? clamp(1 - (t - ev.t) / (ev.big ? 1.05 : 0.7)) : 0;
    const tone = isSpeaker ? line.tone : (line && r.active && reactK > 0.05 ? line.tone : null);
    let expr = 'neutral';
    if (ev && ev.kind === 'flash' && evK > 0.12) expr = 'shock';
    else if (ev && ev.kind === 'stamp' && evK > 0.22) expr = 'surprised';
    else if (talking) expr = genericExprForTone(line ? line.tone : 'neutral', t, seed);
    else if (line && r.active && reactK > 0.05) expr = genericReactExpr(line.tone, t, seed);
    else if (r.active) expr = (Math.floor((t + seed * 3.1) * 0.45) % 3 === 0) ? 'happy' : 'neutral';
    else expr = (Math.floor((t + seed * 4.3) * 0.33) % 4 === 0) ? 'smug' : 'neutral';

    const idleArm = r.active ? 0.12 : 0.06;
    let dy = 4 * Math.sin(t * 1.9 + seed * 9) + (talking ? 2 * Math.sin(t * 11 + seed * 4) : 0) + (evK > 0.3 ? 3 * Math.sin(t * 26) * evK : 0);
    let torso = 0.025 * Math.sin(t * 1.5 + seed * 7);
    let head = 0.028 * Math.sin(t * 1.3 + seed * 5) + (talking ? 0.03 * Math.sin(t * 8 + seed * 3) : 0) - 0.03 * evK;
    let armL = idleArm + 0.07 * Math.sin(t * 1.8 + seed * 6) + (talking ? 0.20 + 0.10 * Math.sin(t * 7.5 + seed * 4) : 0) + evK * 0.45;
    let armR = -idleArm - 0.07 * Math.sin(t * 1.8 + seed * 6 + 0.5) - (talking ? 0.20 + 0.10 * Math.sin(t * 7.5 + seed * 4 + 1.1) : 0) - evK * 0.45;
    let rot = evK > 0.05 ? 0.02 * Math.sin(t * 24) * evK : 0;
    // Gestur khas sesuai nada kalimat (hanya saat bicara / mendengarkan baris aktif)
    if (tone && (talking || isSpeaker)) {
      if (tone === 'angry') { armL += 0.34 + 0.10 * Math.sin(t * 13 + seed); armR -= 0.34 + 0.10 * Math.sin(t * 13 + seed + 1.3); head += 0.05; torso += 0.04 * Math.sin(t * 9); dy += 2 * Math.abs(Math.sin(t * 10)); }
      else if (tone === 'excited') { armL += 0.30 + 0.14 * Math.sin(t * 9 + seed); armR -= 0.16; dy += 3 * Math.abs(Math.sin(t * 8.5)); head -= 0.03; }
      else if (tone === 'sad') { armL -= 0.10; armR += 0.10; head += 0.08; torso += 0.05; dy -= 1.5; }
      else if (tone === 'question') { head += 0.07 + 0.03 * Math.sin(t * 3 + seed); armR -= 0.22; }
      else if (tone === 'happy') { armL += 0.12; armR -= 0.12; dy += 2 * Math.abs(Math.sin(t * 5.2 + seed * 3)); }
    } else if (tone && r.active) {
      // pendengar ikut bereaksi halus
      if (tone === 'excited') dy += 2.2 * Math.abs(Math.sin(t * 7 + seed * 3));
      else if (tone === 'angry') { head -= 0.03; armL += 0.08; armR -= 0.08; }
      else if (tone === 'sad') head += 0.05;
      else if (tone === 'question') head += 0.04;
    }
    const pose = { dy, torso, head, armL, armR, rot };
    list.push(mkActor(r.rig, [r.pos[0], r.pos[1], r.pos[2]], r.scale, {
      expr, pose, talk: talking, seed, flip2d: r.flip, rim: { strength: r.active ? 1.25 : 0.85 },
      lightMul: r.active ? 1.10 : 1.03, main: true, reflect: true, isJarot: r.rig === 'jarot',
    }));
  }
  return list;
}

function buildGenericParticles(t, focus) {
  const P = [];
  const push = (kind, pos, sx, sy, color, param) => { if (P.length < 405) P.push({ kind, pos, size: [sx, sy], color, param: param || [0, 0, 0, 0] }); };
  // uap periuk (selalu ada) — sama seperti preset JAMU
  {
    const steamBase = [0.62, 0.70, 0.88];
    const warm = mix3(steamBase, [1.0, 0.44, 0.16], clamp(0.25 + 0.75 * focus.realm, 0, 1));
    for (let i = 0; i < 7; i++) {
      const ph = fract(t * (0.26 + 0.05 * hash(i)) + i * 0.143);
      const x = 0.68 + Math.sin(i * 2.1 + t * 0.8 + ph * 2.0) * 0.26 * ph;
      const y = 1.72 + ph * 1.95;
      const z = -0.92 + Math.cos(i * 1.7 + t * 0.6) * 0.18 * ph;
      const a = 0.32 * (1 - ph) * (0.62 + 0.38 * Math.sin(ph * 3.0 + t)) * clamp(ph * 7);
      push(0, [x, y, z], 0.40 + 0.55 * ph, 0.44 + 0.62 * ph, [warm[0], warm[1], warm[2], Math.max(0, a)], [i * 0.37, 0, 0, 0]);
    }
  }
  // bara beterbangan mengikuti energi adegan
  {
    const amt = clamp(0.10 + focus.realm * 0.85, 0, 1);
    const n = Math.round(8 + 26 * amt);
    for (let i = 0; i < n; i++) {
      const ph = fract(t * (0.20 + 0.16 * hash(i * 1.3 + 2.0)) + hash(i * 2.7 + 1.0));
      const x = -2.4 + 4.9 * hash(i * 3.1 + 5.0) + 0.26 * Math.sin(t * 1.3 + i * 1.7);
      const y = 0.25 + ph * 4.8;
      const z = -2.6 + 3.6 * hash(i * 4.3 + 9.0);
      const a = (1 - ph) * clamp(ph * 6) * (0.35 + 0.65 * amt);
      if (a < 0.03) continue;
      push(1, [x, y, z], 0.045 + 0.06 * hash(i * 5.7), 0.045 + 0.06 * hash(i * 5.7), [2.8, 1.05 + 0.3 * hash(i), 0.22, a], [i * 0.13, 0, 0, 0]);
    }
  }
  // percikan tiap kilat / stempel
  for (const f of FLASHES) {
    const dt = t - f.t;
    if (dt < 0 || dt > 1.15) continue;
    const n = Math.round(10 + 20 * clamp(f.amp, 0, 1));
    for (let i = 0; i < n; i++) {
      const ang = i * 2.399 + hash(i * 1.9) * 0.6, el = -0.3 + 1.2 * hash(i * 3.3 + f.t);
      const r = (0.25 + dt * (1.5 + 1.8 * hash(i * 4.7))) * (0.5 + 0.6 * hash(i * 5.9));
      const px = 0.55 + Math.cos(ang) * Math.cos(el) * r;
      const py = 1.55 + Math.sin(el) * r * 0.85 + 0.35 * dt;
      const pz = 0.45 + Math.sin(ang) * Math.cos(el) * r * 0.6;
      const a = clamp(1 - dt / 1.1) * clamp(dt * 16) * (0.45 + 0.55 * hash(i * 6.3));
      if (a < 0.03) continue;
      const col = f.col || [1.0, 0.75, 0.35];
      push(1, [px, py, pz], 0.045, 0.045, [col[0] * 2.6, col[1] * 2.2, col[2] * 1.8, a], [i * 0.19, 0, 0, 0]);
    }
  }
  // bayangan kontak aktor depan
  for (const r of GENERIC_ROLES.slots) {
    if (!r.active || r.pos[2] < 0.9) continue;
    push(3, [r.pos[0] + 0.03, 0.022, r.pos[2]], 0.42, 0.27, [0, 0, 0, 0.30], [0, 0, 0, 0]);
  }
  return P;
}

function filmAtGeneric(t) {
  t = clamp(t, 0, DURATION);
  const camera = genericCamAt(t);
  const md = genericMoodAt(t);
  let flash = 0, evR = 0;
  for (const f of FLASHES) if (t >= f.t) {
    const k = (t - f.t) / (f.dur * 0.5);
    flash += f.amp * Math.exp(-k) * 0.46;
    evR += 0.26 * f.amp * Math.exp(-(t - f.t) / 1.25);
  }
  for (const s of STAMPS) if (t >= s.t) evR += (s.big ? 0.10 : 0.05) * Math.exp(-(t - s.t) / 1.1);
  const realm = clamp(STYLE.realmBase + (md.realm - 1) * 0.36 * STYLE.realmGain + evR * (0.75 + 0.25 * STYLE.realmGain), 0, 0.92);
  const heat = clamp(0.16 + realm * 0.86, 0, 1);
  const actors = buildGenericActors(t);
  const hero = actors.find(a => a.id === 'bibo') || actors.find(a => a.id !== 'jarot') || actors[0];
  const focus = {
    realm, heat,
    bibo: { x: hero.pos[0], y: hero.pos[1], z: hero.pos[2], scale: hero.scale },
    jarot: { pos: [-4.2, 0, 2.3], scale: 3.8, vis: false, mouth: [-4.2, 1.0, 2.3] },
    kiki: actors.find(a => a.id === 'kiki'),
  };
  const particles = buildGenericParticles(t, focus);
  const exposure = STYLE.exposure + md.expo - 0.085 * realm - 0.04 * clamp(flash, 0, 0.4);
  return {
    t, camera, realm, heat, flash, exposure,
    puddleBoost: 0, reflStrength: 1.0 + 0.08 * realm,
    jamuPower: 1.0, cauldronLight: 1.0,
    fogMul: STYLE.fog * md.fog * (1 + 0.18 * realm),
    ambMul: STYLE.amb * md.amb, sunMul: STYLE.sun * md.sun,
    bloomStrength: STYLE.bloom - 0.06 * clamp(realm, 0, 1), bloomThreshold: 1.05, bloomKnee: 0.5, aoStrength: 0.85,
    debug: 0, actors, particles, focus,
  };
}

// ============================== STATE PER WAKTU ==============================
export function filmAt(t) {
  if (!IS_JAMU) return filmAtGeneric(t);
  t = clamp(t, 0, DURATION);
  const camera = camAt(t);
  // realm: 0 tenang → 1 "Ruang Pedas"
  let realm = 0.24 * e(t, 14.3, 15.4);
  realm += 0.30 * e(t, 17.2, 17.9);
  realm += 0.46 * e(t, 21.6, 22.6);
  realm = clamp(realm, 0, 1);
  realm *= 1 - 0.94 * e(t, 35.55, 37.15);
  realm = Math.max(0, realm - 0.05 * e(t, 37.2, 38.4));
  // heat (skalar "pedas" untuk gauge & lampu)
  let heat;
  if (t < 12.1) heat = 0.16 + 0.10 * e(t, 4.7, 5.9);
  else if (t < 14.0) heat = 0.26 + 0.30 * e(t, 12.1, 12.5) - 0.18 * e(t, 13.2, 14.0);
  else heat = lerp(0.38, 1.0, e(t, 14.1, 16.3));
  heat *= 1 - 0.90 * e(t, 35.55, 37.0);
  // world flash (lembut; kilatan utama ada di overlay UI)
  let flash = 0;
  for (const f of FLASHES) {
    if (t >= f.t) { const k = (t - f.t) / (f.dur * 0.5); flash += f.amp * Math.exp(-k) * 0.46; }
  }
  const realmB = 1 - 0.7 * e(t, 35.55, 37.1);
  const { list } = buildActors(t);
  const bibo = list.find(a => a.id === 'bibo' && !a.isGhost);
  const jarotA = list.find(a => a.isJarot);
  const jr = jarotAt(t);
  const jarot = { pos: jr.pos, scale: jr.scale, vis: jr.vis && !!jarotA, mouth: jarotMouth(jr) };
  const focus = {
    realm, heat, bibo: { x: bibo.pos[0], y: bibo.pos[1], z: bibo.pos[2], scale: bibo.scale },
    jarot, kiki: list.find(a => a.id === 'kiki'),
  };
  const particles = buildParticles(t, focus);
  const puddleBoost = e(t, 24.5, 25.5) * (1 - e(t, 31.0, 32.3));
  const inhale = e(t, 35.55, 36.1) * (1 - e(t, 36.9, 37.4));
  let exposure = 1.04 - 0.115 * realm;
  exposure -= 0.05 * e(t, 14.2, 16.0) * (1 - e(t, 20.8, 22.4));
  exposure -= 0.03 * e(t, 28.3, 29.7) * (1 - e(t, 31.0, 31.8));
  exposure -= 0.035 * inhale;
  const state = {
    t, camera, realm, heat, flash, exposure,
    puddleBoost, reflStrength: 1.0 + 0.08 * realm + 0.22 * puddleBoost,
    jamuPower: 1.0, cauldronLight: (1 - 0.68 * e(t, 35.55, 37.0)) + 0.18 * e(t, 38.0, 38.7),
    fogMul: 1 + 0.22 * realm, ambMul: 1, sunMul: 1,
    bloomStrength: 0.68 - 0.06 * puddleBoost, bloomThreshold: 1.05, bloomKnee: 0.5, aoStrength: 0.85,
    debug: 0,
    actors: list, particles, focus,
  };
  return state;
}
