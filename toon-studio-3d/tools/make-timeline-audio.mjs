// tools/make-timeline-audio.mjs — soundtrack generik untuk naskah Toon Studio 3D apa pun.
// Membaca src/finale/script.js (DURATION, SHOTS, PROMPTS, SPEAKERS, DIALOGUE, STAMPS, FLASHES)
// lalu menyintesis WAV 44.1 kHz stereo 16-bit murni JS (tanpa sampel / voice-over / TTS).
// Pakai: node tools/make-timeline-audio.mjs [--out out/audio-timeline.wav] [--script src/finale/script.js]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const scriptPath = path.resolve(ROOT, opt('script', 'src/finale/script.js'));
const outPath = path.resolve(ROOT, opt('out', 'out/audio-timeline.wav'));

const mod = await import(pathToFileURL(scriptPath).href + '?v=' + Date.now());
const { DURATION = 10, SHOTS = [], PROMPTS = [], SPEAKERS = {}, DIALOGUE = [], STAMPS = [], FLASHES = [], META = {} } = mod;
const DUR = +DURATION;
const SR = 44100, N = Math.round(SR * DUR), TAU = Math.PI * 2;
const L = new Float32Array(N), R = new Float32Array(N);

let _seed = (2166136261 ^ Math.round(DUR * 1000) ^ (META.judul || '').length * 7919) >>> 0;
const rnd = () => { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const put = (i, v, pan = 0) => { if (i < 0 || i >= N) return; const p = clamp(pan, -1, 1), a = (p + 1) * 0.25 * Math.PI; L[i] += v * Math.cos(a) * 1.3; R[i] += v * Math.sin(a) * 1.3; };
const midi = m => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const n = name => { const m = /^([A-G]#?)(-?\d)$/.exec(name); return m ? midi(12 * (+m[2] + 1) + NOTE[m[1]]) : 440; };
const strHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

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
  const { vol = 0.3, pan = 0, type = 'bp', fc0 = 1000, fc1 = fc0, q = 1.2, a = 0.003, d = 0.1, s = 0.4, r = 0.05, am = 0, amF = 30 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR); let low = 0, band = 0;
  for (let k = 0; k < nn; k++) {
    const u = k / nn, tt = k / SR, fc = clamp(lerp(fc0, fc1, u), 20, SR * 0.45);
    const f = 2 * Math.sin(Math.PI * fc / SR), damp = 1 / q, x = rnd() * 2 - 1;
    low += f * band; const high = x - low - damp * band; band += f * high;
    let v = type === 'bp' ? band : type === 'lp' ? low : high;
    let env = tt < a ? tt / a : s + (1 - s) * Math.exp(-(tt - a) / Math.max(0.004, d));
    const rt = dur - tt; if (rt < r) env *= clamp(rt / r);
    if (am > 0) env *= 1 - am * (0.5 + 0.5 * Math.sin(TAU * amF * tt));
    put(i0 + k, v * env * vol, pan);
  }
}
function pluck(t0, freq, o = {}) {
  const { vol = 0.2, pan = 0, dur = 0.6, decay = 0.9975, bright = 0.5, tone: marimba = 0.35 } = o;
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
  const { vol = 0.5, f0 = 130, f1 = 42, dur = 0.22, pan = 0, click = 0, tau = 0.055 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR); let ph = 0;
  for (let k = 0; k < nn; k++) {
    const tt = k / SR, f = f0 * Math.pow(f1 / f0, clamp(tt / (tau * 2.4))); ph += f / SR;
    let env = Math.exp(-tt / tau) * (k < 40 ? k / 40 : 1); const rt = dur - tt; if (rt < 0.02) env *= rt / 0.02;
    let v = Math.sin(ph * TAU) * env; if (click > 0) v += click * (rnd() * 2 - 1) * Math.exp(-tt / 0.006);
    put(i0 + k, v * vol, pan);
  }
}
function bell(t0, f, o = {}) {
  const { vol = 0.2, pan = 0, dur = 1.1, tau = 0.28, ratio = 2.76, mix = 0.35, ratio2 = 5.4, mix2 = 0.15 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR);
  for (let k = 0; k < nn; k++) {
    const tt = k / SR; let v = Math.sin(TAU * f * tt) * Math.exp(-tt / tau);
    v += mix * Math.sin(TAU * f * ratio * tt) * Math.exp(-tt / (tau * 0.55)) + mix2 * Math.sin(TAU * f * ratio2 * tt) * Math.exp(-tt / (tau * 0.3));
    const rt = dur - tt, env = (k < 20 ? k / 20 : 1) * (rt < 0.03 ? rt / 0.03 : 1);
    put(i0 + k, v * env * vol, pan);
  }
}
function whoosh(t0, dur, o = {}) {
  const { vol = 0.3, pan = 0, fc0 = 250, fc1 = 2600, q = 1.4, shape = 'hum', type = 'bp', sw = 0.5 } = o;
  const i0 = Math.round(t0 * SR), nn = Math.round(dur * SR); let low = 0, band = 0;
  for (let k = 0; k < nn; k++) {
    const u = k / nn, fc = clamp(fc0 * Math.pow(fc1 / fc0, u), 30, SR * 0.45), f = 2 * Math.sin(Math.PI * fc / SR);
    const x = rnd() * 2 - 1; low += f * band; const high = x - low - (1 / q) * band; band += f * high;
    const env = shape === 'in' ? Math.pow(u, 2.2) : shape === 'out' ? Math.pow(1 - u, 2) : Math.pow(Math.sin(Math.PI * u), 1.6);
    put(i0 + k, (type === 'bp' ? band : low) * env * vol, pan + (u - 0.5) * sw);
  }
}
const tick = (t0, o = {}) => { const { vol = 0.2, pan = 0, f = 2600 } = o; noise(t0, 0.04, { vol: vol * 0.9, pan, type: 'hp', fc0: f, q: 0.8, a: 0.0005, d: 0.008, s: 0.05, r: 0.01 }); tone(t0, 0.03, f, f * 0.96, { shape: 'sine', vol: vol * 0.3, pan, a: 0.001, d: 0.01, s: 0.05, r: 0.01 }); };
const blip = (t0, f0, f1, dur, o = {}) => tone(t0, dur, f0, f1, Object.assign({ shape: 'sine', vol: 0.3, a: 0.004, d: dur * 0.5, s: 0.25, r: 0.03 }, o));

// ---------- 1. Ambien hujan malam (loop hemat) ----------
{
  let lowL = 0, bandL = 0, lowR = 0, bandR = 0;
  for (let i = 0; i < N; i++) {
    const tt = i / SR, fc = 2500 + 380 * Math.sin(tt * 0.6), f = 2 * Math.sin(Math.PI * fc / SR);
    const xL = rnd() * 2 - 1, xR = rnd() * 2 - 1;
    lowL += f * bandL; const hL = xL - lowL - 0.9 * bandL; bandL += f * hL;
    lowR += f * bandR; const hR = xR - lowR - 0.9 * bandR; bandR += f * hR;
    const g = 0.022 * (0.75 + 0.25 * Math.sin(tt * 0.35));
    L[i] += bandL * g; R[i] += bandR * g;
  }
}

// ---------- 2. Pad hangat + motif petik pelog-ish ----------
const PROG = [
  ['D3', ['F4', 'A4', 'D5']],
  ['A#2', ['D4', 'F4', 'A#4']],
  ['G2', ['D4', 'G4', 'A#4']],
  ['A2', ['E4', 'A4', 'C#5']],
];
const PENTA = ['D4', 'F4', 'G4', 'A4', 'C5', 'D5', 'C5', 'A4', 'G4', 'F4'];
for (let k = 0, tt = 0; tt < DUR - 0.8; k++, tt += 2.4) {
  const [root, ch] = PROG[k % PROG.length];
  const len = Math.min(2.2, DUR - tt);
  tone(tt, len, n(root), n(root), { shape: 'sine', vol: 0.05, a: 0.3, d: 1.2, s: 0.5, r: 0.5, pan: -0.1 });
  for (let j = 0; j < ch.length; j++) tone(tt + 0.05 * j, len - 0.25, n(ch[j]), n(ch[j]), { shape: 'sine', vol: 0.022, a: 0.35, d: 1.0, s: 0.45, r: 0.5, pan: 0.25 * (j - 1), vib: 0.004, vibF: 4.6 });
}
{
  const steps = [0.46, 0.54, 0.42, 0.6, 0.5, 0.58, 0.44, 0.66];
  let k = 0;
  for (let tt = 0.7; tt < DUR - 1.1; k++, tt += steps[k % steps.length]) {
    const nt = PENTA[Math.floor(rnd() * PENTA.length)];
    pluck(tt, n(nt), { vol: 0.075 + rnd() * 0.035, pan: (k % 2 ? 0.18 : -0.18), dur: 0.6, decay: 0.996, bright: 0.48, tone: 0.42 });
  }
}

// ---------- 3. Pembuka judul ----------
bell(0.32, n('D4'), { vol: 0.14, tau: 0.55, dur: 2.2, ratio: 1.5, mix: 0.25, ratio2: 3.0, mix2: 0.1 });
bell(0.34, n('D5'), { vol: 0.07, tau: 0.45, dur: 1.8, pan: -0.2 });
for (const [tt, nt, p] of [[0.55, 'A5', -0.3], [0.72, 'D6', 0.25], [0.95, 'F5', 0.1], [1.2, 'A5', 0.3], [1.5, 'D6', -0.2]]) bell(tt, n(nt), { vol: 0.038, pan: p, tau: 0.3, dur: 1.0 });

// ---------- 4. Transisi shot ----------
for (const sh of SHOTS) if (sh.t0 > 0.01) whoosh(sh.t0 - 0.2, 0.42, { vol: 0.2, fc0: 260, fc1: 3000, shape: 'hum', pan: 0 });

// ---------- 5. Prompt bar: ketikan + Enter ----------
for (const p of PROMPTS) {
  const span = Math.max(0.05, p.t1 - p.t0), step = Math.max(0.055, Math.min(0.085, span / Math.max(1, p.txt.length)));
  for (let tt = p.t0; tt < p.t1; tt += step * (0.85 + 0.3 * rnd())) tick(tt, { vol: 0.065 + rnd() * 0.035, pan: 0.35 + rnd() * 0.3, f: 1900 + rnd() * 1600 });
  blip(p.send, 620, 1280, 0.14, { shape: 'softsquare', vol: 0.15, pan: 0.3, d: 0.08 });
  bell(p.send + 0.05, 1760, { vol: 0.075, pan: 0.35, tau: 0.22, dur: 0.7 });
  bell(p.send + 0.11, 2637, { vol: 0.05, pan: 0.2, tau: 0.18, dur: 0.6 });
}

// ---------- 6. Dialog: blip kartun per kata (bukan suara manusia) ----------
{
  const tags = Object.keys(SPEAKERS);
  for (const d of DIALOGUE) {
    const idx = Math.max(0, tags.indexOf(d.tag));
    const base = 300 + (idx % 6) * 46 + strHash(d.tag) * 60;
    const pan = [-0.22, 0.12, 0.26, -0.08, 0.2, -0.18, 0.05][idx % 7];
    d.ts.forEach((tt, i) => {
      if (tt >= DUR - 0.1) return;
      const f = base * (i % 2 ? 1.08 : 0.94);
      blip(tt, f, f * 0.8, 0.055, { shape: 'tri', vol: 0.042, pan, d: 0.035 });
    });
  }
}

// ---------- 7. Stempel komik & kilat ----------
for (const s of STAMPS) {
  const big = !!s.big;
  thud(s.t, { vol: big ? 0.55 : 0.34, f0: big ? 150 : 112, f1: 42, dur: big ? 0.3 : 0.22, click: 0.45, tau: big ? 0.075 : 0.055 });
  whoosh(s.t - 0.04, 0.32, { vol: big ? 0.32 : 0.22, fc0: 380, fc1: 3400, q: 1.3, sw: 0.4 });
  const f0 = 1500 + strHash(s.text) * 900;
  bell(s.t + 0.03, f0, { vol: big ? 0.075 : 0.055, tau: 0.22, dur: 0.8, pan: 0.25 });
  if (big) { bell(s.t + 0.09, f0 * 1.5, { vol: 0.05, tau: 0.25, dur: 0.9, pan: -0.2 }); thud(s.t + 0.05, { vol: 0.22, f0: 90, f1: 46, dur: 0.35, tau: 0.09 }); }
}
for (const f of FLASHES) {
  const nearStamp = STAMPS.some(s => Math.abs(s.t - f.t) < 0.06);
  if (!nearStamp) thud(f.t, { vol: 0.18 + 0.5 * clamp(f.amp, 0, 1) * 0.6, f0: 110, f1: 40, dur: 0.28, tau: 0.07, click: 0.3 });
  whoosh(f.t, Math.min(0.7, 0.3 + f.dur), { vol: 0.14 + 0.28 * clamp(f.amp, 0, 1), fc0: 180, fc1: 4200, q: 1.1, sw: 0.8 });
  if (f.amp >= 0.5) bell(f.t + 0.04, 1046, { vol: 0.07, tau: 0.35, dur: 1.1, pan: 0.1 });
}

// ---------- 8. Penutup: gong lembut kartu akhir ----------
{
  const te = Math.max(0, DUR - 3.0);
  bell(te, n('D4'), { vol: 0.11, tau: 0.6, dur: 2.0, ratio: 1.5, mix: 0.25, ratio2: 3.0, mix2: 0.1 });
  bell(te + 0.25, n('A4'), { vol: 0.055, tau: 0.45, dur: 1.5, pan: 0.2 });
  bell(te + 0.5, n('D5'), { vol: 0.045, tau: 0.4, dur: 1.2, pan: -0.2 });
  whoosh(DUR - 0.45, 0.4, { vol: 0.12, fc0: 1800, fc1: 240, shape: 'out' });
}

// =====================================================================
// MASTER + TULIS WAV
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
fs.mkdirSync(path.dirname(outPath), { recursive: true }); fs.writeFileSync(outPath, out);
let sum = 0; for (let i = 0; i < N; i++) sum += L[i] * L[i] + R[i] * R[i];
const rms = Math.sqrt(sum / (2 * N));
console.log('audio:', outPath, (out.length / 1048576).toFixed(2) + ' MB', 'dur', DUR + 's', 'peak', peak.toFixed(3), 'norm', norm.toFixed(2), 'rms', rms.toFixed(3));
