// src/finale/main.js — halaman produksi "JAMU LEVEL 5": WebGL2 → kanvas komposit → overlay UI.
// Mode pratinjau: putar otomatis + timeline. Mode render (?render=1): tanpa chrome, siap capture.
import { WorldRenderer, RW, RH } from './world.js';
import { CastBank } from './rig.js';
import { filmAt, FPS, DURATION, SHOTS } from './film.js';
import { drawUI, extraProps } from './ui.js';
import { activeShot, META } from './script.js';

const CAST = ['bibo', 'mochi', 'tika', 'pakroti', 'dul', 'mbok_sari', 'kiki', 'bayu', 'tari', 'galih', 'jarot'];
const params = new URLSearchParams(location.search);
const RENDER = params.get('render') === '1';
let world, bank, out, octx, glc;

async function init() {
  glc = document.createElement('canvas'); glc.width = RW; glc.height = RH;
  world = new WorldRenderer(glc);
  out = document.getElementById('out'); out.width = RW; out.height = RH;
  octx = out.getContext('2d', { alpha: false });
  bank = new CastBank('./assets/cast');
  await bank.load(CAST);
  window.GPUINFO = world.gpu;
  window.DURATION = DURATION; window.FPS = FPS; window.SHOTS = SHOTS; window.META = META;
  document.title = `${META.judul} · Hybrid Toon Studio`;
  const brand = document.getElementById('brand'); if (brand) brand.textContent = `Hybrid Toon Studio · ${META.judul} · WebGL2`;
  const seek0 = document.getElementById('seek'); if (seek0) seek0.max = DURATION.toFixed(2);
  window.sceneStats = { objects: world.scene.length, casters: world.scene.filter(o => o.cast && o.mat !== 0).length, reflective: world.scene.filter(o => o.reflect && o.mat !== 0).length, cast: CAST.length };
  if (RENDER) document.body.classList.add('render');
  window.READY = true;
  if (!RENDER) startPreview();
}

export function drawAt(t, debug = 0, withUI = true) {
  const state = filmAt(t);
  state.debug = debug;
  state.drawActor = (ctx, a, i, tt) => bank.draw(ctx, a, tt);
  state.extraActor = (ctx, a, i, tt) => extraProps(ctx, a, tt);
  world.render(state);
  octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalAlpha = 1; octx.globalCompositeOperation = 'source-over';
  octx.drawImage(glc, 0, 0);
  if (withUI && debug === 0) drawUI(octx, t, state);
  return state;
}

// ---- API capture (dipakai scripts/render-finale.mjs) ----
window.drawAt = drawAt;
window.renderAt = (t, extra = {}) => {
  const st = filmAt(t);
  if (extra && Object.keys(extra).length) Object.assign(st, extra);
  if (extra.actors) st.actors = extra.actors;
  if (extra.particles) st.particles = extra.particles;
  st.drawActor = (ctx, a, i, tt) => bank.draw(ctx, a, tt);
  st.extraActor = (ctx, a, i, tt) => extraProps(ctx, a, tt);
  st.debug = extra.debug || 0;
  world.render(st);
  octx.drawImage(glc, 0, 0);
  if (st.debug === 0) drawUI(octx, t, st);
  return 'ok';
};
window.captureFrame = t => { drawAt(t, 0, true); return out.toDataURL('image/jpeg', 0.94); };
window.captureDebug = (t, mode) => { drawAt(t, mode, false); return out.toDataURL('image/jpeg', 0.94); };

// ---- pratinjau interaktif ----
function startPreview() {
  let playing = true, t = 0, last = performance.now();
  const bar = document.getElementById('seek'), timeEl = document.getElementById('time'), shotEl = document.getElementById('shot'), btn = document.getElementById('pp');
  bar.max = DURATION.toFixed(2);
  const tick = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing) { t += dt; if (t >= DURATION) t = 0; }
    drawAt(t, 0, true);
    bar.value = t.toFixed(2);
    timeEl.textContent = t.toFixed(2) + ' / ' + DURATION.toFixed(2) + ' s';
    const sh = activeShot(t); shotEl.textContent = `${sh.id} · ${sh.title}`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  btn.onclick = () => { playing = !playing; btn.textContent = playing ? '❚❚' : '▶'; };
  bar.oninput = () => { t = +bar.value; };
  addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); btn.click(); }
    if (e.code === 'ArrowRight') t = Math.min(DURATION - 0.01, t + 1 / FPS);
    if (e.code === 'ArrowLeft') t = Math.max(0, t - 1 / FPS);
  });
}

init().catch(e => { window.__initError = String(e && e.stack || e); console.error(e); window.READY = true; });
