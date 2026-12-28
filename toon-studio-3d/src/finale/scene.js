// src/finale/scene.js — definisi dunia "Gang Kelinci": warung jamu Mbok Sari, lampu, gapura, pasar malam.
import { m4, DEG } from './math.js';

export const MAT = { GROUND: 0, WOOD: 1, WALL: 2, CLOTH: 3, WINDOW: 4, SIGN: 5, METAL: 6, JAMU: 7, LANTERN: 8, ROOF: 9, SOLID: 10, FAR: 11, CHILI: 12, GLOW: 13, LEAF: 14 };
const C = (r, g, b) => [Math.pow(r / 255, 2.2), Math.pow(g / 255, 2.2), Math.pow(b / 255, 2.2)];
const TAU = Math.PI * 2;

export function makeSignCanvas(kind) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192; const x = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const rr = (x0, y0, w, h, r) => { x.beginPath(); x.moveTo(x0 + r, y0); x.arcTo(x0 + w, y0, x0 + w, y0 + h, r); x.arcTo(x0 + w, y0 + h, x0, y0 + h, r); x.arcTo(x0, y0 + h, x0, y0, r); x.arcTo(x0, y0, x0 + w, y0, r); x.closePath(); };
  const chili = (cx, cy, s = 1, ang = -0.5, col = '#e8391e') => {
    x.save(); x.translate(cx, cy); x.rotate(ang); x.scale(s, s);
    x.fillStyle = col; x.beginPath(); x.moveTo(-6, -20); x.bezierCurveTo(18, -28, 32, 2, 12, 34); x.bezierCurveTo(4, 20, 2, 0, -10, -8); x.closePath(); x.fill();
    x.strokeStyle = '#6dbb45'; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(-4, -20); x.quadraticCurveTo(2, -34, 12, -32); x.stroke(); x.restore();
  };
  const centered = (txt, font, col, y, blur = 0, blurCol = col) => {
    x.save(); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; try { x.letterSpacing = '3px'; } catch {}
    if (blur) { x.shadowColor = blurCol; x.shadowBlur = blur; }
    x.fillStyle = col; x.fillText(txt, W / 2, y); x.restore();
  };
  if (kind === 'banner') {
    x.fillStyle = '#250b09'; rr(4, 4, W - 8, H - 8, 26); x.fill();
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(130,25,18,.7)'); g.addColorStop(1, 'rgba(40,8,6,.8)'); x.fillStyle = g; rr(10, 10, W - 20, H - 20, 22); x.fill();
    x.strokeStyle = '#e8b55a'; x.lineWidth = 7; rr(16, 16, W - 32, H - 32, 18); x.stroke();
    x.strokeStyle = 'rgba(255,224,150,.35)'; x.lineWidth = 2; rr(28, 28, W - 56, H - 56, 12); x.stroke();
    centered('JAMU MBOK SARI', '900 70px "Arial Black", Impact, sans-serif', '#ffe7b0', 100, 16, '#ff8a2a');
    chili(58, 100, 1.05, -0.9, '#ef3b20'); chili(W - 58, 100, 1.05, 2.2, '#ef3b20');
    // paku kiri-kanan
    for (const px of [48, W - 48]) { x.fillStyle = '#f7cf7c'; x.beginPath(); x.arc(px, 96, 9, 0, TAU); x.fill(); x.fillStyle = '#7a4a12'; x.beginPath(); x.arc(px + 2, 98, 4, 0, TAU); x.fill(); }
  } else if (kind === 'arch') {
    x.fillStyle = '#0a1420'; rr(2, 2, W - 4, H - 4, 18); x.fill();
    x.strokeStyle = '#f2c15e'; x.lineWidth = 6; rr(10, 10, W - 20, H - 20, 12); x.stroke();
    centered('GANG KELINCI', '900 82px "Arial Black", Impact, sans-serif', '#ffe5a8', 100, 22, '#ffb347');
    for (let i = 0; i < 13; i++) { const px = 40 + i * (W - 80) / 12; x.fillStyle = i % 2 ? '#ffc95c' : '#ff8a3d'; x.beginPath(); x.arc(px, 164, 6, 0, TAU); x.fill(); }
    centered('★  PASAR MALAM  ★', '700 24px "Trebuchet MS", sans-serif', '#ffcf8a', 36);
  } else if (kind === 'kopi') {
    x.fillStyle = '#0c1018'; rr(2, 2, W - 4, H - 4, 22); x.fill();
    x.strokeStyle = '#ff4fa3'; x.lineWidth = 8; rr(12, 12, W - 24, H - 24, 16); x.stroke();
    centered('KOPI', '900 104px "Arial Black", Impact, sans-serif', '#ffd7ea', 90, 26, '#ff3d9a');
    centered('PANAS  •  MANIS', '700 30px "Trebuchet MS", sans-serif', '#ff7cc0', 160);
  } else if (kind === 'bakso') {
    x.fillStyle = '#07151c'; rr(2, 2, W - 4, H - 4, 22); x.fill();
    x.strokeStyle = '#39dfff'; x.lineWidth = 8; rr(12, 12, W - 24, H - 24, 16); x.stroke();
    centered('BAKSO', '900 96px "Arial Black", Impact, sans-serif', '#d8fbff', 88, 26, '#25c8ff');
    centered('MALAM  •  GURIH', '700 30px "Trebuchet MS", sans-serif', '#6fe7ff', 158);
  } else if (kind === 'pasar') {
    x.fillStyle = '#0a1810'; rr(2, 2, W - 4, H - 4, 22); x.fill();
    x.strokeStyle = '#7dff8a'; x.lineWidth = 8; rr(12, 12, W - 24, H - 24, 16); x.stroke();
    centered('PASAR MALAM', '900 82px "Arial Black", Impact, sans-serif', '#e2ffe0', 92, 24, '#4dff6b');
    centered('BUKA TIAP MALAM', '700 30px "Trebuchet MS", sans-serif', '#85f29b', 160);
  } else if (kind === 'level') {
    x.fillStyle = '#1b0b08'; rr(2, 2, W - 4, H - 4, 20); x.fill();
    x.strokeStyle = '#ffb24a'; x.lineWidth = 8; rr(12, 12, W - 24, H - 24, 14); x.stroke();
    centered('LEVEL 1  2  3  4', '800 58px "Arial Black", sans-serif', '#ffdfae', 76);
    centered('5', '900 92px "Arial Black", sans-serif', '#ff5a2a', 140, 20, '#ff3b1a');
    x.fillStyle = '#ffcf7a'; for (let i = 0; i < 8; i++) { chili(290 + i * 62, 140, 0.7, 0.5 + (i % 2) * 0.3, i === 7 ? '#ff3b1a' : '#d92e18'); }
  }
  return cv;
}

function rotMat(rot = [0, 0, 0]) { return m4.chain(m4.rotY(rot[1]), m4.rotX(rot[0]), m4.rotZ(rot[2])); }

export function buildScene() {
  const O = [];
  const add = (mesh, pos, size, mat, color, o = {}) => { O.push({ mesh, pos, size, mat, color, rot: o.rot || [0, 0, 0], color2: o.color2 || color, params: o.params || [1, 1, 0, 0], sign: o.sign || null, cast: o.cast !== false, main: o.main !== false, reflect: o.reflect !== false, sway: o.sway || 0, name: o.name || '' }); };
  const box = (pos, size, mat, color, o) => add('box', pos, size, mat, color, o);
  const plane = (pos, size, mat, color, o) => add('plane', pos, [size[0], size[1], 1], mat, color, o);
  const cyl = (pos, size, mat, color, o) => add('cyl', pos, size, mat, color, o);
  const sph = (pos, size, mat, color, o) => add('sphere', pos, size, mat, color, o);

  // ---------- lantai basah ----------
  box([0, -0.025, -8], [70, 0.05, 80], MAT.GROUND, [0.82, 0.86, 0.93], { params: [1.0, 1.0, 0, 0], cast: false, reflect: false, name: 'ground' });

  // ---------- gerobak jamu ----------
  const woodA = C(118, 72, 38), woodB = C(86, 50, 28);
  box([0, 0.69, -1.15], [3.3, 0.72, 1.25], MAT.WOOD, woodA, { params: [1.0, 1.0, 0, 0], name: 'cart-body' });
  box([0, 1.095, -1.13], [3.76, 0.09, 1.52], MAT.WOOD, woodB, { params: [0.9, 1.15, 0, 0], name: 'cart-top' });
  box([0, 0.40, -1.14], [3.44, 0.10, 1.32], MAT.WOOD, C(58, 34, 22), { params: [1, 1, 0, 0] });
  // panel depan dengan ukiran palang
  box([0, 0.70, -0.522], [2.6, 0.10, 0.04], MAT.WOOD, C(58, 34, 22), { params: [1, 1.2, 0, 0], cast: false });
  for (const sx of [-1.5, 1.5]) for (const sz of [-0.43, -1.90]) box([sx, 2.05, sz], [0.10, 1.95, 0.10], MAT.WOOD, C(76, 43, 24), { params: [0.9, 1.0, 0, 0] });
  // roda
  for (const sx of [-1.08, 1.08]) {
    cyl([sx, 0.52, -0.45], [0.98, 0.15, 0.98], MAT.WOOD, C(62, 38, 22), { rot: [Math.PI / 2, 0, 0], params: [1, 1.2, 0, 0], name: 'wheel' });
    cyl([sx, 0.52, -0.43], [0.24, 0.19, 0.24], MAT.METAL, C(70, 60, 45), { rot: [Math.PI / 2, 0, 0], params: [0.8, 0.7, 0, 0], cast: false });
    // jari-jari roda (4 palang kayu)
    for (let k = 0; k < 2; k++) box([sx, 0.52, -0.372], k ? [0.86, 0.07, 0.035] : [0.07, 0.86, 0.035], MAT.WOOD, C(82, 50, 28), { rot: [0, 0, k ? 0.78 : 0.0], params: [1, 0.8, 0, 0], cast: false });
  }
  // tenda kain (SSS) + rumbai
  box([0, 3.03, -1.12], [4.02, 0.055, 2.28], MAT.CLOTH, C(176, 34, 30), { rot: [0.20, 0, 0], color2: C(240, 214, 170), params: [1, 1.0, 1.0, 0], name: 'awning', sway: 0.025 });
  plane([0, 2.66, -0.055], [4.0, 0.32], MAT.CLOTH, C(160, 30, 28), { color2: C(240, 214, 170), params: [1, 0.7, 0.9, 0], cast: false, name: 'valance', sway: 0.05 });
  // papan nama warung
  plane([0, 2.73, 0.02], [2.7, 0.48], MAT.SIGN, [1, 1, 1], { sign: 'banner', params: [1, 0, 0, 0.88], cast: false, name: 'sign-banner' });
  for (const sx of [-1.28, 1.28]) cyl([sx, 2.86, 0.0], [0.03, 0.30, 0.03], MAT.METAL, C(80, 65, 45), { params: [0.6, 0.3, 0, 0], cast: false });
  // hiasan rumbai bawah tenda depan
  for (let i = 0; i < 13; i++) { const px = -1.86 + i * 0.31; cyl([px, 2.47, -0.04], [0.09, 0.14, 0.09], MAT.CLOTH, i % 2 ? C(236, 205, 160) : C(156, 30, 26), { params: [1, 0.4, 0.8, 0], cast: false, color2: C(240, 214, 170) }); }

  // ---------- periuk & jamu ----------
  cyl([0.68, 1.385, -1.02], [0.90, 0.49, 0.90], MAT.METAL, C(46, 45, 48), { params: [0.95, 1.05, 0, 0], name: 'cauldron' });
  cyl([0.68, 1.64, -1.02], [1.04, 0.075, 1.04], MAT.METAL, C(168, 108, 48), { params: [0.7, 0.6, 0, 0], name: 'cauldron-rim' });
  cyl([0.68, 1.685, -1.02], [0.82, 0.035, 0.82], MAT.JAMU, C(255, 72, 12), { color2: C(255, 158, 44), params: [1, 1.2, 0, 2.25], cast: false, name: 'jamu' });
  // kupasan kecil di atas meja
  for (const [cx, cz, sc] of [[-1.22, -0.58, 1.0], [-0.95, -0.70, 0.86], [-0.68, -0.52, 1.06]]) {
    cyl([cx, 1.14 + 0.085 * sc, cz], [0.16 * sc, 0.17 * sc, 0.16 * sc], MAT.SOLID, C(236, 222, 196), { params: [0.7, 0.5, 0, 0], cast: false });
    cyl([cx, 1.225 + 0.085 * sc, cz], [0.132 * sc, 0.02, 0.132 * sc], MAT.JAMU, C(255, 84, 14), { color2: C(255, 168, 52), params: [1, 0.8, 0, 1.15], cast: false });
  }
  // toples ramuan
  cyl([1.30, 1.32, -1.30], [0.27, 0.37, 0.27], MAT.SOLID, C(150, 86, 24), { params: [0.18, 0.5, 0, 0] });
  cyl([1.30, 1.51, -1.30], [0.29, 0.05, 0.29], MAT.WOOD, C(90, 55, 30), { params: [0.8, 0.6, 0, 0], cast: false });
  cyl([1.50, 1.25, -0.92], [0.20, 0.23, 0.20], MAT.SOLID, C(190, 60, 30), { params: [0.2, 0.5, 0, 0] });
  // sendok kayu panjang
  box([0.12, 1.73, -0.72], [0.055, 0.05, 0.95], MAT.WOOD, C(150, 100, 55), { rot: [-0.45, 0.35, 0], params: [0.8, 0.8, 0, 0], cast: false });

  // ---------- lampion gantung ----------
  const lantern = (p, sz, seed, col1 = C(255, 78, 26), col2 = C(255, 170, 66), glow = 3.7) => {
    sph(p, [sz, sz * 1.18, sz], MAT.LANTERN, col1, { color2: col2, params: [1, 0.8, seed, glow], cast: false, name: 'lantern', sway: 0.8 });
    cyl([p[0], p[1] + sz * 0.63, p[2]], [sz * 0.42, sz * 0.14, sz * 0.42], MAT.METAL, C(70, 52, 30), { params: [0.7, 0.4, 0, 0], cast: false, sway: 0.8 });
    cyl([p[0], p[1] - sz * 0.63, p[2]], [sz * 0.42, sz * 0.14, sz * 0.42], MAT.METAL, C(70, 52, 30), { params: [0.7, 0.4, 0, 0], cast: false, sway: 0.8 });
    cyl([p[0], p[1] - sz * 0.88, p[2]], [0.05, sz * 0.42, 0.05], MAT.CLOTH, C(190, 44, 30), { color2: C(230, 120, 50), params: [1, 0.5, 0.7, 0], cast: false, sway: 0.8 });
    cyl([p[0], p[1] + sz * 0.63 + 0.22, p[2]], [0.03, 0.44, 0.03], MAT.METAL, C(36, 30, 24), { params: [0.6, 0.3, 0, 0], cast: false, sway: 0.8 });
  };
  lantern([-1.56, 2.40, -0.12], 0.40, 0.11);
  lantern([1.54, 2.40, -0.12], 0.40, 0.57, C(255, 88, 28));
  lantern([-1.60, 2.22, -1.12], 0.36, 0.83, C(255, 74, 28), C(255, 170, 66), 3.3);

  // ---------- properti sekitar ----------
  box([-2.28, 0.36, -0.25], [0.85, 0.72, 0.85], MAT.WOOD, C(104, 66, 38), { rot: [0, 0.25, 0], params: [1, 1.0, 0, 0] });
  box([-2.24, 0.90, -0.33], [0.58, 0.36, 0.58], MAT.WOOD, C(92, 58, 34), { rot: [0, -0.18, 0], params: [1, 1.1, 0, 0] });
  cyl([2.30, 0.40, -0.42], [0.72, 0.80, 0.72], MAT.WOOD, C(98, 58, 32), { params: [1, 1.15, 0, 0] });
  for (const hy of [0.18, 0.60]) cyl([2.30, hy, -0.42], [0.75, 0.055, 0.75], MAT.METAL, C(62, 56, 50), { params: [0.7, 0.4, 0, 0], cast: false });
  // keranjang cabai
  cyl([1.98, 0.17, 0.42], [0.74, 0.34, 0.74], MAT.WOOD, C(134, 92, 46), { params: [1, 1.7, 0, 0] });
  const chiliSeeds = [[-0.22, 0.0], [0.0, 0.12], [0.22, 0.03], [-0.10, -0.14], [0.12, -0.12], [0.04, 0.0], [0.28, 0.14], [-0.28, 0.13]];
  chiliSeeds.forEach(([dx, dz], i) => sph([1.98 + dx, 0.38 + (i % 3) * 0.035, 0.42 + dz], [0.20, 0.15, 0.28], MAT.CHILI, C(228, 38, 18), { rot: [0.2 * (i % 2), i * 0.7, 0.3], color2: C(255, 132, 36), params: [1, 0.8, 0, 0.4], cast: false }));
  // peti & drum di sisi gang
  box([-2.95, 0.45, -3.35], [0.9, 0.9, 0.9], MAT.WOOD, C(82, 54, 34), { rot: [0, 0.3, 0], params: [1, 1.0, 0, 0] });
  box([2.92, 0.38, -3.0], [0.8, 0.76, 0.8], MAT.WOOD, C(98, 62, 36), { rot: [0, -0.2, 0], params: [1, 1.0, 0, 0] });
  cyl([3.10, 0.55, -5.8], [0.62, 1.1, 0.62], MAT.METAL, C(62, 72, 86), { params: [0.9, 0.9, 0, 0] });
  box([-3.05, 0.40, -6.7], [1.0, 0.8, 0.8], MAT.WOOD, C(72, 48, 32), { rot: [0, -0.25, 0], params: [1, 1.0, 0, 0] });

  // ---------- gapura & bangunan latar ----------
  for (const sx of [-3.25, 3.25]) box([sx, 2.5, -11.5], [0.30, 5.0, 0.32], MAT.WALL, C(72, 44, 32), { params: [1, 0.9, 0, 0] });
  box([0, 4.88, -11.5], [7.0, 0.34, 0.34], MAT.WOOD, C(68, 40, 26), { params: [1, 1.0, 0, 0] });
  plane([0, 4.70, -11.30], [4.9, 0.86], MAT.SIGN, [1, 1, 1], { sign: 'arch', params: [1, 0, 0, 1.25], cast: false, name: 'sign-arch' });

  // deretan bangunan kiri-kanan
  const bld = (x, z, w, h, d, col, seed = 0) => {
    box([x, h / 2, z], [w, h, d], MAT.WALL, col, { params: [1, 0.7, 0, 0], name: 'bld' });
    box([x, h + 0.14, z], [w + 0.2, 0.28, d + 0.2], MAT.ROOF, [col[0] * 0.55, col[1] * 0.55, col[2] * 0.55], { params: [1, 0.8, 0, 0] });
  };
  bld(-5.05, 0.6, 2.7, 8.4, 4.8, C(38, 46, 64)); bld(-5.05, -4.6, 2.7, 9.6, 5.0, C(52, 40, 44)); bld(-5.05, -9.8, 2.7, 7.6, 4.9, C(34, 46, 54)); bld(-5.05, -15.0, 2.7, 10.2, 5.0, C(44, 38, 52));
  bld(5.05, 0.5, 2.7, 8.8, 4.8, C(46, 40, 48)); bld(5.05, -4.6, 2.7, 9.4, 5.0, C(36, 48, 58)); bld(5.05, -9.8, 2.7, 8.2, 4.9, C(54, 42, 38)); bld(5.05, -15.0, 2.7, 10.4, 5.0, C(38, 42, 60));

  // jendela-jendela hangat/dingin di dinding gang (menghadap ke tengah)
  const winColsWarm = [C(255, 172, 86), C(255, 128, 62)], winColsCool = [C(120, 200, 255), C(255, 110, 150)];
  let wi = 0;
  for (const side of [-1, 1]) {
    const wx = side * 3.685;
    for (const [zc, h] of [[0.6, 8.4], [-4.6, 9.5], [-9.8, 8.0], [-15.0, 10.2]]) {
      for (const dz of [-1.25, 1.15]) for (const wy of [2.25, 4.55, 6.45]) {
        if (wy > h - 1.0) continue; wi++;
        const warm = wi % 5 !== 0;
        const c1 = (warm ? winColsWarm : winColsCool)[wi % 2], c2 = warm ? C(255, 80, 44) : C(130, 90, 255);
        plane([wx - side * 0.005, wy, zc + dz], [0.82, 1.12], MAT.WINDOW, c1, { color2: c2, rot: [0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0], params: [1, 0, (wi * 0.173) % 1, warm ? 1.7 : 1.25], cast: false, reflect: false });
        // ambang jendela
        box([wx - side * 0.06, wy - 0.62, zc + dz], [0.14, 0.07, 1.0], MAT.WOOD, C(50, 34, 24), { params: [1, 1.0, 0, 0], cast: false });
      }
    }
  }

  // tenda-tenda toko di dinding samping (SSS)
  const shopAwning = (side, z, colA, colB) => {
    box([side * 3.22, 2.86, z], [1.05, 0.055, 3.25], MAT.CLOTH, colA, { rot: [0, 0, -side * 0.24], color2: colB, params: [1, 0.9, 0.85, 0], cast: true, name: 'shop-awning' });
  };
  shopAwning(-1, -4.6, C(26, 126, 132), C(238, 224, 190));
  shopAwning(1, -4.6, C(168, 38, 92), C(248, 212, 170));
  shopAwning(-1, -9.8, C(180, 108, 32), C(248, 226, 180));
  shopAwning(1, -9.8, C(44, 78, 156), C(236, 224, 190));

  // papan nama toko di dinding
  plane([3.675, 3.95, -5.6], [2.15, 0.56], MAT.SIGN, [1, 1, 1], { sign: 'kopi', rot: [0, -Math.PI / 2, 0], params: [1, 0, 0.3, 1.35], cast: false });
  plane([-3.675, 4.05, -7.4], [2.15, 0.56], MAT.SIGN, [1, 1, 1], { sign: 'bakso', rot: [0, Math.PI / 2, 0], params: [1, 0, 0.6, 1.25], cast: false });
  plane([-3.675, 5.75, -4.3], [2.7, 0.52], MAT.SIGN, [1, 1, 1], { sign: 'pasar', rot: [0, Math.PI / 2, 0], params: [1, 0, 0.9, 1.2], cast: false });
  plane([3.675, 5.0, -9.6], [2.7, 0.52], MAT.SIGN, [1, 1, 1], { sign: 'pasar', rot: [0, -Math.PI / 2, 0], params: [1, 0, 0.4, 1.15], cast: false });
  plane([-3.675, 2.25, -11.9], [1.9, 0.5], MAT.SIGN, [1, 1, 1], { sign: 'level', rot: [0, Math.PI / 2, 0], params: [1, 0, 0.2, 1.15], cast: false });

  // lampu-lampu gantung di dinding
  const wallLantern = (side, y, z, sz, seed, col1, col2, glow = 7.0) => {
    sph([side * 3.22, y, z], [sz, sz * 1.15, sz], MAT.LANTERN, col1, { color2: col2, params: [1, 0.7, seed, glow], cast: false, sway: 0.8 });
    cyl([side * 3.22, y + sz * 0.62 + 0.25, z], [0.03, 0.5, 0.03], MAT.METAL, C(34, 28, 24), { params: [0.6, 0.3, 0, 0], cast: false, sway: 0.8 });
  };
  wallLantern(-1, 2.55, -2.4, 0.34, 0.31, C(255, 76, 28), C(255, 170, 70), 3.1);
  wallLantern(1, 2.62, -2.7, 0.34, 0.66, C(255, 72, 26), C(255, 170, 68), 3.0);
  wallLantern(-1, 2.62, -6.6, 0.32, 0.21, C(255, 78, 28), C(255, 170, 70), 2.8);
  wallLantern(1, 2.55, -7.2, 0.32, 0.78, C(255, 76, 28), C(255, 170, 70), 2.8);

  // rangkaian lampu tumblr melengkung di atas gang
  const strings = [[-3.0, 5.45, 0.62, C(255, 170, 78), 3.1], [-5.6, 5.25, 0.58, C(255, 138, 70), 2.9], [-8.2, 5.5, 0.55, C(255, 180, 92), 2.6]];
  for (const [z, y0, sag, col, glow] of strings) {
    for (let i = 0; i < 9; i++) {
      const px = -3.5 + i * 0.875, t = px / 3.5;
      const py = y0 - sag * (1 - t * t) + 0.0;
      sph([px, py, z], [0.17, 0.21, 0.17], MAT.GLOW, col, { params: [1, 0, (i * 0.137 + z * 0.1), glow], cast: false });
    }
  }

  // ---------- menara latar (M_FAR) ----------
  const far = (x, y, z, w, h, d, seed) => box([x, y, z], [w, h, d], MAT.FAR, C(26, 30, 48), { params: [0, 0.5, seed, 0], cast: false });
  far(-4.8, 5.8, -26.5, 4.0, 11.6, 4.0, 0.21);
  far(5.1, 6.3, -27.5, 4.2, 12.6, 4.2, 0.47);
  far(-2.5, 3.1, -30.5, 2.7, 6.2, 3.0, 0.73);
  far(2.7, 3.7, -31.5, 2.8, 7.4, 3.0, 0.91);
  far(0.0, 2.1, -34.0, 5.0, 4.2, 3.0, 0.37);
  far(-8.5, 7.2, -33.0, 4.0, 14.4, 4.0, 0.55);
  far(8.8, 7.8, -34.0, 4.4, 15.6, 4.4, 0.12);

  return O;
}
