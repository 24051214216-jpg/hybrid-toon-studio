// src/finale/rig.js — memuat cast asli Hybrid Toon Studio (rig.json + layer PNG) dan menggambar pose 2D ke kanvas 1024².
// Karakter tidak digambar ulang: semua layer berasal dari assets/cast/<id>/*.png milik pengguna.

const TAU = Math.PI * 2;
const fileNames = new Map(); // id -> Set(nama file tanpa .png)

export function boneAngle(pose, name) {
  const map = {
    root: pose.rot || 0, torso: pose.torso || 0, head: pose.head || 0,
    arm_L: pose.armL || 0, arm_R: pose.armR || 0,
    forearm_L: pose.foreL || 0, forearm_R: pose.foreR || 0,
    leg_L: pose.legL || 0, leg_R: pose.legR || 0,
    shin_L: pose.shinL || 0, shin_R: pose.shinR || 0,
  };
  return map[name] || 0;
}

export function boneShift(pose, name) {
  const map = {
    torso: [pose.torsoDx || 0, pose.torsoDy || 0], head: [pose.headDx || 0, pose.headDy || 0],
    arm_L: [pose.armLDx || 0, pose.armLDy || 0], arm_R: [pose.armRDx || 0, pose.armRDy || 0],
    forearm_L: [pose.foreLDx || 0, pose.foreLDy || 0], forearm_R: [pose.foreRDx || 0, pose.foreRDy || 0],
    leg_L: [pose.legLDx || 0, pose.legLDy || 0], leg_R: [pose.legRDx || 0, pose.legRDy || 0],
  };
  return map[name] || [0, 0];
}

export class CastBank {
  constructor(base = './assets/cast') { this.base = base; this.rigs = {}; this.images = {}; this.files = {}; this.loaded = false; }

  async load(ids) {
    await Promise.all(ids.map(async id => {
      const rig = await (await fetch(`${this.base}/${id}/rig.json`)).json();
      this.rigs[id] = rig; this.images[id] = new Map(); this.files[id] = new Set();
      const names = new Set();
      for (const [tmpl] of rig.layers) {
        if (!tmpl.includes('{')) names.add(tmpl);
        else {
          for (const e of Object.values(rig.expressions)) {
            for (const k of Object.keys(e)) if (tmpl.includes(`{${k}}`)) names.add(tmpl.replace(/\{(\w+)\}/g, (_, kk) => e[kk]));
          }
          // variasi bicara & kedip
          const pre = tmpl.split('_{')[0];
          if (pre === 'mouth') for (const v of ['talk', 'talk_e', 'talk_o', 'talk_fv', 'talk_mbp', 'talk_u']) names.add(`mouth_${v}`);
          if (pre === 'eyes') names.add('eyes_closed');
          if (pre === 'head') for (const v of ['head_talk', 'head_talk_e', 'head_talk_o', 'head_netral', 'head_senang', 'head_malas', 'head_kaget', 'head_mengunyah', 'head_tidur']) names.add(v);
        }
      }
      for (const tmpl of [...names]) {
        const f = `${tmpl}.png`;
        try {
          const img = new Image(); img.src = `${this.base}/${id}/${f}`;
          await img.decode();
          this.images[id].set(tmpl, img); this.files[id].add(tmpl);
        } catch { /* layer opsional tidak ada */ }
      }
    }));
    this.loaded = true;
  }

  has(id, file) { return this.files[id] && this.files[id].has(file); }
  img(id, file) { return this.images[id] && this.images[id].get(file); }

  resolve(id, actor, t) {
    const rig = this.rigs[id];
    let exprName = actor.expr || 'neutral';
    let e = rig.expressions[exprName] || rig.expressions.neutral || Object.values(rig.expressions)[0];
    e = { ...e };
    const seed = actor.seed ?? 0.37;
    // kedip alami
    if (actor.blink !== false && rig.blink && rig.blink.includes(exprName)) {
      const period = 3.15 + (seed % 0.9);
      const ph = ((t + seed * 1.73) % period + period) % period;
      const rem = period - ph;
      if (rem < 0.10 || (rem > 0.23 && rem < 0.31)) { if (this.has(id, 'eyes_closed')) e.eyes = 'closed'; }
    }
    // mulut bicara (lapisan talk yang tersedia)
    if (actor.talk) {
      const variants = ['talk', 'talk_e', 'talk_o'];
      const v = variants[Math.floor(((t * 9.5 + seed * 3.1) % 3 + 3) % 3)];
      const mouthKey = rig.layers.some(([tmpl]) => tmpl.startsWith('mouth_')) ? 'mouth' : (rig.layers.some(([tmpl]) => tmpl.startsWith('head_')) ? 'mouth' : null);
      if (mouthKey) {
        const cand = this.has(id, `mouth_${v}`) ? v : 'talk';
        if (this.has(id, `mouth_${cand}`)) e.mouth = cand;
      }
    }
    return { exprName, e };
  }

  // Gambar aktor ke konteks 1024×1024 (koordinat kanvas asli rig).
  draw(ctx, actor, t) {
    const id = actor.id, rig = this.rigs[id]; if (!rig) return;
    const { e } = this.resolve(id, actor, t);
    const pose = actor.pose || {};
    ctx.save();
    // transform root: pivot kaki di (512, 940), offset pose dalam piksel kanvas
    ctx.translate(512 + (pose.dx || 0), 940 + (pose.dy || 0));
    ctx.rotate(pose.rot || 0);
    ctx.scale(actor.flip2d || 1, 1);
    ctx.translate(-512, -940);
    for (const [tmpl, bone] of rig.layers) {
      let file = tmpl.includes('{') ? tmpl.replace(/\{(\w+)\}/g, (_, k) => e[k]) : tmpl;
      const img = this.img(id, file); if (!img) continue;
      ctx.save();
      const chain = [];
      let b = bone;
      while (b && b !== 'root') { chain.unshift(b); b = rig.bones[b] && rig.bones[b].parent; }
      for (const bn of chain) {
        const piv = (rig.bones[bn] && rig.bones[bn].pivot) || [512, 800];
        const sh = boneShift(pose, bn);
        ctx.translate(piv[0] + sh[0], piv[1] + sh[1]);
        ctx.rotate(boneAngle(pose, bn));
        ctx.translate(-piv[0], -piv[1]);
      }
      ctx.drawImage(img, 0, 0, 1024, 1024);
      ctx.restore();
    }
    ctx.restore();

    // Tahap shading 2D (source-atop): hanya mengenai piksel karakter.
    if (actor.overlay || actor.sweat || actor.demon || actor.steamEars) this.decorate(ctx, actor, t, id);
  }

  decorate(ctx, actor, t, id) {
    const a = actor;
    if (a.overlay) {
      ctx.save(); ctx.globalCompositeOperation = 'source-atop';
      for (const ov of a.overlay) {
        const g = ctx.createLinearGradient(0, ov.y0 ?? 0, 0, ov.y1 ?? 1024);
        g.addColorStop(0, ov.c0); g.addColorStop(1, ov.c1 || ov.c0);
        ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 1024);
      }
      ctx.restore();
    }
    if (a.sweat) drawSweat(ctx, a, t);
    if (a.steamEars) drawEarSteam(ctx, a, t);
    if (a.demon) drawDemon(ctx, a, t);
    if (a.aura) drawAura(ctx, a, t);
  }
}

function drop(ctx, x, y, s, col = '#bfefff') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.bezierCurveTo(13, -3, 15, 9, 0, 17); ctx.bezierCurveTo(-15, 9, -13, -3, 0, -18); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = '#1e3d5c'; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-4, 3, 3, 5.5, 0.3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
  ctx.restore();
}

function drawSweat(ctx, a, t) {
  const n = Math.round(a.sweat * 4);
  for (let i = 0; i < n; i++) {
    const ph = ((t * (1.3 + i * 0.21) + i * 0.37) % 1 + 1) % 1;
    const side = i % 2 ? 1 : -1;
    const x = 512 + side * (205 + 24 * Math.sin(i * 2.1 + t * 3));
    const y = 120 + i * 55 + ph * 120;
    drop(ctx, x, y, 1.0 + 0.25 * Math.sin(i + t * 5), '#d7f4ff');
  }
}

function drawEarSteam(ctx, a, t) {
  ctx.save();
  for (let side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const ph = ((t * 1.8 + i / 4 + (side > 0 ? 0.3 : 0)) % 1 + 1) % 1;
      const x = 512 + side * (166 + ph * 105 + 12 * Math.sin(i * 2 + t * 5));
      const y = 250 - ph * 95 + 10 * Math.cos(i + t * 3);
      const r = 15 + ph * 36;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,245,235,${0.50 * (1 - ph)})`); g.addColorStop(1, 'rgba(255,245,235,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// Aura api di belakang karakter (dipakai untuk refleksi "Raksasa Pedas").
function drawDemon(ctx, a, t) {
  ctx.save();
  // gambar di belakang karakter: pindah ke komposit destination-over
  ctx.globalCompositeOperation = 'destination-over';
  const cx = 512, cy = 360;
  // badai api
  for (let i = 0; i < 16; i++) {
    const ang = -Math.PI * 0.5 + (i - 7.5) * 0.19 + Math.sin(t * 3 + i) * 0.05;
    const len = 330 + 100 * Math.sin(i * 1.7 + t * 7);
    const bx = cx + Math.cos(ang) * 190, by = cy + 250 + Math.sin(ang) * 60;
    const tx = cx + Math.cos(ang) * (300 + len * 0.55), ty = cy - 40 + Math.sin(ang) * (300 + len * 0.4);
    const g = ctx.createLinearGradient(bx, by, tx, ty);
    g.addColorStop(0, 'rgba(255,220,90,.95)'); g.addColorStop(0.45, 'rgba(255,95,20,.9)'); g.addColorStop(1, 'rgba(140,8,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - 44, by); ctx.quadraticCurveTo(bx - 18, (by + ty) / 2, tx, ty); ctx.quadraticCurveTo(bx + 30, (by + ty) / 2, bx + 46, by); ctx.closePath(); ctx.fill();
  }
  // lingkaran lava
  const rg = ctx.createRadialGradient(cx, cy + 120, 30, cx, cy + 120, 380);
  rg.addColorStop(0, 'rgba(255,120,30,.85)'); rg.addColorStop(0.55, 'rgba(255,50,10,.35)'); rg.addColorStop(1, 'rgba(120,0,0,0)');
  ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy + 120, 380, 0, Math.PI * 2); ctx.fill();
  // tanduk cabai
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(cx + s * 195, 190); ctx.rotate(s * -0.42);
    const hg = ctx.createLinearGradient(0, 0, s * 70, -170); hg.addColorStop(0, '#c4140a'); hg.addColorStop(0.6, '#ff5a1a'); hg.addColorStop(1, '#ffd35a');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(-42, 50); ctx.quadraticCurveTo(-52, -70, s * 62, -190); ctx.quadraticCurveTo(40, -70, 44, 50); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 10; ctx.strokeStyle = '#5a0906'; ctx.stroke(); ctx.restore();
  }
  ctx.restore();
  // mata menyala di atas sprite (source-atop)
  ctx.save(); ctx.globalCompositeOperation = 'source-atop';
  const flick = 0.85 + 0.15 * Math.sin(t * 31);
  for (const s of [-1, 1]) {
    const ex = 512 + s * 95, ey = 260;
    const g = ctx.createRadialGradient(ex, ey, 3, ex, ey, 64);
    g.addColorStop(0, `rgba(255,255,220,${flick})`); g.addColorStop(0.35, `rgba(255,190,60,${flick})`); g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, 64, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawAura(ctx, a, t) {
  const col = a.aura;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  const cx = 512, cy = 520;
  const g = ctx.createRadialGradient(cx, cy, 60, cx, cy, 520);
  g.addColorStop(0, col || 'rgba(255,120,40,.55)'); g.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 520, 0, TAU); ctx.fill();
  ctx.restore();
}
