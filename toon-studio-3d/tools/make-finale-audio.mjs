// tools/make-finale-audio.mjs — soundtrack "JAMU LEVEL 5" (murni JS, tanpa sampel/voice-over)
// Output: out/audio-finale.wav (44.1 kHz, stereo, 16-bit, 46.4 dtk)
// Semua efek disintesis prosedural dan disinkronkan dengan timestamp adegan di src/finale/script.js & film.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 44100, DUR = 46.4, N = Math.round(SR * DUR), TAU = Math.PI * 2;
const L = new Float32Array(N), R = new Float32Array(N);
let _seed = 46202619;
const rnd = () => { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const put = (i, v, pan = 0) => { if (i < 0 || i >= N) return; const p = clamp(pan, -1, 1), a = (p + 1) * 0.25 * Math.PI; L[i] += v * Math.cos(a) * 1.3; R[i] += v * Math.sin(a) * 1.3; };
const midi = m => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const n = name => { const m = /^([A-G]#?)(-?\d)$/.exec(name); return midi(12 * (+m[2] + 1) + NOTE[m[1]]); };

function osc(shape, ph) {
  const x = ph - Math.floor(ph);
  if (shape === 'sine') return Math.sin(x * TAU);
  if (shape === 'tri') return 1 - 4 * Math.abs(x - 0.5);
  if (shape === 'saw') return 2 * x - 1;
  if (shape === 'square') return x < 0.5 ? 1 : -1;
  if (shape === 'softsquare') return Math.tanh(2.5 * Math.sin(x * TAU));
  return 0;
}
function tone(t0, dur, f0, f1 = f0, o = {}) {
  const { shape = 'sine', vol = 0.3, pan = 0, a = 0.005, d = 0.08, s = 0.6, r = 0.06, vib = 0, vibF = 5.5, exp = true, drive = 1, trem = 0, tremF = 5 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR); let ph = 0;
  for (let k = 0; k < nn; k++) {
    const u = k / nn, tt = k / SR, f = exp ? f0 * Math.pow(f1 / f0, u) : lerp(f0, f1, u);
    ph += f * (1 + vib * Math.sin(TAU * vibF * tt) * Math.min(1, tt / 0.05)) / SR;
    let env = tt < a ? tt / a : s + (1 - s) * Math.exp(-(tt - a) / Math.max(0.005, d));
    const rt = dur - tt; if (rt < r) env *= clamp(rt / r);
    let v = osc(shape, ph); if (drive > 1) v = Math.tanh(v * drive);
    if (trem) v *= 1 - trem * (0.5 + 0.5 * Math.sin(TAU * tremF * tt));
    put(i0 + k, v * env * vol, pan);
  }
}
function noise(t0, dur, o = {}) {
  const { vol = 0.3, pan = 0, type = 'bp', fc0 = 1000, fc1 = fc0, q = 1.2, a = 0.003, d = 0.1, s = 0.4, r = 0.05, curve = 'exp', am = 0, amF = 30, crackle = 0, sw = 0 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR); let low = 0, band = 0;
  for (let k = 0; k < nn; k++) {
    const u = k / nn, tt = k / SR, fc = clamp(curve === 'exp' ? fc0 * Math.pow(fc1 / fc0, u) : lerp(fc0, fc1, u), 20, SR * 0.45);
    const f = 2 * Math.sin(Math.PI * fc / SR), damp = 1 / q; let x = rnd() * 2 - 1;
    if (crackle > 0) x *= rnd() < crackle ? 1 : 0.25 + 0.3 * rnd();
    low += f * band; const high = x - low - damp * band; band += f * high;
    let v = type === 'bp' ? band : type === 'lp' ? low : high;
    let env = tt < a ? tt / a : s + (1 - s) * Math.exp(-(tt - a) / Math.max(0.004, d));
    const rt = dur - tt; if (rt < r) env *= clamp(rt / r);
    if (am > 0) env *= 1 - am * (0.5 + 0.5 * Math.sin(TAU * amF * tt));
    put(i0 + k, v * env * vol, pan + (sw ? Math.sin(u * Math.PI * 2) * sw : 0));
  }
}
function pluck(t0, freq, o = {}) {
  const { vol = 0.25, pan = 0, dur = 0.6, decay = 0.9975, bright = 0.5, tone: marimba = 0.35 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR), p = Math.max(2, Math.round(SR / freq));
  const buf = new Float32Array(p); let lp = 0;
  for (let i = 0; i < p; i++) { lp += bright * ((rnd() * 2 - 1) - lp); buf[i] = lp; }
  let idx = 0;
  for (let k = 0; k < nn; k++) {
    const cur = buf[idx], next = buf[(idx + 1) % p], v = decay * 0.5 * (cur + next); buf[idx] = v; idx = (idx + 1) % p;
    let out = cur; if (marimba > 0) out += marimba * Math.sin(TAU * freq * 2 * k / SR) * Math.exp(-k / SR * 14);
    let env = k < 30 ? k / 30 : 1; const rt = nn - k; if (rt < 400) env *= rt / 400;
    put(i0 + k, out * env * vol, pan);
  }
}
function thud(t0, o = {}) {
  const { vol = 0.6, f0 = 130, f1 = 42, dur = 0.22, pan = 0, click = 0, tau = 0.055 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR); let ph = 0;
  for (let k = 0; k < nn; k++) {
    const tt = k / SR, f = f0 * Math.pow(f1 / f0, clamp(tt / (tau * 2.4))); ph += f / SR;
    let env = Math.exp(-tt / tau) * (k < 40 ? k / 40 : 1); const rt = dur - tt; if (rt < 0.02) env *= rt / 0.02;
    let v = Math.sin(ph * TAU) * env; if (click > 0) v += click * (rnd() * 2 - 1) * Math.exp(-tt / 0.006);
    put(i0 + k, v * vol, pan);
  }
}
function bell(t0, f, o = {}) {
  const { vol = 0.25, pan = 0, dur = 1.2, tau = 0.28, ratio = 2.76, mix = 0.35, ratio2 = 5.4, mix2 = 0.15 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR);
  for (let k = 0; k < nn; k++) {
    const tt = k / SR; let v = Math.sin(TAU * f * tt) * Math.exp(-tt / tau);
    v += mix * Math.sin(TAU * f * ratio * tt) * Math.exp(-tt / (tau * 0.55)) + mix2 * Math.sin(TAU * f * ratio2 * tt) * Math.exp(-tt / (tau * 0.3));
    const rt = dur - tt, env = (k < 20 ? k / 20 : 1) * (rt < 0.03 ? rt / 0.03 : 1);
    put(i0 + k, v * env * vol, pan);
  }
}
function whoosh(t0, dur, o = {}) {
  const { vol = 0.35, pan = 0, fc0 = 250, fc1 = 2600, q = 1.4, shape = 'hum', type = 'bp', sw = 0.5 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR); let low = 0, band = 0;
  for (let k = 0; k < nn; k++) {
    const u = k / nn, fc = clamp(fc0 * Math.pow(fc1 / fc0, u), 30, SR * 0.45), f = 2 * Math.sin(Math.PI * fc / SR);
    const x = rnd() * 2 - 1; low += f * band; const high = x - low - (1 / q) * band; band += f * high;
    const env = shape === 'in' ? Math.pow(u, 2.2) : shape === 'out' ? Math.pow(1 - u, 2) : Math.pow(Math.sin(Math.PI * u), 1.6);
    put(i0 + k, (type === 'bp' ? band : low) * env * vol, pan + (u - 0.5) * sw);
  }
}
const tick = (t0, o = {}) => { const { vol = 0.25, pan = 0, f = 2600 } = o; noise(t0, 0.04, { vol: vol * 0.9, pan, type: 'hp', fc0: f, q: 0.8, a: 0.0005, d: 0.008, s: 0.05, r: 0.01 }); tone(t0, 0.03, f, f * 0.96, { shape: 'sine', vol: vol * 0.3, pan, a: 0.001, d: 0.01, s: 0.05, r: 0.01 }); };
const blip = (t0, f0, f1, dur, o = {}) => tone(t0, dur, f0, f1, Object.assign({ shape: 'sine', vol: 0.3, a: 0.004, d: dur * 0.5, s: 0.25, r: 0.03 }, o));
function gulp(t0, o = {}) { const { vol = 0.5, pan = 0.08, f0 = 200, f1 = 72 } = o; tone(t0, 0.16, f0, f1, { shape: 'sine', vol: vol * 0.9, pan, a: 0.008, d: 0.06, s: 0.2, r: 0.03 }); noise(t0 + 0.02, 0.12, { vol: vol * 0.32, pan, type: 'bp', fc0: 430, fc1: 180, q: 3, a: 0.01, d: 0.04, s: 0.2, r: 0.03 }); }
function heartbeat(t0, vol = 0.5, pan = 0) { thud(t0, { vol, f0: 92, f1: 38, dur: 0.2, tau: 0.055, pan }); thud(t0 + 0.14, { vol: vol * 0.62, f0: 80, f1: 36, dur: 0.18, tau: 0.045, pan }); }
function slide(t0, dur, f0, f1, o = {}) {
  const { vol = 0.2, pan = 0, shape = 'saw', q = 2 } = o; const nn = Math.round(dur * SR), i0 = Math.round(t0 * SR); let ph = 0, low = 0, band = 0;
  for (let k = 0; k < nn; k++) {
    const u = k / nn, tt = k / SR, f = f0 * Math.pow(f1 / f0, u); ph += f / SR;
    const raw = osc(shape, ph), fc = 500 + 1500 * Math.sin(Math.PI * u), ff = 2 * Math.sin(Math.PI * fc / SR);
    low += ff * band; const high = raw - low - (1 / q) * band; band += ff * high;
    const env = Math.min(1, tt / 0.02) * Math.pow(Math.sin(Math.PI * u), 0.7);
    put(i0 + k, band * env * vol, pan + (u - 0.5) * 0.4);
  }
}
// deretan not pelog-ish (D F G A C) untuk motif warung
const MOTIF = [[0.72, 'D4'], [0.96, 'F4'], [1.20, 'G4'], [1.44, 'A4'], [1.68, 'C5'], [1.96, 'A4'], [2.34, 'G4'], [2.60, 'F4'], [2.86, 'G4'], [3.14, 'A4'], [3.42, 'D5'], [3.72, 'C5'], [3.98, 'A4']];
const CHORDS = [[0.0, 'D3', ['F4', 'A4', 'D5']], [2.3, 'A#2', ['D4', 'F4', 'A#4']], [4.5, 'G2', ['D4', 'G4', 'A#4']], [6.3, 'A2', ['E4', 'A4', 'C#5']], [8.1, 'D3', ['F4', 'A4', 'D5']], [9.9, 'A2', ['E4', 'G4', 'C#5']]];

// =====================================================================
// 0.0–4.2  S01 — Pasar malam Gang Kelinci + judul
// =====================================================================
// hujan malam (0–17.25), kembali halus di penutup (38.2–46.0)
{
  const rain = (t0, d, g0, g1, vol) => {
    const i0 = Math.round(t0 * SR), i1 = Math.min(N, Math.round((t0 + d) * SR)); let low = 0, band = 0;
    for (let i = i0; i < i1; i++) {
      const tt = (i - i0) / SR, g = g0 + (g1 - g0) * (tt / d), fc = 2900 + 420 * Math.sin(tt * 0.7), f = 2 * Math.sin(Math.PI * fc / SR), x = rnd() * 2 - 1;
      low += f * band; const high = x - low - 0.9 * band; band += f * high;
      put(i, band * g * vol * (rnd() < 0.006 ? 1.8 : 1), (rnd() - 0.5) * 1.2);
    }
  };
  rain(0.0, 17.3, 0.0, 1.0, 0.05);
  rain(17.3, 4.0, 0.55, 0.2, 0.05);
  rain(38.0, 8.0, 0.0, 0.85, 0.045);
}
// tetesan atap 0–11 dan 38.2–43
for (let i = 0; i < 60; i++) { const tt = rnd() * 10.8; noise(tt, 0.05, { vol: 0.03 + rnd() * 0.03, pan: rnd() * 1.6 - 0.8, type: 'bp', fc0: 1500 + rnd() * 2400, q: 3, a: 0.001, d: 0.012, s: 0.05, r: 0.02 }); }
for (let i = 0; i < 26; i++) { const tt = 38.3 + rnd() * 4.8; noise(tt, 0.05, { vol: 0.025 + rnd() * 0.025, pan: rnd() * 1.6 - 0.8, type: 'bp', fc0: 1500 + rnd() * 2400, q: 3, a: 0.001, d: 0.012, s: 0.05, r: 0.02 }); }
// pad hangat (0–11.2) dan motif petik
for (const [tt, root, ch] of CHORDS) {
  const len = tt < 10 ? 2.0 : 1.6;
  tone(tt, len, n(root), n(root), { shape: 'sine', vol: 0.062, a: 0.25, d: 1.2, s: 0.5, r: 0.45, pan: -0.1 });
  for (let k = 0; k < ch.length; k++) tone(tt + 0.05 * k, len - 0.2, n(ch[k]), n(ch[k]), { shape: 'sine', vol: 0.028, a: 0.3, d: 1.0, s: 0.45, r: 0.45, pan: 0.25 * (k - 1), vib: 0.004, vibF: 4.6 });
}
for (const [tt, nt] of MOTIF) pluck(tt, n(nt), { vol: 0.135, pan: -0.18, dur: 0.6, decay: 0.996, bright: 0.5, tone: 0.45 });
for (const [tt, nt] of [[8.5, 'D4'], [8.75, 'F4'], [9.0, 'A4'], [9.25, 'C5'], [9.5, 'D5'], [10.1, 'C5'], [10.4, 'A4'], [10.7, 'G4'], [11.0, 'A4']]) pluck(tt, n(nt), { vol: 0.1, pan: 0.15, dur: 0.5, decay: 0.996, bright: 0.45, tone: 0.4 });
// judul: "JAMU LEVEL 5" gong lembut + kilau 0.3–2.3
bell(0.32, n('D4'), { vol: 0.14, tau: 0.55, dur: 2.2, pan: 0, ratio: 1.5, mix: 0.25, ratio2: 3.0, mix2: 0.1 });
bell(0.34, n('D5'), { vol: 0.07, tau: 0.45, dur: 1.8, pan: -0.2 });
for (const [tt, nt, p] of [[0.55, 'A5', -0.3], [0.72, 'D6', 0.25], [0.95, 'F5', 0.1], [1.2, 'A5', 0.3], [1.5, 'D6', -0.2]]) bell(tt, n(nt), { vol: 0.04, pan: p, tau: 0.3, dur: 1.1 });
// prompt warung.malam("Gang Kelinci") — diketik 0.55–1.95, kirim 2.0
for (let tt = 0.58; tt < 1.93; tt += 0.078 + rnd() * 0.03) tick(tt, { vol: 0.075 + rnd() * 0.04, pan: 0.35 + rnd() * 0.3, f: 2000 + rnd() * 1500 });
blip(2.0, 620, 1280, 0.14, { shape: 'softsquare', vol: 0.15, pan: 0.3, d: 0.08 });
bell(2.05, 1760, { vol: 0.075, pan: 0.35, tau: 0.22, dur: 0.7 }); bell(2.11, 2637, { vol: 0.05, pan: 0.2, tau: 0.18, dur: 0.6 });
// warung.malam → cahaya warung menyala: whoosh hangat 2.2–3.4
whoosh(2.2, 1.1, { vol: 0.16, fc0: 300, fc1: 1500, q: 1.2, shape: 'hum', pan: 0 });
for (const [tt, nt, p] of [[2.5, 'A4', -0.25], [2.75, 'D5', 0.1], [3.0, 'F5', 0.3], [3.3, 'A5', -0.1]]) bell(tt, n(nt), { vol: 0.045, pan: p, tau: 0.35, dur: 1.2 });

// potongan shot: whoosh halus
for (const [tc, vol] of [[4.2, 0.24], [8.0, 0.22], [11.2, 0.2], [14.0, 0.24], [17.2, 0.18], [20.8, 0.22], [24.4, 0.24], [28.0, 0.22], [31.6, 0.2], [34.2, 0.16], [38.0, 0.22]])
  whoosh(tc - 0.2, 0.42, { vol, fc0: 260, fc1: 3000, shape: 'hum', pan: 0 });

// =====================================================================
// 4.2–8.0  S02 — Mbok Sari meracik resep level 5
// =====================================================================
for (let i = 0; i < 9; i++) gulp(4.55 + i * 0.36 + rnd() * 0.08, { vol: 0.1 + rnd() * 0.05, pan: -0.25, f0: 260 + rnd() * 120, f1: 120 });
noise(4.4, 3.5, { vol: 0.05, type: 'lp', fc0: 520, fc1: 380, q: 0.9, a: 0.4, d: 1.2, s: 0.6, r: 0.4, am: 0.3, amF: 5.2, crackle: 0.1, pan: 0.2 });
// prompt mbok.racik(level=5) — 4.45–5.55, kirim 5.60
for (let tt = 4.48; tt < 5.53; tt += 0.08 + rnd() * 0.03) tick(tt, { vol: 0.075 + rnd() * 0.04, pan: 0.35 + rnd() * 0.3, f: 2000 + rnd() * 1500 });
blip(5.6, 620, 1280, 0.14, { shape: 'softsquare', vol: 0.16, pan: 0.3, d: 0.08 });
bell(5.66, 1760, { vol: 0.085, pan: 0.35, tau: 0.25, dur: 0.8 }); bell(5.72, 2637, { vol: 0.06, pan: 0.2, tau: 0.2, dur: 0.7 });
// ramuan matang: denting logam & kilau mistis 5.65–6.7
for (const [tt, f, p] of [[5.68, 1318, -0.1], [5.86, 1976, 0.2], [6.06, 1568, -0.25], [6.28, 2637, 0.1]]) bell(tt, f, { vol: 0.06, pan: p, tau: 0.35, dur: 1.1, ratio: 1.5, mix: 0.2, ratio2: 3.1, mix2: 0.06 });
whoosh(5.65, 1.1, { vol: 0.14, fc0: 900, fc1: 3400, q: 2.0, shape: 'hum', pan: 0.1 });
// cangkir & sendok 6.6–7.9
tick(6.72, { vol: 0.14, f: 3400, pan: 0.1 }); tick(6.86, { vol: 0.1, f: 2900, pan: 0.2 });
// omongan Mbok: blip kartun rendah (bukan suara manusia) diiringi ketukan kecil
for (const tt of [6.5, 7.1, 7.35, 7.6]) blip(tt, 340, 250, 0.07, { shape: 'tri', vol: 0.05, pan: -0.2, d: 0.04 });

// =====================================================================
// 8.0–11.2  S03 — Bibo & Mochi curiga
// =====================================================================
for (const [tt, nt, p] of [[8.3, 'D4', -0.1], [8.55, 'F4', 0.15], [8.8, 'A4', -0.15], [9.05, 'G4', 0.1], [9.45, 'F4', -0.1], [9.7, 'E4', 0.15], [10.0, 'D4', 0], [10.4, 'A3', -0.1], [10.75, 'C4', 0.1], [11.0, 'D4', 0]]) pluck(tt, n(nt), { vol: 0.13, pan: p, dur: 0.6, decay: 0.996, bright: 0.42, tone: 0.4 });
tone(8.1, 1.0, n('D2'), n('D2'), { shape: 'tri', vol: 0.1, a: 0.02, d: 0.4, s: 0.4, r: 0.3 });
tone(9.6, 1.3, n('A2'), n('A2'), { shape: 'tri', vol: 0.09, a: 0.05, d: 0.5, s: 0.45, r: 0.4 });
// Mochi: "Baunya mencurigakan." — blip kartun lembut
for (const tt of [9.55, 9.78, 10.05, 10.3]) blip(tt, 520, 430, 0.06, { shape: 'tri', vol: 0.04, pan: 0.25, d: 0.035 });

// =====================================================================
// 11.2–14.0  S04 — satu teguk: angkat gelas → SRRRP! → senyum → waswas
// =====================================================================
whoosh(11.35, 0.55, { vol: 0.14, fc0: 600, fc1: 1900, q: 2.2, shape: 'in', pan: 0.1 });
// prompt bibo.minum(1) — 11.30–11.95, kirim 12.0
for (let tt = 11.32; tt < 11.93; tt += 0.072 + rnd() * 0.025) tick(tt, { vol: 0.07 + rnd() * 0.04, pan: 0.35 + rnd() * 0.3, f: 2000 + rnd() * 1500 });
blip(12.0, 620, 1280, 0.14, { shape: 'softsquare', vol: 0.16, pan: 0.3, d: 0.08 });
// SRRRP! 12.06–12.55: hisapan naik + letupan kecil di 12.10
whoosh(11.98, 0.34, { vol: 0.3, fc0: 900, fc1: 2600, q: 2.4, shape: 'in', pan: 0.05 });
noise(12.05, 0.42, { vol: 0.3, type: 'bp', fc0: 2700, fc1: 850, q: 3.2, a: 0.02, d: 0.2, s: 0.45, r: 0.12, am: 0.55, amF: 31, pan: 0.08 });
thud(12.10, { vol: 0.55, f0: 140, f1: 48, dur: 0.3, tau: 0.07, pan: 0 });
bell(12.13, 2093, { vol: 0.1, tau: 0.28, dur: 1.0, pan: 0.15 });
// tegukan 12.34
gulp(12.34, { vol: 0.42, pan: 0.05, f0: 210, f1: 78 });
// "segar" dingin kecil 12.6–13.2
for (const [tt, nt, p] of [[12.62, 'D6', -0.2], [12.74, 'A5', 0.2], [12.9, 'F6', -0.05], [13.08, 'D6', 0.15]]) bell(tt, n(nt), { vol: 0.045, pan: p, tau: 0.3, dur: 1.1 });
// waswas: nada turun kecil 13.2–13.9
slide(13.28, 0.55, 330, 180, { vol: 0.1, shape: 'softsquare', q: 2.2, pan: 0 });
heartbeat(13.45, 0.2); heartbeat(13.78, 0.26);

// =====================================================================
// 14.0–17.2  S05 — reaksi pedas: jantung, desis, PEDAS!
// =====================================================================
noise(14.15, 3.2, { vol: 0.11, type: 'lp', fc0: 110, fc1: 150, q: 0.9, a: 0.5, d: 1.5, s: 0.8, r: 0.35, am: 0.35, amF: 7.5, pan: 0 });
for (let i = 0; i < 9; i++) heartbeat(14.55 + i * 0.3 + i * i * 0.006, 0.26 + i * 0.032, -0.05);
// prompt pedas.maks(999) — 14.35–15.05, kirim 15.10
for (let tt = 14.38; tt < 15.02; tt += 0.065 + rnd() * 0.02) tick(tt, { vol: 0.07 + rnd() * 0.04, pan: 0.35 + rnd() * 0.3, f: 2100 + rnd() * 1500 });
blip(15.10, 620, 1400, 0.14, { shape: 'softsquare', vol: 0.18, pan: 0.3, d: 0.08 });
// PEDAS! 15.05
thud(15.06, { vol: 0.62, f0: 150, f1: 42, dur: 0.36, tau: 0.1 });
slide(15.07, 0.5, 520, 130, { vol: 0.2, shape: 'saw', q: 2.4, pan: 0 });
bell(15.12, 1175, { vol: 0.09, tau: 0.3, dur: 1.0, pan: -0.15 });
// desis pedas 15.15–17.6 + didih
noise(15.16, 2.6, { vol: 0.17, type: 'bp', fc0: 5200, fc1: 3200, q: 1.5, a: 0.06, d: 1.2, s: 0.6, r: 0.3, crackle: 0.24, am: 0.3, amF: 17, pan: 0 });
for (let i = 0; i < 18; i++) noise(15.2 + rnd() * 2.1, 0.03, { vol: 0.06 + rnd() * 0.05, type: 'hp', fc0: 5000 + rnd() * 3000, q: 1, a: 0.001, d: 0.012, s: 0.05, r: 0.01, pan: rnd() - 0.5 });
// riser menuju ledakan uap 16.0–17.55
slide(16.05, 1.5, 130, 700, { vol: 0.16, shape: 'saw', q: 2.8, pan: 0 });
whoosh(16.1, 1.42, { vol: 0.26, fc0: 300, fc1: 3200, q: 1.8, shape: 'in', pan: 0 });

// =====================================================================
// 17.2–20.8  S06 — BLASSS! ledakan uap
// =====================================================================
thud(17.55, { vol: 0.9, f0: 165, f1: 30, dur: 0.6, tau: 0.17, pan: 0 });
noise(17.55, 2.3, { vol: 0.5, type: 'lp', fc0: 1500, fc1: 170, q: 0.9, a: 0.004, d: 0.7, s: 0.28, r: 0.6, crackle: 0.12, pan: 0 });
noise(17.56, 0.9, { vol: 0.26, type: 'hp', fc0: 3200, fc1: 1500, q: 0.8, a: 0.002, d: 0.25, s: 0.2, r: 0.3, pan: 0 });
slide(17.62, 0.55, 560, 90, { vol: 0.2, shape: 'saw', q: 2.4, pan: 0.1 });
bell(17.6, 1568, { vol: 0.08, tau: 0.45, dur: 1.4, pan: -0.2 }); bell(17.66, 1245, { vol: 0.07, tau: 0.45, dur: 1.4, pan: 0.25 });
// uap mendidih 17.8–20.8
noise(17.85, 2.95, { vol: 0.14, type: 'bp', fc0: 3000, fc1: 1900, q: 1.1, a: 0.15, d: 1.2, s: 0.62, r: 0.45, am: 0.3, amF: 4.2, crackle: 0.08, pan: -0.1, sw: 0.3 });
noise(18.0, 2.8, { vol: 0.08, type: 'lp', fc0: 520, fc1: 300, q: 0.9, a: 0.2, d: 1.0, s: 0.5, r: 0.4, am: 0.4, amF: 6.5, pan: 0.15 });
for (let i = 0; i < 10; i++) noise(17.9 + rnd() * 2.6, 0.09, { vol: 0.08 + rnd() * 0.05, type: 'bp', fc0: 650 + rnd() * 500, fc1: 240, q: 2.6, a: 0.005, d: 0.04, s: 0.2, r: 0.03, pan: rnd() - 0.5 });
// Kiki merekam: kedip kamera 17.9, 19.2, 20.4
for (const tt of [17.95, 19.2, 20.4]) { tick(tt, { vol: 0.1, f: 4200, pan: 0.45 }); bell(tt + 0.03, 3136, { vol: 0.035, pan: 0.45, tau: 0.15, dur: 0.5 }); }

// =====================================================================
// 20.8–24.4  S07 — melayang
// =====================================================================
// prompt terbang — 20.95–21.75, kirim 21.80
for (let tt = 20.97; tt < 21.73; tt += 0.075 + rnd() * 0.03) tick(tt, { vol: 0.07 + rnd() * 0.04, pan: 0.35 + rnd() * 0.3, f: 2000 + rnd() * 1500 });
blip(21.8, 620, 1280, 0.14, { shape: 'softsquare', vol: 0.16, pan: 0.3, d: 0.08 });
bell(21.86, 1760, { vol: 0.08, pan: 0.35, tau: 0.25, dur: 0.8 }); bell(21.92, 2637, { vol: 0.055, pan: 0.2, tau: 0.2, dur: 0.7 });
whoosh(21.55, 1.15, { vol: 0.34, fc0: 320, fc1: 4200, q: 1.5, shape: 'in', pan: 0 });
thud(21.82, { vol: 0.34, f0: 95, f1: 46, dur: 0.34, tau: 0.1 });
// pad melayang + lonceng naik (pelog)
tone(22.0, 2.6, n('D2'), n('D2'), { shape: 'sine', vol: 0.1, a: 0.4, d: 1.2, s: 0.65, r: 0.5, trem: 0.25, tremF: 3.1, pan: -0.1 });
tone(22.0, 2.6, n('A2'), n('A2'), { shape: 'sine', vol: 0.07, a: 0.5, d: 1.2, s: 0.6, r: 0.5, trem: 0.3, tremF: 2.3, pan: 0.15 });
for (const [tt, nt, p] of [[22.1, 'D5', -0.2], [22.34, 'F5', 0.15], [22.58, 'G5', -0.1], [22.86, 'A5', 0.2], [23.14, 'C6', -0.15], [23.44, 'D6', 0.1]]) {
  tone(tt, 1.2, n(nt), n(nt), { shape: 'sine', vol: 0.05, pan: p, a: 0.12, d: 0.9, s: 0.5, r: 0.4, vib: 0.012, vibF: 5.2, trem: 0.25, tremF: 6.5 });
  bell(tt + 0.05, n(nt) * 2, { vol: 0.03, pan: -p, tau: 0.35, dur: 1.1 });
}
for (let i = 0; i < 9; i++) bell(22.2 + i * 0.22, 1568 * Math.pow(2, (i % 5) * 3 / 12), { vol: 0.032, pan: Math.sin(i * 1.9) * 0.6, tau: 0.2, dur: 0.7 });
// Mochi: "Itu bukan refleksi." blip kecil 23.3–24.0
for (const tt of [23.34, 23.56, 23.8]) blip(tt, 470, 380, 0.06, { shape: 'tri', vol: 0.04, pan: 0.3, d: 0.035 });

// =====================================================================
// 24.4–28.0  S08 — refleksi bangkit: BEDA LEVEL!
// =====================================================================
// prompt refleksi.bangkit() — 24.65–25.65, kirim 25.70
for (let tt = 24.67; tt < 25.62; tt += 0.076 + rnd() * 0.028) tick(tt, { vol: 0.07 + rnd() * 0.04, pan: 0.35 + rnd() * 0.3, f: 2000 + rnd() * 1500 });
blip(25.7, 620, 1280, 0.14, { shape: 'softsquare', vol: 0.17, pan: 0.3, d: 0.08 });
// drone cermin + riak genangan 24.5–28.0
tone(24.45, 3.4, n('D1'), n('D1'), { shape: 'tri', vol: 0.14, a: 0.5, d: 1.2, s: 0.75, r: 0.55, trem: 0.3, tremF: 2.2, pan: 0 });
tone(24.5, 3.3, n('D2') * 1.006, n('D2'), { shape: 'sine', vol: 0.08, a: 0.6, d: 1.2, s: 0.7, r: 0.5, trem: 0.35, tremF: 4.6, pan: -0.2 });
for (let i = 0; i < 6; i++) blip(24.6 + i * 0.19, 700 - i * 55, 480 - i * 40, 0.22, { shape: 'sine', vol: 0.06, pan: -0.5 + i * 0.2, d: 0.12, vib: 0.03, vibF: 8 });
whoosh(24.8, 1.0, { vol: 0.2, fc0: 2600, fc1: 520, q: 1.6, shape: 'hum', pan: 0 });
// BEDA LEVEL! 25.84
thud(25.84, { vol: 0.85, f0: 110, f1: 28, dur: 0.6, tau: 0.2 });
slide(25.86, 0.7, 190, 52, { vol: 0.26, shape: 'saw', q: 2.2, pan: -0.1 });
slide(25.88, 0.65, 380, 104, { vol: 0.12, shape: 'softsquare', q: 1.8, pan: 0.15 });
bell(25.9, n('D4'), { vol: 0.15, tau: 0.6, dur: 2.2, pan: -0.15, ratio: 2.0, mix: 0.3, ratio2: 3.0, mix2: 0.12 });
bell(25.94, n('G#4'), { vol: 0.12, tau: 0.55, dur: 2.1, pan: 0.2, ratio: 2.0, mix: 0.3, ratio2: 3.0, mix2: 0.12 });
for (const [tt, nt, p] of [[26.15, 'A3', -0.15], [26.42, 'D4', 0.15], [26.72, 'G#4', -0.1], [27.05, 'A4', 0.15]]) tone(tt, 0.9, n(nt), n(nt), { shape: 'tri', vol: 0.07, pan: p, a: 0.02, d: 0.5, s: 0.4, r: 0.35, vib: 0.01, vibF: 5 });
// hati berdebar & cincin api 25.9–27.9
heartbeat(26.35, 0.26); heartbeat(26.95, 0.3); heartbeat(27.5, 0.32);
noise(25.9, 2.0, { vol: 0.08, type: 'bp', fc0: 1900, fc1: 1100, q: 0.9, a: 0.1, d: 0.8, s: 0.5, r: 0.4, crackle: 0.2, am: 0.35, amF: 8.5, pan: 0.15, sw: 0.35 });

// =====================================================================
// 28.0–31.6  S09 — bersin magma
// =====================================================================
// prompt bersin — 28.70–29.40, kirim 29.45
for (let tt = 28.72; tt < 29.38; tt += 0.076 + rnd() * 0.028) tick(tt, { vol: 0.07 + rnd() * 0.04, pan: 0.35 + rnd() * 0.3, f: 2000 + rnd() * 1500 });
blip(29.45, 620, 1400, 0.14, { shape: 'softsquare', vol: 0.17, pan: 0.3, d: 0.08 });
// tarikan napas 28.3–29.7 (naik)
whoosh(28.25, 1.48, { vol: 0.36, fc0: 280, fc1: 4200, q: 1.8, shape: 'in', pan: 0 });
tone(28.3, 1.45, 95, 880, { shape: 'saw', vol: 0.14, a: 0.3, d: 1.0, s: 0.8, r: 0.08, vib: 0.02, vibF: 11, pan: 0 });
// HATSYI! 29.78 — letusan magma
thud(29.78, { vol: 1.0, f0: 175, f1: 26, dur: 0.7, tau: 0.2 });
noise(29.78, 1.9, { vol: 0.55, type: 'lp', fc0: 1700, fc1: 140, q: 0.9, a: 0.004, d: 0.6, s: 0.25, r: 0.7, crackle: 0.16, pan: 0 });
noise(29.78, 1.3, { vol: 0.3, type: 'hp', fc0: 3600, fc1: 1300, q: 0.8, a: 0.002, d: 0.3, s: 0.2, r: 0.6, pan: 0 });
slide(29.82, 0.7, 640, 70, { vol: 0.26, shape: 'saw', q: 2.2, pan: 0.05 });
thud(29.9, { vol: 0.5, f0: 130, f1: 40, dur: 0.4, tau: 0.1 });
bell(29.84, 1175, { vol: 0.1, tau: 0.5, dur: 1.6, pan: -0.25 }); bell(29.9, 1568, { vol: 0.08, tau: 0.5, dur: 1.6, pan: 0.25 });
// gelombang kedua 30.22
thud(30.22, { vol: 0.6, f0: 140, f1: 34, dur: 0.5, tau: 0.13 });
noise(30.22, 1.1, { vol: 0.32, type: 'bp', fc0: 2200, fc1: 420, q: 1.0, a: 0.003, d: 0.35, s: 0.25, r: 0.5, crackle: 0.2, pan: 0.1, sw: 0.4 });
// hujan bara & desis magma 30.2–31.7
noise(30.25, 1.55, { vol: 0.16, type: 'bp', fc0: 4200, fc1: 2300, q: 1.3, a: 0.1, d: 0.6, s: 0.5, r: 0.45, crackle: 0.25, pan: -0.1 });
for (let i = 0; i < 16; i++) noise(30.3 + rnd() * 1.3, 0.03, { vol: 0.06 + rnd() * 0.06, type: 'hp', fc0: 3000 + rnd() * 3500, q: 1, a: 0.001, d: 0.012, s: 0.05, r: 0.01, pan: rnd() * 1.6 - 0.8 });
for (let i = 0; i < 5; i++) { const tt = 30.35 + i * 0.24; tick(tt, { vol: 0.09, f: 4200, pan: 0.45 }); }

// =====================================================================
// 31.6–34.2  S10 — Jarot masuk (langkah kambing + musik lucu)
// =====================================================================
for (let i = 0; i < 8; i++) {
  const tt = 31.68 + i * 0.21, p = lerp(-0.55, -0.1, i / 7);
  thud(tt, { vol: 0.26 + (i % 2) * 0.05, f0: 230, f1: 95, dur: 0.09, tau: 0.028, click: 0.16, pan: p });
  noise(tt, 0.03, { vol: 0.07, type: 'hp', fc0: 2200, q: 1, a: 0.001, d: 0.01, s: 0.05, r: 0.01, pan: p });
}
for (const [tt, nt, p] of [[31.75, 'G4', -0.2], [32.0, 'A#4', 0.1], [32.25, 'D5', -0.1], [32.5, 'C5', 0.15], [32.75, 'A#4', -0.15], [33.0, 'G4', 0.1], [33.3, 'D5', -0.05], [33.6, 'C5', 0.15], [33.9, 'A#4', 0.0]]) pluck(tt, n(nt), { vol: 0.15, pan: p, dur: 0.5, decay: 0.9965, bright: 0.55, tone: 0.5 });
for (const [tt, nt] of [[31.75, 'G2'], [32.55, 'A#2'], [33.35, 'C3'], [34.0, 'D3']]) tone(tt, 0.75, n(nt), n(nt), { shape: 'tri', vol: 0.11, a: 0.01, d: 0.3, s: 0.4, r: 0.2 });

// =====================================================================
// 34.2–38.0  S11 — SERUUP! Jarot menyedot semuanya
// =====================================================================
// prompt jarot.makan(semua) — 34.30–35.35, kirim 35.40
for (let tt = 34.32; tt < 35.33; tt += 0.074 + rnd() * 0.028) tick(tt, { vol: 0.07 + rnd() * 0.04, pan: 0.35 + rnd() * 0.3, f: 2000 + rnd() * 1500 });
blip(35.4, 620, 1400, 0.14, { shape: 'softsquare', vol: 0.18, pan: 0.3, d: 0.08 });
bell(35.46, 1760, { vol: 0.085, pan: 0.35, tau: 0.25, dur: 0.8 }); bell(35.52, 2637, { vol: 0.06, pan: 0.2, tau: 0.2, dur: 0.7 });
// SERUUP! 35.55 — pusaran isapan raksasa 35.55–37.05
thud(35.55, { vol: 0.55, f0: 150, f1: 40, dur: 0.4, tau: 0.11 });
whoosh(35.55, 1.45, { vol: 0.48, fc0: 220, fc1: 3400, q: 1.9, shape: 'in', pan: 0 });
tone(35.6, 1.4, 70, 620, { shape: 'saw', vol: 0.16, a: 0.3, d: 1.0, s: 0.8, r: 0.1, vib: 0.03, vibF: 9, pan: 0 });
noise(35.7, 1.3, { vol: 0.2, type: 'lp', fc0: 420, fc1: 900, q: 0.9, a: 0.4, d: 0.8, s: 0.8, r: 0.15, am: 0.4, amF: 13, pan: -0.1 });
// benda tersedot: letupan kecil beruntun 35.7–36.9
for (let i = 0; i < 14; i++) { const tt = 35.7 + i * 0.085 + rnd() * 0.04, p = (rnd() - 0.5) * 1.4; blip(tt, 900 + rnd() * 900, 300 + rnd() * 200, 0.12, { shape: 'tri', vol: 0.05 + rnd() * 0.03, pan: p, d: 0.07 }); }
// mengunyah 36.2–37.5
for (const tt of [36.24, 36.56, 36.88, 37.2, 37.5]) { noise(tt, 0.12, { vol: 0.2, type: 'bp', fc0: 380, fc1: 190, q: 2.6, a: 0.006, d: 0.05, s: 0.2, r: 0.03, pan: -0.05 }); thud(tt, { vol: 0.16, f0: 140, f1: 70, dur: 0.1, tau: 0.03, pan: -0.05 }); }
// tegukan besar & mendarat 37.15
gulp(36.98, { vol: 0.5, pan: 0, f0: 190, f1: 62 });
thud(37.15, { vol: 0.55, f0: 120, f1: 36, dur: 0.4, tau: 0.11 });
// dunia kembali dingin: whoosh turun 36.2–37.6
whoosh(36.15, 1.5, { vol: 0.28, fc0: 3400, fc1: 260, q: 1.4, shape: 'out', type: 'lp', pan: 0 });
bell(37.55, 1175, { vol: 0.08, tau: 0.5, dur: 1.6, pan: -0.2 }); bell(37.62, 1568, { vol: 0.07, tau: 0.5, dur: 1.6, pan: 0.2 });

// =====================================================================
// 38.0–46.4  S12 — penutup: hangat kembali, BURP!, kartu akhir
// =====================================================================
// pad hangat + motif pelog (38.3–43)
for (const [tt, root, ch] of [[38.3, 'D3', ['F#4', 'A4', 'D5']], [40.3, 'G2', ['D4', 'G4', 'B4']], [42.1, 'D3', ['F#4', 'A4', 'D5']]]) {
  tone(tt, 2.0, n(root), n(root), { shape: 'sine', vol: 0.07, a: 0.25, d: 1.2, s: 0.55, r: 0.45, pan: -0.1 });
  for (let k = 0; k < ch.length; k++) tone(tt + 0.05 * k, 1.75, n(ch[k]), n(ch[k]), { shape: 'sine', vol: 0.03, a: 0.3, d: 1.0, s: 0.5, r: 0.45, pan: 0.25 * (k - 1), vib: 0.004, vibF: 4.5 });
}
for (const [tt, nt, p] of [[38.5, 'D4', -0.15], [38.75, 'F#4', 0.1], [39.0, 'A4', -0.1], [39.25, 'D5', 0.15], [39.5, 'B4', -0.1], [39.75, 'A4', 0.1], [40.55, 'G4', -0.1], [40.8, 'B4', 0.15], [41.05, 'D5', -0.05], [42.2, 'D5', 0.1], [42.5, 'A4', -0.1], [42.8, 'F#4', 0.05]]) pluck(tt, n(nt), { vol: 0.12, pan: p, dur: 0.6, decay: 0.996, bright: 0.5, tone: 0.45 });
// tawa kecil komik (bukan suara manusia): blip naik-turun pelan 39.6–40.6
for (let i = 0; i < 6; i++) blip(39.62 + i * 0.13, 360 + i * 22, 300 + i * 16, 0.09, { shape: 'tri', vol: 0.045, pan: 0.1 + (i % 2) * 0.2, d: 0.05 });
// BURP! 41.58 (ringan, komik)
thud(41.58, { vol: 0.42, f0: 120, f1: 44, dur: 0.3, tau: 0.08 });
tone(41.58, 0.34, 150, 66, { shape: 'saw', vol: 0.22, a: 0.01, d: 0.2, s: 0.35, r: 0.05, vib: 0.06, vibF: 22, trem: 0.5, tremF: 26, pan: 0.05 });
noise(41.58, 0.3, { vol: 0.16, type: 'bp', fc0: 520, fc1: 190, q: 2.4, a: 0.006, d: 0.12, s: 0.25, r: 0.06, am: 0.5, amF: 24, pan: 0.05 });
bell(41.66, 1568, { vol: 0.07, tau: 0.3, dur: 1.0, pan: -0.2 }); bell(41.72, 2093, { vol: 0.055, tau: 0.3, dur: 1.0, pan: 0.2 });
for (const [tt, nt, p] of [[41.9, 'D5', -0.1], [42.08, 'F#5', 0.1], [42.26, 'A5', -0.05]]) bell(tt, n(nt), { vol: 0.04, pan: p, tau: 0.3, dur: 1.0 });
// kartu akhir muncul 43.10: gong & petikan penutup
bell(43.12, n('D4'), { vol: 0.2, tau: 0.75, dur: 2.8, pan: 0, ratio: 1.5, mix: 0.22, ratio2: 3.0, mix2: 0.1 });
bell(43.16, n('A4'), { vol: 0.09, tau: 0.65, dur: 2.4, pan: -0.25 });
bell(43.22, n('D5'), { vol: 0.07, tau: 0.6, dur: 2.2, pan: 0.25 });
for (const [tt, nt, p] of [[43.42, 'F#4', -0.12], [43.62, 'A4', 0.12], [43.82, 'D5', -0.08], [44.04, 'F#5', 0.1], [44.3, 'A5', -0.05], [44.62, 'D6', 0.05]]) pluck(tt, n(nt), { vol: 0.14, pan: p, dur: 1.0, decay: 0.9975, bright: 0.55, tone: 0.5 });
for (const [tt, nt, p] of [[43.42, 'F#4', 0.15], [43.64, 'A4', -0.15], [43.9, 'D5', 0.1], [44.22, 'A5', -0.2], [44.58, 'D6', 0.12], [44.95, 'A5', -0.05]]) bell(tt + 0.02, n(nt) * 2, { vol: 0.035, pan: p, tau: 0.25, dur: 1.0 });
bell(45.0, n('D5'), { vol: 0.06, tau: 0.7, dur: 1.6, pan: 0 });
for (let i = 0; i < 8; i++) noise(43.3 + i * 0.2, 0.035, { vol: 0.035, type: 'hp', fc0: 6800, q: 0.7, a: 0.002, d: 0.012, s: 0.08, r: 0.01, pan: 0.3 });

// =====================================================================
// MASTER
// =====================================================================
let peak = 0;
for (let i = 0; i < N; i++) {
  const tt = i / SR; let g = 1;
  if (tt < 0.12) g = tt / 0.12; if (tt > DUR - 0.55) g = Math.max(0, (DUR - tt) / 0.55);
  L[i] = Math.tanh(L[i] * 2.15) * 0.92 * g; R[i] = Math.tanh(R[i] * 2.15) * 0.92 * g;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const norm = 0.95 / Math.max(0.01, peak);
const out = Buffer.alloc(44 + N * 4);
out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVE', 8); out.write('fmt ', 12);
out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24);
out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { out.writeInt16LE(Math.round(clamp(L[i] * norm, -1, 1) * 32767), 44 + i * 4); out.writeInt16LE(Math.round(clamp(R[i] * norm, -1, 1) * 32767), 44 + i * 4 + 2); }
const outPath = path.join(ROOT, 'out', 'audio-finale.wav');
fs.mkdirSync(path.dirname(outPath), { recursive: true }); fs.writeFileSync(outPath, out);
let sum = 0; for (let i = 0; i < N; i++) sum += L[i] * L[i] + R[i] * R[i];
const rms = Math.sqrt(sum / (2 * N));
console.log('audio:', outPath, (out.length / 1048576).toFixed(2) + ' MB', 'dur', DUR + 's', 'peak', peak.toFixed(3), 'norm', norm.toFixed(2), 'rms', rms.toFixed(3));
