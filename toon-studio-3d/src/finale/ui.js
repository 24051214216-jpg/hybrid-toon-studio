// src/finale/ui.js — overlay 2D sinematik: prompt bar bergaya IDE, karaoke caption, stempel komik,
// gauge "PEDAS", hujan/bara, kaca jamu, kartu judul & kartu akhir.
import { clamp, lerp, smooth, hash, m4, DEG } from './math.js';
import { RW as W, RH as H } from './world.js';
import { PROMPTS, DIALOGUE, SPEAKERS, STAMPS, FLASHES, SHOTS, DURATION, META } from './script.js';

const DUR = META.durasi || DURATION;
const IS_JAMU = (META.preset === 'jamu') || (!META.preset && META.judul === 'JAMU LEVEL 5');
const TITLE = META.judul || 'Tanpa Judul';
const splitTitle = (text, maxChars = 15) => {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1 || text.length <= maxChars) return [String(text).trim()];
  let best = 1, diff = 1e9;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ').length, b = words.slice(i).join(' ').length;
    const d = Math.abs(a - b);
    if (d < diff) { diff = d; best = i; }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
};

const TAU = Math.PI * 2;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const es = (t, a, b) => smooth(seg(t, a, b));
const rgba = (hex, a) => {
  const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const easeOutCubic = x => 1 - Math.pow(1 - clamp(x), 3);
const easeOutBack = x => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// ============================== PROYEKSI DUNIA → LAYAR ==============================
export function project(cam, p) {
  const view = m4.lookAt(cam.eye, cam.target, [0, 1, 0]);
  const proj = m4.persp(cam.fov * DEG, W / H, 0.08, 140);
  const vp = m4.mul(proj, view);
  const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
  const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
  const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  if (w <= 0.01) return { x: 0, y: 0, pxPerM: 0, ok: false };
  const nx = x / w, ny = y / w;
  return { x: (nx * 0.5 + 0.5) * W, y: (1 - (ny * 0.5 + 0.5)) * H, pxPerM: (H * 0.5) / (Math.tan(cam.fov * DEG / 2) * w), ok: true };
}

// ============================== ATMOSFER ==============================
function drawRain(ctx, t, amt) {
  if (amt <= 0.02) return;
  ctx.save(); ctx.lineCap = 'round';
  const wind = -120;
  for (let layer = 0; layer < 2; layer++) {
    const n = layer === 0 ? 74 : 36, sp = layer === 0 ? 1750 : 2500, len = layer === 0 ? 62 : 118, lw = layer === 0 ? 2 : 3.6, al = layer === 0 ? 0.20 : 0.13;
    for (let i = 0; i < n; i++) {
      const h1 = hash(i * 12.9898 + layer * 3.7), h2 = hash(i * 78.233 + layer * 9.1), h3 = hash(i * 39.425 + layer);
      const speed = sp * (0.75 + h3 * 0.5);
      const y = ((h2 * (H + 260) + t * speed) % (H + 260)) - 130;
      const x = ((h1 * (W + 320) + t * wind * (0.6 + h3 * 0.5)) % (W + 320) + (W + 320)) % (W + 320) - 160;
      const l = len * (0.7 + h3 * 0.7);
      ctx.strokeStyle = rgba('#bcd8ff', al * amt * (0.6 + h3 * 0.6)); ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + wind * 0.055 * (l / 80), y + l); ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEmberOverlay(ctx, t, amt) {
  if (amt <= 0.02) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 80; i++) {
    const h1 = hash(i * 5.13), h2 = hash(i * 9.77), h3 = hash(i * 3.31), h4 = hash(i * 7.77);
    const sp = 0.10 + h3 * 0.22, ph = (h2 + t * sp) % 1;
    const y = H + 60 - ph * (H + 120);
    const x = h1 * W + Math.sin(t * (0.8 + h4) + i) * 64 + Math.sin(ph * 9 + i) * 24;
    const r = 2 + h4 * 7;
    const a = Math.sin(Math.PI * ph) * (0.55 + 0.45 * Math.sin(t * 13 + i * 2)) * amt;
    const col = i % 3 === 0 ? '#ffe08a' : i % 3 === 1 ? '#ff8a2a' : '#ff5a1e';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.55)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawFlash(ctx, t) {
  for (const f of FLASHES) {
    if (t < f.t) continue;
    const u = (t - f.t) / f.dur; if (u > 1.7) continue;
    const a = clamp(f.amp * Math.exp(-u * 3.1) + (u < 0.12 ? f.amp * 0.35 : 0), 0, 0.95);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(540, 820, 40, 540, 820, 1250);
    g.addColorStop(0, `rgba(${f.col.map(c => Math.round(c * 255)).join(',')},${a})`);
    g.addColorStop(0.55, `rgba(${f.col.map(c => Math.round(c * 255)).join(',')},${a * 0.55})`);
    g.addColorStop(1, `rgba(${f.col.map(c => Math.round(c * 255)).join(',')},${a * 0.12})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
}

// ============================== STAMPEL KOMIK ==============================
function drawSpeedLines(ctx, cx, cy, u, col, strength) {
  if (u >= 1 || u < 0) return;
  const a = (1 - u) * 0.8 * strength, inner = 340 + 180 * u, outer = 1350;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const ang = (i / 46) * TAU + hash(i * 3.1) * 0.10;
    const r0 = inner * (0.82 + 0.36 * hash(i * 5.3)), wdt = 3 + 9 * hash(i * 7.7);
    ctx.globalAlpha = a * (0.35 + 0.65 * hash(i * 11.3));
    ctx.lineWidth = wdt;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 1.25);
    ctx.lineTo(cx + Math.cos(ang) * outer, cy + Math.sin(ang) * outer * 1.25); ctx.stroke();
  }
  ctx.restore();
}

function drawStamp(ctx, t, s) {
  const lt = t - s.t; if (lt < 0 || lt > s.life) return;
  const [c1, c2] = s.cols, burst = s.burst || c1, life = s.life;
  // ledakan garis
  if (lt < 0.42) {
    const u = lt / 0.42, R = (s.big ? 300 : 220) + (s.big ? 460 : 360) * easeOutCubic(u);
    ctx.save(); ctx.translate(s.x, s.y); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - u) * 0.92; ctx.strokeStyle = burst; ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + hash(i * 1.3) * 0.22, r1 = R * (0.68 + hash(i * 3) * 0.28), r2 = r1 + 60 + hash(i * 7) * (s.big ? 190 : 130);
      ctx.lineWidth = 8 + hash(i * 5) * (s.big ? 14 : 9);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.stroke();
    }
    ctx.restore();
  }
  const kIn = easeOutBack(clamp(lt / 0.2));
  const fade = clamp((life - lt) / 0.28);
  const sc = lerp(2.2, 1, kIn) * (1 + 0.035 * Math.sin(lt * 26));
  ctx.save(); ctx.translate(s.x, s.y - (1 - clamp(lt / 0.25)) * -18); ctx.rotate(s.rot); ctx.scale(sc, sc); ctx.globalAlpha = clamp(lt / 0.05) * fade;
  ctx.font = `900 ${s.size}px "Arial Black", Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  // bayangan gelap
  ctx.fillStyle = 'rgba(20,4,4,0.55)'; ctx.fillText(s.text, 8, 12);
  ctx.shadowColor = rgba(burst, 0.9); ctx.shadowBlur = 46;
  ctx.strokeStyle = '#2a0a08'; ctx.lineWidth = s.size * 0.16; ctx.strokeText(s.text, 0, 0);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = s.size * 0.055; ctx.strokeText(s.text, 0, 0);
  const g = ctx.createLinearGradient(0, -s.size * 0.52, 0, s.size * 0.45); g.addColorStop(0, c1); g.addColorStop(0.55, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillText(s.text, 0, 0);
  ctx.restore();
}

// ============================== KACA JAMU (proyeksi dunia) ==============================
function drawGlass(ctx, t, state) {
  if (!IS_JAMU) return;
  if (t < 11.28 || t > 12.95) return;
  const cam = state.camera, b = state.focus.bibo;
  const view = m4.lookAt(cam.eye, cam.target, [0, 1, 0]);
  const right = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]];
  const raise = es(t, 11.35, 11.86) * (1 - es(t, 12.45, 12.92));
  const sip = es(t, 11.92, 12.30) * (1 - es(t, 12.36, 12.62));
  // posisi mulut Bibo di dunia: sprite 1024 px, pivot kaki di y=940; mulut di kanvas (512, 526) → 0.4043 * scale
  const mouthY = 0.4043 * b.scale;
  const ox = lerp(lerp(0.24, 0.145, raise), 0.097, sip);
  const oy = lerp(lerp(-0.30, -0.06, raise), -0.04, sip) + 0.012 * Math.sin(t * 4.0);
  const mouth = [b.x + right[0] * ox + up[0] * oy, b.y + mouthY + right[1] * ox + up[1] * oy, b.z + right[2] * ox + up[2] * oy];
  const pr = project(cam, mouth);
  if (!pr.ok) return;
  const S = pr.pxPerM * 0.19; // tinggi gelas ~ 19 cm di dunia
  ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(-0.10 - 1.05 * sip); ctx.globalAlpha = clamp((t - 11.28) / 0.15) * clamp((12.95 - t) / 0.2);
  const gw = S * 0.62, gh = S;
  // glow hangat
  const gl = ctx.createRadialGradient(0, 0, 4, 0, 0, S * 1.5);
  gl.addColorStop(0, `rgba(255,150,50,${0.30 + 0.15 * Math.sin(t * 9)})`); gl.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, S * 1.5, 0, TAU); ctx.fill();
  // badan gelas (trapezoid)
  ctx.beginPath(); ctx.moveTo(-gw * 0.50, -gh * 0.5); ctx.lineTo(gw * 0.50, -gh * 0.5); ctx.lineTo(gw * 0.39, gh * 0.5); ctx.quadraticCurveTo(0, gh * 0.56, -gw * 0.39, gh * 0.5); ctx.closePath();
  ctx.fillStyle = 'rgba(210,238,255,0.20)'; ctx.fill();
  // isi jamu (menyusut saat diseruput)
  const fill = lerp(0.78, 0.34, clamp(sip * 1.15));
  ctx.save(); ctx.clip();
  const y0 = gh * 0.5 - (gh * fill);
  const jg = ctx.createLinearGradient(0, gh * 0.5, 0, y0);
  jg.addColorStop(0, '#c21f0a'); jg.addColorStop(0.55, '#ff6a12'); jg.addColorStop(1, '#ffd24a');
  ctx.fillStyle = jg; ctx.fillRect(-gw * 0.6, y0, gw * 1.2, gh * fill + 4);
  ctx.fillStyle = 'rgba(255,240,180,0.75)'; ctx.fillRect(-gw * 0.6, y0, gw * 1.2, 4);
  ctx.restore();
  // kilau & bibir gelas
  ctx.lineWidth = 5; ctx.strokeStyle = '#eaf7ff'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-gw * 0.50, -gh * 0.5); ctx.lineTo(gw * 0.50, -gh * 0.5); ctx.lineTo(gw * 0.39, gh * 0.5); ctx.quadraticCurveTo(0, gh * 0.56, -gw * 0.39, gh * 0.5); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -gh * 0.5, gw * 0.5, gh * 0.075, 0, 0, TAU); ctx.fillStyle = 'rgba(255,215,150,0.35)'; ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-gw * 0.34, -gh * 0.34); ctx.lineTo(-gw * 0.29, gh * 0.30); ctx.stroke();
  // hiasan cabai kecil
  ctx.fillStyle = '#e8391e'; ctx.strokeStyle = '#5a0c08'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(gw * 0.12, -gh * 0.56, gw * 0.16, gh * 0.055, -0.35, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ============================== KARTU JUDUL & AKHIR ==============================
function drawChili(ctx, x, y, s, ang = -0.5, col = '#ff4a20') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-8, -24); ctx.bezierCurveTo(24, -34, 42, 2, 16, 46); ctx.bezierCurveTo(6, 28, 2, 0, -14, -10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a0c08'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = '#7ed957'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5, -24); ctx.quadraticCurveTo(3, -44, 17, -42); ctx.stroke();
  ctx.restore();
}

function drawTitleCard(ctx, t) {
  if (t > 2.55) return;
  const aIn = clamp(t / 0.3), fade = 1 - smooth(seg(t, 1.72, 2.45));
  const a = aIn * fade; if (a <= 0.002) return;
  ctx.save(); ctx.globalAlpha = a;
  // selubung gelap
  const g = ctx.createRadialGradient(540, 850, 80, 540, 850, 1150);
  g.addColorStop(0, 'rgba(5,7,16,0.62)'); g.addColorStop(0.6, 'rgba(3,5,12,0.82)'); g.addColorStop(1, 'rgba(1,2,6,0.93)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // konten
  const pop = easeOutBack(clamp((t - 0.18) / 0.55));
  const rise = (1 - easeOutCubic(clamp((t - 0.12) / 0.55))) * 40;
  ctx.translate(540, 862); ctx.scale(lerp(1.10, 1.0, clamp((t - 0.15) / 0.6)), lerp(1.10, 1.0, clamp((t - 0.15) / 0.6))); ctx.translate(-540, -862);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // label atas
  ctx.save(); ctx.globalAlpha = a * clamp((t - 0.25) / 0.4); ctx.font = '700 26px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillStyle = '#ffd9a0';
  try { ctx.letterSpacing = '7px'; } catch {}
  ctx.fillText('HYBRID TOON STUDIO MEMPERSEMBAHKAN', 540, 660 + rise);
  ctx.restore();
  // garis hias
  ctx.save(); ctx.globalAlpha = a * 0.7; ctx.strokeStyle = '#ffb86b'; ctx.lineWidth = 3;
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(540 + sx * 150, 704 + rise); ctx.lineTo(540 + sx * 390, 704 + rise); ctx.stroke(); }
  ctx.fillStyle = '#ffcf8a'; ctx.beginPath(); ctx.arc(540, 704 + rise, 6, 0, TAU); ctx.fill();
  ctx.restore();
  // JAMU
  const yJ = 800 + rise;
  ctx.save(); ctx.translate(540, yJ); ctx.scale(pop, pop);
  ctx.font = '900 168px "Arial Black", Impact, sans-serif'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText('JAMU', 8, 12);
  ctx.shadowColor = 'rgba(255,150,40,0.75)'; ctx.shadowBlur = 40;
  ctx.strokeStyle = '#2a0a06'; ctx.lineWidth = 26; ctx.strokeText('JAMU', 0, 0);
  ctx.shadowBlur = 0; ctx.strokeStyle = '#fff0c8'; ctx.lineWidth = 8; ctx.strokeText('JAMU', 0, 0);
  const gj = ctx.createLinearGradient(0, -80, 0, 80); gj.addColorStop(0, '#fff2a8'); gj.addColorStop(0.5, '#ffb21f'); gj.addColorStop(1, '#ff6a12');
  ctx.fillStyle = gj; ctx.fillText('JAMU', 0, 0);
  ctx.restore();
  // LEVEL 5
  const yL = 985 + rise;
  ctx.save(); ctx.translate(540, yL); ctx.scale(pop, pop); ctx.rotate(-0.03);
  ctx.font = '900 205px "Arial Black", Impact, sans-serif'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText('LEVEL 5', 9, 13);
  ctx.shadowColor = 'rgba(255,70,20,0.9)'; ctx.shadowBlur = 44;
  ctx.strokeStyle = '#260604'; ctx.lineWidth = 30; ctx.strokeText('LEVEL 5', 0, 0);
  ctx.shadowBlur = 0; ctx.strokeStyle = '#ffe9c0'; ctx.lineWidth = 9; ctx.strokeText('LEVEL 5', 0, 0);
  const gl = ctx.createLinearGradient(0, -95, 0, 95); gl.addColorStop(0, '#ffd24a'); gl.addColorStop(0.45, '#ff7a1a'); gl.addColorStop(1, '#e3280f');
  ctx.fillStyle = gl; ctx.fillText('LEVEL 5', 0, 0);
  ctx.restore();
  // cabai kiri-kanan
  drawChili(ctx, 190, 980 + rise, 3.4, -0.55, '#ff4a20'); drawChili(ctx, 890, 980 + rise, 3.4, 0.55 + Math.PI, '#ff4a20');
  // subjudul
  ctx.save(); ctx.globalAlpha = a * clamp((t - 0.55) / 0.45);
  ctx.font = '700 42px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillStyle = '#ffe7c0';
  ctx.fillText('Gang Kelinci  •  21.47', 540, 1130 + rise * 0.5);
  ctx.font = '600 28px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.fillStyle = '#e0b48a';
  try { ctx.letterSpacing = '3px'; } catch {}
  ctx.fillText('EDISI SINEMATIK 3D  ·  9:16  ·  30 FPS', 540, 1182 + rise * 0.5);
  ctx.restore();
  ctx.restore();
}

function drawEndCard(ctx, t) {
  if (t < 43.10) return;
  const a = smooth(seg(t, 43.10, 43.72)), black = smooth(seg(t, 45.45, 46.05));
  ctx.save();
  const g = ctx.createRadialGradient(540, 900, 60, 540, 900, 1150);
  g.addColorStop(0, `rgba(8,10,20,${0.80 * a})`); g.addColorStop(0.6, `rgba(4,6,14,${0.90 * a})`); g.addColorStop(1, `rgba(1,2,6,${0.96 * a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const up = (1 - easeOutCubic(seg(t, 43.10, 43.85))) * 36;
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 26px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffd9a0';
  try { ctx.letterSpacing = '8px'; } catch {}
  ctx.fillText('T A M A T', 540, 640 + up);
  try { ctx.letterSpacing = '0px'; } catch {}
  const fit = (text, weight, size, maxW) => {
    for (let s = size; s > 12; s--) { ctx.font = `${weight} ${s}px "Trebuchet MS", sans-serif`; if (ctx.measureText(text).width <= maxW) break; }
  };
  // judul
  ctx.save(); ctx.translate(540, 770 + up); ctx.rotate(-0.02);
  ctx.font = '900 118px "Arial Black", Impact, sans-serif'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#260604'; ctx.lineWidth = 20; ctx.strokeText('JAMU LEVEL 5', 0, 0);
  ctx.strokeStyle = '#ffe9c0'; ctx.lineWidth = 5; ctx.strokeText('JAMU LEVEL 5', 0, 0);
  const gj = ctx.createLinearGradient(0, -60, 0, 60); gj.addColorStop(0, '#fff0a0'); gj.addColorStop(0.5, '#ffa41f'); gj.addColorStop(1, '#ff4d14');
  ctx.fillStyle = gj; ctx.fillText('JAMU LEVEL 5', 0, 0);
  ctx.restore();
  ctx.font = '700 38px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffe7c0'; ctx.fillText('Gang Kelinci  •  21.47', 540, 880 + up);
  // garis pemisah
  ctx.strokeStyle = 'rgba(255,190,120,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(240, 936 + up); ctx.lineTo(840, 936 + up); ctx.stroke();
  ctx.fillStyle = '#ffcf9a';
  fit('Hybrid Toon Studio · Edisi Sinematik 3D', 700, 34, 980);
  ctx.fillText('Hybrid Toon Studio · Edisi Sinematik 3D', 540, 996 + up);
  ctx.fillStyle = '#d9cdbf';
  fit('11 fitur render WebGL2  ·  9:16  ·  30 fps  ·  46 detik', 600, 27, 980);
  ctx.fillText('11 fitur render WebGL2  ·  9:16  ·  30 fps  ·  46 detik', 540, 1050 + up);
  ctx.fillStyle = '#bfb4a8';
  fit('Mbok Sari · Bibo · Mochi · Tika · Dul · Kiki', 600, 25, 980);
  ctx.fillText('Mbok Sari · Bibo · Mochi · Tika · Dul · Kiki', 540, 1140 + up);
  fit('Bayu · Tari · Galih · Pak Roti · Jarot', 600, 25, 980);
  ctx.fillText('Bayu · Tari · Galih · Pak Roti · Jarot', 540, 1180 + up);
  ctx.fillStyle = '#ffe0b8';
  fit('“Besok buka lagi?”  —  “Buka. Namanya juga bisnis.”', 'italic 600', 30, 980);
  ctx.fillText('“Besok buka lagi?”  —  “Buka. Namanya juga bisnis.”', 540, 1272 + up);
  ctx.fillStyle = '#9fb0c8';
  try { ctx.letterSpacing = '4px'; } catch {}
  fit('TANPA SUARA MANUSIA · CERITA LEWAT PROMPT & CAPTION', 700, 22, 1000);
  ctx.fillText('TANPA SUARA MANUSIA · CERITA LEWAT PROMPT & CAPTION', 540, 1332 + up);
  ctx.restore();
  if (black > 0.001) { ctx.save(); ctx.fillStyle = `rgba(0,0,0,${black})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
}

// ============================== KARTU JUDUL & AKHIR GENERIK (naskah apa pun) ==============================
function fitFont(ctx, text, weight, size, maxW, family = '"Trebuchet MS", sans-serif') {
  for (let s = Math.round(size); s > 12; s--) {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxW) return s;
  }
  ctx.font = `${weight} 12px ${family}`;
  return 12;
}

function drawTitleCardGeneric(ctx, t) {
  const tEnd = Math.min(2.9, Math.max(1.5, (SHOTS[0]?.t1 || 3) * 0.6 + 0.6));
  if (t > tEnd) return;
  const aIn = clamp(t / 0.3), fade = 1 - smooth(seg(t, Math.max(0.9, tEnd - 0.55), tEnd));
  const a = aIn * fade; if (a <= 0.002) return;
  ctx.save(); ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(540, 850, 80, 540, 850, 1150);
  g.addColorStop(0, 'rgba(5,7,16,0.62)'); g.addColorStop(0.6, 'rgba(3,5,12,0.82)'); g.addColorStop(1, 'rgba(1,2,6,0.93)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const pop = easeOutBack(clamp((t - 0.18) / 0.55));
  const rise = (1 - easeOutCubic(clamp((t - 0.12) / 0.55))) * 40;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.globalAlpha = a * clamp((t - 0.25) / 0.4);
  ctx.font = '700 26px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffd9a0';
  try { ctx.letterSpacing = '7px'; } catch {}
  ctx.fillText('HYBRID TOON STUDIO MEMPERSEMBAHKAN', 540, 636 + rise);
  ctx.restore();
  ctx.save(); ctx.globalAlpha = a * 0.7; ctx.strokeStyle = '#ffb86b'; ctx.lineWidth = 3;
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(540 + sx * 150, 678 + rise); ctx.lineTo(540 + sx * 390, 678 + rise); ctx.stroke(); }
  ctx.fillStyle = '#ffcf8a'; ctx.beginPath(); ctx.arc(540, 678 + rise, 6, 0, TAU); ctx.fill();
  ctx.restore();
  const lines = splitTitle(TITLE, 15);
  ctx.save(); ctx.translate(540, 860); ctx.scale(pop, pop); ctx.translate(-540, -860);
  const ys = lines.length === 1 ? [885] : [785, 955];
  lines.forEach((ln, i) => {
    const startSize = lines.length === 1 ? 168 : 140;
    const size = fitFont(ctx, ln, 900, startSize, 900, '"Arial Black", Impact, sans-serif');
    const y = ys[i] + rise;
    ctx.save(); ctx.translate(540, y); if (lines.length > 1 && i === lines.length - 1) ctx.rotate(-0.02);
    ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`; ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillText(ln, 8, 12);
    ctx.shadowColor = 'rgba(255,150,40,0.75)'; ctx.shadowBlur = 40;
    ctx.strokeStyle = '#2a0a06'; ctx.lineWidth = Math.max(12, size * 0.15); ctx.strokeText(ln, 0, 0);
    ctx.shadowBlur = 0; ctx.strokeStyle = '#fff0c8'; ctx.lineWidth = Math.max(4, size * 0.048); ctx.strokeText(ln, 0, 0);
    const gj = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
    gj.addColorStop(0, '#fff2a8'); gj.addColorStop(0.5, '#ffb21f'); gj.addColorStop(1, '#ff6a12');
    ctx.fillStyle = gj; ctx.fillText(ln, 0, 0);
    ctx.restore();
  });
  ctx.restore();
  ctx.save(); ctx.globalAlpha = a * clamp((t - 0.5) / 0.45);
  const sub = META.subjudul || META.tagline || '';
  if (sub) {
    fitFont(ctx, sub, 700, 42, 940);
    ctx.fillStyle = '#ffe7c0'; ctx.fillText(sub, 540, 1146 + rise * 0.5);
  }
  ctx.font = '600 28px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#e0b48a';
  try { ctx.letterSpacing = '3px'; } catch {}
  ctx.fillText(`EDISI SINEMATIK 3D  ·  9:16  ·  ${META.fps || 30} FPS`, 540, 1204 + rise * 0.5);
  try { ctx.letterSpacing = '0px'; } catch {}
  ctx.restore();
  ctx.restore();
}

// Kartu akhir generik: berdurasi adaptif supaya dialog shot terakhir tidak tertutup semua.
export function genericEndCardStart(dur = DUR, dlg = DIALOGUE, pr = PROMPTS, st = STAMPS, fl = FLASHES) {
  let last = 0;
  for (const p of pr) last = Math.max(last, p.fade || 0);
  for (const d of dlg) last = Math.max(last, d.end || 0);
  for (const s of st) last = Math.max(last, (s.t || 0) + (s.life || 1));
  for (const f of fl) last = Math.max(last, (f.t || 0) + (f.dur || 0.35));
  const cardMin = Math.min(2.0, Math.max(1.2, dur * 0.14));
  const cardMax = Math.min(3.35, Math.max(2.0, dur * 0.22));
  return Math.max(0, Math.min(dur - cardMin, Math.max(dur - cardMax, last + 0.12)));
}

function drawEndCardGeneric(ctx, t) {
  const tStart = genericEndCardStart(), cardLen = Math.max(0.5, DUR - tStart);
  const tFull = tStart + Math.min(0.5, cardLen * 0.3);
  if (t < tStart) return;
  const a = smooth(seg(t, tStart, tFull));
  const blackStart = Math.max(tFull + 0.1, DUR - Math.min(0.55, cardLen * 0.28));
  const black = smooth(seg(t, blackStart, DUR - 0.08));
  ctx.save();
  const g = ctx.createRadialGradient(540, 900, 60, 540, 900, 1150);
  g.addColorStop(0, `rgba(8,10,20,${0.80 * a})`); g.addColorStop(0.6, `rgba(4,6,14,${0.90 * a})`); g.addColorStop(1, `rgba(1,2,6,${0.96 * a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const up = (1 - easeOutCubic(seg(t, tStart, tFull + 0.1))) * 36;
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 26px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#ffd9a0';
  try { ctx.letterSpacing = '8px'; } catch {}
  ctx.fillText('T A M A T', 540, 616 + up);
  try { ctx.letterSpacing = '0px'; } catch {}
  const fit = (text, weight, size, maxW) => fitFont(ctx, text, weight, size, maxW);
  const lines = splitTitle(TITLE, 16);
  const ys = lines.length === 1 ? [772] : [738, 852];
  lines.forEach((ln, i) => {
    const startSize = lines.length === 1 ? 118 : 96;
    const size = fitFont(ctx, ln, 900, startSize, 940, '"Arial Black", Impact, sans-serif');
    ctx.save(); ctx.translate(540, ys[i] + up); ctx.rotate(-0.02);
    ctx.font = `900 ${size}px "Arial Black", Impact, sans-serif`; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#260604'; ctx.lineWidth = Math.max(10, size * 0.16); ctx.strokeText(ln, 0, 0);
    ctx.strokeStyle = '#ffe9c0'; ctx.lineWidth = Math.max(3, size * 0.045); ctx.strokeText(ln, 0, 0);
    const gj = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
    gj.addColorStop(0, '#fff0a0'); gj.addColorStop(0.5, '#ffa41f'); gj.addColorStop(1, '#ff4d14');
    ctx.fillStyle = gj; ctx.fillText(ln, 0, 0);
    ctx.restore();
  });
  let cursor = lines.length === 1 ? 862 : 946;
  const sub = META.subjudul || '';
  if (sub) { fit(sub, 700, 38, 940); ctx.fillStyle = '#ffe7c0'; ctx.fillText(sub, 540, cursor + up); cursor += 54; }
  const lineY = cursor + 8;
  ctx.strokeStyle = 'rgba(255,190,120,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(240, lineY + up); ctx.lineTo(840, lineY + up); ctx.stroke();
  cursor = lineY + 58;
  ctx.fillStyle = '#ffcf9a'; fit('Hybrid Toon Studio · Edisi Sinematik 3D', 700, 34, 980); ctx.fillText('Hybrid Toon Studio · Edisi Sinematik 3D', 540, cursor + up);
  cursor += 54;
  ctx.fillStyle = '#d9cdbf';
  const spec = `11 fitur render WebGL2  ·  9:16  ·  ${META.fps || 30} fps  ·  ${Math.round(DUR)} detik`;
  fit(spec, 600, 27, 980); ctx.fillText(spec, 540, cursor + up);
  cursor += 66;
  // daftar pemain dari SPEAKERS (dibungkus maks 2 baris)
  const names = Object.values(SPEAKERS).map(s => s.name).join(' · ');
  if (names) {
    ctx.fillStyle = '#bfb4a8'; ctx.font = '600 25px "Trebuchet MS", sans-serif';
    const rows = []; let cur = '';
    for (const w of names.split(' ')) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > 980 && cur) { rows.push(cur); cur = w; } else cur = test;
    }
    if (cur) rows.push(cur);
    rows.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, 540, cursor + i * 40 + up));
    cursor += Math.min(2, rows.length) * 40 + 26;
  }
  const tagline = META.tagline || '';
  if (tagline) {
    const line = /^["“']/.test(tagline) ? tagline : `“${tagline}”`;
    fit(line, 'italic 600', 30, 980); ctx.fillStyle = '#ffe0b8'; ctx.fillText(line, 540, cursor + up);
    cursor += 58;
  }
  ctx.fillStyle = '#9fb0c8';
  try { ctx.letterSpacing = '4px'; } catch {}
  fit('TANPA SUARA MANUSIA · CERITA LEWAT PROMPT & CAPTION', 700, 22, 1000);
  ctx.fillText('TANPA SUARA MANUSIA · CERITA LEWAT PROMPT & CAPTION', 540, Math.min(cursor + 10, 1420) + up);
  try { ctx.letterSpacing = '0px'; } catch {}
  ctx.restore();
  if (black > 0.001) { ctx.save(); ctx.fillStyle = `rgba(0,0,0,${black})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
}

// ============================== PROMPT BAR ==============================
function tokenizePrompt(txt) {
  const out = []; let i = 0;
  const isWord = c => /[A-Za-z0-9_]/.test(c);
  while (i < txt.length) {
    const c = txt[i];
    if (c === '"' || c === "'") {
      let j = i + 1; while (j < txt.length && txt[j] !== c) j++;
      if (j < txt.length) j++;
      out.push([txt.slice(i, j), '#ffd166']); i = j;
    } else if (/[0-9]/.test(c)) {
      let j = i + 1; while (j < txt.length && /[0-9.]/.test(txt[j])) j++;
      out.push([txt.slice(i, j), '#ff9a5c']); i = j;
    } else if (/[A-Za-z_]/.test(c)) {
      let j = i + 1; while (j < txt.length && isWord(txt[j])) j++;
      const word = txt.slice(i, j); let col = '#cfe0f5';
      let k = j; while (k < txt.length && txt[k] === ' ') k++;
      if (txt[k] === '(') col = '#79e0ff'; else if (i > 0 && txt[i - 1] === '.') col = '#ffd27a';
      out.push([word, col]); i = j;
    } else {
      const col = (c === '=' || c === ')' || c === '(' || c === ',' || c === '.') ? '#9fb0c8' : '#c8d4e6';
      out.push([c, col]); i++;
    }
  }
  return out;
}

function drawPromptBar(ctx, t) {
  let p = null;
  for (const q of PROMPTS) if (t >= q.t0 - 0.14 && t <= q.fade + 0.22) p = q;
  if (!p) return;
  const aIn = clamp((t - (p.t0 - 0.14)) / 0.16), aOut = clamp((p.fade + 0.22 - t) / 0.22), a = Math.min(aIn, aOut);
  const x = 54, w = 972, h = 92, y = 92 - (1 - easeOutCubic(aIn)) * 24;
  const sent = t >= p.send, since = t - p.send;
  ctx.save(); ctx.globalAlpha = a;
  // panel kaca gelap
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  ctx.fillStyle = 'rgba(9,13,24,0.80)'; rr(ctx, x, y, w, h, 28); ctx.fill(); ctx.restore();
  ctx.strokeStyle = sent && since < 0.5 ? rgba('#ffb24a', 0.95) : 'rgba(255,255,255,0.14)'; ctx.lineWidth = sent && since < 0.6 ? 4 : 2; rr(ctx, x, y, w, h, 28); ctx.stroke();
  if (sent && since < 0.6) { ctx.strokeStyle = rgba('#ffb24a', (1 - since / 0.6) * 0.55); ctx.lineWidth = 10 + since * 30; rr(ctx, x - 8 * since * 2, y - 8 * since * 2, w + 32 * since * 2, h + 32 * since * 2, 28 + 16 * since * 2); ctx.stroke(); }
  // gradien halus di dalam panel
  const ig = ctx.createLinearGradient(0, y, 0, y + h); ig.addColorStop(0, 'rgba(255,255,255,0.07)'); ig.addColorStop(0.5, 'rgba(255,255,255,0.0)'); ig.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = ig; rr(ctx, x + 2, y + 2, w - 4, h - 4, 26); ctx.fill();
  // prompt glyph
  ctx.font = '800 44px Consolas, "Cascadia Mono", monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff9a3d'; ctx.fillText('›', x + 28, y + 48);
  // teks perintah
  const tx = x + 74, ty = y + 49;
  ctx.font = '700 31px Consolas, "Cascadia Mono", monospace';
  const n = sent ? p.txt.length : Math.floor(clamp((t - p.t0) / Math.max(0.01, p.t1 - p.t0)) * p.txt.length);
  const shown = p.txt.slice(0, n);
  let cx = tx;
  for (const [tok, col] of tokenizePrompt(shown)) { ctx.fillStyle = col; ctx.fillText(tok, cx, ty); cx += ctx.measureText(tok).width; }
  if (!sent && t < p.t0 && !shown) {
    ctx.fillStyle = 'rgba(190,204,226,0.5)'; ctx.fillText('tulis perintah…', tx, ty);
  }
  // kursor berkedip
  if (!sent && t >= p.t0 - 0.06) {
    const blink = (Math.floor(t * 6.5) % 2 === 0) ? 1 : 0.2;
    ctx.globalAlpha = a * blink; ctx.fillStyle = '#ffb24a'; ctx.fillRect(cx + 4, ty - 19, 5, 38); ctx.globalAlpha = a;
  }
  // tombol enter / kirim
  const bx = x + w - 58, by = y + h / 2;
  if (!sent) {
    const ready = n >= p.txt.length;
    ctx.fillStyle = ready ? '#ff8a2a' : 'rgba(120,134,160,0.55)'; ctx.beginPath(); ctx.arc(bx, by, 29, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(bx, by + 12); ctx.lineTo(bx, by - 12); ctx.moveTo(bx - 11, by - 1); ctx.lineTo(bx, by - 12); ctx.lineTo(bx + 11, by - 1); ctx.stroke();
    ctx.font = '700 19px Consolas, monospace'; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.textAlign = 'right'; ctx.fillText('ENTER ⏎', bx - 42, by + 1);
  } else {
    const pop = 1 + 0.25 * Math.exp(-since * 14);
    ctx.save(); ctx.translate(bx, by); ctx.scale(pop, pop);
    ctx.fillStyle = '#2fce8f'; ctx.beginPath(); ctx.arc(0, 0, 29, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#06231a'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-12, 1); ctx.lineTo(-3, 10); ctx.lineTo(13, -9); ctx.stroke();
    ctx.restore();
    if (since < 0.5) { ctx.strokeStyle = rgba('#3ddc97', 1 - since / 0.5); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(bx, by, 29 + since * 48, 0, TAU); ctx.stroke(); }
    // badge ENTER yang berkedip saat dikirim
    const fa = 1 - clamp(since / 0.55);
    if (fa > 0.01) {
      ctx.save(); ctx.globalAlpha = a * fa; ctx.fillStyle = '#fff2d6'; rr(ctx, bx - 142, y + 22, 92, 44, 12); ctx.fill();
      ctx.font = '800 22px Consolas, monospace'; ctx.fillStyle = '#3a2408'; ctx.textAlign = 'center'; ctx.fillText('ENTER', bx - 96, y + 46); ctx.restore();
    }
  }
  // baris hasil setelah dikirim (lewati bila hasil= kosong)
  if (sent && p.out) {
    const oa = clamp((t - p.send - 0.08) / 0.18) * aOut;
    if (oa > 0.004) {
      ctx.globalAlpha = oa;
      ctx.font = '700 24px Consolas, "Cascadia Mono", monospace'; ctx.textAlign = 'left';
      const msg = '↳ ' + p.out; const tw = ctx.measureText(msg).width;
      ctx.fillStyle = 'rgba(8,12,22,0.64)'; rr(ctx, tx - 8, y + h + 10, tw + 30, 42, 14); ctx.fill();
      ctx.fillStyle = '#ffd9a8'; ctx.fillText(msg, tx + 6, y + h + 32);
      ctx.fillStyle = '#3ddc97'; ctx.beginPath(); ctx.arc(tx - 8 + tw + 4, y + h + 31, 6, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

// ============================== GAUGE PEDAS ==============================
function drawGauge(ctx, t, state) {
  const gOut = IS_JAMU ? 42.4 : Math.max(0.5, DUR - 1.2);
  const a = clamp((t - 2.2) / 0.5) * (1 - smooth(seg(t, gOut, gOut + 0.5))); if (a <= 0.003) return;
  ctx.save(); ctx.globalAlpha = a * 0.96;
  const x = 54, y = 254;
  // pill kiri
  ctx.fillStyle = 'rgba(9,13,24,0.62)'; rr(ctx, x, y, 372, 48, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2; rr(ctx, x, y, 372, 48, 24); ctx.stroke();
  const label = IS_JAMU ? 'PEDAS' : (META.gauge || 'ENERGI');
  let fs = 22, ls = 2;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd9a8';
  for (; fs >= 13; fs--) {
    ctx.font = `800 ${fs}px "Trebuchet MS", sans-serif`;
    try { ctx.letterSpacing = ls + 'px'; } catch {}
    if (ctx.measureText(label).width <= 86) break;
  }
  ctx.fillText(label, x + 20, y + 25);
  try { ctx.letterSpacing = '0px'; } catch {}
  const lv = clamp(state.heat, 0, 1) * 5;
  for (let i = 0; i < 5; i++) {
    const bx = x + 112 + i * 34, lit = clamp(lv - i, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; rr(ctx, bx, y + 17, 28, 14, 7); ctx.fill();
    if (lit > 0.01) {
      const hue = lerp(52, 8, i / 4); const col = `hsl(${hue}, 100%, ${58 - i * 2}%)`;
      ctx.save(); ctx.globalAlpha = a * lit; ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.fillStyle = col; rr(ctx, bx, y + 17, 28 * (0.35 + 0.65 * lit), 14, 7); ctx.fill(); ctx.restore();
    }
  }
  ctx.font = '700 22px Consolas, monospace'; ctx.fillStyle = '#ffe6c2'; ctx.textAlign = 'right'; ctx.fillText(lv.toFixed(1), x + 356, y + 26);
  // pill Jarot muncul setelah dia masuk (khusus preset JAMU)
  const ja = IS_JAMU ? es(t, 33.1, 33.6) * (1 - smooth(seg(t, 42.0, 42.5))) : 0;
  if (ja > 0.01) {
    const jx = x + 386, jw = 330;
    ctx.globalAlpha = a * ja;
    ctx.fillStyle = 'rgba(12,24,16,0.72)'; rr(ctx, jx, y, jw, 48, 24); ctx.fill();
    ctx.strokeStyle = 'rgba(160,255,130,0.35)'; ctx.lineWidth = 2; rr(ctx, jx, y, jw, 48, 24); ctx.stroke();
    const pulse = 0.75 + 0.25 * Math.sin(t * 5.0);
    ctx.fillStyle = `rgba(160,255,120,${pulse})`; ctx.beginPath(); ctx.arc(jx + 26, y + 24, 7, 0, TAU); ctx.fill();
    ctx.textAlign = 'left'; ctx.font = '800 22px "Trebuchet MS", sans-serif'; ctx.fillStyle = '#d8ffc2';
    try { ctx.letterSpacing = '2px'; } catch {}
    ctx.fillText('JAROT · LEVEL 6 · MAKAN SEMUA', jx + 44, y + 25);
  }
  ctx.restore();
}

// ============================== CAPTION KARAOKE ==============================
function drawCaptions(ctx, t) {
  for (const d of DIALOGUE) {
    if (t < d.ts[0] || t > d.end + 0.14) continue;
    const fade = clamp((d.end + 0.14 - t) / 0.14) * clamp((t - d.ts[0]) / 0.06 + 0.0001);
    let last = -1;
    for (let i = 0; i < d.ws.length; i++) if (t >= d.ts[i]) last = i;
    if (last < 0) continue;
    const sp = SPEAKERS[d.tag] || SPEAKERS.NARATOR || { name: d.tag, col: '#5b6b8c', txt: '#e8eefc' };
    ctx.save(); ctx.globalAlpha = fade;
    ctx.font = '700 40px "Trebuchet MS", "Segoe UI", sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const gap = 11, padX = 19, chH = 66, lineH = 76, maxW = 948;
    const items = []; let lineW = 0; const lines = [[]];
    for (let i = 0; i <= last; i++) {
      const tw = ctx.measureText(d.ws[i]).width, cw = tw + padX * 2;
      if (lineW + cw > maxW && lines[lines.length - 1].length) { lines.push([]); lineW = 0; }
      const it = { i, w: d.ws[i], cw, tw, x: lineW };
      lines[lines.length - 1].push(it); lineW += cw + gap;
    }
    const baseY = 1712;
    lines.forEach((ln, li) => {
      const total = ln.reduce((s, it) => s + it.cw, 0) + gap * (ln.length - 1);
      let x = 540 - total / 2;
      const cy = baseY - (lines.length - 1 - li) * lineH;
      if (li === 0) {
        // chip pembicara
        ctx.save(); ctx.font = '800 24px "Trebuchet MS", sans-serif';
        try { ctx.letterSpacing = '2px'; } catch {}
        const nm = sp.name; const nw = ctx.measureText(nm).width + 34;
        const sx = 540 - total / 2 - 4, sy = cy - chH / 2 - 48;
        ctx.fillStyle = sp.col; rr(ctx, sx, sy, nw, 36, 12); ctx.fill();
        ctx.fillStyle = sp.txt; ctx.fillText(nm, sx + 17, sy + 20);
        ctx.restore();
      }
      for (const it of ln) {
        const i = it.i, active = i === last;
        const age = t - d.ts[i];
        const pop = age < 0.16 ? 0.84 + 0.16 * easeOutBack(clamp(age / 0.16)) : 1;
        ctx.save();
        ctx.translate(x + it.cw / 2, cy); ctx.scale(pop, pop); ctx.translate(-(x + it.cw / 2), -cy);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
        ctx.fillStyle = active ? '#FFC533' : 'rgba(10,14,24,0.82)';
        rr(ctx, x, cy - chH / 2, it.cw, chH, 16); ctx.fill(); ctx.restore();
        if (active) { ctx.strokeStyle = 'rgba(42,22,8,0.95)'; ctx.lineWidth = 4; rr(ctx, x, cy - chH / 2, it.cw, chH, 16); ctx.stroke(); }
        else { ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; rr(ctx, x, cy - chH / 2, it.cw, chH, 16); ctx.stroke(); }
        ctx.fillStyle = active ? '#1c1306' : '#ffffff';
        ctx.fillText(it.w, x + padX, cy + 2);
        ctx.restore();
        x += it.cw + gap;
      }
    });
    ctx.restore();
  }
}

// ============================== GRADIEN BACA ==============================
function drawScrims(ctx, t, a = 1) {
  ctx.save(); ctx.globalAlpha = a;
  let g = ctx.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, 'rgba(3,5,12,0.62)'); g.addColorStop(0.6, 'rgba(3,5,12,0.28)'); g.addColorStop(1, 'rgba(3,5,12,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 330);
  g = ctx.createLinearGradient(0, 1330, 0, H); g.addColorStop(0, 'rgba(3,5,12,0)'); g.addColorStop(0.45, 'rgba(3,5,12,0.46)'); g.addColorStop(1, 'rgba(3,5,12,0.82)');
  ctx.fillStyle = g; ctx.fillRect(0, 1330, W, H - 1330);
  ctx.restore();
}

// ============================== ENTRY UTAMA ==============================
export function drawUI(ctx, t, state) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  const realm = state.realm || 0;
  const inhaleCut = IS_JAMU ? (1 - 0.85 * es(t, 35.55, 36.5) * (1 - es(t, 37.0, 37.5))) : 1;
  // 1. atmosfer
  drawRain(ctx, t, (1 - 0.78 * realm) * inhaleCut);
  drawEmberOverlay(ctx, t, clamp(realm * 0.72 + 0.06, 0, 1) * inhaleCut);
  // 2. kaca jamu
  drawGlass(ctx, t, state);
  // 3. stempel komik + garis kecepatan
  for (const s of STAMPS) {
    const lt = t - s.t;
    if (s.big && lt >= 0 && lt < 0.55) drawSpeedLines(ctx, s.x, s.y, lt / 0.55, s.burst || '#fff0c8', 0.9);
    drawStamp(ctx, t, s);
  }
  // 4. kilatan
  drawFlash(ctx, t);
  // 5. gradien baca
  drawScrims(ctx, t, 1);
  // 6. kartu judul / akhir
  if (IS_JAMU) { drawTitleCard(ctx, t); drawEndCard(ctx, t); }
  else { drawTitleCardGeneric(ctx, t); drawEndCardGeneric(ctx, t); }
  // 7. UI atas
  drawPromptBar(ctx, t);
  drawGauge(ctx, t, state);
  // 8. caption
  drawCaptions(ctx, t);
  // 9. fade in dari hitam & fade out akhir
  const fin = 1 - clamp(t / 0.5);
  if (fin > 0.002) { ctx.fillStyle = `rgba(0,0,0,${fin})`; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

// ============================== PROP 2D DI KANVAS RIG (ponsel Kiki) ==============================
export function extraProps(ctx, a, t) {
  if (!a.propPhone) return;
  ctx.save();
  ctx.translate(680, 396); ctx.rotate(-0.10);
  // cahaya layar
  const gl = ctx.createRadialGradient(0, 0, 8, 0, 0, 150);
  gl.addColorStop(0, 'rgba(255,120,170,0.42)'); gl.addColorStop(1, 'rgba(255,120,170,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 150, 0, TAU); ctx.fill();
  // badan ponsel
  ctx.fillStyle = '#12151d'; ctx.strokeStyle = '#59637a'; ctx.lineWidth = 6;
  rr(ctx, -48, -88, 96, 176, 18); ctx.fill(); ctx.stroke();
  // layar
  const sg = ctx.createLinearGradient(0, -72, 0, 72); sg.addColorStop(0, '#2a1230'); sg.addColorStop(1, '#4a1830');
  ctx.fillStyle = sg; rr(ctx, -38, -72, 76, 144, 10); ctx.fill();
  // konten live: titik REC, bar chat, hati
  const blink = 0.5 + 0.5 * Math.sin(t * 9);
  ctx.fillStyle = `rgba(255,60,90,${0.55 + 0.45 * blink})`; rr(ctx, -30, -64, 42, 20, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '900 14px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LIVE', -9, -53);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = ['rgba(255,220,150,0.85)', 'rgba(160,235,255,0.8)', 'rgba(255,170,210,0.85)'][i];
    rr(ctx, -28, -30 + i * 26, 46 - i * 8, 14, 7); ctx.fill();
  }
  for (let i = 0; i < 3; i++) {
    const hy = 26 + i * 0 - ((t * 26 + i * 24) % 64);
    ctx.fillStyle = `rgba(255,90,140,${0.9 - i * 0.2})`; ctx.font = '20px Arial'; ctx.fillText('♥', 22 - i * 14, hy);
  }
  ctx.restore();
}
